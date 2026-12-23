/* Sums as values on a shape (spec tools.md KEYF-06): engine/value.js. Checked a second way: the same sum written out for JavaScript's
   own arithmetic from the tree it was made of, never from the text. */
import { check, eq, finish } from './dsl.mjs';
import { sum, nodesOf, shown, SUM_MAX } from '../../engine/value.js';
import * as F from '../../engine/figure.js';
import { read, write } from '../../engine/describe.js';
import { layout } from '../../engine/figlay.js';
import { rng } from './fuzz.mjs';
const r = rng(77), int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = l => l[int(0, l.length - 1)], close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
/* a random sum: { t, v, p } p: 0 a sum, 1 a product, 2 one thing */
function make(d) {
  const br = x => (x.p < 2 ? { t: `(${x.t})`, v: x.v, p: 2 } : x), k = d <= 0 ? 0 : int(0, 6);
  if (k === 0) { const v = pick([int(1, 40), int(1, 90) / 10, int(1, 9)]); return { t: String(v), v, p: 2 }; }
  if (k === 1) { const a = br(make(d - 1)); return { t: '√' + a.t, v: Math.sqrt(a.v), p: 2, root: 1 }; }
  if (k === 2) { let a = make(d - 1); if (a.p < 2 || a.root) a = br({ ...a, p: 0 }); return { t: a.t + '²', v: a.v * a.v, p: 2 }; }
  const a = make(d - 1), b = make(d - 1);
  if (k === 3) { return { t: `${a.t}+${b.p === 0 ? br(b).t : b.t}`, v: a.v + b.v, p: 0 }; }
  if (k === 4) { return { t: `${a.t}−${b.p === 0 ? br(b).t : b.t}`, v: a.v - b.v, p: 0 }; }
  const x = a.p === 0 ? br(a) : a, y = br(b); return k === 5 ? { t: `${x.t}×${y.t}`, v: x.v * y.v, p: 1 } : { t: `${x.t}${pick(['/', '÷'])}${y.t}`, v: x.v / y.v, p: 1 };
}
{
  let n = 0, over = 0, exact = 0; const bad = []; for (let i = 0; i < 40000; i++) {
    const m = make(3), s = sum(m.t); if (m.t.length > SUM_MAX) { over++; if (s.v || !s.why) bad.push([m.t, 'too long']); continue; } n++;
    const ok = m.v >= 1e-4 && m.v < 1e6; if (Math.abs(m.v) < 1e-9 || !Number.isFinite(m.v) || Number.isNaN(m.v)) { if (s.v) bad.push([m.t, s.v.n]); continue; }
    if (ok !== !!s.v || ok && !close(s.v.n, m.v)) bad.push([m.t, m.v, s.v ? s.v.n : s.why]); if (s.v && s.v.x) exact++;
    /* on the way to it, every piece can still be typed (what he must type first is never refused) */
    for (let k = 1; k < m.t.length; k++) if (!F.typing(m.t.slice(0, k))) { bad.push([m.t.slice(0, k), 'refused on the way']); break; }
    const flat = l => l.map(q => (q.type === 'root' ? '√' + (() => { const x = flat(q.rad); return /^([\d.]+|π|√.*)$/.test(x) && !(m.t.includes(`√(${x})`)) ? x : `(${x})`; })() : q.v)).join(''); if (flat(nodesOf(m.t)) !== m.t) bad.push([m.t, 'drawn as', flat(nodesOf(m.t))]);
  }
  check(`V1 ${n} random sums agree with ordinary arithmetic, ${exact} of them exact, and each can be typed sign by sign`, !bad.length && n > 8000, bad.length + JSON.stringify(bad.slice(0, 6))); check('V1 longer ones are refused', over > 100, over);
}
for (const [t, v] of [['√27', 3 * Math.sqrt(3)], ['3/2', 1.5], ['180−65', 115], ['2√3', 2 * Math.sqrt(3)], ['3π', 3 * Math.PI], ['2(4+1)', 10], ['√(3²+4²)', 5], ['√2π', Math.sqrt(2) * Math.PI], ['10−3−2', 5], ['12/3/2', 2], ['2+3×4', 14], ['−3+5', 2]]) check(`V2 ${t}`, sum(t).v && close(sum(t).v.n, v), JSON.stringify(sum(t).why));
eq('V3 a line over a product with no sign is asked about, not guessed', sum('3/2√2').why, 'Put brackets round what is under the line'); check('V3 with brackets it is clear', close(sum('3/(2√2)').v.n, 3 / 2 / Math.SQRT2) && close(sum('(3/2)√2').v.n, 1.5 * Math.SQRT2));
for (const [t, w] of [['5−8', /comes to −3/], ['1/0', /divide by 0/], ['√(2−5)', /square root/], ['√', /not finished/], ['(5+', /not finished/]]) check(`V3 ${t}: not a value, may go on, and says why`, !sum(t).v && sum(t).unfinished && w.test(sum(t).why), sum(t).why);
for (const t of ['²', ')', '5)', '×3', '5+×', '1234567', '1.2.3', '5x+', '\\frac', '<b>', '5 3', '999999×999999']) check(`V3 ${t}: refused`, !sum(t).v && !!sum(t).why);
eq('V4 brackets before a unit only where they are needed', ['180−65', '3/2', '(5+3)/2', '√(5+3)', '5+3'].map(t => shown(t, ' cm')).join('|'), '(180−65) cm|3/2 cm|(5+3)/2 cm|√(5+3) cm|(5+3) cm');
{ /* on a shape */
  let f = F.make('tri', { u: 'cm' }); f = F.setVal(F.setVal(F.setVal(f, 's0', '√27'), 'a1', '180−90'), 's1', '6/2'); const s = F.solve(f), w = F.workedOut(f, s); check('V5 √27, a right angle and 6/2: CA is exactly 6', s.done && w.s2.exact && close(w.s2.n, 6), JSON.stringify(w.s2)); eq('V5 kept as typed', ['s0', 'a1', 's1'].map(k => f.val[k].t).join(), '√27,180−90,6/2'); check('V5 saved and read back whole', F.figOk(JSON.parse(JSON.stringify(f))));
  const g = read(write(f)); check('V5 in words and back', !g.bad.length && ['s0', 'a1', 's1'].every(k => g.f.val[k].t === f.val[k].t), write(f)); const l = layout(f, s, { fs: 18.4, size: q => [(q.text || '').length * 9 + 2, 17.7] }).labels.find(q => q.id === 's0'); check('V5 the label has a real root over 27', l.nodes && l.nodes[0].type === 'root' && l.nodes[0].rad.length === 2 && l.text === '√27 cm', JSON.stringify(l));
  const h = F.setVal(F.setVal(F.setVal(F.make('tri'), 's0', '4−1'), 's1', '2×2'), 's2', '4+4'); check('V5 a sum that cannot be is judged like any number', /cannot reach/.test(F.solve(h).err.why), JSON.stringify(F.solve(h).err));
  const sq = t => { const q = F.setVal(F.setVal(F.setVal(F.make('tri'), 's0', '5'), 'a1', t), 's1', '7'); return layout(q, F.solve(q), { fs: 18.4, size: () => [40, 17.7] }).squares.length; }; eq('V5 a right-angle square only for what comes to 90', ['90', '180−90', '45×2', '90−10', '90/1.1', '89'].map(sq).join(), '1,1,1,0,0,0');
  let bad = null, n = 0; for (let i = 0; i < 400 && !bad; i++) { const v = [int(3, 9), int(3, 9), int(40, 100)], say = [[`${v[0] * 2}/2`, `${v[0] - 1}+1`, `√${v[0] * v[0]}`], [`${v[1] + 2}−2`, `3×${v[1]}/3`, `${v[1]}`], [`180−${180 - v[2]}`, `${v[2]}`, `(${v[2]})`]], a = [0, 1, 2].map(k => pick(say[k])), mk = q => F.setVal(F.setVal(F.setVal(F.make('tri'), 's0', q[0]), 's1', q[1]), 'a1', q[2]), x = F.solve(mk(v.map(String))), y = F.solve(mk(a)); n++; for (const p of ['p0', 'p1', 'p2']) if (!close(x.pts[p][0], y.pts[p][0]) || !close(x.pts[p][1], y.pts[p][1])) bad = [v, a]; const p1 = F.workedOut(mk(v.map(String)), x), p2 = F.workedOut(mk(a), y); if (JSON.stringify(p1.s2.nodes) !== JSON.stringify(p2.s2.nodes)) bad = ['rest', a]; }
  check(`V6 ${n} triangles typed as sums are the same triangles`, !bad, JSON.stringify(bad));
}
finish();
