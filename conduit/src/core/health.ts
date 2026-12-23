import type { FailureKind } from '../errors.ts';

export type BreakerState = 'closed' | 'open' | 'half_open';

export interface HealthOptions {
  now?: () => number;
  /** Consecutive transient failures before a model's breaker opens. */
  failureThreshold?: number;
  baseCooldownMs?: number;
  maxCooldownMs?: number;
  authCooldownMs?: number;
  /** On a phone a lost connection is the phone's, not the provider's: it is not held against the model. */
  networkIsLocal?: boolean;
}

export interface HealthState {
  models: Record<string, { s: number; l: number | null; n: number; until?: number; why?: FailureKind }>;
  providers: Record<string, { until: number; why: FailureKind }>;
}

interface ModelHealth {
  state: BreakerState;
  consecutiveFailures: number;
  trips: number;
  openUntil: number;
  probeInFlight: boolean;
  successEwma: number;
  latencyEwmaMs: number | null;
  samples: number;
  lastFailure?: FailureKind;
  lastFailureAt?: number;
  lastSuccessAt?: number;
}

export interface HealthSnapshot {
  state: BreakerState;
  consecutiveFailures: number;
  successRate: number;
  latencyMs: number | null;
  samples: number;
  openUntil: string | null;
  lastFailure?: FailureKind;
  lastFailureAt?: string;
  lastSuccessAt?: string;
}

/** Failures that say nothing about the provider's health. */
const NEUTRAL: ReadonlySet<FailureKind> = new Set<FailureKind>([
  'invalid_request',
  'context_length',
  'content_filter',
  'aborted',
  'empty_answer',
]);

const ALPHA = 0.2;
const HOUR = 3_600_000;

/**
 * Per-model circuit breakers plus provider-level cooldowns (for bad credentials).
 * Rate limits are per model, so one throttled model never takes its siblings down.
 */
export class HealthTracker {
  private readonly models = new Map<string, ModelHealth>();
  private readonly providers = new Map<string, { openUntil: number; reason: FailureKind }>();
  private readonly now: () => number;
  private readonly failureThreshold: number;
  private readonly baseCooldownMs: number;
  private readonly maxCooldownMs: number;
  private readonly authCooldownMs: number;
  private readonly networkIsLocal: boolean;

  constructor(options: HealthOptions = {}) {
    this.now = options.now ?? Date.now;
    this.failureThreshold = options.failureThreshold ?? 3;
    this.baseCooldownMs = options.baseCooldownMs ?? 30_000;
    this.maxCooldownMs = options.maxCooldownMs ?? 15 * 60_000;
    this.authCooldownMs = options.authCooldownMs ?? 10 * 60_000;
    this.networkIsLocal = options.networkIsLocal ?? false;
  }

  private entry(id: string): ModelHealth {
    let health = this.models.get(id);
    if (!health) {
      health = {
        state: 'closed',
        consecutiveFailures: 0,
        trips: 0,
        openUntil: 0,
        probeInFlight: false,
        successEwma: 0.9,
        latencyEwmaMs: null,
        samples: 0,
      };
      this.models.set(id, health);
    }
    return health;
  }

  /** Pure check: may this model receive a request right now? */
  isAvailable(model: { id: string; provider: string }): boolean {
    return this.retryAfterMs(model) === 0;
  }

  /** Milliseconds until the model may be tried again (0 when available now). */
  retryAfterMs(model: { id: string; provider: string }): number {
    const t = this.now();
    const provider = this.providers.get(model.provider);
    if (provider && t < provider.openUntil) return provider.openUntil - t;
    const health = this.models.get(model.id);
    if (!health || health.state === 'closed') return 0;
    if (health.state === 'open') return Math.max(0, health.openUntil - t);
    return health.probeInFlight ? 1_000 : 0;
  }

  /** Call right before sending a request: claims the single half-open probe slot. */
  acquire(model: { id: string }): void {
    const health = this.entry(model.id);
    if (health.state === 'open' && this.now() >= health.openUntil) health.state = 'half_open';
    if (health.state === 'half_open') health.probeInFlight = true;
  }

  recordSuccess(model: { id: string }, latencyMs: number): void {
    const health = this.entry(model.id);
    health.state = 'closed';
    health.consecutiveFailures = 0;
    health.trips = 0;
    health.probeInFlight = false;
    health.openUntil = 0;
    health.successEwma = health.successEwma * (1 - ALPHA) + ALPHA;
    health.latencyEwmaMs =
      health.latencyEwmaMs === null
        ? latencyMs
        : health.latencyEwmaMs * (1 - ALPHA) + latencyMs * ALPHA;
    health.samples += 1;
    health.lastSuccessAt = this.now();
  }

  recordFailure(
    model: { id: string; provider: string },
    kind: FailureKind,
    retryAfterMs?: number,
  ): void {
    const health = this.entry(model.id);
    health.probeInFlight = false;
    if (NEUTRAL.has(kind) || (kind === 'network' && this.networkIsLocal)) return;

    const t = this.now();
    health.lastFailure = kind;
    health.lastFailureAt = t;

    // Rate limits, exhausted quotas and missing models are capacity signals handled by the
    // cooldown below. They must not drag down the reliability score, or a briefly throttled
    // model would stay demoted long after it recovered.
    switch (kind) {
      case 'auth':
        // Bad credentials affect every model of the provider.
        this.providers.set(model.provider, {
          openUntil: t + (retryAfterMs ?? this.authCooldownMs),
          reason: kind,
        });
        return;
      case 'model_unavailable':
        this.open(health, HOUR);
        return;
      case 'rate_limited':
        this.open(health, Math.min(this.maxCooldownMs, Math.max(1_000, retryAfterMs ?? 60_000)));
        return;
      case 'quota_exhausted':
        this.open(health, Math.min(24 * HOUR, retryAfterMs ?? 30 * 60_000));
        return;
      default:
        health.successEwma = health.successEwma * (1 - ALPHA);
        health.samples += 1;
        health.consecutiveFailures += 1;
        if (health.state === 'half_open' || health.consecutiveFailures >= this.failureThreshold) {
          health.trips += 1;
          const cooldown = Math.min(
            this.maxCooldownMs,
            this.baseCooldownMs * 2 ** Math.max(0, health.trips - 1),
          );
          this.open(health, cooldown);
        }
    }
  }

  private open(health: ModelHealth, cooldownMs: number): void {
    health.state = 'open';
    health.openUntil = this.now() + cooldownMs;
  }

  /** The whole provider rests (a limit that all its models share, or a key it refuses). */
  restProvider(provider: string, ms: number, reason: FailureKind): void {
    this.providers.set(provider, { openUntil: this.now() + ms, reason });
  }

  /** A new key, or a passed test: forget what was held against this provider. */
  forgive(provider: string): void {
    this.providers.delete(provider);
    for (const [id, health] of this.models) {
      if (id.startsWith(`${provider}/`)) Object.assign(health, { state: 'closed', consecutiveFailures: 0, trips: 0, openUntil: 0, probeInFlight: false });
    }
  }

  exportState(): HealthState {
    const t = this.now();
    const state: HealthState = { models: {}, providers: {} };
    for (const [id, h] of this.models) {
      state.models[id] = {
        s: Number(h.successEwma.toFixed(4)),
        l: h.latencyEwmaMs === null ? null : Math.round(h.latencyEwmaMs),
        n: h.samples,
        ...(h.state === 'open' && h.openUntil > t ? { until: h.openUntil, ...(h.lastFailure ? { why: h.lastFailure } : {}) } : {}),
      };
    }
    for (const [id, p] of this.providers) if (p.openUntil > t) state.providers[id] = { until: p.openUntil, why: p.reason };
    return state;
  }

  importState(raw: unknown): void {
    const state = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<HealthState>;
    const t = this.now();
    const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    for (const [id, m] of Object.entries(state.models ?? {})) {
      if (typeof m !== 'object' || m === null || !num(m.s) || !num(m.n)) continue;
      const health = this.entry(id);
      health.successEwma = Math.min(1, Math.max(0, m.s));
      health.latencyEwmaMs = num(m.l) ? m.l : null;
      health.samples = m.n;
      if (num(m.until) && m.until > t && m.until <= t + 24 * HOUR) {
        health.state = 'open';
        health.openUntil = m.until;
        if (typeof m.why === 'string') health.lastFailure = m.why;
      }
    }
    for (const [id, p] of Object.entries(state.providers ?? {})) {
      if (typeof p === 'object' && p !== null && num(p.until) && p.until > t && p.until <= t + 24 * HOUR) this.providers.set(id, { openUntil: p.until, reason: p.why });
    }
  }

  /** Reliability and latency statistics used by the router. */
  stats(id: string): { successRate: number; latencyMs: number | null; samples: number } {
    const health = this.models.get(id);
    if (!health) return { successRate: 0.9, latencyMs: null, samples: 0 };
    return { successRate: health.successEwma, latencyMs: health.latencyEwmaMs, samples: health.samples };
  }

  snapshot(id: string): HealthSnapshot {
    const health = this.entry(id);
    const iso = (ms: number | undefined) => (ms ? new Date(ms).toISOString() : undefined);
    const openUntil = health.state === 'open' ? iso(health.openUntil) ?? null : null;
    return {
      state: health.state,
      consecutiveFailures: health.consecutiveFailures,
      successRate: Number(health.successEwma.toFixed(3)),
      latencyMs: health.latencyEwmaMs === null ? null : Math.round(health.latencyEwmaMs),
      samples: health.samples,
      openUntil,
      ...(health.lastFailure ? { lastFailure: health.lastFailure } : {}),
      ...(health.lastFailureAt ? { lastFailureAt: iso(health.lastFailureAt)! } : {}),
      ...(health.lastSuccessAt ? { lastSuccessAt: iso(health.lastSuccessAt)! } : {}),
    };
  }

  providerSnapshots(): Array<{ provider: string; openUntil: string; reason: FailureKind }> {
    const t = this.now();
    return [...this.providers.entries()]
      .filter(([, value]) => value.openUntil > t)
      .map(([provider, value]) => ({
        provider,
        openUntil: new Date(value.openUntil).toISOString(),
        reason: value.reason,
      }));
  }
}
