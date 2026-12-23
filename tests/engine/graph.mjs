/* Graphs (spec tools.md DIA-04): scales, the smooth curve and what is read off it, the best line, and equations, each against a
   second way of working it out. */
import * as G from '../../engine/graph.js';
import { check, eq, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';
import { row } from './notation.mjs';
const r = rng(41), rnd = (a, b) => a + (b - a) * r(), int = (a, b) => Math.floor(rnd(a, b + 1)), J = JSON.stringify, near = (a, b, e = 1e-6) => a !== null && Math.abs(a - b) <= e * Math.max(1, Math.abs(b));

{ let bad = null; for (let i = 0; i < 20000 && !bad; i++) { const k = 10 ** int(-3, 5), v = Array.from({ length: int(1, 9) }, () => +(rnd(-1, r() < 0.4 ? 0 : 1) * k).toPrecision(int(1, 4))), room = int(3, 12), z = r() < 0.7, s = G.scaleFor(v, room, z), t = G.ticks(s), d = s.step / 10 ** Math.floor(Math.log10(s.step) + 1e-9);
    if (v.some(x => x < s.min - s.step * 1e-9 || x > s.max + s.step * 1e-9)) bad = ['off the paper', v, s]; if (![1, 2, 5].some(q => near(d, q))) bad = ['step', s]; if (t.length > room + 1 || !t.length || !near(t[0], s.min) || !near(t.at(-1), s.max)) bad = ['ticks', s, t]; if (t.some(x => +x.toPrecision(6) !== x)) bad = ['a long number', t]; if (z && (s.min > 0 || s.max < 0)) bad = ['no zero', s]; }
  check('20,000 scales: every number on the paper, steps of 1, 2 or 5 and their tens, no more than there is room for', !bad, J(bad)); }
eq('x from −3 to 4, y from −6 to 14: the scale a book uses', J([G.scaleFor([-3, 4], 8), G.scaleFor([-6, 14], 10)]), J([{ min: -3, max: 4, step: 1 }, { min: -6, max: 14, step: 2 }]));
eq('0.1, 0.2, 0.3 are written as they are', J(G.ticks({ min: 0, max: 0.3, step: 0.1 })), J([0, 0.1, 0.2, 0.3]));

/* polynomials he may plot: the curve is the polynomial, its roots and turning points are the ones algebra gives */
{ let bad = null, roots = 0, tops = 0; for (let i = 0; i < 4000 && !bad; i++) {
    const a = pick([1, -1, 2, -2, 0.5]), b = int(-6, 6), c = int(-10, 10), f = x => a * x * x + b * x + c, lo = int(-7, 0), n = int(3, 9), xs = Array.from({ length: n }, (_, k) => lo + k), S = G.smooth(shuffle(xs.map(x => [x, f(x)]))), hi = lo + n - 1;
    for (let k = 0; k < 6; k++) { const x = rnd(lo, hi); if (!near(G.yAt(S, x), f(x)) || !near(G.slope(S, x), 2 * a * x + b)) bad = ['not the parabola', a, b, c, x]; }
    const D = b * b - 4 * a * c, want = D < 0 ? [] : [...new Set([(-b - Math.sqrt(D)) / 2 / a, (-b + Math.sqrt(D)) / 2 / a])].filter(x => x >= lo - 1e-9 && x <= hi + 1e-9).sort((p, q) => p - q), got = G.xAt(S, 0); roots += got.length; if (got.length !== want.length || got.some((x, k) => !near(x, want[k], 1e-4))) bad = ['roots', a, b, c, lo, hi, got, want];
    const v = -b / 2 / a, t = G.turns(S), inside = v > lo + 0.01 && v < hi - 0.01; if (inside) { tops++; if (t.length !== 1 || !near(t[0].x, v, 1e-5) || !near(t[0].y, f(v), 1e-5) || t[0].top !== a < 0) bad = ['turning point', a, b, c, t, v]; } else if (t.length && (v <= lo || v >= hi)) bad = ['a turn that is not there', a, b, c, lo, hi, t];
  } check(`4,000 parabolas from their plotted points: the curve is the parabola, ${roots} roots by the formula, ${tops} turning points`, !bad && roots > 1500 && tops > 1500, J(bad)); }
{ let bad = null; for (let i = 0; i < 2000 && !bad; i++) { const k = [int(-9, 9), int(-9, 9), int(-4, 4), pick([1, -1, 2])], f = x => k[0] + x * (k[1] + x * (k[2] + x * k[3])), lo = int(-4, -1), n = int(5, 9), S = G.smooth(Array.from({ length: n }, (_, q) => [lo + q, f(lo + q)])); for (let q = 0; q < 8; q++) { const x = rnd(lo, lo + n - 1), e = Math.abs(G.yAt(S, x) - f(x)); if (e > 1e-6 * (1 + Math.abs(f(x)))) bad = [k, x, G.yAt(S, x), f(x)]; } } check('2,000 cubics: the curve is the cubic', !bad, J(bad)); }
{ let bad = null; for (let i = 0; i < 4000 && !bad; i++) { let x = 0; const p = Array.from({ length: int(2, 9) }, () => [x += rnd(0.3, 2), rnd(-10, 10)]), S = G.smooth(p), h = Math.max(...p.map(q => q[1])) - Math.min(...p.map(q => q[1]));
    for (const q of p) if (!near(G.yAt(S, q[0]), q[1])) bad = ['misses a point', p]; for (let k = 1; k < p.length - 1; k++) if (!near(G.slope(S, p[k][0] - 1e-7), G.slope(S, p[k][0] + 1e-7), 1e-3)) bad = ['a corner', p, k];
    const y = rnd(-9, 9), got = G.xAt(S, y); if (got.some(z => !near(G.yAt(S, z), y, 1e-5))) bad = ['read wrong', y]; let n = 0, was = null; for (let k = 0; k <= 4000; k++) { const v = G.yAt(S, p[0][0] + (x - p[0][0]) * k / 4000) - y; if (was !== null && was * v < 0) n++; was = v; } if (n > got.length) bad = ['one missed', y, n, got]; }
  check('4,000 sets of any points: the curve goes through each, has no corner, and every crossing of a line is found', !bad, J(bad)); }
eq('two different y at one x: no curve', G.smooth([[1, 2], [1, 3], [2, 4]]), null);
eq('the same point twice is one point', G.smooth([[1, 2], [1, 2], [2, 4]]).length, 1);
{ const c = G.smooth([-2, -1, 0, 1, 2, 3, 4].map(x => [x, x * x - 2 * x - 3])), d = G.straight([[-2, -1], [4, 5]]), m = G.meets(c, d); eq('y = x² − 2x − 3 and y = x + 1 meet at (−1, 0) and (4, 5)', J(m.map(p => p.map(v => +v.toFixed(6)))), J([[-1, 0], [4, 5]])); }
{ let bad = null; for (let i = 0; i < 2000 && !bad; i++) { const m = rnd(-5, 5), c = rnd(-9, 9), n = int(2, 10), p = Array.from({ length: n }, (_, k) => [k + rnd(0, 0.9), 0]).map(([x]) => [x, m * x + c + rnd(-1, 1)]), b = G.bestFit(p), E = (u, v) => p.reduce((s, [x, y]) => s + (y - u * x - v) ** 2, 0), e = E(b.m, b.c); if (!near(b.m * b.mean[0] + b.c, b.mean[1])) bad = 'mean'; for (const [u, v] of [[1e-3, 0], [-1e-3, 0], [0, 1e-3], [0, -1e-3]]) if (E(b.m + u, b.c + v) < e) bad = ['a nearer line', p]; } check('2,000 lines of best fit: through the mean, and no line beside it is nearer', !bad && G.bestFit([[1, 2], [1, 5]]) === null, J(bad)); }

/* equations as he writes them */
const Q = s => G.equation(row(s)), V = (s, x) => { const e = Q(s); return e.at ? e.at(x) : e; };
for (const [s, f] of [['y=2x+1', x => 2 * x + 1], ['y=x^{2}−3x+2', x => x * x - 3 * x + 2], ['x^{2}−4', x => x * x - 4], ['f(x)=x^{3}−x', x => x ** 3 - x], ['2x+3y=6', x => (6 - 2 * x) / 3], ['3y−x=0', x => x / 3], ['y−2=F[1|2](x−4)', x => 2 + (x - 4) / 2], ['x^{2}+y=4', x => 4 - x * x], ['y=F[1|x]', x => 1 / x], ['y=sin x', x => Math.sin(x * Math.PI / 180)], ['y=2cos x+1', x => 2 * Math.cos(x * Math.PI / 180) + 1], ['y=2^{x}', x => 2 ** x], ['y=5', () => 5], ['F[x|2]+F[y|3]=1', x => 3 - 1.5 * x], ['4=y', () => 4]]) {
  const e = Q(s); let ok = !!e.at; for (const x of [-3, -1.25, 0.5, 2, 7]) if (!ok || !near(e.at(x), f(x), 1e-7)) ok = false; check('equation ' + s, ok, J([e.error, V(s, 2), f(2)])); }
eq('y = 1 ÷ x has no value at 0', V('y=F[1|x]', 0), null); eq('x = 3 goes straight up', Q('x=3').up, 3); eq('2x − 5 = 0 too', Q('2x−5=0').up, 2.5);
for (const s of ['y^{2}=x', 'x^{2}+y^{2}=9', 'xy^{2}=4', 'y=ax+1', '3=4', '', 'y=', 'y=x=2', 'y=2x+', 'x^{2}=4']) { const e = Q(s); check(`${s || '(nothing)'}: a plain sentence, no graph [${e.error}]`, !!e.error && !e.at && e.up === undefined, J(e)); }
{ const R = (s, a, b, c, d) => G.plot(Q(s).at, a, b, c, d); eq('1 ÷ x is two curves, not joined through zero', R('y=F[1|x]', -4, 4, -5, 5).length, 2); eq('tan x from 0° to 360°: three', R('y=tan x', 0, 360, -5, 5).length, 3); eq('x³ is one, however steep', R('y=x^{3}', -5, 5, -10, 10).length, 1); eq('10x to the power 3 is one', R('y=(10x)^{3}', -5, 5, -10, 10).length, 1); eq('√x begins at 0', R('y=R[x]', -4, 4, 0, 2)[0][0][0], 0); }
eq('the table filled for him', J(G.tableFor(Q('y=x^{2}−1').at, [-2, 0, 3])), J([[-2, 3], [0, -1], [3, 8]]));
function pick(l) { return l[Math.floor(r() * l.length)]; } function shuffle(l) { return l.map(v => [r(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]); }
finish();
