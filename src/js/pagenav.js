/* Pages: the page navigator (spec BOOK-07, BOOK-08, UNDO-09), opened from the page count in the notebook's bar.
   A strip of little pages: tap one to open it; the open page is outlined. Under the strip, for the open page: Add page (a new
   page right after it), Duplicate, Move earlier / later, Delete. Hold a little page and drag it sideways to move it.
   Deleting a page with writing asks first; the page then waits in Recently deleted for 30 days (store.js) and comes back
   where it was. The only page cannot be deleted. Undo takes back what was done here since Pages was opened.
   The page list itself is engine/pagelist.js; the notebook page is nb2.js, which gives this module its hooks (init). */
import { createRenderer } from '../engine/render.js';
import { freeCursor } from '../engine/doc.js';
import { markInk } from '../engine/blocks.js';
import * as NUM from '../engine/numbering.js';
import * as PL from '../engine/pagelist.js';

const g$ = s => document.querySelector(s);
/* mode: 'strip' or 'bin'; ask: the page waiting for "Delete page 3?"; undo: what was done since Pages opened (newest last) */
const PN = { mode: 'strip', ask: null, undo: [], scroll: 0, drag: null, shut: 0, out: 0 };
const TH = new Map();     /* page id -> { doc, key, el, drawn }: the little pages, kept while the notebook is open */
let H = null;             /* nb2.js: { settle, reopen, notice, ro } */
export function init(hooks) { H = hooks; }

const bk = () => DATA.books.find(b => b.id === S.bookId);
const pids = b => syncPids(b);   /* store.js: one id per page, in page order */
const niceDay = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/* ---------- open and close ---------- */

export function isOpen() { return !!S.pnav; }
export function open() {
  if (S.pnav) return;
  H.settle();
  S.pnav = true; S.panel = false; S.kb = false; S.bars = true; S.sheet = null;
  PN.mode = 'strip'; PN.ask = null; PN.undo = []; PN.scroll = -1;
  render();
}
export function close() {
  if (!S.pnav) return;
  endDrag(true);
  S.pnav = false; PN.mode = 'strip'; PN.ask = null; PN.undo = [];
  render();
}
export function toggle() { if (S.pnav) close(); else open(); }
/* Back (back.js): the question first, then Recently deleted, then Pages itself */
export function back() {
  if (!S.pnav) return false;
  if (PN.drag) { endDrag(true); return true; }
  if (PN.ask) { PN.ask = null; draw(); return true; }
  if (PN.mode === 'bin') { PN.mode = 'strip'; draw(); return true; }
  close(); return true;
}
/* the notebook closes: nothing is kept */
export function forget() { TH.clear(); PN.undo = []; PN.ask = null; PN.mode = 'strip'; S.pnav = false; }

/* ---------- drawing ---------- */

/* called by nb2.js mount() each time the notebook screen is drawn with Pages open */
export function mount() {
  const el = g$('#pnav'); if (!el || !S.pnav) return;
  el.addEventListener('click', onClick);
  draw();
}
function draw() {
  const el = g$('#pnav'), b = bk(); if (!el || !b) return;
  const old = el.querySelector('.pnstrip'); if (old && PN.scroll >= 0) PN.scroll = old.scrollLeft;
  if (PN.mode === 'bin') drawBin(el, b); else drawStrip(el, b);
}
const btn = (a, label, extra = '') => `<button type="button" data-pn="${a}" ${extra}>${label}</button>`;
const ICON = {
  add: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  dup: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h2"/></svg>',
  left: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  right: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  del: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  undo: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
};
const titleOf = (b, i) => { const t = sheetOf(b, i).title; return t ? ': ' + esc(t) : ''; };
function drawStrip(el, b) {
  const ids = pids(b), n = b.pages.length, at = S.pg, binN = PL.binOf(b).length, ro = H.ro(), list = !!((b.looks || {})[ids[at]] || {}).ex && !b.looks[ids[at]].ex.q;   /* a list of questions goes from its own menu (exercise.js) */
  const head = `<div class="pnhead"><b>Pages</b><span class="pncount">Page ${at + 1} of ${n}${titleOf(b, at)}</span><button type="button" class="pncont" data-pn="contents">Contents</button>${btn('undo', ICON.undo + '<span>Undo</span>', `class="pnundo" aria-label="Undo the last page change"${PN.undo.length ? '' : ' disabled'}`)}</div>`;
  const strip = `<div class="pnstrip" role="list" aria-label="Pages of this notebook">${ids.map((pid, i) =>
    `<button type="button" class="pnt${i === at ? ' cur' : ''}" role="listitem" data-pid="${esc(pid)}" data-i="${i}" aria-label="Page ${i + 1}${titleOf(b, i)}${PL.roughUsed(b, pid) ? ', with rough paper' : ''}${i === at ? ', open' : ''}"${i === at ? ' aria-current="page"' : ''}>${PL.roughUsed(b, pid) ? '<i class="pnrg" aria-hidden="true"></i>' : ''}<span class="pnn">${i + 1}</span></button>`).join('')}</div>`;
  let row;
  if (PN.ask !== null) {
    row = `<div class="pnask" role="alertdialog" aria-label="Delete page ${at + 1}?"><p><b>Delete page ${at + 1}?</b> You can bring it back from Recently deleted for 30 days.</p><div>${btn('keep', 'Keep it')}${btn('delok', 'Delete', 'class="danger"')}</div></div>`;
  } else {
    const off = c => (c || ro ? ' disabled' : '');
    row = `<div class="pnacts">${btn('add', ICON.add + '<span>Add page</span>', `aria-label="Add a page after page ${at + 1}"${off(false)}`)}`
      + btn('dup', ICON.dup + '<span>Duplicate</span>', `aria-label="Duplicate page ${at + 1}"${off(false)}`)
      + btn('left', ICON.left, `class="pnmv" aria-label="Move page ${at + 1} earlier"${off(at === 0)}`)
      + btn('right', ICON.right, `class="pnmv" aria-label="Move page ${at + 1} later"${off(at >= n - 1)}`)
      + btn('del', ICON.del + '<span>Delete</span>', `class="danger" aria-label="Delete page ${at + 1}"${off(n < 2 || list)}`) + '</div>'
      + (n < 2 ? '<p class="pnhint">A notebook keeps at least one page.</p>' : list ? '<p class="pnhint">To take the questions away, close Pages and touch the three dots.</p>' : '<p class="pnhint">Hold a page and drag it to move it.</p>');
  }
  const bin = binN ? btn('bin', `Recently deleted (${binN})`, 'class="pnbinbtn"') : '';
  const pdf = `<div class="pnpdf"><span>Save as PDF</span>${btn('pdf1', 'This page')}${btn('pdf', 'All pages')}</div>`;
  el.innerHTML = `<button type="button" class="grab" data-pn="close" aria-label="Close Pages"></button>${head}${strip}${row}${pdf}${bin}`;
  const st = el.querySelector('.pnstrip');
  st.querySelectorAll('.pnt').forEach(t => t.prepend(paper(t.dataset.pid, b.pages[+t.dataset.i], sheetOf(b, +t.dataset.i))));
  if (PN.scroll >= 0) st.scrollLeft = PN.scroll;
  else { const c = st.querySelector('.pnt.cur'); if (c) st.scrollLeft = Math.max(0, c.offsetLeft - (st.clientWidth - c.offsetWidth) / 2); PN.scroll = st.scrollLeft; }
  watch(st);
  bindDrag(st);
}
function drawBin(el, b) {
  const bin = PL.binOf(b), ro = H.ro();
  const rows = bin.map(e => `<div class="pnrow" role="listitem"><span class="pnslot" data-pid="${esc(e.pid)}"></span><span class="pnwhat"><b>Was page ${(e.pos | 0) + 1}${esc(((b.looks || {})[e.pid] || {}).title ? ': ' + b.looks[e.pid].title : '')}</b><small>Deleted ${niceDay(e.at)}</small></span>${btn('restore', 'Restore', `data-pid="${esc(e.pid)}" aria-label="Restore the page deleted ${niceDay(e.at)}"${ro ? ' disabled' : ''}`)}</div>`).join('');
  el.innerHTML = `<button type="button" class="grab" data-pn="close" aria-label="Close Pages"></button><div class="pnhead">${btn('strip', ICON.left + '<span>Pages</span>', 'class="pnbackto" aria-label="Back to the pages"')}<b>Recently deleted</b></div>`
    + (bin.length ? `<div class="pnbin" role="list">${rows}</div>` : '<p class="pnhint">No deleted pages.</p>')
    + '<p class="pnhint">Deleted pages stay here for 30 days, then they are gone for good.</p>';
  el.querySelectorAll('.pnslot').forEach(s => { const e = bin.find(x => x.pid === s.dataset.pid); if (e) s.appendChild(paper('bin:' + e.pid, e.page, { ...sheetOf(b, -1), ...((b.looks || {})[e.pid]) })); });
  watch(el.querySelector('.pnbin'));
}

/* a little page: the top of the page (600 by 800 of its 1408) at 0.14, drawn by the page's own renderer when it comes into
   view, and kept until the page changes or the look does */
const lookKey = at => [DATA.fs, S.hand, at.paper, at.title].join('|');
function paper(key, doc, at) {
  const lk = lookKey(at); let t = TH.get(key);
  if (!t || t.doc !== doc || t.key !== lk) { const el = document.createElement('span'); el.className = 'pnpaper'; t = { id: key, doc, at, key: lk, el, drawn: false }; el._t = t; TH.set(key, t); }
  return t.el;
}
/* the 40 little pages drawn last are kept, so memory stays flat in a notebook of hundreds of pages (spec PERF-04) */
const TH_KEEP = 40;
function keepFew(t) {
  TH.delete(t.id); TH.set(t.id, t);
  let n = 0; for (const x of TH.values()) if (x.drawn) n++;
  for (const [k, x] of TH) { if (n <= TH_KEEP) break; if (x.drawn && x !== t) { TH.delete(k); n--; } }
}
/* a little page shows the top 800 of its 1408: only the notes that start there are drawn (PERF-03) */
const topOf = doc => { const order = doc.order.filter(id => doc.blocks[id] && doc.blocks[id].y < 840); return order.length === doc.order.length ? doc : { ...doc, order }; };
let IO = null;
function watch(root) {
  if (!root) return;
  const todo = [...root.querySelectorAll('.pnpaper')];
  if (typeof IntersectionObserver !== 'function') { todo.forEach(drawThumb); return; }
  if (IO) IO.disconnect();
  IO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { drawThumb(e.target); IO.unobserve(e.target); } }), { root, rootMargin: '0px 200px' });
  todo.forEach(p => IO.observe(p));
}
function drawThumb(el) {
  const t = el._t; if (!t || t.drawn || !el.isConnected) return;
  t.drawn = true; keepFew(t);
  const pg = document.createElement('div'); pg.className = 'pgcopy eng ' + t.at.paper; pg.setAttribute('aria-hidden', 'true');
  pg.innerHTML = headMarks(t.at);           /* its title (screens.js) */
  el.appendChild(pg);
  try {
    const R = createRenderer(pg); R.caret.remove();      /* the notebook page's caret is the only one (ids are unique) */
    R.render(topOf(t.doc), freeCursor(-50, -50), null);
    const lab = NUM.labels(t.doc, null), lines = new Map();
    for (const id of lab.keys()) { const b = t.doc.blocks[id]; if (b && b.y < 840 && !lines.has(b.y)) lines.set(b.y, { y: b.y, text: lab.get(id), ink: markInk(b, 'writing'), cls: '' }); }
    if (lines.size) R.nums([...lines.values()]);
  } catch (e) { /* a page that cannot be drawn small still opens: the little page stays plain */ }
}

/* ---------- what the buttons do ---------- */

function onClick(ev) {
  const t = ev.target.closest('button'); if (!t || t.disabled) return;
  ev.stopPropagation();
  if (t.classList.contains('pnt')) { if (Date.now() - PN.shut < 400) return; return goTo(+t.dataset.i); }
  const a = t.dataset.pn, b = bk(); if (!a || !b) return;
  if (a === 'contents') return STUDY.act('contents');
  if (a === 'close') return close();
  if (a === 'pdf' || a === 'pdf1') { H.settle(); const at = S.pg; import('./pdf.js').then(() => PDFS.make({ id: b.id, ...(a === 'pdf1' ? { from: at, to: at } : {}) })).then(m => m && H.notice(m)); return; }
  if (a === 'bin') { PN.mode = 'bin'; PN.ask = null; return draw(); }
  if (a === 'strip') { PN.mode = 'strip'; return draw(); }
  if (a === 'keep') { PN.ask = null; return draw(); }
  if (a === 'undo') return undo();
  if (H.ro()) { H.notice(RO_HINT); return; }
  const at = S.pg, today_ = today();
  if (a === 'add' || a === 'dup') {
    H.settle();
    const pid = a === 'add' ? PL.insertPage(b, at + 1, emptyDoc(), today_) : PL.duplicatePage(b, at, today_);
    PN.undo.push({ t: a, pid });
    return changed(b, at + 1, a === 'add' ? `Page ${at + 2} added` : `Page ${at + 1} copied as page ${at + 2}`);
  }
  if (a === 'left' || a === 'right') return move(b, at, at + (a === 'left' ? -1 : 1));
  if (a === 'del') {
    if (b.pages.length < 2) return;
    if (PL.inUse(b, at)) { PN.ask = at; return draw(); }
    return del(b, at);
  }
  if (a === 'delok') { PN.ask = null; return del(b, at); }
  if (a === 'restore') {
    H.settle();
    const e = PL.binOf(b).find(x => x.pid === t.dataset.pid); if (!e) return;
    const i = PL.restorePage(b, e.pid); if (i < 0) return;
    PN.undo.push({ t: 'restore', pid: b.pids[i] });
    PN.mode = 'strip';
    return changed(b, i, `Page ${i + 1} is back`);
  }
}
/* opens page i (Pages stays open over it); zoom is never kept (D-17) */
function goTo(i) {
  const b = bk(); if (!b || i < 0 || i >= b.pages.length) return;
  if (i === S.pg) return;
  H.settle();
  S.pg = i; b.last = i; S.kb = false; S.cur = false; S.z = 1; PN.ask = null;
  H.reopen(); render(); save();
}
function move(b, from, to) {
  H.settle();
  const pid = b.pids[from], cur = pids(b)[S.pg];
  if (!PL.movePage(b, from, to)) return;
  PN.undo.push({ t: 'move', pid, from });
  return changed(b, b.pids.indexOf(cur), `Page moved to place ${b.pids.indexOf(pid) + 1}`);
}
function del(b, at) {
  H.settle();
  const e = PL.removePage(b, at, Date.now()); if (!e) return;
  PN.undo.push({ t: 'del', e });
  return changed(b, Math.min(at, b.pages.length - 1), e.binned ? `Page ${at + 1} moved to Recently deleted` : `Page ${at + 1} deleted`);
}
/* Undo in Pages (spec UNDO-09): the last page change made since Pages was opened is taken back */
function undo() {
  const b = bk(), u = PN.undo.pop(); if (!b || !u) return;
  if (H.ro()) { H.notice(RO_HINT); return; }
  H.settle();
  const cur = pids(b)[S.pg];
  let to = S.pg, say = 'Undone';
  if (u.t === 'add' || u.t === 'dup' || u.t === 'restore') {
    const i = b.pids.indexOf(u.pid);
    if (i >= 0 && b.pages.length > 1) {
      /* a page brought back goes back to Recently deleted; an added page is taken out (it has had no writing put on it here) */
      PL.removePage(b, i, Date.now());
      to = Math.min(i, b.pages.length - 1);
      say = u.t === 'restore' ? 'The page is in Recently deleted again' : u.t === 'add' ? 'The added page is gone' : 'The copy is gone';
    }
  } else if (u.t === 'move') {
    const i = b.pids.indexOf(u.pid);
    if (i >= 0) { PL.movePage(b, i, u.from); to = b.pids.indexOf(cur); if (to < 0) to = u.from; say = 'The page is back in its place'; }
  } else if (u.t === 'del') {
    to = u.e.binned ? PL.restorePage(b, u.e.pid) : PL.putBack(b, u.e);
    if (to < 0) to = S.pg;
    say = `Page ${to + 1} is back`;
  }
  changed(b, to, say);
}
/* after any change to the list: the page at place `to` is open, everything is saved and drawn again */
function changed(b, to, say) {
  S.pg = Math.max(0, Math.min(b.pages.length - 1, to)); b.last = S.pg; S.kb = false; S.cur = false; S.z = 1;
  H.reopen(); render(); save();
  live(say);
}
/* what happened, for a screen reader (and the tests) */
function live(text) {
  const el = g$('#pnav'); if (!el) return;
  let s = el.querySelector('.pnlive'); if (!s) { s = document.createElement('span'); s.className = 'pnlive'; s.setAttribute('role', 'status'); el.appendChild(s); }
  s.textContent = text;
}

/* ---------- moving a page by dragging it ----------
   Hold a little page (0.4 s, without moving) and it lifts; then it follows the finger along the strip, a mark shows where it
   will go, the strip scrolls at its ends, and letting go moves it there. Moving before the hold ends scrolls the strip. */
const HOLD = 400;
function bindDrag(st) {
  st.addEventListener('touchstart', e => { if (e.touches.length === 1) down(e.target, e.touches[0].clientX, e.touches[0].clientY); else endDrag(true); }, { passive: true });
  st.addEventListener('touchmove', e => { const d = PN.drag; if (!d) return; const t = e.touches[0]; if (d.lifted) { e.preventDefault(); over(t.clientX); } else if (Math.hypot(t.clientX - d.x, t.clientY - d.y) > 8) endDrag(true); }, { passive: false });
  st.addEventListener('touchend', () => endDrag(false));
  st.addEventListener('touchcancel', () => endDrag(true));
  st.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) down(e.target, e.clientX, e.clientY); });
  st.addEventListener('pointermove', e => { const d = PN.drag; if (!d || e.pointerType !== 'mouse') return; if (d.lifted) over(e.clientX); else if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) endDrag(true); });
  st.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') endDrag(false); });
  st.addEventListener('contextmenu', e => { if (PN.drag) e.preventDefault(); });
}
function down(target, x, y) {
  const t = target.closest && target.closest('.pnt'); if (!t || H.ro() || PN.ask !== null) return;
  endDrag(true);
  const d = { el: t, from: +t.dataset.i, x, y, lifted: false, to: +t.dataset.i };
  d.timer = setTimeout(() => lift(d), HOLD);
  PN.drag = d;
}
function lift(d) {
  if (PN.drag !== d || !d.el.isConnected) return;
  d.lifted = true; d.el.classList.add('lift');
  const st = d.el.parentElement; st.classList.add('dragging');
  d.mark = document.createElement('i'); d.mark.className = 'pnmark'; st.appendChild(d.mark);
  if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* no vibration */ }
  over(d.x);
}
/* where the page would go for a finger at x: before the first little page whose middle is right of the finger */
function over(x) {
  const d = PN.drag; if (!d || !d.lifted) return;
  const st = d.el.parentElement, r = st.getBoundingClientRect(), all = [...st.querySelectorAll('.pnt')];
  d.lastX = x;
  let gap = all.length;     /* by the others' places: the page being dragged is drawn where the finger is */
  for (let i = 0; i < all.length; i++) { if (i === d.from) continue; const b = all[i].getBoundingClientRect(); if (x < b.left + b.width / 2) { gap = i; break; } }
  d.to = gap > d.from ? gap - 1 : gap;                     /* the place it takes once it has left its own */
  const ref = all[gap] ? all[gap].offsetLeft - 5 : all[all.length - 1].offsetLeft + all[all.length - 1].offsetWidth + 3;
  d.mark.style.left = ref + 'px';
  d.el.style.transform = `translateX(${x - d.x}px) scale(1.06)`;
  clearInterval(d.auto); d.auto = 0;
  const edge = x < r.left + 36 ? -1 : x > r.right - 36 ? 1 : 0;
  if (edge) d.auto = setInterval(() => { st.scrollLeft += edge * 10; d.x -= edge * 10; over(d.lastX); }, 30);
}
function endDrag(cancel) {
  const d = PN.drag; if (!d) return;
  PN.drag = null; clearTimeout(d.timer); clearInterval(d.auto);
  if (!d.lifted) return;
  PN.shut = Date.now();                                     /* the click that ends a drag opens no page */
  d.el.classList.remove('lift'); d.el.style.transform = ''; d.mark?.remove(); d.el.parentElement?.classList.remove('dragging');
  const b = bk();
  if (!cancel && b && d.to !== d.from) move(b, d.from, d.to);
}

/* ---------- a tap outside Pages closes it, and does nothing else (like Aa) ---------- */

const outside = t => S.pnav && S.screen === 'book2' && !!t && !!t.closest && !t.closest('#pnav') && !t.closest('[data-do="pages"]');
addEventListener('pointerdown', e => { if (outside(e.target)) { e.stopPropagation(); e.preventDefault(); PN.out = Date.now(); close(); } }, true);
addEventListener('touchstart', e => { if (S.pnav && outside(e.target)) e.stopPropagation(); }, true);
addEventListener('click', e => { if (Date.now() - (PN.out || 0) < 700) { PN.out = 0; e.stopPropagation(); e.preventDefault(); } }, true);
