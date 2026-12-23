import { Conduit } from '../src/core/engine.ts';
import { ModelRegistry } from '../src/core/registry.ts';
import type { ResponseCache } from '../src/core/cache.ts';
import type { ChatChunk, ChatRequest, ModelInfo } from '../src/types.ts';
import { MockProvider, mockModel } from '../src/testing.ts';

export interface SetupOptions {
  big?: Partial<ModelInfo>;
  small?: Partial<ModelInfo>;
  mid?: Partial<ModelInfo>;
  paid?: Partial<ModelInfo>;
  cache?: ResponseCache | null;
  maxAttemptsPerModel?: number;
}

/**
 * Two mock providers, four models:
 *   alpha/big (tier 5), alpha/small (tier 2), beta/mid (tier 3), beta/paid (tier 5, NOT free).
 */
export function setup(options: SetupOptions = {}) {
  const clock = { t: 1_700_000_000_000 };
  const now = () => clock.t;
  const registry = new ModelRegistry();
  const alpha = new MockProvider('alpha');
  const beta = new MockProvider('beta');
  registry.registerProvider(alpha, [
    mockModel('alpha', 'big', { tier: 5, ...options.big }),
    mockModel('alpha', 'small', { tier: 2, ...options.small }),
  ]);
  registry.registerProvider(beta, [
    mockModel('beta', 'mid', { tier: 3, ...options.mid }),
    mockModel('beta', 'paid', { tier: 5, cost: 'paid', ...options.paid }),
  ]);
  const engine = new Conduit({
    registry,
    now,
    sleep: async () => {},
    cache: options.cache === undefined ? null : options.cache,
    ...(options.maxAttemptsPerModel === undefined ? {} : { maxAttemptsPerModel: options.maxAttemptsPerModel }),
  });
  return { engine, alpha, beta, registry, clock };
}

export function userRequest(text = 'Say hello.', extra: Partial<ChatRequest> = {}): ChatRequest {
  return { model: 'auto', messages: [{ role: 'user', content: text }], ...extra };
}

export async function collect(generator: AsyncGenerator<ChatChunk>): Promise<ChatChunk[]> {
  const chunks: ChatChunk[] = [];
  for await (const chunk of generator) chunks.push(chunk);
  return chunks;
}

export function textOf(chunks: ChatChunk[]): string {
  return chunks.map((c) => c.choices[0]?.delta?.content ?? '').join('');
}
