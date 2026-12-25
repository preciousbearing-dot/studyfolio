"""A stand-in for Android's side of the AI services (StudyFolioAIPlugin.java), which answers as the real services do.
window.PHONE: asks, stops, mode[service] (offline, silent, used, hang), words(question) for an answer of the test's own.
window.KEYS0 set before it: keys that are there already."""

PHONE = r'''(() => {
  const kept = JSON.parse(sessionStorage.getItem('fakekeys') || '{}'), hear = [];
  const P = window.PHONE = { asks: [], stops: [], mode: {}, clip: '' };
  const list = () => { sessionStorage.setItem('fakekeys', JSON.stringify(kept)); return { lost: !!P.lost, keys: Object.keys(kept).map(id => ({ id, end: kept[id].slice(-4) })) }; };
  const say = (call, type, o = {}) => hear.forEach(f => f({ call, type, ...o }));
  const MODELS = { gemini: ['models/gemini-3.8-flash', 'models/gemini-3.5-flash-lite'], groq: ['openai/gpt-oss-120b'], openrouter: [], nvidia: ['moonshotai/kimi-k3'] };
  for (const [k, v] of Object.entries(window.KEYS0 || {})) kept[k] = v;
  window.Capacitor = { Plugins: {
    StudyFolioClipboard: { async read() { return { text: P.clip }; }, async write() {} },
    StudyFolioAI: {
      async addListener(n, f) { hear.push(f); return { remove() {} }; },
      async keys() { return list(); },
      async setKey({ id, key }) { if (P.full) throw new Error('The key could not be saved on this phone'); kept[id] = key; return list(); },
      async removeKey({ id }) { delete kept[id]; return list(); },
      async stop({ call }) { P.stops.push(call); },
      async ask({ call, id, path, body }) {
        P.asks.push({ id, path, body });
        const m = P.mode[id];
        setTimeout(() => {
          if (m === 'offline') return say(call, 'error', { message: 'UnknownHostException' });
          if (m === 'silent' && path === '/chat/completions') return;
          const answer = (status, o, headers = {}) => { say(call, 'head', { status, headers: { 'content-type': 'application/json', ...headers } }); say(call, 'chunk', { text: JSON.stringify(o) }); say(call, 'end'); };
          if (/wrong/.test(kept[id])) return answer(401, { error: { message: 'Invalid API Key' } });
          if (path === '/usage') return answer(200, { account: { plan_usage: 10, plan_limit: 1000 } });
          if (path === '/key') return answer(200, { data: { free_model_daily_requests: { used: 0, limit: 50, remaining: 50 } } });
          if (path === '/models') return answer(200, { data: MODELS[id].map(id => ({ id })) });
          if (m === 'used') return answer(429, { error: { message: 'Rate limit reached: requests per day (RPD): Limit 100. Please try again in 2h0m0s.' } });
          const q = JSON.parse(body), c = o => 'data: ' + JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: q.model, ...o }) + '\n\n';
          P.last = q; const words = P.words ? P.words(q) : /7 × 8/.test(body) ? ['5', '6'] : ['x² − 5x', ' + 6 = 0 → ', 'x = 2 or 3'];
          say(call, 'head', { status: 200, headers: { 'content-type': 'text/event-stream' } });
          const all = words.map(w => c({ choices: [{ index: 0, delta: { content: w }, finish_reason: null }] })).join('') + c({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }) + 'data: [DONE]\n\n';
          for (let i = 0; i < (m === 'hang' ? all.indexOf('\n\n') + 2 : all.length); i += 37) say(call, 'chunk', { text: all.slice(i, i + 37) });
          if (m !== 'hang') say(call, 'end');
        }, 20);
      },
    } } };
})();'''
