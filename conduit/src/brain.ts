/**
 * The engine as an app uses it: hand over which services have a key, ask, and get an answer from whichever can give one now.
 * It knows the free services (catalogue.ts), keeps what it learned between launches, says what went wrong in plain words,
 * and can really try each service. It never holds a key: `fetchImpl` puts the key on, out of the page's reach.
 */
import { abilities, modelsFor, readList, serviceOf, SERVICES, type ListedModel, type ServiceSpec } from './catalogue.ts';
import {
  createEmbeddedConduit,
  type EmbeddedChatInput,
  type EmbeddedChatResult,
  type EmbeddedConduit,
  type EmbeddedProvider,
  type EmbeddedStreamEvent,
} from './embed.ts';
import { classifyHttpFailure, ConduitError } from './errors.ts';
import { findJson, misfits, type Shape } from './json.ts';
import type { AttemptRecord } from './types.ts';

export const SEARCH = { id: 'tavily', name: 'Tavily', baseUrl: 'https://api.tavily.com' } as const;

export type TroubleCode = 'no_keys' | 'offline' | 'busy' | 'key_refused' | 'stopped' | 'broken_off' | 'failed';
export interface Trouble {
  code: TroubleCode;
  /** One or two plain sentences for the person. */
  say: string;
  retryAfterMs?: number;
}

export interface BrainOptions {
  /** Services that have a key, by id. */
  keyed: string[];
  fetchImpl: typeof fetch;
  /** What `save` was last given. Anything unusable in it is ignored. */
  state?: unknown;
  save?: (state: unknown) => void;
  now?: () => number;
  /** Leave out services that may train on what is sent. */
  privateOnly?: boolean;
  firstOutputMs?: number;
}

export interface JsonInput extends EmbeddedChatInput {
  shape: Shape;
  name?: string;
  /** The app's own check (is the maths right?). Says what is wrong; nothing when all is well. */
  verify?: (value: unknown) => string[] | Promise<string[]>;
  /** A long answer: taken as it comes, so that a service which does not begin soon is left for the next one. */
  long?: boolean;
  /** How many times it may be asked in all. Default 3. */
  rounds?: number;
}

export interface TestResult {
  id: string;
  ok: boolean;
  say: string;
  code?: TroubleCode;
  model?: string;
  /** To the first words and to the whole answer (ms). */
  firstMs?: number;
  ms?: number;
  models?: number;
}

export interface UsageLine {
  id: string;
  /** Questions sent today from here. */
  today: number;
  /** Left today, when it is known. */
  left?: number;
  /** Resting until (epoch ms), with why. */
  restingUntil?: number;
  why?: string;
}

/** A model he can choose, of a service he has a key for. */
export interface ModelLine {
  /** Its full id, as `model` in a question takes it. */
  id: string;
  service: string;
  tier: number;
  sees: boolean;
  resting: boolean;
}

export interface SearchHit {
  title: string;
  url: string;
  text: string;
  score: number;
}

const DAY = 86_400_000;

export function sayWait(ms: number): string {
  if (ms < 90_000) return 'in about a minute';
  if (ms < 50 * 60_000) return `in about ${Math.round(ms / 60_000)} minutes`;
  if (ms < 90 * 60_000) return 'in about an hour';
  if (ms < 20 * 3_600_000) return `in about ${Math.round(ms / 3_600_000)} hours`;
  return 'tomorrow';
}

const wait0 = (e: ConduitError): string => (e.retryAfterMs ? ` Try again ${sayWait(e.retryAfterMs)}.` : '');

/** Any error in plain words. */
export function explain(error: unknown): Trouble {
  if (!(error instanceof ConduitError)) {
    if ((error as { name?: string } | null)?.name === 'AbortError') return { code: 'stopped', say: 'Stopped.' };
    return { code: 'failed', say: 'Something went wrong inside the app. Try again.' };
  }
  if (error.code === 'no_keys') return { code: 'no_keys', say: error.message };
  if (error.code === 'model_cooling_down') {
    return { code: 'busy', say: `This model is resting for now.${wait0(error)} Or choose another one.`, ...(error.retryAfterMs ? { retryAfterMs: error.retryAfterMs } : {}) };
  }
  if (error.code === 'model_not_found') return { code: 'failed', say: 'This model is not offered any more. Choose another one.' };
  if (error.code === 'model_lacks_capability') return { code: 'failed', say: 'This model cannot read pictures. Choose another one.' };
  if (error.code === 'offline') return { code: 'offline', say: 'There is no internet right now. Turn on data or Wi-Fi and try again.' };
  if (error.code === 'client_closed_request') return { code: 'stopped', say: 'Stopped.' };
  if (error.code === 'stream_interrupted') return { code: 'broken_off', say: 'The answer broke off before the end. Try again.' };
  const details = (error.details ?? {}) as { attempts?: AttemptRecord[]; rejected?: Array<{ reasons: string[] }> };
  const failed = (details.attempts ?? []).filter((a) => a.outcome === 'failed').map((a) => a.failure);
  if (failed.length > 0 && failed.every((f) => f === 'network')) {
    return { code: 'offline', say: 'The internet connection is not getting through. Check your data or Wi-Fi and try again.' };
  }
  if (failed.length > 0 && failed.every((f) => f === 'auth')) {
    return { code: 'key_refused', say: 'The key was refused. Copy the whole of it again, or make a new one.' };
  }
  const wait = error.retryAfterMs;
  const used = failed.some((f) => f === 'rate_limited' || f === 'quota_exhausted') || (details.rejected ?? []).some((r) => r.reasons.some((x) => /quota|cooling/.test(x)));
  if (used) {
    return {
      code: 'busy',
      say: `Your free allowance is used up for now.${wait ? ` Try again ${sayWait(wait)}.` : ' Try again later.'}`,
      ...(wait ? { retryAfterMs: wait } : {}),
    };
  }
  return { code: 'failed', say: 'None of your AI services could answer just now. Try again in a little while.', ...(wait ? { retryAfterMs: wait } : {}) };
}

interface Saved {
  v: 1;
  engine?: unknown;
  lists: Record<string, { at: number; models: ListedModel[] }>;
  sharedLimits: Record<string, number>;
}

export interface Brain {
  /** Chat services in use. */
  services: string[];
  chat(input: EmbeddedChatInput): Promise<EmbeddedChatResult>;
  stream(input: EmbeddedChatInput): AsyncGenerator<EmbeddedStreamEvent>;
  json<T = unknown>(input: JsonInput): Promise<{ value: T; provider: string; model: string; rounds: number }>;
  search(query: string, options?: { max?: number; signal?: AbortSignal }): Promise<SearchHit[]>;
  test(id: string, signal?: AbortSignal): Promise<TestResult>;
  usage(): UsageLine[];
  models(): ModelLine[];
  /** Asks each service for its model list when the last one is over a day old. Safe to call often; never throws. */
  refresh(force?: boolean): Promise<void>;
  /** The key changed: what was known of the old one no longer holds. */
  forget(id: string): void;
}

export function createBrain(options: BrainOptions): Brain {
  const now = options.now ?? Date.now;
  const raw = (typeof options.state === 'object' && options.state !== null ? options.state : {}) as Partial<Saved>;
  const saved: Saved = { v: 1, engine: raw.engine, lists: {}, sharedLimits: {} };
  for (const [id, list] of Object.entries(raw.lists ?? {})) {
    if (serviceOf(id) && list && typeof list.at === 'number' && Array.isArray(list.models)) {
      saved.lists[id] = { at: list.at, models: list.models.filter((m) => typeof m?.id === 'string') };
    }
  }
  for (const [id, n] of Object.entries(raw.sharedLimits ?? {})) if (typeof n === 'number' && n > 0) saved.sharedLimits[id] = n;

  const services = SERVICES.filter((s) => options.keyed.includes(s.id));
  const canSearch = options.keyed.includes(SEARCH.id);

  function provider(s: ServiceSpec): EmbeddedProvider {
    const models = modelsFor(s, saved.lists[s.id]?.models);
    const rpd = saved.sharedLimits[s.id];
    return {
      id: s.id,
      baseUrl: s.baseUrl,
      // The key itself is put on where the request leaves the phone.
      apiKey: 'on-the-phone',
      models: models.map((m) => m.id),
      free: true,
      streamUsage: true,
      trainsOnPrompts: s.trains,
      day: s.day,
      thinking: s.thinking,
      known: Object.fromEntries(
        models.map((m) => [m.id, { tier: m.tier, capabilities: abilities(m), contextWindow: m.context, maxOutputTokens: m.output, ...(m.limits ? { limits: m.limits } : {}) }]),
      ),
      ...(s.shared ? { sharedLimits: { ...s.shared, ...(rpd ? { rpd } : {}) } } : {}),
      ...(s.headers ? { limitHeaders: s.headers } : {}),
      ...(s.stripParams ? { stripParams: s.stripParams } : {}),
    };
  }

  function build(): EmbeddedConduit {
    return createEmbeddedConduit({
      providers: services.map(provider),
      privateOnly: options.privateOnly === true,
      fetchImpl: options.fetchImpl,
      now,
      state: saved.engine,
      handheld: true,
      timeoutMs: 60_000,
      firstOutputMs: options.firstOutputMs ?? 15_000,
      maxCandidates: 6,
    });
  }

  let conduit = build();
  const keep = (): void => {
    saved.engine = conduit.exportState();
    options.save?.(structuredClone(saved));
  };
  const rebuild = (): void => {
    saved.engine = conduit.exportState();
    conduit = build();
    options.save?.(structuredClone(saved));
  };

  function ready(): void {
    if (conduit.providers.length === 0) {
      throw new ConduitError(
        503,
        'no_keys',
        conduit.skippedForPrivacy.length > 0
          ? 'Private mode is on, and none of your services promises not to learn from what you send.'
          : 'Add a free AI key in Settings first.',
      );
    }
  }

  async function chat(input: EmbeddedChatInput): Promise<EmbeddedChatResult> {
    ready();
    const engine = conduit;
    try {
      const first = await engine.chat(input);
      if (first.text) return first;
      // All thinking and no answer: one more try, elsewhere if there is an elsewhere.
      const others = engine.providers.filter((p) => p !== first.provider && !input.exclude?.includes(p));
      const again = await engine.chat(others.length > 0 && !input.provider ? { ...input, exclude: [...(input.exclude ?? []), first.provider] } : input);
      if (again.text) return again;
      throw new ConduitError(502, 'all_providers_failed', 'The answers were empty.');
    } finally {
      keep();
    }
  }

  async function* stream(input: EmbeddedChatInput): AsyncGenerator<EmbeddedStreamEvent> {
    ready();
    try {
      yield* conduit.stream(input);
    } finally {
      keep();
    }
  }

  async function json<T>(input: JsonInput): Promise<{ value: T; provider: string; model: string; rounds: number }> {
    const { shape, name, verify, rounds = 3, long = false, ...ask } = input;
    const whole = async (q: EmbeddedChatInput): Promise<{ text: string; provider: string; model: string }> => {
      if (!long) return chat(q);
      for await (const e of stream(q)) if (e.type === 'done') return e;
      throw new ConduitError(502, 'stream_interrupted', 'The answer broke off.');
    };
    const system = [ask.system, `Answer with one JSON value and nothing else: no words around it, no code fence. It must match this JSON Schema:\n${JSON.stringify(shape)}`]
      .filter(Boolean)
      .join('\n\n');
    const format = { type: 'json_schema', json_schema: { name: name ?? 'answer', strict: true, schema: shape } };
    let messages = ask.messages;
    const poor: string[] = [];
    let wrong: string[] = [];
    for (let round = 1; round <= rounds; round += 1) {
      const elsewhere = conduit.providers.filter((p) => !poor.includes(p) && !ask.exclude?.includes(p));
      let answer: { text: string; provider: string; model: string };
      try {
        answer = await whole({ ...ask, system, messages, format, exclude: [...(ask.exclude ?? []), ...(elsewhere.length > 0 && !ask.provider ? poor : [])] });
      } catch (error) {
        // The others are out of reach: go back to the one that at least answers.
        if (poor.length === 0 || elsewhere.length === 0 || explain(error).code === 'stopped' || explain(error).code === 'offline') throw error;
        answer = await whole({ ...ask, system, messages, format });
      }
      const value = findJson(answer.text);
      wrong = value === undefined ? ['the answer was not JSON'] : misfits(value, shape);
      if (wrong.length === 0 && verify) wrong = await verify(value);
      if (wrong.length === 0) return { value: value as T, provider: answer.provider, model: answer.model, rounds: round };
      if (!poor.includes(answer.provider)) poor.push(answer.provider);
      messages = [
        ...ask.messages,
        { role: 'assistant', content: answer.text.slice(0, 12_000) },
        { role: 'user', content: `That does not fit:\n- ${wrong.slice(0, 8).join('\n- ')}\nSend the whole JSON again with this put right, and nothing else.` },
      ];
    }
    throw new ConduitError(502, 'json_never_fitted', 'No service gave an answer of the right shape.', { wrong });
  }

  async function get(url: string, init: RequestInit = {}, signal?: AbortSignal): Promise<{ status: number; body: unknown }> {
    let response: Response;
    try {
      response = await options.fetchImpl(url, { ...init, ...(signal ? { signal } : {}) });
    } catch (error) {
      if (signal?.aborted) throw new ConduitError(499, 'client_closed_request', 'Stopped');
      throw new ConduitError(503, 'offline', error instanceof Error ? error.message.slice(0, 200) : 'No connection');
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    return { status: response.status, body };
  }

  function refusal(status: number, body: unknown): ConduitError {
    // Tavily: 432 and 433 are its plan's and its pay-as-you-go limits.
    const failure = status === 432 || status === 433 ? 'quota_exhausted' : classifyHttpFailure(status, JSON.stringify(body ?? ''));
    return new ConduitError(502, 'all_providers_failed', `Status ${status}`, { attempts: [{ outcome: 'failed', failure }] });
  }

  async function search(query: string, opts: { max?: number; signal?: AbortSignal } = {}): Promise<SearchHit[]> {
    if (!canSearch) throw new ConduitError(503, 'no_keys', 'Add a free Tavily key in Settings to look things up on the internet.');
    const { status, body } = await get(
      `${SEARCH.baseUrl}/search`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: query.slice(0, 400), search_depth: 'basic', max_results: Math.min(10, Math.max(1, opts.max ?? 5)) }) },
      opts.signal,
    );
    if (status !== 200) throw refusal(status, body);
    const rows = (body as { results?: unknown } | undefined)?.results;
    return (Array.isArray(rows) ? rows : []).flatMap((r: Record<string, unknown> | null) =>
      r && typeof r.url === 'string' && /^https?:\/\//.test(r.url)
        ? [{ title: String(r.title ?? '').slice(0, 300), url: r.url, text: String(r.content ?? '').slice(0, 4_000), score: Number(r.score) || 0 }]
        : [],
    );
  }

  /** Asks the service for its list. True when the list was read. */
  async function relist(s: ServiceSpec, signal?: AbortSignal): Promise<number> {
    const { status, body } = await get(`${s.baseUrl}/models`, {}, signal);
    if (status !== 200) throw refusal(status, body);
    const models = readList(s, body);
    if (models.length > 0) saved.lists[s.id] = { at: now(), models };
    if (s.id === 'openrouter') {
      // Its list is open to all, so only this shows whether the key is good; it also says how many free questions a day.
      const key = await get(`${s.baseUrl}/key`, {}, signal);
      if (key.status !== 200) throw refusal(key.status, key.body);
      const daily = (key.body as { data?: { free_model_daily_requests?: { limit?: unknown; remaining?: unknown } } } | undefined)?.data?.free_model_daily_requests;
      if (typeof daily?.limit === 'number' && daily.limit > 0) saved.sharedLimits[s.id] = daily.limit;
      if (typeof daily?.remaining === 'number') conduit.engine.quota.observe(`provider:${s.id}`, { remainingRequestsDay: daily.remaining });
    }
    return models.length;
  }

  let refreshing: Promise<void> | undefined;
  function refresh(force = false): Promise<void> {
    refreshing ??= (async () => {
      const due = services.filter((s) => force || now() - (saved.lists[s.id]?.at ?? 0) > DAY || (saved.lists[s.id]?.at ?? 0) > now());
      const done = await Promise.all(due.map((s) => relist(s).then(() => true, () => false)));
      if (done.some(Boolean)) rebuild();
    })().finally(() => {
      refreshing = undefined;
    });
    return refreshing;
  }

  async function test(id: string, signal?: AbortSignal): Promise<TestResult> {
    if (id === SEARCH.id) {
      try {
        const { status, body } = await get(`${SEARCH.baseUrl}/usage`, {}, signal);
        if (status !== 200) throw refusal(status, body);
        const u = body as { key?: { usage?: unknown; limit?: unknown }; account?: { plan_usage?: unknown; plan_limit?: unknown } } | undefined;
        const used = Number(u?.account?.plan_usage ?? u?.key?.usage);
        const limit = Number(u?.account?.plan_limit ?? u?.key?.limit);
        return { id, ok: true, say: limit > 0 && Number.isFinite(used) ? `Working. ${Math.max(0, limit - used)} of ${limit} searches left this month.` : 'Working.' };
      } catch (error) {
        const t = explain(error);
        return { id, ok: false, code: t.code, say: t.say };
      }
    }
    const s = serviceOf(id);
    if (!s || !services.includes(s)) return { id, ok: false, code: 'no_keys', say: 'There is no key for this service yet.' };
    try {
      const models = await relist(s, signal);
      conduit.engine.health.forgive(id);
      rebuild();
      if (!conduit.providers.includes(id)) return { id, ok: true, models, say: 'The key works, but private mode leaves this service out.' };
      const start = now();
      let firstMs: number | undefined;
      let done: (EmbeddedStreamEvent & { type: 'done' }) | undefined;
      // A real question with a checkable answer, answered the way lessons will be: word by word.
      for await (const event of stream({ provider: id, messages: [{ role: 'user', content: 'What is 7 × 8? Answer with the number only.' }], max: 64, effort: 'low', ...(signal ? { signal } : {}) })) {
        if (event.type === 'delta') firstMs ??= now() - start;
        if (event.type === 'done') done = event;
      }
      const ms = now() - start;
      const right = /\b56\b/.test(done?.text ?? '');
      return {
        id,
        ok: right,
        ...(right ? {} : { code: 'failed' as const }),
        say: right ? `Working. It answered in ${(ms / 1_000).toFixed(1)} seconds.` : 'It answered, but got a simple sum wrong. Try the test again.',
        ...(done ? { model: done.model } : {}),
        ...(firstMs === undefined ? {} : { firstMs }),
        ms,
        models,
      };
    } catch (error) {
      const t = explain(error);
      return { id, ok: false, code: t.code, say: t.say };
    }
  }

  function usage(): UsageLine[] {
    const q = conduit.engine.quota;
    return services.map((s) => {
      const all = q.usage(`provider:${s.id}`);
      const spec = provider(s);
      let left: number | undefined;
      if (spec.sharedLimits) {
        const rpd = q.limitsOf(`provider:${s.id}`, spec.sharedLimits)?.rpd;
        left = all.leftToday ?? (rpd === undefined ? undefined : Math.max(0, rpd - all.today));
      } else {
        // Added up only when every model's allowance is known: half a sum would mislead.
        let whole = true;
        for (const id of spec.models) {
          const u = q.usage(`model:${s.id}/${id}`);
          const rpd = q.limitsOf(`model:${s.id}/${id}`, spec.known?.[id]?.limits)?.rpd;
          const mine = u.leftToday ?? (rpd === undefined ? undefined : Math.max(0, rpd - u.today));
          if (mine === undefined) whole = false;
          else left = (left ?? 0) + mine;
        }
        if (!whole) left = undefined;
      }
      const rest = conduit.engine.health.exportState().providers[s.id];
      return { id: s.id, today: all.today, ...(left === undefined ? {} : { left: Math.floor(left) }), ...(rest ? { restingUntil: rest.until, why: rest.why } : {}) };
    });
  }

  function models(): ModelLine[] {
    return conduit.engine.listModels().map((m) => ({ id: m.id, service: m.provider, tier: m.tier, sees: m.capabilities.includes('vision'), resting: conduit.engine.health.retryAfterMs(m) > 0 }));
  }

  function forget(id: string): void {
    conduit.engine.quota.forget(id);
    conduit.engine.health.forgive(id);
    delete saved.lists[id];
    delete saved.sharedLimits[id];
    rebuild();
  }

  return { get services() { return conduit.providers; }, chat, stream, json, search, test, usage, models, refresh, forget };
}
