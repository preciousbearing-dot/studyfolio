/* Topics that come as packs (engine/pack.js has the rules): what is on this phone, what can be had, and putting a newer one in place of an older.
   A pack is downloaded (the app carries only the list, known.json; one could also come with it, in topics/ of www); both go the same way: checked, then kept whole, as it came, in a database of their own
   ("studyfolio-topics"), so that they are never part of his notebooks, his daily copies or a saved copy, and can always be had again.
     packs[id] = { id, topic, version, raw, bytes, at, kept: [old questions he still has in a notebook] }      meta: index (what can be had), tried (when), of (the sum of known.json in the app that looked)
   A topic that is here opens without internet. Newer printings of topics he has are fetched by themselves, at most once a day and at once after an update of the app, when School is opened;
   a topic he does not have is fetched when he asks. The one he has is only replaced once the new one is whole, checked and read.
   Nothing changes while a notebook is open: what came then waits until he is out of it.
   DATA.packs[id] = { v: the printing his notebooks were last looked over for, up: [parts changed since then that he has not read again] } */
import * as P from '../engine/pack.js';

const Net = nativePlugin('StudyFolioTopics'), DAY = 864e5, MAX = 4e6;
const T = { list: null, index: [], shipped: [], packs: new Map(), busy: new Set(), share: new Map(), msg: '', of: '', upd: false, on: null, off: false, all: 0, bad: '' };
const tell = () => window.dispatchEvent(new Event('sf-topics'));
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let dbp = null;
const db = () => (dbp ??= new Promise((ok, no) => { const r = indexedDB.open('studyfolio-topics', 1); r.onupgradeneeded = () => { r.result.createObjectStore('packs', { keyPath: 'id' }); r.result.createObjectStore('meta'); }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); }; r.onerror = () => no(r.error); }).catch(e => { dbp = null; throw e; }));
const at = async (s, mode = 'readonly') => (await db()).transaction(s, mode).objectStore(s);
const get = async (s, k) => { try { return await req((await at(s)).get(k)); } catch (e) { return undefined; } };
async function put(s, v, k) { const o = await at(s, 'readwrite'), t = o.transaction; k === undefined ? o.put(v) : o.put(v, k); return new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error || new Error('not kept')); }); }

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
/* a file as it was made, or an error: every byte is held against the list's own sum */
async function whole(text, e) { const b = new TextEncoder().encode(text); if (b.length > MAX) throw new Error('too long'); if (hex(await crypto.subtle.digest('SHA-256', b)) !== e.sha) throw new Error('damaged'); return { raw: JSON.parse(text), bytes: b.length }; }
const local = async f => { const r = await fetch('topics/' + f); if (!r.ok) throw new Error('not here'); return r.text(); };
const far = async f => { if (!Net) throw new Error('no app'); const r = await Net.get({ name: f }); if (!r || typeof r.text !== 'string') throw new Error('nothing came'); return r.text; };
const best = id => { const a = P.offer(T.shipped, id).e, b = P.offer(T.index, id).e; return !a ? b && { ...b, far: true } : !b || b.version <= a.version ? a : { ...b, far: true }; };

/* everything that is here, read once */
let started = null;
const start = () => (started ??= (async () => {
  T.shipped = P.cleanIndex(JSON.parse(await local('index.json').catch(() => '{}'))); T.index = P.cleanIndex(await get('meta', 'index'));
  /* the list this app was built with counts until this version of the app has looked for itself: what an update brought is there at once */
  const known = await local('known.json').catch(() => ''); T.of = known && hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(known))); T.upd = !!known && await get('meta', 'of') !== T.of;
  if (T.upd || !T.index.length) T.index = [...T.index, ...P.cleanIndex(JSON.parse(known || '{}')).filter(e => !T.index.some(x => x.id === e.id && x.version === e.version))];
  T.list = new Map(); try { for (const r of await req((await at('packs')).getAll())) T.list.set(r.id, { id: r.id, topic: r.topic, version: r.version, bytes: r.bytes, at: r.at }); } catch (e) { /* the database will not open: what comes with the app still does */ }
  /* what came with this version of the app, and is newer than what is here */
  for (const id of new Set(T.shipped.map(e => e.id))) { const e = P.offer(T.shipped, id).e, h = T.list.get(id); if (e && (!h || h.version < e.version)) await fetchOne(e, local).catch(() => {}); }
})());

/* ---------- putting one in place ---------- */
const DATAP = id => (DATA.packs[id] && typeof DATA.packs[id] === 'object' ? DATA.packs[id] : null), inBook = () => S.screen !== 'home', books = () => [...DATA.books, ...DATA.trash.map(t => t.book).filter(Boolean)];
const waiting = new Map();
/* how much of a file has come (the phone says it) */
let drawn = 0; const came = (id, n) => { T.share.set(id, n); if (n >= 1 || Date.now() - drawn > 120) { drawn = Date.now(); tell(); line(); } };
if (Net) try { Promise.resolve(Net.addListener?.('topic', e => { const id = String(e?.name || '').split('.')[0]; if (T.busy.has(id)) came(id, Math.max(0, Math.min(1, +e.share || 0))); })).catch(() => {}); } catch (e) { /* the ring then only turns */ }
async function fetchOne(e, from) { const { raw, bytes } = await whole(await from(e.file), e), r = P.ready(raw); if (r.no || r.pack.id !== e.id) throw new Error(r.no || 'another'); r.pack.version = e.version; raw.plan.version = e.version; const got = { raw, bytes, pack: r.pack }; if (inBook()) { waiting.set(e.id, got); return false; } await place(got); return true; }
async function place({ raw, bytes, pack }) {
  const id = pack.id, had = await get('packs', id), old = had && P.ready(had.raw).pack; if (had && had.version >= pack.version && old) return;
  const kept = old ? P.keepOld(books(), old, pack, had.kept || []) : [];
  try { await put('packs', { id, topic: pack.topic, version: pack.version, raw, bytes, at: Date.now(), kept }); } catch (e) { if (T.list.get(id)) throw e; /* no room on the phone: it is used from memory until the app closes */ }
  T.list.set(id, { id, topic: pack.topic, version: pack.version, bytes, at: Date.now() }); T.packs.set(id, { pack, kept });
  const seen = DATAP(id), read = DATA.les[id] || {}, was = p => [p.id, ...(p.was || [])].some(k => read[k]);
  const up = old ? P.changedParts(old, pack).filter(k => was(pack.parts.find(p => p.id === k))) : [], keep = (seen && Array.isArray(seen.up) ? seen.up : []).filter(k => pack.parts.some(p => p.id === k));
  if (!RO) { const n = P.mend(books(), pack); DATA.packs[id] = { v: pack.version, up: [...new Set([...keep, ...up])], ...(old && (n || Object.keys(read).length) ? { from: (seen && seen.from) || had.version } : {}), ...(n || seen && seen.put ? { put: n + ((seen && seen.put) || 0) } : {}) }; save(); }
  tell();
}
async function settle() { if (inBook()) return; for (const [id, g] of waiting) { waiting.delete(id); await place(g).catch(() => {}); } }

/* a pack, read and cleaned; null when it is not here */
async function pack(id) { await start(); await settle(); const m = T.packs.get(id); if (m) return m; const r = await get('packs', id), c = r && P.ready(r.raw); if (!c || c.no) return null; c.pack.version = r.version; const o = { pack: c.pack, kept: Array.isArray(r.kept) ? r.kept : [] }; T.packs.set(id, o);
  /* a notebook that came back from a saved copy may still hold an answer that was put right since */
  if (!RO && !inBook() && P.mend(books(), o.pack)) save(); return o; }

/* ---------- asking for newer ones ---------- */
/* byHand: he asked, so he is told how it went. Without internet nothing happens, and nothing is lost */
let looking = null;
const look = byHand => (looking ??= (async () => {
  try {
    await start(); await settle(); if (!Net) { T.msg = byHand ? 'Topics are looked for in the installed Android app.' : ''; return; } if (!byHand && !T.upd && Date.now() - (+(await get('meta', 'tried')) || 0) < DAY) return;
    if (byHand) { T.msg = 'Looking…'; tell(); } const raw = JSON.parse(await far('index.json')), l = P.cleanIndex(raw); if (!Array.isArray(raw.topics)) throw new Error('no list');
    T.index = l; T.upd = false; await put('meta', raw, 'index').catch(() => {}); await put('meta', T.of, 'of').catch(() => {}); await put('meta', Date.now(), 'tried').catch(() => {}); let n = 0, bad = 0;
    for (const h of [...T.list.values()]) { const e = P.offer(l, h.id).e; if (e && e.version > h.version) try { await fetchOne(e, far); n++; } catch (x) { bad++; } }
    T.msg = !byHand ? '' : bad ? 'A newer topic did not come through whole. What you have still works. Try again later.' : n ? `${n === 1 ? 'One topic is' : n + ' topics are'} newer now.` : [...T.list.keys()].some(i => P.offer(l, i).newer) ? 'A newer lesson is there, but it needs the newest StudyFolio. Update the app first.' : 'You have the newest of every topic.';
  } catch (e) { if (byHand) T.msg = 'Could not look. Is your internet on?'; } finally { looking = null; tell(); }
})());

/* ---------- what he asked for and is not here yet: kept, so that it goes on after a break of the internet or when the app is opened again ---------- */
const OFF = 'No internet just now. It goes on by itself when you are online again.';
const want = () => (Array.isArray(DATA.want) ? DATA.want : (DATA.want = [])), ask = () => window.WORK?.ask();
function add(ids) { const w = want(), n = ids.filter(id => !w.includes(id)); if (!n.length) return; if (!w.length) T.all = 0; DATA.want = [...w, ...n]; T.all += n.length; save(); tell(); }
function line() { const s = TOPICS.state(); if (!s || !running) { window.WORK?.off('topics'); return; } const done = s.all - s.left + [...T.busy].reduce((n, id) => n + (T.share.get(id) || 0), 0); window.WORK?.on('topics', { title: 'Downloading lessons', text: s.off ? 'Waiting for internet' : `${s.all - s.left} of ${s.all}`, share: s.all ? done / s.all : -1 }); }
const fresh = async () => { try { const raw = JSON.parse(await far('index.json')); if (!Array.isArray(raw.topics)) return false; T.index = P.cleanIndex(raw); await put('meta', raw, 'index').catch(() => {}); return true; } catch (e) { return false; } };
let running = null, soon = 0; const tries = new Map();
const run = () => (running ??= (async () => {
  await null;   /* so that `running` is set before it is cleared again */
  let n = 0, last = '', asked = false; T.bad = ''; T.off = false; clearTimeout(soon);
  try {
    for (;;) {
      const id = want().find(x => !T.list.has(x) && !waiting.has(x)), done = () => { DATA.want = want().filter(x => x !== id); save(); };
      if (!id) { if (want().length) { DATA.want = []; save(); } break; }
      const e = best(id);
      /* the list of topics he has does not know it: a newer list is asked for once */
      if (!e) { if (asked) { done(); continue; } asked = true; if (await fresh()) continue; T.off = true; break; }
      T.busy.add(id); T.share.set(id, 0); tell(); line();
      try { await fetchOne(e, e.far ? far : local); n++; last = e.topic; done(); }
      catch (x) {
        /* no internet: it stays wanted. Anything else is said, and the next one has its turn */
        if (x.message === 'damaged' && !asked) { asked = true; if (await fresh()) continue; }   /* or his list is an old one */
        const t = tries.get(id) || 0; tries.set(id, t + 1);
        if (!['newer', 'damaged', 'bad', 'another', 'too long'].includes(x.message) && (t < 4 || !navigator.onLine)) { T.off = true; break; }
        T.bad = x.message === 'newer' ? 'This lesson needs the newest StudyFolio. Update the app first.' : 'It did not come through whole. Try again.'; done();
      } finally { T.busy.delete(id); T.share.delete(id); tell(); }
    }
  } finally { running = null; line(); tell(); }
  if (!T.off) T.all = 0; else if (navigator.onLine) soon = setTimeout(() => run(), 60000);   /* online, but it does not get through: again in a while */
  if (n && !T.off && (n > 1 || document.hidden)) window.WORK?.tell({ id: 'topics', title: n === 1 ? 'Your lesson is here' : `${n} lessons are here`, text: n === 1 ? `${last} now opens without internet.` : 'They open without internet now.', go: 'school' });
})());
window.WORK?.online(() => { if (want().length || window.WORK.auto().topics) TOPICS.go().catch(() => {}); });

export const TOPICS = {
  start, look, pack,
  /* School's topic → the packs that teach it: here, or to be had */
  async forTopic(topic) { await start(); await settle(); const ids = new Set([...T.list.values(), ...T.shipped, ...T.index].filter(p => P.teaches(p, topic)).map(p => p.id)); return [...ids].filter(id => T.list.has(id)); },
  /* a lesson of this topic that is not here: { id, topic, bytes, parts, busy, more: the topic has several }, { newer: true } when only a newer app can read it, or null */
  async offer(topic) { await start(); const all = new Set([...T.shipped, ...T.index].filter(p => P.teaches(p, topic)).map(p => p.id)), l = [...all].filter(id => !T.list.has(id)); if (!l.length) return null; const e = l.map(best).find(Boolean); return e ? { id: e.id, topic: e.topic, bytes: e.bytes, parts: e.parts, busy: want().includes(e.id), share: T.share.get(e.id) || 0, off: T.off, more: all.size > 1 } : { newer: true }; },
  /* the topics of School's list, each with what is here, what can be had, and the exams that ask for it: { [topic]: { here, get: [id], bytes, busy, exams } } */
  async states(topics) {
    await start(); const out = {};
    for (const t of topics) { const l = [...T.shipped, ...T.index].filter(p => P.teaches(p, t)), ids = [...new Set(l.map(p => p.id))], miss = ids.filter(id => !T.list.has(id)).map(best).filter(Boolean); out[t] = { here: [...T.list.values()].some(p => P.teaches(p, t)), get: miss.map(e => e.id), bytes: miss.reduce((n, e) => n + e.bytes, 0), busy: miss.some(e => want().includes(e.id)), share: miss.length ? miss.reduce((n, e) => n + (T.share.get(e.id) || 0), 0) / miss.length : 0, off: T.off, exams: ['WAEC', 'NECO', 'JAMB'].filter(x => l.some(e => (e.exams || []).includes(x))) }; }
    return out;
  },
  /* several, one after another; what came through stays when a later one fails, and what did not come goes on by itself → '' or what stands in the way */
  async getAll(ids) { await start(); const l = ids.filter(id => !T.list.has(id) && best(id)); add(l); if (l.length) ask(); await run(); return l.some(id => want().includes(id)) ? OFF : T.bad; },
  /* he asks for one → '' or what went wrong */
  async get(id) { return TOPICS.getAll([id]); },
  /* every topic there is: in Settings, "Download every topic by itself" */
  async missing() { await start(); return [...new Set([...T.index, ...T.shipped].map(e => e.id))].filter(id => !T.list.has(id) && best(id)); },
  /* goes on with what was asked for: after the app was opened again, or when the phone is online again */
  async go() { await start(); if (window.WORK?.auto().topics) { await look(); add(await TOPICS.missing()); } await run(); },
  /* { left, all, off: it waits for the internet } while something is wanted, or null */
  state: () => (want().length ? { left: want().length, all: Math.max(T.all, want().length), off: T.off } : null),
  stopAll() { DATA.want = want().filter(id => T.busy.has(id)); T.all = 0; save(); tell(); line(); },
  /* packs that no topic in School's list asks for: they are listed by themselves */
  async others() { await start(); const l = new Map(); for (const e of [...T.index, ...T.shipped, ...T.list.values()]) if (!P.inSchool(e)) l.set(e.id, e.topic); return [...l.values()]; },
  /* the lessons that are here, with their classes and the exams that ask for them */
  async heads() { await start(); return [...T.list.values()].map(h => { const e = [...T.index, ...T.shipped].find(x => x.id === h.id) || {}; return { id: h.id, topic: h.topic, classes: e.classes || [], exams: e.exams || [] }; }); },
  /* Settings: all that is here */
  async all() { await start(); return [...T.list.values()].map(h => { const o = P.offer(T.index, h.id); return { ...h, newer: o.newer }; }).sort((a, b) => a.topic.localeCompare(b.topic)); }, msg: () => T.msg, clear() { T.msg = ''; },
  changed: id => (DATAP(id) && Array.isArray(DATAP(id).up) ? DATAP(id).up : []),
  /* what was put right since the printing before, for the lesson's own page, until he has seen it */
  news(p) { const d = DATAP(p.id); return d && d.from ? { list: P.news(p, d.from), put: d.put || 0 } : null; }, seen(id) { const d = DATAP(id); if (!d || !d.from || RO) return; delete d.from; delete d.put; save(); },
  again(id, part) { const d = DATAP(id); if (!d || RO || !Array.isArray(d.up) || !d.up.includes(part)) return; d.up = d.up.filter(x => x !== part); save(); tell(); },
  async practice(id, part) { const o = await pack(id); return o ? P.practice(o.pack, part, DATA.books) : []; },
  async solution(src, t) { const o = await pack(String(src).split('/')[0]); return o ? P.solution(o.pack, o.kept, src, t) : null; },
};
window.TOPICS = TOPICS;
