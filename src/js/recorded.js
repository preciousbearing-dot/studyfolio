/* The classes that were recorded for the topic packs (written and spoken by Amani, checked word by word with tools/voice/klass.py, given out with
   tools/classes.mjs into classes/ of the repository). They are downloaded, never put into the app: it only carries the list, classes/index.json, and looks
   for a newer one at most once an hour when a lesson is opened, and at once after an update of the app: what the update brought is added to the list kept before. A class is two files, <pack>/<part>.json (what is written and when) and .ogg (her voice); each is held
   against its sum in the list. Once here it is kept beside the classes made on the phone (made.js) and stands in the place of one.
     list: { 'indices/what': { t, secs, n: bytes of the .json, sha, on: bytes of the .ogg, osha, show: 1 when something moves on its boards } }
     DATA.classes['indices/what'] = { ..., by: 'amani', v: the sum of its .json }        DATA.wantcls = ['indices/what', ...]: asked for and not here yet */
import { faults, showsOf, sign } from '../engine/boards.js';
import { MADE } from './made.js';

const Net = nativePlugin('StudyFolioTopics'), KEY = /^[a-z][a-z-]{0,39}\/[a-z][a-z0-9]{0,19}$/, SUM = /^[0-9a-f]{64}$/, KEPT = 'recorded:list', HOUR = 36e5;
const R = { list: {}, of: '', now: '', share: 0, off: false, bad: '' }, tell = () => dispatchEvent(new Event('sf-recorded'));
const num = (v, most) => Number.isInteger(v) && v > 0 && v < most;
export const cleanList = raw => { const out = {}; const l = raw && raw.v === 1 && raw.classes && typeof raw.classes === 'object' ? raw.classes : {}; for (const [k, e] of Object.entries(l)) if (KEY.test(k) && e && typeof e.t === 'string' && e.t.length < 80 && num(e.secs, 1200) && num(e.n, 4e5) && num(e.on, 4e6) && SUM.test(e.sha) && SUM.test(e.osha)) out[k] = { t: e.t, secs: e.secs, n: e.n, sha: e.sha, on: e.on, osha: e.osha, ...(e.show ? { show: 1 } : {}) }; return out; };
const hex = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
const bytes = b64 => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
const err = m => new Error(m);

let started = null;
const start = () => (started ??= (async () => { 
  const k = await MADE.words(KEPT), own = await fetch('classes/index.json').then(r => (r.ok ? r.text() : '')).catch(() => ''); let app = null; try { app = JSON.parse(own); } catch (e) { /* the kept one then */ }
  R.of = own ? await hex(new TextEncoder().encode(own)) : k?.of || '';
  /* kept by another version of the app: the update's new classes are added, and the newest list is asked for at the next look. What he has stays his until that list says otherwise */
  R.tried = k && k.of === R.of ? k.tried || 0 : 0; R.list = k && k.of === R.of ? cleanList(k.raw) : { ...cleanList(app), ...cleanList(k?.raw) }; tell();
})());
const fresh = async () => { if (!Net?.recorded) return false; try { const raw = JSON.parse((await Net.recorded({ name: 'index.json' })).text); if (raw?.v !== 1) return false; R.list = cleanList(raw); R.tried = Date.now(); await MADE.keep('words', { id: KEPT, raw, tried: R.tried, of: R.of }).catch(() => {}); tell(); return true; } catch (e) { return false; } };
const here = key => { const c = DATA.classes?.[key], e = R.list[key]; return !!c && c.by === 'amani' && (!e || (c.v === e.sha && (!e.show || !!c.show))); };      /* an older app kept a class without what is shown in it */
const want = () => (Array.isArray(DATA.wantcls) ? DATA.wantcls : (DATA.wantcls = []));
if (Net) try { Promise.resolve(Net.addListener?.('topic', e => { if (R.now && e?.name === R.now + '.ogg') { R.share = Math.max(0, Math.min(1, +e.share || 0)); tell(); line(); } })).catch(() => {}); } catch (e) { /* the ring then only turns */ }

async function one(key) {
  const e = R.list[key]; if (!Net?.recorded) throw err('app');
  const text = (await Net.recorded({ name: key + '.json' })).text, raw = new TextEncoder().encode(text); if (raw.length !== e.n || await hex(raw) !== e.sha) throw err('damaged'); const c = JSON.parse(text);
  if (faults(c.boards).length || !c.take || c.take.sign !== sign(c.boards) || !Array.isArray(c.take.boards) || c.take.boards.length !== c.boards.length) throw err('newer');
  const b = bytes((await Net.recorded({ name: key + '.ogg' })).data); if (b.length !== e.on || await hex(b) !== e.osha) throw err('damaged');
  await MADE.keep('classes', { id: key, boards: c.boards, take: c.take, show: showsOf(c), sound: b.buffer, mime: 'audio/ogg' }); await MADE.drop('words', key);
  if (!DATA.classes || typeof DATA.classes !== 'object') DATA.classes = {}; DATA.classes[key] = { at: Date.now(), secs: e.secs, t: e.t, topic: typeof c.topic === 'string' ? c.topic.slice(0, 80) : '', by: 'amani', sure: 1, v: e.sha, ...(e.show ? { show: 1 } : {}) };
}
let all = 0, running = null, soon = 0;
const line = () => { const n = want().length; if (!running || !n) { window.WORK?.off('recorded'); return; } window.WORK?.on('recorded', { title: "Downloading Amani's classes", text: R.off ? 'Waiting for internet' : `${all - n} of ${all}`, share: all ? (all - n + R.share) / all : -1 }); };
const run = () => (running ??= (async () => {
  await null; await start(); let n = 0, asked = false; R.off = false; R.bad = ''; clearTimeout(soon);
  try {
    for (;;) {
      const key = want()[0]; if (!key) break; const done = () => { DATA.wantcls = want().filter(k => k !== key); save(); }; if (!R.list[key] || here(key)) { done(); continue; }
      R.now = key; R.share = 0; tell(); line();
      try { await one(key); n++; done(); }
      catch (e) {
        if (e.message === 'damaged' && !asked) { asked = true; if (await fresh()) continue; }   /* his list may be an old one */
        if (['damaged', 'newer', 'app'].includes(e.message)) { R.bad = e.message === 'newer' ? 'This class needs the newest StudyFolio. Update the app first.' : e.message === 'app' ? 'Classes are downloaded in the installed Android app.' : 'It did not come through whole. Try again.'; done(); continue; }
        R.off = true; break;
      } finally { R.now = ''; R.share = 0; tell(); }
    }
  } finally { running = null; line(); tell(); }
  if (R.off && navigator.onLine) soon = setTimeout(() => run(), 60000); if (!R.off) { if (n > 1) window.WORK?.tell({ id: 'recorded', title: `${n} classes are here`, text: 'They play without internet now.', go: 'classroom' }); all = 0; }
})());
export const REC = {
  start, on: f => { addEventListener('sf-recorded', f); return () => removeEventListener('sf-recorded', f); },
  has: key => Object.hasOwn(R.list, key), here,
  /* one class, or null when none was recorded: here, its length and weight, and how far it is */
  state(key) { const e = R.list[key]; return e ? { here: here(key), secs: e.secs, bytes: e.n + e.on, busy: want().includes(key), now: R.now === key, share: R.now === key ? R.share : 0, off: R.off, bad: R.bad } : null; },
  /* all of a topic's */
  pack(id) { const l = Object.keys(R.list).filter(k => k.startsWith(id + '/')), n = l.filter(k => !here(k)), w = n.filter(k => want().includes(k)); return { of: l.length, left: n.length, bytes: n.reduce((a, k) => a + R.list[k].n + R.list[k].on, 0), busy: w.length, share: l.length ? (l.length - n.length + (w.includes(R.now) ? R.share : 0)) / l.length : 0, off: R.off, bad: R.bad }; },
  /* → is it here now? the first asked for comes first */
  async get(keys, first = true) { await start(); const l = keys.filter(k => R.list[k] && !here(k)), rest = want().filter(k => !l.includes(k)); DATA.wantcls = first ? [...l, ...rest] : [...rest, ...l]; all = Math.max(all, 0) + l.length; save(); tell(); if (running) { while (running && l.some(k => want().includes(k))) await running; } else await run(); return keys.every(here); },
  all: id => REC.get(Object.keys(R.list).filter(k => k.startsWith(id + '/')), false),
  drop(id) { DATA.wantcls = want().filter(k => k !== id && !k.startsWith(id + '/')); save(); tell(); line(); },
  async remove(key) { await MADE.drop('classes', key); if (DATA.classes) delete DATA.classes[key]; save(); tell(); },
  /* once an hour: newer ones; a class he has that was recorded anew comes by itself */
  async look() { await start(); if (Date.now() - (R.tried || 0) < HOUR || !await fresh()) return; const old = Object.entries(DATA.classes || {}).filter(([k, c]) => c.by === 'amani' && R.list[k] && !here(k)).map(([k]) => k); if (old.length) REC.get(old, false); },
  go() { return want().length ? run() : Promise.resolve(); },
};
window.WORK?.online(() => { if (want().length) REC.go(); });
