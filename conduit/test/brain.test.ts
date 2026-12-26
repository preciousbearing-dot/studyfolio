import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createBrain, explain, sayWait, type BrainOptions } from '../src/brain.ts';
import { readList, modelsFor, serviceOf, SERVICES } from '../src/catalogue.ts';
import { dayStart, QuotaLedger } from '../src/core/quota.ts';
import { parseDuration, readRefusal } from '../src/core/limits.ts';
import { withoutThinking } from '../src/embed.ts';
import { findJson, misfits } from '../src/json.ts';

type Reply = { status?: number; body?: unknown; words?: string[]; headers?: Record<string, string>; usage?: number; hang?: boolean; lost?: boolean; breakAfter?: number };
type Ask = { host: string; path: string; body: Record<string, any>; headers: Headers };

/** Stands in for the internet: every service answers in its own real form. */
function world(answer: (ask: Ask, n: number) => Reply | undefined, over: Partial<BrainOptions> = {}) {
  const clock = { t: Date.parse('2026-12-23T12:00:00Z') };
  const asks: Ask[] = [];
  const open = { n: 0 };
  const kept: { state?: unknown } = {};
  const fetchImpl = (async (url: string, init: RequestInit = {}) => {
    const u = new URL(url);
    const ask: Ask = { host: u.host, path: u.pathname, body: init.body ? JSON.parse(String(init.body)) : {}, headers: new Headers(init.headers) };
    asks.push(ask);
    const r: Reply = answer(ask, asks.length) ?? (ask.path.endsWith('/models') ? { status: 200, body: { data: [] } } : { words: ['Hello', ' there'] });
    if (r.lost) throw new TypeError('Failed to fetch');
    if (r.hang) return ((open.n += 1), new Promise((_, no) => init.signal?.addEventListener('abort', () => ((open.n -= 1), no(new DOMException('x', 'AbortError'))))));
    const headers = { 'content-type': 'application/json', ...r.headers };
    if (!r.words) return new Response(typeof r.body === 'string' ? r.body : JSON.stringify(r.body ?? {}), { status: r.status ?? 200, headers });
    const usage = { prompt_tokens: 10, completion_tokens: (r.usage ?? 30) - 10, total_tokens: r.usage ?? 30 };
    if (!ask.body.stream) {
      return new Response(JSON.stringify({ id: 'a', object: 'chat.completion', created: 1, model: ask.body.model, choices: [{ index: 0, message: { role: 'assistant', content: r.words.join('') }, finish_reason: 'stop' }], usage }), { headers });
    }
    const enc = new TextEncoder();
    const piece = (o: unknown) => enc.encode(`data: ${JSON.stringify({ id: 'a', object: 'chat.completion.chunk', created: 1, model: ask.body.model, ...(o as object) })}\n\n`);
    let i = 0;
    const words = r.words;
    return new Response(
      new ReadableStream({
        pull(c) {
          if (r.breakAfter !== undefined && i >= r.breakAfter) return c.error(new TypeError('gone'));
          if (i === 0) c.enqueue(piece({ choices: [{ index: 0, delta: { role: 'assistant', content: '' }, finish_reason: null }] }));
          if (i < words.length) return c.enqueue(piece({ choices: [{ index: 0, delta: { content: words[i++] }, finish_reason: null }] }));
          c.enqueue(piece({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }));
          c.enqueue(piece({ choices: [], usage }));
          c.enqueue(enc.encode('data: [DONE]\n\n'));
          c.close();
        },
      }),
      { headers: { ...headers, 'content-type': 'text/event-stream' } },
    );
  }) as unknown as typeof fetch;
  const make = (o: Partial<BrainOptions> = {}) =>
    createBrain({ keyed: ['gemini', 'groq', 'openrouter', 'nvidia', 'cohere', 'zai', 'tavily'], fetchImpl, now: () => clock.t, save: (s) => (kept.state = JSON.parse(JSON.stringify(s))), ...over, ...o });
  return { brain: make(), make, clock, asks, kept, open };
}
const hi = { messages: [{ role: 'user' as const, content: 'Explain why a negative times a negative is positive, step by step.' }], max: 300 };
const host = { gemini: 'generativelanguage.googleapis.com', groq: 'api.groq.com', openrouter: 'openrouter.ai', nvidia: 'integrate.api.nvidia.com' };
const isChat = (a: Ask) => a.path.endsWith('/chat/completions');
const read = async (g: AsyncGenerator<any>) => { const out = { text: '', starts: 0, done: undefined as any }; for await (const e of g) { if (e.type === 'delta') out.text += e.text; if (e.type === 'start') out.starts += 1; if (e.type === 'done') out.done = e; } return out; };

const geminiDay = [{ error: { code: 429, message: 'You exceeded your current quota.', status: 'RESOURCE_EXHAUSTED', details: [{ '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_requests', quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier', quotaValue: '20' }] }, { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '34.07s' }] } }];
const geminiMinute = JSON.parse(JSON.stringify(geminiDay).replace('PerDay', 'PerMinute'));
const groqDay = { error: { message: 'Rate limit reached for model `openai/gpt-oss-120b` in organization `org_x` on tokens per day (TPD): Limit 200000, Used 199950, Requested 2000. Please try again in 14m2.4s.', type: 'tokens', code: 'rate_limit_exceeded' } };

describe('reading limits', () => {
  test('durations as services write them', () => {
    assert.equal(parseDuration('2m59.56s'), 179_560);
    assert.equal(parseDuration('7.66s'), 7_660);
    assert.equal(parseDuration('120ms'), 120);
    assert.equal(parseDuration('1h2m'), 3_720_000);
    assert.equal(parseDuration('34'), 34_000);
    assert.equal(parseDuration('soon'), undefined);
  });
  test('refusals say which allowance, how big, how long', () => {
    assert.deepEqual(readRefusal(JSON.stringify(geminiDay), 0), { retryAfterMs: 34_070, limit: { scope: 'day', limits: { rpd: 20 } } });
    assert.deepEqual(readRefusal(JSON.stringify(groqDay), 0), { retryAfterMs: 842_400, limit: { scope: 'day', limits: { tpd: 200_000 } } });
    assert.equal(readRefusal('{"error":{"message":"x","metadata":{"headers":{"X-RateLimit-Reset":"1700000060000"}}}}', 1_700_000_000_000).retryAfterMs, 60_000);
  });
  test('a day begins where the service says', () => {
    const t = Date.parse('2026-12-23T12:00:00Z');
    assert.equal(new Date(dayStart(t, 'utc')).toISOString(), '2026-12-23T00:00:00.000Z');
    assert.equal(new Date(dayStart(t, 'pacific')).toISOString(), '2026-12-23T08:00:00.000Z');
    assert.equal(new Date(dayStart(Date.parse('2026-07-01T06:59:00Z'), 'pacific')).toISOString(), '2026-06-30T07:00:00.000Z');
    const clock = { t: Date.parse('2026-12-23T23:59:00Z') };
    const q = new QuotaLedger(() => clock.t, () => 'utc');
    q.record('a', 5);
    assert.equal(q.peek('a', { rpd: 1 }, 1).ok, false);
    clock.t += 61_000;
    assert.equal(q.peek('a', { rpd: 1 }, 1).ok, true);
  });
  test('tokens a day are counted, with the real size of each answer', () => {
    const q = new QuotaLedger(() => 1e12);
    q.record('a', 10);
    q.settle('a', 900);
    assert.deepEqual(q.peek('a', { tpd: 1_000 }, 200), { ok: false, reason: 'tpd', retryAfterMs: 86_400_000 });
    assert.equal(q.peek('a', { tpd: 1_100 }, 200).ok, true);
  });
});

describe('the brain', () => {
  test('no key ever leaves the engine, only a stand-in', async () => {
    const w = world(() => undefined);
    await w.brain.chat(hi);
    assert.equal(w.asks[0]!.headers.get('authorization'), 'Bearer on-the-phone');
  });
  test('a daily limit is learned, the next service answers, and it is still known after the app is closed', async () => {
    const w = world((a) => (a.host === host.gemini ? { status: 429, body: geminiDay } : undefined), { keyed: ['gemini', 'nvidia'] });
    const r = await w.brain.chat(hi);
    assert.equal(r.provider, 'nvidia');
    const before = w.asks.filter((a) => a.host === host.gemini).length;
    assert.ok(before >= 1);
    const again = w.make({ state: w.kept.state });
    w.asks.length = 0;
    assert.equal((await again.chat(hi)).provider, 'nvidia');
    assert.ok(w.asks.filter((a) => a.host === host.gemini).length <= 6 - before, 'a model that said "used up for today" is not asked again');
  });
  test('OpenRouter counts all its models together: one refusal rests them all', async () => {
    const w = world((a) => (a.host === host.openrouter ? { status: 429, body: { error: { message: 'Rate limit exceeded: free-models-per-day', code: 429 } } } : undefined), { keyed: ['openrouter', 'groq'] });
    assert.equal((await w.brain.chat({ ...hi, prefer: 'quality' })).provider, 'groq');
    assert.equal(w.asks.filter((a) => a.host === host.openrouter).length, 1);
    assert.ok(w.brain.usage().find((u) => u.id === 'openrouter')!.restingUntil! > w.clock.t);
  });
  test('its 50 a day are counted here too, and restarting does not reset the count', async () => {
    const w = world(() => undefined, { keyed: ['openrouter'] });
    let brain = w.brain;
    for (let i = 0; i < 50; i += 1) {
      await brain.chat({ messages: [{ role: 'user', content: 'Hi' }] });
      w.clock.t += 5_000;
      if (i % 20 === 0) brain = w.make({ state: w.kept.state });
    }
    assert.equal(brain.usage()[0]!.left, 0);
    const asked = w.asks.length;
    await assert.rejects(brain.chat(hi), (e) => explain(e).code === 'busy' && /used up/.test(explain(e).say));
    assert.equal(w.asks.length, asked, 'no call is wasted');
    w.clock.t = Date.parse('2026-12-24T00:00:01Z');
    await brain.chat(hi);
  });
  test('Groq headers set what is left', async () => {
    const w = world((a) => (isChat(a) ? { words: ['ok'], headers: { 'x-ratelimit-limit-requests': '100', 'x-ratelimit-remaining-requests': '7', 'x-ratelimit-reset-requests': '20m', 'x-ratelimit-limit-tokens': '8000', 'x-ratelimit-remaining-tokens': '7000', 'x-ratelimit-reset-tokens': '3s' } } : undefined), { keyed: ['groq'] });
    await w.brain.chat(hi);
    assert.equal(w.brain.usage()[0]!.left, 207);
  });
  test('a field one model refuses is left out, remembered, and the same service still answers', async () => {
    const w = world((a) => (isChat(a) && a.body.reasoning_effort ? { status: 400, body: { error: { message: 'Unsupported parameter: reasoning_effort' } } } : undefined), { keyed: ['nvidia'] });
    await w.brain.chat({ ...hi, effort: 'low' });
    assert.equal(w.asks.length, 2);
    const next = w.make({ state: w.kept.state });
    await next.chat({ ...hi, effort: 'low' });
    assert.equal(w.asks.length, 3);
  });
  test('a request one service calls invalid goes to the next; when all do, it ends', async () => {
    const w = world((a) => (a.host === host.gemini ? { status: 400, body: [{ error: { message: 'Request contains an invalid argument.' } }] } : undefined), { keyed: ['gemini', 'groq'] });
    assert.equal((await w.brain.chat(hi)).provider, 'groq');
    const all = world(() => ({ status: 400, body: { error: { message: 'no' } } }), { keyed: ['groq'] });
    await assert.rejects(all.brain.chat(hi), (e) => explain(e).code === 'failed');
  });
  test('an empty answer goes to another model, streamed or not', async () => {
    const w = world((a) => (a.host === host.gemini ? { words: [] } : undefined), { keyed: ['gemini', 'groq'] });
    assert.equal((await w.brain.chat(hi)).provider, 'groq');
    const s = await read(w.brain.stream(hi));
    assert.equal(s.text, 'Hello there');
    assert.equal(s.starts, 1);
    assert.equal(s.done.provider, 'groq');
  });
  test('no words in time: the next model speaks', async () => {
    const w = world((a) => (a.host === host.gemini ? { hang: true } : undefined), { keyed: ['gemini', 'groq'], firstOutputMs: 30 });
    const s = await read(w.brain.stream(hi));
    assert.equal(s.done.provider, 'groq');
    assert.equal(w.open.n, 0, 'the slow one was let go of');
  });
  test('no internet is said at once, and is not held against anyone', async () => {
    const w = world(() => ({ lost: true }));
    await assert.rejects(w.brain.chat(hi), (e) => explain(e).code === 'offline');
    assert.ok(w.asks.length <= 8, `${w.asks.length} calls`);
    assert.ok(w.brain.usage().every((u) => u.restingUntil === undefined));
  });
  test('a stream that breaks keeps what came and says so', async () => {
    const w = world(() => ({ words: ['a', 'b', 'c'], breakAfter: 2 }));
    let text = '';
    await assert.rejects(async () => { for await (const e of w.brain.stream(hi)) if (e.type === 'delta') text += e.text; }, (e) => explain(e).code === 'broken_off');
    assert.equal(text, 'ab');
  });
  test('stopping stops', async () => {
    const w = world(() => ({ hang: true }));
    const c = new AbortController();
    setTimeout(() => c.abort(), 20);
    await assert.rejects(w.brain.chat({ ...hi, signal: c.signal }), (e) => explain(e).code === 'stopped');
  });
  test('no keys, and private mode', async () => {
    await assert.rejects(world(() => undefined, { keyed: [] }).brain.chat(hi), (e) => explain(e).code === 'no_keys');
    const w = world(() => undefined, { privateOnly: true });
    assert.deepEqual(w.brain.services, ['groq']);
  });
  test('thinking aloud never reaches the reader', async () => {
    assert.equal(withoutThinking('<think>hm 3 < 4</think>\nYes'), 'Yes');
    const w = world(() => ({ words: ['<thi', 'nk>let me see', ' a < b</th', 'ink>', 'So x ', '< 3', ' and y > 2'] }));
    const s = await read(w.brain.stream(hi));
    assert.equal(s.text, 'So x < 3 and y > 2');
    assert.equal(s.done.text, s.text);
  });
  test('strange saved state does no harm', async () => {
    for (const state of [null, 5, 'x', [], { lists: { gemini: 4, x: {} }, engine: { quota: { events: { a: [[1]] , b: 3 }, learned: { c: null }, floors: { d: 5 } }, health: { models: { q: null }, providers: { gemini: { until: 9e15 } } }, dropped: { gemini: { m: 4 } } } }]) {
      const w = world(() => undefined, { state });
      assert.equal((await w.brain.chat(hi)).text, 'Hello there');
    }
  });
});

describe('answers with a shape', () => {
  const shape = { type: 'object' as const, properties: { root: { type: 'number' as const }, why: { type: 'string' as const } }, required: ['root', 'why'], additionalProperties: false };
  test('found inside words and fences', () => {
    assert.deepEqual(findJson('Sure!\n```json\n{"a":"}{","b":[1]}\n``` ok'), { a: '}{', b: [1] });
    assert.deepEqual(findJson('the set {x} then {"a":1}'), { a: 1 });
    assert.equal(findJson('none'), undefined);
    assert.deepEqual(misfits({ root: '2' }, shape), ['the answer lacks "why"', 'the answer.root must be number, not string']);
    assert.equal(misfits([1, 2.5], { type: 'array', items: { type: 'integer' } }).length, 1);
  });
  test('a wrong one is sent back with what is wrong, to another service', async () => {
    const w = world((_a, n) => ({ words: [n === 1 ? '{"root":"two"}' : '```json\n{"root":2,"why":"x"}\n```'] }));
    const r = await w.brain.json<{ root: number }>({ ...hi, shape });
    assert.equal(r.value.root, 2);
    assert.equal(r.rounds, 2);
    assert.notEqual(w.asks[0]!.host, w.asks[1]!.host);
    assert.match(w.asks[1]!.body.messages.at(-1).content, /lacks "why"/);
    assert.equal(w.asks[0]!.body.response_format.type, 'json_schema');
  });
  test("the app's own check of the maths is obeyed", async () => {
    const w = world((_a, n) => ({ words: [`{"root":${n === 1 ? 5 : 3},"why":"x"}`] }));
    const r = await w.brain.json<{ root: number }>({ ...hi, shape, verify: (v) => ((v as { root: number }).root === 3 ? [] : ['5 is not a root: 25 - 9 is not 0']) });
    assert.equal(r.value.root, 3);
    await assert.rejects(world(() => ({ words: ['no'] })).brain.json({ ...hi, shape }), (e) => explain(e).code === 'failed');
  });
});

describe('model lists', () => {
  test('ours that are still offered, new ones of a known kind, and never one that costs', () => {
    const or = serviceOf('openrouter')!;
    const row = (id: string, prompt: string) => ({ id, context_length: 200_000, pricing: { prompt, completion: prompt }, supported_parameters: ['response_format'], architecture: { input_modalities: ['text', 'image'] } });
    const list = readList(or, { data: [row('z-ai/glm-5.3:free', '0'), row('new/thing:free', '0'), row('dear/one', '0.001'), row('odd/one:free', '0.001'), row('unmarked/zero', '0'), row('no/price:free', '')] });
    assert.deepEqual(modelsFor(or, list).map((m) => m.id), ['z-ai/glm-5.3:free', 'openrouter/free', 'new/thing:free']);
    const g = serviceOf('gemini')!;
    assert.deepEqual(modelsFor(g, readList(g, { data: [{ id: 'models/gemini-3.8-flash' }, { id: 'models/gemini-5-flash' }, { id: 'models/gemini-4-carbon' }, { id: 'models/gemini-3.8-flash-tts' }] })).map((m) => m.id), ['gemini-3.8-flash', 'gemini-5-flash']);
    assert.equal(modelsFor(g, []).length, g.models.length);
    assert.equal(new Set(SERVICES.map((s) => s.id)).size, 6);
    const z = serviceOf('zai')!; // its list is mostly models that cost: only its free ones are ever asked
    assert.deepEqual(modelsFor(z, readList(z, { data: [{ id: 'glm-5.4' }, { id: 'glm-4.7-flash' }, { id: 'glm-4.7-flashx' }] })).map((m) => m.id), ['glm-4.7-flash']);
  });
});

describe('trying a service for real', () => {
  const lists = (a: Ask) => (a.path.endsWith('/models') ? { body: { data: SERVICES.flatMap((s) => s.models).map((m) => ({ id: m.id })) } } : undefined);
  test('a working key', async () => {
    const w = world((a) => lists(a) ?? (a.path === '/api/v1/key' ? { body: { data: { free_model_daily_requests: { used: 3, limit: 1000, remaining: 997 } } } } : isChat(a) ? { words: ['5', '6'] } : undefined));
    for (const id of ['gemini', 'groq', 'openrouter', 'nvidia', 'cohere', 'zai']) {
      const r = await w.brain.test(id);
      assert.equal(r.ok, true, id + r.say);
      assert.match(r.say, /^Working/);
      assert.ok(r.model && r.models);
    }
    assert.equal(w.brain.usage().find((u) => u.id === 'openrouter')!.left, 996);
  });
  test('a wrong key, in each service\'s own words', async () => {
    const bad = (a: Ask): Reply | undefined => (a.host === host.openrouter && a.path.endsWith('/models') ? lists(a) : a.host === host.gemini ? { status: 400, body: [{ error: { message: 'API key not valid. Please pass a valid API key.' } }] } : { status: 401, body: {} });
    const w = world(bad);
    for (const id of ['groq', 'openrouter', 'nvidia', 'cohere', 'zai', 'tavily', 'gemini']) assert.equal((await w.brain.test(id)).code, 'key_refused', id);
  });
  test('Tavily: searches left, and a search', async () => {
    const w = world((a) => (a.path === '/usage' ? { body: { key: { usage: 1, limit: null }, account: { plan_usage: 150, plan_limit: 1000 } } } : a.path === '/search' ? { body: { results: [{ title: 'T', url: 'https://a.b', content: 'c', score: 0.8 }, { url: 'javascript:1' }, null] } } : undefined));
    assert.match((await w.brain.test('tavily')).say, /850 of 1000/);
    assert.deepEqual(await w.brain.search('jamb'), [{ title: 'T', url: 'https://a.b', text: 'c', score: 0.8 }]);
  });
  test('a used-up service, a wrong sum, a new key', async () => {
    const w = world((a) => lists(a) ?? (isChat(a) ? { status: 429, body: geminiDay } : undefined), { keyed: ['gemini'] });
    const r = await w.brain.test('gemini');
    assert.equal(r.code, 'busy');
    w.brain.forget('gemini');
    assert.equal(w.brain.usage()[0]!.today, 0);
    const v = world((a) => lists(a) ?? { words: ['54'] }, { keyed: ['groq'] });
    assert.equal((await v.brain.test('groq')).ok, false);
    assert.equal(sayWait(3 * 3_600_000), 'in about 3 hours');
    void geminiMinute;
  });
});

describe('one model that he chose', () => {
  test('only that one is asked, and nothing answers in its place', async () => {
    const w = world(() => ({ words: ['ok'] }));
    const all = w.brain.models();
    assert.ok(all.length > 8 && all.every((m) => m.id.startsWith(m.service + '/') && !m.resting));
    for (const id of ['groq/openai/gpt-oss-20b', 'nvidia/moonshotai/kimi-k3']) {
      const r = await w.brain.chat({ ...hi, model: id });
      assert.equal(`${r.provider}/${r.model}`, id);
    }
    const v = world(() => ({ status: 429, body: geminiDay }));
    await assert.rejects(v.brain.chat({ ...hi, model: 'gemini/gemini-3.8-flash' }), (e) => explain(e).code === 'busy');
    assert.deepEqual([...new Set(v.asks.map((a) => a.host))], [host.gemini]);
    await assert.rejects(v.brain.chat({ ...hi, model: 'gemini/gemini-3.8-flash' }), (e) => /rest|allowance|Try again/.test(explain(e).say));
    await assert.rejects(w.brain.chat({ ...hi, model: 'groq/gone' }), (e) => /not offered/.test(explain(e).say));
  });
});
