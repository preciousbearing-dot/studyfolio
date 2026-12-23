import {
  ConduitError,
  ProviderError,
  RETRY_SAME_MODEL,
  toProviderError,
} from '../errors.ts';
import type {
  AttemptRecord,
  CallContext,
  Candidate,
  ChatChunk,
  ChatRequest,
  ChatResponse,
  Classification,
  CostMode,
  ModelInfo,
  ModelLimits,
  Rejection,
  RouteTrace,
  Usage,
} from '../types.ts';
import { newId } from '../util/ids.ts';
import { TokenEstimator } from '../util/tokens.ts';
import { ResponseCache } from './cache.ts';
import { classify, isAlias } from './classify.ts';
import { HealthTracker } from './health.ts';
import { QuotaLedger } from './quota.ts';
import { ModelRegistry } from './registry.ts';
import { Router } from './router.ts';
import { validateChatRequest } from './validate.ts';

export interface ConduitOptions {
  registry?: ModelRegistry;
  health?: HealthTracker;
  quota?: QuotaLedger;
  estimator?: TokenEstimator;
  /** Pass `null` to disable caching. */
  cache?: ResponseCache | null;
  /** Attempts per model for transient failures (network, timeout, 5xx). */
  maxAttemptsPerModel?: number;
  /** Max distinct models tried for one request. */
  maxCandidates?: number;
  backoffBaseMs?: number;
  backoffMaxMs?: number;
  defaultMaxOutputTokens?: number;
  traceBufferSize?: number;
  onTrace?: (trace: RouteTrace) => void;
  now?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  /** A request one provider calls invalid is tried with the next: providers differ in what they take. */
  tryNextOnInvalid?: boolean;
  /** Time allowed for the first words of a stream before the next model is tried (ms). */
  firstOutputMs?: number;
  /** Retry the same model after a time-out? Not when a person is waiting. */
  retryTimeouts?: boolean;
  /** Limits a provider counts over all its models together. */
  providerLimits?: (provider: string) => ModelLimits | undefined;
  /** Two providers out of reach in a row means the phone is offline: say so at once. */
  networkIsLocal?: boolean;
}

interface Plan {
  request: ChatRequest;
  classification: Classification;
  costMode: CostMode;
  candidates: Candidate[];
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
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
 * The orchestration core. Give it OpenAI-style requests; it classifies the task,
 * ranks eligible models, and fails over across providers while honouring cost mode,
 * quotas and circuit breakers. It has no HTTP dependency: apps can import it directly
 * or reach it through the HTTP server.
 */
export class Conduit {
  readonly registry: ModelRegistry;
  readonly health: HealthTracker;
  readonly quota: QuotaLedger;
  readonly estimator: TokenEstimator;
  private readonly cache: ResponseCache | null;
  private readonly router: Router;
  private readonly maxAttemptsPerModel: number;
  private readonly maxCandidates: number;
  private readonly backoffBaseMs: number;
  private readonly backoffMaxMs: number;
  private readonly defaultMaxOutputTokens: number;
  private readonly traceBufferSize: number;
  private readonly onTrace: ((trace: RouteTrace) => void) | undefined;
  private readonly now: () => number;
  private readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  private readonly tryNextOnInvalid: boolean;
  private readonly firstOutputMs: number;
  private readonly retryTimeouts: boolean;
  private readonly networkIsLocal: boolean;
  private readonly providerLimits: (provider: string) => ModelLimits | undefined;
  private readonly traces: RouteTrace[] = [];

  constructor(options: ConduitOptions = {}) {
    this.now = options.now ?? Date.now;
    this.registry = options.registry ?? new ModelRegistry();
    this.networkIsLocal = options.networkIsLocal ?? false;
    this.tryNextOnInvalid = options.tryNextOnInvalid ?? false;
    this.firstOutputMs = options.firstOutputMs ?? 0;
    this.retryTimeouts = options.retryTimeouts ?? true;
    this.providerLimits = options.providerLimits ?? (() => undefined);
    this.health = options.health ?? new HealthTracker({ now: this.now, networkIsLocal: this.networkIsLocal });
    this.quota = options.quota ?? new QuotaLedger(this.now);
    this.estimator = options.estimator ?? new TokenEstimator();
    this.cache = options.cache === undefined ? new ResponseCache({ now: this.now }) : options.cache;
    this.router = new Router(this.registry, this.health, this.quota, this.providerLimits);
    this.maxAttemptsPerModel = Math.max(1, options.maxAttemptsPerModel ?? 2);
    this.maxCandidates = Math.max(1, options.maxCandidates ?? 5);
    this.backoffBaseMs = options.backoffBaseMs ?? 300;
    this.backoffMaxMs = options.backoffMaxMs ?? 3_000;
    this.defaultMaxOutputTokens = options.defaultMaxOutputTokens ?? 1_024;
    this.traceBufferSize = options.traceBufferSize ?? 200;
    this.onTrace = options.onTrace;
    this.sleep = options.sleep ?? defaultSleep;
  }

  // ------------------------------------------------------------------ public API

  async chat(request: ChatRequest, ctx: CallContext = {}): Promise<ChatResponse> {
    const plan = this.plan(request, ctx);
    const cacheKey = this.cacheKey(plan, ctx);
    const trace = this.startTrace(plan, ctx, cacheKey ? 'miss' : 'bypass');
    try {
      if (cacheKey) {
        const hit = this.cache?.get(cacheKey);
        if (hit) {
          trace.cache = 'hit';
          trace.selected = { provider: 'cache', model: hit.model };
          return { ...hit, x_conduit: this.snapshot(trace) };
        }
      }
      this.admitApp(ctx, plan.classification.estimatedInputTokens);
      const response = await this.execute(plan, ctx, trace);
      if (cacheKey && response.choices.every((c) => c.finish_reason === 'stop' || c.finish_reason === 'tool_calls')) {
        this.cache?.set(cacheKey, response);
      }
      return { ...response, x_conduit: this.snapshot(trace) };
    } finally {
      this.finishTrace(trace);
    }
  }

  async *chatStream(request: ChatRequest, ctx: CallContext = {}): AsyncGenerator<ChatChunk> {
    const plan = this.plan(request, ctx);
    const trace = this.startTrace(plan, ctx, 'bypass');
    try {
      this.admitApp(ctx, plan.classification.estimatedInputTokens);
      const est = plan.classification.estimatedInputTokens;
      const includeUsage = plan.request.stream_options?.include_usage === true;
      let tried = 0;

      for (const candidate of plan.candidates) {
        if (tried >= this.maxCandidates) break;
        const model = candidate.model;
        const adapter = this.registry.adapter(model.provider);
        if (!this.preflight(model, adapter !== undefined, est, trace) || !adapter) continue;
        tried += 1;
        this.health.acquire(model);

        let opened: { iterator: AsyncIterator<ChatChunk>; held: ChatChunk[]; latency: number } | undefined;
        for (let attempt = 1; ; attempt += 1) {
          const t0 = this.now();
          try {
            opened = await this.openStream((signal) => adapter.stream(this.upstream(plan.request, model, true), signal), ctx.signal, t0);
            break;
          } catch (error) {
            const decision = await this.onFailure(model, error, attempt, t0, trace, ctx, est);
            if (decision === 'retry') continue;
            break;
          }
        }
        if (!opened) continue;

        // From the first chunk on, the response is committed to this model.
        this.health.recordSuccess(model, opened.latency);
        trace.attempts.push({
          model: model.id,
          provider: model.provider,
          outcome: 'success',
          latencyMs: opened.latency,
        });
        trace.selected = { provider: model.provider, model: model.id };

        let usage: Usage | undefined;
        const observe = (chunk: ChatChunk) => {
          if (chunk.usage) usage = chunk.usage;
        };
        let announced = false;
        for (const chunk of opened.held) {
          observe(chunk);
          if (chunk.choices.length === 0 && chunk.usage && !includeUsage) continue;
          yield { ...chunk, model: model.id, ...(announced ? {} : { x_conduit: this.snapshot(trace) }) };
          announced = true;
        }

        try {
          for (;;) {
            const next = await opened.iterator.next();
            if (next.done) break;
            observe(next.value);
            // Usage-only chunks are only forwarded to clients that asked for them.
            if (next.value.choices.length === 0 && next.value.usage && !includeUsage) continue;
            yield { ...next.value, model: model.id };
          }
        } catch (error) {
          const failure = toProviderError(error, ctx.signal);
          if (failure.kind === 'aborted') {
            throw new ConduitError(499, 'client_closed_request', 'The client closed the request.');
          }
          const kind = failure.kind === 'unknown' ? 'network' : failure.kind;
          this.health.recordFailure(model, kind, failure.retryAfterMs);
          trace.attempts.push({
            model: model.id,
            provider: model.provider,
            outcome: 'failed',
            failure: kind,
            reason: 'stream_interrupted',
          });
          throw new ConduitError(502, 'stream_interrupted', 'The provider stream failed after output had started.', {
            provider: model.provider,
            model: model.id,
            failure: kind,
          });
        } finally {
          try {
            await opened.iterator.return?.();
          } catch {
            /* iterator already finished */
          }
        }
        const reported = (usage as Usage | undefined)?.prompt_tokens;
        if (reported) this.estimator.calibrate(est, reported);
        this.settle(model, usage);
        return;
      }
      throw this.allFailed(trace);
    } finally {
      this.finishTrace(trace);
    }
  }

  listModels(): ModelInfo[] {
    return this.registry.list();
  }

  /** Re-runs model discovery for every provider. */
  async refreshProviders(signal?: AbortSignal): Promise<Record<string, { discovered: number; error?: string }>> {
    const out: Record<string, { discovered: number; error?: string }> = {};
    for (const id of this.registry.providerIds()) out[id] = await this.registry.refreshProvider(id, signal);
    return out;
  }

  diagnostics() {
    const cooling = this.health.providerSnapshots();
    return {
      generatedAt: new Date(this.now()).toISOString(),
      estimator: { calibration: Number(this.estimator.calibration.toFixed(3)) },
      cache: { entries: this.cache?.size ?? 0 },
      providers: this.registry.providerIds().map((id) => ({
        id,
        models: this.registry.list().filter((m) => m.provider === id).length,
        cooldown: cooling.find((c) => c.provider === id) ?? null,
      })),
      models: this.registry.list().map((m) => ({
        id: m.id,
        provider: m.provider,
        cost: m.cost,
        tier: m.tier,
        enabled: m.enabled,
        capabilities: m.capabilities,
        contextWindow: m.contextWindow,
        observedMaxInput: m.observedMaxInput ?? null,
        limits: m.limits ?? null,
        health: this.health.snapshot(m.id),
        usage: this.quota.usage(`model:${m.id}`),
      })),
      recent: [...this.traces].reverse().slice(0, 50),
    };
  }

  // ------------------------------------------------------------------ planning

  private plan(raw: ChatRequest, ctx: CallContext): Plan {
    const request = validateChatRequest(raw);
    if (ctx.signal?.aborted) throw new ConduitError(499, 'client_closed_request', 'The client closed the request.');

    const opts = request.x_conduit ?? {};
    const costMode: CostMode = opts.costMode ?? 'strict_free';
    if (costMode === 'allow_paid' && !ctx.allowPaid) {
      throw new ConduitError(
        403,
        'paid_not_permitted',
        'This caller is not permitted to use paid or unknown-cost models. Strict free mode applies.',
      );
    }
    const classification = classify(request, this.estimator, {
      defaultMaxOutputTokens: this.defaultMaxOutputTokens,
      ...(ctx.prefer ? { prefer: ctx.prefer } : {}),
    });
    const allowPaid = costMode === 'allow_paid';
    let candidates: Candidate[];
    let rejected: Rejection[] = [];

    if (isAlias(request.model)) {
      ({ candidates, rejected } = this.router.rank({
        classification,
        allowPaid,
        providers: opts.providers,
        excludeProviders: opts.excludeProviders,
      }));
    } else {
      const model = this.registry.get(request.model);
      if (!model || !model.enabled) {
        throw new ConduitError(404, 'model_not_found', `Model '${request.model}' is not registered or is disabled.`);
      }
      if (model.cost !== 'free' && !allowPaid) {
        throw new ConduitError(
          403,
          'model_not_free',
          `Model '${model.id}' is not verified free and strict free mode is active.`,
        );
      }
      const missing = classification.required.filter((cap) => !model.capabilities.includes(cap));
      if (missing.length > 0) {
        throw new ConduitError(400, 'model_lacks_capability', `Model '${model.id}' lacks: ${missing.join(', ')}.`);
      }
      const wait = this.health.retryAfterMs(model);
      if (wait > 0 && !opts.fallback) {
        throw new ConduitError(503, 'model_cooling_down', `Model '${model.id}' is temporarily unavailable.`, undefined, wait);
      }
      candidates = [{ model, score: 1, breakdown: { pinned: 1 } }];
      if (opts.fallback) {
        const others = this.router.rank({
          classification,
          allowPaid,
          providers: opts.providers,
          excludeProviders: opts.excludeProviders,
          excludeModelIds: [model.id],
        });
        candidates = candidates.concat(others.candidates);
        rejected = others.rejected;
      }
    }

    if (candidates.length === 0) {
      const retry = rejected.map((r) => r.retryAfterMs).filter((v): v is number => v !== undefined);
      throw new ConduitError(
        503,
        'no_eligible_model',
        'No registered model satisfies the request (capabilities, context size, cost mode, health and quota).',
        { rejected: rejected.slice(0, 50) },
        retry.length > 0 ? Math.min(...retry) : undefined,
      );
    }
    return { request, classification, costMode, candidates };
  }

  private cacheKey(plan: Plan, ctx: CallContext): string | null {
    const req = plan.request;
    const opts = req.x_conduit ?? {};
    if (!this.cache || opts.noCache || req.stream === true) return null;
    if (!(req.temperature === 0 || opts.cache === true)) return null;
    const { stream: _s, stream_options: _o, x_conduit: _x, ...rest } = req;
    return ResponseCache.key({
      app: ctx.appId ?? null,
      request: rest,
      costMode: plan.costMode,
      providers: opts.providers ?? null,
      exclude: opts.excludeProviders ?? null,
      capabilities: opts.capabilities ?? null,
    });
  }

  private admitApp(ctx: CallContext, estimatedTokens: number): void {
    if (!ctx.appId || !ctx.appLimits) return;
    const check = this.quota.admit(`app:${ctx.appId}`, ctx.appLimits, estimatedTokens);
    if (!check.ok) {
      throw new ConduitError(
        429,
        'app_budget_exceeded',
        `App '${ctx.appId}' reached its ${check.reason} budget.`,
        { limit: check.reason },
        check.retryAfterMs,
      );
    }
  }

  // ------------------------------------------------------------------ execution

  private async execute(plan: Plan, ctx: CallContext, trace: RouteTrace): Promise<ChatResponse> {
    const est = plan.classification.estimatedInputTokens;
    let tried = 0;
    for (const candidate of plan.candidates) {
      if (tried >= this.maxCandidates) break;
      const model = candidate.model;
      const adapter = this.registry.adapter(model.provider);
      if (!this.preflight(model, adapter !== undefined, est, trace) || !adapter) continue;
      tried += 1;
      this.health.acquire(model);

      for (let attempt = 1; ; attempt += 1) {
        const t0 = this.now();
        try {
          const response = await adapter.complete(this.upstream(plan.request, model, false), ctx.signal);
          if (!Array.isArray(response.choices) || response.choices.length === 0) {
            throw new ProviderError('Provider returned no choices', 'bad_response');
          }
          this.checkAnswer(response);
          const latency = this.now() - t0;
          this.health.recordSuccess(model, latency);
          if (response.usage?.prompt_tokens) this.estimator.calibrate(est, response.usage.prompt_tokens);
          this.settle(model, response.usage);
          trace.attempts.push({ model: model.id, provider: model.provider, outcome: 'success', latencyMs: latency });
          trace.selected = { provider: model.provider, model: model.id };
          // A content_filter finish is a final answer: safety refusals are never routed around.
          return { ...response, model: model.id };
        } catch (error) {
          const decision = await this.onFailure(model, error, attempt, t0, trace, ctx, est);
          if (decision === 'retry') continue;
          break;
        }
      }
    }
    throw this.allFailed(trace);
  }

  /** Re-checks health/quota at execution time. Returns false (and records why) when skipped. */
  private preflight(model: ModelInfo, hasAdapter: boolean, est: number, trace: RouteTrace): boolean {
    const skip = (reason: string): false => {
      trace.attempts.push({ model: model.id, provider: model.provider, outcome: 'skipped', reason });
      return false;
    };
    if (!hasAdapter) return skip('adapter_missing');
    if (!this.health.isAvailable(model)) return skip('cooling_down');
    const shared = this.quota.peek(`provider:${model.provider}`, this.providerLimits(model.provider), est);
    if (!shared.ok) return skip(`provider_quota_${shared.reason}`);
    const quota = this.quota.admit(`model:${model.id}`, model.limits, est);
    if (!quota.ok) return skip(`quota_${quota.reason}`);
    this.quota.record(`provider:${model.provider}`, est);
    return true;
  }

  private async onFailure(
    model: ModelInfo,
    error: unknown,
    attempt: number,
    startedAt: number,
    trace: RouteTrace,
    ctx: CallContext,
    est: number,
  ): Promise<'retry' | 'next'> {
    const failure = toProviderError(error, ctx.signal);
    const record: AttemptRecord = {
      model: model.id,
      provider: model.provider,
      outcome: 'failed',
      failure: failure.kind,
      latencyMs: this.now() - startedAt,
      ...(failure.status === undefined ? {} : { status: failure.status }),
    };
    trace.attempts.push(record);

    if (failure.kind === 'aborted') {
      throw new ConduitError(499, 'client_closed_request', 'The client closed the request.');
    }
    this.health.recordFailure(model, failure.kind, failure.retryAfterMs);
    this.learnLimits(model, failure);
    if (failure.kind === 'network' && this.networkIsLocal) {
      const lost = new Set(trace.attempts.filter((a) => a.failure === 'network').map((a) => a.provider));
      const reachable = this.registry.providerIds().length;
      if (lost.size >= Math.min(2, reachable) && !trace.attempts.some((a) => a.outcome === 'failed' && a.failure !== 'network')) {
        throw new ConduitError(503, 'offline', 'No provider could be reached. The device looks offline.');
      }
      return 'next';
    }

    // Bad requests and content-policy rejections are final: another provider would say the same.
    if (failure.kind === 'invalid_request' && this.tryNextOnInvalid) return 'next';
    if (failure.kind === 'invalid_request') {
      throw new ConduitError(400, 'upstream_rejected_request', `The provider rejected the request: ${failure.message}`, {
        provider: model.provider,
        model: model.id,
      });
    }
    if (failure.kind === 'content_filter') {
      throw new ConduitError(422, 'content_filtered', 'The provider declined this request on content-policy grounds.', {
        provider: model.provider,
        model: model.id,
      });
    }
    if (failure.kind === 'context_length') {
      this.registry.noteContextOverflow(model, est);
      return 'next';
    }
    if (failure.kind === 'timeout' && !this.retryTimeouts) return 'next';
    if (RETRY_SAME_MODEL.has(failure.kind) && attempt < this.maxAttemptsPerModel && this.health.isAvailable(model)) {
      const exponential = Math.min(this.backoffMaxMs, this.backoffBaseMs * 2 ** (attempt - 1));
      const hinted = failure.retryAfterMs === undefined ? 0 : Math.min(this.backoffMaxMs, failure.retryAfterMs);
      await this.sleep(Math.max(exponential, hinted), ctx.signal);
      return 'retry';
    }
    return 'next';
  }

  /** Opens a stream and holds back what comes before the first real words, so an empty answer can still go to another model. */
  private async openStream(open: (signal: AbortSignal) => AsyncIterable<ChatChunk>, outer: AbortSignal | undefined, startedAt: number): Promise<{ iterator: AsyncIterator<ChatChunk>; held: ChatChunk[]; latency: number }> {
    // Its own stop, so that a model given up on is really let go of and does not run on unseen.
    const own = new AbortController();
    const pass = () => own.abort();
    if (outer?.aborted) pass();
    else outer?.addEventListener('abort', pass, { once: true });
    const iterator = open(own.signal)[Symbol.asyncIterator]();
    const held: ChatChunk[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = this.firstOutputMs
      ? new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new ProviderError('No words came in time', 'timeout')), this.firstOutputMs);
        })
      : undefined;
    late?.catch(() => {});
    try {
      for (;;) {
        const step = iterator.next();
        const next = late ? await Promise.race([step, late]) : await step;
        if (next.done) {
          throw held.length > 0
            ? new ProviderError('The stream ended without any words', 'empty_answer')
            : new ProviderError('Provider closed the stream without any output', 'bad_response');
        }
        held.push(next.value);
        const choice = next.value.choices[0];
        const says = Boolean(choice?.delta?.content) || Boolean(choice?.delta?.tool_calls?.length) || Boolean(choice?.delta?.refusal);
        if (says || choice?.finish_reason === 'content_filter') return { iterator, held, latency: this.now() - startedAt };
      }
    } catch (error) {
      own.abort();
      outer?.removeEventListener('abort', pass);
      void Promise.resolve(iterator.return?.()).catch(() => {});
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** An answer with nothing in it is no answer (a safety refusal is one, and is kept). */
  private checkAnswer(response: ChatResponse): void {
    const choice = response.choices[0];
    const message = choice?.message;
    const says = (typeof message?.content === 'string' && message.content.trim() !== '') || Boolean(message?.tool_calls?.length) || Boolean(message?.refusal);
    if (!says && choice?.finish_reason !== 'content_filter') throw new ProviderError('The answer was empty', 'empty_answer');
  }

  /** The estimate in the ledger becomes the real number. */
  private settle(model: ModelInfo, usage: Usage | null | undefined): void {
    const total = usage?.total_tokens;
    if (!total) return;
    this.quota.settle(`model:${model.id}`, total);
    this.quota.settle(`provider:${model.provider}`, total);
  }

  private learnLimits(model: ModelInfo, failure: ProviderError): void {
    if (failure.kind !== 'rate_limited' && failure.kind !== 'quota_exhausted' && failure.kind !== 'context_length') return;
    const shared = this.providerLimits(model.provider) !== undefined;
    const key = shared ? `provider:${model.provider}` : `model:${model.id}`;
    if (failure.limit?.limits) this.quota.observe(key, { limits: failure.limit.limits });
    if (failure.kind === 'context_length') return;
    // Where all models share one allowance, trying a sister model only wastes a call.
    if (shared) this.health.restProvider(model.provider, failure.retryAfterMs ?? (failure.kind === 'rate_limited' ? 60_000 : 30 * 60_000), failure.kind);
  }

  /** The soonest any model that could answer is worth another try. */
  private soonest(trace: RouteTrace): number | undefined {
    let best: number | undefined;
    for (const a of trace.attempts) {
      const model = this.registry.get(a.model);
      if (!model) continue;
      const quota = this.quota.peek(`model:${model.id}`, model.limits, trace.classification.estimatedInputTokens);
      const shared = this.quota.peek(`provider:${model.provider}`, this.providerLimits(model.provider), trace.classification.estimatedInputTokens);
      const wait = Math.max(this.health.retryAfterMs(model), quota.ok ? 0 : quota.retryAfterMs, shared.ok ? 0 : shared.retryAfterMs);
      if (wait > 0) best = Math.min(best ?? wait, wait);
    }
    return best;
  }

  private allFailed(trace: RouteTrace): ConduitError {
    const failed = trace.attempts.filter((a) => a.outcome === 'failed').length;
    const kinds = new Set(trace.attempts.filter((a) => a.outcome === 'failed').map((a) => a.failure));
    if (kinds.size === 1 && kinds.has('invalid_request')) {
      return new ConduitError(400, 'upstream_rejected_request', 'Every provider rejected the request.', { attempts: trace.attempts });
    }
    return new ConduitError(
      502,
      'all_candidates_failed',
      failed > 0
        ? 'Every eligible model failed or was unavailable.'
        : 'Every eligible model was skipped (cooling down or out of quota).',
      { attempts: trace.attempts },
      this.soonest(trace),
    );
  }

  private upstream(request: ChatRequest, model: ModelInfo, stream: boolean): ChatRequest {
    const { x_conduit: _drop, ...rest } = request;
    return { ...rest, model: model.upstreamId, stream };
  }

  // ------------------------------------------------------------------ tracing

  private startTrace(plan: Plan, ctx: CallContext, cache: RouteTrace['cache']): RouteTrace {
    return {
      requestId: newId('req_'),
      ...(ctx.appId ? { appId: ctx.appId } : {}),
      classification: plan.classification,
      costMode: plan.costMode,
      cache,
      attempts: [],
      startedAt: new Date(this.now()).toISOString(),
    };
  }

  private snapshot(trace: RouteTrace): RouteTrace {
    return { ...trace, attempts: [...trace.attempts] };
  }

  private finishTrace(trace: RouteTrace): void {
    if (trace.durationMs !== undefined) return;
    trace.durationMs = this.now() - Date.parse(trace.startedAt);
    this.traces.push(trace);
    while (this.traces.length > this.traceBufferSize) this.traces.shift();
    this.onTrace?.(this.snapshot(trace));
  }
}
