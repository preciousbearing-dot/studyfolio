import type { ModelLimits } from '../types.ts';

interface Event {
  t: number;
  tokens: number;
}

/** What a provider said about its own limits in an answer (headers) or a refusal (body). Beats our own counting. */
export interface QuotaReport {
  limits?: ModelLimits;
  remainingRequestsDay?: number;
  remainingTokensMinute?: number;
  /** When the day's allowance is full again (epoch ms). */
  dayResetsAt?: number;
  minuteResetsAt?: number;
}

export type QuotaReason = 'rpm' | 'rpd' | 'tpm' | 'tpd' | 'too_big';
export type QuotaCheck = { ok: true } | { ok: false; reason: QuotaReason; retryAfterMs: number };
/** When a provider's day begins: 24 rolling hours (safe when unknown), midnight UTC, or midnight in California. */
export type DayKind = 'rolling' | 'utc' | 'pacific';

export interface QuotaState {
  events: Record<string, Array<[number, number]>>;
  learned: Record<string, ModelLimits>;
  floors: Record<string, { day?: [number, number]; minute?: [number, number] }>;
}

const MINUTE = 60_000;
const DAY = 86_400_000;
const LIMIT_KEYS = ['rpm', 'rpd', 'tpm', 'tpd'] as const;

/** Milliseconds since midnight in California, whatever the phone's own time zone. */
function sincePacificMidnight(t: number): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0) || 0;
  return ((get('hour') % 24) * 3_600 + get('minute') * 60 + get('second')) * 1_000 + (t % 1_000);
}

export function dayStart(t: number, kind: DayKind): number {
  if (kind === 'utc') return Math.floor(t / DAY) * DAY;
  if (kind === 'pacific') return t - sincePacificMidnight(t);
  return t - DAY;
}

/**
 * Local usage ledger. The engine counts its own traffic and steers away from a model before it refuses.
 * What the provider itself reports (headers, refusals) wins over our count, because the same key may be
 * used elsewhere too. The whole ledger can be saved and given back, so closing the app forgets nothing.
 */
export class QuotaLedger {
  private readonly events = new Map<string, Event[]>();
  private readonly learned = new Map<string, ModelLimits>();
  /** The provider's own word: this much left at this moment, until then. */
  private readonly floors = new Map<string, { day?: { left: number; until: number }; minute?: { left: number; until: number } }>();
  private readonly now: () => number;
  private readonly dayOf: (key: string) => DayKind;

  constructor(now: () => number = Date.now, dayOf: (key: string) => DayKind = () => 'rolling') {
    this.now = now;
    this.dayOf = dayOf;
  }

  private prune(key: string, t: number): Event[] {
    const list = this.events.get(key) ?? [];
    let drop = 0;
    while (drop < list.length && list[drop]!.t <= t - DAY) drop += 1;
    if (drop > 0) list.splice(0, drop);
    this.events.set(key, list);
    return list;
  }

  private since(list: Event[], from: number, t: number): { requests: number; tokens: number; oldest: number } {
    let requests = 0;
    let tokens = 0;
    let oldest = t;
    for (let i = list.length - 1; i >= 0 && list[i]!.t > from; i -= 1) {
      requests += 1;
      tokens += list[i]!.tokens;
      oldest = list[i]!.t;
    }
    return { requests, tokens, oldest };
  }

  private day(key: string, list: Event[], t: number) {
    const kind = this.dayOf(key);
    const used = this.since(list, dayStart(t, kind) - (kind === 'rolling' ? 0 : 1), t);
    const again = kind === 'rolling' ? used.oldest + DAY : dayStart(t, kind) + DAY;
    return { ...used, retryAfterMs: Math.max(1, again - t) };
  }

  /** The limits in force: what was learned from the provider, else what was configured. */
  limitsOf(key: string, configured?: ModelLimits): ModelLimits | undefined {
    const learned = this.learned.get(key);
    return learned || configured ? { ...configured, ...learned } : undefined;
  }

  /** Would a request be admitted right now? Does not record anything. */
  peek(key: string, configured: ModelLimits | undefined, estTokens: number): QuotaCheck {
    const t = this.now();
    const floor = this.floors.get(key);
    if (floor?.day && t < floor.day.until && floor.day.left < 1) return { ok: false, reason: 'rpd', retryAfterMs: floor.day.until - t };
    if (floor?.minute && t < floor.minute.until && floor.minute.left < estTokens) return { ok: false, reason: 'tpm', retryAfterMs: floor.minute.until - t };
    const limits = this.limitsOf(key, configured);
    if (!limits) return { ok: true };
    // It could never fit, however long we wait.
    if ((limits.tpm !== undefined && estTokens > limits.tpm) || (limits.tpd !== undefined && estTokens > limits.tpd)) {
      return { ok: false, reason: 'too_big', retryAfterMs: DAY };
    }
    const list = this.prune(key, t);
    if (limits.rpm !== undefined || limits.tpm !== undefined) {
      const minute = this.since(list, t - MINUTE, t);
      const retryAfterMs = Math.max(1, minute.oldest + MINUTE - t);
      if (limits.rpm !== undefined && minute.requests + 1 > limits.rpm) return { ok: false, reason: 'rpm', retryAfterMs };
      if (limits.tpm !== undefined && minute.tokens + estTokens > limits.tpm) return { ok: false, reason: 'tpm', retryAfterMs };
    }
    if (limits.rpd !== undefined || limits.tpd !== undefined) {
      const day = this.day(key, list, t);
      if (limits.rpd !== undefined && day.requests + 1 > limits.rpd) return { ok: false, reason: 'rpd', retryAfterMs: day.retryAfterMs };
      if (limits.tpd !== undefined && day.tokens + estTokens > limits.tpd) return { ok: false, reason: 'tpd', retryAfterMs: day.retryAfterMs };
    }
    return { ok: true };
  }

  /** Atomically check and record. Returns the check result. */
  admit(key: string, limits: ModelLimits | undefined, estTokens: number): QuotaCheck {
    const check = this.peek(key, limits, estTokens);
    if (check.ok) this.record(key, estTokens);
    return check;
  }

  record(key: string, tokens: number): void {
    const t = this.now();
    this.prune(key, t).push({ t, tokens: Math.max(0, Math.round(tokens)) });
    const floor = this.floors.get(key);
    if (floor?.day) floor.day.left -= 1;
    if (floor?.minute) floor.minute.left -= tokens;
  }

  /** The real size of the last request, once the provider has told it. */
  settle(key: string, actualTokens: number): void {
    const last = this.events.get(key)?.at(-1);
    if (last && Number.isFinite(actualTokens) && actualTokens >= 0) last.tokens = Math.round(actualTokens);
  }

  /** The provider's own word about this key. */
  observe(key: string, report: QuotaReport): void {
    if (report.limits) {
      const known: ModelLimits = { ...this.learned.get(key) };
      for (const k of LIMIT_KEYS) {
        const value = report.limits[k];
        if (value !== undefined && Number.isFinite(value) && value >= 0) known[k] = value;
      }
      this.learned.set(key, known);
    }
    const t = this.now();
    const floor = this.floors.get(key) ?? {};
    if (report.remainingRequestsDay !== undefined) {
      const kind = this.dayOf(key);
      floor.day = { left: report.remainingRequestsDay, until: Math.min(t + DAY, report.dayResetsAt ?? (kind === 'rolling' ? t + DAY / 24 : dayStart(t, kind) + DAY)) };
    }
    if (report.remainingTokensMinute !== undefined) {
      floor.minute = { left: report.remainingTokensMinute, until: Math.min(t + MINUTE, report.minuteResetsAt ?? t + MINUTE) };
    }
    if (floor.day || floor.minute) this.floors.set(key, floor);
  }

  /** 0..1 fraction of the tightest limit already used; used to spread load. */
  pressure(key: string, configured: ModelLimits | undefined): number {
    const limits = this.limitsOf(key, configured);
    if (!limits) return 0;
    const t = this.now();
    const list = this.prune(key, t);
    let worst = 0;
    if (limits.rpm !== undefined || limits.tpm !== undefined) {
      const minute = this.since(list, t - MINUTE, t);
      if (limits.rpm) worst = Math.max(worst, minute.requests / limits.rpm);
      if (limits.tpm) worst = Math.max(worst, minute.tokens / limits.tpm);
    }
    if (limits.rpd || limits.tpd) {
      const day = this.day(key, list, t);
      if (limits.rpd) worst = Math.max(worst, day.requests / limits.rpd);
      if (limits.tpd) worst = Math.max(worst, day.tokens / limits.tpd);
    }
    const floor = this.floors.get(key)?.day;
    if (floor && limits.rpd && t < floor.until) worst = Math.max(worst, 1 - Math.max(0, floor.left) / limits.rpd);
    return Math.min(1, worst);
  }

  usage(key: string): { lastMinute: number; last24h: number; tokensLast24h: number; today: number; tokensToday: number; leftToday?: number } {
    const t = this.now();
    const list = this.prune(key, t);
    const last = this.since(list, t - DAY, t);
    const today = this.day(key, list, t);
    const floor = this.floors.get(key)?.day;
    return {
      lastMinute: this.since(list, t - MINUTE, t).requests,
      last24h: last.requests,
      tokensLast24h: last.tokens,
      today: today.requests,
      tokensToday: today.tokens,
      ...(floor && t < floor.until ? { leftToday: Math.max(0, floor.left) } : {}),
    };
  }

  /** Another key means another account: its count starts afresh. */
  forget(provider: string): void {
    for (const map of [this.events, this.learned, this.floors] as Array<Map<string, unknown>>) {
      for (const key of [...map.keys()]) if (key === `provider:${provider}` || key.startsWith(`model:${provider}/`)) map.delete(key);
    }
  }

  exportState(): QuotaState {
    const t = this.now();
    const state: QuotaState = { events: {}, learned: Object.fromEntries(this.learned), floors: {} };
    for (const key of this.events.keys()) {
      const list = this.prune(key, t);
      if (list.length > 0) state.events[key] = list.map((e) => [e.t, e.tokens]);
    }
    for (const [key, floor] of this.floors) {
      const kept: QuotaState['floors'][string] = {};
      if (floor.day && t < floor.day.until) kept.day = [floor.day.left, floor.day.until];
      if (floor.minute && t < floor.minute.until) kept.minute = [floor.minute.left, floor.minute.until];
      if (kept.day || kept.minute) state.floors[key] = kept;
    }
    return state;
  }

  /** Takes back a saved ledger. Anything that is not what we would have written is left out. */
  importState(raw: unknown): void {
    const state = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<QuotaState>;
    const t = this.now();
    const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    for (const [key, list] of Object.entries(state.events ?? {})) {
      if (!Array.isArray(list)) continue;
      // A phone whose clock was ahead must not count tomorrow's calls for ever.
      const kept = list.filter((e) => Array.isArray(e) && num(e[0]) && num(e[1]) && e[0] > t - DAY && e[0] <= t + MINUTE).slice(-5_000);
      this.events.set(key, kept.map(([at, tokens]) => ({ t: Math.min(at, t), tokens })));
    }
    for (const [key, limits] of Object.entries(state.learned ?? {})) {
      if (typeof limits !== 'object' || limits === null) continue;
      this.observe(key, { limits });
    }
    for (const [key, floor] of Object.entries(state.floors ?? {})) {
      const take = (pair: unknown): { left: number; until: number } | undefined =>
        Array.isArray(pair) && num(pair[0]) && num(pair[1]) && pair[1] > t && pair[1] <= t + DAY ? { left: pair[0], until: pair[1] } : undefined;
      const day = take(floor?.day);
      const minute = take(floor?.minute);
      if (day || minute) this.floors.set(key, { ...(day ? { day } : {}), ...(minute ? { minute } : {}) });
    }
  }
}
