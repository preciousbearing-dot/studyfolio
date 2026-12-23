import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ProviderError } from '../src/errors.ts';
import { OpenAICompatibleProvider } from '../src/providers/openai-compatible.ts';
import type { ChatChunk, ChatRequest } from '../src/types.ts';

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;

function fakeFetch(handler: Handler): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => handler(String(url), init ?? {})) as typeof fetch;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

function sse(parts: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const part of parts) controller.enqueue(encoder.encode(part));
        controller.close();
      },
    }),
    { status: 200, headers: { 'content-type': 'text/event-stream' } },
  );
}

const request: ChatRequest = { model: 'm1', messages: [{ role: 'user', content: 'hi' }] };

function provider(handler: Handler, extra: Record<string, unknown> = {}) {
  return new OpenAICompatibleProvider({
    id: 'test',
    baseUrl: 'https://api.example.com/v1/',
    apiKey: 'secret-key',
    fetchImpl: fakeFetch(handler),
    ...extra,
  });
}

async function failureOf(promise: Promise<unknown>): Promise<ProviderError> {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof ProviderError, `expected ProviderError, got ${String(error)}`);
    return error;
  }
  assert.fail('expected a failure');
}

const completion = {
  id: 'c1',
  object: 'chat.completion',
  created: 1,
  model: 'm1',
  choices: [{ index: 0, message: { role: 'assistant', content: 'hello' }, finish_reason: 'stop' }],
  usage: { prompt_tokens: 3, completion_tokens: 1, total_tokens: 4 },
};

describe('OpenAICompatibleProvider.complete', () => {
  test('sends an authenticated, normalised request and parses the response', async () => {
    let seen: { url: string; headers: Headers; body: Record<string, unknown> } | undefined;
    const p = provider((url, init) => {
      seen = { url, headers: new Headers(init.headers), body: JSON.parse(String(init.body)) as Record<string, unknown> };
      return json(completion);
    });
    const res = await p.complete({ ...request, stream_options: { include_usage: true }, custom_flag: 1 });
    assert.equal(seen?.url, 'https://api.example.com/v1/chat/completions');
    assert.equal(seen?.headers.get('authorization'), 'Bearer secret-key');
    assert.equal(seen?.body.stream, false);
    assert.equal(seen?.body.stream_options, undefined);
    assert.equal(seen?.body.custom_flag, 1, 'unknown fields pass through');
    assert.equal(res.choices[0]?.message.content, 'hello');
    assert.equal(res.usage?.total_tokens, 4);
  });

  test('classifies HTTP failures and parses Retry-After', async () => {
    const cases: Array<[number, unknown, Record<string, string>, string]> = [
      [429, { error: { message: 'Rate limit reached for requests per minute' } }, { 'retry-after': '2' }, 'rate_limited'],
      [429, { error: { message: 'You exceeded your daily quota' } }, {}, 'quota_exhausted'],
      [401, { error: { message: 'bad key' } }, {}, 'auth'],
      [400, { error: { message: "This model's maximum context length is 8192 tokens" } }, {}, 'context_length'],
      [400, { error: { message: 'temperature out of range' } }, {}, 'invalid_request'],
      [404, { error: { message: 'The model does not exist' } }, {}, 'model_unavailable'],
      [503, { error: { message: 'overloaded' } }, {}, 'overloaded'],
      [500, 'oops', {}, 'server_error'],
    ];
    for (const [status, body, headers, kind] of cases) {
      const p = provider(() => json(body, status, headers));
      const failure = await failureOf(p.complete(request));
      assert.equal(failure.kind, kind, `HTTP ${status}`);
      assert.equal(failure.status, status);
      assert.ok(!failure.message.includes('secret-key'));
    }
    const limited = await failureOf(provider(() => json({ error: {} }, 429, { 'retry-after': '2' })).complete(request));
    assert.equal(limited.retryAfterMs, 2_000);
  });

  test('network failures, bad JSON and empty choices are distinguished', async () => {
    const network = await failureOf(
      provider(() => {
        throw new TypeError('fetch failed');
      }).complete(request),
    );
    assert.equal(network.kind, 'network');
    const badJson = await failureOf(provider(() => new Response('<html>', { status: 200 })).complete(request));
    assert.equal(badJson.kind, 'bad_response');
    const noChoices = await failureOf(provider(() => json({ id: 'x', choices: [] })).complete(request));
    assert.equal(noChoices.kind, 'bad_response');
  });

  test('times out and honours the caller abort signal', async () => {
    const hang: Handler = (_url, init) =>
      new Promise<Response>((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      });
    const timedOut = await failureOf(provider(hang, { timeoutMs: 20 }).complete(request));
    assert.equal(timedOut.kind, 'timeout');

    const controller = new AbortController();
    const pending = failureOf(provider(hang, { timeoutMs: 5_000 }).complete(request, controller.signal));
    setTimeout(() => controller.abort(), 10);
    assert.equal((await pending).kind, 'aborted');
  });
});

describe('OpenAICompatibleProvider.stream', () => {
  const chunk = (content: string, finish: string | null = null) =>
    JSON.stringify({ id: 's1', object: 'chat.completion.chunk', created: 1, model: 'm1', choices: [{ index: 0, delta: { content }, finish_reason: finish }] });

  test('parses server-sent events split at arbitrary byte boundaries', async () => {
    const full = `data: ${chunk('Hel')}\n\ndata: ${chunk('lo', 'stop')}\n\ndata: [DONE]\n\n`;
    const parts = [full.slice(0, 20), full.slice(20, 75), full.slice(75)];
    let body: Record<string, unknown> = {};
    const p = provider((_url, init) => {
      body = JSON.parse(String(init.body)) as Record<string, unknown>;
      return sse(parts);
    });
    const received: ChatChunk[] = [];
    for await (const c of p.stream(request)) received.push(c);
    assert.equal(received.map((c) => c.choices[0]?.delta.content).join(''), 'Hello');
    assert.equal(body.stream, true);
    assert.deepEqual(body.stream_options, { include_usage: true });
  });

  test('stream usage can be disabled for providers that reject it', async () => {
    let body: Record<string, unknown> = {};
    const p = provider(
      (_url, init) => {
        body = JSON.parse(String(init.body)) as Record<string, unknown>;
        return sse([`data: ${chunk('x')}\n\ndata: [DONE]\n\n`]);
      },
      { streamUsage: false },
    );
    for await (const _ of p.stream(request)) void _;
    assert.equal(body.stream_options, undefined);
  });

  test('HTTP errors before the stream starts are thrown as classified errors', async () => {
    const p = provider(() => json({ error: { message: 'slow down' } }, 429));
    const failure = await failureOf((async () => { for await (const _ of p.stream(request)) void _; })());
    assert.equal(failure.kind, 'rate_limited');
  });

  test('malformed chunks and in-stream error objects become provider errors', async () => {
    const garbled = provider(() => sse(['data: {not json}\n\n']));
    assert.equal((await failureOf((async () => { for await (const _ of garbled.stream(request)) void _; })())).kind, 'bad_response');

    const inStream = provider(() =>
      sse([`data: ${chunk('ok')}\n\n`, `data: ${JSON.stringify({ error: { code: 429, message: 'Rate limit hit' } })}\n\n`]),
    );
    const failure = await failureOf((async () => { for await (const _ of inStream.stream(request)) void _; })());
    assert.equal(failure.kind, 'rate_limited');
  });

  test('a stalled stream is cut off by the idle timeout', async () => {
    const stalled = provider(
      () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(`data: ${chunk('a')}\n\n`)); } }), { status: 200 }),
      { streamIdleMs: 30 },
    );
    const failure = await failureOf((async () => { for await (const _ of stalled.stream(request)) void _; })());
    assert.equal(failure.kind, 'timeout');
  });
});

describe('OpenAICompatibleProvider.discoverModels', () => {
  test('reads pricing, capabilities and context from OpenRouter-style listings; unknown stays unknown', async () => {
    const p = provider(
      () =>
        json({
          data: [
            { id: 'vendor/free-one:free', context_length: 32768, pricing: { prompt: '0', completion: '0' }, supported_parameters: ['tools', 'response_format'], architecture: { input_modalities: ['text', 'image'] } },
            { id: 'vendor/paid-one', context_length: 128000, pricing: { prompt: '0.000001', completion: '0.000002' } },
            { id: 'vendor/no-pricing' },
            { id: 'text-embedding-3-small' },
          ],
        }),
      { discover: true },
    );
    const models = await p.discoverModels();
    assert.deepEqual(models.map((m) => m.id), ['test/vendor/free-one:free', 'test/vendor/paid-one', 'test/vendor/no-pricing']);
    const [free, paid, unknown] = models;
    assert.equal(free?.cost, 'free');
    assert.deepEqual(free?.capabilities, ['chat', 'tools', 'json', 'vision']);
    assert.equal(free?.contextWindow, 32768);
    assert.equal(paid?.cost, 'paid');
    assert.equal(unknown?.cost, 'unknown', 'a missing price is never assumed to be free');
    assert.equal(unknown?.contextWindow, 8192, 'falls back to the conservative default');
    assert.equal(unknown?.source, 'discovered');
  });

  test('local runtimes can be marked free wholesale', async () => {
    const p = provider(() => json({ data: [{ id: 'llama3.2' }] }), { discover: true, allModelsFree: true });
    const [model] = await p.discoverModels();
    assert.equal(model?.cost, 'free');
  });

  test('discovery is off unless enabled', async () => {
    const p = provider(() => json({ data: [{ id: 'x' }] }));
    assert.deepEqual(await p.discoverModels(), []);
  });
});
