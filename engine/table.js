/* Working tables (spec tools.md, TAB): an LCM and HCF ladder, a long division and a plain table. A table is one structure in a
   note's row (registry.js 'table'), so moving, copying, Undo, inks, saving and the checks are the same as for a fraction.
   This file is what is special about them: which box comes next, how a table grows and gives up empty rows, and where the
   digits of a long division stand. The app never writes a number in one (TAB-02). */
import { tableCell, tableSlots, TABLE_ROWS } from './registry.js';
import { findNode, editRow, getRow, allNodes } from './rows.js';
import { cursorAt, locate, withRow } from './doc.js';

/* 't' + two digits of the row + the column: t001 is row 0, column 1 */
export const cellAt = slot => { const m = /^t(\d\d)(\d)$/.exec(slot || ''); return m ? [+m[1], +m[2]] : null; };
const blank = row => !row || row.every(n => n.type === 'space');
const rowBlank = (t, r) => { for (let c = 0; c < t.cols; c++) if (!blank(t[tableCell(r, c)])) return false; return true; };
export const hasTable = row => allNodes(row).some(n => n.type === 'table');

/* the table the cursor is in, however deep inside a box it stands: { loc, node, r, c } or null */
export function tableOf(doc, cursor) {
  const loc = locate(doc, cursor); if (!loc) return null;
  let ref = loc.ref;
  while (ref !== 'root') {
    const o = findNode(loc.block.row, ref.owner); if (!o) return null;
    if (o.node.type === 'table') { const at = cellAt(ref.slot); return at && { loc, node: o.node, ref: o.ref, idx: o.idx, r: at[0], c: at[1] }; }
    ref = o.ref;
  }
  return null;
}
/* the same table with n rows (its new boxes empty, or its last rows gone) */
function withRows(t, n) {
  const m = { ...t, rows: n };
  const want = new Set(tableSlots(m));
  for (const s of tableSlots(t)) if (!want.has(s)) delete m[s];
  for (const s of want) if (m[s] === undefined) m[s] = [];
  return m;
}
const put = (doc, id, ref, idx, node) => withRow(doc, id, editRow(doc.blocks[id].row, ref, r => { const o = r.slice(); o[idx] = node; return o; }));
const isPoint = n => n.type === 'char' && n.v === '.';
/* how many steps of a long division are written, and how many the answer asks for */
const signs = row => (row || []).filter(n => n.type !== 'space' && !isPoint(n)).length;

/* Next line in a table is next box, in the order the working goes (TAB-03):
   - ladder: along the numbers, then what they are divided by, then the row below
   - long division: divisor, dividend, answer; then product, difference, and back to the answer for its next digit
   - plain table: along the row, then down
   After the last box the table grows by a row (TAB-04); on an empty last row he is done, and it returns 'out'.
   null: the cursor is not in a table */
export function nextBox(doc, cursor) {
  const at = tableOf(doc, cursor); if (!at) return null;
  const { node: t, r, c, loc } = at, id = loc.block.id;
  const go = (row, col, end) => {
    let d = doc, n = t;
    if (row >= t.rows) {
      const want = t.kind === 'longdiv' ? row + 2 : row + 1;
      if (want > TABLE_ROWS[t.kind]) return 'out';
      n = withRows(t, want); d = put(doc, id, at.ref, at.idx, n);
    }
    const ref = { owner: t.id, slot: tableCell(row, col) }, cell = getRow(d.blocks[id].row, ref);
    return { doc: d, cursor: cursorAt(id, ref, cell, end ? cell.length : 0) };
  };
  const done = r === t.rows - 1 && r >= t.least && rowBlank(t, r);
  if (t.kind === 'ladder') {
    if (done) return 'out';
    if (c === 0) return blank(t[tableCell(r, 0)]) && r === t.rows - 1 ? 'out' : go(r + 1, 1);
    return c < t.cols - 1 ? go(r, c + 1) : go(r, 0, true);
  }
  if (t.kind === 'longdiv') {
    if (r === 1) return c === 0 ? go(1, 1, true) : go(0, 1, true);
    if (r === 0) {
      let k = 2; while (k < t.rows && !blank(t[tableCell(k, 1)])) k += 2;                     /* the first product not written yet */
      if (k >= t.rows && k > 2 && signs(t[tableCell(0, 1)]) <= (k - 2) / 2) return 'out';      /* no new digit in the answer: finished */
      return go(k, 1);
    }
    if (blank(t[tableCell(r, 1)])) return r === t.rows - 1 || r % 2 === 0 ? 'out' : go(0, 1, true);
    return r % 2 === 0 ? go(r + 1, 1) : go(0, 1, true);
  }
  if (c < t.cols - 1) return done && c === 0 ? 'out' : go(r, c + 1);
  return done ? 'out' : go(r + 1, 0);
}
/* ▲ and ▼ in a table: the box above or below in the same column, at the same place along it. null at its edge */
export function boxBeside(doc, cursor, dir) {
  const at = tableOf(doc, cursor); if (!at) return null;
  const { node: t, c, loc } = at;
  for (let r = at.r + dir; r >= 0 && r < t.rows; r += dir) {
    const slot = tableCell(r, c); if (t[slot] === undefined) continue;
    return cursorAt(loc.block.id, { owner: t.id, slot }, t[slot], Math.min(t[slot].length, loc.idx));
  }
  return null;
}
/* the tables of a note without the empty rows they grew (never below the rows they were made with). null when nothing changes */
export function trimmed(doc, id) {
  const b = doc.blocks[id]; if (!b) return null;
  let d = doc;
  b.row.forEach((t, i) => {
    if (t.type !== 'table') return;
    let n = t.rows;
    while (n > t.least && rowBlank(t, n - 1)) n--;
    if (t.kind === 'longdiv' && n > 2 && n % 2) n++;                       /* a product keeps the line for its difference */
    if (n < t.rows) d = put(d, id, 'root', i, withRows(t, n));
  });
  return d === doc ? null : d;
}

/* Where a long division's numbers stand, in digit columns from the dividend's first digit, so that each product and difference
   is under the digits it belongs to, the way it is taught: the answer's first digit stands over the last digit of the part first
   divided, each product ends under the answer's digit it came from, and each difference ends under the next digit, brought down.
   Only places are worked out here, from what he wrote. null when something in it is not a plain number (algebra): it is then
   written from the left and he spaces it himself. A decimal point takes no column. A space he types moves a number on by one. */
const NUM = /^[-−]?[0-9. ]*$/;
const plain = row => { let s = ''; for (const n of row) { if (n.type === 'space') s += ' '; else if (n.type === 'char' && n.sup === undefined && n.sub === undefined) s += n.v; else return null; } return NUM.test(s) ? s : null; };
const wide = s => s.replace(/[-−.]/g, '').length;
export function longPlaces(t) {
  const text = {}; for (const s of tableSlots(t)) { const v = plain(t[s] || []); if (v === null) return null; text[s] = v; }
  const q = text.t001 || '', dv = (text.t010 || '').replace(/[-−. ]/g, ''), dd = text.t011 || '', D = wide(dd);
  /* how many digits of the dividend the divisor first goes into */
  let s = 0; const digits = dd.replace(/[^0-9]/g, '');
  if (+dv) { while (s < digits.length - 1 && Number(digits.slice(0, s + 1)) < Number(dv)) s++; }
  const lead = Math.min(s, /^0*/.exec(q.replace(/[-−. ]/g, ''))[0].length), a0 = Math.max(0, s - lead), ans = q.replace(/[-−.]/g, '');
  const out = { t001: a0, t011: 0 }, last = Math.max(D, a0 + ans.length) - 1;
  let k = lead; const ends = [];
  for (let r = 2; r < t.rows; r += 2) {
    const p = text[tableCell(r, 1)] || '';
    if (/[1-9]/.test(p)) while (ans[k] === '0' && k < ans.length - 1) k++;   /* a 0 in the answer with no product of its own */
    ends.push(Math.min(last < 0 ? 0 : last, a0 + k)); k++;
  }
  ends.forEach((end, i) => {
    const pr = tableCell(2 + 2 * i, 1), df = tableCell(3 + 2 * i, 1), next = i + 1 < ends.length ? ends[i + 1] : Math.min(Math.max(0, last), end + 1);
    out[pr] = Math.max(0, end - Math.max(1, wide(text[pr] || '')) + 1);
    if (t[df] !== undefined) out[df] = Math.max(0, next - Math.max(1, wide(text[df] || '')) + 1);
  });
  return { at: out, cols: Math.max(1, last + 1) };
}
