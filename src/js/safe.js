'use strict';
/* Keeping the notebooks safe.
   - Save a copy: one file with one notebook or all of them. On Android it opens the system's own save screen, where the
     person picks Google Drive, Downloads or a memory card, and the app writes the file itself (so it knows it worked).
     Send a copy hands the same file to the share sheet (WhatsApp, Gmail...). In a plain browser both download.
   - Open a saved copy: the notebooks in the file come back as NEW notebooks. Nothing on the phone is ever overwritten.
   - Daily copies: the first time the app saves on a new day, a full copy of the library is kept on the phone.
     The newest 7 days are kept. Any notebook in them can be brought back (again as a new notebook).
   - Recently deleted: a deleted notebook waits 30 days before it is really gone, and can be brought back.
   Anything read from a file is checked and cleaned first, so a damaged or hostile file cannot break the app. */

const SAFE = { msg: '', day: null, backups: null, busy: false };
const SAFE_FORMAT = 'studyfolio-library';
const SAFE_KEEP_DAYS = 7, SAFE_TRASH_DAYS = 30, SAFE_REMIND_DAYS = 7, DAY_MS = 86400000;
const FilesPlugin = nativePlugin('Filesystem'), SharePlugin = nativePlugin('Share'), SaveAsPlugin = nativePlugin('StudyFolioFiles');

const pad2 = n => String(n).padStart(2, '0');
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const niceDate = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const pageHasWriting = p => Array.isArray(p) ? p.length > 0 : !!(p && Array.isArray(p.order) && p.order.length);
const hasWriting = books => books.some(b => Array.isArray(b.pages) && b.pages.some(pageHasWriting));

/* ---------- checking and cleaning notebooks read from a file or a daily copy ---------- */

/* LaTeX commands that could open links or add markup are never accepted from a file */
const UNSAFE_TEX = /\\(href|url|includegraphics|html\w*|class|cssId|style|data)\b/i;
const SHAPES = { frac: 2, sqrt: 1, nroot: 2, sup: 1, sub: 1, paren: 1, abs: 1, vec: 1, bar: 1, col: 2, mat: 4, int: 2, sum: 2, lim: 1 };
const STYLES = ['', 'boxed', 'und', 'hl'];
const PAPERS = ['ruled', 'grid', 'dotted', 'blank'];
const str = (v, max = 200) => typeof v === 'string' ? v.slice(0, max) : '';
const num = (v, lo, hi, d) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d;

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
function cleanBlock(b) {
  if (!b || typeof b !== 'object') return null;
  const out = { id: DATA.uid++, x: num(b.x, 0, 356, 44), y: num(b.y, 0, H - 32, TOP), root: cleanRow(b.root) };
  if (typeof b.latex === 'string') { if (UNSAFE_TEX.test(b.latex)) return null; out.latex = b.latex.slice(0, 5000); }
  if (STYLES.includes(b.cls) && b.cls) out.cls = b.cls;
  if (typeof b.ink === 'string' && /^#[0-9a-f]{3,8}$/i.test(b.ink)) out.ink = b.ink;
  if (b.m) out.m = true;
  return out;
}
/* a clean copy with fresh ids, or null if it is not a notebook */
function cleanBook(b) {
  if (!b || typeof b !== 'object' || !Array.isArray(b.pages)) return null;
  const eng = b.engine === 2;
  if (eng && !window.NB2) return null;                       /* the new engine has not loaded: refuse rather than guess */
  const pages = b.pages.slice(0, 2000).map(p => eng ? NB2.cleanDoc(p).doc : Array.isArray(p) ? p.map(cleanBlock).filter(Boolean) : []);
  if (!pages.length) pages.push(eng ? NB2.emptyDoc() : []);
  const meta = b.meta && typeof b.meta === 'object' ? b.meta : {};
  const dates = pages.map((_, i) => str(Array.isArray(b.dates) ? b.dates[i] : '', 20) || today());
  return {
    id: DATA.uid++, title: str(b.title, 80) || 'Notebook', cover: num(b.cover, 0, 5, 0) | 0,
    paper: PAPERS.includes(b.paper) ? b.paper : 'ruled', leaves: num(b.leaves, 1, 500, 40) | 0,
    meta: { who: str(meta.who, 80), sub: str(meta.sub, 80), cls: str(meta.cls, 80), date: str(meta.date, 20) || today() },
    pages, dates, last: num(b.last, 0, pages.length - 1, 0) | 0, ...(eng ? { engine: 2 } : {}),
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
  SAFE.busy = true; SAFE.msg = 'Preparing the file…'; render();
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
  SAFE.busy = false; render(); save();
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
    if (f.size > 50 * 1048576) { SAFE.msg = 'That file is too large to be a StudyFolio copy.'; return render(); }
    const r = importText(await f.text());
    SAFE.msg = r.error ? r.error
      : r.added.length ? `Opened ${r.added.length} notebook${r.added.length > 1 ? 's' : ''} from the copy. They are on your shelf as new notebooks.${r.skipped ? ` ${r.skipped} could not be read.` : ''}`
      : 'There were no notebooks in that file.';
    render(); save();
  };
  document.body.appendChild(input); input.click();
}

/* ---------- daily copies on the phone ---------- */

async function backupKeys() {
  const keys = await req(kv('readonly').getAllKeys());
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
    const tx = db.transaction('kv', 'readwrite'), st = tx.objectStore('kv');
    st.put({ at: Date.now(), app: typeof APP_VERSION === 'string' ? APP_VERSION : '', books: DATA.books }, key);
    for (const old of have.concat(key).sort().reverse().slice(SAFE_KEEP_DAYS)) st.delete(old);
    await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });
  } catch (e) { SAFE.day = null; }
}
async function loadBackups() {
  const out = [];
  try {
    for (const key of (await backupKeys()).reverse()) {
      const v = await req(kv('readonly').get(key));
      if (v && Array.isArray(v.books)) out.push({ key, at: v.at, books: v.books.map(b => ({ id: b.id, title: str(b.title, 80) || 'Notebook', pages: Array.isArray(b.pages) ? b.pages.length : 0 })) });
    }
  } catch (e) { SAFE.msg = 'The daily copies could not be read.'; }
  SAFE.backups = out;
}
async function restoreFromBackup(arg) {
  const [key, id] = String(arg).split('|');
  const v = await req(kv('readonly').get(key)), src = v && v.books.find(b => String(b.id) === id);
  const n = src && cleanBook(src);
  if (!n) { SAFE.msg = 'That notebook could not be brought back.'; return render(); }
  n.title = (n.title + ` (copy of ${niceDate(v.at)})`).slice(0, 80);
  DATA.books.unshift(n);
  SAFE.msg = `“${n.title}” is back on your shelf.`;
  render(); save();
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

/* ---------- reminder on the shelf ---------- */

const remindBackup = () => hasWriting(DATA.books) && Date.now() - Math.max(DATA.lastExport || 0, DATA.remindAt || 0) > SAFE_REMIND_DAYS * DAY_MS;

/* ---------- what the screens show ---------- */

const safeLine = () => `<p class="note" aria-live="polite" id="safemsg">${esc(SAFE.msg)}</p>`;
const safeSettings = () => `<h3>Your notebooks</h3>
<p class="note">They are saved on this phone. A copy is kept each day for the last ${SAFE_KEEP_DAYS} days. If the phone is lost or the app is removed, only a copy saved somewhere else (Google Drive, WhatsApp, email) can bring them back.</p>
<p class="note">Last copy saved elsewhere: ${DATA.lastExport ? niceDate(DATA.lastExport) : 'never'}.</p>
<div class="chips"><button class="chip" data-do="exportAll">Save a copy of all</button><button class="chip" data-do="sendAll">Send a copy</button><button class="chip" data-do="importCopy">Open a saved copy</button>
<button class="chip" data-do="showBackups">Daily copies</button><button class="chip" data-do="showTrash">Recently deleted (${(DATA.trash || []).length})</button></div>${safeLine()}`;
const safeReminder = () => remindBackup() ? `<div class="card upd safe"><span>Your notebooks live only on this phone. Save a copy to Google Drive or WhatsApp to keep them safe.</span><div class="chips"><button class="cta" data-do="exportAll">Save a copy</button><button class="chip" data-do="remindLater">Later</button></div></div>` : '';

const SAFE_SHEETS = {
  backups: () => `<h3>Daily copies</h3><p class="note">One copy of all your notebooks for each of the last ${SAFE_KEEP_DAYS} days you used the app. Bringing a notebook back adds it as a new notebook; nothing is replaced.</p>
${SAFE.backups === null ? '<p class="note">Reading…</p>' : SAFE.backups.length ? SAFE.backups.map(d => `<div class="card"><strong>${niceDate(d.at)}</strong>${d.books.map(b => `<div class="safe-row"><span>${esc(b.title)} <small>${b.pages} page${b.pages === 1 ? '' : 's'}</small></span><button class="chip" data-do="restoreBackup" data-arg="${esc(d.key)}|${esc(String(b.id))}">Bring back</button></div>`).join('')}</div>`).join('') : '<p class="note">No daily copies yet. The first one is made the first time you use the app on a new day.</p>'}
${safeLine()}<p><button class="chip" data-do="close">Done</button></p>`,
  trash: () => `<h3>Recently deleted</h3><p class="note">Deleted notebooks stay here for ${SAFE_TRASH_DAYS} days, then they are gone.</p>
${(DATA.trash || []).length ? DATA.trash.map(t => `<div class="safe-row"><span>${esc(t.book.title)} <small>deleted ${niceDate(t.at)}</small></span><span><button class="chip" data-do="untrash" data-arg="${t.book.id}">Bring back</button> <button class="danger" data-do="purge" data-arg="${t.book.id}">Delete forever</button></span></div>`).join('') : '<p class="note">Nothing here.</p>'}
${safeLine()}<p><button class="chip" data-do="close">Done</button></p>`,
};

const SAFE_DO = {
  exportAll: () => exportBooks(DATA.books, DATA.books.length === 1 ? DATA.books[0].title : 'all'),
  sendAll: () => exportBooks(DATA.books, DATA.books.length === 1 ? DATA.books[0].title : 'all', 'send'),
  exportOne: () => { const b = DATA.books.find(x => x.id === S.del); if (b) exportBooks([b], b.title); },
  importCopy: () => pickImport(),
  remindLater: () => { DATA.remindAt = Date.now(); render(); save(); },
  showBackups: async () => { SAFE.msg = ''; SAFE.backups = null; S.sheet = 'backups'; render(); await flush(); await loadBackups(); if (S.sheet === 'backups') render(); },
  restoreBackup: arg => restoreFromBackup(arg),
  showTrash: () => { SAFE.msg = ''; S.sheet = 'trash'; render(); },
  untrash: arg => { untrash(arg); render(); save(); },
  purge: arg => { purgeTrash(arg); render(); save(); },
};
