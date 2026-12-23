import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ResponseCache } from '../src/core/cache.ts';
import { ConduitError } from '../src/errors.ts';
import { collect, setup, textOf, userRequest } from './helpers.ts';

describe('routing and failover (non-streaming)', () => {
  test('auto picks the strongest eligible free model and reports its reasoning', async () => {
    const { engine } = setup();
    const res = await engine.chat(userRequest());
    assert.equal(res.model, 'alpha/big');
    assert.equal(res.x_conduit?.selected?.model, 'alpha/big');
    assert.equal(res.x_conduit?.costMode, 'strict_free');
    assert.equal(res.x_conduit?.attempts.at(-1)?.outcome, 'success');
  });

  test('strict free mode never reaches a paid model, even when every free model fails', async () => {
    const { engine, alpha, beta } = setup();
    for (const id of ['big', 'small']) alpha.script(id, { kind: 'error', failure: 'server_error', status: 500 });
    beta.script('mid', { kind: 'error', failure: 'server_error', status: 500 });
    await assert.rejects(engine.chat(userRequest()), (e: ConduitError) => {
      assert.equal(e.code, 'all_candidates_failed');
      return true;
    });
    assert.equal(beta.callsTo('paid'), 0);
  });

  test('a rate-limited model fails over, and is then skipped until its cooldown ends', async () => {
    const { engine, alpha, clock } = setup();
    alpha.script('big', { kind: 'error', failure: 'rate_limited', status: 429, retryAfterMs: 1_000 }, { kind: 'ok' });

    const first = await engine.chat(userRequest());
    assert.equal(first.model, 'beta/mid');
    assert.equal(alpha.callsTo('big'), 1);

    const second = await engine.chat(userRequest());
    assert.equal(second.model, 'beta/mid', 'cooling-down model is not retried');
    assert.equal(alpha.callsTo('big'), 1);

    clock.t += 1_500;
    // Prefer quality so the comparison is not decided by the (instant) mock latencies.
    const third = await engine.chat(userRequest('hi', { x_conduit: { prefer: 'quality' } }));
    assert.equal(third.model, 'alpha/big', 'recovered after the cooldown');
  });

  test('transient errors are retried on the same model before failing over', async () => {
    const { engine, alpha, beta } = setup();
    alpha.script('big', { kind: 'error', failure: 'server_error', status: 500 }, { kind: 'ok' });
    const res = await engine.chat(userRequest());
    assert.equal(res.model, 'alpha/big');
    assert.equal(alpha.callsTo('big'), 2);
    assert.equal(beta.callsTo('mid'), 0);
    assert.deepEqual(res.x_conduit?.attempts.map((a) => a.outcome), ['failed', 'success']);
  });

  test('a safety refusal (content_filter finish) is final: nothing is routed around it', async () => {
    const { engine, alpha, beta } = setup();
    alpha.script('big', { kind: 'ok', content: 'I cannot help with that.', finish: 'content_filter' });
    const res = await engine.chat(userRequest());
    assert.equal(res.choices[0]?.finish_reason, 'content_filter');
    assert.equal(alpha.callsTo('small') + beta.callsTo('mid'), 0);
  });

  test('a request the provider rejects as invalid is final (no failover)', async () => {
    const { engine, alpha, beta } = setup();
    alpha.script('big', { kind: 'error', failure: 'invalid_request', status: 400 });
    await assert.rejects(engine.chat(userRequest()), (e: ConduitError) => e.code === 'upstream_rejected_request' && e.status === 400);
    assert.equal(alpha.callsTo('small') + beta.callsTo('mid'), 0);
  });

  test('context-length errors move on and teach the registry the ceiling', async () => {
    const { engine, alpha, registry } = setup();
    alpha.script('big', { kind: 'error', failure: 'context_length', status: 400 });
    const res = await engine.chat(userRequest());
    assert.equal(res.model, 'beta/mid');
    assert.ok((registry.get('alpha/big')?.observedMaxInput ?? Infinity) < Infinity);
    // The model stays healthy: an oversized prompt is not the provider's fault.
    assert.equal(engine.health.snapshot('alpha/big').state, 'closed');
  });

  test('bad credentials take the whole provider out; the other provider serves', async () => {
    const { engine, alpha } = setup();
    alpha.script('big', { kind: 'error', failure: 'auth', status: 401 });
    const res = await engine.chat(userRequest());
    assert.equal(res.model, 'beta/mid');
    const again = await engine.chat(userRequest());
    assert.equal(again.model, 'beta/mid');
    assert.equal(alpha.callsTo('small'), 0, 'sibling models of the broken provider are skipped too');
  });

  test('models are chosen by required capability', async () => {
    const { engine, alpha } = setup({ big: { capabilities: ['chat'] }, small: { capabilities: ['chat'] } });
    const res = await engine.chat(userRequest('call a tool', { tools: [{ type: 'function', function: { name: 'f' } }] }));
    assert.equal(res.model, 'beta/mid');
    assert.equal(alpha.calls.length, 0);
  });

  test('a local per-model quota steers traffic before the provider would return 429', async () => {
    const { engine, alpha } = setup({ big: { limits: { rpm: 1 } } });
    assert.equal((await engine.chat(userRequest())).model, 'alpha/big');
    assert.equal((await engine.chat(userRequest())).model, 'beta/mid');
    assert.equal(alpha.callsTo('big'), 1);
  });

  test('when nothing qualifies, the error explains why', async () => {
    const { engine } = setup();
    await assert.rejects(
      engine.chat(userRequest('hi', { x_conduit: { capabilities: ['vision'] } })),
      (e: ConduitError) => {
        assert.equal(e.code, 'no_eligible_model');
        assert.equal(e.status, 503);
        const rejected = (e.details as { rejected: Array<{ model: string; reasons: string[] }> }).rejected;
        assert.ok(rejected.every((r) => r.reasons.length > 0));
        return true;
      },
    );
  });

  test('every candidate cooling down reports a retry hint', async () => {
    const { engine, alpha, beta } = setup();
    alpha.script('big', { kind: 'error', failure: 'rate_limited', retryAfterMs: 8_000 });
    alpha.script('small', { kind: 'error', failure: 'rate_limited', retryAfterMs: 8_000 });
    beta.script('mid', { kind: 'error', failure: 'rate_limited', retryAfterMs: 8_000 });
    await assert.rejects(engine.chat(userRequest()), (e: ConduitError) => e.code === 'all_candidates_failed');
    await assert.rejects(engine.chat(userRequest()), (e: ConduitError) => {
      assert.equal(e.code, 'no_eligible_model');
      assert.ok((e.retryAfterMs ?? 0) > 0 && (e.retryAfterMs ?? 0) <= 8_000);
      return true;
    });
  });
});

describe('pinned models and cost permission', () => {
  test('a pinned model that is not verified free is refused in strict free mode', async () => {
    const { engine, beta } = setup();
    await assert.rejects(engine.chat(userRequest('hi', { model: 'beta/paid' })), (e: ConduitError) => e.code === 'model_not_free');
    assert.equal(beta.calls.length, 0);
  });

  test('allow_paid needs explicit permission from the caller', async () => {
    const { engine } = setup();
    const req = userRequest('hi', { model: 'beta/paid', x_conduit: { costMode: 'allow_paid' } });
    await assert.rejects(engine.chat(req), (e: ConduitError) => e.code === 'paid_not_permitted');
    const res = await engine.chat(req, { allowPaid: true });
    assert.equal(res.model, 'beta/paid');
  });

  test('a pinned model does not fall back unless asked to', async () => {
    const { engine, alpha } = setup();
    alpha.script('big', { kind: 'error', failure: 'overloaded', status: 503 });
    await assert.rejects(engine.chat(userRequest('hi', { model: 'alpha/big' })), (e: ConduitError) => e.code === 'all_candidates_failed');
    const res = await engine.chat(userRequest('hi', { model: 'alpha/big', x_conduit: { fallback: true } }));
    assert.notEqual(res.model, 'alpha/big');
    assert.notEqual(res.model, 'beta/paid');
  });

  test('unknown models give a clear 404', async () => {
    const { engine } = setup();
    await assert.rejects(engine.chat(userRequest('hi', { model: 'nope/none' })), (e: ConduitError) => e.status === 404);
  });

  test('provider restrictions are honoured', async () => {
    const { engine } = setup();
    const res = await engine.chat(userRequest('hi', { x_conduit: { providers: ['beta'] } }));
    assert.equal(res.model, 'beta/mid');
  });
});

describe('caching and app budgets', () => {
  test('deterministic requests are served from cache without touching a provider', async () => {
    const { engine, alpha } = setup({ cache: new ResponseCache() });
    const req = userRequest('what is 2+2', { temperature: 0 });
    const first = await engine.chat(req, { appId: 'knowvia' });
    const second = await engine.chat(req, { appId: 'knowvia' });
    assert.equal(alpha.callsTo('big'), 1);
    assert.equal(second.x_conduit?.cache, 'hit');
    assert.equal(second.choices[0]?.message.content, first.choices[0]?.message.content);
  });

  test('the cache never leaks across apps, and non-deterministic requests are not cached', async () => {
    const { engine, alpha } = setup({ cache: new ResponseCache() });
    const req = userRequest('same prompt', { temperature: 0 });
    await engine.chat(req, { appId: 'knowvia' });
    await engine.chat(req, { appId: 'stowra' });
    assert.equal(alpha.callsTo('big'), 2);
    await engine.chat(userRequest('creative', { temperature: 0.9 }), { appId: 'knowvia' });
    await engine.chat(userRequest('creative', { temperature: 0.9 }), { appId: 'knowvia' });
    assert.equal(alpha.callsTo('big'), 4);
  });

  test('per-app budgets are enforced across all models', async () => {
    const { engine } = setup();
    const ctx = { appId: 'stowra', appLimits: { rpm: 2 } };
    await engine.chat(userRequest('one'), ctx);
    await engine.chat(userRequest('two'), ctx);
    await assert.rejects(engine.chat(userRequest('three'), ctx), (e: ConduitError) => {
      assert.equal(e.code, 'app_budget_exceeded');
      assert.equal(e.status, 429);
      assert.ok((e.retryAfterMs ?? 0) > 0);
      return true;
    });
    await engine.chat(userRequest('other app'), { appId: 'knowvia', appLimits: { rpm: 2 } });
  });
});

describe('input validation and cancellation', () => {
  test('malformed requests are rejected before any provider call', async () => {
    const { engine, alpha } = setup();
    for (const bad of [null, {}, { model: 'auto' }, { model: 'auto', messages: [] }, { model: 'auto', messages: [{ role: 'wizard', content: 'x' }] }]) {
      await assert.rejects(engine.chat(bad as never), (e: ConduitError) => e.status === 400);
    }
    assert.equal(alpha.calls.length, 0);
  });

  test('an already-aborted request is not sent', async () => {
    const { engine, alpha } = setup();
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(engine.chat(userRequest(), { signal: controller.signal }), (e: ConduitError) => e.code === 'client_closed_request');
    assert.equal(alpha.calls.length, 0);
  });

  test('aborting while a provider hangs ends the request promptly', async () => {
    const { engine, alpha } = setup();
    alpha.script('big', { kind: 'hang' });
    const controller = new AbortController();
    const pending = engine.chat(userRequest(), { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await assert.rejects(pending, (e: ConduitError) => e.code === 'client_closed_request');
  });
});

describe('streaming', () => {
  test('streams content, tags the first chunk with the route, and hides usage unless requested', async () => {
    const { engine } = setup();
    const chunks = await collect(engine.chatStream(userRequest('hello world', { stream: true })));
    assert.equal(chunks[0]?.x_conduit?.selected?.model, 'alpha/big');
    assert.ok(textOf(chunks).includes('hello world'));
    assert.ok(chunks.every((c) => c.model === 'alpha/big'));
    assert.ok(chunks.every((c) => !(c.choices.length === 0 && c.usage)));
    assert.equal(chunks.at(-1)?.choices[0]?.finish_reason, 'stop');
  });

  test('usage chunk is forwarded to clients that ask for it', async () => {
    const { engine } = setup();
    const chunks = await collect(
      engine.chatStream(userRequest('hello', { stream: true, stream_options: { include_usage: true } })),
    );
    assert.ok(chunks.at(-1)?.usage);
  });

  test('failover happens transparently when a provider fails before any output', async () => {
    const { engine, alpha } = setup();
    alpha.script('big', { kind: 'error', failure: 'rate_limited', status: 429 });
    const chunks = await collect(engine.chatStream(userRequest('hello', { stream: true })));
    assert.equal(chunks[0]?.x_conduit?.selected?.model, 'beta/mid');
    assert.deepEqual(chunks[0]?.x_conduit?.attempts.map((a) => a.outcome), ['failed', 'success']);
  });

  test('a stream that dies mid-way surfaces an error and records the failure (no silent re-splice)', async () => {
    const { engine, alpha, beta } = setup();
    alpha.script('big', { kind: 'break_stream', after: 2 });
    const received: string[] = [];
    await assert.rejects(
      (async () => {
        for await (const chunk of engine.chatStream(userRequest('hello', { stream: true }))) {
          received.push(chunk.choices[0]?.delta?.content ?? '');
        }
      })(),
      (e: ConduitError) => e.code === 'stream_interrupted' && e.status === 502,
    );
    assert.ok(received.length > 0, 'the client already received partial output');
    assert.equal(beta.callsTo('mid'), 0, 'output already delivered is never restarted on another model');
    assert.equal(engine.health.snapshot('alpha/big').consecutiveFailures, 1);
  });

  test('empty streams fail over', async () => {
    const { engine, alpha } = setup();
    alpha.script('big', { kind: 'error', failure: 'bad_response' });
    alpha.script('small', { kind: 'error', failure: 'bad_response' });
    const chunks = await collect(engine.chatStream(userRequest('hello', { stream: true })));
    assert.equal(chunks[0]?.x_conduit?.selected?.model, 'beta/mid');
  });
});

describe('diagnostics', () => {
  test('exposes health, quota usage and recent traces without message content', async () => {
    const { engine } = setup();
    await engine.chat(userRequest('a very private sentence'));
    const diagnostics = engine.diagnostics();
    assert.equal(diagnostics.models.length, 4);
    assert.equal(diagnostics.recent.length, 1);
    assert.equal(diagnostics.recent[0]?.selected?.model, 'alpha/big');
    assert.ok(!JSON.stringify(diagnostics).includes('private sentence'));
    assert.equal(diagnostics.models.find((m) => m.id === 'alpha/big')?.usage.last24h, 1);
  });
});
