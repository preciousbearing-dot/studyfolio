'use strict';
/* Keeping the notebooks safe. The screens for all of this are drawn by the new shell (shell/src/Settings.tsx);
   this file does the work, and calls refresh() so the screens show the result (SAFE.msg).
   - Save a copy: one file with one notebook or all of them. On Android it opens the system's own save screen, where the
     person picks Google Drive, Downloads or a memory card, and the app writes the file itself (so it knows it worked).
     Send a copy hands the same file to the share sheet (WhatsApp, Gmail...). In a plain browser both download.
   - Open a saved copy: the notebooks in the file come back as NEW notebooks. Nothing on the phone is ever overwritten.
     Copies made before 0.7.0 are turned into new-engine notebooks on the way in (js/nb2.js fromOld).
   - Daily copies: the first time the app saves on a new day, a full copy of the library is kept on the phone.
     The newest 7 days are kept. Any notebook in them can be brought back (again as a new notebook).
   - Recently deleted: a deleted notebook waits 30 days before it is really gone, and can be brought back.
   - Old notebooks: the notebooks of the app before 0.7.0, offered for 30 days (store.js), to save or bring over.
   Anything read from a file is checked and cleaned first, so a damaged or hostile file cannot break the app. */

const SAFE = { msg: '', day: null, backups: null, busy: false, old: null };
const SAFE_FORMAT = 'studyfolio-library';
const SAFE_KEEP_DAYS = 7, SAFE_TRASH_DAYS = 30, SAFE_REMIND_DAYS = 7, DAY_MS = 86400000;
const FilesPlugin = nativePlugin('Filesystem'), SharePlugin = nativePlugin('Share'), SaveAsPlugin = nativePlugin('StudyFolioFiles');

const pad2 = n => String(n).padStart(2, '0');
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const niceDate = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const pageHasWriting = p => Array.isArray(p) ? p.length > 0 : !!(p && Array.isArray(p.order) && p.order.length);
const hasWriting = books => books.some(b => Array.isArray(b.pages) && b.pages.some(pageHasWriting));
/* tells the screens to draw again (the new shell listens) */
const refresh = () => { if (window.SHELL) SHELL.refresh(); };

/* ---------- checking and cleaning notebooks read from a file or a daily copy ---------- */

/* LaTeX commands that could open links or add markup are never accepted from a file */
const UNSAFE_TEX = /\\(href|url|includegraphics|html\w*|class|cssId|style|data)\b/i;
const SHAPES = { frac: 2, sqrt: 1, nroot: 2, sup: 1, sub: 1, paren: 1, abs: 1, vec: 1, bar: 1, col: 2, mat: 4, int: 2, sum: 2, lim: 1 };
const str = (v, max = 200) => typeof v === 'string' ? v.slice(0, max) : '';
const num = (v, lo, hi, d) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d;
/* covers before 0.7.0 were numbers: Forest, Slate, Burgundy, Brass, Exercise book, Signature */
const OLD_COVERS = ['forest', 'midnight', 'oxblood', 'cocoa', 'exercise', 'forest'];

function cleanAtom(a, depth) {
  if (!a || typeof a !== 'object' || depth > 40) return null;
  if (a.s !== undefined) {
    const n = SHAPES[a.s];
    if (!n || !Array.isArray(a.r)) return null;
    return { s: a.s, r: Array.from({ length: n }, (_, i) => cleanRow(a.r[i], depth + 1)) };
  }
  if (typeof a.l === 'string') {
    if (!a.l || a.l.length > 200 || UNSAFE_TEX.test(a.l)) return null;
    return a.t === undefined ? { l: a.l } : { l: a.l, t: str(a.t, 8) };
  }
  if (typeof a.t === 'string' && a.t.length) return { l: null, t: a.t.slice(0, 8) };
  return null;
}
function cleanRow(row, depth = 0) {
  return Array.isArray(row) ? row.map(a => cleanAtom(a, depth)).filter(Boolean) : [];
}
/* a note of the app before 0.7.0 */
function cleanBlock(b) {
  if (!b || typeof b !== 'object') return null;
  const out = { x: num(b.x, 0, 356, 44), y: num(b.y, 0, H - 32, TOP), root: cleanRow(b.root) };
  if (typeof b.latex === 'string') { if (UNSAFE_TEX.test(b.latex)) return null; out.latex = b.latex.slice(0, 5000); }
  if (b.m) out.m = true;
  /* box, underline, highlight and the four ink colours of the old app: only these exact names come through */
  const cls = typeof b.cls === 'string' ? b.cls.split(/\s+/).filter(c => ['boxed', 'und', 'hl'].includes(c)) : [];
  if (cls.length) out.cls = cls.join(' ');
  if (['#1f2b57', '#1d1d1d', '#a8262c', '#17663f'].includes(b.ink)) out.ink = b.ink;
  return out;
}
const cleanCover = c => COVER_IDS.includes(c) ? c : Number.isInteger(c) && OLD_COVERS[c] ? OLD_COVERS[c] : 'forest';
/* a clean copy with a fresh id, or null if it is not a notebook. Every page comes out as an engine document. */
/* an engine page from a file: every LaTeX piece that could reach outside (links, pictures, HTML) is taken out */
function texSafe(x, depth = 0) {
  if (depth > 60 || x === null || typeof x !== 'object') return x;
  if (Array.isArray(x)) return x.filter(n => !(n && n.type === 'tex' && (typeof n.v !== 'string' || UNSAFE_TEX.test(n.v)))).map(n => texSafe(n, depth + 1));
  const o = {};
  for (const k of Object.keys(x)) if (k !== '__proto__') o[k] = texSafe(x[k], depth + 1);
  return o;
}
function cleanBook(b) {
  if (!b || typeof b !== 'object' || !Array.isArray(b.pages)) return null;
  if (!window.NB2) return null;                              /* the engine has not loaded: refuse rather than guess */
  const eng = b.engine === 2;
  const pages = b.pages.slice(0, 2000).map(p => eng ? NB2.cleanDoc(texSafe(p)).doc : NB2.fromOld(Array.isArray(p) ? p.map(cleanBlock).filter(Boolean) : []));
  if (!pages.length) pages.push(emptyDoc());
  const meta = b.meta && typeof b.meta === 'object' ? b.meta : {};
  const dates = pages.map((_, i) => str(Array.isArray(b.dates) ? b.dates[i] : '', 20) || today());
  /* each page's own paper and title (0.9.1): in the file by the page's id; here the pages get fresh ids by place */
  const from = pidsOk(b.pids) ? b.pids : pages.map((_, i) => String(i)), had = eng ? cleanLooks(b.looks, from) : {}, looks = {};
  pages.forEach((_, i) => { if (had[from[i]]) looks[String(i)] = had[from[i]]; });
  /* each page's rough sheets (0.9.5), under the fresh page ids too */
  const hadS = eng ? cleanSheets(b.sheets, from, s => NB2.cleanDoc(texSafe(s.page)).doc) : {}, sheets = {};
  pages.forEach((_, i) => { const l = hadS[from[i]]; if (l) sheets[String(i)] = l.map(({ sid, paper, page }) => ({ sid, paper, page })); });
  const sets = eng && window.EXER ? EXER.clean(texSafe(b.sets)) : {};   /* the questions, their state and marks (0.21.0) */
  const now = Date.now();
  return {
    id: DATA.uid++, title: str(b.title, 80) || 'Notebook', cover: cleanCover(b.cover),
    paper: PAPERS.includes(b.paper) ? b.paper : 'ruled', leaves: num(b.leaves, 1, 500, 40) | 0,
    meta: { who: str(meta.who, 80), sub: str(meta.sub, 80), cls: str(meta.cls, 80), date: str(meta.date, 20) || today() },
    pages, dates, last: num(b.last, 0, pages.length - 1, 0) | 0, engine: 2, made: num(b.made, 0, now, now), used: num(b.used, 0, now, 0),
    ...(b.rough === true ? { rough: true } : {}), ...(Object.keys(looks).length ? { looks } : {}), ...(Object.keys(sheets).length ? { sheets } : {}), ...(Object.keys(sets).length ? { sets } : {}),
    ...(b.geo === 2 ? { geo: 2 } : {}),   /* already on the 600-wide page (nb2.js widen): never moved twice */
  };
}

/* ---------- save a copy (export) ---------- */

function libraryFile(books) {
  return JSON.stringify({ format: SAFE_FORMAT, version: 1, app: typeof APP_VERSION === 'string' ? APP_VERSION : '', exportedAt: new Date().toISOString(), books });
}
function fileName(label) {
  const clean = String(label).replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'notebooks';
  return `StudyFolio-${clean}-${dayKey()}.json`;
}
/* how: 'save' (system save screen, the app writes the file) or 'send' (share sheet) */
async function exportBooks(books, label, how = 'save') {
  if (SAFE.busy) return;
  SAFE.busy = true; SAFE.msg = 'Preparing the file…'; refresh();
  const text = libraryFile(books), name = fileName(label);
  let where = name;
  try {
    if (how === 'save' && SaveAsPlugin) {
      const r = await SaveAsPlugin.saveAs({ name, text });
      if (!r || !r.saved) throw new Error('Save canceled');
      where = r.name || name;
      SAFE.msg = `Saved: ${where}. It is a real file now, so it stays safe even if this phone is lost (when you saved it to Google Drive).`;
    } else if (FilesPlugin && SharePlugin) {
      const w = await FilesPlugin.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
      /* no title: some apps (Google Drive) use it as the file name and drop the .json ending */
      await SharePlugin.share({ dialogTitle: 'Send a copy of your notebooks', files: [w.uri] });
      SAFE.msg = `Sent: ${name}. Check that it arrived (in Drive, open My Drive; in WhatsApp, the chat).`;
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      SAFE.msg = `Copy made: ${name}. Keep it somewhere safe, such as Google Drive or a chat with yourself.`;
    }
    DATA.lastExport = Date.now();
  } catch (e) {
    const m = String(e && e.message);
    SAFE.msg = /cancel/i.test(m) ? 'No copy was saved (you closed the screen).' : 'The copy could not be made. Try again, or try Send a copy.';
  }
  SAFE.busy = false; refresh(); save();
}

/* ---------- open a saved copy (import) ---------- */

/* returns { added: [books], skipped } or { error } */
function importText(text) {
  let o;
  try { o = JSON.parse(text); } catch (e) { return { error: 'This file is not a StudyFolio copy.' }; }
  if (!o || o.format !== SAFE_FORMAT || !Array.isArray(o.books)) return { error: 'This file is not a StudyFolio copy.' };
  if (!(o.version <= 1)) return { error: 'This copy was made by a newer StudyFolio. Update the app first.' };
  const added = []; let skipped = 0;
  for (const b of o.books) { const n = cleanBook(b); if (n) added.push(n); else skipped++; }
  DATA.books.unshift(...added);
  return { added, skipped };
}
function pickImport() {
  const input = document.createElement('input');
  input.type = 'file'; input.style.display = 'none';
  input.onchange = async () => {
    const f = input.files && input.files[0]; input.remove(); if (!f) return;
    if (f.size > 50 * 1048576) { SAFE.msg = 'That file is too large to be a StudyFolio copy.'; return refresh(); }
    const r = importText(await f.text());
    SAFE.msg = r.error ? r.error
      : r.added.length ? `Opened ${r.added.length} notebook${r.added.length > 1 ? 's' : ''} from the copy. They are on your shelf as new notebooks.${r.skipped ? ` ${r.skipped} could not be read.` : ''}`
      : 'There were no notebooks in that file.';
    refresh(); save();
  };
  document.body.appendChild(input); input.click();
}

/* ---------- daily copies on the phone ---------- */

async function backupKeys() {
  const keys = await req(store('meta', 'readonly').getAllKeys());
  return keys.filter(k => String(k).startsWith('backup:')).sort();
}
/* the first save of a day keeps a full copy of the library; the newest SAFE_KEEP_DAYS days are kept */
async function backupToday() {
  const day = dayKey();
  if (!canSave || !db || SAFE.day === day) return;
  SAFE.day = day;
  try {
    const have = await backupKeys(), key = 'backup:' + day;
    if (have.includes(key) || !hasWriting(DATA.books)) return;
    const tx = db.transaction('meta', 'readwrite'), st = tx.objectStore('meta');
    st.put({ at: Date.now(), app: typeof APP_VERSION === 'string' ? APP_VERSION : '', books: DATA.books }, key);
    for (const old of have.concat(key).sort().reverse().slice(SAFE_KEEP_DAYS)) st.delete(old);
    await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });
  } catch (e) { SAFE.day = null; }
}
async function loadBackups() {
  const out = [];
  try {
    for (const key of (await backupKeys()).reverse()) {
      const v = await req(store('meta', 'readonly').get(key));
      if (v && Array.isArray(v.books)) out.push({ key, at: v.at, books: v.books.map(b => ({ id: b.id, title: str(b.title, 80) || 'Notebook', pages: Array.isArray(b.pages) ? b.pages.length : 0 })) });
    }
  } catch (e) { SAFE.msg = 'The daily copies could not be read.'; }
  SAFE.backups = out;
}
async function restoreFromBackup(key, id) {
  const v = await req(store('meta', 'readonly').get(key)), src = v && v.books.find(b => String(b.id) === String(id));
  const n = src && cleanBook(src);
  if (!n) { SAFE.msg = 'That notebook could not be brought back.'; return refresh(); }
  n.title = (n.title + ` (copy of ${niceDate(v.at)})`).slice(0, 80);
  DATA.books.unshift(n);
  SAFE.msg = `“${n.title}” is back on your shelf.`;
  refresh(); save();
}

/* ---------- recently deleted ---------- */

function trashBook(id) {
  const b = DATA.books.find(x => x.id === id); if (!b) return;
  DATA.books = DATA.books.filter(x => x !== b);
  DATA.trash = [{ at: Date.now(), book: b }].concat(DATA.trash || []);
}
function untrash(id) {
  const t = (DATA.trash || []).find(x => String(x.book.id) === String(id)); if (!t) return;
  DATA.trash = DATA.trash.filter(x => x !== t);
  if (t.book.home && DATA.books.some(b => b.home === t.book.home)) delete t.book.home;   /* School has another notebook for that subject by now: never two (0.22.0) */
  DATA.books.unshift(t.book);
  SAFE.msg = `“${t.book.title}” is back on your shelf.`;
}
function purgeTrash(id) {
  DATA.trash = (DATA.trash || []).filter(x => String(x.book.id) !== String(id));
}
function expireTrash() {
  const limit = Date.now() - SAFE_TRASH_DAYS * DAY_MS;
  DATA.trash = (Array.isArray(DATA.trash) ? DATA.trash : []).filter(x => x && x.book && x.at > limit);
}

/* ---------- the notebooks of the app before 0.7.0 ---------- */

/* the date after which they are deleted, or 0 when there are none */
const oldUntil = () => DATA.legacy && !DATA.legacy.gone && DATA.legacy.books ? DATA.legacy.seen + OLD_KEEP_DAYS * DAY_MS : 0;
async function oldBooks() {
  try { const v = await loadOld(); return v ? v.books : []; } catch (e) { return []; }
}
async function exportOld() {
  const books = await oldBooks();
  if (!books.length) { SAFE.msg = 'There are no old notebooks left.'; return refresh(); }
  exportBooks(books, 'old-notebooks');
}
/* copies of the old notebooks become new notebooks; the old ones are not touched */
async function bringOld() {
  if (SAFE.busy) return;
  SAFE.busy = true; SAFE.msg = 'Bringing your old notebooks over…'; refresh();
  const books = await oldBooks();
  const added = []; let skipped = 0;
  for (const b of books) { const n = cleanBook(b); if (n) { n.title = n.title.slice(0, 80); added.push(n); } else skipped++; }
  DATA.books.unshift(...added);
  if (DATA.legacy) DATA.legacy.brought = Date.now();
  SAFE.busy = false;
  SAFE.msg = added.length ? `${added.length} old notebook${added.length > 1 ? 's are' : ' is'} on your shelf now.${skipped ? ` ${skipped} could not be read.` : ''} Check them: anything the new pages cannot draw yet is kept as plain text.`
    : 'There were no old notebooks to bring over.';
  refresh(); save();
}

/* ---------- reminder on Home ---------- */

const remindBackup = () => hasWriting(DATA.books) && Date.now() - Math.max(DATA.lastExport || 0, DATA.remindAt || 0) > SAFE_REMIND_DAYS * DAY_MS;

/* what the new shell may call */
const SAFE_API = {
  exportAll: () => exportBooks(DATA.books, DATA.books.length === 1 ? DATA.books[0].title : 'all'),
  sendAll: () => exportBooks(DATA.books, DATA.books.length === 1 ? DATA.books[0].title : 'all', 'send'),
  exportOne: id => { const b = DATA.books.find(x => x.id === id); if (b) exportBooks([b], b.title); },
  importCopy: () => pickImport(),
  remindLater: () => { DATA.remindAt = Date.now(); refresh(); save(); },
  showBackups: async () => { SAFE.msg = ''; SAFE.backups = null; refresh(); await flush(); await loadBackups(); refresh(); },
  restoreBackup: (key, id) => restoreFromBackup(key, id),
  untrash: id => { untrash(id); refresh(); save(); },
  purge: id => { purgeTrash(id); refresh(); save(); },
  trash: id => { trashBook(id); refresh(); save(); },
  exportOld, bringOld, oldUntil, remindBackup, niceDate, hasWriting,
  clear: () => { SAFE.msg = ''; refresh(); },
  /* test app only (Settings > For testing) */
  channel: () => (typeof APP_CHANNEL === 'string' ? APP_CHANNEL : 'stable'),
  keySpeed: () => TIMING.stats(),
  loadTestBook: async () => {
    try {
      const r = importText(await (await fetch('testbook.json')).text());
      SAFE.msg = r.error || (r.added.length ? 'The test notebook is on your shelf.' : 'The test notebook could not be read.');
      if (r.added && r.added.length && window.SHELL) { refresh(); save(); return SHELL.openBook(r.added[0].id, 0); }
    } catch (e) { SAFE.msg = 'The test notebook is not in this app.'; }
    refresh(); save();
  },
  /* the stress notebook of the spec (PERF-03, AT-18): 100 pages, the first with 500 notes; made on the phone, never stored */
  loadStressBook: async () => {
    try {
      const r = importText(JSON.stringify(await NB2.stressLibrary()));
      SAFE.msg = r.error || (r.added.length ? 'The stress notebook is on your shelf.' : 'The stress notebook could not be made.');
      if (r.added && r.added.length && window.SHELL) { refresh(); save(); return SHELL.openBook(r.added[0].id, 0); }
    } catch (e) { SAFE.msg = 'The stress notebook could not be made.'; }
    refresh(); save();
  },
};
