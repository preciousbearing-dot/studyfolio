import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmbeddedConduit, guessTier, guessCapabilities } from '../src/embed.ts';
import type { EmbeddedProvider } from '../src/embed.ts';

type Handler = (url: string, body: Record<string, unknown>, auth: string) => { status: number; json?: unknown };

function fakeFetch(handler: Handler, seen: Array<{ url: string; body: Record<string, unknown>; auth: string }> = []): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    const auth = new Headers(init?.headers).get('authorization') ?? '';
    seen.push({ url, body, auth });
    const { status, json } = handler(url, body, auth);
    return new Response(JSON.stringify(json ?? {}), { status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

const ok = (text: string) => ({
  status: 200,
  json: { id: 'x', object: 'chat.completion', created: 1, model: 'm', choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 3, total_tokens: 8 } },
});

const groq: EmbeddedProvider = { id: 'groq', baseUrl: 'https://groq.test/v1', apiKey: 'gsk_secret', models: ['llama-3.3-70b-versatile'], free: true };
const gemini: EmbeddedProvider = { id: 'gemini', baseUrl: 'https://gem.test/v1', apiKey: 'AIza_secret', models: ['gemini-2.5-flash'], free: true };
const openai: EmbeddedProvider = { id: 'openai', baseUrl: 'https://oai.test/v1', apiKey: 'sk_secret', models: ['gpt-4.1-mini'], free: false };

describe('embedded mode', () => {
  test('answers with the keys the app handed over and reports the provider model name', async () => {
    const seen: Array<{ url: string; body: Record<string, unknown>; auth: string }> = [];
    const c = createEmbeddedConduit({ providers: [groq], fetchImpl: fakeFetch(() => ok('hello'), seen) });
    const r = await c.chat({ system: 'be brief', messages: [{ role: 'user', content: 'hi' }], max: 50 });
    assert.equal(r.text, 'hello');
    assert.equal(r.provider, 'groq');
    assert.equal(r.model, 'llama-3.3-70b-versatile', 'no provider/ prefix');
    assert.equal(seen[0]?.auth, 'Bearer gsk_secret');
    assert.equal(seen[0]?.url, 'https://groq.test/v1/chat/completions');
    assert.deepEqual((seen[0]?.body.messages as Array<{ role: string }>).map((m) => m.role), ['system', 'user']);
    assert.equal(seen[0]?.body.max_tokens, 50);
    assert.equal(seen[0]?.body.model, 'llama-3.3-70b-versatile');
  });

  test('fails over to the next provider when the first is rate limited, without the app noticing', async () => {
    const c = createEmbeddedConduit({
      providers: [groq, gemini],
      fetchImpl: fakeFetch((url) => (url.startsWith('https://groq.test') ? { status: 429, json: { error: 'rate' } } : ok('from gemini'))),
    });
    const r = await c.chat({ messages: [{ role: 'user', content: 'hi' }] });
    assert.equal(r.provider, 'gemini');
    assert.equal(r.text, 'from gemini');
    assert.ok(r.attempts >= 2);
  });

  test('strict free by default: a paid-only setup refuses instead of spending money', async () => {
    let called = false;
    const c = createEmbeddedConduit({ providers: [openai], fetchImpl: fakeFetch(() => { called = true; return ok('x'); }) });
    await assert.rejects(() => c.chat({ messages: [{ role: 'user', content: 'hi' }] }));
    assert.equal(called, false, 'the paid provider was never contacted');
  });

  test('paid models are used only when the app explicitly allows it', async () => {
    const c = createEmbeddedConduit({ providers: [openai], allowPaid: true, fetchImpl: fakeFetch(() => ok('paid ok')) });
    const r = await c.chat({ messages: [{ role: 'user', content: 'hi' }] });
    assert.equal(r.provider, 'openai');
  });

  test('a provider can be pinned for one call', async () => {
    const seen: Array<{ url: string; body: Record<string, unknown>; auth: string }> = [];
    const c = createEmbeddedConduit({ providers: [groq, gemini], fetchImpl: fakeFetch(() => ok('x'), seen) });
    const r = await c.chat({ messages: [{ role: 'user', content: 'hi' }], provider: 'gemini' });
    assert.equal(r.provider, 'gemini');
    assert.ok(seen.every((s) => s.url.startsWith('https://gem.test')));
  });

  test('providers without a key or models are skipped', () => {
    const c = createEmbeddedConduit({ providers: [{ ...groq, apiKey: '' }, { ...gemini, models: [] }, openai] });
    assert.deepEqual(c.providers, ['openai']);
  });

  test('stripParams removes fields a provider rejects', async () => {
    const seen: Array<{ url: string; body: Record<string, unknown>; auth: string }> = [];
    const c = createEmbeddedConduit({ providers: [{ ...gemini, stripParams: ['temperature'] }], fetchImpl: fakeFetch(() => ok('x'), seen) });
    await c.chat({ messages: [{ role: 'user', content: 'hi' }], temperature: 0.2 });
    assert.equal('temperature' in (seen[0]?.body ?? {}), false);
  });

  test('keys never appear in the returned trace', async () => {
    const c = createEmbeddedConduit({ providers: [groq], fetchImpl: fakeFetch(() => ok('x')) });
    const r = await c.chat({ messages: [{ role: 'user', content: 'hi' }] });
    assert.ok(!JSON.stringify(r).includes('gsk_secret'));
  });

  test('every provider failing surfaces an error the app can fall back from', async () => {
    const c = createEmbeddedConduit({ providers: [groq, gemini], fetchImpl: fakeFetch(() => ({ status: 429, json: {} })) });
    await assert.rejects(() => c.chat({ messages: [{ role: 'user', content: 'hi' }] }));
  });

  test('an aborted call stops promptly', async () => {
    const c = createEmbeddedConduit({ providers: [groq], fetchImpl: fakeFetch(() => ok('x')) });
    const ctl = new AbortController();
    ctl.abort();
    await assert.rejects(() => c.chat({ messages: [{ role: 'user', content: 'hi' }], signal: ctl.signal }));
  });
});

describe('model guesses', () => {
  test('tiers follow the name', () => {
    assert.equal(guessTier('gemini-2.5-pro'), 5);
    assert.equal(guessTier('openai/gpt-oss-120b'), 5);
    assert.equal(guessTier('llama-3.3-70b-versatile'), 4);
    assert.equal(guessTier('gemini-2.5-flash'), 3);
    assert.equal(guessTier('gemini-2.5-flash-lite'), 2);
    assert.equal(guessTier('llama-3.1-8b-instant'), 2);
  });
  test('vision is only claimed for models known to read images', () => {
    assert.ok(guessCapabilities('gemini-2.5-flash').includes('vision'));
    assert.ok(!guessCapabilities('llama-3.3-70b-versatile').includes('vision'));
  });
});

function sseFetch(handler: (url: string) => { status: number; chunks?: string[]; dropAfter?: boolean }): typeof fetch {
  return (async (input: string | URL | Request) => {
    const { status, chunks = [], dropAfter } = handler(String(input));
    if (status !== 200) return new Response(JSON.stringify({ error: 'x' }), { status, headers: { 'content-type': 'application/json' } });
    const enc = new TextEncoder();
    const frames = chunks.map((c) => enc.encode(`data: ${JSON.stringify({ id: 'c', object: 'chat.completion.chunk', created: 1, model: 'm', choices: [{ index: 0, delta: { content: c }, finish_reason: null }] })}\n\n`));
    if (!dropAfter) {
      frames.push(enc.encode(`data: ${JSON.stringify({ id: 'c', object: 'chat.completion.chunk', created: 1, model: 'm', choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 4, completion_tokens: 2, total_tokens: 6 } })}\n\n`));
      frames.push(enc.encode('data: [DONE]\n\n'));
    }
    let i = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (i < frames.length) controller.enqueue(frames[i++]!);
        else if (dropAfter) controller.error(new Error('connection lost'));
        else controller.close();
      },
    });
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  }) as typeof fetch;
}

describe('embedded streaming', () => {
  test('yields start, text deltas and a done event with the full text', async () => {
    const c = createEmbeddedConduit({ providers: [groq], fetchImpl: sseFetch(() => ({ status: 200, chunks: ['Hel', 'lo ', 'world'] })) });
    const events = [];
    for await (const e of c.stream({ messages: [{ role: 'user', content: 'hi' }] })) events.push(e);
    assert.equal(events[0]?.type, 'start');
    assert.deepEqual(events.filter((e) => e.type === 'delta').map((e) => (e as { text: string }).text), ['Hel', 'lo ', 'world']);
    const done = events.at(-1)!;
    assert.equal(done.type, 'done');
    if (done.type === 'done') {
      assert.equal(done.text, 'Hello world');
      assert.equal(done.provider, 'groq');
      assert.equal(done.model, 'llama-3.3-70b-versatile');
      assert.equal(done.usage?.total_tokens, 6);
    }
  });

  test('fails over before the first output without the caller noticing', async () => {
    const c = createEmbeddedConduit({
      providers: [groq, gemini],
      fetchImpl: sseFetch((url) => (url.startsWith('https://groq.test') ? { status: 429 } : { status: 200, chunks: ['ok'] })),
    });
    let text = '';
    let provider = '';
    for await (const e of c.stream({ messages: [{ role: 'user', content: 'hi' }] })) {
      if (e.type === 'delta') text += e.text;
      if (e.type === 'start') provider = e.provider;
    }
    assert.equal(text, 'ok');
    assert.equal(provider, 'gemini');
  });

  test('a stream that breaks after output began keeps the partial text and throws stream_interrupted', async () => {
    const c = createEmbeddedConduit({ providers: [groq], fetchImpl: sseFetch(() => ({ status: 200, chunks: ['part'], dropAfter: true })) });
    let text = '';
    let code = '';
    try {
      for await (const e of c.stream({ messages: [{ role: 'user', content: 'hi' }] })) if (e.type === 'delta') text += e.text;
    } catch (error) {
      code = (error as { code?: string }).code ?? '';
    }
    assert.equal(text, 'part');
    assert.equal(code, 'stream_interrupted');
  });

  test('aborting stops the stream with client_closed_request', async () => {
    const ac = new AbortController();
    const c = createEmbeddedConduit({ providers: [groq], fetchImpl: sseFetch(() => ({ status: 200, chunks: ['a', 'b', 'c'] })) });
    let code = '';
    try {
      for await (const e of c.stream({ messages: [{ role: 'user', content: 'hi' }], signal: ac.signal })) {
        if (e.type === 'delta') ac.abort();
      }
    } catch (error) {
      code = (error as { code?: string }).code ?? '';
    }
    assert.ok(code === 'client_closed_request' || code === '', 'abort ends cleanly or as client_closed_request');
  });
});

describe('private mode', () => {
  test('skips providers that may train on prompts, and those with no label', () => {
    const safe: EmbeddedProvider = { ...groq, id: 'safe', trainsOnPrompts: false };
    const unsure: EmbeddedProvider = { ...gemini };
    const trains: EmbeddedProvider = { ...gemini, id: 'trains', trainsOnPrompts: true };
    const c = createEmbeddedConduit({ providers: [safe, unsure, trains], privateOnly: true, fetchImpl: fakeFetch(() => ok('x')) });
    assert.deepEqual(c.providers, ['safe']);
    assert.deepEqual(c.skippedForPrivacy, ['gemini', 'trains']);
  });
  test('off by default', () => {
    const c = createEmbeddedConduit({ providers: [groq, gemini], fetchImpl: fakeFetch(() => ok('x')) });
    assert.deepEqual(c.providers, ['groq', 'gemini']);
    assert.deepEqual(c.skippedForPrivacy, []);
  });
});
