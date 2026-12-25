/**
 * Embedded mode: run Conduit inside an app (a phone WebView, a browser, a Node script) using the
 * API keys the app already holds. No server, no separate keys: the app hands over what it has,
 * and Conduit decides which model answers, moves on when one is busy, and keeps track of limits.
 *
 * This file uses only web-standard APIs (fetch, crypto.randomUUID), so it runs unchanged in a browser.
 */
import { Conduit } from './core/engine.ts';
import { HealthTracker } from './core/health.ts';
import { QuotaLedger, type DayKind } from './core/quota.ts';
import { ModelRegistry } from './core/registry.ts';
import { OpenAICompatibleProvider } from './providers/openai-compatible.ts';
import type { Capability, ChatMessage, ChatRequest, ModelInfo, ModelLimits, Prefer, RouteTrace, Usage } from './types.ts';

export interface EmbeddedProvider {
  /** Short id, no slash. Reported back as the answering provider. */
  id: string;
  /** OpenAI-compatible base URL, for example https://api.groq.com/openai/v1 */
  baseUrl: string;
  apiKey: string;
  /** Chat model ids the app already knows work with this key. */
  models: string[];
  /** True only when the key is on a free plan. Paid or unknown stays out unless `allowPaid` is set. */
  free: boolean;
  /** The model the user picked for this provider (gets a small ranking boost). */
  preferred?: string;
  /** Largest context window to assume when a model is not known better. Default 32768. */
  contextWindow?: number;
  /** Request fields this provider rejects. They are dropped before sending. */
  stripParams?: string[];
  /** Provider accepts the stream_options usage flag. Default false (safer for third parties). */
  streamUsage?: boolean;
  /** Privacy label. True when the provider may train on prompts on this plan. Unknown counts as true. */
  trainsOnPrompts?: boolean;
  /** What is known about its models, by id. Beats every guess from the name. */
  known?: Record<string, Partial<Pick<ModelInfo, 'tier' | 'capabilities' | 'contextWindow' | 'maxOutputTokens' | 'limits'>>>;
  /** Limits counted over all its models together. */
  sharedLimits?: ModelLimits;
  /** When its day begins. Default: any 24 hours. */
  day?: DayKind;
  limitHeaders?: 'groq';
  /** Extra tokens allowed for thinking, on top of the answer asked for. */
  thinking?: number;
}

export interface EmbeddedOptions {
  providers: EmbeddedProvider[];
  /** Allow models that are paid or of unknown cost. Default false (strict free). */
  allowPaid?: boolean;
  /** Per-call time allowed (ms). Default 45000. */
  timeoutMs?: number;
  /**
   * Private mode: skip any provider that may train on prompts (`trainsOnPrompts` true or not stated).
   * Default false.
   */
  privateOnly?: boolean;
  fetchImpl?: typeof fetch;
  now?: () => number;
  /** What `exportState` gave last time. */
  state?: unknown;
  /** Time allowed for the first words of a stream before the next model is tried (ms). Default: no limit. */
  firstOutputMs?: number;
  maxCandidates?: number;
  /**
   * The caller is a person with a phone: a lost connection is the phone's own, time-outs are not repeated, and a request that
   * one service calls invalid is tried with the next.
   */
  handheld?: boolean;
}

export interface EmbeddedChatInput {
  system?: string;
  messages: ChatMessage[];
  max?: number;
  temperature?: number;
  /** Restrict this call to one provider id. */
  provider?: string;
  /** Only this model, by its full id ('groq/openai/gpt-oss-120b'). No other answers in its place. */
  model?: string;
  prefer?: Prefer;
  /** Capabilities the model must have, for example ['vision']. */
  capabilities?: Capability[];
  signal?: AbortSignal;
  /** Leave these providers out. */
  exclude?: string[];
  /** How hard to think. Left out for a model that does not take it. */
  effort?: 'low' | 'medium' | 'high';
  /** The shape a JSON answer must have. */
  format?: { type: string; [key: string]: unknown };
}

export interface EmbeddedChatResult {
  text: string;
  provider: string;
  model: string;
  attempts: number;
  trace: RouteTrace | undefined;
}

/** Quality guess from the model name. A hint for ranking, never a measurement. */
export function guessTier(modelId: string): 1 | 2 | 3 | 4 | 5 {
  const id = modelId.toLowerCase();
  if (/(embed|whisper|tts|guard)/.test(id)) return 1;
  if (/(\b|[-_/])(pro|opus|405b|235b|120b|ultra)(\b|[-_:])/.test(id)) return 5;
  if (/(70b|72b|32b|large|sonnet|deepseek|gpt-4\.1(?!-mini|-nano)|grok-[34])/.test(id)) return 4;
  if (/(lite|nano|small|tiny|(^|[-_/:])[1-9]b\b|(^|[-_/:])1[0-4]b\b|[-_.][1-9]b\b|[-_.]1[0-4]b\b)/.test(id)) return 2;
  if (/(flash|[-_/:]mini\b|medium|27b|24b|20b|scout|maverick|qwen|gemma-3)/.test(id)) return 3;
  return 3;
}

export function guessCapabilities(modelId: string): Capability[] {
  const id = modelId.toLowerCase();
  const caps: Capability[] = ['chat', 'code', 'json'];
  if (/(pro|120b|70b|r1|reason|thinking|gpt-oss|o\d|grok-[34]|deepseek|qwen3)/.test(id)) caps.push('reasoning');
  if (/(gemini|gpt-4|gpt-5|vision|vl\b|llama-4|pixtral|gemma-3|grok-[34]|mistral-small-3)/.test(id)) caps.push('vision');
  return caps;
}

function toModelInfo(provider: EmbeddedProvider, upstreamId: string, allowPaid: boolean): ModelInfo {
  const known = provider.known?.[upstreamId];
  const contextWindow = known?.contextWindow ?? provider.contextWindow ?? 32_768;
  const tier = known?.tier ?? guessTier(upstreamId);
  const boosted = provider.preferred === upstreamId ? (Math.min(5, tier + 1) as 1 | 2 | 3 | 4 | 5) : tier;
  return {
    id: `${provider.id}/${upstreamId}`,
    provider: provider.id,
    upstreamId,
    capabilities: known?.capabilities ?? guessCapabilities(upstreamId),
    contextWindow,
    maxOutputTokens: Math.min(known?.maxOutputTokens ?? 4_096, contextWindow),
    ...(known?.limits ? { limits: known.limits } : {}),
    cost: provider.free ? 'free' : allowPaid ? 'paid' : 'unknown',
    tier: boosted,
    enabled: true,
    source: 'configured',
  };
}

export type EmbeddedStreamEvent =
  /** First output arrived. The answering model is now fixed for this reply. */
  | { type: 'start'; provider: string; model: string; attempts: number }
  | { type: 'delta'; text: string }
  | ({ type: 'done' } & EmbeddedChatResult & { usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } });

export interface EmbeddedState {
  quota: ReturnType<QuotaLedger['exportState']>;
  health: ReturnType<HealthTracker['exportState']>;
  dropped: Record<string, Record<string, string[]>>;
}

/** Some models think aloud inside the answer. The reader gets the answer only. */
export function withoutThinking(text: string): string {
  return text.replace(/<think(?:ing)?>[\s\S]*?(?:<\/think(?:ing)?>|$)/g, '').trimStart();
}

export interface EmbeddedConduit {
  engine: Conduit;
  /** Providers actually registered (those with a key and at least one model). */
  providers: string[];
  /** Providers left out because of Private mode. */
  skippedForPrivacy: string[];
  /** Counts, health and what was learned, to be saved and handed back as `state`. Holds no key and no text. */
  exportState(): EmbeddedState;
  chat(input: EmbeddedChatInput): Promise<EmbeddedChatResult>;
  /**
   * Streaming chat. Fails over between providers until the first output arrives, then commits.
   * If the stream breaks after output began it throws a ConduitError with code `stream_interrupted`;
   * the text received so far is whatever the caller already collected from `delta` events.
   */
  stream(input: EmbeddedChatInput): AsyncGenerator<EmbeddedStreamEvent>;
}

/** Builds an engine from the keys and models an app already holds. */
export function createEmbeddedConduit(options: EmbeddedOptions): EmbeddedConduit {
  const registry = new ModelRegistry();
  const providers: string[] = [];
  const skippedForPrivacy: string[] = [];
  const saved = (typeof options.state === 'object' && options.state !== null ? options.state : {}) as Partial<EmbeddedState>;
  const adapters = new Map<string, OpenAICompatibleProvider>();
  const byId = new Map(options.providers.map((p) => [p.id, p]));
  const now = options.now ?? Date.now;
  const handheld = options.handheld === true;
  const quota = new QuotaLedger(now, (key) => byId.get(key.slice(key.indexOf(':') + 1).split('/')[0]!)?.day ?? 'rolling');
  const health = new HealthTracker({ now, networkIsLocal: handheld });
  quota.importState(saved.quota);
  health.importState(saved.health);
  for (const p of options.providers) {
    if (!p.apiKey || p.models.length === 0) continue;
    if (options.privateOnly === true && p.trainsOnPrompts !== false) {
      skippedForPrivacy.push(p.id);
      continue;
    }
    const adapter = new OpenAICompatibleProvider({
      id: p.id,
      baseUrl: p.baseUrl,
      apiKey: p.apiKey,
      timeoutMs: options.timeoutMs ?? 45_000,
      streamUsage: p.streamUsage ?? false,
      ...(p.stripParams ? { stripParams: p.stripParams } : {}),
      ...(p.limitHeaders ? { limitHeaders: p.limitHeaders } : {}),
      onReport: (model, report) => quota.observe(`model:${p.id}/${model}`, report),
      dropped: saved.dropped?.[p.id] ?? {},
      now,
      ...(p.thinking
        ? {
            shape: (body: Record<string, unknown>) => {
              if (typeof body.max_tokens === 'number') body.max_tokens += p.thinking!;
              if (p.id === 'groq' && String(body.model).startsWith('qwen/')) body.reasoning_format = 'parsed';
            },
          }
        : {}),
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    });
    registry.registerProvider(
      adapter,
      p.models.map((m) => toModelInfo(p, m, options.allowPaid === true)),
    );
    adapters.set(p.id, adapter);
    providers.push(p.id);
  }

  const engine = new Conduit({
    registry,
    // The app is single-user and privacy-first: nothing is kept between calls.
    cache: null,
    health,
    quota,
    providerLimits: (id) => byId.get(id)?.sharedLimits,
    tryNextOnInvalid: handheld,
    networkIsLocal: handheld,
    retryTimeouts: !handheld,
    ...(options.firstOutputMs ? { firstOutputMs: options.firstOutputMs } : {}),
    maxCandidates: options.maxCandidates ?? 4,
    maxAttemptsPerModel: 2,
    backoffBaseMs: 250,
    backoffMaxMs: 1_500,
    ...(options.now ? { now: options.now } : {}),
  });

  function buildRequest(input: EmbeddedChatInput, stream: boolean): ChatRequest {
    const messages: ChatMessage[] = input.system
      ? [{ role: 'system', content: input.system }, ...input.messages]
      : input.messages;
    return {
        model: input.model ?? 'auto',
        messages,
        stream,
        ...(stream ? { stream_options: { include_usage: true } } : {}),
        ...(input.max === undefined ? {} : { max_tokens: input.max }),
        ...(input.temperature === undefined ? {} : { temperature: input.temperature }),
        ...(input.effort ? { reasoning_effort: input.effort } : {}),
        ...(input.format ? { response_format: input.format } : {}),
        x_conduit: {
          costMode: options.allowPaid ? 'allow_paid' : 'strict_free',
          ...(input.provider ? { providers: [input.provider] } : {}),
          ...(input.exclude?.length ? { excludeProviders: input.exclude } : {}),
          ...(input.prefer ? { prefer: input.prefer } : {}),
          ...(input.capabilities ? { capabilities: input.capabilities } : {}),
        },
    };
  }

  function context(input: EmbeddedChatInput) {
    return {
      appId: 'embedded',
      allowPaid: options.allowPaid === true,
      ...(input.signal ? { signal: input.signal } : {}),
    };
  }

  function splitModel(provider: string, fullId: string): string {
    // Report the provider's own model name, without the `provider/` prefix Conduit adds.
    return provider && fullId.startsWith(`${provider}/`) ? fullId.slice(provider.length + 1) : fullId;
  }

  async function chat(input: EmbeddedChatInput): Promise<EmbeddedChatResult> {
    const response = await engine.chat(buildRequest(input, false), context(input));
    const text = response.choices[0]?.message.content;
    const trace = response.x_conduit;
    const selected = trace?.selected;
    const provider = selected?.provider ?? '';
    const fullId = selected?.model ?? response.model;
    return {
      text: typeof text === 'string' ? withoutThinking(text) : '',
      provider,
      model: splitModel(provider, fullId),
      attempts: trace?.attempts.length ?? 1,
      trace,
    };
  }

  async function* stream(input: EmbeddedChatInput): AsyncGenerator<EmbeddedStreamEvent> {
    let text = '';
    let raw = '';
    let provider = '';
    let model = '';
    let trace: RouteTrace | undefined;
    let usage: Usage | undefined;
    let started = false;
    for await (const chunk of engine.chatStream(buildRequest(input, true), context(input))) {
      if (chunk.x_conduit) trace = chunk.x_conduit;
      if (chunk.usage) usage = chunk.usage;
      if (!started) {
        started = true;
        const sel = trace?.selected;
        provider = sel?.provider ?? '';
        model = splitModel(provider, sel?.model ?? chunk.model);
        yield { type: 'start', provider, model, attempts: trace?.attempts.length ?? 1 };
      }
      const delta = chunk.choices[0]?.delta?.content;
      if (typeof delta === 'string' && delta.length > 0) {
        raw += delta;
        // Hold back a tail that may be the start of a thinking mark.
        const clean = withoutThinking(raw.replace(/<\/?[a-z]{0,8}$/, ''));
        if (clean.length > text.length) {
          const fresh = clean.slice(text.length);
          text = clean;
          yield { type: 'delta', text: fresh };
        }
      }
    }
    const whole = withoutThinking(raw);
    if (whole.length > text.length) {
      yield { type: 'delta', text: whole.slice(text.length) };
      text = whole;
    }
    yield {
      type: 'done',
      text,
      provider,
      model,
      attempts: trace?.attempts.length ?? 1,
      trace,
      ...(usage ? { usage } : {}),
    };
  }

  function exportState(): EmbeddedState {
    const dropped: EmbeddedState['dropped'] = {};
    for (const [id, adapter] of adapters) {
      const models = [...adapter.dropped].filter(([, fields]) => fields.size > 0).map(([m, fields]) => [m, [...fields]] as const);
      if (models.length > 0) dropped[id] = Object.fromEntries(models) as Record<string, string[]>;
    }
    return { quota: quota.exportState(), health: health.exportState(), dropped };
  }

  return { engine, providers, skippedForPrivacy, exportState, chat, stream };
}
