import type { ChatChunk, ChatRequest, ChatResponse, ModelInfo } from '../types.ts';

/**
 * What the engine needs from any provider. Adapters translate between this and a
 * vendor API and MUST throw `ProviderError` (already classified) on failure.
 *
 * `request.model` is the provider's own model id (not the Conduit `provider/model` id)
 * and `x_conduit` has already been stripped.
 */
export interface ProviderAdapter {
  readonly id: string;
  complete(request: ChatRequest, signal?: AbortSignal): Promise<ChatResponse>;
  stream(request: ChatRequest, signal?: AbortSignal): AsyncIterable<ChatChunk>;
  /** Lists models the provider currently serves. Optional. */
  discoverModels?(signal?: AbortSignal): Promise<ModelInfo[]>;
}
