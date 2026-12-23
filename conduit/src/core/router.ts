import type { Candidate, Classification, ModelInfo, ModelLimits, Rejection } from '../types.ts';
import type { HealthTracker } from './health.ts';
import type { QuotaLedger } from './quota.ts';
import type { ModelRegistry } from './registry.ts';

export interface RankInput {
  classification: Classification;
  allowPaid: boolean;
  providers?: string[] | undefined;
  excludeProviders?: string[] | undefined;
  excludeModelIds?: string[] | undefined;
}

export interface RankResult {
  candidates: Candidate[];
  rejected: Rejection[];
}

interface Weights {
  quality: number;
  reliability: number;
  speed: number;
}

const WEIGHTS = {
  simple: { quality: 0.25, reliability: 0.35, speed: 0.4 },
  standard: { quality: 0.45, reliability: 0.35, speed: 0.2 },
  complex: { quality: 0.65, reliability: 0.3, speed: 0.05 },
  speed: { quality: 0.15, reliability: 0.35, speed: 0.5 },
} satisfies Record<string, Weights>;

const PRIOR_LATENCY_MS = 1_500;

function weightsFor(c: Classification): Weights {
  if (c.prefer === 'speed') return WEIGHTS.speed;
  if (c.prefer === 'quality') return WEIGHTS.complex;
  return WEIGHTS[c.complexity];
}

/**
 * Two stages: hard filters (a model that cannot do the job is never considered),
 * then a transparent score. Every rejection carries its reasons so "why was this
 * model not used?" always has an answer in diagnostics.
 */
export class Router {
  private readonly registry: ModelRegistry;
  private readonly health: HealthTracker;
  private readonly quota: QuotaLedger;
  private readonly providerLimits: (provider: string) => ModelLimits | undefined;

  constructor(registry: ModelRegistry, health: HealthTracker, quota: QuotaLedger, providerLimits: (provider: string) => ModelLimits | undefined = () => undefined) {
    this.providerLimits = providerLimits;
    this.registry = registry;
    this.health = health;
    this.quota = quota;
  }

  rank(input: RankInput): RankResult {
    const { classification: c } = input;
    const candidates: Candidate[] = [];
    const rejected: Rejection[] = [];
    const allowed = input.providers?.length ? new Set(input.providers) : undefined;
    const excludedProviders = new Set(input.excludeProviders ?? []);
    const excludedModels = new Set(input.excludeModelIds ?? []);

    for (const model of this.registry.list()) {
      const reasons: string[] = [];
      let retryAfterMs: number | undefined;

      if (!model.enabled) reasons.push('disabled');
      if (excludedModels.has(model.id)) reasons.push('excluded');
      if (allowed && !allowed.has(model.provider)) reasons.push('provider_not_requested');
      if (excludedProviders.has(model.provider)) reasons.push('provider_excluded');

      if (model.cost !== 'free' && !input.allowPaid) {
        reasons.push(model.cost === 'unknown' ? 'cost_unknown_not_verified_free' : 'not_free');
      }

      const missing = c.required.filter((cap) => !model.capabilities.includes(cap));
      if (missing.length > 0) reasons.push(`missing_capability:${missing.join(',')}`);

      if (model.contextWindow < c.estimatedInputTokens + c.maxOutputTokens) {
        reasons.push('context_window_too_small');
      }
      if (model.observedMaxInput !== undefined && c.estimatedInputTokens > model.observedMaxInput) {
        reasons.push('context_overflow_observed');
      }
      if (c.explicitMaxOutput && model.maxOutputTokens < c.maxOutputTokens) {
        reasons.push('max_output_too_small');
      }

      if (!this.health.isAvailable(model)) {
        reasons.push('cooling_down');
        retryAfterMs = this.health.retryAfterMs(model);
      }

      const quota = this.quota.peek(`model:${model.id}`, model.limits, c.estimatedInputTokens);
      if (!quota.ok) {
        reasons.push(`quota_${quota.reason}`);
        retryAfterMs = Math.min(retryAfterMs ?? Number.POSITIVE_INFINITY, quota.retryAfterMs);
      }

      const shared = this.quota.peek(`provider:${model.provider}`, this.providerLimits(model.provider), c.estimatedInputTokens);
      if (!shared.ok) {
        reasons.push(`provider_quota_${shared.reason}`);
        retryAfterMs = Math.max(retryAfterMs ?? 0, shared.retryAfterMs);
      }

      if (reasons.length > 0) {
        rejected.push({
          model: model.id,
          reasons,
          ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
        });
        continue;
      }
      candidates.push(this.score(model, input));
    }

    candidates.sort((a, b) => b.score - a.score || a.model.id.localeCompare(b.model.id));
    return { candidates, rejected };
  }

  private score(model: ModelInfo, input: RankInput): Candidate {
    const c = input.classification;
    const w = weightsFor(c);
    const stats = this.health.stats(model.id);

    const quality = (model.tier - 1) / 4;
    const reliability = stats.successRate;
    const speed = 1 / (1 + (stats.latencyMs ?? PRIOR_LATENCY_MS) / 2_000);

    const matches = c.preferred.filter((cap) => model.capabilities.includes(cap)).length;
    const capabilityBonus = Math.min(0.24, matches * 0.12);
    const longContextBonus = c.preferLongContext && model.contextWindow >= 100_000 ? 0.15 : 0;
    const freeBonus = input.allowPaid && model.cost === 'free' ? 0.3 : 0;

    // Spread load: once a model has used most of its quota, other models look better.
    const pressure = Math.max(
      this.quota.pressure(`model:${model.id}`, model.limits),
      this.quota.pressure(`provider:${model.provider}`, this.providerLimits(model.provider)),
    );
    const pressurePenalty = 0.3 * Math.max(0, (pressure - 0.6) / 0.4);

    const breakdown = {
      quality: w.quality * quality,
      reliability: w.reliability * reliability,
      speed: w.speed * speed,
      capabilityBonus,
      longContextBonus,
      freeBonus,
      pressurePenalty: -pressurePenalty,
    };
    const score = Object.values(breakdown).reduce((sum, part) => sum + part, 0);
    return {
      model,
      score: Number(score.toFixed(6)),
      breakdown: Object.fromEntries(
        Object.entries(breakdown).map(([key, value]) => [key, Number(value.toFixed(4))]),
      ),
    };
  }
}
