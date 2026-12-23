/* The number line as a figure (spec tools.md DIA-05): the scale it takes, ends placed, moved and turned, and damaged data. */
import * as F from '../../engine/nlinefig.js';
import * as N from '../../engine/numline.js';
import { check, eq, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';
const r = rng(77), int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = l => l[int(0, l.length - 1)], J = JSON.stringify, put = (t, f = F.make()) => { const s = F.read(t); return s.why ? s : F.setRow(f, 0, s.set, s.x); };
for (const [t, ax] of [['−2<x≤4', [-5, 5, 1]], ['x<3', [-5, 5, 1]], ['x=7', [-1, 8, 1]], ['x>100 or x<−40', [-60, 120, 20]], ['x<100000', [-1e4, 11e4, 1e4]], ['0.1<x<0.3', [-.05, .35, .05]], ['x≥1/3', [-5, 5, 1]], ['x≥2.5', [-5, 5, 1]], ['12≤x<20', [-2, 22, 2]], ['1995<x<2003', [1994, 2004, 1]], ['x>−√2', [-5, 5, 1]]]) eq(`${t}: from ${ax[0]} to ${ax[1]} in ${ax[2]}`, J(put(t).ax), J(ax));
eq('a number too long is said to be so', put('x<12345678901').why, '12345678901 is too long for the line');
{
  let bad = 0, first = ''; for (let t = 0; t < 8000; t++) { const k = pick([1, 1, 2, 5, 10, .5, .1, 100]), a = +(int(-30, 30) * k).toFixed(4), b = +(a + int(1, 30) * k).toFixed(4), sh = n => String(n).replace('-', '−'), txt = pick([`${sh(a)}<x≤${sh(b)}`, `x≥${sh(a)}`, `x<${sh(a)} or x>${sh(b)}`, `x=${sh(a)}`]), f = put(txt); if (f.why) { bad++; first = first || txt + f.why; continue; }
    const d = F.dims(f), v = f.rows[0].flatMap(p => [p.a, p.b]).filter(x => x !== null), n = d.ticks.filter(q => q.named); if (v.some(q => q <= f.ax[0] || q >= f.ax[1]) || (f.ax[1] - f.ax[0]) / f.ax[2] > 16.01 || n.length < 2 || n.some((q, i) => i && q.x - n[i - 1].x < 9.6 * F.show(q.v).length / 2 + 9.6 * F.show(n[i - 1].v).length / 2) || d.x1 > F.W - 4) { bad++; first = first || txt + J(f.ax); } }
  check('8,000 inequalities: every end inside the line, up to 16 steps, no number on another', !bad, first);
}
let f = put('−2<x≤4'); const d = F.dims(f); eq('an end under a finger', J(F.hit(f, d.to(4) + 5, d.y + 4)), J({ r: 0, i: 0, e: 'b' })); eq('a touch near 3 is 3', F.snap(f, d.to(3) + 6), 3);
eq('closed to open', F.inSigns(F.flip(f, 0, 0, 'b'), 0), '−2 < x < 4'); eq('... and back', J(F.flip(F.flip(f, 0, 0, 'b'), 0, 0, 'b')), J(f)); eq('x = 3 opened is x ≠ 3', F.inSigns(F.flip(put('x=3'), 0, 0, 'a'), 0), 'x ≠ 3'); eq('... closed again it is every number', F.inSigns(F.flip(put('x≠3'), 0, 0, 'b'), 0), 'every value of x');
eq('an end moved', F.inSigns(F.moveEnd(f, 0, 0, 'a', 0), 0), '0 < x ≤ 4'); eq('... not past the other', F.moveEnd(f, 0, 0, 'a', 5), null); eq('... nor onto it while one is open', F.moveEnd(f, 0, 0, 'a', 4), null);
f = F.addRow(f); f = F.setRow(f, 1, F.read('x≥1').set); eq('two rows: what both allow', F.together(f, 'and'), '1 ≤ x ≤ 4'); eq('... what either allows', F.together(f, 'or'), 'x > −2'); eq('the whole numbers', F.wholes(f, 0), '−1, 0, 1, 2, 3, 4'); eq('... do not end when it runs on', F.wholes(f, 1), null); eq('in words', F.write(f), 'Number line from −5 to 5, in steps of 1. −2 < x ≤ 4. x ≥ 1.');
eq('two pieces that meet become one', J(F.addPiece(put('x<1'), 0, { a: 1, ac: true, b: null, bc: false }).rows[0]), J([{ a: null, ac: false, b: null, bc: false }]));
{
  const junk = () => pick([null, 3, 'x', {}, [], NaN, -1, 1e12, [[]], [[{ a: 5, b: 2 }]], [[{ a: null, b: null, ac: true }]], [[{ a: 1, b: 3, ac: 1, bc: true }, { a: 2, b: 9 }], 4], [0, 1e6, 1], [5, 1, 1], [0, 10, 2], '<b>']); let bad = 0, first = '';
  for (let t = 0; t < 20000; t++) { const o = { kind: 'nline' }; for (const k of ['x', 'ax', 'rows', 'size', 'lines']) if (r() < .7) o[k] = junk(); try { const c = F.clean(o); F.dims(c); F.write(c); if (J(F.clean(JSON.parse(J(c)))) !== J(c) || c.lines < 2) throw 1; } catch (e) { bad++; first = first || J(o) + e; } } check('20,000 damaged lines made whole, and whole ones left as they are', !bad, first);
}
finish();
