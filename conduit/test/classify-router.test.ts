import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../src/core/classify.ts';
import { HealthTracker } from '../src/core/health.ts';
import { QuotaLedger } from '../src/core/quota.ts';
import { ModelRegistry } from '../src/core/registry.ts';
import { Router } from '../src/core/router.ts';
import { TokenEstimator } from '../src/util/tokens.ts';
import { MockProvider, mockModel } from '../src/testing.ts';
import type { ChatRequest, ModelInfo } from '../src/types.ts';
import { userRequest } from './helpers.ts';

const opts = { defaultMaxOutputTokens: 1_024 };
const estimator = new TokenEstimator();

describe('classify', () => {
  test('short chat is simple and needs only chat', () => {
    const c = classify(userRequest('hi there'), estimator, opts);
    assert.deepEqual(c.required, ['chat']);
    assert.equal(c.complexity, 'simple');
  });

  test('tools, images and JSON mode are hard requirements', () => {
    const req: ChatRequest = {
      model: 'auto',
      messages: [
        { role: 'user', content: [{ type: 'text', text: 'what is this' }, { type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } }] },
      ],
      tools: [{ type: 'function', function: { name: 'f' } }],
      response_format: { type: 'json_object' },
    };
    const c = classify(req, estimator, opts);
    assert.deepEqual([...c.required].sort(), ['chat', 'json', 'tools', 'vision']);
  });

  test('code-looking prompts only prefer the code capability', () => {
    const c = classify(userRequest('Why does this TypeScript function throw an exception?'), estimator, opts);
    assert.ok(c.preferred.includes('code'));
    assert.ok(!c.required.includes('code'));
  });

  test('long analytical prompts are complex; auto-reasoning forces complex', () => {
    const long = `Please analyze the trade-offs of this architecture in depth. ${'detail '.repeat(80)}`;
    assert.equal(classify(userRequest(long), estimator, opts).complexity, 'complex');
    const r = classify(userRequest('hi', { model: 'auto-reasoning' }), estimator, opts);
    assert.equal(r.complexity, 'complex');
    assert.ok(r.preferred.includes('reasoning'));
  });

  test('auto-fast prefers speed; explicit max tokens are remembered', () => {
    const c = classify(userRequest('hi', { model: 'auto-fast', max_tokens: 300 }), estimator, opts);
    assert.equal(c.prefer, 'speed');
    assert.equal(c.maxOutputTokens, 300);
    assert.equal(c.explicitMaxOutput, true);
  });

  test('x_conduit.capabilities become requirements', () => {
    const c = classify(userRequest('hi', { x_conduit: { capabilities: ['reasoning'] } }), estimator, opts);
    assert.ok(c.required.includes('reasoning'));
  });
});

describe('TokenEstimator', () => {
  test('learns from provider-reported usage', () => {
    const e = new TokenEstimator();
    const req = userRequest('x'.repeat(3_500));
    const before = e.estimateRequest(req);
    for (let i = 0; i < 30; i += 1) e.calibrate(e.estimateRequest(req), before * 2);
    assert.ok(e.estimateRequest(req) > before * 1.8);
  });
});

describe('Router', () => {
  function rig(models: ModelInfo[]) {
    const registry = new ModelRegistry();
    registry.registerProvider(new MockProvider('p'), models);
    const health = new HealthTracker();
    const quota = new QuotaLedger();
    return { registry, health, quota, router: new Router(registry, health, quota) };
  }
  const input = (req: ChatRequest, allowPaid = false) => ({
    classification: classify(req, estimator, opts),
    allowPaid,
  });

  test('strict free excludes paid and unknown-cost models, with reasons', () => {
    const { router } = rig([
      mockModel('p', 'free'),
      mockModel('p', 'paid', { cost: 'paid' }),
      mockModel('p', 'unknown', { cost: 'unknown' }),
    ]);
    const { candidates, rejected } = router.rank(input(userRequest()));
    assert.deepEqual(candidates.map((c) => c.model.id), ['p/free']);
    assert.deepEqual(rejected.find((r) => r.model === 'p/paid')?.reasons, ['not_free']);
    assert.deepEqual(rejected.find((r) => r.model === 'p/unknown')?.reasons, ['cost_unknown_not_verified_free']);
  });

  test('allow_paid admits paid models but still ranks free ones first', () => {
    const { router } = rig([mockModel('p', 'free', { tier: 3 }), mockModel('p', 'paid', { tier: 5, cost: 'paid' })]);
    const { candidates } = router.rank(input(userRequest(), true));
    assert.equal(candidates.length, 2);
    assert.equal(candidates[0]?.model.id, 'p/free');
  });

  test('filters on capability, context window and max output', () => {
    const { router } = rig([
      mockModel('p', 'chat-only', { capabilities: ['chat'] }),
      mockModel('p', 'tiny', { contextWindow: 300 }),
      mockModel('p', 'short-out', { maxOutputTokens: 100 }),
      mockModel('p', 'ok'),
    ]);
    const req = userRequest('hello', { tools: [{ type: 'function', function: { name: 'f' } }], max_tokens: 400 });
    const { candidates, rejected } = router.rank(input(req));
    assert.deepEqual(candidates.map((c) => c.model.id), ['p/ok']);
    assert.ok(rejected.find((r) => r.model === 'p/chat-only')?.reasons[0]?.startsWith('missing_capability'));
    assert.ok(rejected.find((r) => r.model === 'p/tiny')?.reasons.includes('context_window_too_small'));
    assert.ok(rejected.find((r) => r.model === 'p/short-out')?.reasons.includes('max_output_too_small'));
  });

  test('higher quality wins for complex work; measured speed wins when speed is preferred', () => {
    const { router, health } = rig([mockModel('p', 'strong', { tier: 5 }), mockModel('p', 'quick', { tier: 3 })]);
    for (let i = 0; i < 3; i += 1) {
      health.recordSuccess({ id: 'p/strong' }, 6_000);
      health.recordSuccess({ id: 'p/quick' }, 150);
    }
    const complex = `Analyze the architecture trade-offs carefully. ${'x '.repeat(200)}`;
    assert.equal(router.rank(input(userRequest(complex))).candidates[0]?.model.id, 'p/strong');
    assert.equal(router.rank(input(userRequest('hi', { model: 'auto-fast' }))).candidates[0]?.model.id, 'p/quick');
  });

  test('a preferred capability breaks ties', () => {
    const { router } = rig([mockModel('p', 'plain', { capabilities: ['chat'] }), mockModel('p', 'coder', { capabilities: ['chat', 'code'] })]);
    const { candidates } = router.rank(input(userRequest('Refactor this function', { model: 'auto-code' })));
    assert.equal(candidates[0]?.model.id, 'p/coder');
  });

  test('a model near its quota is steered away from, and one at its quota is excluded', () => {
    const { router, quota } = rig([
      mockModel('p', 'a', { tier: 4, limits: { rpm: 10 } }),
      mockModel('p', 'b', { tier: 3 }),
    ]);
    assert.equal(router.rank(input(userRequest())).candidates[0]?.model.id, 'p/a');
    for (let i = 0; i < 9; i += 1) quota.record('model:p/a', 1);
    assert.equal(router.rank(input(userRequest())).candidates[0]?.model.id, 'p/b', 'pressure shifts load');
    quota.record('model:p/a', 1);
    const { candidates, rejected } = router.rank(input(userRequest()));
    assert.deepEqual(candidates.map((c) => c.model.id), ['p/b']);
    assert.ok(rejected.find((r) => r.model === 'p/a')?.reasons.includes('quota_rpm'));
  });

  test('cooling-down models are excluded with a retry hint', () => {
    const { router, health } = rig([mockModel('p', 'a'), mockModel('p', 'b')]);
    health.recordFailure({ id: 'p/a', provider: 'p' }, 'rate_limited', 5_000);
    const { candidates, rejected } = router.rank(input(userRequest()));
    assert.deepEqual(candidates.map((c) => c.model.id), ['p/b']);
    const reason = rejected.find((r) => r.model === 'p/a');
    assert.deepEqual(reason?.reasons, ['cooling_down']);
    assert.ok((reason?.retryAfterMs ?? 0) > 0);
  });

  test('ranking is deterministic for equal scores', () => {
    const { router } = rig([mockModel('p', 'b'), mockModel('p', 'a')]);
    assert.deepEqual(router.rank(input(userRequest())).candidates.map((c) => c.model.id), ['p/a', 'p/b']);
  });
});
