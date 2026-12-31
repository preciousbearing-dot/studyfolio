/* The renderer: turns a document into DOM, and finds where the cursor is by measuring that DOM.
   One caret element exists for the whole page, so two carets cannot be drawn. Everything is positioned from the blue-line
   grid: the text baseline of a note sits ON the rule (ink on top of the line, never struck through). */
import { slotNames, INK_NAMES, BRACKET_PAIRS, isLetter, needSlots, MATRIX_OPEN, tableCell } from './registry.js';
import { isFree, locate, cursorAt } from './doc.js';
import { refKey } from './rows.js';
import { longPlaces } from './table.js';
import { drawFigure } from './figdraw.js';

/* the page (spec section 4): 600 wide; the margin column 0–60 (numbers, stage S3), the red line at 60,
   writing from 68 to 586 (WRITE_R), 14 before the paper's edge */
export const PITCH = 32, RULE = 30.8, TOP = 96, MARGIN_X = 68, PAGE_W = 600, WRITE_R = 586;
/* the margin's numbers end at NUM_R, 4 before the red line, and are at most NUM_W wide (engine.css .mnum) */
const NUM_R = 56, NUM_W = 52;
const SHOW = { '-': '−', '*': '×' };
/* signs that sit between two things get a little air on both sides (not when they only sign a number, as in −3) */
const SPACED = new Set('+-−*×÷=<>≤≥≠±≈'.split(''));
const isOp = n => !!n && n.type === 'char' && n.mode !== 'text' && SPACED.has(n.v);

const el = (tag, cls, attrs) => { const e = document.createElement(tag); if (cls) e.className = cls; if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

/* function names (sin, log, lim, ...): a little air after the name when its argument follows straight on (log₂ 8, spec MATH-10) */
const FN_WORDS = ['cosec', 'sin', 'cos', 'tan', 'sec', 'cot', 'log', 'lim', 'ln'];
const mathLetter = n => !!n && n.type === 'char' && n.mode !== 'text' && isLetter(n.v);
function fnEnds(row) {
  const ends = new Set();
  for (let i = 0; i < row.length; i++) {
    if (!mathLetter(row[i]) || mathLetter(row[i - 1])) continue;
    let j = i; while (mathLetter(row[j])) j++;
    const word = row.slice(i, j).map(n => n.v).join(''), next = row[j];
    if (FN_WORDS.includes(word) && next && next.type !== 'space' && !(next.type === 'char' && (next.v === ' ' || SPACED.has(next.v))) && next.type !== 'paren') ends.add(j - 1);
    i = j - 1;
  }
  return ends;
}
function rowEl(row, ref, depth) {
  const r = el('span', 'row', { 'data-ref': refKey(ref) });
  r.appendChild(el('i', 'pr'));
  if (!row.length) r.classList.add('empty');
  const fn = fnEnds(row);
  row.forEach((n, i) => {
    const e = nodeEl(n, depth);
    if (isOp(n) && (n.v === '=' || (i > 0 && !isOp(row[i - 1]) && row[i - 1].type !== 'space'))) e.classList.add('op');
    if (fn.has(i)) e.classList.add('fnw');
    r.appendChild(e);
  });
  return r;
}
function slot(cls, n, name, depth) { const s = el('span', cls); s.appendChild(rowEl(n[name], { owner: n.id, slot: name }, depth)); return s; }

function baseEl(n, depth) {
  const d = depth + 1;
  switch (n.type) {
    case 'char': return el('span', n.mode === 'text' ? 'c t' : 'c', null);
    case 'space': return el('span', 'sp');
    case 'gap': return el('span', 'gap');
    case 'tex': return el('span', 'tx');
    case 'frac': {
      if (n.form === 'slanted') {
        const e = el('span', 'sl'); e.append(slot('nu', n, 'num', d), el('span', 'sg'), slot('de', n, 'den', d)); return e;
      }
      const e = el('span', 'fr'); e.append(slot('nu', n, 'num', d), el('span', 'bar'), slot('de', n, 'den', d)); return e;
    }
    case 'mixed': {
      const e = el('span', 'mx'), s = el('span', 'sl');
      s.append(slot('nu', n, 'num', d), el('span', 'sg'), slot('de', n, 'den', d));
      e.append(slot('wh', n, 'whole', depth), s); return e;
    }
    case 'root': {
      const e = el('span', 'rt');
      if (n.index) e.appendChild(slot('ix', n, 'index', d));
      const sign = el('span', 'rs'); sign.innerHTML = '<svg viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0.6 12 L3 10.6 L6 19 L9.4 1.2" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
      e.append(sign, slot('rd', n, 'rad', depth));
      return e;
    }
    case 'paren': {
      /* the marks come from a fixed list (MATH-11), never from the page's data as markup */
      const o = BRACKET_PAIRS[n.open] === n.close ? n.open : '(', q = BRACKET_PAIRS[o];
      const e = el('span', 'pa'); e.append(el('span', 'pl', { 'data-m': o }), slot('pb', n, 'body', depth), el('span', 'pq', { 'data-m': q })); return e;
    }
    /* a matrix (MATH-16): a grid of cells between tall brackets that stretch with it; the marks come from a fixed list */
    case 'matrix': {
      const o = MATRIX_OPEN[n.open] ? n.open : '(', e = el('span', 'mtx');
      const grid = el('span', 'mg mg-c' + (n.cols >= 1 && n.cols <= 3 ? n.cols : 2));
      for (const c of needSlots(n)) grid.appendChild(slot('mc', n, c, d));
      e.append(bracket(o, 'mo'), grid, bracket(MATRIX_OPEN[o], 'mq'));
      return e;
    }
    /* a working table (TAB): rows of boxes; its lines are drawn once the boxes are measured (tableRows) */
    case 'table': {
      const long = n.kind === 'longdiv', at = long ? longPlaces(n) : null, e = el('span', 'tb tb-' + (long || n.kind === 'ladder' ? n.kind : 'grid') + (at ? ' dg' : ''));
      for (let r = 0; r < n.rows; r++) {
        const tr = el('span', 'tr');
        for (let c = 0; c < n.cols; c++) {
          const name = tableCell(r, c), td = n[name] === undefined ? el('span', 'td no') : slot('td', n, name, depth);
          td.dataset.c = c;
          if (at) for (const x of td.querySelectorAll('.c')) { if (x.textContent === '.') x.classList.add('pt'); else if (x.textContent === '−') x.classList.add('sg1'); }
          if (at && at.at[name]) td.style.marginLeft = (at.at[name] * DIGIT).toFixed(2) + 'em';
          tr.appendChild(td);
        }
        tr.appendChild(el('i', 'pr'));                /* the row's baseline, whatever its boxes hold */
        e.appendChild(tr);
      }
      if (at) e.dataset.w = at.cols;
      return e;
    }
    /* a figure (FIG): drawn once it is on the page and can be measured (figures) */
    case 'figure': { const e = el('span', 'fg'); e._n = n; return e; }
    /* a mark over letters: vector arrow, line segment bar or arc */
    case 'accent': {
      const e = el('span', 'ac ac-' + (['vec', 'seg', 'arc'].includes(n.mark) ? n.mark : 'vec'));
      const m = el('span', 'am');
      if (n.mark === 'arc') m.innerHTML = '<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d="M1 9 Q50 -7 99 9" fill="none" stroke="currentColor" stroke-width="1.3" vector-effect="non-scaling-stroke"/></svg>';
      e.append(m, slot('ab', n, 'body', depth)); return e;
    }
    /* lim with what x approaches under it; Σ and Π with their limits under and over (MATH-17). The name stands on the line */
    case 'bigop': {
      const e = el('span', 'bo bo-' + (n.op === 'sum' || n.op === 'prod' ? n.op : 'lim'));
      if (n.over !== undefined) e.appendChild(slot('bv', n, 'over', d));
      e.appendChild(el('span', 'bn', { 'data-m': n.op === 'sum' ? 'Σ' : n.op === 'prod' ? 'Π' : 'lim' }));
      e.appendChild(slot('bu', n, 'under', d));
      return e;
    }
  }
  return el('span', 'c');
}
/* a tall bracket drawn as a line that stretches with what it holds */
const BRACKET_PATH = { '(': 'M8 0.5 C1.5 5 1.5 15 8 19.5', ')': 'M2 0.5 C8.5 5 8.5 15 2 19.5', '[': 'M8 0.5 H3.5 V19.5 H8', ']': 'M2 0.5 H6.5 V19.5 H2', '|': 'M5 0.5 V19.5' };
function bracket(m, cls) {
  const b = el('span', 'mb ' + cls);
  b.innerHTML = `<svg viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="${BRACKET_PATH[m] || BRACKET_PATH['(']}" fill="none" stroke="currentColor" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>`;
  return b;
}
/* written in another ink than the one around it (spec NOTE-18): a known name only, as a class */
function inked(e, n) { if (INK_NAMES.includes(n.ink)) { e.classList.add('ink-' + n.ink); e.setAttribute('data-ink', n.ink); } return e; }
function nodeEl(n, depth) {
  const b = baseEl(n, depth);
  /* a typed space is a no-break space on the page: a plain one at the end of a note is swallowed until the next word */
  if (n.type === 'char') b.textContent = n.v === ' ' ? '\u00a0' : SHOW[n.v] || n.v;
  else if (n.type === 'tex') b.textContent = n.src || '';
  else if (n.type === 'gap') b.textContent = '□';
  const hasSup = n.sup !== undefined, hasSub = n.sub !== undefined;
  if (!hasSup && !hasSub) { b.setAttribute('data-id', n.id); b.setAttribute('data-t', n.type); return inked(b, n); }
  const w = inked(el('span', 'nw', { 'data-id': n.id, 'data-t': n.type }), n);
  w.appendChild(b);
  const d = depth + 1;
  if (hasSup && hasSub) {
    const s = el('span', 'sc'); s.append(slot('su', n, 'sup', d), slot('sb', n, 'sub', d)); w.appendChild(s);
  } else w.appendChild(slot(hasSup ? 'su only' : 'sb only', n, hasSup ? 'sup' : 'sub', d));
  return w;
}

/* A structure wider than the whole writing line (a fraction with a 70-digit numerator) cannot wrap inside itself, so it is
   drawn smaller until it fits, but never below 70% (spec EDGE-10). A long expression of several parts wraps between them
   instead (nb2.js). Measured before the fraction bars are placed, set as a font size so everything inside scales with it. */
const DIGIT = 0.66;   /* a digit's column in a long division, in em (engine.css .dg) */
const FIT_MIN = 0.7, WIDE = new Set(['frac', 'mixed', 'root', 'paren', 'matrix', 'bigop', 'table']);
function fitWide(dom, b, k) {
  const root = dom.querySelector(':scope > .row'); if (!root) return;
  const cs = getComputedStyle(dom), avail = WRITE_R - b.x - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  for (const kid of root.children) {
    if (!kid.dataset.id || !WIDE.has(kid.dataset.t)) continue;
    let w = kid.getBoundingClientRect().width / k; if (!(w > avail)) continue;
    let s = Math.max(FIT_MIN, avail / w);
    kid.style.fontSize = s.toFixed(3) + 'em';
    w = kid.getBoundingClientRect().width / k;                /* borders and gaps do not shrink: one correction */
    if (w > avail && s > FIT_MIN) { s = Math.max(FIT_MIN, s * avail / w); kid.style.fontSize = s.toFixed(3) + 'em'; }
    kid.dataset.fit = s.toFixed(3);
  }
}
/* The same four steps for many notes at once (a page opening, spec PERF-03): each step reads every note before it writes any,
   so the browser lays the page out a handful of times, not four times a note. list: [[block, dom], ...]. The results are
   the same as fitting, settling, placing and marking one note at a time: notes are placed on their own and never affect each other. */
function fitWideAll(list, k) {
  const wide = [];
  for (const [b, dom] of list) {
    const root = dom.querySelector(':scope > .row'); if (!root) continue;
    for (const kid of root.children) if (kid.dataset.id && WIDE.has(kid.dataset.t)) { wide.push([b, dom]); break; }
  }
  for (const [b, dom] of wide) fitWide(dom, b, k);            /* rare: only notes holding a fraction, root or bracket */
}
/* Put each stacked fraction's bar just above the rule and its denominator just below it. Outer first, because an inner
   fraction sits inside an outer one that has already moved. vertical-align (not a transform) so the line box grows with it. */
function settleAll(list, k) {
  const fr = list.map(([, dom]) => [...dom.querySelectorAll('.fr')]);
  let most = 0; for (const a of fr) most = Math.max(most, a.length);
  /* outer first: round i handles each note's i-th fraction, after every earlier one has moved */
  for (let i = 0; i < most; i++) {
    const now = [];
    for (const a of fr) if (a[i]) { a[i].style.verticalAlign = '0px'; now.push(a[i]); }
    const got = now.map(f => {
      const probe = f.parentElement.querySelector(':scope > .pr'), de = f.querySelector(':scope > .de');
      return [probe.getBoundingClientRect().top, de.getBoundingClientRect().top, parseFloat(getComputedStyle(f).fontSize)];
    });
    now.forEach((f, j) => { const [B, T, fs] = got[j]; f.style.verticalAlign = ((T - B) / k + fs * 0.14).toFixed(2) + 'px'; });
  }
}
/* Working tables. First each column is made as wide as its widest box (in em, so a table drawn smaller to fit keeps its shape). */
function tableCols(dom, k) {
  for (const tb of dom.querySelectorAll('.tb')) {
    const fs = parseFloat(getComputedStyle(tb).fontSize) * k || 1, most = [];
    const tds = [...tb.querySelectorAll(':scope > .tr > .td')], w = tds.map(td => td.getBoundingClientRect().width / fs + (parseFloat(td.style.marginLeft) || 0));
    tds.forEach((td, i) => { most[td.dataset.c] = Math.max(most[td.dataset.c] || 0, w[i]); });
    if (tb.dataset.w) most[1] = Math.max(most[1], tb.dataset.w * DIGIT);
    tds.forEach(td => { const m = parseFloat(td.style.marginLeft) || 0; if (tb.classList.contains('tb-longdiv') && td.dataset.c === '1') td.style.marginRight = Math.max(0, most[1] - w[tds.indexOf(td)]).toFixed(3) + 'em'; else td.style.minWidth = (most[td.dataset.c] - m).toFixed(3) + 'em'; });
  }
}
/* Then every row stands on a blue line of its own, taking as many lines as its tallest box needs, and the table's own lines are
   drawn between the blue lines: 8 under the writing. Inner structures have settled by then (settleAll). */
const FOOT = 8;
function tableRows(dom, k) {
  for (const tb of dom.querySelectorAll('.tb')) {
    const trs = [...tb.querySelectorAll(':scope > .tr')];
    for (const tr of trs) { tr.style.paddingTop = '0px'; tr.style.height = 'auto'; }
    const got = trs.map(tr => {
      const r = tr.getBoundingClientRect(), p = tr.querySelector(':scope > .pr'), b = p.getBoundingClientRect().top;
      return [(b - r.top) / k, (r.bottom - b) / k];
    });
    trs.forEach((tr, i) => {
      const [up, down] = got[i], a = Math.max(1, Math.ceil((up + FOOT - 4) / PITCH)), z = Math.max(0, Math.ceil((down - FOOT - 6) / PITCH));
      tr.style.paddingTop = (a * PITCH - FOOT - up).toFixed(2) + 'px'; tr.style.height = (a + z) * PITCH + 'px';
    });
    tb.querySelectorAll(':scope > .tl').forEach(e => e.remove());
    const o = tb.getBoundingClientRect(), at = trs.map(tr => { const r = tr.getBoundingClientRect(); return { t: (r.top - o.top) / k, b: (r.bottom - o.top) / k, x: [...tr.querySelectorAll(':scope > .td')].map(td => { const q = td.getBoundingClientRect(); return [(q.left - o.left) / k, (q.right - o.left) / k]; }) }; });
    const W = o.width / k, H = at[at.length - 1].b, line = (x, y, w, h) => { const e = el('i', 'tl'); e.style.cssText = `left:${x.toFixed(2)}px;top:${y.toFixed(2)}px;width:${w.toFixed(2)}px;height:${h.toFixed(2)}px`; tb.appendChild(e); };
    if (tb.classList.contains('tb-grid')) {
      line(0, 0, W, 1.3); for (const r of at) line(0, r.b - 0.65, W, 1.3);
      line(0, 0, 1.3, H); for (const [, r] of at[0].x) line(r - 0.65, 0, 1.3, H + 0.6);
    } else if (tb.classList.contains('tb-ladder')) {
      const x = at[0].x[0][1]; line(x - 0.7, 4, 1.4, H - 4);
      for (const r of at) line(x, r.b - 0.65, W - x, 1.3);
    } else if (at.length > 1) {
      const x = at[1].x[0][1], w = W - x, bow = el('i', 'tl bow'), y = at[1].t + 3;
      bow.style.cssText = `left:${(x - 3).toFixed(2)}px;top:${y.toFixed(2)}px;width:9px;height:${(at[1].b - at[1].t - 6).toFixed(2)}px`;
      bow.innerHTML = '<svg viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M2.5 19.4 C9.5 14 9.5 5 3 0.7" fill="none" stroke="currentColor" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>';
      tb.appendChild(bow); line(x, y, w, 1.4);
      /* a line under each product, as wide as the numbers it is taken from */
      for (let i = 2; i < at.length; i += 2) if (at[i + 1]) { const l = Math.min(at[i].x[1][0], at[i + 1].x[1][0]), r = Math.max(at[i].x[1][1], at[i + 1].x[1][1]); line(l - 2, at[i].b - 0.65, r - l + 4, 1.3); }
    }
  }
}
/* Where a note's underline goes: just under the blue line of its lowest baseline (a denominator or subscript counts),
   so it sits under the writing, not under the font's empty descent. The box is kept below it, so the line is inside. */
function marksAll(list, k) {
  const got = list.map(([, dom]) => {
    const top = dom.getBoundingClientRect().top, h = dom.offsetHeight;
    let low = 0;
    for (const p of dom.querySelectorAll('.pr')) if (!p.closest('.fg')) low = Math.max(low, (p.getBoundingClientRect().top - top) / k);
    for (const g of dom.querySelectorAll('.fg')) low = Math.max(low, (g.getBoundingClientRect().bottom - top) / k - 8);      /* under a figure, not through it */
    return [low, h, parseFloat(getComputedStyle(dom).fontSize) || 18];
  });
  list.forEach(([, dom], j) => {
    const [low, h, fs] = got[j], ul = low + fs * 0.2;
    dom.style.setProperty('--ul', ul.toFixed(1) + 'px');
    dom.style.setProperty('--bb', (-Math.max(4, ul + 5 - h)).toFixed(1) + 'px');
  });
}
/* the same note, only on another line: everything the drawing is made from is the same object (blocks are immutable) */
const movedOnly = (a, b) => a.y !== b.y && a.x === b.x && a.row === b.row && a.look === b.look && Object.keys(a).length === Object.keys(b).length
  && Object.keys(a).every(key => key === 'y' || a[key] === b[key]);
/* a note's look as classes (the names are checked when a page is read; anything else is ignored here too) */
const LOOK_CLASS = { box: 'lk-box', under: 'lk-under' };
const SAFE_NAME = /^[a-z]{1,12}$/;
function lookClasses(l) {
  if (!l) return '';
  let c = '';
  for (const k in LOOK_CLASS) if (l[k] === true) c += ' ' + LOOK_CLASS[k];
  if (SAFE_NAME.test(l.hl || '')) c += ' hl-' + l.hl;
  if (SAFE_NAME.test(l.ink || '')) c += ' ink-' + l.ink;
  if (l.box === true && INK_NAMES.includes(l.boxInk)) c += ' bx-' + l.boxInk;      /* a box or underline in its own colour (NOTE-15) */
  if (l.under === true && INK_NAMES.includes(l.underInk)) c += ' ul-' + l.underInk;
  return c;
}
export function createRenderer(page) {
  const cache = new Map();   /* block id -> { block, el } */
  const caret = el('div', 'caret'); caret.id = 'caret'; page.appendChild(caret);
  const R = { page, caret, stats: { renders: 0, blocksBuilt: 0 } };
  /* The page may be drawn scaled (the notebook fits a 360 px page to the phone's width). Measurements come in screen pixels;
     positions are set in page pixels. k converts: page px = screen px / k. */
  let k = 1;
  const scale = () => { const w = page.offsetWidth; k = w ? (page.getBoundingClientRect().width / w) || 1 : 1; return k; };
  R.scale = () => scale();   /* measured now: a zoom since the last drawing changes it (B-17: a zoomed tap landed elsewhere) */

  /* top: baseline on the rule of the row that starts at b.y. All the notes in list at once: every write, then every read.
     A note drawn again is measured where it stood (dom._at): while he writes it is right there already, nothing is moved, and
     the page is laid out once for a key instead of twice (PERF-01) */
  function placeAll(list) {
    for (const [b, dom] of list) {
      dom.style.left = b.x + 'px'; dom.style.top = (dom._at || 0) + 'px';
      /* a box (and the outline of the note being written) keeps 2 clear of the red margin line at 60 (59.3 to 61.3) */
      dom.style.setProperty('--bl', Math.max(1, Math.min(7, b.x - 66)) + 'px');
    }
    const pr = page.getBoundingClientRect();
    const base = list.map(([, dom]) => (dom.querySelector('.pr').getBoundingClientRect().top - pr.top) / k - (dom._at || 0));
    list.forEach(([b, dom], j) => { const top = b.y + RULE - base[j]; if (!dom._at || Math.abs(top - dom._at) > 0.03) dom.style.top = top.toFixed(2) + 'px'; });
  }
  /* figures: how one is being worked on is R.fig ({ id, part, draft, ... }, see figdraw.js), set through R.figure */
  const tools = { node: n => nodeEl(n, 1), settle: e => settleAll([[null, e]], k) };
  function figureEl(fg, b) {
    const cs = getComputedStyle(fg.closest('.blk'));
    drawFigure(fg, fg._n, { k, room: WRITE_R - b.x - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0), low: R.low, st: fg._st = R.fig && R.fig.id === fg._n.id ? R.fig : null, tools });
  }
  /* one figure drawn as it is now being worked on, and nothing else on the page: at every step of a drag (FIG-11) */
  R.figure = function (st) { R.fig = st; scale(); return figSync(); };
  /* graphs drawn before the reader of their equations was here (graphdraw.js) */
  R.late = function () { scale(); for (const fg of page.querySelectorAll('.fg')) { const dom = fg.closest('.blk'), c = fg._st === 'wait' && dom && cache.get(dom.dataset.b); if (c && c.block) { figureEl(fg, c.block); dom.querySelectorAll(':scope > .ih').forEach(e => e.remove()); } } };
  let figWas = null;
  function figSync() {
    const was = figWas, st = R.fig || null; if (was === st) return false; figWas = st;
    for (const id of new Set([was && was.id, st && st.id])) {
      const fg = id && page.querySelector(`.fg[data-id="${id}"]`), dom = fg && fg.closest('.blk'), c = dom && cache.get(dom.dataset.b), mine = st && st.id === id ? st : null;
      if (c && c.block && fg._st !== mine) { figureEl(fg, c.block); dom.querySelectorAll(':scope > .ih').forEach(e => e.remove()); }
    }
    return true;
  }
  function lay(list) {
    for (const [b, dom] of list) for (const fg of dom.querySelectorAll('.fg')) figureEl(fg, b);
    const tab = list.filter(([, dom]) => dom.querySelector('.tb'));
    for (const [, dom] of tab) tableCols(dom, k);
    fitWideAll(list, k); settleAll(list, k); for (const [, dom] of tab) tableRows(dom, k);
    placeAll(list); marksAll(list, k);
  }
  /* the numbers in the margin (spec NUM-01..07): right-aligned against the red line, standing on their lines as the writing
     does; a number too wide for the column (a long Roman numeral) is drawn smaller. items: [{ y, text, ink, cls }] */
  const nums = el('div', 'nums');
  R.nums = function (items) {
    scale();
    const cs = getComputedStyle(page), key = JSON.stringify(items) + '|' + cs.fontSize + '|' + cs.fontFamily + '|' + k.toFixed(4);
    if (!nums.isConnected) { page.appendChild(nums); nums._key = null; }
    if (nums._key === key) return;
    nums._key = key; nums.textContent = '';
    const pr = page.getBoundingClientRect();
    for (const it of items) {
      const d = el('div', 'mnum' + (it.cls ? ' ' + it.cls : '') + (INK_NAMES.includes(it.ink) ? ' ink-' + it.ink : ''), { 'data-y': String(it.y) });
      const t = el('span', 'mt'); t.appendChild(el('i', 'pr')); t.appendChild(document.createTextNode(it.text));
      d.appendChild(t); nums.appendChild(d);
      const w = t.getBoundingClientRect().width / k;
      if (w > NUM_W) t.style.fontSize = Math.max(0.55, NUM_W / w).toFixed(3) + 'em';
      const base = (t.querySelector('.pr').getBoundingClientRect().top - pr.top) / k - (parseFloat(d.style.top) || 0);
      d.style.top = (it.y + RULE - base).toFixed(2) + 'px';
    }
  };
  /* the caret in the margin, after the mark on line y (or where its first character will stand) */
  R.caretMargin = function (y) {
    scale();
    const d = nums.querySelector(`.mnum[data-y="${y}"] .mt`), pr = page.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(d || page).fontSize) || 18;
    const x = d && d.textContent ? (d.getBoundingClientRect().right - pr.left) / k + 1 : NUM_R - 2;
    R.lastX = x;
    showCaret(x, y + RULE - fs * 0.82, fs * 1.1, false);
  };
  R.reset = function () { for (const [, c] of cache) c.el.remove(); cache.clear(); flagged = new Set(); lit = []; };
  R.invalidate = function () { for (const [, c] of cache) c.block = null; };
  /* only the notes holding an empty slot (drawn differently while typing, engine.css): drawn again when the keys open or close */
  R.invalidateEmpty = function () { for (const [, c] of cache) if (c.el.querySelector('.row.empty')) c.block = null; };
  R.render = function (doc, cursor, sel) {
    R.stats.renders++; scale();
    const live = new Set(doc.order), fresh = [];
    for (const [id, c] of cache) if (!live.has(id)) { c.el.remove(); cache.delete(id); }
    for (const id of doc.order) {
      const b = doc.blocks[id]; let c = cache.get(id);
      /* moved down or up only (a push, NOTE-04): the drawing is kept and moved by the same amount, not built again (PERF-03) */
      if (c && c.block && c.block !== b && movedOnly(c.block, b)) {
        c.el.style.top = ((parseFloat(c.el.style.top) || 0) + b.y - c.block.y).toFixed(2) + 'px'; c.block = b; continue;
      }
      if (!c || c.block !== b) {
        const dom = el('div', 'blk' + lookClasses(b.look), { 'data-b': id });
        dom.appendChild(rowEl(b.row, 'root', 0));
        if (c) { if (c.block) dom._at = +((parseFloat(c.el.style.top) || 0) + b.y - c.block.y).toFixed(2); c.el.replaceWith(dom); } else page.appendChild(dom);
        R.stats.blocksBuilt++;
        c = { block: b, el: dom }; cache.set(id, c); fresh.push([b, dom]);
      }
    }
    if (fresh.length) lay(fresh);
    figSync();
    R.mark(doc, cursor, sel);
  };
  /* active slot fill and selection, then the caret. Only the notes that are or were marked are touched (a page of 500 notes
     is not walked at every key, spec PERF-02) */
  let flagged = new Set(), lit = [];
  R.mark = function (doc, cursor, sel) {
    scale();
    for (const e of lit) e.classList.remove('on', 'selected');
    lit = [];
    const want = new Set();
    if (cursor && typeof cursor.block === 'string') want.add(cursor.block);
    if (R.pick) want.add(R.pick);
    if (R.picked) want.add(R.picked.id);
    /* the dashed outline: only once a note has something in it, and only on the note being written; a picked note is outlined solid */
    for (const id of new Set([...flagged, ...want])) {
      const c = cache.get(id); if (!c) continue;
      const b = doc.blocks[id]; c.el.classList.toggle('act', !!cursor && cursor.block === id && !!b && b.row.length > 0); c.el.classList.toggle('pick', R.pick === id);
      c.el.classList.toggle('cur', !!cursor && !isFree(cursor) && cursor.block === id);   /* empty slots show only here (MATH-12) */
      c.el.classList.toggle('mk-box', !!R.picked && R.picked.id === id && R.picked.part === 'box');      /* one line picked for its colour */
      c.el.classList.toggle('mk-under', !!R.picked && R.picked.id === id && R.picked.part === 'under');
    }
    flagged = want;
    if (isFree(cursor)) return R.caretFree(cursor);
    const loc = locate(doc, cursor); if (!loc) return;
    const dom = cache.get(loc.block.id).el;
    const rowDom = dom.querySelector(`[data-ref="${refKey(loc.ref)}"]`);
    if (loc.ref !== 'root' && rowDom) { rowDom.parentElement.classList.add('on'); lit.push(rowDom.parentElement); }
    if (sel && cache.has(sel.block)) {
      const sd = cache.get(sel.block).el.querySelector(`[data-ref="${refKey(sel.row)}"]`);
      if (sd) {
        const kids = [...sd.children].filter(c => c.dataset.id);
        const at = id => id === null ? 0 : kids.findIndex(c => c.dataset.id === id) + 1;
        const i = at(sel.a), j = at(sel.b);
        kids.slice(Math.min(i, j), Math.max(i, j)).forEach(c => { c.classList.add('selected'); lit.push(c); });
      }
    }
    /* a figure being filled in: the cursor stands in its value, not beside it */
    const fg = R.fig && dom.querySelector(`.fg[data-id="${R.fig.id}"]`), box = fg && fg._g && fg._g.box;
    if (fg) {
      caret.classList.toggle('off', !box); if (box) { const p = page.getBoundingClientRect(), l = fg.querySelector('.fl.fon'), r = (l || fg).getBoundingClientRect(), pr = l.querySelector('.pr').getBoundingClientRect(), fs = parseFloat(getComputedStyle(l).fontSize); return showCaret(((l.classList.contains('fask') ? r.left - 3 * k : r.right + 0.5 * k) - p.left) / k, (pr.top - p.top) / k - fs * 0.82, fs * 1.1, false); }
      return;
    }
    R.caretAt(rowDom, loc);
  };
  R.caretFree = function (c) {
    R.lastX = c.x;
    const fs = 18; showCaret(c.x + 4, c.y + RULE - fs * 0.82, fs * 1.1, true);   /* where the first character will stand (a note's padding) */
  };
  R.caretAt = function (rowDom, loc) {
    const pr = page.getBoundingClientRect();
    const probe = rowDom.querySelector(':scope > .pr'); const B = (probe.getBoundingClientRect().top - pr.top) / k;
    const fs = parseFloat(getComputedStyle(rowDom).fontSize);
    let x;
    if (loc.idx === 0) { const r = rowDom.classList.contains('empty') ? rowDom.getBoundingClientRect() : probe.getBoundingClientRect(); x = (r.left - pr.left) / k + (rowDom.classList.contains('empty') ? 2 : 0); }
    else { const n = rowDom.querySelector(`:scope > [data-id="${loc.row[loc.idx - 1].id}"]`); x = (n.getBoundingClientRect().right - pr.left) / k; }
    R.lastX = x;
    showCaret(x, B - fs * 0.82, fs * 1.1, false);
  };
  function showCaret(x, y, h, free) {
    caret.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; caret.style.height = h.toFixed(1) + 'px';
    caret.classList.toggle('free', free); caret.classList.remove('off');
    caret.classList.toggle('crt2');      /* the blink begins anew, so the caret is seen while he writes: the same blink under its other name (engine.css, calc.css), which costs no measuring of the page */
  }
  /* a tap: which cursor does it mean? returns a cursor or null (null = empty page space) */
  R.hit = function (target, clientX, clientY) {
    /* in a working table, beside or between what is written: the nearest box, at the nearer end of what is in it */
    const tb = target.closest && target.closest('.tb'), inBox = tb && target.closest('.row[data-ref]');
    if (tb && !(inBox && tb.contains(inBox) && inBox !== tb && target.closest('.c,.fr,.sl,.mx,.rt,.pa,.mtx,.ac,.bo,.nw'))) {
      let best = null, bd = Infinity;
      for (const td of tb.querySelectorAll(':scope > .tr > .td:not(.no)')) {
        const r = td.getBoundingClientRect(), h = td.parentElement.getBoundingClientRect(), y = clientY ?? h.top;
        const d = Math.hypot(Math.max(r.left - clientX, 0, clientX - r.right), 3 * Math.max(h.top - y, 0, y - h.bottom)); if (d < bd) { bd = d; best = td; }
      }
      const row = best && best.querySelector(':scope > .row');
      if (row) {
        const kids = [...row.children].filter(c => c.dataset.id); let i = 0;
        kids.forEach((c, j) => { const r = c.getBoundingClientRect(); if (clientX > r.left + r.width / 2) i = j + 1; });
        const ref = row.dataset.ref, at = ref.lastIndexOf(':');
        return { block: tb.closest('.blk').dataset.b, row: { owner: ref.slice(0, at), slot: ref.slice(at + 1) }, after: i ? kids[i - 1].dataset.id : null, hint: i };
      }
    }
    const n = target.closest && target.closest('[data-id]');
    const blk = target.closest && target.closest('.blk');
    if (!blk) return null;
    const rowDom = target.closest('.row[data-ref]');
    const parse = s => { if (s === 'root') return 'root'; const i = s.lastIndexOf(':'); return { owner: s.slice(0, i), slot: s.slice(i + 1) }; };
    /* innermost node under the finger, else the row itself */
    const inRow = n && n.parentElement && n.parentElement.closest('.row[data-ref]');
    if (n && inRow) {
      const r = n.getBoundingClientRect(); const kids = [...inRow.children].filter(c => c.dataset.id); const k = kids.indexOf(n);
      const after = clientX < r.left + r.width / 2 ? (k > 0 ? kids[k - 1].dataset.id : null) : n.dataset.id;
      return { block: blk.dataset.b, row: parse(inRow.dataset.ref), after, hint: after === null ? 0 : kids.findIndex(c => c.dataset.id === after) + 1 };
    }
    if (rowDom) return { block: blk.dataset.b, row: parse(rowDom.dataset.ref), after: null, hint: 0 };
    return null;
  };
  /* geometry for the page cursor (page.js) */
  R.box = function (id) {
    const c = cache.get(id); if (!c) return null; const r = c.el.getBoundingClientRect(), p = page.getBoundingClientRect(); scale();
    return { l: (r.left - p.left) / k, r: (r.right - p.left) / k, t: (r.top - p.top) / k, b: (r.bottom - p.top) / k };
  };
  /* the boxes of many notes at once: the page is measured once, then one read a note */
  R.boxes = function (ids) {
    scale(); const p = page.getBoundingClientRect(), o = {};
    for (const id of ids) {
      const c = cache.get(id); if (!c) continue; const r = c.el.getBoundingClientRect();
      o[id] = { l: (r.left - p.left) / k, r: (r.right - p.left) / k, t: (r.top - p.top) / k, b: (r.bottom - p.top) / k };
    }
    return o;
  };
  /* where a note's writing, box and underline are drawn, in page units (engine.css: the box reaches --bl left, 7 right, 5 up
     and --bb down; the underline's 2-unit line is centred on --ul, from 2 left to 2 right of the writing) */
  R.marks = function (id) {
    const c = cache.get(id); if (!c) return null; const d = c.el;
    const l = d.offsetLeft, t = d.offsetTop, w = d.offsetWidth, h = d.offsetHeight, v = n => parseFloat(d.style.getPropertyValue(n));
    const bl = v('--bl'), bb = v('--bb'), ul = v('--ul');
    return {
      text: { l, r: l + w, t, b: t + h },
      box: { l: l - (Number.isFinite(bl) ? bl : 7), r: l + w + 7, t: t - 5, b: t + h - (Number.isFinite(bb) ? bb : -4) },
      under: Number.isFinite(ul) ? { l: l - 2, r: l + w + 2, y: t + ul } : null,
    };
  };
  R.ctx = function (doc) {
    return {
      box: id => R.box(id), caretX: () => R.lastX || 0,
      enter(id, where) {
        const b = doc.blocks[id];
        if (where === 'start') return cursorAt(id, 'root', b.row, 0);
        if (where === 'end') return cursorAt(id, 'root', b.row, b.row.length);
        const c = cache.get(id); const pr = page.getBoundingClientRect();
        const root = c.el.querySelector(':scope > .row'); const kids = [...root.children].filter(k => k.dataset.id);
        let best = 0, bd = Math.abs((root.getBoundingClientRect().left - pr.left) / k - where.x);
        kids.forEach((kid, i) => { const d = Math.abs((kid.getBoundingClientRect().right - pr.left) / k - where.x); if (d < bd) { bd = d; best = i + 1; } });
        return cursorAt(id, 'root', b.row, best);
      },
    };
  };
  /* dragging a note: only a visual shift while the finger moves; the move itself is one command on release (dx, dy in page px) */
  R.drag = (id, dx, dy) => { const c = cache.get(id); if (c) { c.el.style.transform = `translate(${dx}px,${dy}px)`; c.el.classList.add('dragging'); } };
  R.dragEnd = id => { const c = cache.get(id); if (c) { c.el.style.transform = ''; c.el.classList.remove('dragging'); } };
  return R;
}
