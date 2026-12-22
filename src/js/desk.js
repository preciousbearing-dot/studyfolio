/* The desk (spec tools.md, DESK): a small handle at the side of the page, the toolbar it opens, and the Working tables sheet.
   The handle lies over the page but takes no touch itself (app.css): nb2.js asks at() where a touch began, so a swipe that starts
   on it still turns the page and only a tap opens the toolbar (DESK-03). Held, it can be moved up, down or to the other side
   (DESK-04). A tool is in the toolbar only once it is built, and its code loads when it is first opened (DESK-08). */
const g$ = s => document.querySelector(s);
const svg = d => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = {
  rough: svg('<path d="M7 3h12v18H7l-1.5-1.5L7 18l-1.5-1.5L7 15l-1.5-1.5L7 12l-1.5-1.5L7 9 5.5 7.5 7 6z"/><path d="M11 8h5M11 12h5M11 16h3"/>'),
  calc: svg('<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8.5 7.500h7M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 16.500h.01M12 16.500h.01M15.500 16.500h.01"/>'),
  tables: svg('<path d="M9 3v18M3 9h18M3 15h18"/><path d="M13 6h4"/>'),
};
const TOOLS = [['rough', 'Rough'], ['tables', 'Tables'], ['calc', 'Calculate']];
const place0 = () => { const d = DATA.desk; return { side: d && d.side === 'l' ? 'l' : 'r', y: d && Number.isFinite(d.y) ? Math.max(0, Math.min(1, d.y)) : 0.5 }; };
const T = { n: 2, r: 3, c: 3 };            /* the tables sheet's choices, as he left them */
let HELD = null, opened = 0;

const DESK = {
  html() {
    if (S.panel || S.pnav) return '';
    const p = place0();
    const bar = S.desk ? `<button class="dkscrim" data-do="desk" data-arg="close" aria-label="Close the tools"></button><div class="dkbar ${p.side}" role="toolbar" aria-label="Tools">${TOOLS.map(([k, n]) =>
      `<button data-do="desk" data-arg="${k}"${k === 'rough' ? ` aria-pressed="${!!(window.NB2 && NB2.rough.on)}"` : k === 'calc' ? ` aria-pressed="${!!S.calc}"` : ''}>${IC[k]}<span>${n}</span></button>`).join('')}</div>` : '';
    return `<button class="dkh ${p.side}${S.kb ? ' soft' : ''}" data-do="desk" data-arg="toggle" aria-label="Open the tools" aria-expanded="${!!S.desk}"><i></i></button>${bar}`;
  },
  /* the middle of the page that shows, above the keys and clear of its ends */
  place() {
    const h = g$('.dkh'), w = g$('.work'), st = g$('.pgst'); if (!h || !w || !st) return;
    const p = HELD || place0(), o = w.getBoundingClientRect(), r = st.getBoundingClientRect(), half = Math.min(44, r.height / 2);
    const y = Math.max(half, Math.min(r.height - half, r.height * p.y)), left = r.left - o.left, right = o.right - r.right;
    const at = (e, side) => { e.style.left = side === 'l' ? left + 'px' : ''; e.style.right = side === 'l' ? '' : right + 'px'; };
    h.classList.toggle('l', p.side === 'l'); h.classList.toggle('r', p.side !== 'l');
    h.style.top = r.top - o.top + y - 40 + 'px'; at(h, p.side);
    const b = g$('.dkbar'); if (!b) return;
    const bh = b.offsetHeight; b.style.top = r.top - o.top + Math.max(6, Math.min(r.height - bh - 6, y - bh / 2)) + 'px'; at(b, p.side);
  },
  /* does a touch at (x, y) belong to the handle? Its outer 22 px always; the rest only where there is no writing under it */
  at(x, y, target) {
    const h = g$('.dkh'); if (!h || S.desk || NB2.state.armMove) return false;
    const r = h.getBoundingClientRect(); if (y < r.top || y > r.bottom || x < r.left || x > r.right) return false;
    const deep = h.classList.contains('l') ? x - r.left : r.right - x;
    return deep <= 22 || !(target.closest && target.closest('.blk'));
  },
  toggle() { S.desk = !S.desk; opened = S.desk ? Date.now() : 0; if (S.desk) { stopHolds(); NB2.menusOff(); S.bars = false; } render(); },
  close() { S.desk = false; render(); },
  grab() { HELD = place0(); navigator.vibrate && navigator.vibrate(12); g$('.dkh')?.classList.add('held'); },
  move(x, y) {
    const st = g$('.pgst'); if (!HELD || !st) return; const r = st.getBoundingClientRect();
    HELD = { side: x < r.left + r.width / 2 ? 'l' : 'r', y: Math.max(0, Math.min(1, (y - r.top) / r.height)) }; DESK.place();
  },
  drop(cancelled) { const at = HELD; HELD = null; g$('.dkh')?.classList.remove('held'); if (at && !cancelled) { DATA.desk = { side: at.side, y: Math.round(at.y * 1000) / 1000 }; save(); } DESK.place(); },
  async act(a) {
    if (Date.now() - opened < 350) return;                /* the click that follows the tap which opened it, on whatever now lies there */
    if (a === 'toggle') return DESK.toggle();
    if (a === 'close') return DESK.close();
    if (a === 'rough') {
      S.desk = false; render();
      await import('./rough.js');
      if (S.screen !== 'book2') return;
      return NB2.rough.on ? NB2.roughClose() : ROUGH.open();
    }
    if (a === 'calc') {
      S.desk = false; render();
      try { await import('./calc.js'); await CALC.ready; } catch (e) { return NB2.hint('The calculator could not be opened. Close the app and open it again.'); }
      if (S.screen === 'book2') CALC.toggle();
      return;
    }
    if (a === 'tables') { stopHolds(); S.desk = false; S.sheet = 'tables'; return render(); }
    const step = { 'r-': ['r', -1, 1, 12], 'r+': ['r', 1, 1, 12], 'c-': ['c', -1, 1, 6], 'c+': ['c', 1, 1, 6] }[a];
    if (step) { const [k, d, lo, hi] = step; T[k] = Math.max(lo, Math.min(hi, T[k] + d)); return DESK.again(); }
    if (/^n[1-5]$/.test(a)) { T.n = +a[1]; return DESK.again(); }
    if (a === 'ladder' || a === 'longdiv' || a === 'grid') {
      S.sheet = null; render();
      NB2.addTable(a, a === 'ladder' ? { cols: T.n } : a === 'grid' ? { rows: T.r, cols: T.c } : {});
    }
  },
  again() { const s = g$('#app > .sheet'); if (s) s.innerHTML = DESK.tables(); },
  tables() {
    const b = (a, t, l, off) => `<button data-do="desk" data-arg="${a}" aria-label="${l}"${off ? ' disabled' : ''}>${t}</button>`;
    const card = (a, name, text, more = '') => `<div class="dkt"><div><b>${name}</b><p>${text}</p></div><button class="chip on" data-do="desk" data-arg="${a}" aria-label="Add: ${name}">Add</button>${more}</div>`;
    return `<h3>Working tables</h3>`
      + card('ladder', 'LCM and HCF ladder', 'Divide the numbers down, line by line.', `<div class="dkn" role="group" aria-label="How many numbers"><span>Numbers</span>${[1, 2, 3, 4, 5].map(n => `<button class="${n === T.n ? 'on' : ''}" data-do="desk" data-arg="n${n}" aria-pressed="${n === T.n}" aria-label="${n} number${n > 1 ? 's' : ''}">${n}</button>`).join('')}</div>`)
      + card('longdiv', 'Long division', 'Answer on top, each step under the last.')
      + card('grid', 'Plain table', 'Any rows and columns.', `<div class="dkn"><span>Rows</span><i>${b('r-', '−', 'Fewer rows', T.r <= 1)}<b>${T.r}</b>${b('r+', '+', 'More rows', T.r >= 12)}</i><span>Columns</span><i>${b('c-', '−', 'Fewer columns', T.c <= 1)}<b>${T.c}</b>${b('c+', '+', 'More columns', T.c >= 6)}</i></div>`)
      + '<p class="hint">You do the working. ↵ takes you to the next box.</p>';
  },
};
window.DESK = DESK;
