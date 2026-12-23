import type { ModelInfo } from '../types.ts';
import type { ProviderAdapter } from '../providers/provider.ts';

/**
 * Catalogue of known models. Models come from two places: operator configuration
 * (authoritative) and provider discovery (best effort). Configured entries win.
 * Anything the catalogue cannot know stays unknown (for example `cost: 'unknown'`),
 * and unknown cost is never treated as free.
 */
export class ModelRegistry {
  private readonly models = new Map<string, ModelInfo>();
  private readonly adapters = new Map<string, ProviderAdapter>();
  private readonly configured = new Map<string, ModelInfo[]>();
  private readonly discovered = new Map<string, ModelInfo[]>();

  registerProvider(adapter: ProviderAdapter, configuredModels: ModelInfo[] = []): void {
    this.adapters.set(adapter.id, adapter);
    this.configured.set(adapter.id, configuredModels);
    this.rebuild(adapter.id);
  }

  /** Re-runs discovery for a provider. Failures leave the previous catalogue untouched. */
  async refreshProvider(
    providerId: string,
    signal?: AbortSignal,
  ): Promise<{ discovered: number; error?: string }> {
    const adapter = this.adapters.get(providerId);
    if (!adapter?.discoverModels) return { discovered: 0 };
    try {
      const found = await adapter.discoverModels(signal);
      this.discovered.set(providerId, found);
      this.rebuild(providerId);
      return { discovered: found.length };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { discovered: this.discovered.get(providerId)?.length ?? 0, error: message.slice(0, 200) };
    }
  }

  private rebuild(providerId: string): void {
    const previous = new Map<string, ModelInfo>();
    for (const [id, model] of this.models) {
      if (model.provider === providerId) {
        previous.set(id, model);
        this.models.delete(id);
      }
    }
    const configured = this.configured.get(providerId) ?? [];
    const discovered = this.discovered.get(providerId) ?? [];
    const discoveredByUpstream = new Map(discovered.map((m) => [m.upstreamId, m]));
    const configuredUpstream = new Set(configured.map((m) => m.upstreamId));
    const merged = [
      ...discovered.filter((m) => !configuredUpstream.has(m.upstreamId)),
      ...configured.map((entry) => ModelRegistry.mergeConfigured(entry, discoveredByUpstream.get(entry.upstreamId))),
    ];
    for (const model of merged) {
      const learned = previous.get(model.id)?.observedMaxInput;
      this.models.set(model.id, learned === undefined ? { ...model } : { ...model, observedMaxInput: learned });
    }
  }

  /**
   * Operator configuration wins, but only for the fields the operator actually set.
   * A config entry that just sets `tier` keeps the discovered price, context window and capabilities.
   */
  private static mergeConfigured(configured: ModelInfo, discovered: ModelInfo | undefined): ModelInfo {
    const { explicit, ...entry } = configured;
    if (!discovered || !explicit) return entry;
    const merged: ModelInfo = {
      ...discovered,
      id: entry.id,
      provider: entry.provider,
      upstreamId: entry.upstreamId,
      enabled: entry.enabled,
      source: 'configured',
    };
    for (const key of explicit) {
      (merged as unknown as Record<string, unknown>)[key] = configured[key];
    }
    return merged;
  }

  get(id: string): ModelInfo | undefined {
    return this.models.get(id);
  }

  list(): ModelInfo[] {
    return [...this.models.values()];
  }

  adapter(providerId: string): ProviderAdapter | undefined {
    return this.adapters.get(providerId);
  }

  providerIds(): string[] {
    return [...this.adapters.keys()];
  }

  setEnabled(id: string, enabled: boolean): boolean {
    const model = this.models.get(id);
    if (!model) return false;
    model.enabled = enabled;
    return true;
  }

  /** A provider rejected `estimatedTokens` as too long: remember the ceiling. */
  noteContextOverflow(model: ModelInfo, estimatedTokens: number): void {
    const stored = this.models.get(model.id);
    if (!stored) return;
    const ceiling = Math.max(256, estimatedTokens - 1);
    stored.observedMaxInput = Math.min(stored.observedMaxInput ?? Number.POSITIVE_INFINITY, ceiling);
  }
}
