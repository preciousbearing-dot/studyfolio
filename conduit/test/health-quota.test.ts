import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { HealthTracker } from '../src/core/health.ts';
import { QuotaLedger } from '../src/core/quota.ts';

describe('HealthTracker', () => {
  function make() {
    const clock = { t: 0 };
    const health = new HealthTracker({
      now: () => clock.t,
      failureThreshold: 3,
      baseCooldownMs: 1_000,
      maxCooldownMs: 60_000,
    });
    return { clock, health, model: { id: 'p/m', provider: 'p' } };
  }

  test('opens after consecutive transient failures, then probes and recovers (half-open)', () => {
    const { clock, health, model } = make();
    health.recordFailure(model, 'server_error');
    health.recordFailure(model, 'timeout');
    assert.equal(health.isAvailable(model), true);
    health.recordFailure(model, 'network');
    assert.equal(health.isAvailable(model), false);
    assert.equal(health.retryAfterMs(model), 1_000);

    clock.t += 1_000;
    assert.equal(health.isAvailable(model), true, 'cooldown over: eligible as a probe');
    health.acquire(model);
    assert.equal(health.isAvailable(model), false, 'only one probe at a time');

    health.recordFailure(model, 'server_error'); // failed probe: re-open with a longer cooldown
    assert.equal(health.retryAfterMs(model), 2_000);

    clock.t += 2_000;
    health.acquire(model);
    health.recordSuccess(model, 120);
    assert.equal(health.snapshot(model.id).state, 'closed');
    assert.equal(health.isAvailable(model), true);
  });

  test('rate limits open the breaker immediately and honour Retry-After', () => {
    const { clock, health, model } = make();
    health.recordFailure(model, 'rate_limited', 5_000);
    assert.equal(health.retryAfterMs(model), 5_000);
    clock.t += 5_000;
    assert.equal(health.isAvailable(model), true);
  });

  test('a rate limit is a capacity signal, not an unreliability signal', () => {
    const { clock, health, model } = make();
    health.recordFailure(model, 'rate_limited', 1_000);
    health.recordFailure(model, 'quota_exhausted', 1_000);
    clock.t += 2_000;
    const stats = health.stats(model.id);
    assert.equal(stats.samples, 0);
    assert.equal(stats.successRate, 0.9);
    health.recordFailure(model, 'server_error');
    assert.ok(health.stats(model.id).successRate < 0.9, 'real failures still count');
  });

  test('rate limiting one model does not affect its siblings', () => {
    const { health } = make();
    health.recordFailure({ id: 'p/a', provider: 'p' }, 'rate_limited');
    assert.equal(health.isAvailable({ id: 'p/b', provider: 'p' }), true);
  });

  test('bad credentials take the whole provider out, not other providers', () => {
    const { health } = make();
    health.recordFailure({ id: 'p/a', provider: 'p' }, 'auth');
    assert.equal(health.isAvailable({ id: 'p/b', provider: 'p' }), false);
    assert.equal(health.isAvailable({ id: 'q/a', provider: 'q' }), true);
    assert.equal(health.providerSnapshots()[0]?.provider, 'p');
  });

  test('request-shaped failures say nothing about provider health', () => {
    const { health, model } = make();
    for (const kind of ['invalid_request', 'context_length', 'content_filter', 'aborted'] as const) {
      for (let i = 0; i < 5; i += 1) health.recordFailure(model, kind);
    }
    assert.equal(health.isAvailable(model), true);
    assert.equal(health.stats(model.id).samples, 0);
  });

  test('tracks success rate and latency', () => {
    const { health, model } = make();
    health.recordSuccess(model, 100);
    health.recordSuccess(model, 300);
    const stats = health.stats(model.id);
    assert.equal(stats.samples, 2);
    assert.ok(stats.latencyMs !== null && stats.latencyMs > 100 && stats.latencyMs < 300);
  });
});

describe('QuotaLedger', () => {
  test('enforces requests per minute and reports when to retry', () => {
    const clock = { t: 1_000_000 };
    const quota = new QuotaLedger(() => clock.t);
    assert.equal(quota.admit('k', { rpm: 2 }, 10).ok, true);
    assert.equal(quota.admit('k', { rpm: 2 }, 10).ok, true);
    const blocked = quota.admit('k', { rpm: 2 }, 10);
    assert.deepEqual(blocked, { ok: false, reason: 'rpm', retryAfterMs: 60_000 });
    clock.t += 60_000;
    assert.equal(quota.admit('k', { rpm: 2 }, 10).ok, true);
  });

  test('enforces rolling daily requests', () => {
    const clock = { t: 1_000_000 };
    const quota = new QuotaLedger(() => clock.t);
    for (let i = 0; i < 3; i += 1) {
      assert.equal(quota.admit('k', { rpd: 3 }, 1).ok, true);
      clock.t += 120_000;
    }
    const blocked = quota.admit('k', { rpd: 3 }, 1);
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.equal(blocked.reason, 'rpd');
  });

  test('enforces tokens per minute', () => {
    const quota = new QuotaLedger(() => 5_000_000);
    assert.equal(quota.admit('k', { tpm: 1_000 }, 800).ok, true);
    const blocked = quota.admit('k', { tpm: 1_000 }, 300);
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.equal(blocked.reason, 'tpm');
  });

  test('peek does not consume quota; no limits means always ok', () => {
    const quota = new QuotaLedger(() => 1);
    for (let i = 0; i < 10; i += 1) assert.equal(quota.peek('k', { rpm: 1 }, 1).ok, true);
    assert.equal(quota.usage('k').last24h, 0);
    assert.equal(quota.admit('k', undefined, 1).ok, true);
  });

  test('pressure grows toward the tightest limit', () => {
    const quota = new QuotaLedger(() => 1_000_000);
    quota.admit('k', { rpm: 10, rpd: 1000 }, 1);
    quota.admit('k', { rpm: 10, rpd: 1000 }, 1);
    assert.equal(quota.pressure('k', { rpm: 10, rpd: 1000 }), 0.2);
    assert.equal(quota.pressure('k', undefined), 0);
  });
});
