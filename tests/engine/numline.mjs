/* The number line's sums (spec tools.md DIA-05), against trying numbers one by one. */
import * as N from '../../engine/numline.js';
import { check, eq, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';
const r = rng(31), int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = l => l[int(0, l.length - 1)], num = t => (/^−?(\d+(\.\d+)?|\.\d+)$/.test(t) ? +t.replace('−', '-') : undefined), show = n => String(n).replace('-', '−'), rd = t => N.read(t, num), wr = t => N.write(rd(t).set, rd(t).x, show);
for (const [t, w] of [['x<3', 'x < 3'], ['3>x', 'x < 3'], ['−2≤x<5', '−2 ≤ x < 5'], ['5>x>=-2', '−2 ≤ x < 5'], ['x≤−1 or x>2', 'x ≤ −1 or x > 2'], ['x>1 and x<4', '1 < x < 4'], ['x>1, x>3', 'x > 3'], ['x≠2', 'x ≠ 2'], ['x=4', 'x = 4'], ['x<2 or x≥2', 'every value of x'], ['x<1 and x>2', 'no value of x'], ['x<2 or x>2', 'x ≠ 2'], ['p≥0.5', 'p ≥ 0.5'], ['x<1 or x=1', 'x ≤ 1'], ['x≥2 and x≤2', 'x = 2']]) eq(`${t}: ${w}`, wr(t), w);
for (const t of ['', 'x', 'x<', 'x<−', '−2<x<', 'x<3 or', 'x<3 or x', '3<']) check(`“${t}” waits: it is not finished`, rd(t).unfinished === true && !!rd(t).why, JSON.stringify(rd(t)));
for (const t of ['5<x<2', '1<x>3', 'x<3<5', '2<3', 'x<y', 'x<3 or y>5', '1<2<x<4', 'x<3 or x>5 and x<9', 'xy<3', '<3']) check(`“${t}” is refused in words: ${rd(t).why}`, !!rd(t).why && !rd(t).unfinished, JSON.stringify(rd(t)));
{
  let bad = 0, first = ''; const T = { '<': (a, b) => a < b, '>': (a, b) => a > b, '≤': (a, b) => a <= b, '≥': (a, b) => a >= b, '=': (a, b) => a === b, '≠': (a, b) => a !== b };
  const single = () => { const n = int(-5, 5), s = pick(Object.keys(T)); if (r() < .3) { const a = int(-5, 3), b = a + int(1, 4), p = pick('<≤'), q = pick('<≤'); return [`${show(a)}${p}x${q}${show(b)}`, x => T[p](a, x) && T[q](x, b)]; } return r() < .5 ? [`x${s}${show(n)}`, x => T[s](x, n)] : [`${show(n)}${s}x`, x => T[s](n, x)]; };
  for (let t = 0; t < 6000; t++) { const k = int(1, 3), op = pick(['or', 'and']), l = Array.from({ length: k }, single), s = l.map(q => q[0]).join(` ${op} `), f = x => (op === 'or' ? l.some(q => q[1](x)) : l.every(q => q[1](x))), g = rd(s); if (g.why) { bad++; first = first || s + g.why; continue; }
    const w = N.write(g.set, 'x', show), again = /value/.test(w) ? g : rd(w), out = N.outside(g.set); for (let x = -10; x <= 10; x += .25) if (N.holds(g.set, x) !== f(x) || N.holds(again.set, x) !== f(x) || N.holds(out, x) === f(x)) { bad++; first = first || `${s} at ${x}: ${w}`; break; }
    const h = N.wholes(g.set); if (h && h.list.join() !== Array.from({ length: 41 }, (_, i) => i - 20).filter(f).join()) { bad++; first = first || `${s}: ${h.list}`; } }
  check('6,000 inequalities, each tried at 81 numbers; written shortest, read back, and turned inside out', !bad, first);
}
finish();
