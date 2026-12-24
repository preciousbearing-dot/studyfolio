import { figOk, clean as cleanFig, make as makeFig } from './figure.js';
/* One entry per construct. Navigation, backspace and validation are all generated from this table. */
/* matrices (spec MATH-16): up to 3 x 3 cells, named m<row><column>, in reading order (so ▶ goes cell by cell) */
export const MATRIX_MAX = 4;
export const cellName = (r, c) => 'm' + r + c;
const CELLS = []; for (let r = 0; r < MATRIX_MAX; r++) for (let c = 0; c < MATRIX_MAX; c++) CELLS.push(cellName(r, c));
export const MATRIX_OPEN = { '(': ')', '[': ']', '|': '|' };
/* marks over letters (geometry, vectors): →AB a vector, AB with a bar a line segment, ⌒AB an arc */
export const ACCENTS = ['vec', 'seg', 'arc'];
/* a name with a limit under it, and a top limit for a sum or product (spec MATH-17): lim (x→0), Σ (i = 1 to n), Π */
export const BIGOPS = { lim: ['under'], sum: ['under', 'over'], prod: ['under', 'over'] };
/* working tables (spec tools.md TAB-01): the kinds, with the most rows each can have. The boxes are named t<row, two digits><column>,
   in reading order. A ladder's column 0 is what the numbers are divided by. A long division has two columns: row 0 the answer,
   row 1 the divisor and the dividend, then a product and a difference by turns. least: the rows it was made with */
export const TABLE_ROWS = { ladder: 16, longdiv: 24, grid: 12 };
export const TABLE_COLS = 6;
export const tableCell = (r, c) => 't' + String(r).padStart(2, '0') + c;
const BOXES = []; for (let r = 0; r < 24; r++) for (let c = 0; c < TABLE_COLS; c++) BOXES.push(tableCell(r, c));
export const tableSlots = n => { const o = []; for (let r = 0; r < n.rows; r++) for (let c = n.kind === 'longdiv' && r !== 1 ? 1 : 0; c < (n.kind === 'longdiv' ? 2 : n.cols); c++) o.push(tableCell(r, c)); return o; };
const upTo = m => v => Number.isInteger(v) && v >= 1 && v <= m;
const int3 = v => Number.isInteger(v) && v >= 1 && v <= MATRIX_MAX;
export const CONSTRUCTS = {
  frac:  { slots: ['num', 'den'] },
  mixed: { slots: ['whole', 'num', 'den'] },
  root:  { slots: ['index', 'rad'] },   /* index is optional: a root without one simply has no 'index' field */
  paren: { slots: ['body'] },
  /* fields: what else a node keeps (checked by name, with what a repaired one gets); need: the slots this node must have */
  matrix: { slots: CELLS, fields: { rows: [int3, 2], cols: [int3, 2], open: [v => !!MATRIX_OPEN[v], '('] },
    need: n => CELLS.filter(x => +x[1] < n.rows && +x[2] < n.cols) },
  accent: { slots: ['body'], fields: { mark: [v => ACCENTS.includes(v), 'vec'] } },
  table: { slots: BOXES, fields: { kind: [v => typeof v === 'string' && Object.hasOwn(TABLE_ROWS, v), 'grid'], rows: [upTo(24), 2], cols: [upTo(TABLE_COLS), 2], least: [upTo(24), 1] }, need: tableSlots },
  /* a figure (spec tools.md FIG-01): it has no slots, only its own plain data (engine/figure.js). The third entry mends a damaged one */
  figure: { slots: [], fields: { fig: [figOk, makeFig('tri'), cleanFig] } },
  bigop: { slots: ['under', 'over'], fields: { op: [v => !!BIGOPS[v], 'lim'] }, need: n => BIGOPS[n.op] || ['under'] },
};
/* the slots a node of this kind must have (a root's index and a matrix's unused cells are not needed) */
export function needSlots(n) {
  const c = CONSTRUCTS[n.type]; if (!c) return [];
  if (c.need) return c.need(n);
  return c.slots.filter(s => !(n.type === 'root' && s === 'index'));
}
/* the slots a node of this kind may have */
export function maySlots(n) {
  const c = CONSTRUCTS[n.type]; if (!c) return [];
  return c.need ? c.need(n) : c.slots;
}
/* its fields are all known values */
export const fieldsOk = n => { const c = CONSTRUCTS[n.type]; return !c || !c.fields || Object.entries(c.fields).every(([k, [ok]]) => ok(n[k])); };
export const SCRIPTS = ['sup', 'sub'];
/* the brackets a paren node may have (spec MATH-11): ( ), [ ], { } and | | */
export const BRACKET_PAIRS = { '(': ')', '[': ']', '{': '}', '|': '|' };
export const LEAVES = ['char', 'gap', 'space', 'tex'];
export const FORMS = { frac: ['stacked', 'slanted'] };
/* the four inks, by name (never a raw colour). Blue is the page's own ink. A node may carry one (`ink`) when it is written in
   another ink than the one it would show by itself (spec NOTE-18). */
export const INK_NAMES = ['blue', 'black', 'red', 'green'];
export const isStructure = t => !!CONSTRUCTS[t];
/* the slots a node really has, in cursor order: its own, then its scripts */
export function slotNames(node) {
  const c = CONSTRUCTS[node.type];
  const own = c ? (node.type === 'table' ? tableSlots(node) : c.slots).filter(s => node[s] !== undefined) : [];
  return own.concat(SCRIPTS.filter(s => node[s] !== undefined));
}
export const OPERATORS = new Set('+-−×÷=<>≤≥≠±,;:/*'.split(''));
export const isDigit = v => /^[0-9]$/.test(v);
export const isLetter = v => /^\p{L}$/u.test(v);
/* can this node carry a power or subscript? */
export const canScript = n => !!n && n.type !== 'space' && n.type !== 'figure' && !(n.type === 'char' && OPERATORS.has(n.v));
/* part of a "term": what a fraction key captures as the numerator */
export function capturable(n, mixed) {
  if (n.type === 'char') {
    if (n.mode === 'text') return false;
    return mixed ? isDigit(n.v) : (isDigit(n.v) || isLetter(n.v) || n.v === '.');
  }
  if (mixed) return false;
  return ['paren', 'root', 'frac', 'mixed', 'tex', 'gap'].includes(n.type);
}
