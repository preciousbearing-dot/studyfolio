/* The door to the AI services (window.AI). Conduit (conduit/, built into conduit/*.js) decides who answers; Android's side
   (StudyFolioAIPlugin.java) holds the keys and makes the calls. A key passes through here once, when it is typed, and is
   kept nowhere in the page. Loaded when first needed (Settings > AI, later Amani): the notebook never waits for it.
   What is stored here ('sf-ai' in localStorage) is counts and model names: no key, no question, no answer. */
import { createBrain, explain, SERVICES, SEARCH } from '../conduit/browser.js';

const STORE = 'sf-ai';
const native = typeof NativeAI === 'undefined' ? null : NativeAI;
const TITLES = { gemini: 'Google Gemini', groq: 'Groq', openrouter: 'OpenRouter', nvidia: 'NVIDIA', cohere: 'Cohere', zai: 'Z.ai', tavily: 'Tavily' };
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
  return at ? send(at[1], url.slice(at[0].length), init) : Promise.reject(new TypeError('Not a place this app may ask'));
}
function send(id, path, init = {}) {
  if (!native) return Promise.reject(new TypeError('Not a place this app may ask'));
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
    native.ask({ call, id, path, ...(init.body == null ? {} : { body: String(init.body) }), ...(init.sound ? { sound: init.sound, mime: init.mime, fields: init.fields } : {}) }).catch(() => fail(new TypeError('Not sent')));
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

/* Amani's voice (src/js/maker.js): not a question to a model, so Conduit has no part in it. An error carries `code` as explain() has them. */
const trouble = (code, say) => Object.assign(new Error(say), { code, say });
async function refused(r) {
  let m = ''; try { const j = await r.json(), e = Array.isArray(j) ? j[0] : j; m = String(e?.error?.message || ''); } catch { /* no words came with it */ }
  if (r.status === 429) return /per day|daily|PerDay/i.test(m) ? trouble('used_up', 'Her free recordings for today are used up. They come back tomorrow.') : trouble('busy', 'Her voice is busy just now. Try again in a minute or two.');
  if (r.status === 401 || /API key/i.test(m)) return trouble('key_refused', 'Your Google key was refused. Look at it again in AI keys.');
  if (r.status >= 500) return trouble('busy', 'Google\'s voice service is not answering just now. Try again in a little while.');
  return Object.assign(trouble('failed', 'Her voice could not be made.'), { status: r.status, voice: r.status === 403 || r.status === 404 || /voice/i.test(m) });
}
const door = async (...a) => { await ready; try { return await send(...a); } catch (e) { if (e.name === 'AbortError') throw trouble('stopped', 'Stopped.'); throw trouble('offline', 'There is no internet right now. Turn on data or Wi-Fi and try again.'); } };
const bytes = t => { const s = atob(t), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; };

export const AI = {
  ready,
  /* says a request of engine/classplan.js (speech) → { sound: 16-bit samples, 24 000 a second }; heard(seconds) as it comes */
  async speak(ask, { signal, heard = () => {} } = {}) {
    const r = await door('voice', '/interactions', { body: JSON.stringify(ask), signal }); if (!r.ok) throw await refused(r);
    const out = []; let n = 0, rest = '', done = false; const read = r.body.getReader(), dec = new TextDecoder();
    try {
      for (;;) {
        const { value, done: end } = await read.read(); if (value) rest += dec.decode(value, { stream: true }); const l = rest.split('\n'); rest = l.pop();
        for (const x of l) { if (!x.startsWith('data: {')) continue; let d; try { d = JSON.parse(x.slice(6)); } catch { continue; } if (d.delta?.data) { const b = bytes(d.delta.data); out.push(b); n += b.length; heard(n / 48000); } else if (d.interaction?.status === 'completed') done = true; else if (d.error) throw trouble('failed', 'Her voice broke off. Try again.'); }
        if (end) break;
      }
    } catch (e) { if (e.code) throw e; if (e.name === 'AbortError') throw trouble('stopped', 'Stopped.'); throw trouble('broken_off', 'The internet broke off while she was speaking. Try again.'); }
    if (!n || !done) throw trouble('broken_off', 'Her voice broke off before the end. Try again.');
    const sound = new Uint8Array(n); let at = 0; for (const b of out) { sound.set(b, at); at += b.length; } return { sound };
  },
  /* a voice made from a description, kept in his own project with Google → its id */
  async voice({ model, design }) {
    const r = await door('voice', '/voices', { body: JSON.stringify({ store: true, voice: { model, type: 'prompted', display_name: 'Amani', gender: 'female', language_code: 'en-NG', prompted: { input: design } } }) }); if (!r.ok) throw await refused(r);
    const id = (await r.json()).id; if (typeof id !== 'string' || !/^voice_\w{4,60}$/.test(id)) throw trouble('failed', 'Her voice could not be made.'); return id;
  },
  /* the words of a recording and when each is said → [[start, end, word]]; only Groq gives them */
  async hear(sound, mime, { prompt = '', signal } = {}) {
    const r = await door('groq', '/audio/transcriptions', { sound, mime, signal, fields: { model: 'whisper-large-v3', response_format: 'verbose_json', 'timestamp_granularities[]': 'word', language: 'en', temperature: '0', prompt } }); if (!r.ok) throw await refused(r);
    const w = (await r.json()).words; return Array.isArray(w) ? w.filter(x => typeof x?.start === 'number' && typeof x.end === 'number').map(x => [x.start, x.end, String(x.word ?? '')]) : [];
  },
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
