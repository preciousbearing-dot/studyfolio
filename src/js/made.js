/* The classes that were made on this phone (maker.js), as the Classroom plays them. A small door of its own, so that watching one does not load the maker. */
import { faults, showsOf, sign } from '../engine/boards.js';
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let dbp = null, url = '', films = [];
const film = b64 => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); const u = URL.createObjectURL(new Blob([a], { type: 'video/webm' })); films.push(u); return u; };
const db = () => (dbp ??= new Promise((ok, no) => { const r = indexedDB.open('studyfolio-classes', 1); r.onupgradeneeded = () => { r.result.createObjectStore('classes', { keyPath: 'id' }); r.result.createObjectStore('words', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; }));
const write = async (s, f) => { const t = (await db()).transaction(s, 'readwrite'); f(t.objectStore(s)); return new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error || new Error('not kept')); }); };
const get = async (s, k) => { try { return await req((await db()).transaction(s).objectStore(s).get(k)); } catch (e) { return undefined; } };
export const MADE = {
  has: key => !!DATA.classes && Object.hasOwn(DATA.classes, key),
  keep: (s, v) => write(s, o => o.put(v)), drop: (s, k) => write(s, o => o.delete(k)).catch(() => {}), words: k => get('words', k), row: k => get('classes', k),
  /* the kept recordings whose name begins so (voices.js): [[name, what it adds up to]] , without reading the sound of one that is not asked for */
  rows: async p => { const o = (await db()).transaction('classes').objectStore('classes'), l = await req(o.getAllKeys(IDBKeyRange.bound(p, p + '\uffff'))), out = []; for (const k of l) { const r = await get('classes', k); if (r) out.push([k.slice(p.length), r.sha]); } return out; },
  /* → { boards, take, src, shows }; a class whose sound is gone is forgotten, so that it can be made again */
  async open(key) {
    const c = await get('classes', key); if (!c || faults(c.boards).length || c.take?.sign !== sign(c.boards)) { if (MADE.has(key)) { delete DATA.classes[key]; save(); } return null; }
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([c.sound], { type: c.mime })); films.forEach(u => URL.revokeObjectURL(u)); films = []; return { boards: c.boards, take: c.take, src: url, shows: showsOf(c).map(({ film: f, ...s }) => (f ? { ...s, src: film(f) } : s)) };
  },
};
