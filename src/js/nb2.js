/* A notebook page on the new engine.
   Notebooks made with "New engine (test)" store each page as an engine document (book.pages[i] = { nextId, order, blocks })
   and are opened on the 'book2' screen. Everything here works through the engine's commands, so every change is one undo
   step with its cursor, and nothing reads positions back from the old layout code.
   The shell around the page (top bar, tools bar, keyboard keys, Back) is the app's own; this module drives the page.
   It never touches notebooks that use the current editors. */
import { createEditor } from '../engine/editor.js';
import { createRenderer, PITCH, TOP, MARGIN_X } from '../engine/render.js';
import { freeCursor, isFree, cursorAt, createDoc } from '../engine/doc.js';
import { validateDoc } from '../engine/check.js';
import { repairRecord } from '../engine/persist.js';
import { convertLegacyBlock } from '../engine/legacy.js';

const PAGE_W = 360, PAGE_H = 1408, LAST_ROW = PAGE_H - PITCH, HOLD_MS = 420;
const NB = { ed: null, R: null, bookId: null, pg: -1, pick: null, armMove: null, gesture: null };
const g$ = s => document.querySelector(s);

/* ---------- reading a stored page safely ---------- */

const clampNum = (v, lo, hi, d) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
/* returns { doc, changed }: a valid document, repaired when needed; changed says the stored copy was not usable as it was */
export function cleanDoc(raw) {
  let doc = null, changed = false;
  if (raw && typeof raw === 'object' && raw.blocks && typeof raw.blocks === 'object' && !Array.isArray(raw.blocks) && !validateDoc(raw).length) doc = raw;
  else if (raw && typeof raw === 'object') { const r = repairRecord(raw); if (r) { doc = r.doc; changed = true; } }
  if (!doc) { doc = createDoc(); changed = !!raw; }
  /* a block's place must be a number on the page */
  let blocks = null;
  for (const id of doc.order) {
    const b = doc.blocks[id], x = clampNum(b.x, 0, PAGE_W - 4, MARGIN_X), y = clampNum(b.y, 0, LAST_ROW, TOP);
    if (x !== b.x || y !== b.y) { blocks = blocks || { ...doc.blocks }; blocks[id] = { ...b, x, y }; changed = true; }
  }
  if (blocks) doc = { ...doc, blocks };
  return { doc, changed };
}
/* a page of the app before 0.7.0 (a list of notes, already cleaned by safe.js) as an engine document.
   Anything the engine cannot read yet is kept whole as text, never dropped (see engine/legacy.js). */
export function fromOld(blocks) {
  let n = 1;
  const ids = { n: () => 'n' + n++, b: () => 'b' + n++ };
  const doc = createDoc();
  for (const b of Array.isArray(blocks) ? blocks : []) {
    const id = ids.b(), row = convertLegacyBlock(b, ids).row;
    if (!row.length) continue;
    doc.blocks[id] = { id, x: b.x, y: b.y, row };
    doc.order.push(id);
  }
  doc.nextId = n;
  return cleanDoc(doc).doc;
}
const hasWriting = doc => !!(doc && Array.isArray(doc.order) && doc.order.length);

/* ---------- the keys of the app's keyboard, in engine terms ---------- */

/* LaTeX the keys send -> the character the engine stores */
const SYM = {
  '\\div ': '÷', '\\times ': '×', '\\pm ': '±', '\\le': '≤', '\\ge': '≥', '\\ne': '≠', '\\approx': '≈', '\\propto': '∝',
  '\\therefore': '∴', '\\Rightarrow': '⇒', '\\infty': '∞', '\\%': '%', '\\Delta': 'Δ', '\\theta': 'θ', '\\pi': 'π', '^{\\circ}': '°',
  '\\angle': '∠', '\\triangle': '△', '\\parallel': '∥', '\\perp': '⊥', '\\cong': '≅', '\\sim': '∼', '\\alpha': 'α', '\\beta': 'β',
  '\\gamma': 'γ', '\\lambda': 'λ', '\\phi': 'φ', '\\odot': '⊙', '\\cup': '∪', '\\cap': '∩', '\\in': '∈', '\\notin': '∉',
  '\\subset': '⊂', '\\subseteq': '⊆', '\\emptyset': '∅', '\\xi': 'ξ', '\\{': '{', '\\}': '}', '\\land': '∧', '\\lor': '∨',
  '\\neg': '¬', '\\Leftrightarrow': '⇔', '\\forall': '∀', '\\exists': '∃', '\\Sigma': 'Σ', '\\sigma': 'σ', '\\mu': 'μ',
  '\\to': '→', '\\partial': '∂', '\\delta': 'δ', '\\int': '∫', '\\ ': ' ',
};
const WORDS = /^\\(sin|cos|tan|log|ln) $/;
const SHAPES = { frac: 'frac', fracs: 'slanted', fracm: 'mixed', sqrt: 'root', nroot: 'nroot', paren: 'paren' };
const typeAll = (e, s) => { for (const ch of s) e.type(ch, 'math'); };
const MACROS = {
  '\\frac{dy}{dx}': e => { e.structure('frac', { capture: false }); typeAll(e, 'dy'); e.move('right'); typeAll(e, 'dx'); e.move('right'); },
  '\\frac{d}{dx}': e => { e.structure('frac', { capture: false }); typeAll(e, 'd'); e.move('right'); typeAll(e, 'dx'); e.move('right'); },
  '{}^{n}C_{r}': e => { e.script('sup'); typeAll(e, 'n'); e.move('right'); typeAll(e, 'C'); e.script('sub'); typeAll(e, 'r'); e.move('right'); },
  '{}^{n}P_{r}': e => { e.script('sup'); typeAll(e, 'n'); e.move('right'); typeAll(e, 'P'); e.script('sub'); typeAll(e, 'r'); e.move('right'); },
};
/* the text a 'ch' key types, or null when the engine cannot write it yet */
function charsFor(l) {
  if (SYM[l] !== undefined) return SYM[l];
  const w = WORDS.exec(l); if (w) return w[1] + ' ';
  if (/^[^\\{}^_]+$/.test(l)) return l;
  return null;
}
/* can the engine do what this key asks? (keys it cannot do yet are shown greyed out) */
export function can(code, arg) {
  if (code === 'ch') return charsFor(arg) !== null || !!MACROS[arg];
  if (code === 's') return !!SHAPES[arg[0]] || arg[0] === 'sup' || arg[0] === 'sub';
  return true;
}

/* ---------- opening, drawing, saving ---------- */

const book = () => DATA.books.find(b => b.id === S.bookId);
function openPage() {
  const bk = book(), raw = bk.pages[S.pg], r = cleanDoc(raw);
  if (r.changed) {
    /* keep the stored original (the daily copies hold it too) and tell him */
    bk.quarantine = (Array.isArray(bk.quarantine) ? bk.quarantine : []).concat({ at: Date.now(), page: S.pg, raw }).slice(-5);
    bk.pages[S.pg] = r.doc; save();
    notice('This page was damaged and was repaired as far as possible. The original is kept.');
  }
  NB.ed = createEditor({ doc: r.doc, x: MARGIN_X, y: TOP });
  NB.bookId = bk.id; NB.pg = S.pg; NB.pick = null; NB.armMove = null;
}
function notice(text) {
  let t = g$('#nbnote'); if (!t) { t = document.createElement('div'); t.id = 'nbnote'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = text; clearTimeout(t._h); t._h = setTimeout(() => t.remove(), 6000);
}
const E = () => NB.ed.ed;
/* store the page after a change; drawing follows */
function commit() { const bk = book(); if (bk && bk.pages[NB.pg] !== E().doc) { bk.pages[NB.pg] = E().doc; save(); } }
function draw() {
  if (!NB.R) return;
  NB.R.pick = NB.pick;
  NB.R.render(E().doc, E().cursor, E().sel);
  placeBar();
  if (S.kb) keepCaretInView();
}
function keepCaretInView() {
  const st = g$('#stage'), c = NB.R && NB.R.caret; if (!st || !c) return;
  const r = c.getBoundingClientRect(), s = st.getBoundingClientRect();
  if (r.bottom > s.bottom - 24) st.scrollTop += r.bottom - s.bottom + s.height / 3;
  else if (r.top < s.top + 8) st.scrollTop -= s.top - r.top + 40;
}
/* called by the app's render() each time the book2 screen is drawn */
export function mount() {
  const bk = book(); if (!bk || !Array.isArray(bk.pages)) return;
  if (NB.bookId !== bk.id || NB.pg !== S.pg || !NB.ed) openPage();
  if (S.tab === 'Phone') S.tab = 'Basic';
  const page = g$('#page'); if (!page) return;
  fit();                                  /* the app's own: scales the 360 px page to the phone */
  NB.R = createRenderer(page);
  makeBar(page);
  bindTouches(page);
  if (S.kb) keys();
  draw();
}
export function relayout() { if (S.screen === 'book2' && NB.R) { NB.R.invalidate(); draw(); } }
/* leaving the screen */
export function leave() { if (NB.ed) commit(); NB.ed = null; NB.R = null; NB.pg = -1; NB.pick = null; NB.armMove = null; }   /* the page is read again on the next visit */

/* ---------- keys ---------- */

export function act(code, arg) {
  if (!NB.ed) return;
  const e = NB.ed; NB.pick = null;
  if (code === 'left' || code === 'right' || code === 'up' || code === 'down') { e.step(code, NB.R.ctx(E().doc)); return draw(); }
  if (code === 'ch') {
    if (MACROS[arg]) MACROS[arg](e);
    else { const s = charsFor(arg); if (s === null) return; for (const ch of s) e.type(ch, 'math'); }
  } else if (code === 'tx') e.type(arg, 'text');
  else if (code === 's') {
    if (arg[0] === 'sup' || arg[0] === 'sub') e.script(arg[0]);
    else if (SHAPES[arg[0]]) e.structure(SHAPES[arg[0]]);
  } else if (code === 'sq') { e.script('sup'); typeAll(e, arg); e.move('right'); }
  else if (code === 'del') e.backspace();
  commit(); draw();
}
export function undo() { if (NB.ed) { NB.pick = null; NB.armMove = null; if (NB.ed.undo()) commit(); draw(); } }
export function redo() { if (NB.ed) { NB.pick = null; NB.armMove = null; if (NB.ed.redo()) commit(); draw(); } }
/* the next line: under the note being written (below its lowest part), at the same left edge */
export function nextLine() {
  if (!NB.ed) return;
  const c = E().cursor; let x, y;
  if (isFree(c)) { x = c.x; y = c.y < TOP ? TOP : c.y + PITCH; }
  else {
    const b = E().doc.blocks[c.block], box = NB.R.box(b.id);
    x = b.x;
    if (b.y < TOP) y = TOP;
    else { const below = box ? box.b - (b.y + PITCH) : 0; y = b.y + PITCH * (1 + (below > 12 ? Math.ceil((below - 12) / PITCH) : 0)); }
  }
  if (y > LAST_ROW) { turn(1, true); NB.ed.setCursor(freeCursor(x, TOP)); return draw(); }
  NB.ed.setCursor(freeCursor(x, y)); draw();
}

/* ---------- pages ---------- */

export function turn(d, keepKeys) {
  const bk = book(); if (!bk) return;
  if (NB.ed) commit();
  const to = S.pg + d;
  if (to < 0) return;
  if (to >= bk.pages.length) {
    if (!hasWriting(bk.pages[S.pg])) return;           /* no new page after an empty one */
    bk.pages.push(createDoc()); bk.dates.push(today());
  }
  S.pg = to; bk.last = to; NB.pg = -1;
  if (!keepKeys) S.kb = false;
  render(); save();
}

/* ---------- press and hold on a note: Move, Select, Duplicate, Delete ---------- */

function makeBar(page) {
  const bar = document.createElement('div'); bar.id = 'nbbar'; bar.hidden = true; bar.setAttribute('role', 'toolbar');
  bar.innerHTML = '<button data-a="move">Move</button><button data-a="select">Select</button><button data-a="dup">Duplicate</button><button data-a="del" class="danger">Delete</button>';
  for (const t of ['pointerdown', 'pointerup']) bar.addEventListener(t, ev => ev.stopPropagation());
  bar.addEventListener('click', ev => {
    ev.stopPropagation();
    const a = ev.target.closest('button')?.dataset.a, id = NB.pick; if (!a || !id) return;
    if (a === 'del') { NB.ed.deleteBlock(id); NB.pick = null; }
    else if (a === 'dup') { NB.ed.duplicateBlock(id); NB.pick = E().cursor.block; }
    else if (a === 'select') {
      const b = E().doc.blocks[id], c0 = cursorAt(id, 'root', b.row, 0), c1 = cursorAt(id, 'root', b.row, b.row.length);
      NB.ed.setCursor(c1); NB.ed.select(c0, c1); NB.pick = null;
      if (!S.kb) { S.kb = true; commit(); return render(); }
    } else if (a === 'move') { NB.armMove = id; notice('Drag the note where you want it.'); return; }
    commit(); draw();
  });
  page.appendChild(bar);
}
function placeBar() {
  const bar = g$('#nbbar'); if (!bar) return;
  if (!NB.pick || !E().doc.blocks[NB.pick]) { NB.pick = null; bar.hidden = true; return; }
  const b = NB.R.box(NB.pick); bar.hidden = false;
  const w = bar.offsetWidth || 250;
  bar.style.left = Math.max(4, Math.min(PAGE_W - w - 4, b.l)) + 'px';
  bar.style.top = (b.t > 48 ? b.t - 44 : b.b + 8) + 'px';
}
/* back button: the hold menu closes first */
export function back() { if (NB.pick || NB.armMove) { NB.pick = null; NB.armMove = null; draw(); return true; } return false; }

/* ---------- touches on the page ---------- */

const rowTop = y => y < TOP ? Math.max(4, Math.min(TOP - 32, Math.round((y - 12) / 16) * 16)) : Math.min(LAST_ROW, TOP + Math.floor((y - TOP) / PITCH) * PITCH);
const snapY = y => y < TOP ? Math.max(4, Math.round(y / 4) * 4) : Math.min(LAST_ROW, TOP + Math.round((y - TOP) / PITCH) * PITCH);
function bindTouches(page) {
  const k = () => NB.R.scale();
  page.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (ev.target.closest('#nbbar')) return;
    const blk = ev.target.closest('.blk');
    const gs = NB.gesture = { id: blk ? blk.dataset.b : null, x0: ev.clientX, y0: ev.clientY, held: false, drag: false, cancel: false, timer: null, tap: ev.target };
    if (gs.id && NB.armMove === gs.id) gs.held = true;
    else if (gs.id) gs.timer = setTimeout(() => {
      if (NB.gesture === gs && !gs.cancel) { gs.held = true; navigator.vibrate && navigator.vibrate(12); NB.pick = gs.id; draw(); }
    }, HOLD_MS);
  });
  page.addEventListener('pointermove', ev => {
    const gs = NB.gesture; if (!gs) return;
    const dx = ev.clientX - gs.x0, dy = ev.clientY - gs.y0;
    if (!gs.held) { if (Math.hypot(dx, dy) > 8) { clearTimeout(gs.timer); gs.cancel = true; } return; }
    if (Math.hypot(dx, dy) > 4 || gs.drag) { gs.drag = true; NB.pick = gs.id; g$('#nbbar').hidden = true; NB.R.drag(gs.id, dx / k(), dy / k()); }
  });
  page.addEventListener('touchmove', ev => { if (NB.gesture && NB.gesture.held) ev.preventDefault(); }, { passive: false });
  const finish = (ev, cancelled) => {
    const gs = NB.gesture; if (!gs) return; NB.gesture = null; clearTimeout(gs.timer);
    const dx = ev.clientX - gs.x0, dy = ev.clientY - gs.y0;
    if (gs.held) {
      if (gs.drag) {
        NB.R.dragEnd(gs.id);
        const b = E().doc.blocks[gs.id];
        if (!cancelled && b) { NB.ed.moveBlock(gs.id, b.x + dx / k(), snapY(b.y + dy / k())); NB.armMove = null; commit(); }
      }
      return draw();
    }
    if (cancelled) return;
    /* a sideways swipe turns the page */
    if (gs.cancel) { if (Math.abs(dx) > 70 && Math.abs(dx) > 1.6 * Math.abs(dy) && !S.zoom) turn(dx < 0 ? 1 : -1); return; }
    tap(gs.tap, ev.clientX, ev.clientY);
  };
  page.addEventListener('pointerup', ev => finish(ev, false));
  page.addEventListener('pointercancel', ev => finish(ev, true));
  page.addEventListener('contextmenu', ev => ev.preventDefault());
}
function tap(target, cx, cy) {
  S.bars = false;
  if (NB.pick || NB.armMove) { NB.pick = null; NB.armMove = null; return draw(); }
  let c = NB.R.hit(target, cx);
  if (!c) {
    const r = g$('#page').getBoundingClientRect(), x = (cx - r.left) / NB.R.scale(), y = (cy - r.top) / NB.R.scale();
    c = freeCursor(Math.max(4, Math.min(PAGE_W - 30, Math.round(x - 4))), rowTop(y));
  }
  NB.ed.setCursor(c);
  if (!S.kb) { S.kb = true; return render(); }
  draw();
}

/* the classic scripts reach this module through window.NB2 */
window.NB2 = { fromOld, mount, act, can, undo, redo, nextLine, turn, back, leave, relayout, cleanDoc, hasWriting, emptyDoc: createDoc, get state() { return NB; } };
