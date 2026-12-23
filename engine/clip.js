/* Selection and the clipboard (spec CUR-10, CUR-12..14, TYPE-10, TYPE-11, EDGE-12, EDGE-14).
   A selection is a range of whole nodes inside one row (commands.js makeSelection): a fraction, root or bracket is one node,
   so a selection can never hold half of one (CUR-13). Two ends in different rows are lifted to the row that holds them both.
   What is copied is kept two ways: as plain text for other apps (toText) and as nodes, so a fraction copied in the notebook
   is pasted back as a fraction. Text from outside always comes in as plain characters (fromText): nothing becomes markup. */
import { slotNames, CONSTRUCTS, SCRIPTS, LEAVES, INK_NAMES, BRACKET_PAIRS, FORMS, needSlots, maySlots, fieldsOk, MATRIX_OPEN, tableCell } from './registry.js';
import { getRow, findNode, editRow, refKey } from './rows.js';
import { idMaker, withBlock, withRow, cursorAt, locate, isFree } from './doc.js';
import { makeSelection, deleteSelection, selRange } from './commands.js';
import { write as figureText } from './describe.js';

const isGap = n => n.type === 'space' || (n.type === 'char' && n.v === ' ');

/* the chain of rows from the note's top row down to the cursor's row: [{ ref, idx }], idx being the cursor's place in the last
   one and the owning node's place in every other one */
function path(doc, c) {
  const loc = locate(doc, c); if (!loc || loc.fell) return null;
  const out = [{ ref: loc.ref, idx: loc.idx }];
  let ref = loc.ref;
  while (ref !== 'root') { const o = findNode(loc.block.row, ref.owner); if (!o) return null; out.unshift({ ref: o.ref, idx: o.idx }); ref = o.ref; }
  return { block: loc.block, steps: out };
}
/* A selection between two cursors of one note, in the deepest row holding both: an end inside a structure takes the whole
   structure. null when they are in different notes or meet at one point. */
export function spanSelection(doc, a, b) {
  if (isFree(a) || isFree(b) || a.block !== b.block) return null;
  const pa = path(doc, a), pb = path(doc, b); if (!pa || !pb) return null;
  let L = 0;
  while (L + 1 < pa.steps.length && L + 1 < pb.steps.length && refKey(pa.steps[L + 1].ref) === refKey(pb.steps[L + 1].ref)
    && pa.steps[L].idx === pb.steps[L].idx) L++;
  const ref = pa.steps[L].ref, row = getRow(pa.block.row, ref);
  const lo = p => p.steps[L].idx, hi = p => p.steps[L].idx + (p.steps.length - 1 > L ? 1 : 0);
  const from = Math.min(lo(pa), lo(pb)), to = Math.max(hi(pa), hi(pb));
  if (from === to) return null;
  return makeSelection(doc, cursorAt(pa.block.id, ref, row, from), cursorAt(pa.block.id, ref, row, to));
}
/* the word, number or term the cursor stands in or touches: the run of nodes between spaces in its row (CUR-12). A structure
   (fraction, root, brackets) counts as part of the term it is written in. null on a space with nothing either side. */
export function wordAt(doc, c) {
  const loc = locate(doc, c); if (!loc || loc.fell) return null;
  const { row, idx } = loc;
  let i = idx, j = idx;
  while (i > 0 && !isGap(row[i - 1])) i--;
  while (j < row.length && !isGap(row[j])) j++;
  if (i === j) return null;
  return makeSelection(doc, cursorAt(loc.block.id, loc.ref, row, i), cursorAt(loc.block.id, loc.ref, row, j));
}
/* the whole of one note's top row */
export function selectAllOf(doc, id) {
  const b = doc.blocks[id]; if (!b || !b.row.length) return null;
  return makeSelection(doc, cursorAt(id, 'root', b.row, 0), cursorAt(id, 'root', b.row, b.row.length));
}
/* the two ends of a selection as cursors (start, end), for the handles */
export function selEnds(doc, sel) {
  const r = selRange(doc, sel); if (!r) return null;
  const row = getRow(r.block.row, r.ref);
  return { start: cursorAt(r.block.id, r.ref, row, r.from), end: cursorAt(r.block.id, r.ref, row, r.to) };
}
/* the selected nodes (the document's own, not copies) */
export function selNodes(doc, sel) {
  const r = selRange(doc, sel); if (!r) return [];
  return getRow(r.block.row, r.ref).slice(r.from, r.to);
}

/* ---- plain text, for other apps ---- */
const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻', 'n': 'ⁿ', '(': '⁽', ')': '⁾' };
const SUB = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '−': '₋', '(': '₍', ')': '₎' };
/* a group that needs no brackets round it in a/b or x^b: one number, one letter or one name */
const simple = s => /^[\p{L}\p{N}.]+$/u.test(s) || /^\(.*\)$/.test(s);
const wrap = s => simple(s) ? s : '(' + s + ')';
const small = (s, map, mark) => [...s].every(ch => map[ch]) && s.length ? [...s].map(ch => map[ch]).join('') : mark + wrap(s);
export function toText(row) {
  let out = '';
  for (const n of row) out += nodeText(n);
  return out;
}
function nodeText(n) {
  let s = '';
  const t = k => toText(n[k] || []);
  switch (n.type) {
    case 'char': s = n.v; break;
    case 'space': s = ' '; break;
    case 'gap': s = ''; break;
    case 'tex': s = String(n.src || ''); break;
    case 'frac': s = n.form === 'slanted' ? t('num') + '⁄' + t('den') : wrap(t('num')) + '/' + wrap(t('den')); break;
    case 'mixed': s = t('whole') + ' ' + t('num') + '/' + t('den'); break;
    case 'root': s = (n.index ? (t('index') === '3' ? '∛' : t('index') === '4' ? '∜' : small(t('index'), SUP, '') + '√') : '√') + wrap(t('rad')); break;
    case 'paren': { const o = BRACKET_PAIRS[n.open] === n.close ? n.open : '('; s = o + t('body') + BRACKET_PAIRS[o]; break; }
    case 'matrix': { const o = MATRIX_OPEN[n.open] ? n.open : '(', rows = [];
      for (let r = 0; r < n.rows; r++) { const cells = []; for (let c = 0; c < n.cols; c++) cells.push(t('m' + r + c)); rows.push(cells.join(' ')); }
      s = o + rows.join('; ') + MATRIX_OPEN[o]; break; }
    /* a table: a line for each row, tabs between its boxes (a spreadsheet takes it as it is) */
    case 'table': { const rows = [];
      for (let r = 0; r < n.rows; r++) { const cells = []; for (let c = 0; c < n.cols; c++) cells.push(t(tableCell(r, c))); rows.push(cells.join('\t')); }
      s = rows.join('\n'); break; }
    case 'figure': s = figureText(n.fig); break;      /* in words he can paste anywhere, and describe again (KEYF-04) */
    case 'accent': s = n.mark === 'seg' ? [...t('body')].map(ch => ch + '\u0305').join('') : n.mark === 'arc' ? 'arc ' + t('body') : '→' + t('body'); break;
    case 'bigop': s = n.op === 'lim' ? 'lim(' + t('under') + ') ' : (n.op === 'prod' ? 'Π' : 'Σ') + '(' + t('under') + (n.over ? ' to ' + t('over') : '') + ') '; break;
  }
  if (n.sub !== undefined) s += small(t('sub'), SUB, '_');
  if (n.sup !== undefined) s += small(t('sup'), SUP, '^');
  return s;
}

/* ---- text from outside: cleaned, as plain characters (TYPE-10, EDGE-12) ---- */
export const PASTE_MAX = 3000;   /* characters in one paste (EDGE-14): more is left out, and he is told */
const graphemes = s => {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map(x => x.segment);
  return [...s];
};
/* lines of characters, each character one node (an emoji, with its joiners and skin tone, is one character). Control
   characters and invisible marks are dropped, tabs become a space, runs of spaces become one. */
export function fromText(text, max = PASTE_MAX) {
  let s = String(text ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
  s = s.replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B\u2028\u2029\uFEFF\u202A-\u202E\u2066-\u2069]/g, '');
  const lines = [], cut = { chars: 0, over: false };
  for (const raw of s.split('\n')) {
    const line = [];
    let last = ' ';
    for (const g of graphemes(raw.replace(/ {2,}/g, ' '))) {
      if (cut.chars >= max) { cut.over = true; break; }
      if (g === ' ' && last === ' ' && !line.length) continue;   /* no space at the front of a line */
      line.push({ type: 'char', v: g, mode: 'text' }); cut.chars++; last = g;
    }
    while (line.length && line[line.length - 1].v === ' ') line.pop();
    lines.push(line);
    if (cut.over) break;
  }
  while (lines.length > 1 && !lines[lines.length - 1].length) lines.pop();
  return { lines, chars: cut.chars, cut: cut.over };
}

/* ---- nodes kept by Copy: checked again before they go back into a page (nothing unknown, no markup) ---- */
export function cleanNodes(row, depth = 0) {
  if (!Array.isArray(row) || depth > 12) return null;
  const out = [];
  for (const n of row) {
    if (!n || typeof n !== 'object') return null;
    const c = CONSTRUCTS[n.type];
    if (!c && !LEAVES.includes(n.type)) return null;
    const m = { type: n.type };
    if (n.type === 'char') { if (typeof n.v !== 'string' || !n.v || n.v.length > 16 || !['math', 'text'].includes(n.mode)) return null; m.v = n.v; m.mode = n.mode; }
    if (n.type === 'tex') m.src = String(n.src || '').slice(0, 200);
    if (n.type === 'frac') { if (!FORMS.frac.includes(n.form)) return null; m.form = n.form; }
    if (n.type === 'paren') { const o = BRACKET_PAIRS[n.open] === n.close ? n.open : '('; m.open = o; m.close = BRACKET_PAIRS[o]; }
    if (c && c.fields) { for (const k of Object.keys(c.fields)) m[k] = n[k]; if (!fieldsOk(m)) return null; }
    if (INK_NAMES.includes(n.ink)) m.ink = n.ink;
    if (c) { for (const s of needSlots(m)) if (n[s] === undefined) return null; }
    const may = c ? maySlots(m) : [];
    for (const s of may.concat(SCRIPTS)) {
      if (n[s] === undefined) continue;
      const r = cleanNodes(n[s], depth + 1); if (!r) return null; m[s] = r;
    }
    out.push(m);
  }
  return out;
}
/* a deep copy with fresh ids from the document's counter */
function fresh(row, ids) { return row.map(n => { const o = { ...n, id: ids.n() }; for (const s of slotNames(n)) o[s] = fresh(n[s], ids); return o; }); }

/* Paste nodes at the cursor, in place of the selection when there is one: one undo step (TYPE-10). On empty paper they start
   a note there. The cursor ends after what was pasted. */
export function pasteNodes(doc, cursor, sel, nodes) {
  if (!Array.isArray(nodes) || !nodes.length) return null;
  if (sel) { const d = deleteSelection(doc, sel); if (d) { doc = d.doc; cursor = d.cursor; } }
  const ids = idMaker(doc);
  const add = fresh(nodes, ids);
  if (isFree(cursor)) {
    const b = { id: ids.b(), x: cursor.x, y: cursor.y, row: add };
    const d = { ...withBlock(doc, b), nextId: ids.next() };
    return { doc: d, cursor: cursorAt(b.id, 'root', b.row, add.length) };
  }
  const loc = locate(doc, cursor); if (!loc) return null;
  const row = editRow(loc.block.row, loc.ref, r => r.slice(0, loc.idx).concat(add, r.slice(loc.idx)));
  const d = { ...withRow(doc, loc.block.id, row), nextId: ids.next() };
  return { doc: d, cursor: cursorAt(loc.block.id, loc.ref, getRow(row, loc.ref), loc.idx + add.length) };
}

/* The selection written in one ink (the selection bar's colours, CUR-14): the chosen nodes take it, and anything inside them
   loses an ink of its own so all of it shows the one colour. The note's own ink needs no mark. One undo step; the nodes keep
   their ids, so the selection stays on them. */
export function inkSelection(doc, cursor, sel, ink, noteInk) {
  if (!INK_NAMES.includes(ink)) return null;
  const r = selRange(doc, sel); if (!r) return null;
  const plain = n => { let m = n; if (n.ink !== undefined) { m = { ...n }; delete m.ink; } for (const s of slotNames(n)) { const k = n[s].map(plain); if (k.some((x, i) => x !== n[s][i])) { if (m === n) m = { ...n }; m[s] = k; } } return m; };
  /* the ink the selection would show without a mark of its own: the note's, or the structure's it is written in */
  let around = noteInk || 'blue', ref = r.ref;
  const chain = [];
  while (ref !== 'root') { const o = findNode(r.block.row, ref.owner); if (!o) break; chain.unshift(o.node); ref = o.ref; }
  for (const n of chain) if (n.ink) around = n.ink;
  let changed = false;
  const row = editRow(r.block.row, r.ref, x => x.map((n, i) => {
    if (i < r.from || i >= r.to) return n;
    const p = plain(n), m = ink === around ? (p.ink === undefined ? p : (() => { const q = { ...p }; delete q.ink; return q; })()) : { ...p, ink };
    if (JSON.stringify(m) !== JSON.stringify(n)) changed = true;
    return m;
  }));
  if (!changed) return null;
  return { doc: withRow(doc, r.block.id, row), cursor };
}
