/* The door to the AI services (window.AI). Conduit (conduit/, built into conduit/*.js) decides who answers; Android's side
   (StudyFolioAIPlugin.java) holds the keys and makes the calls. A key passes through here once, when it is typed, and is
   kept nowhere in the page. Loaded when first needed (Settings > AI, later Amani): the notebook never waits for it.
   What is stored here ('sf-ai' in localStorage) is counts and model names: no key, no question, no answer. */
import { createBrain, explain, SERVICES, SEARCH } from '../conduit/browser.js';

const STORE = 'sf-ai';
const native = typeof NativeAI === 'undefined' ? null : NativeAI;
const TITLES = { gemini: 'Google Gemini', groq: 'Groq', openrouter: 'OpenRouter', nvidia: 'NVIDIA', tavily: 'Tavily' };
const IDS = [...SERVICES.map(s => s.id), SEARCH.id];
const BASES = [...SERVICES, SEARCH].map(s => [s.baseUrl, s.id]);

let keys = [];          /* [{ id, end }]: which services have a key, and its last four characters */
let lost = false;       /* the phone could not open the stored keys */
let brain = null;
let n = 0;
const calls = new Map();   /* number of the call → what to do with each event */
const heard = new Set();   /* told when keys, counts or tests change */
const tests = {};          /* service → the last test, for this run of the app */
const busy = new Set();
const tell = () => heard.forEach(f => f());

/* What the page has instead of fetch: the same shape, but the request leaves from Android, which puts the key on. */
function phoneFetch(url, init = {}) {
  const at = BASES.find(([base]) => url.startsWith(base + '/'));
  if (!at || !native) return Promise.reject(new TypeError('Not a place this app may ask'));
  const call = `${Date.now().toString(36)}-${++n}`, signal = init.signal;
  return new Promise((yes, no) => {
    let out = null, over = false, headed = false;
    const enc = new TextEncoder();
    const done = () => { over = true; calls.delete(call); signal?.removeEventListener('abort', abort); };
    const fail = e => { if (over) return; done(); if (headed) { try { out.error(e); } catch { /* already closed */ } } else no(e); };
    const abort = () => { if (over) return; native.stop({ call }).catch(() => {}); fail(new DOMException('Stopped', 'AbortError')); };
    if (signal?.aborted) { no(new DOMException('Stopped', 'AbortError')); return; }
    signal?.addEventListener('abort', abort, { once: true });
    calls.set(call, e => {
      if (over) return;
      if (e.type === 'head') {
        headed = true;
        const body = new ReadableStream({ start(c) { out = c; }, cancel() { if (!over) { done(); native.stop({ call }).catch(() => {}); } } });
        const status = e.status >= 200 && e.status <= 599 ? e.status : 502;
        yes(new Response([204, 205, 304].includes(status) ? null : body, { status, headers: e.headers || {} }));
      } else if (e.type === 'chunk') out?.enqueue(enc.encode(e.text));
      else if (e.type === 'end') { done(); try { out?.close(); } catch { /* let go of already */ } }
      else fail(new TypeError(e.message || 'No connection'));
    });
    native.ask({ call, id: at[1], path: url.slice(at[0].length), ...(init.body == null ? {} : { body: String(init.body) }) }).catch(() => fail(new TypeError('Not sent')));
  });
}

function stored() { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } }
function store(state) { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* no room: it is only counts */ } tell(); }

function rebuild() { brain = createBrain({ keyed: keys.map(k => k.id), fetchImpl: phoneFetch, state: stored(), save: store }); }
function took(r) { keys = (r?.keys || []).filter(k => IDS.includes(k.id)); lost = !!r?.lost; rebuild(); tell(); }

const ready = (async () => {
  if (native) {
    try { await native.addListener('ai', e => calls.get(e.call)?.(e)); took(await native.keys()); return; } catch { /* as with no phone */ }
  }
  rebuild();
})();

/* Runs one of the brain's functions on the brain as it is now (keys may have changed since). */
const now = f => async (...a) => { await ready; try { return await brain[f](...a); } finally { later(); } };
/* Once a day, after an answer (never in its way): which models does each service offer now? */
const later = () => { brain.refresh().catch(() => {}); };

export const AI = {
  ready,
  /* Can keys be kept here at all? Not in a plain browser. */
  can: () => !!native,
  has: id => keys.some(k => k.id === id),
  lost: () => lost,
  /* his services that can read a picture */
  sees: () => SERVICES.filter(s => keys.some(k => k.id === s.id) && s.models.some(m => m.sees)).map(s => s.id),
  /* the models he can choose from: those of the services he has a key for */
  models: () => (brain && keys.length ? brain.models() : []),
  on: f => { heard.add(f); return () => heard.delete(f); },
  /* for the keys screen */
  list: () => {
    const used = brain ? brain.usage() : [];
    return IDS.map(id => ({ id, name: TITLES[id], end: keys.find(k => k.id === id)?.end, has: keys.some(k => k.id === id), testing: busy.has(id), test: tests[id], ...used.find(u => u.id === id) }));
  },
  async setKey(id, key) {
    await ready;
    took(await native.setKey({ id, key }));
    delete tests[id];
    brain.forget(id);          /* another key is another account: its counts start afresh */
    return AI.test(id);
  },
  async removeKey(id) { await ready; took(await native.removeKey({ id })); delete tests[id]; brain.forget(id); },
  async test(id) {
    await ready;
    if (busy.has(id)) return tests[id];
    busy.add(id); tell();
    try { tests[id] = await brain.test(id); } finally { busy.delete(id); tell(); }
    return tests[id];
  },
  chat: now('chat'), json: now('json'), search: now('search'),
  async *stream(input) { await ready; try { yield* brain.stream(input); } finally { later(); } },
  explain,
};
window.AI = AI;
