/* An equation typed for a graph's Plot button (spec tools.md DIA-04), read with the calculator's own arithmetic. Loaded only when a
   graph has one, or is worked on (graphfig.js needEq), so a page without it brings no calculator with it (DESK-08). */
import { calcRow } from './calc.js';
const tidy = v => (v === 0 ? 0 : +v.toPrecision(12));

const eq = n => n.type === 'char' && n.v === '=', isL = (n, v) => n && n.type === 'char' && n.v === v, trim = r => r.filter((n, i) => n.type !== 'space' || i && r[i - 1].type !== 'space');
/* f(x) in front of the equals sign is another name for y */
const named = r => { const t = r.filter(n => n.type !== 'space'); return isL(t[0], 'y') && t.length === 1 && !t[0].sup || /^[fgh]$/.test((t[0] || {}).v || '') && t.slice(1).map(n => n.v || (n.type === 'paren' || n.type === 'group' ? '(' + (n.body || n.a || []).map(q => q.v).join('') + ')' : '?')).join('') === '(x)'; };
const V = n => ({ n, x: null });
/* The row as something to plot: { at: x => y or null } or { up: x } for a line straight up, or { error }.
   y may stand anywhere as long as it is not raised, divided by or multiplied by itself: 2x + 3y = 6 is as good as y = 2 − 2x/3 */
export function equation(row, o = {}) {
  const parts = [[]]; for (const n of trim(row || [])) if (eq(n)) parts.push([]); else parts[parts.length - 1].push(n);
  const deg = o.deg !== false, run = (r, x, y) => calcRow(r, { deg, vars: { x: V(x), ...(y === undefined ? {} : { y: V(y) }) } });
  const has = r => r.some(n => n.type !== 'space'), num = v => (v.value && !v.value.u && Number.isFinite(v.value.n) ? v.value.n : null), bad = v => (v.error ? { error: v.error, unfinished: !!v.unfinished } : { error: 'This cannot be plotted' });
  if (!parts.some(has)) return { error: 'Type the equation, like y = 2x + 1', unfinished: true }; if (parts.length > 2 || parts.length === 2 && !parts.every(has)) return parts.length > 2 ? { error: 'One equation at a time' } : { error: 'Finish the equation', unfinished: true };
  /* a place where it may have no value (1 ÷ x at 0) says nothing about the rest: some other places are asked too */
  const TRY = [0.7310585, 2.3141592, -1.6180339, 11.0901699, -7.3890561, 0.0432139];
  if (parts.length === 1 || named(parts[0]) || named(parts[1])) { const r = parts.length === 1 ? parts[0] : named(parts[0]) ? parts[1] : parts[0], t = TRY.map(x => run(r, x)); if (t.every(v => num(v) === null)) return bad(t[0]); if (t.some(v => v.error && /letter|no value|known/i.test(v.error) && num(t[0]) === null)) return bad(t[0]); return { at: x => num(run(r, x)) }; }
  const g = (x, y) => { const a = num(run(parts[0], x, y)), b = num(run(parts[1], x, y)); return a === null || b === null ? null : a - b; };
  const two = (x) => { const a = g(x, 0), b = g(x, 1); return a === null || b === null ? null : [b - a, a]; };
  let seen = 0, flat = 0; for (const x of TRY) { const k = two(x); if (!k) continue; seen++; const size = 1 + Math.abs(k[0]) + Math.abs(k[1]); for (const y of [-1, 2.5, 7]) { const v = g(x, y); if (v === null || Math.abs(v - (k[1] + k[0] * y)) > 1e-7 * size * 10) return { error: 'Only graphs with one y for each x can be plotted. Write it as y =' }; } if (Math.abs(k[0]) < 1e-9 * size) flat++; }
  if (!seen) return bad(run(parts[0], TRY[0], 0).error ? run(parts[0], TRY[0], 0) : run(parts[1], TRY[0], 0));
  if (flat === seen) { const a = g(0, 0), b = g(1, 0), c = g(3, 0); if (a === null || b === null || c === null || Math.abs(c - (a + 3 * (b - a))) > 1e-7 * (1 + Math.abs(a) + Math.abs(b)) || Math.abs(b - a) < 1e-12) return { error: 'There is no y in this equation' }; return { up: tidy(-a / (b - a)) }; }
  return { at: x => { const k = two(x); return !k || Math.abs(k[0]) < 1e-12 ? null : -k[1] / k[0]; } };
}
