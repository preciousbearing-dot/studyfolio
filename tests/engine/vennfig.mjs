/* A Venn diagram as a figure (spec tools.md DIA-05): where everything stands, shading, changes, words, and damaged data. */
import * as F from '../../engine/vennfig.js';
import * as V from '../../engine/venn.js';
import * as FG from '../../engine/figure.js';
import { check, eq, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';
const r = rng(909), int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = l => l[int(0, l.length - 1)], J = JSON.stringify, set = (f, o) => Object.entries(o).reduce((g, [k, t]) => F.setText(g, k, t), f);
const all = [2, 3].flatMap(n => ['s', 'm', 'l'].map(size => F.make({ n, size })));

eq('a new one: A and B, nothing typed', J([F.make().names.slice(0, 2), F.make().v, F.make().sh]), J([['A', 'B'], {}, 0]));
for (const f of all) {
  const d = F.dims(f), out = d.c.some(c => c[0] - d.r < d.bx + 4 || c[0] + d.r > d.bx + d.bw - 4 || c[1] - d.r < d.by + 26 || c[1] + d.r > d.by + d.bh - (f.n === 3 ? 26 : 6)); check(`${f.n} sets, ${f.size}: the circles and names lie inside the box, the box on the paper`, !out && d.bx + d.bw <= F.W && d.name.every(q => q[1] - 18 > d.by && q[1] + 6 < d.by + d.bh), J([d.c, d.r, d.bh]));
  check('... every part is found where its number stands, and every name too', V.masks(f.n).every(m => F.hit(f, d.at[m][0], d.at[m][1]) === String(m)) && d.name.every((q, i) => F.hit(f, q[0], q[1] - 6) === 'abc'[i]) && F.hit(f, d.all[0] + 6, d.all[1] - 6) === 'u', J(V.masks(f.n).map(m => F.hit(f, d.at[m][0], d.at[m][1]))));
  /* a number two digits wide stands wholly inside its part */
  check('... a number of two digits lies wholly inside its part', V.masks(f.n).every(m => [[-10, -8], [10, -8], [-10, 8], [10, 8]].every(([a, b]) => F.hit(f, d.at[m][0] + a, d.at[m][1] + b) === String(m))));
}
{ /* shading against the parts themselves, at points picked anywhere */
  let bad = 0, strokes = 0; for (let t = 0; t < 400; t++) { const f = F.shade(pick(all), int(0, 255)), g = f.sh ? f : F.shade(f, 1), h = F.hatch(g); strokes += h.length; for (const [a, b] of h) for (const z of [.03, .5, .97]) { const x = a[0] + (b[0] - a[0]) * z, y = a[1] + (b[1] - a[1]) * z, d = F.dims(g), m = d.c.reduce((s, c, i) => (Math.hypot(x - c[0], y - c[1]) < d.r ? s | 1 << i : s), 0), edge = d.c.some(c => Math.abs(Math.hypot(x - c[0], y - c[1]) - d.r) < .1); if (!edge && !(g.sh >> m & 1) || !F.inside(g, x, y)) bad++; } }
  check(`400 shadings, ${strokes} strokes: every one inside what is shaded`, !bad && strokes > 5000, bad);
  let miss = 0; for (const f of all) for (const m of V.masks(f.n)) { const g = F.shade(f, 1 << m), d = F.dims(g), h = F.hatch(g), [x, y] = d.at[m], near = Math.min(...h.map(([a, b]) => { const s = (x + y - a[0] - a[1]) * Math.SQRT1_2, w = (x - y); return w >= a[0] - a[1] - 9 && w <= b[0] - b[1] + 9 ? Math.abs(s) : 99; })); if (near > 6) miss++; } check('... and no shaded part is left bare', !miss, miss);
  const f = F.shade(F.make(), 15), hole = [100, 100, 40, 25], h = F.hatch(f, 15, 8, [hole]); check('the writing is left clear', h.every(([a, b]) => { for (let z = .02; z < 1; z += .02) { const x = a[0] + (b[0] - a[0]) * z, y = a[1] + (b[1] - a[1]) * z; if (x > 100.1 && x < 139.9 && y > 100.1 && y < 124.9) return false; } return true; }));
}
const q = set(F.make(), { u: '50', a: '30', b: '25', 0: '10' });
eq('50, 30, 25, 10: the rest worked out', J(F.worked(q)), J({ 1: '15', 2: '10', 3: '15', oab: '40', one: '25' }));
eq('... and what the card says', F.say(q).text, 'Enough is given to find every part.');
const x = F.clean({ ...set(F.make(), { u: '50', 1: '30−x', 3: 'x', 2: '25−x', 0: '10' }), rest: true }); eq('with x: x = 15', F.say(x).text, 'x = 15. Every part is known.'); eq('... touched, 30−x is 15', F.say(x, '1').text, '30−x = 15.'); eq('... nothing is told before Show the rest', F.say(F.clean({ ...x, rest: false }), '3').text, 'Type to change it.');
const w = set(F.make(), { u: '40', a: '30', b: '25' }); eq('not enough: at least and at most', F.say(F.clean({ ...w, rest: true }), '3').text, 'At least 15, at most 25.');
eq('more in both than in one: said in words', F.trouble(set(F.make(), { a: '30', 3: '31' })).text, 'n(A) = 30 with A and B = 31 cannot both be true.');
eq('half a person', F.trouble(set(F.make(), { 1: 'x', 2: 'x', 3: '4', 0: '0', u: '9' })).text, 'That makes A only 2.5, not a whole number.');
check('a value less than nothing is refused in words', /cannot be\./.test(F.trouble(set(F.make(), { 1: '−3' })).text), F.trouble(set(F.make(), { 1: '−3' })).text);
eq('names of the parts', [1, 2, 3, 0].map(m => F.titleOf(q, String(m))).join('; '), 'A only; B only; A and B; Neither'); eq('... with three', [1, 3, 7, 0].map(m => F.titleOf(F.make({ n: 3 }), String(m))).join('; '), 'A only; A and B only; All three; None of them');
const nm = F.rename(q, 0, 'Maths'); eq('renamed, its totals follow', F.titleOf(nm, 'oab'), 'n(Maths∪B)'); eq('... the same name twice is refused', F.rename(nm, 1, 'Maths'), null); eq('... and so is a sign', !!F.nameWhy(q, 0, 'A∩'), true); eq('... words read in signs', V.readSet(2, ['Maths', 'B'], 'Maths∩B′').r, 2); eq('... AB is not a set', /between/.test(V.readSet(2, ['A', 'B'], 'AB').why), true);
const three = F.sets(q, 3); eq('two sets become three: totals kept, parts not', J(three.v), J({ u: '50', a: '30', b: '25' })); eq('... what was in both is n(A∩B)', J(F.sets(set(F.make(), { 3: '7' }), 3).v), J({ iab: '7' })); eq('... and back', J(F.sets(F.sets(set(F.make(), { 3: '7' }), 3), 2).v), J({ 3: '7' }));
eq('in words', F.write(F.shade(q, 2)), 'Venn diagram of A and B. n(ξ) = 50. n(A) = 30. n(B) = 25. Neither 10. A∩B′ is shaded.');
{ let id = 'u', n = 0; const g = F.make({ n: 3 }); while (id && n++ < 40) id = F.next(g, id); eq('Next goes once round the totals and the eight parts, then ends', n, 12); }
{ /* anything at all from a file */
  const junk = () => pick([null, 3, '', 'x', {}, [], NaN, -1, 1e9, 'A∩', '\\href{x}', '<b>', { 0: '5', u: '−', zz: '4' }, ['A', 'A', 'A'], [1, 2], true, { __proto__: null, toString: 'x' }]); let bad = 0, first = '';
  for (let t = 0; t < 20000; t++) { const o = { kind: 'venn' }; for (const k of ['n', 'names', 'v', 'sh', 'rest', 'size', 'lines']) if (r() < .7) o[k] = r() < .3 ? { n: 3, names: ['P', 'Q', 'R'], v: { 7: 'x', u: '40' }, sh: 9, rest: true, size: 'l', lines: 4 }[k] : junk(); let c; try { c = FG.clean(o); F.dims(c); F.write(c); F.say(c); F.hatch(c); if (J(FG.clean(JSON.parse(J(c)))) !== J(c) || c.lines < 6 || new Set(c.names).size < 3 || /[\\<]/.test(J(c.names) + J(c.v))) throw 1; } catch (e) { bad++; first = first || J(o) + e; } }
  check('20,000 damaged diagrams made whole, and whole ones left as they are', !bad, first); eq('the page’s own check keeps one unchanged', J(FG.clean(q)), J(q));
}
{ /* the totals under the drawing never leave the paper nor lie on each other */
  let bad = 0; for (let t = 0; t < 1500; t++) { let f = F.clean({ ...pick(all), names: pick([['A', 'B', 'C'], ['Mathematic', 'Chemistryy', 'Governmentx'.slice(0, 10)], ['Maths', 'P', 'Q']]) }); for (const id of F.under(f)) if (r() < .6) f = F.setText(f, id, pick(['5', '120', '30−x', '1000000+12x'])) || f; const c = F.dims(f).chips; for (const a of c) { if (a.x < 0 || a.x + a.w > F.W + .01 || a.y > F.dims(f).h) bad++; for (const b of c) if (a !== b && a.line === b.line && a.x < b.x + b.w && b.x < a.x + a.w) bad++; } } check('1,500 with other totals: all on the paper, none on another', !bad, bad);
}
finish();
