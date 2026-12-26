/* A notebook page on the new engine.
   Notebooks made with "New engine (test)" store each page as an engine document (book.pages[i] = { nextId, order, blocks })
   and are opened on the 'book2' screen. Everything here works through the engine's commands, so every change is one undo
   step with its cursor, and nothing reads positions back from the old layout code.
   The shell around the page (top bar, tools bar, keyboard keys, Back) is the app's own; this module drives the page.
   It never touches notebooks that use the current editors. */
import { createEditor } from '../engine/editor.js';
import { createRenderer, PITCH, TOP, MARGIN_X, PAGE_W, WRITE_R } from '../engine/render.js';
import { freeCursor, isFree, cursorAt, createDoc, locate } from '../engine/doc.js';
import { validateDoc } from '../engine/check.js';
import { repairRecord } from '../engine/persist.js';
import { convertLegacyBlock } from '../engine/legacy.js';
import { cleanLook, HIGHLIGHTS, INKS, PAGE_MAX, inkAt, markInk } from '../engine/blocks.js';
import * as INKH from './inkpen.js';
import { makeCurl } from './pagecurl.js';
import * as FW from '../engine/follow.js';
import { pushPlan, applyPush, tapPlace, spreadPlan } from '../engine/settle.js';
import { pageLength, lineHasWriting } from '../engine/lines.js';
import * as NUM from '../engine/numbering.js';
import * as PN from './pagenav.js';
import { pasteNodes, selNodes, selEnds, wordAt, toText, fromText, cleanNodes } from '../engine/clip.js';
import * as FG from '../engine/figure.js';
import { tableOf, hasTable } from '../engine/table.js';
import { tableCell } from '../engine/registry.js';
import { mathify, looksLikeMaths } from '../engine/mathify.js';

/* the page starts 1408 long and grows by whole lines as writing reaches its foot (spec PAGE-08, D-10): NB.h is its length
   as drawn now; MAX_ROW is the lowest line any page can have */
const PAGE_H = 1408, MAX_ROW = PAGE_MAX - PITCH, HOLD_MS = 420;
/* borrow: the borrowed colour (spec NOTE-14) { ink, chosen } with the choice it came from; chosen: an ink tapped for what is
   written next (null: writing follows the ink already where the cursor is); part: the part the Colour row paints; mark: a box
   or underline picked by a tap on its line (NOTE-17) */
/* numbering (spec 5.8): pend, a step whose number is in the margin, waiting for its first character { x, y, num }; mg, the
   cursor in the margin on line y { y, text, step } (text: the mark being typed; step: the note on that line it numbers) */
/* key: the open page as '<book id>:<page id>'; hist: each page's undo history while the notebook is open (spec UNDO-08), by
   that key, with the document it belongs to { doc, h } */
const NB = { key: null, hist: new Map(), restore: null, ed: null, R: null, bookId: null, pg: -1, pick: null, armMove: null, gesture: null, line: null, h: PAGE_H, borrow: null, chosen: null, part: 'writing', mark: null, laid: null, pend: null, mg: null };
const lastRow = () => (NB.h || PAGE_H) - PITCH;
const g$ = s => document.querySelector(s);

/* ---------- reading a stored page safely ---------- */

const clampNum = (v, lo, hi, d) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
/* returns { doc, changed }: a valid document, repaired when needed; changed says the stored copy was not usable as it was */
export function cleanDoc(raw) {
  let doc = null, changed = false;
  if (raw && typeof raw === 'object' && raw.blocks && typeof raw.blocks === 'object' && !Array.isArray(raw.blocks) && !validateDoc(raw).length) doc = raw;
  else if (raw && typeof raw === 'object') { const r = repairRecord(raw); if (r) { doc = r.doc; changed = true; } }
  if (!doc) { doc = createDoc(); changed = !!raw; }
  /* a block's place must be a number on the page, and its look only the known names */
  let blocks = null;
  for (const id of doc.order) {
    const b = doc.blocks[id], x = clampNum(b.x, 0, PAGE_W - 4, MARGIN_X), y = clampNum(b.y, 0, MAX_ROW, TOP);
    const look = b.look === undefined ? undefined : cleanLook(b.look);
    const lookBad = b.look !== undefined && JSON.stringify(look) !== JSON.stringify(b.look);
    const contBad = (b.cont !== undefined && b.cont !== true) || (b.sp !== undefined && (b.cont !== true || typeof b.sp !== 'boolean'));
    const num = b.num === undefined || b.cont === true ? undefined : NUM.cleanNum(b.num) || undefined;   /* NUM-12: only known names */
    const numBad = b.num !== undefined && JSON.stringify(num) !== JSON.stringify(b.num);
    const from = b.from === undefined ? undefined : FW.cleanFrom(b.from) || undefined, fromBad = b.from !== undefined && JSON.stringify(from) !== JSON.stringify(b.from);   /* CALC-07 */
    if (x !== b.x || y !== b.y || lookBad || contBad || numBad || fromBad) {
      blocks = blocks || { ...doc.blocks };
      const nb = { ...b, x, y }; if (look) nb.look = look; else delete nb.look;
      if (contBad) { if (nb.cont !== true) delete nb.cont; if (nb.cont !== true || typeof nb.sp !== 'boolean') delete nb.sp; }
      if (num) nb.num = num; else delete nb.num;
      if (from) nb.from = from; else delete nb.from;
      blocks[id] = nb; changed = true;
    }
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
    const look = oldLook(b); if (look) doc.blocks[id].look = look;
    doc.order.push(id);
  }
  doc.nextId = n;
  return cleanDoc(doc).doc;
}
/* box, underline, highlight and ink of a note from before 0.7.0 (safe.js keeps only these names and colours) */
const OLD_INKS = { '#1d1d1d': 'black', '#a8262c': 'red', '#17663f': 'green' };
function oldLook(b) {
  const cls = typeof b.cls === 'string' ? b.cls.split(/\s+/) : [];
  return cleanLook({ box: cls.includes('boxed'), under: cls.includes('und'), hl: cls.includes('hl') ? 'yellow' : undefined, ink: OLD_INKS[b.ink] });
}
/* ---------- the wider page (0.7.4, spec PAGE-02, PAGE-11, SAVE-16) ----------
   Pages written before 0.7.4 were 360 wide with writing from 34. On the 600-wide page writing starts at 68, so every note
   moves 34 to the right (a note that sat in the old margin comes to 68): the notes keep their places relative to each
   other, so nothing that was apart comes together, and nothing reaches the new right edge (346 + 34 < 586).
   A whole notebook is changed at once, the first time it is opened, and marked geo: 2. The daily copy of the library is
   made when the app opens, before any notebook can be opened, so it still holds the notebook as it was. */
export const OLD_SHIFT = 34;
export function widen(bk) {
  if (!bk || bk.geo === 2 || !Array.isArray(bk.pages)) return false;
  bk.pages = bk.pages.map(p => {
    if (!p || typeof p !== 'object' || !p.blocks || typeof p.blocks !== 'object') return p;
    const blocks = {};
    for (const [id, b] of Object.entries(p.blocks)) blocks[id] = b && Number.isFinite(b.x) ? { ...b, x: Math.max(MARGIN_X, b.x + OLD_SHIFT) } : b;
    return { ...p, blocks };
  });
  bk.geo = 2;
  return true;
}
/* the page's title (spec PAGE-13) takes the header: with one, nothing new is written there and the cursor stops at line 1 */
const titled = () => { const bk = book(); if (S.rg) return false; return !!(bk && sheetOf(bk, S.pg).title); };
/* writing already in the header, where a title would stand */
export function headWriting() { return !!NB.ed && E().doc.order.some(id => E().doc.blocks[id].y < TOP - 8); }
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
const STRUCTS = { frac: 'frac', fracs: 'slanted', fracm: 'mixed', sqrt: 'root', nroot: 'nroot', paren: 'paren', brk: 'paren', brace: 'paren', abs: 'paren' };
/* the four kinds of brackets (spec MATH-11): one structure, its two marks */
const BRACKETS = { paren: ['(', ')'], brk: ['[', ']'], brace: ['{', '}'], abs: ['|', '|'] };
/* matrices (spec MATH-16): rows, columns and the bracket; marks over letters (vector, segment, arc) */
const MATS = { mat22: [2, 2, '('], mat33: [3, 3, '('], col2: [2, 1, '('], col3: [3, 1, '('], det2: [2, 2, '|'], det3: [3, 3, '|'], bmat22: [2, 2, '['] };
const MARKS = { vec: 1, seg: 1, arc: 1 };
const typeAll = (e, s) => { for (const ch of s) e.type(ch, 'math'); };
const MACROS = {
  /* the cube root: a root with 3 written in its index, the cursor inside */
  cbrt: e => { e.structure('nroot'); typeAll(e, '3'); e.move('right'); },
  '\\frac{dy}{dx}': e => { e.structure('frac', { capture: false }); typeAll(e, 'dy'); e.move('right'); typeAll(e, 'dx'); e.move('right'); },
  '\\frac{d}{dx}': e => { e.structure('frac', { capture: false }); typeAll(e, 'd'); e.move('right'); typeAll(e, 'dx'); e.move('right'); },
  '{}^{n}C_{r}': e => { e.script('sup'); typeAll(e, 'n'); e.move('right'); typeAll(e, 'C'); e.script('sub'); typeAll(e, 'r'); e.move('right'); },
  '{}^{n}P_{r}': e => { e.script('sup'); typeAll(e, 'n'); e.move('right'); typeAll(e, 'P'); e.script('sub'); typeAll(e, 'r'); e.move('right'); },
  /* logarithms (spec D-07, KEY-06, MATH-10): log base b starts in its base; eˣ and 10ˣ start in the power */
  log: e => typeAll(e, 'log '),
  log10: e => { typeAll(e, 'log'); e.script('sub'); typeAll(e, '10'); e.move('right'); typeAll(e, ' '); },
  log2: e => { typeAll(e, 'log'); e.script('sub'); typeAll(e, '2'); e.move('right'); typeAll(e, ' '); },
  logb: e => { typeAll(e, 'log'); e.script('sub'); },
  ln: e => typeAll(e, 'ln '),
  ex: e => { typeAll(e, 'e'); e.script('sup'); },
  tenx: e => { typeAll(e, '10'); e.script('sup'); },
  /* functions, trig */
  fx: e => { typeAll(e, 'f'); e.structure('paren'); typeAll(e, 'x'); e.move('right'); },
  gx: e => { typeAll(e, 'g'); e.structure('paren'); typeAll(e, 'x'); e.move('right'); },
  finv: e => { typeAll(e, 'f'); e.script('sup'); typeAll(e, '−1'); e.move('right'); e.structure('paren'); typeAll(e, 'x'); e.move('right'); },
  asin: e => { typeAll(e, 'sin'); e.script('sup'); typeAll(e, '−1'); e.move('right'); typeAll(e, ' '); },
  acos: e => { typeAll(e, 'cos'); e.script('sup'); typeAll(e, '−1'); e.move('right'); typeAll(e, ' '); },
  atan: e => { typeAll(e, 'tan'); e.script('sup'); typeAll(e, '−1'); e.move('right'); typeAll(e, ' '); },
  cosec: e => typeAll(e, 'cosec '), sec: e => typeAll(e, 'sec '), cot: e => typeAll(e, 'cot '),
  /* sets and statistics (spec MATH-15): n( ) and P( ) wait inside their brackets */
  nset: e => { typeAll(e, 'n'); e.structure('paren'); },
  xbar: e => e.type('x\u0304', 'math'),
  sigma2: e => { typeAll(e, 'σ'); e.script('sup'); typeAll(e, '2'); e.move('right'); },
  prob: e => { typeAll(e, 'P'); e.structure('paren'); },
  probg: e => { typeAll(e, 'P'); e.structure('paren'); typeAll(e, '|'); e.move('left'); },
  probc: e => { typeAll(e, 'P'); e.structure('paren'); typeAll(e, '′'); e.move('left'); },
  /* calculus: the limits wait in their slot; ∫ₐᵇ starts at the top limit, ▶ goes to the bottom one */
  d2ydx2: e => { e.structure('frac', { capture: false }); typeAll(e, 'd'); e.script('sup'); typeAll(e, '2'); e.move('right'); typeAll(e, 'y'); e.move('right'); typeAll(e, 'dx'); e.script('sup'); typeAll(e, '2'); e.move('right'); e.move('right'); },
  dydxp: e => { e.structure('frac', { capture: false }); typeAll(e, '∂y'); e.move('right'); typeAll(e, '∂x'); e.move('right'); },
  intab: e => { typeAll(e, '∫'); e.script('sub'); e.move('right'); e.script('sup'); },
  /* lim with what x approaches written under it (MATH-17, 0.9.0; before, a subscript beside it) */
  lim: e => { e.structure('lim'); },
  lim0: e => { e.structure('lim'); typeAll(e, 'x→0'); e.move('right'); typeAll(e, ' '); },
  liminf: e => { e.structure('lim'); typeAll(e, 'x→∞'); e.move('right'); typeAll(e, ' '); },
  /* Σ and Π with their limits under and over: the cursor starts under, ▶ goes over */
  sumab: e => { e.structure('sum'); },
  prodab: e => { e.structure('prod'); },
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
  if (code === 's') return !!STRUCTS[arg[0]] || !!MATS[arg[0]] || !!MARKS[arg[0]] || arg[0] === 'sup' || arg[0] === 'sub';
  return true;
}

/* ---------- opening, drawing, saving ---------- */

const book = () => DATA.books.find(b => b.id === S.bookId);
/* the document he is writing on: the open page's, or the rough sheet's when the cursor is on one (S.rg, rough paper below) */
const docNow = () => { const r = roughNow(); return r ? r.page : book().pages[NB.pg]; };
const keepDoc = d => { const r = roughNow(); if (r) r.page = d; else book().pages[NB.pg] = d; };
function openPage() {
  const bk = book(), raw = bk.pages[S.pg], r = cleanDoc(raw);
  if (r.changed) {
    /* keep the stored original (the daily copies hold it too) and tell him */
    bk.quarantine = (Array.isArray(bk.quarantine) ? bk.quarantine : []).concat({ at: Date.now(), page: S.pg, raw }).slice(-5);
    bk.pages[S.pg] = r.doc; save();
    notice('This page was damaged and was repaired as far as possible. The original is kept.');
  }
  keepHistory();
  NB.ed = createEditor({ doc: r.doc, x: MARGIN_X, y: TOP, pen: pen() }); syncPen();
  NB.bookId = bk.id; NB.pg = S.pg; NB.key = bk.id + ':' + syncPids(bk)[S.pg];
  /* the page's history from earlier while the notebook is open, when the page is still what it left (spec UNDO-08) */
  const was = NB.hist.get(NB.key); if (was && was.doc === r.doc) E().history = was.h;
  /* back where he was on this page (spec STYLE-02): its cursor, and (once drawn, in follow) its scroll */
  const sp = spot(); NB.restore = sp && Number.isFinite(sp.t) && sp.t >= 0 ? sp.t : null;
  const c0 = sp && cursorOk(r.doc, sp.c); if (c0) NB.ed.setCursor(c0); NB.pick = null; NB.armMove = null; NB.line = null; NB.h = PAGE_H; NB.pend = null; NB.mg = null;
  INKH.forget(NB.key); NB.lnhl = null;
}
/* the open page's undo history is kept by its id when another page opens (spec UNDO-08) */
function keepHistory() {
  if (!NB.ed || !NB.key) return;
  NB.hist.delete(NB.key); NB.hist.set(NB.key, { doc: E().doc, h: E().history });
  /* the 30 pages used last keep their Undo (memory stays flat however many pages are turned, spec PERF-04) */
  while (NB.hist.size > HIST_PAGES) NB.hist.delete(NB.hist.keys().next().value);
}
const HIST_PAGES = 30;
/* before the list of pages changes or another page opens from Pages: this page is stored, the margin and a waiting number end */
function settlePage() { roughClose(true); if (NB.ed) leaveTable(); if (NB.ed && NB.pg >= 0) commit(); if (NB.mg) leaveMargin(); if (NB.ed) dropPend(); keepHistory(); }
PN.init({ settle: settlePage, reopen: () => { NB.pg = -1; }, notice: t => notice(t), ro: () => !!RO });
function notice(text) {
  let t = g$('#nbnote'); if (!t) { t = document.createElement('div'); t.id = 'nbnote'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  /* above the keys and tools, never over them (spec KEY-11) */
  const side = window.beside?.();   /* the keys beside the page (EDGE-30): over the page only */
  const low = side ? [] : [g$('#kb'), g$('.tools'), g$('#drawfoot')].filter(Boolean).map(e => e.getBoundingClientRect().top);
  t.style.right = side ? innerWidth - g$('#stage').getBoundingClientRect().right + 16 + 'px' : '';
  t.style.bottom = (low.length ? innerHeight - Math.min(...low) + 12 : 16) + 'px';
  t.textContent = text; clearTimeout(t._h); t._h = setTimeout(() => t.remove(), 6000);
}
const E = () => NB.ed.ed;
/* ---------- a question's page (exercise.js): the question at its top is not his writing ---------- */
const exNow = () => (window.EXER ? EXER.now() : null);
const askOf = doc => doc.order.map(id => doc.blocks[id]).filter(b => b.ask);
const asks = () => { const x = exNow(); return x && x.kind === 'work' && NB.ed ? askOf(E().doc) : []; };
/* the first line under the question, 0 when there is none here */
function askEnd() { let y = 0; for (const b of asks()) { const box = NB.R && NB.R.box(b.id); y = Math.max(y, box ? lineBelow(b, box) : b.y + PITCH); } return y; }
/* the cursor never stands in the question: it goes to the first line under it */
function underAsk() {
  const l = asks(); if (!l.length) return false; const c = E().cursor, low = Math.max(...l.map(b => b.y));
  if (isFree(c) ? c.y > low + 6 * PITCH : !(E().doc.blocks[c.block] || {}).ask) return false;
  const y = askEnd(); if (isFree(c) && c.y >= y) return false; NB.ed.setCursor(freeCursor(MARGIN_X, y)); return true;
}
/* its words, however its lines are broken: a change that would touch them is not kept */
const askSig = doc => askOf(doc).sort((a, b) => a.y - b.y || a.x - b.x).map(b => toText(b.row)).join('').replace(/\s+/g, '');
function askKept(was, doc) { const l = askOf(was); return !l.length || l.every(b => doc.blocks[b.id] === b) || askSig(was) === askSig(doc); }
/* store the page after a change; drawing follows. Read only (spec SAVE-05): a change is taken back at once and he is told */
function commit() {
  const bk = book(); if (!bk || NB.pg < 0 || NB.pg >= bk.pages.length || docNow() === E().doc) return;   /* NB.pg -1: the page list changed, nothing is stored by place */
  if (RO) { NB.ed = createEditor({ doc: docNow(), x: MARGIN_X, y: TOP, pen: pen() }); syncPen(); NB.pick = null; NB.mark = null; notice(RO_HINT); return; }
  if (asks().length || !S.rg && exNow() && askOf(docNow()).length) { if (!askKept(docNow(), E().doc)) { NB.ed = createEditor({ doc: docNow(), x: MARGIN_X, y: TOP, pen: pen() }); syncPen(); NB.pick = null; NB.mark = null; notice('The question stays as it is. Go back to the list and touch it to change it.'); return; } }
  keepDoc(E().doc); save();
}
/* where he was on each page (spec STYLE-02): { t: the scroll, in page units, c: the cursor }, kept with the notebook by the
   page's id (bk.spots), so it is saved with the notebook and follows the page wherever it moves */
function spot(make) {
  const bk = book(); if (!bk || NB.pg < 0) return null;
  const rs = roughNow(); if (rs) return rs.spot || (make ? (rs.spot = {}) : null);     /* a rough sheet keeps its own */
  const pid = syncPids(bk)[NB.pg]; if (pid === undefined) return null;
  if (!bk.spots || typeof bk.spots !== 'object' || Array.isArray(bk.spots)) { if (!make) return null; bk.spots = {}; }
  const sp = bk.spots[pid];
  if (sp && typeof sp === 'object') return sp;
  return make ? (bk.spots[pid] = {}) : null;
}
/* a remembered cursor, if it still fits the page: in a note that is there, or free on the paper */
function cursorOk(doc, c) {
  if (!c || typeof c !== 'object') return null;
  if (isFree(c)) return Number.isFinite(c.x) && Number.isFinite(c.y) && c.x >= 0 && c.x <= PAGE_W && c.y >= TOP && c.y <= MAX_ROW ? freeCursor(c.x, c.y) : null;
  if (typeof c.block !== 'string' || !doc.blocks[c.block]) return null;
  const at = locate(doc, c); return at && !at.fell ? c : null;
}
function keepSpot() {
  const st = g$('#stage'); if (!st || !NB.R || NB.restore != null) return;
  const sp = spot(true); if (sp) sp.t = Math.round(st.scrollTop / NB.R.scale());
}
function draw() {
  if (!NB.R) return;
  syncNum();
  NB.R.fig = window.SHAPER ? SHAPER.sync() : null;      /* the figure being worked on (shapes.js) */
  NB.R.pick = NB.pick; NB.R.picked = NB.mark;
  NB.R.render(E().doc, E().cursor, E().sel);
  if (underAsk()) NB.R.render(E().doc, E().cursor, E().sel);
  const sp = spot(true); if (sp) sp.c = E().cursor;
  drawNums();
  sizePage();
  INKH.paint(NB.R.page, NB.R.scale(), NB.key);   /* InkHand, when chosen: pen strokes over the laid-out note */
  placeBar();
  placeSel();
  placeMarks();
  syncMathChip();
  syncWords();
  syncTools();
  if (S.calc) window.CALC?.drawn();
  window.SHAPER?.drawn();
  if (S.draw) window.DRAWER?.drawn();
  if (S.kit) window.SETKIT?.drawn();
  if (S.mark) window.MARKER?.drawn();
  if (window.EXER) EXER.drawn();
  if (S.kb) keepCaretInView();
  window.TIMING?.drawn();
}
/* the page's length follows the writing (PAGE-08, PAGE-09): longer by whole lines when ink, a push, inserted lines or the
   cursor's next line reach past the foot, back to 1408 when they move up again. Only notes near the foot are measured. */
function sizePage() {
  const doc = E().doc; let low = PAGE_H;
  for (const id of doc.order) low = Math.max(low, doc.blocks[id].y + PITCH);
  const bx = NB.R.boxes(doc.order.filter(id => doc.blocks[id].y + 8 * PITCH >= low));
  const len = pageLength(doc, bx, E().cursor);
  if (len === NB.h) return;
  NB.h = len;
  const p = g$('#page'); if (p) p.style.height = len + 'px';
  if (typeof fit === 'function') fit();                 /* the app's own: the scaled frame takes the new length */
}
/* the camera (spec VIEW-08): the cursor stays inside a comfort zone, one ruled line clear of the keyboard and the bar and
   24 px clear of the sides; when it leaves, the page moves the least that brings it back, never in jumps */
function keepCaretInView() {
  if (window.camHeld?.()) return;                        /* our keys and the phone keyboard are swapping (PHONE-06): once, after */
  const st = g$('#stage'), c = NB.R && NB.R.caret; if (!st || !c || !c.isConnected) return;
  const s = st.getBoundingClientRect(); let r = c.getBoundingClientRect(); if (!r.height && !NB.R.fig) return;
  /* a figure being filled in: all of it when it fits, else the part that is lit */
  if (NB.R.fig) { const fg = NB.R.page.querySelector(`.fg[data-id="${NB.R.fig.id}"]`), all = fg && fg.getBoundingClientRect(), own = fg && fg._g && fg._g.graph, box = fg && fg.querySelector(own ? '.g-lit,.f-seld,.f-hand' : '.fbox'); if (!all || own && !box) return; r = all.height < s.height - 60 && all.width < s.width ? all : box ? box.getBoundingClientRect() : all; }
  const line = 32 * (NB.R.scale ? NB.R.scale() : 1), side = 24;
  const cov = window.beside?.() ? null : g$('.aawrap'), foot = cov ? Math.min(s.bottom, cov.getBoundingClientRect().top) : s.bottom;   /* Aa docked over the page's foot (D-25) */
  const lo = foot - line, hi = Math.max(s.top + line * 0.5, clearTop());
  if (r.bottom > lo) st.scrollTop += r.bottom - lo;
  else if (r.top < hi) st.scrollTop -= hi - r.top;
  if (r.right > s.right - side) st.scrollLeft += r.right - (s.right - side);
  else if (r.left < s.left + side) st.scrollLeft -= (s.left + side) - r.left;
}
/* the app asks for this after it has drawn the screen again, restored the scroll, or the keyboard changed size */
export function follow() {
  if (S.screen !== 'book2' || !NB.R) return;
  if (NB.restore != null) { const st = g$('#stage'), t = NB.restore; NB.restore = null; if (st && !S.kb) st.scrollTop = t * NB.R.scale(); }
  if (S.kb) keepCaretInView();
}
/* a short note at the top of the page, for things he did that did nothing */
export function hint(text) { notice(text); }
/* called by the app's render() each time the book2 screen is drawn */
export function mount() {
  const bk = book(); if (!bk || !Array.isArray(bk.pages)) return;
  if (widen(bk)) { NB.ed = null; save(); }
  const same = NB.bookId === bk.id && NB.pg === S.pg && !!NB.ed;
  if (!same) openPage();
  if (S.tab === 'Num' && !NB.mg) S.tab = S.numBack || 'Basic';     /* the numbering pad is never remembered (KEY-14) */
  let page = g$('#page'); if (!page) return;
  /* the same page drawn again (keys, bar, Aa, a menu: the app redraws its frame): the drawn page is kept and put back in
     the new frame, so a page of 500 notes is not laid out again for a button (spec PERF-03) */
  const kept = same && NB.R && NB.R.page;
  if (kept && kept !== page && !kept.isConnected) {
    kept.className = page.className;
    headSync(kept, page);                 /* the date, the title and the rough-work line (screens.js) */
    page.replaceWith(kept); page = kept;
  }
  page.style.height = NB.h + 'px';
  fit();                                  /* the app's own: scales the 600-unit page to the phone */
  if (!kept) { NB.R = createRenderer(page); makeBar(page); bindTouches(page); }
  else if (NB.barEl && !NB.barEl.isConnected) (g$('.work') || page).appendChild(NB.barEl);   /* the note menu lives in the frame */
  /* what the notes were drawn with: another size or writing style draws them all again; the keys opening or closing only
     those holding an empty slot (drawn differently while typing) */
  const look = lookOf(), typing = page.classList.contains('typing');
  if (NB.R.look !== undefined && NB.R.look !== look) NB.R.invalidate();
  else if (NB.R.typing !== undefined && NB.R.typing !== typing) NB.R.invalidateEmpty();
  NB.R.look = look; NB.R.typing = typing;
  const st = g$('#stage'); if (st && !st._spot) { st._spot = 1; st.addEventListener('scroll', keepSpot, { passive: true }); }
  if (S.kb) keys();
  draw();
  layoutCheck();
  otherSync();
  if (S.pnav) PN.mount();
}
/* a second finger came down: whatever the first one started (hold, drag, tap) is called off */
export function cancelGesture() { window.DRAWER?.cut(); if (DOT) { clearTimeout(DOT.t); DOT = null; } const gs = NB.gesture; if (!gs) return; clearTimeout(gs.timer); if (gs.curl) gs.curl.end(0, true); if (gs.fig && gs.fig.on) gs.fig.end(true); if (gs.drag) { NB.R.dragEnd(gs.id); draw(); } NB.gesture = null; }
export function relayout() { if (S.screen === 'book2' && NB.R) { NB.R.invalidate(); draw(); layoutCheck(); } }
/* leaving the screen */
export function leave() { roughClose(true); if (NB.ed) leaveTable(); hideSel(); SEL.show = false; SEL.cur = false; SEL.drag = null; NB.lastTap = null; INKH.stop(); if (NB.ed) commit(); NB.hist.clear(); NB.key = null; PN.forget(); if (NB.mg) leaveMargin(); NB.pend = null; NB.ed = null; NB.R = null; NB.pg = -1; NB.pick = null; NB.armMove = null; NB.line = null; NB.mark = null; NB.borrow = null; NB.chosen = null; NB.laid = null; NB.h = PAGE_H; NB.restore = null; }   /* the page is read again on the next visit */

/* ---------- keys ---------- */

/* how many items one held-⌫ step takes (spec TYPE-03): the spaces just before the cursor, then the word or term before them,
   within the row the cursor is in (never past the start of the note: TYPE-02) */
const isGap = n => n.type === 'space' || (n.type === 'char' && n.v === ' ');
function wordBack() {
  const loc = locate(E().doc, E().cursor); if (!loc || !loc.idx) return 1;
  let i = loc.idx;
  while (i > 0 && isGap(loc.row[i - 1])) i--;
  while (i > 0 && !isGap(loc.row[i - 1])) i--;
  return Math.max(1, loc.idx - i);
}

export function act(code, arg) {
  if (!NB.ed) return;
  if (NB.mg) { if (code === 'del') return margin('del'); leaveMargin(); keys(); }
  if (figKey(code, arg)) return;
  if (SEL.show || SEL.cur) cursorHandle(false);
  const e = NB.ed, prev = E().doc, was = E().cursor; NB.pick = null; NB.mark = null; syncPen();
  if (code === 'left' || code === 'right' || code === 'up' || code === 'down') { dropPend(); e.step(code, { ...NB.R.ctx(E().doc), last: lastRow }); if (titled() && isFree(E().cursor) && E().cursor.y < TOP) e.setCursor(was); if (!isFree(was) && E().cursor.block !== was.block) leaveTable(was.block); window.phoneReset?.(); return draw(); }
  /* a space on empty paper starts no note (an invisible note would be left behind, spec PAGE-12): the cursor moves on a little */
  if ((code === 'tx' || code === 'ch') && isFree(E().cursor) && (code === 'tx' ? arg === ' ' : charsFor(arg) === ' ')) {
    const c = E().cursor; NB.ed.setCursor(freeCursor(Math.min(WRITE_R - 24, c.x + 6), c.y)); return draw();
  }
  if (code === 'ch' || code === 'tx' || code === 's' || code === 'sq') INKH.arm();
  if (code === 'ch') {
    if (MACROS[arg]) MACROS[arg](e);
    else { const s = charsFor(arg); if (s === null) return; for (const ch of s) e.type(ch, 'math'); }
  } else if (code === 'tx') { if (WS.gap && /^[.,;:?!)]$/.test(arg) && JSON.stringify(WS.gap) === JSON.stringify(E().cursor)) e.backspace(); e.type(arg, 'text'); }
  else if (code === 's') {
    if (arg[0] === 'sup' || arg[0] === 'sub') e.script(arg[0]);
    else if (STRUCTS[arg[0]]) e.structure(STRUCTS[arg[0]], BRACKETS[arg[0]] ? { open: BRACKETS[arg[0]][0], close: BRACKETS[arg[0]][1] } : undefined);
    else if (MATS[arg[0]]) { const [rows, cols, open] = MATS[arg[0]]; e.structure('matrix', { rows, cols, open }); }
    else if (MARKS[arg[0]]) e.structure(arg[0]);
  } else if (code === 'sq' || code === 'sb') { e.script(code === 'sq' ? 'sup' : 'sub'); typeAll(e, arg); e.move('right'); }
  else if (code === 'del' || code === 'delword') {
    /* a word or term at a time (⌫ held, spec TYPE-03): the spaces before the cursor, then back to the last space */
    if (code === 'delword' && !NB.pend && !E().sel) for (let n = wordBack() - 1; n > 0; n--) e.backspace();
    /* ⌫ on a waiting step takes its number off (NUM-05); a numbered step emptied by ⌫ keeps its number, waiting (as the
       loop leaves it), so what is typed next is that step again */
    if (NB.pend) { dropPend(); return draw(); }
    const step = !isFree(was) && E().doc.blocks[was.block], num = step && step.num;
    e.backspace();
    if (num && !E().doc.blocks[step.id] && isFree(E().cursor)) setPend(step.x, step.y, num);
  }
  commit(); draw();
  if (code !== 'del' && code !== 'delword') wrap();
  settle(prev);
}

/* ---------- writing never overlaps writing (spec NOTE-04): what grew pushes what it touches down ---------- */

/* the drawn box of every note, in page units */
function boxes() { return NB.R.boxes(E().doc.order); }
/* after a change: the notes that changed or are new push any writing they now touch down, in the same undo step */
/* two shapes he drew with his finger lie where he drew them, even across each other, as on paper; only one made larger pushes */
const drawnOver = doc => { const by = id => { const f = figNode(doc.blocks[id] && id); return !!(f && f.fig && f.fig.w); }; return (a, b) => by(a) && by(b); };
function settle(prev, only, apart) {
  if (!NB.ed || !NB.R) return;
  const doc = E().doc, src = only || doc.order.filter(id => doc.blocks[id] !== prev.blocks[id]);
  if (!src.length) return;
  const over = apart ? undefined : drawnOver(doc);
  /* first only the notes near what changed (a note's ink reaches a few lines from where it starts): when none of them is
     touched, nothing is pushed and the rest of the page is not measured, as at most keys on a page of 500 notes (PERF-01).
     A push itself is always worked out over the whole page */
  const sb = NB.R.boxes(src); let lo = Infinity, hi = -Infinity;
  for (const id of src) if (sb[id]) { lo = Math.min(lo, sb[id].t); hi = Math.max(hi, sb[id].b); }
  if (Number.isFinite(lo)) {
    const near = doc.order.filter(id => doc.blocks[id].y >= lo - 6 * PITCH && doc.blocks[id].y <= hi + 4 * PITCH);
    const quick = pushPlan(doc, NB.R.boxes(near), src, { over });
    if (!quick.blocked && !Object.keys(quick.dy).length) return;
  }
  const plan = pushPlan(doc, boxes(), src, { over });
  if (plan.blocked) { notice('This page is full, so there is no room below for that. Carry on on the next page (›).'); return; }
  if (applyPush(NB.ed, plan)) { commit(); draw(); }
}

/* ---------- wrapping: a line that runs past the page edge continues on the next line, a whole word at a time ---------- */

const EDGE = WRITE_R;                                      /* the writing stops 14 before the paper's edge, like a real margin */
const BREAK_OPS = new Set('+-−=<>≤≥≠×÷±'.split(''));
/* where the top row of a note should break so that its drawn box (padding included) ends by `edge`: after the last space
   that fits, else before the last sign that fits (maths continues with its sign: "= 2x + 3" on the next line), else after
   the last character that fits */
function breakAt(id, edge = EDGE) {
  const blk = NB.R.page.querySelector(`[data-b="${id}"]`), row = blk && blk.querySelector(':scope > .row'); if (!row) return -1;
  const pr = NB.R.page.getBoundingClientRect(), k = NB.R.scale();
  const kids = [...row.children].filter(c => c.dataset.id), right = kids.map(c => (c.getBoundingClientRect().right - pr.left) / k);
  const pad = Math.max(0, (blk.getBoundingClientRect().right - row.getBoundingClientRect().right) / k);
  const b = E().doc.blocks[id], fits = i => i > 0 && right[i - 1] + pad <= edge;
  let space = -1, op = -1, ch = -1;
  b.row.forEach((n, i) => {
    if (!fits(i)) return;
    if ((n.type === 'char' && n.v === ' ') || n.type === 'space') space = i + 1;
    else if (n.type === 'char' && BREAK_OPS.has(n.v)) op = i;
    ch = i;
  });
  return space > 0 && space < b.row.length ? space : op > 0 ? op : ch;
}
/* how far a note's line may run: to the paper's writing edge, or to just before writing further along its own line (rough
   work, D-20). edge: where the break goes; trig: the right side of the box past which it wraps */
function edgeOf(id, box, b, bx) {
  let edge = EDGE, trig = EDGE;
  const doc = E().doc;
  /* only notes that start near this line can reach into it (a note reaches at most a few lines above or below where it
     starts): on a page of 500 notes the others are not measured at every key (spec PERF-02) */
  const near = doc.order.filter(o => o !== id && doc.blocks[o].y >= b.y - 6 * PITCH && doc.blocks[o].y <= b.y + 3 * PITCH);
  const got = bx || NB.R.boxes(near);
  for (const o of near) {
    const q = got[o]; if (!q || q.l <= box.l + 8) continue;
    if (Math.min(q.b, b.y + PITCH) - Math.max(q.t, b.y) > 10 && q.l - 6 < edge) { edge = q.l - 6; trig = q.l - 2; }
  }
  return { edge, trig };
}
/* the next line under a note's lowest part (ink only dipping into a line, up to 12 units, does not count) */
function lineBelow(b, box) { const below = box.b - (b.y + PITCH); return b.y + PITCH * (1 + (below > 12 ? Math.ceil((below - 12) / PITCH) : 0)); }
/* wraps note id if it runs past its edge, then the line it wrapped onto, and so on down the chain. changed collects the
   notes it changed */
function wrapChain(id, changed) {
  for (let guard = 0; id && guard < 80; guard++) {
    const box = NB.R.box(id), b = E().doc.blocks[id];
    if (!box || !b) return;
    const { edge, trig } = edgeOf(id, box, b);
    if (box.r <= trig) return;
    const at = breakAt(id, edge); if (at <= 0) return;
    /* the next line under the note's lowest part; a line that wrapping made there earlier is its continuation. Always the
       very next line: writing already there is pushed down (settle, NOTE-04), never skipped over */
    const y = lineBelow(b, box);
    const doc = E().doc, into = doc.order.find(o => o !== id && doc.blocks[o].cont === true && doc.blocks[o].y === y && doc.blocks[o].x === b.x) || null;
    if (!into && y > MAX_ROW) return;                       /* the page cannot grow any longer: the line stays as it is */
    if (!NB.ed.splitBlock(id, at, b.x, y, into)) return;
    const order = E().doc.order, next = into || order[order.indexOf(id) + 1];
    if (changed) { changed.add(id); if (next) changed.add(next); }
    commit(); draw();
    id = next;                                              /* the line below may now be too long in its turn */
  }
}
function wrap() {
  if (!NB.ed || !NB.R) return;
  const c = E().cursor;
  if (!isFree(c)) wrapChain(c.block);
}

/* ---------- re-wrapping a whole page (spec PAGE-07, TYPE-07, EDGE-13, EDGE-28) ----------
   When a page opens, any note that runs past the writing edge (an old 0.7.3 page) or into the writing beside it is wrapped.
   When the look changes (size or font) the page is wrapped again from scratch: every wrapped line is first taken back into
   the line before it, then everything is wrapped at the new size, and writing that now touches is pushed down (NOTE-04).
   Either way it is one step that Undo takes back. Text is never lost: a split or a join only moves nodes between lines. */
const lookOf = () => `${DATA.fs}|${S.hand}`;
/* the wrapped lines, joined back bottom up (a chain of three becomes one note), each into the note right above it in its
   column: same x, on the line under its lowest part or the one after (a smaller size leaves the old line a little lower) */
function rejoin(changed) {
  for (let guard = 0; guard < 2000; guard++) {
    const doc = E().doc;
    const conts = doc.order.filter(id => doc.blocks[id].cont === true).sort((a, b) => doc.blocks[b].y - doc.blocks[a].y);
    let pair = null;
    for (const id of conts) {
      const c = doc.blocks[id]; let p = null;
      for (const o of doc.order) { const q = doc.blocks[o]; if (o !== id && q.x === c.x && q.y < c.y && (!p || q.y > p.y)) p = q; }
      if (!p) continue;
      const box = NB.R.box(p.id);
      if (box && c.y <= lineBelow(p, box) + PITCH) { pair = [p.id, id]; break; }
    }
    if (!pair || !NB.ed.joinBlock(pair[0], pair[1])) break;
    changed.add(pair[0]); commit(); draw();
  }
}
function reflow(full) {
  if (!NB.ed || !NB.R) return;
  const prev = E().doc, changed = new Set();
  NB.ed.batch('wrap', () => {
    if (full) rejoin(changed);
    /* only notes that stick out (measured once, top to bottom): past the edge; after a look change, also into the writing
       further along their line (a page that opens keeps what it had, spec EDGE-28) */
    const bx = boxes(), doc = E().doc;
    const ids = doc.order.filter(id => {
      const box = bx[id], b = doc.blocks[id];
      return box && box.r > (full ? edgeOf(id, box, b, bx).trig : EDGE);
    }).sort((a, c) => doc.blocks[a].y - doc.blocks[c].y || doc.blocks[a].x - doc.blocks[c].x);
    for (const id of ids) if (E().doc.blocks[id]) wrapChain(id, changed);
    /* after a look change every line may have grown: the page is spread line by line (spreadPlan); on opening, only what
       wrapped pushes what it touches (NOTE-04) */
    if (full) {
      const plan = spreadPlan(E().doc, boxes(), { first: changed, over: drawnOver(E().doc) });
      if (plan.blocked) notice('This page is full, so some writing may touch. Move a note, or carry on on the next page (›).');
      else if (applyPush(NB.ed, plan)) { commit(); draw(); }
    } else {
      const now = E().doc, src = now.order.filter(id => changed.has(id) && now.blocks[id]);
      if (src.length) settle(prev, src);
    }
  });
  commit(); draw();
}
/* after the page is drawn: lay it out if it was just opened or its look changed. Measuring before the fonts are in would
   break lines in the wrong places, so it waits for them */
let fontWait = false;
function layoutCheck() {
  if (!NB.ed || !NB.R) return;
  if (document.fonts && document.fonts.status === 'loading') {
    if (!fontWait) { fontWait = true; document.fonts.ready.then(() => { fontWait = false; if (S.screen === 'book2' && NB.R) relayout(); }); }
    return;
  }
  if (exNow()?.kind === 'list') return;                     /* laid out by exercise.js */
  const key = NB.key, look = lookOf(), was = NB.laid;   /* by the page's id: after a move or delete another page can stand at this place */
  if (was && was.key === key && was.look === look) return;
  NB.laid = { key, look };
  reflow(!!was && was.key === key);
}
export function undo() { if (NB.ed) { quiet(); window.SHAPER?.reset(); NB.pick = null; NB.armMove = null; if (NB.ed.undo()) commit(); draw(); } }
export function redo() { if (NB.ed) { quiet(); window.SHAPER?.reset(); NB.pick = null; NB.armMove = null; if (NB.ed.redo()) commit(); draw(); } }
/* the margin and a waiting number end when something else happens on the page */
function quiet() { if (NB.mg) { leaveMargin(); keys(); } dropPend(); }
/* the next line: under the note being written (below its lowest part), at the same left edge */
export function nextLine() {
  if (!NB.ed) return;
  cursorHandle(false);
  if (figKey('next')) return;                              /* round the shape (KEYF-02) */
  if (NB.mg) return margin('write');                       /* in the margin, next line is → Write (KEY-10) */
  if (NB.pend) { dropPend(); return draw(); }               /* next line on an empty step ends the list (NUM-05, D-13) */
  if (!isFree(E().cursor)) {
    const prev = E().doc, t = NB.ed.tableNext();
    if (t === 'moved') { commit(); draw(); if (E().doc !== prev) settle(prev); window.phoneReset?.(); return; }
    if (t === 'out') leaveTable();
  }
  if (!isFree(E().cursor) && NB.ed.matrixDown()) return draw();   /* in a matrix: the cell below, then out (KEY-10) */
  const c0 = E().cursor, st = !isFree(c0) && NUM.stepOf(E().doc, c0.block);
  if (st) return loop(st);
  const c = E().cursor; let x, y;
  if (isFree(c)) { x = c.x; y = c.y < TOP ? TOP : c.y + PITCH; }
  else {
    const b = E().doc.blocks[c.block], box = NB.R.box(b.id);
    x = b.x;
    if (b.y < TOP) y = TOP;
    else { const below = box ? box.b - (b.y + PITCH) : 0; y = b.y + PITCH * (1 + (below > 12 ? Math.ceil((below - 12) / PITCH) : 0)); }
  }
  y = clearOf(x, y, isFree(c) ? null : c.block);
  /* past the foot the page grows (D-10: writing does not move onto the next page); only a page at its ceiling turns */
  if (y > MAX_ROW) { turn(1, true); NB.ed.setCursor(freeCursor(x, TOP)); return draw(); }
  NB.ed.setCursor(freeCursor(x, y)); draw();
}
/* the next line under a note's lowest part (ink only dipping into a line, up to 12 units, does not count) */
function underNote(id) {
  const b = E().doc.blocks[id], box = NB.R.box(id);
  if (b.y < TOP) return TOP;
  const below = box ? box.b - (b.y + PITCH) : 0; return b.y + PITCH * (1 + (below > 12 ? Math.ceil((below - 12) / PITCH) : 0));
}

/* LINE-05: the line next line goes to is free at x, or the line below the writing that is in the way there. The note being
   left is not in the way (its own depth is already counted); ink only dipping into the line (up to 12 units, as in
   nextLine and the page cursor) does not count */
function clearOf(x, y, self) {
  const doc = E().doc;
  for (let guard = 0; guard < 400; guard++) {
    let to = null;
    for (const id of doc.order) {
      if (id === self) continue;
      const b = NB.R.box(id); if (!b) continue;
      if (b.l < x + 24 && b.r > x + 2 && Math.min(b.b, y + PITCH) - Math.max(b.t, y) > 12) to = Math.max(to ?? 0, TOP + Math.ceil((b.b - 12 - TOP) / PITCH) * PITCH);
    }
    if (to === null || to <= y) return y;
    y = to;
  }
  return y;
}


/* ---------- numbering in the margin (spec 5.8: NUM-01..11, KEY-10, EDGE-22, EDGE-26; D-08, D-12, D-13, R-05) ----------
   A tap left of the red line puts the cursor in the margin on that line, with the numbering pad. A mark typed there (1. 1)
   (a) (i) •) is finished by . ) • a quick key or → Write: the cursor crosses into the writing on the same line and the
   keys go back to the tab used before. The step's number stands in the margin, waiting (NB.pend), until its first
   character makes the note (it takes the number in the same undo step). In a numbered step, next line opens the next step
   under it with the next number (the loop); next line on a step still empty ends the list, and so does a tap elsewhere.
   Numbers are never stored as text: engine/numbering.js works them out from the steps' order on the page. */
const RED = NUM.RED_LINE;
function setPend(x, y, num) { NB.pend = { x, y, num }; NB.ed.setNum(num); }
function dropPend() { if (!NB.pend) return; NB.pend = null; NB.ed.setNum(null); }
/* the waiting number lasts while the cursor stays on its line on empty paper; once the note is written it is that note's */
function syncNum() {
  if (!NB.ed) return;
  if (NB.mg && !S.kb) leaveMargin();                    /* the keys were closed (▾, Back, Hide keys): the margin ends */
  if (!NB.pend) return;
  const c = E().cursor;
  if (isFree(c) && c.y === NB.pend.y) return;
  dropPend();
}
/* what the margin shows: each list's numbers, the waiting one, and the mark being typed with the cursor after it */
function drawNums() {
  const doc = E().doc, pend = NB.pend && { id: '@pend', x: NB.pend.x, y: NB.pend.y, num: NB.pend.num };
  const lab = NUM.labels(doc, pend), items = new Map();
  const ids = [...lab.keys()].sort((a, b) => {
    const p = a === '@pend' ? pend : doc.blocks[a], q = b === '@pend' ? pend : doc.blocks[b]; return p.y - q.y || p.x - q.x;
  });
  for (const id of ids) {
    const b = id === '@pend' ? pend : doc.blocks[id];
    if (items.has(b.y)) continue;                      /* one number to a line: the leftmost step's */
    items.set(b.y, { y: b.y, text: lab.get(id), ink: id === '@pend' ? inkNow() : markInk(b, 'writing'), cls: id === '@pend' ? 'pend' : '' });
  }
  if (NB.mg) {
    const it = items.get(NB.mg.y);
    if (NB.mg.text || !it) items.set(NB.mg.y, { y: NB.mg.y, text: NB.mg.text, ink: it ? it.ink : inkNow(), cls: 'typing' + (NB.mg.shake ? ' shake' : '') });
    else it.cls = 'on';                                /* the cursor is on that step's number (NUM-10) */
  }
  NB.R.nums([...items.values()].sort((a, b) => a.y - b.y));
  if (NB.mg) NB.R.caretMargin(NB.mg.y);
}
/* a tap on the margin (NUM-01, EDGE-22): the cursor goes there, on the tapped line, and the numbering pad opens */
function enterMargin(y) {
  dropPend();
  NB.mg = { y, text: '', step: NUM.stepOnLine(E().doc, y) };
  NB.ed.setCursor(freeCursor(MARGIN_X, y));
  if (S.tab === 'Phone') window.camSwap?.();             /* the phone keyboard gives way to the numbering pad (PHONE-06) */
  if (S.tab !== 'Num') { S.numBack = S.tab === 'Phone' ? 'Basic' : S.tab; S.tab = 'Num'; }
  navigator.vibrate && navigator.vibrate(8);
  if (!S.kb) { S.kb = true; window.kbOpened?.(); return render(); }
  keys(); draw();
}
function leaveMargin() { NB.mg = null; if (S.tab === 'Num') S.tab = S.numBack || 'Basic'; }
function shake() {
  if (!NB.mg) return;
  navigator.vibrate && navigator.vibrate(30);
  NB.mg.shake = true; draw();
  const mg = NB.mg; setTimeout(() => { if (NB.mg === mg && mg.shake) { mg.shake = false; if (NB.R) draw(); } }, 340);
}
/* a key of the numbering pad: 'ch' a character of the mark, 'mark' a quick key (1. 1) (a) (i) •), 'del', 'write' (→ Write),
   'leave' (another tab chosen: a mark that can be finished is, else the cursor just crosses) */
export function margin(code, v) {
  if (!NB.ed || !NB.mg) return;
  const mg = NB.mg; mg.shake = false;
  if (code === 'del') {
    if (mg.text) { mg.text = mg.text.slice(0, -1); return draw(); }
    const b = mg.step && E().doc.blocks[mg.step];
    if (b && b.num && NB.ed.setNums({ [b.id]: null })) { NB.ed.setCursor(freeCursor(MARGIN_X, mg.y)); commit(); }   /* its number goes (NUM-10) */
    return draw();
  }
  if (code === 'mark') return finish(v);
  if (code === 'leave') { const t = mg.text && NUM.finishMark(mg.text); return t ? finish(t) : cross(); }
  if (code === 'write') {
    if (!mg.text) return cross();
    const t = NUM.finishMark(mg.text); return t ? finish(t) : shake();
  }
  if (code === 'ch') {
    const r = NUM.markKey(mg.text, v);
    if (!r) return shake();                             /* not a mark, or longer than the margin holds (EDGE-26) */
    if (r.done) return finish(r.done);
    mg.text = r.text; return draw();
  }
}
/* the mark is finished: the step on that line takes it, or a new step waits for its first character (NUM-03) */
function finish(t) {
  const mark = NUM.parseMark(t), mg = NB.mg; if (!mark || !mg) return shake();
  const doc = E().doc, b = mg.step && doc.blocks[mg.step];
  const num = NUM.numFor(doc, mark, mg.y, b ? b.x : MARGIN_X);
  leaveMargin();
  if (b) {
    /* a note already on that line: it is numbered (a new mark over a number starts a list from it, NUM-10) */
    NB.ed.setNums(b.num ? NUM.remark(doc, b.id, num) : { [b.id]: num });
    const nb = E().doc.blocks[b.id]; NB.ed.setCursor(cursorAt(nb.id, 'root', nb.row, 0)); commit();
  } else {
    NB.ed.setCursor(freeCursor(MARGIN_X, mg.y)); setPend(MARGIN_X, mg.y, num);
  }
  keys(); draw();
}
/* → Write with nothing typed: into the writing on the same line, numbered as it was */
function cross() {
  const mg = NB.mg, b = mg.step && E().doc.blocks[mg.step]; leaveMargin();
  NB.ed.setCursor(b ? cursorAt(b.id, 'root', b.row, 0) : freeCursor(MARGIN_X, mg.y));
  keys(); draw();
}
/* the loop (NUM-04, NUM-08): the next step goes under the whole step (its wrapped lines too), at its x, numbered next */
function loop(id) {
  const doc = E().doc, b = doc.blocks[id], low = [id, ...NUM.wrapsOf(doc, id)].pop();
  const at = NUM.loopLine(doc, id, underNote(low), y => clearOf(b.x, y, null));
  if (!at) return;
  if (at.insert && !NB.ed.insertLines(at.y, 1)) { notice('This page is full, so there is no room for another step here. Carry on on the next page (›).'); return draw(); }
  if (at.insert) commit();
  if (at.y > MAX_ROW) { turn(1, true); NB.ed.setCursor(freeCursor(b.x, TOP)); return draw(); }   /* a list does not go on over the page (NUM-11) */
  NB.ed.setCursor(freeCursor(b.x, at.y));
  setPend(b.x, at.y, b.num);
  window.phoneReset?.(); draw();
}

/* ---------- pages ---------- */

/* the page a turn goes to, and add() to make it when it is not there yet (take() takes it out again); null when there is none. No new page
   after an empty one. Solving a question, only its own pages turn, up to 3 (exercise.js) */
function pageTo(d, quiet) {
  const bk = book(), used = hasWriting(bk.pages[S.pg]) || !!sheetOf(bk, S.pg).title, n = bk.pages.length, x = exNow(), none = { add() {}, take() {} };
  const p = window.EXER && bk.sets ? EXER.step(S.pg, d, used) : S.pg + d < 0 || S.pg + d >= n && !used ? null : { to: S.pg + d, add: S.pg + d >= n ? 'page' : undefined };
  if (!p) { if (x && x.kind === 'work' && d > 0 && x.of >= EXER.SOLVE_PAGES) notice(`A question has up to ${EXER.SOLVE_PAGES} pages. Rough paper gives you more room.`); return null; }
  if (!p.add) return { to: p.to, ...none };
  if (p.add === 'work') return { to: p.to, add: () => EXER.addWork(p.to), take: () => { if (hasWriting(bk.pages[p.to])) return; const pid = bk.pids[p.to]; for (const k of ['pages', 'pids', 'dates']) bk[k].splice(p.to, 1); if (bk.looks) delete bk.looks[pid]; } };
  if (window.STUDY && !STUDY.roomy(bk)) { if (!quiet) STUDY.full(); return null; }      /* its leaves are used up: more are offered (study.js) */
  return { to: p.to, add: () => { bk.pages.push(createDoc()); bk.dates.push(today()); syncPids(bk); if (window.STUDY) STUDY.added(bk, S.pg, p.to); }, take: () => { if (bk.pages.length === p.to + 1 && !hasWriting(bk.pages[p.to])) { const pid = bk.pids[p.to]; bk.pages.pop(); bk.dates.pop(); if (bk.pids.length > bk.pages.length) bk.pids.pop(); if (bk.looks) delete bk.looks[pid]; } } };
}
export function turn(d, keepKeys) {
  const bk = book(); if (!bk) return;
  if (S.rg && keepKeys) return roughNew();        /* the sheet is full: he goes on on another (TD-07) */
  roughClose(true);
  /* a turn happens only at 100% (spec D-17): zoomed in, the page first goes back to the normal view, then turns */
  if (S.z > 1.001 && typeof fitPage === 'function') { fitPage(() => turn(d, keepKeys)); return; }
  if (NB.ed) commit();
  if (NB.mg) leaveMargin(); if (NB.ed) dropPend();
  const go = pageTo(d); if (!go) return; const to = go.to; go.add();
  const snap = pageSnap();
  S.pg = to; bk.last = to; NB.pg = -1;
  if (!keepKeys) S.kb = false;
  S.cur = false;
  render(); save();
  flip(snap, d > 0, to + 1, bk.pages.length);
}

/* ---------- turning the page: the page is turned by its corner, like a reading app (pagecurl.js) ---------- */

/* a picture of the page as it is now (a copy of its drawing, without ids, caret or menus), and where it was on the screen */
function pageSnap() {
  const fit = g$('#fit'), st = g$('#stage'); if (!fit || !st) return null;
  const c = INKH.copyInk(fit, fit.cloneNode(true)); c.removeAttribute('id');   /* a copied canvas is empty: InkHand's pictures go with it */
  c.querySelectorAll('#nbbar, #caret, #zpill, .lnhl').forEach(e => e.remove());
  c.querySelectorAll('[id]').forEach(e => { if (e.id === 'page') e.classList.add('pgcopy'); e.removeAttribute('id'); });
  c.querySelectorAll('.blk.act, .blk.pick').forEach(e => e.classList.remove('act', 'pick'));
  return { el: c, fit: fit.getBoundingClientRect(), st: st.getBoundingClientRect() };
}
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* the curl is on unless he turned it off in Aa (or the phone asks for less motion) */
const curlOn = () => DATA.flip !== 'off' && !CALM;
/* one page picture in a layer as big as the window over the page */
function sheet(snap) {
  const w = document.createElement('div'), leaf = document.createElement('div'); leaf.className = 'leaf';
  Object.assign(leaf.style, { left: snap.fit.left - snap.st.left + 'px', top: snap.fit.top - snap.st.top + 'px', width: snap.fit.width + 'px', height: snap.fit.height + 'px' });
  leaf.appendChild(snap.el); w.appendChild(leaf); return w;
}
function curlBox(st) {
  g$('#flip')?.remove();
  const box = document.createElement('div'); box.id = 'flip'; box.setAttribute('aria-hidden', 'true');
  Object.assign(box.style, { left: st.left + 'px', top: st.top + 'px', width: st.width + 'px', height: st.height + 'px' });
  (g$('#app') || document.body).appendChild(box);        /* inside #app: the page's fonts and colours apply */
  return box;
}
/* forward: the page he was on is peeled off from its corner, the new one is beneath it.
   back: the page before comes back over from the left and lies down on the one he was on */
function setupCurl(old, now, forward, corner) {
  const box = curlBox(now.st);
  const c = forward ? makeCurl(box, sheet(old), sheet(now), corner) : makeCurl(box, sheet(now), sheet(old), corner);
  if (!forward) c.set(-c.w, c.C[1]);
  return { box, c };
}
/* a turn made by a button or the keys: the corner is lifted and carried across */
function flip(old, forward, n, total) {
  pageLabel(n, total);
  if (!curlOn()) return;
  const now = pageSnap(); if (!old || !now) return;
  const { box, c } = setupCurl(old, now, forward, 'bottom');
  c.to(forward ? -c.w : c.w, c.C[1], 520, () => box.remove());
}
/* a turn made with the finger: the corner follows it; let go past a fifth of the page and it turns, else it lies back */
function startCurl(d, gs) {
  const bk = book(); if (!bk || !curlOn() || S.zoom || RG.on) return null;   /* with rough paper open the page stays (RGH-03) */
  if (NB.ed) commit();
  const gone = pageTo(d, true), from = S.pg; if (!gone) return null; const to = gone.to;
  const old = pageSnap(); if (!old) return null;
  gone.add();
  S.bars = false;                                   /* a swipe on the page puts the top bar away (0.8.8) */
  S.pg = to; bk.last = to; NB.pg = -1; render();
  const now = pageSnap(); if (!now) return null;
  const corner = gs.y0 - now.st.top < now.st.height / 2 ? 'top' : 'bottom';
  const { box, c } = setupCurl(old, now, d > 0, corner);
  const w = c.w, h = c.h, Cy = c.C[1], start = d > 0 ? w : -w, lift = corner === 'top' ? 1 : -1;
  const cl = {
    move(x, y) {
      const px = Math.max(-w, Math.min(w, start + 1.7 * (x - gs.x0))), p = (w - px) / (2 * w);
      const py = Math.max(-0.3 * h, Math.min(1.3 * h, Cy + 0.6 * (y - gs.y0) + lift * Math.sin(Math.PI * p) * h * 0.12));
      c.set(px, py);
    },
    end(dx, cancelled) {
      const go = !cancelled && (d > 0 ? dx < -w * 0.18 : dx > w * 0.18);
      if (go) {
        c.to(d > 0 ? -w : w, Cy, 260, () => { box.remove(); if (S.kb) { S.kb = false; render(); } save(); });
        pageLabel(to + 1, bk.pages.length);
      } else c.to(start, Cy, 220, () => {
        S.pg = from; bk.last = from; NB.pg = -1;
        gone.take();
        render(); box.remove();
      });
    },
  };
  return cl;
}
/* after a turn the page pill (D-29) shows the new number for a moment, at the top right under the date, and fades; a screen
   reader hears "Page 3 of 4" */
function pageLabel(n, total) {
  const p = g$('.work > .pgpill'), t = p && p.querySelector('.pgp-n');
  if (t) { t.textContent = `${n} / ${total}`; p.setAttribute('aria-label', `Page ${n} of ${total}. Show the top bar`); }
  if (typeof pillShow === 'function') pillShow();
  let l = g$('#pglive'); if (!l) { l = document.createElement('div'); l.id = 'pglive'; l.className = 'sr'; l.setAttribute('role', 'status'); document.body.appendChild(l); }
  l.textContent = `Page ${n} of ${total}`;
}
/* the screen line under which the page is clear: under the top bar when it is open. The camera keeps the cursor below it and
   menus open below it. The page pill is not counted (0.8.9): it gets out of the way of the cursor and the writing instead */
function clearTop() {
  const e = g$('.top.over'); if (!e) return -Infinity;
  const r = e.getBoundingClientRect(); return r.height ? r.bottom + 4 : -Infinity;
}

/* ---------- press and hold on a note: Move, Select, Duplicate, Delete ---------- */

function makeBar(page) {
  const bar = document.createElement('div'); bar.id = 'nbbar'; bar.hidden = true; bar.setAttribute('role', 'toolbar');
  barMain(bar);
  for (const t of ['pointerdown', 'pointerup']) bar.addEventListener(t, ev => ev.stopPropagation());
  bar.addEventListener('click', ev => {
    ev.stopPropagation();
    const btn = ev.target.closest('button'), a = btn?.dataset.a, id = NB.mark ? NB.mark.id : NB.pick;
    if (NB.line && a) { if (!btn.disabled) lineAct(a); return; }
    if (!a || !id) return;
    if (a === 'style') { NB.part = 'writing'; barStyle(bar); return placeBar(); }
    if (a === 'done') { barMain(bar); NB.pick = null; NB.mark = null; return draw(); }
    if (a === 'box' || a === 'under') { style(a); if (NB.part === a && !(E().doc.blocks[id].look || {})[a]) NB.part = 'writing'; barStyle(bar); return placeBar(); }
    if (a === 'hl') { NB.ed.styleBlock(id, { hl: btn.dataset.v || null }); commit(); return draw(); }
    if (a === 'part') { NB.part = btn.dataset.v; return placeBar(); }
    if (a === 'ink') { NB.ed.recolour(id, NB.mark ? NB.mark.part : NB.part, btn.dataset.v); commit(); return draw(); }
    if (a === 'del') { NB.ed.deleteBlock(id); NB.pick = null; }
    else if (a === 'dup') {
      /* a shape or a table takes many lines: its copy stands under it, and what was there makes room */
      const prev = E().doc, b = prev.blocks[id], tall = hasFig(b.row) || hasTable(b.row); NB.ed.duplicateBlock(id, tall ? underNote(id) - b.y : undefined); NB.pick = E().cursor.block; if (tall) { commit(); draw(); return settle(prev); }
    }
    else if (a === 'select') {
      NB.ed.selectNote(id); NB.pick = null; cursorHandle(false);
      if (!S.kb) { S.kb = true; window.kbOpened?.(); commit(); return render(); }
    } else if (a === 'move') { NB.armMove = id; notice('Drag the note where you want it.'); return; }
    commit(); draw();
  });
  (g$('.work') || page).appendChild(bar); NB.barEl = bar;                 /* drawn at its own size, not scaled with the page */
  g$('#stage')?.addEventListener('scroll', placeBar, { passive: true });
}
const BAR_MAIN = '<button data-a="move">Move</button><button data-a="select">Select</button><button data-a="style">Style</button><button data-a="dup">Duplicate</button><button data-a="del" class="danger">Delete</button>';
const NAMES = { yellow: 'Yellow', green: 'Green', pink: 'Pink', blue: 'Blue', black: 'Black', red: 'Red' };
function barMain(bar) { bar.className = ''; bar.innerHTML = BAR_MAIN; }
const SWATCHES = () => INKS.map(c => `<button data-a="ink" data-v="${c}" class="sw ink-${c}" aria-label="${NAMES[c]}"></button>`).join('');
const PARTS = { writing: 'Writing', box: 'Box', under: 'Underline' };
/* the Style panel: box, underline, a highlighter, and the Colour row (spec NOTE-16): which part to paint (only the parts the
   note has: Writing, Box, Underline), then its colour. Each part keeps its own colour. */
function barStyle(bar) {
  const l = (NB.pick && E().doc.blocks[NB.pick] && E().doc.blocks[NB.pick].look) || {};
  const parts = ['writing', ...['box', 'under'].filter(k => l[k])];
  if (!parts.includes(NB.part)) NB.part = 'writing';
  bar.className = 'style';
  bar.innerHTML = '<div class="nbs-row"><button data-a="box" class="nbs-box">Box</button><button data-a="under" class="nbs-under">Underline</button><button data-a="done" class="nbs-done">Done</button></div>'
    + '<div class="nbs-row"><span>Highlight</span><button data-a="hl" data-v="" class="sw none" aria-label="No highlight"></button>'
    + HIGHLIGHTS.map(c => `<button data-a="hl" data-v="${c}" class="sw hl-${c}" aria-label="${NAMES[c]} highlight"></button>`).join('') + '</div>'
    + '<div class="nbs-row nbs-parts"><span>Colour of</span>' + parts.map(k => `<button data-a="part" data-v="${k}" class="nbs-part">${PARTS[k]}</button>`).join('') + '</div>'
    + '<div class="nbs-row"><span></span>' + SWATCHES() + '</div>';
}
/* a box or underline picked by a tap on its line (spec NOTE-17): just its colours */
function barMark(bar) {
  bar.className = 'style mark';
  bar.innerHTML = `<div class="nbs-row"><span>${NB.mark.part === 'box' ? 'Box colour' : 'Underline colour'}</span><button data-a="done" class="nbs-done">Done</button></div><div class="nbs-row">${SWATCHES()}</div>`;
}
function placeBar() {
  const bar = g$('#nbbar'); if (!bar) return;
  lineMark();
  if (NB.line) {
    if (bar.className !== 'line') barLine(bar);
    bar.querySelector('[data-a="rm"]').disabled = lineHasWriting(E().doc, boxes(), NB.line.top);
    bar.hidden = false;
    return put(bar, { l: 0, r: PAGE_W, t: NB.line.top, b: NB.line.top + PITCH }, true);
  }
  if (NB.mark && !markInk(E().doc.blocks[NB.mark.id], NB.mark.part)) NB.mark = null;     /* undone, or taken off */
  if (NB.mark) {
    if (bar.className !== 'style mark') barMark(bar);
    const blk = E().doc.blocks[NB.mark.id]; bar.hidden = false;
    bar.querySelectorAll('[data-a="ink"]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === markInk(blk, NB.mark.part)));
    return put(bar, NB.R.box(NB.mark.id), false);
  }
  if (bar.className === 'style mark') barMain(bar);
  if (!NB.pick || !E().doc.blocks[NB.pick]) { NB.pick = null; bar.hidden = true; if (bar.className) barMain(bar); return; }
  const b = NB.R.box(NB.pick); bar.hidden = false;
  if (bar.className === 'style') {
    const blk = E().doc.blocks[NB.pick], l = blk.look || {};
    if (bar.querySelectorAll('.nbs-part').length !== 1 + !!l.box + !!l.under) barStyle(bar);
    bar.querySelector('.nbs-box').setAttribute('aria-pressed', !!l.box);
    bar.querySelector('.nbs-under').setAttribute('aria-pressed', !!l.under);
    bar.querySelectorAll('[data-a="hl"]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === (l.hl || '')));
    bar.querySelectorAll('[data-a="part"]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === NB.part));
    bar.querySelectorAll('[data-a="ink"]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === markInk(blk, NB.part)));
  }
  put(bar, b, false);
}
/* on the screen (spec NOTE-10): 8 px clear of every edge of what he can see, above the note (or line), or below it if there
   is no room. b is in page units; centre: the menu sits in the middle of what he can see (the line menu) */
function put(bar, b, centre) {
  const v = seen(), host = (bar.offsetParent || document.body).getBoundingClientRect(), pr = g$('#page').getBoundingClientRect(), k = NB.R.scale();
  const n = { l: pr.left + b.l * k, r: pr.left + b.r * k, t: pr.top + b.t * k, b: pr.top + b.b * k };
  const w = bar.offsetWidth, h = bar.offsetHeight, M = 8;
  let L = v ? v.l : 0, R = v ? v.r : innerWidth; const T = Math.max(v ? v.t : 0, clearTop() - M), B = v ? v.b : innerHeight;
  if (w > R - L - 2 * M) { const q = (g$('.pgst') || document.body).getBoundingClientRect(); L = q.left; R = q.right; }   /* wider than the sheet of rough paper: over the page beside it */
  const x = Math.max(L + M, Math.min(R - M - w, centre ? (L + R - w) / 2 : n.l));
  let y = n.t - h - 10;
  if (y < T + M) y = n.b + 10 <= B - M - h ? n.b + 10 : Math.max(T + M, Math.min(B - M - h, n.t - h - 10));
  bar.style.left = (x - host.left) + 'px'; bar.style.top = (y - host.top) + 'px';
}

/* ---------- press and hold an empty spot of a line: Insert 1 line, Insert 3 lines, Remove line (spec LINE-02..04, D-09) ---------- */

function barLine(bar) {
  bar.className = 'line';
  bar.innerHTML = '<button data-a="ins1">Insert 1 line</button><button data-a="ins3">Insert 3 lines</button><button data-a="rm">Remove line</button><button data-a="paste">Paste</button>';
}
/* the held line, highlighted across the page while its menu is open */
function lineMark() {
  const page = g$('#page'); if (!page) return;
  let h = NB.lnhl && NB.lnhl.parentNode === page ? NB.lnhl : null;   /* kept, not looked for in a page of 500 notes */
  if (!NB.line) { if (h) h.remove(); return; }
  if (!h) { h = NB.lnhl = document.createElement('div'); h.className = 'lnhl'; h.setAttribute('aria-hidden', 'true'); page.appendChild(h); }
  h.style.top = NB.line.top + 'px';
}
function closeLine() { NB.line = null; const bar = g$('#nbbar'); if (bar && bar.className) barMain(bar); }
/* the hold has lasted: the menu for that line. The keyboard closes (EDGE-23), so the menu and the page are what he sees */
function openLine(top, x) {
  navigator.vibrate && navigator.vibrate(12);
  NB.pick = null; NB.armMove = null; NB.line = { top, x: Number.isFinite(x) ? x : MARGIN_X }; cursorHandle(false);
  /* the cursor stays where it was, shown and still, so closing the menu goes back to it without a keyboard (GEST-05) */
  if (S.kb) { S.kb = false; S.cur = true; render(); save(); } else draw();
}
function lineAct(a) {
  const top = NB.line.top, lx = NB.line.x, prev = E().doc; closeLine();
  /* Paste on a held line: what was copied goes in there, where the finger was (TYPE-10) */
  if (a === 'paste') { NB.ed.setCursor(freeCursor(Math.round(Math.max(MARGIN_X, Math.min(WRITE_R - 40, lx))), top)); draw(); return doPaste(); }
  if (a === 'ins1' || a === 'ins3') {
    const n = a === 'ins1' ? 1 : 3;
    if (!NB.ed.insertLines(top, n) && prev.order.some(id => prev.blocks[id].y >= top)) notice('This page is full, so no lines can be inserted here. Carry on on the next page (›).');
    commit(); return draw();
  }
  if (a === 'rm' && NB.ed.removeLine(top, boxes())) { commit(); draw(); settle(prev); return; }
  draw();
}

/* ---------- the tools bar: Box, Underline, Highlight and the ink, for the note being written ---------- */

/* Inks (spec NOTE-14, NOTE-18, Q-07). The ink dot that is pressed is the ink the next character is written in:
   - borrowed: a colour held on its dot, for a moment (its dot pulses); tapping it again goes back, tapping another ends it;
   - chosen: a colour tapped, for what is written from now on (it is also the pen for new notes, DATA.pen);
   - otherwise the ink already where the cursor is (a tap into red writing carries on in red), or the pen on empty paper.
   A tap on a dot never recolours what is already written: that is the hold menu's Colour row (NOTE-16). */
const NAME = c => c[0].toUpperCase() + c.slice(1);
const penInk = () => (INKS.includes(DATA.pen) ? DATA.pen : 'blue');
const pen = () => (penInk() !== 'blue' ? { ink: penInk() } : null);
function inkNow() {
  if (NB.borrow) return NB.borrow.ink;
  if (NB.chosen) return NB.chosen;
  const c = NB.ed && E().cursor;
  return (c && !isFree(c) && inkAt(E().doc, c)) || penInk();
}
/* the editor writes new notes in the pen (or the borrowed or chosen ink), and new characters in the ink of the moment */
function syncPen() {
  if (!NB.ed) return;
  const now = NB.borrow ? NB.borrow.ink : NB.chosen;
  NB.ed.setPen(now ? (now !== 'blue' ? { ink: now } : null) : pen());
  const c = E().cursor;
  NB.ed.setInk(now || (!isFree(c) && inkAt(E().doc, c)) || null);   /* carrying on after red writing writes red */
}
/* the note the tools act on: the one held, else the one the cursor is in */
const current = () => { if (!NB.ed) return null; if (NB.pick && E().doc.blocks[NB.pick]) return NB.pick; const c = E().cursor; return !isFree(c) && E().doc.blocks[c.block] ? c.block : null; };
/* Box and Underline put the mark on in the ink of the moment (borrowed, chosen, or at the cursor; NOTE-15); on a held note,
   in its own ink unless one is borrowed. A colour is stored only when it differs from the writing's. A second tap takes it off. */
export function style(what) {
  const id = current();
  if (!id) { notice('Tap inside a note (or hold it) first, then choose Box, Underline or Highlight.'); return false; }
  const b = E().doc.blocks[id], l = b.look || {};
  if (what === 'hl') NB.ed.styleBlock(id, { hl: l.hl ? null : 'yellow' });
  else if (l[what]) NB.ed.styleBlock(id, { [what]: false });
  else {
    const c = NB.pick === id && !NB.borrow ? markInk(b, 'writing') : inkNow();   /* a held note: its own ink, unless one is borrowed */
    NB.ed.styleBlock(id, { [what]: true, ...(c !== markInk(b, 'writing') ? { [what === 'box' ? 'boxInk' : 'underInk']: c } : {}) });
  }
  commit(); draw(); return true;
}
/* a tap on an ink dot: ends a borrow (back to the ink before it, or on to another), or chooses that ink */
export function ink(c) {
  if (!INKS.includes(c)) return;
  const b = NB.borrow; NB.borrow = null;
  if (b && c === b.ink) NB.chosen = b.chosen || b.was;           /* back to the ink in use before the borrow */
  else { NB.chosen = c; DATA.pen = c === 'blue' ? '' : c; save(); }
  syncPen(); draw();
}
/* holding an ink dot borrows that colour (NOTE-14): its dot pulses until it is tapped, or another dot is */
export function borrow(c) {
  if (!INKS.includes(c)) return;
  const was = NB.borrow ? null : inkNow();
  NB.borrow = NB.borrow ? { ...NB.borrow, ink: c } : { ink: c, chosen: NB.chosen, was };
  navigator.vibrate && navigator.vibrate(12);
  if (was) notice(was === c ? `${NAME(c)} borrowed. Tap it to end the borrow.` : `${NAME(c)} borrowed. Tap ${NAME(c).toLowerCase()} again to go back to ${was}.`);
  syncPen(); draw();
}
function syncTools() {
  const t = g$('.tools'); if (!t) return;
  /* Undo and Redo are greyed when there is nothing to undo or redo (spec KEY-12); a tap then does nothing */
  const h = NB.ed && E().history;
  for (const [k, n] of [['undo', h ? h.undo.length : 0], ['redo', h ? h.redo.length : 0]]) { const b = t.querySelector(`[data-do="${k}"]`); if (b) b.toggleAttribute('data-none', !n); }
  const id = current(), l = (id && E().doc.blocks[id].look) || {};
  for (const [k, on] of [['box', !!l.box], ['under', !!l.under], ['hl', !!l.hl]]) { const b = t.querySelector(`[data-do="lk"][data-arg="${k}"]`); if (b) b.setAttribute('aria-pressed', on); }
  const now = NB.ed ? inkNow() : penInk();
  t.querySelectorAll('[data-ink]').forEach(b => {
    const on = b.dataset.ink === now, lent = !!NB.borrow && b.dataset.ink === NB.borrow.ink;
    b.setAttribute('aria-pressed', on); b.classList.toggle('borrow', lent);
    b.setAttribute('aria-label', NAME(b.dataset.ink) + ' ink' + (lent ? ', borrowed' : ''));
  });
}
/* the ink dots: a hold borrows (the click that follows it does nothing more); a finger that moves is not a hold */
let DOT = null;
const dotAt = t => t && t.closest && t.closest('.tools [data-ink]');
addEventListener('pointerdown', ev => {
  const d = dotAt(ev.target); if (!d || S.screen !== 'book2') { DOT = null; return; }
  const gs = DOT = { c: d.dataset.ink, x: ev.clientX, y: ev.clientY, fired: false };
  gs.t = setTimeout(() => { if (DOT === gs) { gs.fired = true; borrow(gs.c); } }, HOLD_MS);
}, true);
addEventListener('pointermove', ev => { if (DOT && !DOT.fired && Math.hypot(ev.clientX - DOT.x, ev.clientY - DOT.y) > 10) { clearTimeout(DOT.t); DOT = null; } }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (DOT) { clearTimeout(DOT.t); if (!DOT.fired) DOT = null; else DOT.at = Date.now(); } }, true);
addEventListener('click', ev => { if (DOT && DOT.fired && dotAt(ev.target)) { ev.stopPropagation(); ev.preventDefault(); } if (DOT && DOT.fired) DOT = null; }, true);
addEventListener('contextmenu', ev => { if (dotAt(ev.target)) ev.preventDefault(); }, true);
/* back button: the hold menu closes first */
export function back() {
  if (NB.ask) { NB.ask = null; placeAsk(null); return true; }
  if (NB.line) { closeLine(); draw(); return true; }
  if (NB.pick || NB.armMove || NB.mark) { const bar = g$('#nbbar'); if (bar && bar.className) barMain(bar); NB.pick = null; NB.armMove = null; NB.mark = null; draw(); return true; }
  if (SEL.cur) { SEL.cur = false; draw(); return true; }                      /* the cursor's Paste bar */
  if (NB.ed && E().sel) { NB.ed.setCursor(E().cursor); draw(); return true; }   /* a selection: the cursor stays where it was */
  return false; }
/* Back with the numbering pad open: the margin closes, the keys of the tab before it come back */
export function backMargin() { if (!NB.mg) return false; leaveMargin(); keys(); draw(); return true; }

/* ---------- touches on the page ---------- */

const rowTop = y => y < TOP ? Math.max(4, Math.min(TOP - 32, Math.round((y - 12) / 16) * 16)) : Math.min(lastRow(), TOP + Math.floor((y - TOP) / PITCH) * PITCH);
const snapY = y => y < TOP ? Math.max(4, Math.round(y / 4) * 4) : Math.min(lastRow(), TOP + Math.round((y - TOP) / PITCH) * PITCH);
function bindTouches(page) {
  page.addEventListener('click', ev => { const m = ev.target.closest('.ansmk'); if (!m || !m._q || page !== NB.R.page) return; ev.stopPropagation(); NB.ask = NB.ask === m._q.rec ? null : m._q.rec; if (NB.ask) { menusOff(); NB.ask = m._q.rec; } placeMarks(); });
  const k = () => NB.R.scale();
  page.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (S.pinch > Date.now()) return;
    /* drawing is open: the finger draws, on whichever paper it lands (DRAW-02) */
    if (S.draw && window.DRAWER) { if (page !== NB.R.page) wake(page); return DRAWER.down(ev, page); }
    if (S.kit) { NB.gesture = null; return; }                 /* the instruments lie on the page: a tap writes nothing (SET-01) */
    if (ev.target.closest('#nbbar,#nbask')) return;
    const mk = ev.target.closest('.ansmk,.wmk'); if (mk && page === NB.R.page) { NB.gesture = null; return; }
    if (NB.ask) { NB.ask = null; placeAsk(null); }
    /* the toolbar's handle lies over the page and lets everything through: a tap or a hold on it is its own (desk.js, DESK-03) */
    const dk = window.DESK && DESK.at(ev.clientX, ev.clientY, ev.target);
    if (dk || page !== NB.R.page) {
      const gs = NB.gesture = { desk: dk, other: !dk, x0: ev.clientX, y0: ev.clientY, held: false, cancel: false, tap: ev.target, timer: null };
      gs.timer = setTimeout(() => { if (NB.gesture !== gs || gs.cancel) return; if (dk) { gs.held = true; DESK.grab(); } else heldOther(page, gs); }, HOLD_MS);
      return;
    }
    const pr0 = page.getBoundingClientRect(), inMargin = (ev.clientX - pr0.left) / k() < RED;
    const ex = exNow(); if (ex && ex.kind === 'list') { NB.gesture = { list: true, x0: ev.clientX, y0: ev.clientY, held: false, cancel: false, tap: ev.target, timer: null }; return; }   /* a tap asks about the question, a swipe turns (exercise.js) */
    let blk = inMargin ? null : ev.target.closest('.blk'); const onAsk = !!ex && !!(E().doc.blocks[blk?.dataset.b] || {}).ask; if (onAsk) blk = null;
    const gs = NB.gesture = { id: blk ? blk.dataset.b : null, x0: ev.clientX, y0: ev.clientY, held: false, drag: false, cancel: false, timer: null, tap: ev.target };
    if (gs.id && !NB.armMove && window.SHAPER) gs.fig = SHAPER.grab(ev.clientX, ev.clientY);      /* a corner or a label of the figure being worked on */
    if (gs.id && NB.armMove === gs.id) gs.held = true;
    else if (gs.id) gs.timer = setTimeout(() => {
      if (NB.gesture === gs && !gs.cancel) { gs.held = true; gs.fig = null; navigator.vibrate && navigator.vibrate(12); NB.pick = gs.id; draw(); }
    }, HOLD_MS);
    else {
      /* an empty spot of a line (no note under the finger): held still, it opens that line's menu (LINE-02) */
      const y = (ev.clientY - page.getBoundingClientRect().top) / k();
      if (y >= Math.max(TOP, askEnd()) && y < NB.h) gs.timer = setTimeout(() => {
        if (NB.gesture === gs && !gs.cancel) { gs.held = true; gs.line = true; openLine(rowTop(y), (ev.clientX - page.getBoundingClientRect().left) / k()); }
      }, HOLD_MS);
    }
  });
  page.addEventListener('pointermove', ev => {
    if (S.draw && window.DRAWER) return DRAWER.move(ev);
    const gs = NB.gesture; if (!gs) return;
    const dx = ev.clientX - gs.x0, dy = ev.clientY - gs.y0;
    if (gs.desk || gs.other) {
      if (gs.desk && gs.held) return DESK.move(ev.clientX, ev.clientY);
      if (Math.hypot(dx, dy) > 8) { clearTimeout(gs.timer); gs.cancel = true; if (gs.desk && Math.abs(dx) > 14 && Math.abs(dx) > 1.5 * Math.abs(dy) && page === NB.R.page) { gs.desk = false; gs.curl = startCurl(dx < 0 ? 1 : -1, gs); if (gs.curl) gs.curl.move(ev.clientX, ev.clientY); } }
      return;
    }
    if (gs.fig) {
      if (!gs.fig.on) { if (Math.hypot(dx, dy) < 6) return; clearTimeout(gs.timer); if (gs.fig.whole) { SHAPER.whole(); gs.fig = null; gs.held = gs.whole = true; } else gs.fig.on = true; }
      if (gs.fig) return gs.fig.move(ev.clientX, ev.clientY);
    }
    if (gs.line) return;                                   /* a held line: the finger lifting is all that is left */
    if (!gs.held) {
      if (gs.curl) return gs.curl.move(ev.clientX, ev.clientY);
      if (Math.hypot(dx, dy) > 8) { clearTimeout(gs.timer); gs.cancel = true; }
      /* a sideways drag lifts the page by its corner */
      if (gs.cancel && !gs.flat && Math.abs(dx) > 14 && Math.abs(dx) > 1.5 * Math.abs(dy)) { gs.curl = startCurl(dx < 0 ? 1 : -1, gs); if (gs.curl) gs.curl.move(ev.clientX, ev.clientY); else gs.flat = true; }
      return;
    }
    if (Math.hypot(dx, dy) > 4 || gs.drag) {
      gs.drag = true; NB.pick = gs.id; g$('#nbbar').hidden = true;
      const b = E().doc.blocks[gs.id], t = b && dropAt(gs.id, dx / k(), dy / k());
      if (t) NB.R.drag(gs.id, t.x - b.x, t.y - b.y);      /* the note follows the finger, snapped to where it would land */
    }
  });
  page.addEventListener('touchmove', ev => { if (S.draw && ev.cancelable || NB.gesture && (NB.gesture.held || NB.gesture.curl || NB.gesture.fig)) ev.preventDefault(); }, { passive: false });
  const finish = (ev, cancelled) => {
    if (S.draw && window.DRAWER) return DRAWER.up(ev, cancelled);
    const gs = NB.gesture; if (!gs) return; NB.gesture = null; clearTimeout(gs.timer);
    if (S.pinch > Date.now()) cancelled = true;          /* a pinch is not a tap, a hold or a swipe */
    const dx = ev.clientX - gs.x0, dy = ev.clientY - gs.y0;
    if (gs.curl) return gs.curl.end(dx, cancelled);
    if (gs.fig && gs.fig.on) return gs.fig.end(cancelled);
    if (gs.desk) { if (gs.held) return DESK.drop(cancelled); if (!gs.cancel && !cancelled) { NB.ttap = 0; return DESK.toggle(); } }
    if (gs.other) { if (gs.cancel || cancelled) return; wake(page); return tap(gs.tap, ev.clientX, ev.clientY); }
    if (gs.held) {
      if (gs.drag) {
        NB.R.dragEnd(gs.id);
        const b = E().doc.blocks[gs.id], t = b && dropAt(gs.id, dx / k(), dy / k());
        /* let go off the paper (over the keys, the bars, or past its sides): the note goes back where it was */
        if (!cancelled && t && onPaper(ev.clientX, ev.clientY)) {
          const prev = E().doc;
          if (NB.ed.moveBlock(gs.id, t.x, t.y)) { NB.armMove = null; commit(); draw(); settle(prev, [gs.id]); }
        }
        if (gs.whole) NB.pick = null;                    /* a corner was dragged: the note is not held */
      }
      return draw();
    }
    if (cancelled) return;
    /* a sideways swipe turns the page */
    if (gs.cancel) { if (Math.abs(dx) > 70 && Math.abs(dx) > 1.6 * Math.abs(dy) && !S.zoom && !RG.on) { const was = S.bars, at = S.pg; S.bars = false; turn(dx < 0 ? 1 : -1); if (was && S.pg === at) render(); } return; }
    tap(gs.tap, ev.clientX, ev.clientY);
  };
  page.addEventListener('pointerup', ev => finish(ev, false));
  page.addEventListener('pointercancel', ev => finish(ev, true));
  page.addEventListener('contextmenu', ev => ev.preventDefault());
  /* a screen reader or a hardware key on the title (no finger, so no pointer events) */
  page.addEventListener('click', ev => { const t = NB.ttap; NB.ttap = 0; if (ev.target.closest('.ptitle') && (ev.detail === 0 || Date.now() - t < 700)) openTitle(); });
  page.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.closest('.ptitle')) { ev.preventDefault(); openTitle(); } });
}
/* where a dragged note would land: on a line; at the x of the note on the line above when it is close (steps line up);
   never in the margin column (spec NOTE-06, EDGE-27) */
const SNAP = 12;
function dropAt(id, dx, dy) {
  const b = E().doc.blocks[id]; if (!b) return null;
  const y = Math.max(titled() ? TOP : 0, askEnd(), snapY(b.y + dy)); let x = b.x + dx;
  if (y >= TOP) {
    let best = null;
    for (const o of E().doc.order) { const q = E().doc.blocks[o]; if (o !== id && q.y === y - PITCH && Math.abs(q.x - x) <= SNAP && (best === null || Math.abs(q.x - x) < Math.abs(best - x))) best = q.x; }
    if (best !== null) x = best;
    else if (x < MARGIN_X + SNAP) x = MARGIN_X;
  }
  return { x: Math.round(Math.max(y < TOP ? 8 : MARGIN_X, Math.min(WRITE_R - 26, x))), y };
}
/* the part of the paper he can see: inside the page, below the top of the stage, above the keys and the tools */
function seen() {
  const st = g$('#stage'), pg_ = g$('#page'); if (!st || !pg_) return null;
  const s = st.getBoundingClientRect(), p = pg_.getBoundingClientRect();
  const low = window.beside?.() ? s.bottom : Math.min(s.bottom, ...[g$('#kb'), g$('.tools')].filter(Boolean).map(e => e.getBoundingClientRect().top));
  return { l: Math.max(s.left, p.left), r: Math.min(s.right, p.right), t: Math.max(s.top, p.top), b: Math.min(low, p.bottom) };
}
const onPaper = (x, y) => { const v = seen(); return !!v && x >= v.l && x <= v.r && y >= v.t && y <= v.b; };
/* a note's touch area (app.css .blk:before) lies over its characters, so a tap on a written number reaches the note,
   not the character: find what is under the finger, inside the note, by position (spec B-20) */
function under(target, cx, cy) {
  let blk = target && target.closest && target.closest('.blk');
  if (blk && !blk.isConnected) blk = g$(`#page .blk[data-b="${blk.dataset.b}"]`);   /* the note was drawn again under the finger */
  if (!blk || (target.isConnected && target.closest('.row[data-ref]'))) return target;
  const pick = (x, y) => document.elementsFromPoint(x, y).find(e => blk.contains(e) && e.closest('.row[data-ref]'));
  let e = pick(cx, cy);
  if (!e) {   /* in the touch margin above or below the writing: take the root row's height */
    const row = blk.querySelector('.row[data-ref="root"]'); if (!row) return target;
    const r = row.getBoundingClientRect();
    e = pick(Math.max(r.left + 0.5, Math.min(r.right - 0.5, cx)), Math.max(r.top + 1, Math.min(r.bottom - 1, cy))) || row;
  }
  return e;
}
function tap(target, cx, cy) {
  /* the top bar open (0.8.8): a tap on the page closes it and does nothing else, as for Aa and Pages */
  if (S.bars) { S.bars = false; return render(); }
  { const ex = exNow(); if (ex && ex.kind === 'list') return EXER.tapped((cy - g$('#page').getBoundingClientRect().top) / NB.R.scale()); }
  if (!NB.pick && !NB.line && !NB.mark && target?.closest?.('.ptitle')) { NB.ttap = Date.now(); return; }   /* the page's title: its sheet opens on the click that follows, so that click cannot land on the sheet and close it */
  window.phoneReset?.();
  /* with a note held, a tap right on its box edge or underline picks just that line, for its colour (NOTE-17). Only then:
     on any other note, a tap there goes into the writing (NOTE-02) */
  if (NB.pick && !NB.armMove) {
    const pr = g$('#page').getBoundingClientRect(), m = markAt(NB.pick, (cx - pr.left) / NB.R.scale(), (cy - pr.top) / NB.R.scale());
    if (m) { NB.pick = null; NB.mark = m; const bar = g$('#nbbar'); if (bar) barMain(bar); navigator.vibrate && navigator.vibrate(8); return draw(); }
  }
  if (NB.pick || NB.armMove || NB.line || NB.mark) { NB.pick = null; NB.armMove = null; NB.mark = null; closeLine(); return draw(); }
  /* left of the red line, on a line: the margin (NUM-01) */
  const pr = g$('#page').getBoundingClientRect(), px = (cx - pr.left) / NB.R.scale(), py = (cy - pr.top) / NB.R.scale();
  if (px < RED && py >= Math.max(TOP, askEnd()) && py < NB.h && !calcUp()) return enterMargin(rowTop(py));
  /* anywhere else ends the margin and the loop (NUM-05) */
  if (NB.mg) { leaveMargin(); if (S.kb) keys(); }
  dropPend();
  const fig = figAt(cx, cy); if (fig) return tapFig(fig, cy, py);
  let c = NB.R.hit(under(target, cx, cy), cx, cy);
  if (!c) {
    /* empty paper: near writing it goes into it (NOTE-02), else a new note that keeps clear of it (NOTE-03) */
    const r = g$('#page').getBoundingClientRect(), x = (cx - r.left) / NB.R.scale(), y = (cy - r.top) / NB.R.scale();
    const p = tapPlace(E().doc, boxes(), x, y), b = p.enter && E().doc.blocks[p.enter];
    if (b) c = p.end ? cursorAt(b.id, 'root', b.row, b.row.length) : p.start ? cursorAt(b.id, 'root', b.row, 0) : NB.R.ctx(E().doc).enter(b.id, { x });
    else c = titled() && p.y < TOP ? freeCursor(Math.max(MARGIN_X, p.x), TOP) : freeCursor(p.x, p.y);
  }
  /* the second of two quick taps on a note selects the word under it (CUR-12) */
  if (!calcUp() && doubleTap(c)) { if (!S.kb) { S.kb = true; window.kbOpened?.(); return render(); } return draw(); }
  if (!isFree(E().cursor) && E().cursor.block !== c.block) { leaveTable(); if (!isFree(c) && !cursorOk(E().doc, c)) c = freeCursor(MARGIN_X, TOP); }
  NB.ed.setCursor(c); cursorHandle(!isFree(c) && !calcUp());
  /* the calculator's card is open: the tap says which line it means, and the keys stay away (CALC-12) */
  if (calcUp()) { S.cur = true; NB.R.page.classList.add('rest'); draw(); return CALC.tapped(); }
  /* the keys opening beside the page make it narrower: what was tapped stays under the finger (EDGE-30) */
  if (!S.kb) { const st = g$('#stage'); S.at = { u: py, y: cy - st.getBoundingClientRect().top }; S.kb = true; window.kbOpened?.(); render(); S.at = null; return; }
  draw();
}

/* The held note's box edge or underline under a tap at page point (x, y), or null (NOTE-17). A box is hit within 8 units of
   its drawn line (inside or out), never over the writing; an underline from 6 above its line to 8 below it. The nearer wins. */
const MARK_BAND = 8;
function markAt(held, x, y) {
  let best = null;
  for (const id of [held]) {
    const l = E().doc.blocks[id] && E().doc.blocks[id].look; if (!l || !(l.box || l.under)) continue;
    const m = NB.R.marks(id); if (!m) continue;
    const consider = (part, d) => { if (best === null || d < best.d) best = { id, part, d }; };
    if (l.under && m.under && x >= m.under.l - 2 && x <= m.under.r + 2 && y >= m.under.y - 6 && y <= m.under.y + 8) consider('under', Math.abs(y - m.under.y));
    if (l.box && m.box) {
      const q = m.box, t = m.text;
      const inside = x > t.l && x < t.r && y > t.t && y < t.b;
      const dx = Math.max(q.l - x, 0, x - q.r), dy = Math.max(q.t - y, 0, y - q.b);
      const edge = dx || dy ? Math.hypot(dx, dy) : Math.min(x - q.l, q.r - x, y - q.t, q.b - y);
      if (!inside && edge <= MARK_BAND) consider('box', edge);
    }
  }
  return best && { id: best.id, part: best.part };
}

/* ---------- selection, handles and the clipboard (spec CUR-10, CUR-12..14, TYPE-10, TYPE-11, EDGE-14, EDGE-17, EDGE-29) ----------
   A double tap on a word or number selects it; the note's hold menu Select takes the whole note. A selection shows a handle at
   each end, to drag over more or less (character by character, a fraction or root taken whole), and a bar over it: Cut, Copy,
   Paste, Delete and its colour. Typing replaces it; a tap elsewhere ends it. After a tap into writing a handle under the
   cursor moves it exactly; a tap on that handle offers Paste and Select. Copy keeps what was copied two ways: as plain text on
   the phone's clipboard (other apps can paste it) and as maths here, so a fraction pasted in a notebook is still a fraction. */
let CLIP = null;                 /* { text, nodes }: the last thing copied or cut here */
const DBL_MS = 400, HDL_MS = 5000;
const SEL = { ui: null, bar: null, a: null, b: null, c: null, cur: false, show: false, t: 0, drag: null, mode: '' };
function selUI() {
  if (SEL.ui) { if (!SEL.ui.isConnected) (g$('.work') || document.body).appendChild(SEL.ui); return SEL.ui; }
  const ui = document.createElement('div'); ui.id = 'selui';
  ui.innerHTML = '<div id="selbar" role="toolbar" aria-label="Selection" hidden></div>'
    + '<div class="sfh" data-h="a" role="button" aria-label="Start of the selection: drag to change it"></div>'
    + '<div class="sfh" data-h="b" role="button" aria-label="End of the selection: drag to change it"></div>'
    + '<div class="sfh" data-h="c" role="button" aria-label="The cursor: drag to move it, tap for Paste"></div>';
  SEL.ui = ui; SEL.bar = ui.querySelector('#selbar');
  [SEL.a, SEL.b, SEL.c] = ['a', 'b', 'c'].map(h => ui.querySelector(`[data-h="${h}"]`));
  for (const t of ['pointerdown', 'pointerup', 'click']) SEL.bar.addEventListener(t, ev => { ev.stopPropagation(); if (t === 'pointerdown') ev.preventDefault(); });
  SEL.bar.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b && !b.disabled) selAct(b.dataset.a, b.dataset.v); });
  for (const h of [SEL.a, SEL.b, SEL.c]) bindHandle(h);
  (g$('.work') || document.body).appendChild(ui);
  return ui;
}
const SEL_BAR = '<div class="sb-row"><button data-a="cut">Cut</button><button data-a="copy">Copy</button><button data-a="paste">Paste</button><button data-a="del" class="danger">Delete</button></div>'
  + '<div class="sb-row"><span>Colour</span>' + INKS.map(c => `<button data-a="ink" data-v="${c}" class="sw ink-${c}" aria-label="${c[0].toUpperCase() + c.slice(1)}"></button>`).join('') + '</div>';
/* on rough paper (RGH-09): what is chosen goes onto the page, at the page's cursor */
const SEL_ROUGH = '<div class="sb-row sb-page"><span>To the page</span><button data-a="toCopy">Copy</button><button data-a="toMove">Move</button></div>';
const CUR_BAR = '<div class="sb-row"><button data-a="paste">Paste</button><button data-a="word">Select</button><button data-a="all">Select all</button></div>';
/* the selected characters on screen, first and last (they stand side by side in one row) */
const selEls = () => [...NB.R.page.querySelectorAll('.selected')];
function hideSel() {
  if (!SEL.ui) return;
  SEL.bar.hidden = true; SEL.mode = '';
  for (const h of [SEL.a, SEL.b, SEL.c]) h.classList.remove('on');
}
/* where a handle stands: its tip at (x, y) on the screen, if that is on the part of the paper he can see */
function putHandle(h, x, y, host) {
  const v = seen(), ok = v && x >= v.l - 2 && x <= v.r + 2 && y >= v.t && y <= v.b - 6;
  h.classList.toggle('on', !!ok);
  if (ok) { h.style.left = (x - host.left) + 'px'; h.style.top = (y - host.top) + 'px'; }
}
function placeSel() {
  if (!NB.R || !NB.ed) return;
  const quiet = !!(NB.pick || NB.line || NB.mark || NB.armMove || S.panel || S.pnav || NB.mg);
  const sel = E().sel, cur = E().cursor;
  if (quiet || (!sel && !(SEL.show && S.kb && !isFree(cur)))) { hideSel(); return; }   /* the cursor's handle only with the keys open */
  const ui = selUI(), host = (ui.offsetParent || g$('.work') || document.body).getBoundingClientRect();
  const pr = NB.R.page.getBoundingClientRect(), k = NB.R.scale();
  let box;
  if (sel) {
    const els = selEls(); if (!els.length) { hideSel(); return; }
    const f = els[0].getBoundingClientRect(), l = els[els.length - 1].getBoundingClientRect();
    let t = Infinity, b = -Infinity; for (const e of els) { const r = e.getBoundingClientRect(); t = Math.min(t, r.top); b = Math.max(b, r.bottom); }
    if (!SEL.drag || SEL.drag.h !== 'a') putHandle(SEL.a, f.left, f.bottom, host);
    if (!SEL.drag || SEL.drag.h !== 'b') putHandle(SEL.b, l.right, l.bottom, host);
    SEL.c.classList.remove('on');
    box = { l: (f.left - pr.left) / k, r: (l.right - pr.left) / k, t: (t - pr.top) / k, b: (b - pr.top) / k };
    const m = S.rg ? 'selr' : 'sel'; if (SEL.mode !== m) { SEL.bar.innerHTML = SEL_BAR + (S.rg ? SEL_ROUGH : ''); SEL.mode = m; }
    const own = markInk(E().doc.blocks[sel.block], 'writing'), inks = new Set(selNodes(E().doc, sel).map(n => n.ink || own));
    SEL.bar.querySelectorAll('[data-a="ink"]').forEach(x => x.setAttribute('aria-pressed', inks.size === 1 && inks.has(x.dataset.v)));
  } else {
    SEL.a.classList.remove('on'); SEL.b.classList.remove('on');
    const r = NB.R.caret.getBoundingClientRect();
    if (!SEL.drag) putHandle(SEL.c, r.left + r.width / 2, r.bottom, host);
    box = { l: (r.left - pr.left) / k - 4, r: (r.right - pr.left) / k + 4, t: (r.top - pr.top) / k, b: (r.bottom - pr.top) / k };
    if (SEL.cur && SEL.mode !== 'cur') { SEL.bar.innerHTML = CUR_BAR; SEL.mode = 'cur'; }
  }
  const showBar = !SEL.drag && (sel || SEL.cur);
  SEL.bar.hidden = !showBar;
  if (showBar) {
    SEL.bar.querySelectorAll('[data-a="word"],[data-a="all"]').forEach(x => { x.disabled = !(x.dataset.a === 'all' ? !isFree(cur) && E().doc.blocks[cur.block]?.row.length : !isFree(cur) && wordAt(E().doc, cur)); });
    put(SEL.bar, box, false);
  }
}
/* the cursor handle shows after a tap into writing and goes after a while, or at the next key */
function cursorHandle(on) {
  SEL.show = on; SEL.cur = false; clearTimeout(SEL.t);
  if (on) SEL.t = setTimeout(() => { if (!SEL.drag && !SEL.cur) { SEL.show = false; placeSel(); } }, HDL_MS);
}
/* the cursor that a point on the screen means, in note `only` when given (null: no writing there) */
function cursorAtPoint(x, y, only) {
  const blk = e => e.closest && e.closest('#page .blk');
  let t = document.elementsFromPoint(x, y).find(e => blk(e) && (!only || blk(e).dataset.b === only));
  if (!t && only) {   /* off the note: the nearest point on it */
    const d = NB.R.page.querySelector(`.blk[data-b="${only}"]`); if (!d) return null;
    const r = d.querySelector(':scope > .row').getBoundingClientRect();
    x = Math.max(r.left + 1, Math.min(r.right - 1, x)); y = Math.max(r.top + 2, Math.min(r.bottom - 2, y));
    t = document.elementsFromPoint(x, y).find(e => blk(e) && blk(e).dataset.b === only);
  }
  if (!t) return null;
  let u = under(t, x, y);
  /* between two characters (the air round a sign): the nearer one decides */
  if (u && u.matches && u.matches('.row[data-ref]')) {
    let best = null, bd = Infinity;
    for (const kid of u.children) { if (!kid.dataset.id) continue; const r = kid.getBoundingClientRect(), d = Math.abs((r.left + r.right) / 2 - x); if (d < bd) { bd = d; best = kid; } }
    if (best) u = best;
  }
  const c = NB.R.hit(u, x, y);
  return c && cursorOk(E().doc, c);
}
function bindHandle(h) {
  h.style.touchAction = 'none';
  h.addEventListener('pointerdown', ev => {
    ev.preventDefault(); ev.stopPropagation();
    try { h.setPointerCapture(ev.pointerId); } catch (e) { /* a test's synthetic pointer */ }
    const which = h.dataset.h, r = h.getBoundingClientRect(), tipX = r.left + r.width / 2, tipY = parseFloat(h.style.top) + (h.offsetParent || document.body).getBoundingClientRect().top;
    /* the point on the text that this handle stands for: a little above its tip, in the middle of the line */
    const lineH = NB.R.caret.getBoundingClientRect().height || 20;
    let fixed = null;
    if (which !== 'c' && E().sel) { const en = selEnds(E().doc, E().sel); fixed = which === 'a' ? en.end : en.start; }
    SEL.drag = { h: which, el: h, pid: ev.pointerId, dx: tipX - ev.clientX, dy: tipY - lineH / 2 - ev.clientY, x0: ev.clientX, y0: ev.clientY, moved: false, fixed, block: E().sel ? E().sel.block : null };
    clearTimeout(SEL.t);
  });
  h.addEventListener('contextmenu', ev => ev.preventDefault());
}
/* the finger's moves and its lifting are followed wherever they go (a touch may be let go off the handle) */
addEventListener('pointermove', ev => {
    const d = SEL.drag; if (!d || d.pid !== ev.pointerId || !NB.R) return; const h = d.el;
    ev.preventDefault();
    if (!d.moved && Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 4) return;
    d.moved = true;
    const host = (h.offsetParent || document.body).getBoundingClientRect();
    h.style.left = (ev.clientX + d.dx - host.left) + 'px'; h.style.top = (ev.clientY + d.dy + (NB.R.caret.getBoundingClientRect().height || 20) / 2 - host.top) + 'px';
    const c = cursorAtPoint(ev.clientX + d.dx, ev.clientY + d.dy, d.block);
    if (!c) return;
    if (d.h === 'c') { if (JSON.stringify(c) !== JSON.stringify(E().cursor)) { NB.ed.setCursor(c); window.phoneReset?.(); syncPen(); draw(); } return; }
    if (NB.ed.selectSpan(d.fixed, c)) draw();
}, true);
function handleUp(ev) {
    const d = SEL.drag; if (!d || d.pid !== ev.pointerId) return;
    SEL.drag = null; if (!NB.ed) return;
    if (!d.moved && d.h === 'c' && ev.type === 'pointerup') {
      /* the second tap of a double tap that lands on the handle (it sits just under the writing): the word, as on the text */
      const last = NB.lastTap, c = E().cursor, on = boxKey(c) && cursorAtPoint(ev.clientX, ev.clientY);
      /* in a working table the handle lies over the box below: a tap there means that box */
      if (on && boxKey(on) && boxKey(on) !== boxKey(c)) { NB.ed.setCursor(on); syncPen(); cursorHandle(true); NB.lastTap = { t: Date.now(), block: on.block, box: boxKey(on) }; }
      else if (last && Date.now() - last.t <= DBL_MS && !isFree(c) && last.block === c.block && NB.ed.selectWord(c)) { NB.lastTap = null; cursorHandle(false); }
      else { SEL.cur = !SEL.cur; clearTimeout(SEL.t); }
    }
    else if (d.h === 'c') cursorHandle(true);
    draw();
}
addEventListener('pointerup', handleUp, true); addEventListener('pointercancel', handleUp, true);
/* the phone's clipboard: Android's own (native.js), else the browser's */
async function clipWrite(text) {
  if (typeof NativeClip !== 'undefined' && NativeClip) return NativeClip.write({ text });
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
  throw new Error('no clipboard');
}
async function clipRead() {
  if (typeof NativeClip !== 'undefined' && NativeClip) { const r = await NativeClip.read(); return r && typeof r.text === 'string' ? r.text : ''; }
  if (navigator.clipboard && navigator.clipboard.readText) return navigator.clipboard.readText();
  throw new Error('no clipboard');
}
/* copy (and cut): kept here as maths and put on the phone's clipboard as text. If the phone's clipboard refuses it, a cut
   takes nothing away (TYPE-11) */
async function copySel(cut) {
  const sel = E().sel; if (!sel) return;
  const nodes = JSON.parse(JSON.stringify(selNodes(E().doc, sel))), text = toText(nodes);
  CLIP = { text, nodes };
  let ok = true; try { await clipWrite(text); } catch (e) { ok = false; }
  if (!cut) { notice(ok ? 'Copied.' : 'Copied here, but the phone\'s clipboard did not take it, so other apps cannot paste it.'); NB.ed.setCursor(E().cursor); return draw(); }
  if (!ok) { notice('The phone\'s clipboard did not take it, so nothing was cut. It is copied for pasting in your notebooks.'); return draw(); }
  if (!NB.ed || JSON.stringify(E().sel) !== JSON.stringify(sel)) return draw();   /* the selection changed meanwhile */
  NB.ed.backspace(); commit(); notice('Cut.'); draw();
}
/* paste: text from another app as plain characters, or what was copied here as maths (it is the same text) */
async function doPaste() {
  let text = null; try { text = await clipRead(); } catch (e) { text = null; }
  if (!NB.ed) return;
  if (CLIP && (!text || text === CLIP.text)) { const n = cleanNodes(CLIP.nodes); if (n && n.length) return pasteLines([n], false); }
  if (!text || !text.trim()) { notice(text === null ? 'There is nothing to paste here yet. Copy something first.' : 'The phone\'s clipboard is empty.'); return draw(); }
  pasteText(text);
}
/* text pasted from outside (the Paste button, or a paste into the phone keyboard): cleaned, at most PASTE_MAX characters */
export function pasteText(text) {
  if (window.SHAPER && SHAPER.on() && SHAPER.key('paste', text)) return;
  if (!NB.ed) return;
  const r = fromText(text);
  if (!r.chars) return;
  const left = pasteLines(r.lines, r.cut);
  if (left) notice('Only what fits on this page was pasted. The page cannot grow any longer.');
  else if (r.cut) notice(`Only the first ${r.chars} characters were pasted. Paste the rest in another go.`);
}
/* lines of nodes at the cursor, each further line under the last, as one undo step. A long line goes in a piece at a time,
   each piece wrapped at once, so the page never lays out more than a line or two at a time (EDGE-14). Returns how many
   lines did not fit on the page */
const PIECE = 120;
function pasteLines(lines, cut) {
  quiet(); NB.pick = null; NB.mark = null; syncPen(); cursorHandle(false);
  /* a working table stands on lines of its own (TAB-05): never inside another note, or inside another table */
  if ((lines.some(hasTable) || lines.some(hasFig) || figNode(E().cursor.block)) && !isFree(E().cursor)) { if (E().sel) NB.ed.setCursor(E().cursor); const id = E().cursor.block; NB.ed.setCursor(freeCursor(MARGIN_X, clearOf(MARGIN_X, clearLine(underNote(id)), null))); }
  const prev = E().doc; let left = 0;
  NB.ed.batch('paste', () => {
    for (let i = 0; i < lines.length; i++) {
      if (i) {
        const c = E().cursor; let x, y;
        if (isFree(c)) { x = c.x; y = c.y < TOP ? TOP : c.y + PITCH; } else { const b = E().doc.blocks[c.block]; x = b.x; y = underNote(b.id); }
        y = clearOf(x, y, isFree(c) ? null : c.block);
        if (y > MAX_ROW) { left = lines.length - i; break; }
        NB.ed.setCursor(freeCursor(x, y));
      }
      for (let j = 0; j < lines[i].length; j += PIECE) { if (!NB.ed.paste(lines[i].slice(j, j + PIECE))) break; commit(); draw(); wrap(); }
    }
  });
  commit(); draw(); settle(prev);
  if (S.kb && S.tab === 'Phone') window.phoneReset?.();
  return left;
}
/* the note he is writing, as text (for the question card) */
export function noteText() { if (!NB.ed || isFree(E().cursor)) return ''; const b = E().doc.blocks[E().cursor.block]; return b && !hasFig(b.row) && !hasTable(b.row) ? toText(b.row).trim() : ''; }
/* lines put on the page by a tool (a formula), under what he is writing, on lines of their own, as one undo step */
export function putLines(lines) {
  if (!NB.ed) return false; if (RO) { notice(RO_HINT); return false; } quiet(); leaveTable(); if (E().sel) NB.ed.setCursor(E().cursor);
  const c = E().cursor, y = clearOf(MARGIN_X, clearLine(isFree(c) ? Math.max(TOP, c.y) : underNote(c.block)), null); if (y > MAX_ROW - (lines.length - 1) * PITCH) { notice('There is no room at the foot of this page.'); return false; }
  NB.ed.setCursor(freeCursor(MARGIN_X, y)); if (!S.kb) { S.kb = true; window.kbOpened?.(); render(); } const left = pasteLines(lines); if (left) notice('Only what fits on this page was put on it.'); if (S.kb) keepCaretInView(); return true;
}
function selAct(a, v) {
  if (!NB.ed) return;
  if (a === 'copy') return copySel(false);
  if (a === 'cut') return copySel(true);
  if (a === 'toCopy' || a === 'toMove') return toPage(a === 'toMove');
  if (a === 'paste') { SEL.cur = false; return doPaste(); }
  if (a === 'del') { NB.ed.backspace(); commit(); return draw(); }
  if (a === 'ink') { NB.ed.inkSel(v); commit(); return draw(); }
  if (a === 'word' || a === 'all') {
    const c = E().cursor; if (isFree(c)) return;
    SEL.cur = false; SEL.show = false;
    if (a === 'word' ? NB.ed.selectWord(c) : NB.ed.selectNote(c.block)) return draw();
  }
}
/* the box of a working table the cursor is in ('' anywhere else) */
const boxKey = c => { const t = !isFree(c) && tableOf(E().doc, c); return t ? t.node.id + ':' + t.r + ':' + t.c : ''; };
/* a double tap selects the word under it (CUR-12): the second tap of two on one note, quickly */
function doubleTap(c) {
  const now = Date.now(), last = NB.lastTap;
  const box = boxKey(c); NB.lastTap = isFree(c) ? null : { t: now, block: c.block, box };
  if (!last || isFree(c) || now - last.t > DBL_MS || last.block !== c.block || last.box !== box) return false;   /* two boxes of a table are two places */
  NB.lastTap = null;
  if (!NB.ed.selectWord(c)) return false;
  cursorHandle(false);
  return true;
}

/* ---------- maths typed with the phone keyboard (spec TYPE-12) ----------
   With the Phone tab, x^2, sqrt(16), 1/2 or log(10) typed with Gboard become the notebook's own maths with the "Make maths"
   chip in the tab strip: it takes the selection, or the word just typed (back to the last space), and puts the structures
   in its place as one undo step. Text that does not read as maths stays exactly as it was. */
function mathSpan() {
  if (!NB.ed) return null;
  const sel = E().sel;
  if (sel) {
    const nodes = selNodes(E().doc, sel), en = selEnds(E().doc, sel);
    if (!en || !nodes.length || !nodes.every(n => (n.type === 'char' || n.type === 'space') && n.sup === undefined && n.sub === undefined)) return null;
    return { a: en.start, b: en.end, text: nodes.map(n => (n.type === 'space' ? ' ' : n.v)).join('') };
  }
  const c = E().cursor; if (isFree(c)) return null;
  const loc = locate(E().doc, c); if (!loc || loc.fell) return null;
  let i = loc.idx;
  while (i > 0 && loc.row[i - 1].type === 'char' && loc.row[i - 1].v !== ' ' && loc.row[i - 1].sup === undefined && loc.row[i - 1].sub === undefined) i--;
  if (i === loc.idx) return null;
  return { a: cursorAt(loc.block.id, loc.ref, loc.row, i), b: c, text: loc.row.slice(i, loc.idx).map(n => n.v).join('') };
}
export function makeMaths() {
  const sp = mathSpan(); if (!sp) return false;
  const nodes = mathify(sp.text);
  if (!nodes) { notice('This does not read as maths, so it stays as you typed it.'); draw(); return false; }
  const prev = E().doc; cursorHandle(false);
  NB.ed.batch('struct', () => { NB.ed.select(sp.a, sp.b); NB.ed.paste(nodes); });
  commit(); draw(); wrap(); settle(prev);
  window.phoneReset?.();
  return true;
}
/* the chip shows only on the Phone tab, when what it would take looks like maths */
function syncMathChip() {
  const b = g$('#kb .mkm'); if (!b) return;
  const sp = S.tab === 'Phone' && S.kb && mathSpan();
  b.hidden = !(sp && looksLikeMaths(sp.text));
}

/* ---------- words offered on the ABC tab (engine/suggest.js) ----------
   They stand in the row of the tabs while a word is being written, over the tabs, so nothing moves; a space, or the arrow at their left, brings the tabs
   back. The list is loaded when the first word is written there. DATA.words = 0: none. */
const WS = { mod: null, own: null, key: '', off: false, gap: null };
function wordSpan() {
  if (!NB.ed || E().sel || S.tab !== 'ABC' || !S.kb || S.short || DATA.words === 0 || S.calc) return null;
  const c = E().cursor; if (isFree(c)) return null; const loc = locate(E().doc, c); if (!loc || loc.fell) return null;
  const let_ = n => n && n.type === 'char' && n.mode === 'text' && n.sup === undefined && n.sub === undefined && /^[A-Za-z]$/.test(n.v);
  let i = loc.idx; while (i > 0 && let_(loc.row[i - 1])) i--; if (loc.idx - i < 2 || let_(loc.row[loc.idx]) || i > 0 && /^[0-9]$/.test(loc.row[i - 1].v || '')) return null;
  return { a: cursorAt(loc.block.id, loc.ref, loc.row, i), b: c, text: loc.row.slice(i, loc.idx).map(n => n.v).join('') };
}
function syncWords() {
  const tabs = g$('#kb #tabs'), had = tabs && tabs.querySelector('.wsug'), sp = tabs && wordSpan(), none = () => { if (had) { had.remove(); tabs.classList.remove('wson'); } };
  if (!sp) { WS.off = false; WS.own = null; return none(); } if (WS.off) return none();
  if (!WS.mod) { import('../engine/suggest.js').then(m => { WS.mod = m; syncWords(); }).catch(() => {}); return none(); }
  WS.own ??= WS.mod.wordsOf(E().doc, sp.text.toLowerCase()); const l = WS.mod.suggest(sp.text, WS.own); if (!l.length) return none();
  if (WS.vw !== innerWidth) { WS.vw = innerWidth; WS.w = tabs.clientWidth; } while (l.length > 1 && l.reduce((n, w) => n + w.length * 9.2 + 26, 52) > WS.w) l.pop();   /* whole words only */
  const key = l.join(); if (had && had.dataset.k === key) return;
  const d = had || document.createElement('div'); d.className = 'wsug'; d.dataset.k = key; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Words'); d.textContent = '';
  const b = (t, name, go, cls) => { const e = document.createElement('button'); e.type = 'button'; e.className = cls; e.textContent = t; e.setAttribute('aria-label', name); e.onclick = go; d.appendChild(e); };
  b('‹', 'Back to the tabs', () => { WS.off = true; syncWords(); }, 'wsb'); for (const w of l) b(w, w, () => putWord(w), 'wsw');
  if (!had) { tabs.appendChild(d); tabs.classList.add('wson'); }
}
/* the word he touched takes the place of what he had begun, as one step for Undo, with a space after it; a stop typed next takes that space's place */
function putWord(w) {
  const sp = wordSpan(); if (!sp) return; const prev = E().doc; cursorHandle(false); INKH.arm();
  const rest = w.startsWith(sp.text) ? w.slice(sp.text.length) : null;
  E().history.broken = true;   /* a step of its own, never part of the typing before it */
  NB.ed.batch('struct', () => { if (rest === null) NB.ed.select(sp.a, sp.b); for (const ch of (rest ?? w) + ' ') NB.ed.type(ch, 'text'); });
  WS.gap = E().cursor; commit(); draw(); wrap(); settle(prev);
}

/* ---------- rough paper (spec tools.md, RGH) ----------
   A sheet is a page like any other: the same renderer, editor, keys, touches and Undo. Two papers can stand on the screen, the
   page and a sheet over it, and the cursor is on one of them. That one carries the ids #stage, #fit, #page and #caret and is
   what NB holds, so nothing in this file has to ask which it is; the other one waits in RG.other with what NB held for it, and
   still scrolls by itself. wake() makes the other one the live one. The sheet's frame (its edge, heading and buttons) is rough.js. */
const RG = { on: false, sid: null, other: null };
const OWN = ['ed', 'R', 'key', 'h', 'laid', 'restore', 'lnhl'];           /* what NB keeps for each paper */
const ROLE = { stage: '.stg', fit: '.fit', page: '.paper', caret: '.caret' };
const drawnLook = () => lookOf() + '|' + [DATA.ink && DATA.ink.on, DATA.ink && DATA.ink.way].join();
function named(root, live) {
  for (const id in ROLE) { const e = root.matches(ROLE[id]) ? root : root.querySelector(ROLE[id]); if (e) { if (live) e.id = id; else e.removeAttribute('id'); } }
  const p = root.querySelector('.paper'); p.classList.toggle('pgcopy', !live); if (!live) p.classList.remove('typing', 'rest');
}
/* the live paper and the waiting one change places; nothing is drawn */
function swap() {
  if (NB.mg) leaveMargin(); dropPend(); leaveTable(); NB.pick = null; NB.mark = null; NB.armMove = null; closeLine(); hideSel(); cursorHandle(false); NB.lastTap = null;
  if (E().sel) NB.ed.setCursor(E().cursor);
  INKH.stop(); commit(); keepHistory(); keepSpot();
  const o = RG.other, me = { rg: S.rg, z: S.z, look: drawnLook(), st: g$('#stage') };
  for (const k of OWN) me[k] = NB[k];
  named(me.st, false); named(o.st, true);
  for (const k of OWN) NB[k] = o[k] ?? null;
  S.rg = o.rg; S.z = o.z; RG.other = me;
  INKH.second(me.R.page); fitReset(); syncPen();
}
/* a tap (or a hold, or two fingers) on the paper that waits: the cursor's paper is that one from now on */
export function wake(el) {
  if (!RG.on || !RG.other || !RG.other.st.contains(el)) return false;
  cancelGesture(); swap(); window.phoneReset?.(); render(); return true;
}
function heldOther(page, gs) {
  const blk = gs.tap.closest?.('.blk'), k0 = () => NB.R.scale(); wake(page);
  NB.gesture = gs; gs.other = false; gs.held = true;
  if (blk) { gs.id = blk.dataset.b; NB.pick = gs.id; navigator.vibrate && navigator.vibrate(12); return draw(); }
  const r = page.getBoundingClientRect(), y = (gs.y0 - r.top) / k0();
  gs.line = true; if (y >= TOP && y < NB.h) openLine(rowTop(y), (gs.x0 - r.left) / k0());
}
/* the waiting paper follows the screen: its scale when the phone is turned, its writing when the look changes */
function otherSync() {
  const o = RG.other; if (!o || !o.ed) return;
  otherFit();
  if (o.look === drawnLook()) return;
  const cur = S.cur; swap(); NB.R.invalidate(); fit(); draw(); layoutCheck(); swap(); fit(); S.cur = cur; draw();
}
export function otherFit() {
  const o = RG.other; if (!o || !o.R) return;
  const p = o.R.page, f = p.parentElement, k = stageW() / PAGE_W * o.z, was = o.k || 0;
  f.style.height = o.h * k + 'px'; if (Math.abs(was - k) < 1e-6) return;
  p.style.transform = `scale(${k})`; f.style.width = PAGE_W * k + 'px';
  if (was) { o.st.scrollTop *= k / was; o.st.scrollLeft *= k / was; INKH.refresh(p); }
  o.k = k;
}
/* rough.js has put an empty sheet (st: its scrolling part, with .fit and .paper in it) on the screen: it is opened and is live */
export function roughOpen(sheet, st) {
  if (RG.on && S.rg) swap();                       /* from one sheet to another, by way of the page */
  const bk = book(), page = st.querySelector('.paper'), r = cleanDoc(sheet.page), key = bk.id + ':' + sheet.sid;
  if (r.changed) sheet.page = r.doc;
  const ed = createEditor({ doc: r.doc, x: MARGIN_X, y: TOP, pen: pen() }), was = NB.hist.get(key), sp = sheet.spot;
  if (was && was.doc === r.doc) ed.ed.history = was.h;
  const c0 = sp && cursorOk(r.doc, sp.c); if (c0) ed.setCursor(c0);
  RG.on = true; RG.sid = sheet.sid;
  RG.other = { rg: sheet.sid, z: S.z, st, ed, R: createRenderer(page), key, h: PAGE_H, laid: null, restore: sp && Number.isFinite(sp.t) ? sp.t : null, look: drawnLook() };
  RG.other.R.caret.removeAttribute('id');
  bindTouches(page); st.addEventListener('scroll', placeBar, { passive: true }); st.addEventListener('scroll', keepSpot, { passive: true });
  st._spot = 1; INKH.forget(key); swap(); render();
}
/* the sheet goes: the page is live again, exactly where it was */
export function roughClose(now) {
  if (!RG.on) return;
  const kb = S.kb; if (S.rg) swap();
  RG.on = false; RG.other = null; RG.sid = null; INKH.second(null);
  window.ROUGH?.gone(!!now);
  if (!now) { S.kb = kb; render(); }
}
const roughNew = () => window.ROUGH?.add();
/* what is chosen on the sheet goes onto the page as real writing, at the page's cursor (RGH-09). Move takes it off the sheet
   only once it stands on the page. Each paper has its own Undo for its part */
function toPage(move) {
  const sel = E().sel; if (!sel || !S.rg || !RG.other) return;
  if (RO) { notice(RO_HINT); return; }
  const nodes = cleanNodes(JSON.parse(JSON.stringify(selNodes(E().doc, sel)))); if (!nodes || !nodes.length) return;
  const keep = JSON.stringify(sel);
  swap(); fit();
  const c = E().cursor, before = E().doc;
  if (isFree(c)) NB.ed.setCursor(freeCursor(c.x, clearOf(c.x, Math.max(TOP, c.y), null)));
  let ok = pasteLines([nodes], false) === 0 && E().doc !== before;
  commit(); if (ok) keepCaretInView();
  swap(); fit();
  if (ok && move) { NB.ed.setSel(JSON.parse(keep)); NB.ed.backspace(); commit(); }
  render(); notice(ok ? (move ? 'Moved to the page.' : 'Copied to the page.') : 'There is no room on the page for that.');
}
window.addEventListener('scroll', ev => { if (RG.other && ev.target === RG.other.st) { clearTimeout(RG.t); RG.t = setTimeout(() => { if (RG.other) INKH.refresh(RG.other.R.page); }, 90); } }, { passive: true, capture: true });

/* ---------- the calculator's place on the paper (spec tools.md CALC-12, CALC-13; the card is calc.js) ---------- */
/* engine/pagesum.js, handed over by calc.js: neither is loaded before the calculator is first opened (DESK-08) */
let PSUM = null;
const calcUp = () => S.calc === 'open' && !S.panel && !S.pnav && !S.kb;
/* the last part of a line that was wrapped, from any part of it, and its first */
function chain(id) {
  const doc = E().doc, ids = [id];
  for (let g = 0; g < 80; g++) { const b = doc.blocks[ids[0]]; if (b.cont !== true) break; let p = null; for (const o of doc.order) { const q = doc.blocks[o]; if (o !== b.id && q.x === b.x && q.y < b.y && (!p || q.y > p.y)) p = q; } if (!p) break; ids.unshift(p.id); }
  for (let g = 0; g < 80; g++) { const b = doc.blocks[ids[ids.length - 1]]; let n = null; for (const o of doc.order) { const q = doc.blocks[o]; if (o !== b.id && q.x === b.x && q.y > b.y && (!n || q.y < n.y)) n = q; } if (!n || n.cont !== true) break; ids.push(n.id); }
  return ids;
}
/* where an answer goes: after an = that ends the line, else into the empty box or slot with the cursor, else on the next line
   as "= answer", its = under the one above. { kind, cursor, lead: it brings its own =, box: page units } */
function calcPlace(need = 60) {
  if (!NB.ed || !NB.R || NB.mg) return null;
  const doc = E().doc, c = E().cursor, k = NB.R.scale(), pr = NB.R.page.getBoundingClientRect(), fs = DATA.fs;
  const rel = r => ({ l: (r.left - pr.left) / k, r: (r.right - pr.left) / k, t: (r.top - pr.top) / k, b: (r.bottom - pr.top) / k });
  const rowEl = (id, ref) => NB.R.page.querySelector(`.blk[data-b="${id}"] [data-ref="${ref === 'root' ? 'root' : ref.owner + ':' + ref.slot}"]`);
  const after = (id, ref, row) => { const e = rowEl(id, ref), last = e && e.lastElementChild; if (!last) return null; const q = rel(last.getBoundingClientRect()); return { kind: 'after', lead: false, cursor: cursorAt(id, ref, row, row.length), box: { l: q.r + 2, t: q.t, w: need, h: q.b - q.t } }; };
  const next = (x, y, self, lead) => { y = clearOf(x, y, self); return { kind: 'line', lead, full: y > MAX_ROW, cursor: freeCursor(x, y), box: { l: x + 4, t: y + 4, w: need, h: PITCH - 4 } }; };
  if (isFree(c)) {
    const y = Math.max(TOP, c.y), above = Object.values(boxes()).some(b => b.b > y - PITCH + 12 && b.t < y - 8);
    return next(c.x, y, null, above);
  }
  const loc = locate(doc, c); if (!loc) return null;
  const t = tableOf(doc, c), slot = t && { owner: t.node.id, slot: tableCell(t.r, t.c) }, cell = t && t.node[slot.slot];
  if (loc.ref !== 'root' && loc.row.every(n => n.type === 'space')) {
    const e = rowEl(loc.block.id, loc.ref); if (!e) return null;
    const q = rel((e.parentElement.classList.contains('td') ? e.parentElement : e).getBoundingClientRect());
    return { kind: 'slot', lead: false, cursor: cursorAt(loc.block.id, loc.ref, loc.row, loc.row.length), box: { l: q.l, t: q.t, w: Math.max(12, q.r - q.l), h: q.b - q.t } };
  }
  if (t && PSUM.waits(cell)) return after(loc.block.id, slot, cell);
  const ids = chain(loc.block.id), tail = doc.blocks[ids[ids.length - 1]], head = doc.blocks[ids[0]];
  if (PSUM.waits(tail.row)) return after(tail.id, 'root', tail.row);
  let x = head.x; const eq = !t && head.row.find(n => n.type === 'char' && n.v === '='), e = eq && NB.R.page.querySelector(`.blk[data-b="${head.id}"] [data-id="${eq.id}"]`);
  if (e) x = Math.max(MARGIN_X, Math.min(rel(e.getBoundingClientRect()).l - 0.22 * fs, Math.max(head.x, WRITE_R - need - 1.6 * fs)));
  return next(Math.round(x), underNote(tail.id), tail.id, true);
}
/* the answer onto the page, as real writing and one undo step */
function calcPut(nodes, rounded, need, how) {
  if (!NB.ed) return false;
  if (RO) { notice(RO_HINT); return false; }
  quiet(); NB.pick = null; NB.mark = null; syncPen(); cursorHandle(false);
  const p = calcPlace(need), add = cleanNodes(nodes); if (!p || !add || !add.length) return false;
  if (p.full) { notice('This page is full. Go to the next page (›) and put it there.'); return false; }
  const prev = E().doc, body = p.lead || (rounded && p.kind === 'line') ? [{ type: 'char', v: rounded ? '≈' : '=', mode: 'math' }, ...add] : add; let ok = false;
  NB.ed.batch('paste', () => { NB.ed.setCursor(p.cursor); ok = NB.ed.paste(body); if (ok && how) keepHow(how, add, body.length > add.length, p.lead ? 1 : p.kind === 'line' ? 2 : 0); if (ok) { commit(); draw(); wrap(); } });
  commit(); draw(); settle(prev);
  return ok && E().doc !== prev;
}
/* how the answer just written was made, kept with its note in the same step (CALC-07, engine/follow.js) */
function keepHow(how, add, signed, lead) {
  const l = locate(E().doc, E().cursor); if (!l || l.idx < add.length) return; const mine = l.row.slice(l.idx - add.length, l.idx), sign = signed ? l.row[l.idx - add.length - 1] : null;
  const [rec] = FW.cleanFrom([{ ids: mine.map(n => n.id), ...how, lead, text: FW.wordsOf(mine), ...(sign ? { sign: sign.id } : {}) }]) || []; if (rec) NB.ed.amend(d => FW.remember(d, l.block.id, rec));
}
/* ---------- the small mark on an answer whose side has changed (CALC-07) ---------- */
/* the calculator's arithmetic, read only when a page has such answers (DESK-08) */
let ARITH = null, ARITHING = false;
const OFFERS = new WeakMap();
/* what each answer on the page would be now: [{ own: its note, rec, o }]. Worked out again only when a note it depends on is another */
function offers() {
  const doc = E().doc, out = []; let had = false;
  for (const id of doc.order) { const l = doc.blocks[id].from; if (!l) continue; had = true; if (!ARITH) break;
    for (const rec of l) {
      const at = FW.place(doc, rec, id), figs = Object.values(rec.names).map(v => FW.figureOf(doc, v[0])), was = OFFERS.get(rec); if (!at) continue;
      let o; if (was && was.row === at.row && was.block === at.block && was.figs.every((f, i) => f === figs[i])) o = was.o; else { o = FW.offer(doc, rec, id, ARITH.calcRow, ARITH.unitOf); OFFERS.set(rec, { row: at.row, block: at.block, figs, o }); }
      if (o) out.push({ own: id, rec, o });
    } }
  if (had && !ARITH && !ARITHING) { ARITHING = true; import('../engine/calc.js').then(m => { ARITH = m; if (NB.R && NB.ed) placeMarks(); }).finally(() => { ARITHING = false; }); }
  return out;
}
function placeMarks() {
  if (!NB.R || !NB.ed) return; const page = NB.R.page, old = [...page.querySelectorAll('.ansmk')], l = RO || S.draw || S.kit ? [] : offers(), k = NB.R.scale(); if (!l.length && !old.length && !NB.ask) return;
  const pr = page.getBoundingClientRect(); let open = null;
  l.forEach((q, i) => {
    const e = page.querySelector(`.blk[data-b="${q.o.at.block}"] [data-id="${q.rec.ids[q.rec.ids.length - 1]}"]`), first = page.querySelector(`.blk[data-b="${q.o.at.block}"] [data-id="${q.rec.ids[0]}"]`); if (!e || !first) return;
    const r = e.getBoundingClientRect(), a = first.getBoundingClientRect(), says = `${q.o.changed.map(c => c.name).join(' and ')} changed. Work this answer out again`;
    let m = old.shift(); if (!m) { m = document.createElement('button'); m.type = 'button'; m.className = 'ansmk'; m.innerHTML = '<svg aria-hidden="true" viewBox="2 2 20 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12a7 7 0 1 1-2.2-5.100M19 4v4.500h-4.500"/></svg>'; page.appendChild(m); }
    m._q = q; m.setAttribute('aria-label', says); const x = Math.min(PAGE_W - 12, (r.right - pr.left) / k + 7), y = Math.max(12, (Math.min(r.top, a.top) - pr.top) / k); m.style.left = x + 'px'; m.style.top = y + 'px';
    if (NB.ask === q.rec) open = { q, box: { l: (a.left - pr.left) / k, r: x + 10, t: y - 10, b: (r.bottom - pr.top) / k } };
  });
  old.forEach(m => m.remove()); if (!open) NB.ask = null; placeAsk(open);
}
/* the offer: what changed, the answer as it would be, and his choice */
function placeAsk(open) {
  let c = g$('#nbask'); if (!open) { if (c) c.remove(); return; }
  const host = g$('#nbbar') && g$('#nbbar').parentElement; if (!host) return;
  if (!c) { c = document.createElement('div'); c.id = 'nbask'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'This answer can be worked out again'); c.innerHTML = '<p></p><div class="nbask-new"></div><div class="nbask-do"><button type="button" data-ask="no">Keep mine</button><button type="button" data-ask="yes">Update</button></div>'; host.appendChild(c); c.addEventListener('pointerdown', e => e.stopPropagation()); c.addEventListener('click', e => { const b = e.target.closest('[data-ask]'); if (b) answer(b.dataset.ask === 'yes'); }); }
  const { q } = open, ch = q.o.changed.map(x => `${x.name} is now ${x.v.t ? FG.shown(x.v.t, x.end) : (x.v.w.exact ? '' : '≈ ') + toText(x.v.w.nodes) + x.end}`); c.firstChild.textContent = ch.join(', ') + '. This answer would be:';
  if (c._o !== q.o) { c._o = q.o; const w = c.children[1]; w.textContent = ''; const p = document.createElement('div'); p.className = 'eng'; w.appendChild(p); const R = createRenderer(p); R.caret.removeAttribute('id'); R.caret.hidden = true; const got = pasteNodes(createDoc(), freeCursor(0, 0), null, [{ type: 'char', v: q.o.rounded ? '≈' : '=', mode: 'math' }, ...q.o.nodes]); if (got) { R.render(got.doc, freeCursor(0, 0), null); R.caret.remove(); const b = p.querySelector('.blk'), r = b.getBoundingClientRect(), o = p.getBoundingClientRect(); b.style.transform = `translate(${o.left - r.left}px,${o.top - r.top}px)`; w.style.width = Math.ceil(r.width) + 'px'; w.style.height = Math.ceil(r.height) + 'px'; } }
  put(c, open.box, false);
}
function answer(yes) {
  const q = offers().find(x => x.rec === NB.ask); NB.ask = null; if (!q || RO) return draw(); const prev = E().doc;
  quiet(); NB.ed.batch('block', () => { if (NB.ed.change((d, c) => (yes ? FW.update(d, c, q.own, q.rec, q.o) : FW.forget(d, c, q.own, q.rec))) && yes) { commit(); draw(); wrapChain(q.o.at.block); } });
  commit(); draw(); if (yes) settle(prev); navigator.vibrate && navigator.vibrate(8);
}
/* the line the cursor is on; near: on an empty line, the writing just above it will do */
const calcRead = (opts, near) => {
  let c = E().cursor; if (near && isFree(c)) { const b = E().doc.order.map(i => E().doc.blocks[i]).filter(q => q.y < c.y && q.y >= c.y - 3 * PITCH && !hasTable(q.row)).sort((p, q) => q.y - p.y || q.x - p.x)[0]; if (b) c = cursorAt(b.id, 'root', b.row, b.row.length); }
  const o = { ...opts, where: S.rg ? 'your rough paper' : 'your page' }; return PSUM.readTable(E().doc, c, o) || (isFree(c) ? null : PSUM.readLine(E().doc, c.block, o));
};
const calcAt = c => { if (NB.ed && (isFree(c) || cursorOk(E().doc, c))) { NB.ed.setCursor(c); draw(); } };
const calcAgain = (ids, opts) => { const id = ids.find(i => E().doc.blocks[i]); return id ? PSUM.readLine(E().doc, id, { ...opts, where: S.rg ? 'your rough paper' : 'your page' }) : null; };

/* ---------- working tables (spec tools.md, TAB): engine/table.js is the table, here is where it goes on the paper ---------- */
/* a table under what he is writing, or on the empty line where the cursor stands, its first box ready */
export function addTable(kind, opts) {
  if (!NB.ed) return false;
  if (RO) { notice(RO_HINT); return false; }
  quiet(); leaveTable(); NB.pick = null; cursorHandle(false); syncPen();
  const prev = E().doc, c = E().cursor, x = MARGIN_X;
  /* the long division's answer stands on its first line; every table starts on a line of its own */
  let y = isFree(c) ? Math.max(TOP, c.y) : underNote(c.block);
  y = clearOf(x, clearLine(y), null);
  if (y > MAX_ROW - 3 * PITCH) { notice('There is no room for a table at the foot of this page.'); return false; }
  NB.ed.setCursor(freeCursor(x, y));
  if (!NB.ed.structure(kind, opts)) return false;
  commit(); if (!S.kb) { S.kb = true; window.kbOpened?.(); } render(); settle(prev);
  if (S.kb) keepCaretInView();
  return true;
}
/* the first line from y down with no writing anywhere on it */
function clearLine(y) {
  const bx = boxes();
  for (let g = 0; g < 400; g++) { const hit = Object.values(bx).some(b => Math.min(b.b, y + PITCH) - Math.max(b.t, y) > 12); if (!hit) return y; y += PITCH; }
  return y;
}
/* the cursor is leaving the note it is in: a table there gives up the empty last row it grew (TAB-04) */
function leaveTable(id = NB.ed && !isFree(E().cursor) ? E().cursor.block : null) {
  if (!id || !E().doc.blocks[id]) return;
  if (E().history.redo.length) return;                      /* what he took back with Undo can still be brought again */
  if (NB.ed.trimTables(id)) { commit(); NB.R && draw(); }
}

/* ---------- figures (spec tools.md FIG, KEYF): engine/figure.js is the shape, shapes.js the work on it, here is the paper ---------- */
const hasFig = row => row.some(n => n.type === 'figure');
const figNode = id => { const b = typeof id === 'string' && E().doc.blocks[id]; return (b && b.row.find(n => n.type === 'figure')) || null; };
/* shapes.js, loaded the first time a shape is worked on (DESK-08). What he does while it loads waits its turn */
let WAIT = null;
function withShapes(fn) {
  if (window.SHAPER) return fn();
  if (!WAIT) {
    WAIT = []; const go = ok => { const q = WAIT; WAIT = null; if (!ok) return notice('Shapes could not be opened. Close the app and open it again.'); if (S.screen === 'book2' && NB.ed) q.forEach(f => f()); };
    import('./shapes.js').then(() => window.SHAPER.ready).then(() => go(true), () => go(false));
  }
  WAIT.push(fn);
}
/* a key while a figure has the cursor. True: it was for the figure. Writing never runs through a figure: with no part lit, what he
   types goes on the line under it */
const TYPES = new Set(['ch', 'tx', 's', 'sq', 'sb']);
function figKey(code, arg) {
  if (WAIT) { WAIT.push(() => (code === 'next' ? nextLine() : act(code, arg))); return true; }
  if (window.SHAPER && SHAPER.on() && SHAPER.key(code, arg)) return true;
  if (TYPES.has(code) && !E().sel && figNode(E().cursor.block)) { if (charsFor(arg) === ' ' || arg === ' ') return true; NB.ed.setCursor(freeCursor(E().doc.blocks[E().cursor.block].x, clearOf(E().doc.blocks[E().cursor.block].x, underNote(E().cursor.block), null))); }
  return false;
}
/* the figure under a point of the screen: { block, node, el, x, y (in the figure's frame, page units) } */
const segGap = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
function inkGap(g, x, y) {
  let d = Infinity; for (const l of g.lines) d = Math.min(d, segGap(x, y, l.a, l.b)); for (const c of g.circles) d = Math.min(d, Math.abs(Math.hypot(x - c.c[0], y - c.c[1]) - c.r));
  for (const l of g.labels) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(x - l.x) - l.w / 2), Math.max(0, Math.abs(y - l.y) - l.h / 2))); for (const s of g.strokes || []) for (let i = 1; i < s.length; i++) d = Math.min(d, segGap(x, y, s[i - 1], s[i])); return d;
}
function figAt(cx, cy) {
  /* where drawn shapes lie across each other, the one whose own lines or writing are nearest the finger */
  let best = null, far = Infinity;
  for (const el of NB.R.page.querySelectorAll('.fg')) { const r = el.getBoundingClientRect(), k = NB.R.scale(); if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) { const x = (cx - r.left) / k, y = (cy - r.top) / k, d = el._g ? inkGap(el._g, x, y) : 1e6; if (!best || d < far) { far = d; best = { block: el.closest('.blk').dataset.b, node: el.dataset.id, el, x, y }; } } }
  return best;
}
function tapFig(p, cy, py) {
  const b = E().doc.blocks[p.block]; NB.lastTap = null;
  if (calcUp()) { cursorHandle(false); return CALC.side(p); }                      /* the calculator takes it (CALC-06) */
  p.first = !S.kb || E().cursor.block !== p.block;      /* a first touch opens a graph, it never plots */
  if (E().cursor.block !== p.block) leaveTable();
  NB.ed.setCursor(cursorAt(b.id, 'root', b.row, b.row.findIndex(n => n.id === p.node) + 1)); cursorHandle(false);
  const go = () => withShapes(() => SHAPER.tap(p));
  if (!S.kb) { if (RO) return notice(RO_HINT); const st = g$('#stage'); S.at = { u: py, y: cy - st.getBoundingClientRect().top }; S.kb = true; window.kbOpened?.(); render(); S.at = null; }
  go();
}
/* a shape on lines of its own, under what he is writing or where the cursor stands, its first part lit (KEYF-01). kind: a kind of
   figure.js; words: made to be described */
export function addFigure(kind, words) {
  if (!NB.ed) return false;
  if (window.SHAPER && typeof kind === 'string' && SHAPER.typed(kind)) return true;       /* ∠ and △ are words while he describes one */
  if (WAIT) { WAIT.push(() => addFigure(kind, words)); return true; }
  if (RO) { notice(RO_HINT); return false; }
  quiet(); leaveTable(); NB.pick = null; NB.mark = null; cursorHandle(false); syncPen();
  const fig = typeof kind === 'object' ? FG.clean(kind) : newFigure(kind), prev = E().doc, c = E().cursor, x = MARGIN_X;
  let y = isFree(c) ? Math.max(TOP, c.y) : underNote(c.block);
  const h = fig.lines; y = clearOf(x, clearLine(y), null);
  if (y > MAX_ROW - (h - 1) * PITCH) { notice('There is no room for a shape at the foot of this page.'); return false; }
  NB.ed.setCursor(freeCursor(x, y));
  if (!NB.ed.structure('figure', { fig })) return false;
  const id = E().cursor.block, node = figNode(id).id;
  commit(); if (!S.kb) { S.kb = true; window.kbOpened?.(); } render(); settle(prev);
  withShapes(() => SHAPER.begin(id, node, words));
  return true;
}
/* the same, for a starter diagram (engine/starters.js), which is a whole figure already */
const starterSet = () => { const d = shapeSet(); return { u: d.unit, lines: FG.SIZES[d.size], size: d.size, first: d.names[0], brg: d.brg, pole: d.pole }; };
/* his settings for shapes (Shapes held in the toolbar, DESK-09) */
function newFigure(kind) { const d = shapeSet(); if (kind === 'venn3') return FG.newApart('venn', { size: d.size, n: 3 }); if (['bar', 'pie', 'hist', 'cum'].includes(kind)) return FG.newApart('chart', { size: d.size, type: kind }); if (FG.solids.includes(kind)) return FG.newApart('solid', { size: d.size, is: kind, u: d.unit }); if (FG.apart({ kind })) return FG.newApart(kind, { size: d.size }); const n = { penta: 5, hexa: 6, octa: 8 }[kind]; if (n) kind = 'poly'; return FG.make(kind, { ...(n ? { n } : {}), u: d.unit, lines: kind === 'bear' ? Math.max(10, FG.SIZES[d.size]) : FG.SIZES[d.size], first: d.names[0], free: d.free, ...(kind === 'bear' ? { u: ['m', 'km'].includes(d.unit) ? d.unit : 'km', brg: d.brg, pole: d.pole, lines: Math.max(d.pole ? 12 : 10, FG.SIZES[d.size]) } : {}) }); }
export function shapeSet() { const d = DATA.shapes && typeof DATA.shapes === 'object' ? DATA.shapes : {}; return { unit: FG.UNITS.includes(d.unit) ? d.unit : 'cm', size: Object.hasOwn(FG.SIZES, d.size) ? d.size : 'm', names: FG.NAMINGS.includes(d.names) ? d.names : 'ABC', free: d.free === true, brg: d.brg === 'c' ? 'c' : '', pole: d.pole !== false, finger: d.finger === 'keep' ? 'keep' : 'tidy' }; }
/* drawing with a finger (drawing.js), on the paper he is on. The keys, menus and tools go; Done or Back brings the page back */
export const drawOpen = () => overPage('draw', () => import('./drawing.js'), () => window.DRAWER);
/* the ruler, the protractor and the compass (setkit.js) */
export const kitOpen = t => overPage('kit', () => import('./setkit.js'), () => window.SETKIT, t);
function overPage(key, load, it, arg) {
  if (!NB.ed || S.draw || S.kit) return false; if (RO) { notice(RO_HINT); return false; }
  quiet(); leaveTable(); stopHolds(); S.sheet = null; S.desk = false; S.bars = false; menusOff();
  load().then(() => it().ready).then(() => { if (S.screen !== 'book2' || !NB.ed || S.draw || S.kit) return; if (S.calc) window.CALC?.close(true); if (NB.mg) leaveMargin(); if (E().sel) NB.ed.setCursor(E().cursor); cursorHandle(false); S.kb = false; S.cur = false; S.panel = false; S.pnav = false; syncPen(); it().open(arg); }, () => notice((key === 'draw' ? 'Drawing' : 'The ruler') + ' could not be opened. Close the app and open it again.'));
  return true;
}
document.addEventListener('graphready', () => { if (NB.R && NB.ed) { NB.R.late(); draw(); } });
const FIG = {
  add: addFigure, set: shapeSet, at: figAt, text: a => charsFor(a), node: figNode,
  /* the figure the cursor is with, when it is to be worked on */
  here() { if (!NB.ed || !NB.R || !S.kb || S.panel || S.pnav || NB.mg || E().sel || RO) return null; const c = E().cursor, n = !isFree(c) && figNode(c.block); return n && (FG.known(n.fig) || FG.apart(n.fig)) ? { block: c.block, node: n.id, fig: n.fig } : null; },
  get: (b, id) => { const q = NB.ed && E().doc.blocks[b], n = q && q.row.find(m => m.id === id); return n ? n.fig : null; },
  put(b, id, fig, key) { const prev = E().doc; if (!NB.ed.figure(b, id, fig, key)) { draw(); return false; } commit(); draw(); if (fig.lines !== (prev.blocks[b].row.find(m => m.id === id) || { fig: {} }).fig.lines) settle(prev, undefined, true); return true; },
  drop(b) { NB.ed.deleteBlock(b); commit(); draw(); },
  /* drawing.js: a figure put at a place of the page, or its place and shape changed, each one undo step. False: no room at the foot */
  place(fig, x, y) {
    const prev = E().doc; if (y > MAX_ROW - (fig.lines - 1) * PITCH) return null; quiet();
    NB.ed.setCursor(freeCursor(x, y)); if (!NB.ed.structure('figure', { fig })) return null; const block = E().cursor.block, node = figNode(block).id; commit(); draw(); settle(prev, [block]); return { block, node };
  },
  swap(b, id, fig, x, y) {
    const prev = E().doc; if (!prev.blocks[b] || y > MAX_ROW - (fig.lines - 1) * PITCH) return false;
    NB.ed.batch('fig', () => { NB.ed.figure(b, id, fig); NB.ed.moveBlock(b, x, y); }); commit(); draw(); settle(prev, [b]); return true;
  },
  /* several of them become this one: the others go, in the same step (DRAW-07) */
  merge(b, id, fig, x, y, others) {
    const prev = E().doc; if (!prev.blocks[b] || y > MAX_ROW - (fig.lines - 1) * PITCH) return false;
    NB.ed.batch('fig', () => { NB.ed.figure(b, id, fig); NB.ed.moveBlock(b, x, y); for (const o of others) if (o !== b) NB.ed.deleteBlock(o); }); commit(); draw(); settle(prev, [b]); return true;
  },
  /* the keys open on a figure, its first part lit (Add values) */
  open(b, id) { const q = E().doc.blocks[b]; if (!q) return; NB.ed.setCursor(cursorAt(b, 'root', q.row, q.row.findIndex(n => n.id === id) + 1)); S.kb = true; window.kbOpened?.(); render(); withShapes(() => SHAPER.begin(b, id)); },
  all: () => [...NB.R.page.querySelectorAll('.fg')].reverse().map(el => ({ el, g: el._g, fig: el._n.fig, node: el.dataset.id, block: el.closest('.blk').dataset.b })),
  paper: () => ({ left: MARGIN_X, right: WRITE_R, top: TOP, fs: Math.max(parseFloat(getComputedStyle(NB.R.page).fontSize) || 18, NB.R.low || 18.4) }),
  readOnly: () => { if (RO) notice(RO_HINT); return !!RO; },
  inkColour() { const e = document.createElement('i'); e.className = 'blk ink-' + penInk(); e.style.visibility = 'hidden'; NB.R.page.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c; },
  draw, scale: () => NB.R.scale(), el: id => NB.R && NB.R.page.querySelector(`.fg[data-id="${id}"]`),
  /* one frame of a drag: only the figure is drawn again */
  frame(st) { NB.R.figure(st); INKH.paint(NB.R.page, NB.R.scale(), NB.key); },
  see: () => { if (S.kb) keepCaretInView(); },
};

/* One input mode at a time (spec GEST-01). The places input can go: our keys, the numbering pad, the phone keyboard, a line's
   menu, Aa. Only one is ever live: the line menu closes the keyboard (EDGE-23), Aa closes the phone keyboard (B-26) and ends any
   menu, the numbering pad takes the place of the keys. A note's menu is not a place input goes: it rests over the keys, and the
   next key (or phone letter) closes it and writes (as before) */
export function menusOff() {
  let any = false;
  if (NB.ask) { NB.ask = null; placeAsk(null); any = true; }
  if (NB.line) { closeLine(); any = true; }
  if (NB.pick || NB.armMove || NB.mark) { const bar = g$('#nbbar'); if (bar && bar.className) barMain(bar); NB.pick = null; NB.armMove = null; NB.mark = null; any = true; }
  if (any && NB.R) draw();
  return any;
}
/* where input can go now, for the tests: focus lists the live places (never more than one), menu the open menu */
export function mode() {
  const focus = [], box = document.getElementById('phonein');
  if (S.panel) focus.push('aa');
  if (NB.line) focus.push('line');
  if (S.kb && !S.panel) focus.push(S.tab === 'Num' ? 'numpad' : S.tab === 'Phone' ? 'phone' : 'keys');
  if (box && document.activeElement === box && !(S.kb && S.tab === 'Phone' && !S.panel)) focus.push('stray phone box');
  if (NB.mg && S.kb && S.tab !== 'Num') focus.push('stray margin');   /* the margin's cursor with another tab's keys */
  return { focus, menu: NB.line ? 'line' : NB.pick || NB.armMove || NB.mark ? 'note' : null };
}
/* the classic scripts reach this module through window.NB2 */
/* the app's render(): is the page that is drawn still the one to show? Then only the frame around it is drawn again */
const keeps = () => { const bk = book(); return !!(bk && NB.R && NB.ed && NB.bookId === bk.id && NB.pg === S.pg && NB.R.page.isConnected && g$('#page') === NB.R.page); };
window.NB2 = { sheet: { settle: () => { settlePage(); }, reopen: () => { NB.pg = -1; }, used: () => !!NB.ed && E().doc.order.some(id => !E().doc.blocks[id].ask) }, calc: { place: calcPlace, put: calcPut, read: calcRead, use: m => { PSUM = m; }, again: calcAgain, at: calcAt, doc: () => (NB.ed ? E().doc : null), page: () => NB.R && NB.R.page, boxes: ids => (NB.R ? NB.R.boxes(ids) : {}), block: () => (NB.ed && E().cursor.block) || null, key: () => NB.key }, keeps, wake, otherFit, roughOpen, roughClose, addTable, addFigure, starterSet, putLines, noteText, draw: drawOpen, kit: kitOpen, fig: FIG, rough: RG, headWriting, pasteText, makeMaths, texts: () => (NB.ed ? E().doc.order.map(id => toText(E().doc.blocks[id].row)) : []), clip: { copy: () => copySel(false), cut: () => copySel(true), paste: () => doPaste(), get last() { return CLIP; }, set last(v) { CLIP = v; } }, stressLibrary: () => import('../engine/stress.js').then(m => m.stressLibrary()), pages: { toggle: PN.toggle, back: PN.back, open: PN.open, close: PN.close, get isOpen() { return PN.isOpen(); } }, backMargin, margin, menusOff, mode, get inMargin() { return !!NB.mg; }, pageH: () => (S.screen === 'book2' && NB.h) || PAGE_H, fromOld, widen, mount, follow, hint, style, ink, borrow, inkhand: INKH, cancelGesture, chars: a => (charsFor(a) || '').trim() || null, act, can, undo, redo, nextLine, turn, back, leave, relayout, cleanDoc, hasWriting, emptyDoc: createDoc, get state() { return NB; } };
