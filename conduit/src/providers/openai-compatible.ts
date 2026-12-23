import { ProviderError, classifyHttpFailure } from '../errors.ts';
import type { ChatChunk, ChatRequest, ChatResponse, Capability, ModelInfo } from '../types.ts';
import { readSSE } from '../util/sse.ts';
import type { ProviderAdapter } from './provider.ts';
import { readGroqHeaders, readRefusal } from '../core/limits.ts';
import type { QuotaReport } from '../core/quota.ts';

export interface OpenAICompatibleOptions {
  id: string;
  baseUrl: string;
  apiKey?: string;
  headers?: Record<string, string>;
  /** Time allowed for a non-streaming call, or for response headers of a streaming call. */
  timeoutMs?: number;
  /** Max silence between streamed chunks before the stream is treated as dead. */
  streamIdleMs?: number;
  /** Ask the provider to include token usage in streams. Disable if a provider rejects it. */
  streamUsage?: boolean;
  fetchImpl?: typeof fetch;
  /** Discover models from `GET /models`. */
  discover?: boolean;
  /** Treat every discovered model as free (use for local runtimes such as Ollama). */
  allModelsFree?: boolean;
  defaultContextWindow?: number;
  defaultMaxOutputTokens?: number;
  defaultTier?: 1 | 2 | 3 | 4 | 5;
  /** Request fields this provider rejects (for example `response_format` on some free tiers). They are dropped before sending. */
  stripParams?: string[];
  /** Whose rate-limit headers to read. Only Groq's say plainly what they count. */
  limitHeaders?: 'groq';
  /** Told what the provider says about its own limits, for the provider's own model id. */
  onReport?: (upstreamId: string, report: QuotaReport) => void;
  /** Request fields each model turned out not to take, kept from before. */
  dropped?: Record<string, string[]>;
  now?: () => number;
  /** Last touch on a request before it goes (more room for thinking, say). */
  shape?: (body: Record<string, unknown>) => void;
}

/** Fields a request can do without: what is asked for is also said in words, and checked afterwards. */
const OPTIONAL = ['response_format', 'reasoning_format', 'reasoning_effort', 'temperature', 'seed', 'top_p', 'stream_options'] as const;

type Json = Record<string, unknown>;

const NON_CHAT_ID = /(embed|whisper|tts|rerank|moderation|guard|dall-e|image|transcribe)/i;

function asRecord(value: unknown): Json | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : undefined;
}

function asNumber(value: unknown): number | undefined {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds * 1000);
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : undefined;
}

/**
 * One adapter for every provider that speaks the OpenAI chat-completions protocol
 * (OpenRouter, Groq, Cerebras, Mistral, Gemini's compatibility endpoint, Ollama, vLLM, ...).
 * Adding such a provider is configuration, not code.
 */
export class OpenAICompatibleProvider implements ProviderAdapter {
  readonly id: string;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly extraHeaders: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly streamIdleMs: number;
  private readonly streamUsage: boolean;
  private readonly fetchImpl: typeof fetch;
  private readonly discover: boolean;
  private readonly allModelsFree: boolean;
  private readonly defaultContextWindow: number;
  private readonly defaultMaxOutputTokens: number;
  private readonly defaultTier: 1 | 2 | 3 | 4 | 5;
  private readonly stripParams: string[];
  private readonly limitHeaders: 'groq' | undefined;
  private readonly onReport: ((upstreamId: string, report: QuotaReport) => void) | undefined;
  private readonly now: () => number;
  private readonly shape: ((body: Record<string, unknown>) => void) | undefined;
  /** Learned: per model, fields it refused. */
  readonly dropped = new Map<string, Set<string>>();

  constructor(options: OpenAICompatibleOptions) {
    this.id = options.id;
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey ?? '';
    this.extraHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.streamIdleMs = options.streamIdleMs ?? 30_000;
    this.streamUsage = options.streamUsage ?? true;
    this.stripParams = options.stripParams ?? [];
    this.limitHeaders = options.limitHeaders;
    this.onReport = options.onReport;
    this.now = options.now ?? Date.now;
    this.shape = options.shape;
    for (const [model, fields] of Object.entries(options.dropped ?? {})) {
      if (Array.isArray(fields)) this.dropped.set(model, new Set(fields.filter((f) => typeof f === 'string')));
    }
    // Wrapped: calling window.fetch as a method of another object throws "Illegal invocation" in browsers.
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
    this.discover = options.discover ?? false;
    this.allModelsFree = options.allModelsFree ?? false;
    this.defaultContextWindow = options.defaultContextWindow ?? 8_192;
    this.defaultMaxOutputTokens = options.defaultMaxOutputTokens ?? 2_048;
    this.defaultTier = options.defaultTier ?? 2;
  }

  private headers(): Headers {
    const headers = new Headers({ 'content-type': 'application/json', ...this.extraHeaders });
    if (this.apiKey) headers.set('authorization', `Bearer ${this.apiKey}`);
    return headers;
  }

  /**
   * Issues a request. The returned `clear()` stops the timeout timer; the caller decides
   * when (after the body for JSON calls, after the headers for streams).
   */
  private async send(
    path: string,
    init: { method: string; body?: string },
    signal: AbortSignal | undefined,
    model?: string,
  ): Promise<{ response: Response; clear: () => void; headersIn: () => void }> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const onAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', onAbort, { once: true });
    }
    const clear = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    };

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers: this.headers(),
        signal: controller.signal,
      });
    } catch (error) {
      clear();
      throw this.mapFetchError(error, timedOut, signal);
    }
    if (this.limitHeaders === 'groq' && model && this.onReport) {
      const report = readGroqHeaders(response.headers, this.now());
      if (report) this.onReport(model, report);
    }
    if (!response.ok) {
      try {
        throw await this.httpError(response);
      } finally {
        clear();
      }
    }
    // A stream may last longer than the time allowed for its headers, but the caller can still stop it.
    return { response, clear, headersIn: () => clearTimeout(timer) };
  }

  /** Sends a chat request; a field this model does not take is left out, remembered, and the rest sent again. */
  private async ask(body: Json, signal: AbortSignal | undefined): Promise<{ response: Response; clear: () => void; headersIn: () => void }> {
    const model = String(body.model);
    this.shape?.(body);
    const fresh: string[] = [];
    for (;;) {
      for (const field of this.dropped.get(model) ?? []) {
        if (field === 'response_format:json_schema') {
          if (asRecord(body.response_format)?.type === 'json_schema') body.response_format = { type: 'json_object' };
        } else delete body[field];
      }
      try {
        return await this.send('/chat/completions', { method: 'POST', body: JSON.stringify(body) }, signal, model);
      } catch (error) {
        const field = error instanceof ProviderError ? error.badParam : undefined;
        if (!field || body[field] === undefined) {
          // Leaving fields out did not help, so they were not the trouble: do not remember them.
          if (error instanceof ProviderError && error.kind === 'invalid_request') for (const f of fresh) this.dropped.get(model)?.delete(f);
          throw error;
        }
        const softer = field === 'response_format' && asRecord(body.response_format)?.type === 'json_schema';
        const set = this.dropped.get(model) ?? new Set<string>();
        const drop = softer ? 'response_format:json_schema' : field;
        set.add(drop);
        fresh.push(drop);
        this.dropped.set(model, set);
      }
    }
  }

  private mapFetchError(error: unknown, timedOut: boolean, signal: AbortSignal | undefined): ProviderError {
    if (error instanceof ProviderError) return error;
    if (timedOut) return new ProviderError('Provider request timed out', 'timeout', { cause: error });
    if (signal?.aborted) return new ProviderError('Request aborted', 'aborted', { cause: error });
    return new ProviderError('Could not reach the provider', 'network', { cause: error });
  }

  private async httpError(response: Response): Promise<ProviderError> {
    let text = '';
    try {
      text = (await response.text()).slice(0, 6_000);
    } catch {
      /* body unreadable */
    }
    const message = asRecord(asRecord((() => {
      try {
        // Gemini wraps its error in a list.
        const parsed = JSON.parse(text) as unknown;
        return Array.isArray(parsed) ? (parsed[0] as unknown) : parsed;
      } catch {
        return undefined;
      }
    })())?.error)?.message;
    const refusal = response.status === 429 || response.status === 413 ? readRefusal(text, this.now()) : {};
    const retryAfterMs = parseRetryAfter(response.headers.get('retry-after')) ?? refusal.retryAfterMs;
    // An allowance of nothing: this plan does not include the model at all.
    const kind = response.status === 429 && /"quotaValue"\s*:\s*"?0\b|\blimit: 0\b/.test(text) ? 'model_unavailable' : classifyHttpFailure(response.status, text);
    const badParam = kind === 'invalid_request' ? (OPTIONAL.find((f) => text.includes(f)) ?? OPTIONAL.find((f) => (f === 'response_format' && /json.?(schema|mode|object)|structured output|response_?mime|response_?schema/i.test(text)) || (f === 'reasoning_effort' && /thinking|reasoning/i.test(text)))) : undefined;
    return new ProviderError(
      `${this.id} responded with HTTP ${response.status}${typeof message === 'string' ? `: ${message.slice(0, 200)}` : ''}`,
      kind,
      {
        status: response.status,
        ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
        ...(refusal.limit ? { limit: refusal.limit } : {}),
        ...(badParam ? { badParam } : {}),
      },
    );
  }

  async complete(request: ChatRequest, signal?: AbortSignal): Promise<ChatResponse> {
    const body: Json = { ...request, stream: false };
    for (const key of this.stripParams) delete body[key];
    delete body.stream_options;
    const { response, clear } = await this.ask(body, signal);
    try {
      const payload = asRecord(await response.json());
      const choices = payload?.choices;
      if (!payload || !Array.isArray(choices) || choices.length === 0) {
        throw new ProviderError('Provider returned a response without choices', 'bad_response');
      }
      return {
        id: typeof payload.id === 'string' ? payload.id : `chatcmpl-${Date.now()}`,
        object: 'chat.completion',
        created: asNumber(payload.created) ?? Math.floor(Date.now() / 1000),
        model: typeof payload.model === 'string' ? payload.model : request.model,
        choices: choices as ChatResponse['choices'],
        ...(asRecord(payload.usage) ? { usage: payload.usage as unknown as ChatResponse['usage'] } : {}),
      };
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (error instanceof SyntaxError) {
        throw new ProviderError('Provider returned invalid JSON', 'bad_response', { cause: error });
      }
      throw this.mapFetchError(error, false, signal);
    } finally {
      clear();
    }
  }

  async *stream(request: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatChunk> {
    const body: Json = { ...request, stream: true };
    for (const key of this.stripParams) delete body[key];
    if (this.streamUsage) body.stream_options = { include_usage: true };
    else delete body.stream_options;

    const { response, clear, headersIn } = await this.ask(body, signal);
    headersIn();
    if (!response.body) {
      clear();
      throw new ProviderError('Provider returned an empty stream', 'bad_response');
    }

    try {
      for await (const data of readSSE(response.body, this.streamIdleMs)) {
        if (data === '[DONE]') return;
        let chunk: Json | undefined;
        try {
          chunk = asRecord(JSON.parse(data));
        } catch {
          throw new ProviderError('Provider sent a malformed stream chunk', 'bad_response');
        }
        if (!chunk) continue;
        const failure = asRecord(chunk.error);
        if (failure) {
          const status = asNumber(failure.code) ?? 500;
          const text = typeof failure.message === 'string' ? failure.message : '';
          throw new ProviderError(`${this.id} stream error: ${text.slice(0, 200)}`, classifyHttpFailure(status, text), { status });
        }
        yield chunk as unknown as ChatChunk;
      }
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw this.mapFetchError(error, false, signal);
    } finally {
      clear();
    }
  }

  async discoverModels(signal?: AbortSignal): Promise<ModelInfo[]> {
    if (!this.discover) return [];
    const { response, clear } = await this.send('/models', { method: 'GET' }, signal);
    let payload: Json | undefined;
    try {
      payload = asRecord(await response.json());
    } catch {
      throw new ProviderError('Provider returned an invalid model list', 'bad_response');
    } finally {
      clear();
    }
    const rows = Array.isArray(payload?.data) ? (payload.data as unknown[]) : [];
    const models: ModelInfo[] = [];
    for (const row of rows) {
      const item = asRecord(row);
      if (!item || typeof item.id !== 'string' || !item.id || NON_CHAT_ID.test(item.id)) continue;

      const contextWindow =
        asNumber(item.context_length) ?? asNumber(item.context_window) ?? asNumber(item.max_context_length) ?? this.defaultContextWindow;
      const top = asRecord(item.top_provider);
      const maxOutput =
        asNumber(top?.max_completion_tokens) ??
        asNumber(item.max_completion_tokens) ??
        Math.min(this.defaultMaxOutputTokens, contextWindow);

      const capabilities: Capability[] = ['chat'];
      const supported = Array.isArray(item.supported_parameters) ? item.supported_parameters : [];
      const modalities = asRecord(item.architecture)?.input_modalities;
      if (supported.includes('tools') || supported.includes('tool_choice')) capabilities.push('tools');
      if (supported.includes('response_format') || supported.includes('structured_outputs')) capabilities.push('json');
      if (supported.includes('reasoning')) capabilities.push('reasoning');
      if (Array.isArray(modalities) && modalities.includes('image')) capabilities.push('vision');

      const pricing = asRecord(item.pricing);
      const prompt = asNumber(pricing?.prompt);
      const completion = asNumber(pricing?.completion);
      let cost: ModelInfo['cost'] = 'unknown';
      if (this.allModelsFree) cost = 'free';
      else if (prompt !== undefined && completion !== undefined) {
        cost = prompt === 0 && completion === 0 ? 'free' : 'paid';
      }

      models.push({
        id: `${this.id}/${item.id}`,
        provider: this.id,
        upstreamId: item.id,
        ...(typeof item.name === 'string' ? { displayName: item.name } : {}),
        capabilities,
        contextWindow: Math.max(1, Math.floor(contextWindow)),
        maxOutputTokens: Math.max(1, Math.floor(Math.min(maxOutput, contextWindow))),
        cost,
        tier: this.defaultTier,
        enabled: true,
        source: 'discovered',
      });
    }
    return models;
  }
}
