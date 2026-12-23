/* What the calculator reads from the page (spec tools.md CALC-12). No drawing here, and nothing is ever written.
   readLine(doc, block id, opts) finds the sum in the line a note stands on; readTable(doc, cursor) the sums a working table asks
   for. Both give a reading:
     { from, shown, options: [{ name, sum }], vals: [{ name, nodes, value, line }] }   or   { why } (a plain sentence)
   work(reading, option, off, opts) works one out: { sub, res }: the sum with the values written in, and calcRow's result.
   A line is cut into clauses at commas, words and signs like ∴, and a clause into sides at its = signs. A sum is only offered
   when the whole of a side can be read: never a part of one ("5 apples + 3 oranges" is not 3). */
import { calcRow } from './calc.js';
import { slotNames, tableCell } from './registry.js';
import { isFree } from './doc.js';
import { tableOf } from './table.js';

const TOP = 96, PITCH = 32;
const FNS = ['cosec', 'sin', 'cos', 'tan', 'sec', 'cot', 'log', 'ln'];
const UNITS = new Set(['cm', 'mm', 'km', 'kg', 'mg', 'ml', 'cl', 'kN', 'cm/s', 'litres', 'metres', 'hours', 'degrees']), UNIT1 = new Set(['m', 'g', 's', 'h', 'l', 'N']);
const is = (n, v) => !!n && n.type === 'char' && n.v === v;
const digit = n => !!n && n.type === 'char' && /^[0-9]$/.test(n.v);
const letter = n => !!n && n.type === 'char' && /^\p{L}$/u.test(n.v) && n.v !== 'π';
const gap = n => n.type === 'space' || is(n, ' ');
const ch = v => ({ type: 'char', v, mode: 'math' });
const chars = s => [...String(s)].map(ch);
const trim = row => { let i = 0, j = row.length; while (i < j && gap(row[i])) i++; while (j > i && gap(row[j - 1])) j--; return row.slice(i, j); };
const signIn = (n, set) => !!n && n.type === 'char' && set.includes(n.v);
const BINARY = '+×*·⋅÷/', MINUS = '-−–';
export const lineNo = y => Math.max(1, Math.round((y - TOP) / PITCH) + 1);

/* a note and the lines it was wrapped onto (nb2.js wrap), first to last */
function parent(doc, b) {
  let p = null; if (b.cont !== true) return null;
  for (const id of doc.order) { const q = doc.blocks[id]; if (q !== b && q.x === b.x && q.y < b.y && (!p || q.y > p.y)) p = q; }
  return p;
}
export { lines as pageLines };
function lines(doc) {
  const kids = new Map(), heads = [];
  for (const id of doc.order) { const b = doc.blocks[id], p = parent(doc, b); if (p) kids.set(p.id, b); else heads.push(b); }
  return heads.map(b => {
    const ids = [b.id]; let row = b.row, at = b;
    while (kids.has(at.id) && ids.length < 80) { at = kids.get(at.id); ids.push(at.id); row = row.concat(at.row); }
    return { ids, row, y: b.y, x: b.x };
  }).sort((a, b) => a.y - b.y || a.x - b.x);
}

/* the run of letters that starts at i: [text, index after it] */
function run(row, i) { let s = '', j = i; while (j < row.length && letter(row[j])) { s += row[j].v; j++; if (row[j - 1].sup || row[j - 1].sub) break; } return [s, j]; }
const nameOf = n => n.v + (n.sub && n.sub.length && n.sub.every(digit) ? n.sub.map(c => c.v).join('') : '');

/* the clauses of a row: [{ sides: [nodes], end: it ends with =, bad: it cannot be read whole }] */
function clauses(row, known) {
  const out = []; let side = [], sides = [], unit = null, mixed = false, cut = 'start';
  const close = why => {
    sides.push(trim(side));
    if (sides.some(s => s.length)) {
      const end = sides.length > 1 && !sides[sides.length - 1].length;
      out.push({ sides, end, unit, mixed, before: cut, after: why });
    }
    side = []; sides = []; unit = null; mixed = false; cut = why;
  };
  for (let i = 0; i < row.length; i++) {
    const n = row[i];
    if (n.type === 'table' || n.type === 'figure') { close('table'); continue; }
    if (n.type !== 'char') { side.push(n); continue; }
    if (letter(n)) {
      const [w, j] = run(row, i), fn = FNS.find(f => w.startsWith(f)), last = [...side].reverse().find(x => !gap(x));
      const all = [...w].every((_, k) => known.has(nameOf(row[i + k])));
      if (fn && (w.length === fn.length || (w.length === fn.length + 1 && row[i].mode !== 'text') || [...w].slice(fn.length).every((_, k) => known.has(nameOf(row[i + fn.length + k]))))) { for (; i < j; i++) side.push(row[i]); i--; continue; }
      if (w === 'of' && (is(last, '%') || (last && last.type === 'frac'))) { side.push(ch('×')); i = j - 1; continue; }
      if (last && (digit(last) || ['frac', 'root', 'paren', 'mixed'].includes(last.type) || is(last, 'π')) && (UNITS.has(w) || (UNIT1.has(w) && !all))) { if (unit && unit !== w) mixed = true; unit = w; i = j - 1; continue; }
      if (w.length === 1 || all) { for (; i < j; i++) side.push(row[i]); i--; continue; }
      close('word'); i = j - 1; continue;
    }
    if (is(n, ',') && digit(row[i - 1]) && [1, 2, 3].every(k => digit(row[i + k])) && !digit(row[i + 4])) { side.push(n); continue; }   /* 12,500 */
    if (is(n, '.') && !digit(row[i + 1]) && !(digit(row[i - 1]) && row[i + 1] && !gap(row[i + 1]))) { close('stop'); continue; }
    if (signIn(n, ',;?∴⇒→')) { close('stop'); continue; }
    if (signIn(n, '₦$£€')) continue;
    if (is(n, '=') || is(n, '≈')) { sides.push(trim(side)); side = []; continue; }
    side.push(n);
  }
  close('end');
  return out;
}
/* a side cut off from the rest of its sum by a word: "+ 3 oranges", "5 apples +" */
function torn(c, k) {
  const s = c.sides[k], first = s[0], last = s[s.length - 1];
  if (c.mixed || signIn(first, BINARY) || signIn(last, BINARY + MINUS)) return true;
  return k === 0 && c.before === 'word' && signIn(first, MINUS);
}
/* only a number, or a letter by itself: nothing to work out */
const plain = s => s.every(n => n.type === 'char' && !n.sup && (digit(n) || signIn(n, '.,°' + MINUS))) || (s.length === 1 && letter(s[0]) && !s[0].sup);
const simple = s => s.length > 0 && s.every(n => n.type === 'char' && !n.sup && !n.sub && (digit(n) || is(n, '.')));
const hasLetter = s => s.some(n => letter(n) || slotNames(n).some(k => k !== 'sub' && hasLetter(n[k])));

/* every letter with a value on the page, in reading order: [{ name, nodes, value, line, ids, y, x, k }] */
function values(all, opts) {
  let known = new Set(), list = [];
  for (let pass = 0; pass < 2; pass++) {
    const vars = {}; list = [];
    for (const L of all) clauses(L.row, known).forEach((c, k) => {
      const n = c.sides[0]; if (c.sides.length < 2 || n.length !== 1 || !letter(n[0]) || n[0].sup || (n[0].sub && nameOf(n[0]) === n[0].v)) return;
      const name = nameOf(n[0]);
      for (let i = c.sides.length - 1; i > 0; i--) {
        const s = c.sides[i]; if (!s.length || torn(c, i)) continue;
        const own = { ...vars }; delete own[name];
        const r = calcRow(s, { deg: opts.deg, ans: null, vars: own }); if (r.error) continue;
        vars[name] = r.value; list.push({ name, value: r.value, nodes: hasLetter(s) && r.used.length ? r.exact || r.approx : s, line: lineNo(L.y), ids: L.ids, y: L.y, x: L.x, k });
        break;
      }
    });
    known = new Set(list.map(v => v.name));
  }
  return { known, list };
}
/* the values a line uses: the last one written before it, else the first after it */
function nearest(list, L, k) {
  const out = {}, mine = v => v.ids[0] === L.ids[0];
  const before = v => (mine(v) ? v.k < k : v.y < L.y || (v.y === L.y && v.x < L.x));
  for (const v of list) if (before(v)) out[v.name] = v;
  for (const v of list) if (!mine(v) && !out[v.name]) out[v.name] = v;
  return out;
}
const UNKNOWN = /does not know the value of (.+)$/;
export function readLine(doc, id, opts = {}) {
  const all = lines(doc), L = all.find(l => l.ids.includes(id)), where = opts.where || 'your page';
  if (!L) return { why: 'Tap a line with a sum on it.' };
  const { known, list } = values(all, opts), cs = clauses(L.row, known); let why = null;
  for (let k = cs.length - 1; k >= 0; k--) {
    const c = cs[k], near = nearest(list, L, k), vars = {}; for (const n in near) vars[n] = near[n].value;
    for (let i = c.sides.length - 1; i >= 0; i--) {
      const s = c.sides[i]; if (!s.length || plain(s)) continue;
      if (torn(c, i)) { why = why || (c.mixed ? 'This line mixes different units, so the calculator leaves it to you.' : 'The calculator cannot read this line as one sum.'); continue; }
      const r = calcRow(s, { deg: opts.deg, ans: null, vars });
      if (r.error) { const m = UNKNOWN.exec(r.error); why = why || (m ? `${m[1]} has no value on ${where} yet.` : r.unfinished ? 'The sum on this line is not finished.' : r.error + '.'); continue; }
      const shown = []; c.sides.forEach((x, j) => { if (j) shown.push(ch('=')); shown.push(...x); });
      return { from: `From line ${lineNo(L.y)} of ${where}`, ids: L.ids, shown, options: [{ name: '', sum: s }], vals: r.used.map(n => near[n]).map(({ name, nodes, value, line }) => ({ name, nodes, value, line })) };
    }
  }
  return { why: why || 'There is no sum to work out on this line.' };
}

/* ---- working tables ---- */
const numOf = (cell, opts) => { const s = trim(cell || []); if (!s.length) return null; const cs = clauses(s, new Set()); if (cs.length !== 1 || cs[0].sides.length !== 1 || torn(cs[0], 0)) return null; const r = calcRow(cs[0].sides[0], { deg: opts.deg }); return r.error ? null : { nodes: cs[0].sides[0], value: r.value }; };
const wholeOf = v => (v && Number.isSafeInteger(v.value.n) && v.value.n > 0 ? v.value.n : null);
function primes(n) { const o = []; for (let p = 2; p * p <= n; p++) while (n % p === 0) { o.push(p); n /= p; } if (n > 1) o.push(n); return o; }
/* prime powers as a sum he can check: 2² × 3² × 5 */
function product(count) {
  const out = []; for (const [p, k] of [...count].sort((a, b) => a[0] - b[0])) { if (!k) continue; if (out.length) out.push(ch('×')); const d = chars(p); if (k > 1) d[d.length - 1] = { ...d[d.length - 1], sup: chars(k) }; out.push(...d); }
  return out.length ? out : chars(1);
}
const listed = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
export function readTable(doc, cursor, opts = {}) {
  const at = !isFree(cursor) && tableOf(doc, cursor); if (!at) return null;
  const { node: t, r, c } = at, cell = (i, j) => t[tableCell(i, j)], here = trim(cell(r, c) || []), options = [];
  if (t.kind === 'ladder') {
    const top = []; for (let j = 1; j < t.cols; j++) { const n = wholeOf(numOf(cell(0, j), opts)); if (n) top.push(n); else if (trim(cell(0, j) || []).length) return { why: 'The top line of the ladder needs whole numbers.' }; }
    if (!top.length) return { why: 'Write the numbers along the top of the ladder first.' };
    if (top.some(n => n > 1e12)) return { why: 'Those numbers are too big for the calculator.' };
    const f = top.map(n => { const m = new Map(); for (const p of primes(n)) m.set(p, (m.get(p) || 0) + 1); return m; }), ps = new Set(f.flatMap(m => [...m.keys()]));
    const all = pick => product(new Map([...ps].map(p => [p, pick(...f.map(m => m.get(p) || 0))])));
    return { from: 'From this ladder', options: [{ name: 'LCM of ' + listed(top), short: 'LCM', sum: all(Math.max) }, { name: 'HCF of ' + listed(top), short: 'HCF', sum: all(Math.min) }], vals: [] };
  }
  if (here.length && !plain(here)) { const n = numOf(here, opts); if (n) options.push({ name: 'The sum in this box', short: 'This box', sum: n.nodes }); }
  if (t.kind === 'longdiv') {
    const by = numOf(cell(1, 0), opts), n = numOf(cell(1, 1), opts);
    if (!options.length && by && n && by.value.n !== 0) options.push({ name: 'The whole division', short: 'Division', sum: [...n.nodes, ch('÷'), ...by.nodes] });
    return options.length ? { from: 'From this long division', options, vals: [] } : { why: 'Write both numbers of the division first.' };
  }
  const line = (count, get) => { const o = []; for (let k = 0; k < count; k++) { const v = numOf(get(k), opts); if (v) o.push(v.nodes); } return o; };
  const add = (name, short, nums) => {
    if (nums.length < 2) return; const sum = []; nums.forEach((s, k) => { if (k) sum.push(ch('+')); sum.push(...(k && signIn(s[0], MINUS) ? [{ type: 'paren', open: '(', close: ')', body: s }] : s)); });
    options.push({ name: `Total of ${name}, ${nums.length} numbers`, short: `${short} total`, sum }, { name: `Mean of ${name}, ${nums.length} numbers`, short: `${short} mean`, sum: [{ type: 'frac', form: 'stacked', num: sum, den: chars(nums.length) }] });
  };
  add('row ' + (r + 1), 'Row', line(t.cols, k => cell(r, k))); add('column ' + (c + 1), 'Column', line(t.rows, k => cell(k, c)));
  return options.length ? { from: 'From this table', options, vals: [] } : { why: 'This row and this column need at least two numbers.' };
}

/* ---- working it out ---- */
/* the sum with the values written in where the letters stood */
export function fill(row, vals) {
  const by = new Map(vals.map(v => [v.name, v.nodes])), out = []; let prev = null;
  for (let i = 0; i < row.length; i++) {
    const n = row[i];
    if (letter(n)) {
      const [w, j] = run(row, i), fn = FNS.find(f => w.startsWith(f));
      if (fn) { for (let k = 0; k < fn.length; k++) out.push(deep(row[i + k], vals)); i += fn.length - 1; prev = 'fn'; continue; }
      void j; const v = by.get(nameOf(n));
      if (v) {
        const next = row.slice(i + 1).find(x => !gap(x)), beside = prev === 'val' || digit(next), sup = n.sup && n.sup.length ? fill(n.sup, vals) : null;
        const bare = simple(v) ? !beside : row.length === 1 && !sup;
        if (bare) { const c = v.map(x => ({ ...x })); if (sup) c[c.length - 1] = { ...c[c.length - 1], sup }; out.push(...c); }
        else out.push({ type: 'paren', open: '(', close: ')', body: v.map(x => ({ ...x })), ...(sup ? { sup } : {}) });
        prev = 'val'; continue;
      }
    }
    out.push(deep(n, vals)); if (!gap(n)) prev = n.type !== 'char' || digit(n) || letter(n) || signIn(n, 'π!%°') ? 'val' : 'op';
  }
  return out;
}
function deep(n, vals) { let o = n; for (const s of slotNames(n)) if (s !== 'sub') { const r = fill(n[s], vals); o = o === n ? { ...n } : o; o[s] = r; } return o; }
export function work(reading, option = 0, off = new Set(), opts = {}) {
  const o = reading.options[option] || reading.options[0], on = reading.vals.filter(v => !off.has(v.name)), vars = {}; for (const v of on) vars[v.name] = v.value;
  let res = calcRow(o.sum, { deg: opts.deg, dp: opts.dp, ans: null, vars }); const m = res.error && UNKNOWN.exec(res.error);
  if (m) res = { error: `${m[1]} has no value now. Tap it to put it back.`, unfinished: true };
  return { sum: o.sum, sub: on.length ? fill(o.sum, on) : null, res };
}
/* does this row end with an = that waits for its answer? */
export const waits = row => { const s = trim(row || []); return s.length > 0 && is(s[s.length - 1], '='); };
