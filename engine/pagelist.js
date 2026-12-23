/* The pages of a notebook as a list (spec BOOK-07, BOOK-08, UNDO-09): add, duplicate, move and delete pages, and Recently
   deleted pages. A notebook keeps three lists in step, one entry per page in page order: pages (the documents), pids (each
   page's id, under which its record is stored, spec BOOK-02) and dates. Moving or deleting a page never renames a record.
   A deleted page with writing waits in bk.bin for 30 days: { pid, page, date, pos (where it was), at (when) }; its record
   keeps its key while it waits, and store.js lets it go after 30 days, so bringing it back rewrites nothing. An empty page is simply taken out.
   Nothing here touches the screen or the storage. */
export const hasWriting = p => !!(p && Array.isArray(p.order) && p.order.length);

/* a page's own look (0.9.1: bk.looks[page id], its paper and title) goes with its page: these keep it so */
const looked = (bk, pid) => (bk.looks && bk.looks[pid]) || null;
function setLooked(bk, pid, l) { if (!bk.looks && !l) return; bk.looks = { ...bk.looks }; if (l) bk.looks[pid] = l; else delete bk.looks[pid]; }
/* its rough sheets (0.9.5: bk.sheets[page id]) go with it the same way */
const sheets = (bk, pid) => (bk.sheets && bk.sheets[pid]) || null;
function setSheets(bk, pid, l) { if (!bk.sheets && !l) return; bk.sheets = { ...bk.sheets }; if (l) bk.sheets[pid] = l; else delete bk.sheets[pid]; }
export const roughUsed = (bk, pid) => (sheets(bk, pid) || []).some(s => hasWriting(s.page));
/* a page he has used: writing on it or on its rough paper, or a title */
export const inUse = (bk, i) => hasWriting(bk.pages[i]) || !!(looked(bk, (bk.pids || [])[i]) || {}).title || roughUsed(bk, (bk.pids || [])[i]);

/* the deleted pages of a notebook, made a list if it was not one */
export function binOf(bk) { if (!Array.isArray(bk.bin)) bk.bin = []; return bk.bin; }
/* a page id used by no page and no deleted page of this notebook */
export function newPid(bk) {
  const used = new Set([...(bk.pids || []), ...binOf(bk).map(e => e && e.pid)]);
  let n = (bk.pids || []).length; while (used.has('p' + n)) n++;
  return 'p' + n;
}
/* the three lists the same length (a notebook from an older copy may lack dates) */
function even(bk, date) { if (!Array.isArray(bk.dates)) bk.dates = []; while (bk.dates.length < bk.pages.length) bk.dates.push(date || ''); bk.dates.length = bk.pages.length; }
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* a new page at place `at` (0 = first); returns its id */
export function insertPage(bk, at, doc, date) {
  even(bk, date); at = clamp(at | 0, 0, bk.pages.length);
  const pid = newPid(bk); setLooked(bk, pid, null); setSheets(bk, pid, null);
  bk.pages.splice(at, 0, doc); bk.pids.splice(at, 0, pid); bk.dates.splice(at, 0, date);
  return pid;
}
/* a copy of page `at`, right after it; returns its id. Documents are never changed in place, but the copy is its own all the
   same, so nothing done to one can ever reach the other */
export function duplicatePage(bk, at, date) {
  const l = looked(bk, bk.pids[at]), pid = insertPage(bk, at + 1, JSON.parse(JSON.stringify(bk.pages[at])), date);
  if (l) { const { ex, ...own } = l; setLooked(bk, pid, own); }      /* a copy is an ordinary page, no part of an exercise (exercise.js) */
  const s = sheets(bk, bk.pids[at]);
  if (s) { let n = Math.max(0, ...Object.values(bk.sheets).flat().map(x => +String(x.sid).slice(1) || 0)); setSheets(bk, pid, s.map(x => ({ ...JSON.parse(JSON.stringify(x)), sid: 'r' + ++n }))); }
  return pid;
}
/* page `from` moves to place `to`; its id, writing and date go with it */
export function movePage(bk, from, to) {
  even(bk); const n = bk.pages.length;
  if (from < 0 || from >= n) return false;
  to = clamp(to, 0, n - 1); if (to === from) return false;
  for (const k of ['pages', 'pids', 'dates']) { const [x] = bk[k].splice(from, 1); bk[k].splice(to, 0, x); }
  return true;
}
/* page `at` is taken out (never the only page). With writing or a title it goes to Recently deleted. Returns { pid, page, date, pos, at,
   binned } so it can be put back, or null */
export function removePage(bk, at, now) {
  even(bk); if (bk.pages.length < 2 || at < 0 || at >= bk.pages.length) return null;
  const binned = inUse(bk, at);
  const e = { pid: bk.pids[at], page: bk.pages[at], date: bk.dates[at], pos: at, at: now };
  for (const k of ['pages', 'pids', 'dates']) bk[k].splice(at, 1);
  if (binned) binOf(bk).unshift(e);
  const look = looked(bk, e.pid); if (!binned && look) setLooked(bk, e.pid, null);   /* a binned page keeps its look under its id */
  const rough = sheets(bk, e.pid); if (!binned && rough) setSheets(bk, e.pid, null);
  return { ...e, binned, look };
}
/* a page taken out goes back to where it was (or the end, if the notebook is shorter now), under its own id; returns its place */
export function putBack(bk, e) {
  even(bk); const at = clamp(e.pos | 0, 0, bk.pages.length);
  const pid = bk.pids.includes(e.pid) || binOf(bk).some(x => x.pid === e.pid) ? newPid(bk) : e.pid;
  if (e.look) setLooked(bk, pid, e.look);
  bk.pages.splice(at, 0, e.page); bk.pids.splice(at, 0, pid); bk.dates.splice(at, 0, e.date || '');
  return at;
}
/* a page from Recently deleted comes back; returns its place, or -1 */
export function restorePage(bk, pid) {
  const bin = binOf(bk), i = bin.findIndex(e => e.pid === pid); if (i < 0) return -1;
  const [e] = bin.splice(i, 1);
  return putBack(bk, e);
}
