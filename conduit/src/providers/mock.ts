import { ProviderError, type FailureKind } from '../errors.ts';
import type {
  ChatChunk,
  ChatRequest,
  ChatResponse,
  FinishReason,
  ModelInfo,
  ToolCall,
} from '../types.ts';
import { contentToText } from '../util/tokens.ts';
import type { ProviderAdapter } from './provider.ts';

export type MockBehavior =
  | {
      kind: 'ok';
      content?: string;
      finish?: FinishReason;
      toolCalls?: ToolCall[];
      delayMs?: number;
      promptTokens?: number;
      completionTokens?: number;
    }
  | { kind: 'error'; failure: FailureKind; status?: number; retryAfterMs?: number; message?: string }
  /** Streams `after` chunks, then fails like a dropped connection. */
  | { kind: 'break_stream'; after: number }
  /** Never answers until the request is aborted. */
  | { kind: 'hang' };

export interface MockCall {
  model: string;
  stream: boolean;
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ProviderError('aborted', 'aborted'));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new ProviderError('aborted', 'aborted'));
      },
      { once: true },
    );
  });
}

/**
 * Deterministic in-process provider for tests and offline development.
 * Behaviours are scripted per model and consumed in order; the last one repeats.
 * This is how the engine's failure handling is tested without spending real quota.
 */
export class MockProvider implements ProviderAdapter {
  readonly id: string;
  readonly calls: MockCall[] = [];
  private readonly scripts = new Map<string, MockBehavior[]>();
  private readonly models: ModelInfo[];

  constructor(id: string, models: ModelInfo[] = []) {
    this.id = id;
    this.models = models;
  }

  script(upstreamId: string, ...behaviors: MockBehavior[]): this {
    this.scripts.set(upstreamId, behaviors);
    return this;
  }

  reset(): void {
    this.calls.length = 0;
    this.scripts.clear();
  }

  callsTo(upstreamId: string): number {
    return this.calls.filter((call) => call.model === upstreamId).length;
  }

  private next(upstreamId: string): MockBehavior {
    const queue = this.scripts.get(upstreamId);
    if (!queue || queue.length === 0) return { kind: 'ok' };
    return queue.length > 1 ? queue.shift()! : queue[0]!;
  }

  private fail(behavior: Extract<MockBehavior, { kind: 'error' }>): never {
    throw new ProviderError(behavior.message ?? `mock ${behavior.failure}`, behavior.failure, {
      ...(behavior.status === undefined ? {} : { status: behavior.status }),
      ...(behavior.retryAfterMs === undefined ? {} : { retryAfterMs: behavior.retryAfterMs }),
    });
  }

  private text(request: ChatRequest, behavior: Extract<MockBehavior, { kind: 'ok' }>): string {
    if (behavior.content !== undefined) return behavior.content;
    const last = [...request.messages].reverse().find((m) => m.role === 'user');
    return `mock:${request.model}:${last ? contentToText(last.content) : ''}`;
  }

  async complete(request: ChatRequest, signal?: AbortSignal): Promise<ChatResponse> {
    this.calls.push({ model: request.model, stream: false });
    const behavior = this.next(request.model);
    if (behavior.kind === 'error') this.fail(behavior);
    if (behavior.kind === 'hang') {
      await wait(60_000, signal);
    }
    if (behavior.kind !== 'ok') throw new ProviderError('unsupported mock behaviour for complete()', 'unknown');
    if (behavior.delayMs) await wait(behavior.delayMs, signal);
    const content = this.text(request, behavior);
    const promptTokens = behavior.promptTokens ?? Math.ceil(JSON.stringify(request.messages).length / 4);
    const completionTokens = behavior.completionTokens ?? Math.ceil(content.length / 4);
    return {
      id: `mock-${this.calls.length}`,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: request.model,
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: behavior.toolCalls ? null : content,
            ...(behavior.toolCalls ? { tool_calls: behavior.toolCalls } : {}),
          },
          finish_reason: behavior.finish ?? (behavior.toolCalls ? 'tool_calls' : 'stop'),
        },
      ],
      usage: {
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: promptTokens + completionTokens,
      },
    };
  }

  async *stream(request: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatChunk> {
    this.calls.push({ model: request.model, stream: true });
    const behavior = this.next(request.model);
    if (behavior.kind === 'error') this.fail(behavior);
    if (behavior.kind === 'hang') await wait(60_000, signal);

    const base = { id: `mock-${this.calls.length}`, object: 'chat.completion.chunk' as const, created: Math.floor(Date.now() / 1000), model: request.model };
    const okBehavior: Extract<MockBehavior, { kind: 'ok' }> = behavior.kind === 'ok' ? behavior : { kind: 'ok', content: 'partial words before the connection drops' };
    if (okBehavior.delayMs) await wait(okBehavior.delayMs, signal);

    const content = this.text(request, okBehavior);
    const words = content.split(/(?<= )/);
    yield { ...base, choices: [{ index: 0, delta: { role: 'assistant', content: '' }, finish_reason: null }] };

    let emitted = 1;
    for (const word of words) {
      if (behavior.kind === 'break_stream' && emitted > behavior.after) {
        throw new ProviderError('mock connection dropped', 'network');
      }
      yield { ...base, choices: [{ index: 0, delta: { content: word }, finish_reason: null }] };
      emitted += 1;
    }
    if (behavior.kind === 'break_stream') throw new ProviderError('mock connection dropped', 'network');

    yield {
      ...base,
      choices: [{ index: 0, delta: {}, finish_reason: okBehavior.finish ?? 'stop' }],
    };
    const promptTokens = okBehavior.promptTokens ?? Math.ceil(JSON.stringify(request.messages).length / 4);
    const completionTokens = okBehavior.completionTokens ?? Math.ceil(content.length / 4);
    yield {
      ...base,
      choices: [],
      usage: {
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: promptTokens + completionTokens,
      },
    };
  }

  async discoverModels(): Promise<ModelInfo[]> {
    return this.models;
  }
}

/** Builds a ModelInfo with sensible test defaults. */
export function mockModel(provider: string, upstreamId: string, overrides: Partial<ModelInfo> = {}): ModelInfo {
  return {
    id: `${provider}/${upstreamId}`,
    provider,
    upstreamId,
    capabilities: ['chat', 'code', 'tools', 'json'],
    contextWindow: 32_000,
    maxOutputTokens: 4_096,
    cost: 'free',
    tier: 3,
    enabled: true,
    source: 'configured',
    ...overrides,
  };
}
