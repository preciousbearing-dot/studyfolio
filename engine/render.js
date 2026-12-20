/* The renderer: turns a document into DOM, and finds where the cursor is by measuring that DOM.
   One caret element exists for the whole page, so two carets cannot be drawn. Everything is positioned from the blue-line
   grid: the text baseline of a note sits ON the rule (ink on top of the line, never struck through). */
import { slotNames, INK_NAMES, BRACKET_PAIRS, isLetter } from './registry.js';
import { isFree, locate, cursorAt } from './doc.js';
import { refKey } from './rows.js';

/* the page (spec section 4): 600 wide; the margin column 0–60 (numbers, stage S3), the red line at 60,
   writing from 68 to 586 (WRITE_R), 14 before the paper's edge */
export const PITCH = 32, RULE = 30.8, TOP = 96, MARGIN_X = 68, PAGE_W = 600, WRITE_R = 586;
/* the margin's numbers end at NUM_R, 4 before the red line, and are at most NUM_W wide (engine.css .mnum) */
const NUM_R = 56, NUM_W = 52;
const SHOW = { '-': '−', '*': '×' };
/* signs that sit between two things get a little air on both sides (not when they only sign a number, as in −3) */
const SPACED = new Set('+-−*×÷=<>≤≥≠±'.split(''));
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
  }
  return el('span', 'c');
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

/* Put each stacked fraction's bar just above the rule and its denominator just below it. Outer first, because an inner
   fraction sits inside an outer one that has already moved. vertical-align (not a transform) so the line box grows with it. */
function settle(root, k) {
  const fr = root.querySelectorAll('.fr');
  for (const f of fr) {
    const row = f.parentElement; const probe = row.querySelector(':scope > .pr');
    const de = f.querySelector(':scope > .de');
    f.style.verticalAlign = '0px';
    const B = probe.getBoundingClientRect().top, T = de.getBoundingClientRect().top;
    const fs = parseFloat(getComputedStyle(f).fontSize);
    const gap = -fs * 0.14;                        /* the bar floats about 4 px above the rule, the denominator hangs below it */
    f.style.verticalAlign = ((T - B) / k - gap).toFixed(2) + 'px';
  }
}

/* A structure wider than the whole writing line (a fraction with a 70-digit numerator) cannot wrap inside itself, so it is
   drawn smaller until it fits, but never below 70% (spec EDGE-10). A long expression of several parts wraps between them
   instead (nb2.js). Measured before the fraction bars are placed, set as a font size so everything inside scales with it. */
const FIT_MIN = 0.7, WIDE = new Set(['frac', 'mixed', 'root', 'paren']);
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
/* Where a note's underline goes: just under the blue line of its lowest baseline (a denominator or subscript counts),
   so it sits under the writing, not under the font's empty descent. The box is kept below it, so the line is inside. */
function marks(dom, k) {
  const top = dom.getBoundingClientRect().top, h = dom.offsetHeight;
  let low = 0;
  for (const p of dom.querySelectorAll('.pr')) low = Math.max(low, (p.getBoundingClientRect().top - top) / k);
  const fs = parseFloat(getComputedStyle(dom).fontSize) || 18;
  const ul = low + fs * 0.2;
  dom.style.setProperty('--ul', ul.toFixed(1) + 'px');
  dom.style.setProperty('--bb', (-Math.max(4, ul + 5 - h)).toFixed(1) + 'px');
}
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

  function place(b, dom) {
    /* top: baseline on the rule of the row that starts at b.y */
    dom.style.left = b.x + 'px'; dom.style.top = '0px';
    /* a box (and the outline of the note being written) keeps 2 clear of the red margin line at 60 (59.3 to 61.3) */
    dom.style.setProperty('--bl', Math.max(1, Math.min(7, b.x - 66)) + 'px');
    const probe = dom.querySelector('.pr'); const pr = page.getBoundingClientRect();
    const base = (probe.getBoundingClientRect().top - pr.top) / k;
    dom.style.top = (b.y + RULE - base).toFixed(2) + 'px';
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
  R.reset = function () { for (const [, c] of cache) c.el.remove(); cache.clear(); };
  R.invalidate = function () { for (const [, c] of cache) c.block = null; };
  R.render = function (doc, cursor, sel) {
    R.stats.renders++; scale();
    const live = new Set(doc.order);
    for (const [id, c] of cache) if (!live.has(id)) { c.el.remove(); cache.delete(id); }
    for (const id of doc.order) {
      const b = doc.blocks[id]; let c = cache.get(id);
      if (!c || c.block !== b) {
        const dom = el('div', 'blk' + lookClasses(b.look), { 'data-b': id });
        dom.appendChild(rowEl(b.row, 'root', 0));
        if (c) c.el.replaceWith(dom); else page.appendChild(dom);
        R.stats.blocksBuilt++;
        fitWide(dom, b, k); settle(dom, k); place(b, dom); marks(dom, k);
        c = { block: b, el: dom }; cache.set(id, c);
      }
    }
    R.mark(doc, cursor, sel);
  };
  /* active slot fill and selection, then the caret */
  R.mark = function (doc, cursor, sel) {
    scale();
    page.querySelectorAll('.on,.selected').forEach(e => e.classList.remove('on', 'selected'));
    /* the dashed outline: only once a note has something in it, and only on the note being written; a picked note is outlined solid */
    for (const [id, c] of cache) {
      const b = doc.blocks[id]; c.el.classList.toggle('act', !!cursor && cursor.block === id && !!b && b.row.length > 0); c.el.classList.toggle('pick', R.pick === id);
      c.el.classList.toggle('cur', !!cursor && !isFree(cursor) && cursor.block === id);   /* empty slots show only here (MATH-12) */
      c.el.classList.toggle('mk-box', !!R.picked && R.picked.id === id && R.picked.part === 'box');      /* one line picked for its colour */
      c.el.classList.toggle('mk-under', !!R.picked && R.picked.id === id && R.picked.part === 'under');
    }
    if (isFree(cursor)) return R.caretFree(cursor);
    const loc = locate(doc, cursor); if (!loc) return;
    const dom = cache.get(loc.block.id).el;
    const rowDom = dom.querySelector(`[data-ref="${refKey(loc.ref)}"]`);
    if (loc.ref !== 'root' && rowDom) rowDom.parentElement.classList.add('on');
    if (sel && cache.has(sel.block)) {
      const sd = cache.get(sel.block).el.querySelector(`[data-ref="${refKey(sel.row)}"]`);
      if (sd) {
        const kids = [...sd.children].filter(c => c.dataset.id);
        const at = id => id === null ? 0 : kids.findIndex(c => c.dataset.id === id) + 1;
        const i = at(sel.a), j = at(sel.b);
        kids.slice(Math.min(i, j), Math.max(i, j)).forEach(c => c.classList.add('selected'));
      }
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
    caret.classList.toggle('free', free);
    caret.style.animation = 'none'; void caret.offsetWidth; caret.style.animation = '';
  }
  /* a tap: which cursor does it mean? returns a cursor or null (null = empty page space) */
  R.hit = function (target, clientX) {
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
