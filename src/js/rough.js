/* Rough paper (spec tools.md, RGH): a sheet torn out of the notebook that slides in over the page from the right. This file is the
   sheet's frame: its torn edge (pulled to any width), its heading and its buttons. The paper inside is a page like any other and is
   run by nb2.js (RG there). The sheets of a page are b.sheets[page id] (model.js). */
const g$ = s => document.querySelector(s);
const svg = d => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = { prev: svg('<path d="M15 18l-6-6 6-6"/>'), next: svg('<path d="M9 18l6-6-6-6"/>'), add: svg('<path d="M12 5v14M5 12h14"/>'), del: svg('<path d="M4 7h16M6 7l1 13h10l1-13M9 7V4h6v3"/>'), close: svg('<path d="M6 6l12 12M18 6L6 18"/>') };
/* the page always shows KEEP px beside it, so the torn edge stays clear of the strip at the screen's side that Android takes
   for its own Back swipe; from a third of the screen */
const KEEP = 44, LEAST = 1 / 3, FIRST = 0.75;
const LAST = new Map();                            /* page -> the sheet he was on, while the app is open */
const R = { el: null, sid: null, ask: false };
const bk = () => DATA.books.find(b => b.id === S.bookId);
const pid = () => syncPids(bk())[S.pg];
const list = () => sheetsOf(bk(), pid());
const at = () => list().findIndex(s => s.sid === R.sid);
const written = s => !!(s.page && s.page.order && s.page.order.length);
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

function widthNow() {
  const st = g$('.pgst'), w = st ? st.clientWidth : innerWidth, f = Number.isFinite(DATA.rgw) ? DATA.rgw : FIRST;
  return Math.round(Math.max(w * LEAST, Math.min(w - KEEP, w * f)));
}
function head() {
  const h = R.el && R.el.querySelector('.rg-head'); if (!h) return;
  const n = list().length, i = at(), b = (a, l, off) => `<button data-do="rough" data-arg="${a}" class="rb-${a}" aria-label="${l}"${off ? ' disabled' : ''}>${IC[a]}</button>`;
  h.innerHTML = R.ask ? `<b class="rg-ask">Throw this sheet away?</b><button class="rg-t" data-do="rough" data-arg="keep">Keep</button><button class="rg-t danger" data-do="rough" data-arg="delok">Throw away</button>`
    : (n > 1 ? b('prev', 'Sheet before', i <= 0) : '') + (n > 1 ? `<b><span>Rough </span>${i + 1} of ${n}</b>` : '<b>Rough<span> paper</span></b>') + (n > 1 ? b('next', 'Next sheet', i >= n - 1) : '') + '<i></i>'
      + b('add', 'New sheet', n >= SHEETS_MAX) + b('del', 'Throw this sheet away') + b('close', 'Close rough paper');
}
function paperEl() {
  const st = document.createElement('div'); st.className = 'stg rgst';
  st.innerHTML = '<div class="fit"><div class="eng pgcopy paper" aria-label="Rough paper. Tap to write."></div></div>';
  return st;
}
function show(sheet) {
  const was = R.el.querySelector('.rgst'), st = paperEl(); st.querySelector('.paper').classList.add(sheet.paper);
  R.sid = sheet.sid; R.ask = false; LAST.set(S.bookId + ':' + pid(), sheet.sid);
  R.el.appendChild(st); if (was) was.style.visibility = 'hidden';
  NB2.roughOpen(sheet, st); if (was) was.remove();
  head();
}
const ROUGH = {
  open() {
    if (NB2.rough.on) return;
    if (!list().length) { if (RO) return NB2.hint(RO_HINT); addSheet(bk(), pid(), DATA.rgpaper || 'grid'); }
    const l = list(), sheet = l.find(s => s.sid === LAST.get(S.bookId + ':' + pid())) || l[0];
    const el = R.el = document.createElement('div'); el.id = 'rough'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Rough paper');
    el.innerHTML = '<div class="rg-edge" role="slider" tabindex="0" aria-label="Width of the rough paper. Double tap to close it" aria-orientation="horizontal"></div><div class="rg-head"></div>';
    g$('#app > .work').appendChild(el); edge(el.querySelector('.rg-edge')); swipe(el.querySelector('.rg-head'));
    ROUGH.place(); show(sheet);
    if (!CALM) { el.classList.add('in'); el.addEventListener('animationend', () => el.classList.remove('in'), { once: true }); }
  },
  /* over the page's part of the screen, against its right side */
  place() {
    const el = R.el, st = g$('.pgst'), w = g$('#app > .work'); if (!el || !el.isConnected || !st || !w) return;
    const o = w.getBoundingClientRect(), r = st.getBoundingClientRect(), W = widthNow();
    Object.assign(el.style, { top: r.top - o.top + 'px', height: r.height + 'px', right: o.right - r.right + 'px', width: W + 'px' });
    el.classList.toggle('slim', W < 236); el.classList.toggle('thin', W < 160);
    const e = el.querySelector('.rg-edge'); e.setAttribute('aria-valuemin', 33); e.setAttribute('aria-valuemax', 100); e.setAttribute('aria-valuenow', Math.round(100 * W / (r.width || 1)));
  },
  act(a) {
    if (a === 'close') return NB2.roughClose();
    if (a === 'add') return ROUGH.add();
    if (a === 'prev' || a === 'next') { const s = list()[at() + (a === 'next' ? 1 : -1)]; if (s) show(s); return; }
    if (a === 'del') { const s = list()[at()]; if (s && !written(s)) return ROUGH.act('delok'); R.ask = true; return head(); }
    if (a === 'keep') { R.ask = false; return head(); }
    if (a === 'delok') {
      if (RO) { R.ask = false; head(); return NB2.hint(RO_HINT); }
      const l = list(), i = at(), rest = l.filter((_, j) => j !== i), next = rest[Math.min(i, rest.length - 1)];
      if (next) show(next); else NB2.roughClose();
      setSheets(bk(), pid(), rest); save(); if (next) head();
    }
  },
  /* another sheet, after the last one (RGH-06, TD-07) */
  add() {
    if (RO) return NB2.hint(RO_HINT);
    const l = list(), last = l[l.length - 1];
    if (last && !written(last)) return at() === l.length - 1 ? NB2.hint('This sheet is still empty.') : show(last);
    const s = addSheet(bk(), pid(), DATA.rgpaper || roughNow()?.paper || 'grid');
    if (!s) return NB2.hint(`A page keeps up to ${SHEETS_MAX} rough sheets.`);
    save(); show(s);
  },
  back() { if (!NB2.rough.on) return false; if (R.ask) ROUGH.act('keep'); else NB2.roughClose(); return true; },
  /* nb2.js has made the page live again: the sheet slides away. Sheets with nothing on them are not kept */
  gone(now) {
    const el = R.el, b = bk(); R.el = null; R.sid = null; R.ask = false;
    if (b && !RO) { const l = list(), used = l.filter(written); if (used.length !== l.length) { setSheets(b, pid(), used); save(); } }
    if (!el) return;
    /* it goes into the tools' handle (RGH-11) */
    const h = g$('.dkh'), r = el.getBoundingClientRect(), q = h && h.getBoundingClientRect(), left = h && h.classList.contains('l');
    el.style.transformOrigin = q ? `${(left ? q.left : q.right) - r.left}px ${q.top + q.height / 2 - r.top}px` : '100% 50%';
    el.removeAttribute('id'); el.classList.add('rgout');
    if (now || CALM) el.remove(); else { el.addEventListener('animationend', () => el.remove(), { once: true }); setTimeout(() => el.remove(), 400); }
  },
  /* the width chosen in the tool's settings (DESK-09): a part of the screen */
  width(f) { if (R.el) toWidth(g$('.pgst').clientWidth * f, begin()); else DATA.rgw = f; save(); },
  get el() { return R.el; },
};
/* the torn edge is pulled: only the sheet's width changes, never what is written on it (RGH-02). The sheet is seen from its left
   side. Made too narrow for the cursor it slides under it, step by step as it is pulled; made wider it slides back the same way, so
   nothing stays hidden at the left. from: what the pull began with */
function begin() {
  const st = R.el.querySelector('.rgst'), c = S.rg && S.kb ? g$('#caret') : null, o = st.getBoundingClientRect(), r = c && c.getBoundingClientRect();
  return { w: st.clientWidth, s: st.scrollLeft, c: r && r.height ? [r.left - o.left + st.scrollLeft, r.right - o.left + st.scrollLeft] : null };
}
function toWidth(px, from) {
  const w = g$('.pgst').clientWidth, st = R.el.querySelector('.rgst'); DATA.rgw = Math.max(LEAST, Math.min(1, px / w)); ROUGH.place();
  const now = st.clientWidth; let s = Math.max(0, from.s - Math.max(0, now - from.w));
  if (from.c) s = Math.max(0, Math.min(from.c[0] - 24, Math.max(s, from.c[1] + 24 - now)));
  if (Math.abs(st.scrollLeft - s) > 0.5) st.scrollLeft = s;
}
/* pulled, it follows the finger; two quick taps close the sheet (RGH-11) */
const TAP = 7, TWICE = 380;
function edge(e) {
  let d = null, last = 0;
  const go = ev => {
    if (!d || ev.pointerId !== d.id) return;
    if (!d.on) { const m = ev.clientX - d.x; if (Math.abs(m) < TAP) return; d.on = true; d.off = R.el.getBoundingClientRect().left - d.x - Math.sign(m) * TAP; d.from = begin(); d.right = g$('.pgst').getBoundingClientRect().right; g$('#app').classList.add('pulling'); }
    toWidth(d.right - ev.clientX - d.off, d.from);
  };
  const end = ev => {
    if (!d || (ev.pointerId !== undefined && ev.pointerId !== d.id)) return;
    if (ev.type === 'pointerup') go(ev);   // a slow phone tells of the last stretch only here
    const was = d; d = null;
    R.el?.classList.remove('pull'); g$('#app').classList.remove('pulling');
    if (was.on) { last = 0; return save(); }
    if (ev.type !== 'pointerup') return;
    if (Date.now() - last < TWICE) { last = 0; NB2.roughClose(); } else last = Date.now();
  };
  e.addEventListener('pointerdown', ev => {
    ev.preventDefault(); ev.stopPropagation(); if (d || !ev.isPrimary) return; NB2.cancelGesture();
    try { e.setPointerCapture(ev.pointerId); } catch (x) { /* a test's own pointer */ }
    d = { id: ev.pointerId, x: ev.clientX, on: false }; R.el.classList.add('pull');
  });
  e.addEventListener('pointermove', go);
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(t, end);
  e.addEventListener('contextmenu', ev => ev.preventDefault());
  e.addEventListener('keydown', ev => { const s = { ArrowLeft: 24, ArrowRight: -24 }[ev.key]; if (s) { ev.preventDefault(); toWidth(widthNow() + s, begin()); save(); } });
}
/* a swipe on the heading goes to the next or the sheet before (RGH-06) */
function swipe(h) {
  let x = null;
  h.addEventListener('pointerdown', ev => { x = ev.clientX; });
  h.addEventListener('pointerup', ev => { if (x === null) return; const dx = ev.clientX - x; x = null; if (Math.abs(dx) > 44) ROUGH.act(dx < 0 ? 'next' : 'prev'); });
  h.addEventListener('pointercancel', () => { x = null; });
}
window.ROUGH = ROUGH;
