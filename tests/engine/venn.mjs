/* Venn diagrams (spec tools.md DIA-05): what must be true, what cannot be, against counting every diagram there is; and sets in signs. */
import * as V from '../../engine/venn.js';
import { check, eq, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';
const r = rng(505), int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = l => l[int(0, l.length - 1)], J = JSON.stringify;
const fix = (n, g) => { const s = V.solve(n, g); return s.err ? 'cannot be: ' + s.err.ids : Object.fromEntries(V.masks(n).filter(m => s.parts[m].lo === s.parts[m].hi).map(m => [m, s.parts[m].lo])); };

eq('50 students, 30 maths, 25 physics, 10 neither: 15 do both', J(fix(2, { u: '50', a: '30', b: '25', 0: '10' })), J({ 0: 10, 1: 15, 2: 10, 3: 15 }));
eq('... with x in the middle: x is 15', J((s => [s.x, s.letter])(V.solve(2, { u: '50', 1: '30−x', 3: 'x', 2: '25−x', 0: '10' }))), J([{ lo: 15, hi: 15 }, 'x']));
eq('three sets, x in all of them: 95 = 155 − 60 + x, so x is 0', J((s => [s.x, s.fixed])(V.solve(3, { u: '100', a: '60', b: '45', c: '50', iab: '25', iac: '20', ibc: '15', 7: 'x', 0: '5' }))), J([{ lo: 0, hi: 0 }, true]));
eq('... the same with 12 in none cannot be', !!V.solve(3, { u: '100', a: '60', b: '45', c: '50', iab: '25', iac: '20', ibc: '15', 7: 'x', 0: '12' }).err, true);
eq('30 and 25 out of 40: at least 15 do both, at most 25', J(V.solve(2, { u: '40', a: '30', b: '25' }).parts[3]), J({ lo: 15, hi: 25 }));
eq('nothing given, nothing told', J(V.solve(3, {}).parts.u), J({ lo: 0, hi: null }));
eq('both more than one set: it names only the numbers that clash', J(V.solve(2, { u: '50', a: '30', 0: '10', 3: '31' }).err.ids.sort()), J(['3', 'a']));
eq('half a person is noticed', V.solve(2, { 1: 'x', 2: 'x', 3: '4', 0: '0', u: '9' }).half.length > 0, true);
eq('two letters are refused', V.solve(2, { 1: 'x', 2: 'y' }).err.text, 'One letter for the whole diagram');

/* the whole truth, by counting: every diagram of whole numbers up to a small total that agrees with what is given */
function brute(n, given, U) {
  const T = V.totals(n), all = { ...Object.fromEntries(V.masks(n).map(m => [m, [m]])), ...T }, N = 1 << n, c = {}, ids = Object.keys(given); for (const id of ids) c[id] = V.count(given[id]); const letter = ids.some(id => c[id].l), out = {}; let any = 0; const p = Array(N).fill(0);
  const test = x => { for (const id of ids) if (all[id].reduce((s, m) => s + p[m], 0) !== c[id].k + c[id].b * x) return false; return true; };
  const go = (m, rest) => { if (m === N) { if (rest) return; let ok = !letter && test(0); if (letter) for (let x = -20; x <= 40 && !ok; x++) ok = test(x); if (!ok) return; any++; for (const id in all) { const v = all[id].reduce((s, q) => s + p[q], 0), o = out[id] || (out[id] = { lo: v, hi: v }); o.lo = Math.min(o.lo, v); o.hi = Math.max(o.hi, v); } return; } for (let v = 0; v <= rest; v++) { p[m] = v; go(m + 1, rest - v); } }; go(0, U); return any ? out : null;
}
{
  let bad = 0, told = 0, cannot = 0, fixed = 0, loose = 0, first = '';
  for (let t = 0; t < 4000; t++) {
    const n = t % 3 ? 2 : 3, U = n === 2 ? int(3, 14) : int(3, 7), M = V.masks(n), true_ = M.map(() => 0); for (let k = 0; k < U; k++) true_[int(0, M.length - 1)]++; const T = { ...Object.fromEntries(M.map(m => [m, [m]])), ...V.totals(n) }, sum = id => T[id].reduce((s, m) => s + true_[m], 0);
    const x = int(0, 5), g = { u: String(U) }; const names = Object.keys(T).filter(i => i !== 'u'); for (let k = int(1, n === 2 ? 3 : 6); k--;) { const id = pick(names), v = sum(id) + (r() < .12 ? int(-2, 2) : 0); if (v < 0) continue; g[id] = r() < .3 ? (r() < .5 ? `${v + x}−x` : v >= x ? (v - x ? `x+${v - x}` : 'x') : String(v)) : String(v); }
    const s = V.solve(n, g), b = brute(n, g, U); if (!b) { cannot++; if (!s.err) { /* a diagram with halves in it is allowed by the sums; then every part told must say so */ loose++; if (V.masks(n).every(m => s.parts[m].lo === s.parts[m].hi) && !s.half.length) { bad++; first = first || J(g); } } continue; }
    if (s.err) { bad++; first = first || 'refused ' + J(g); continue; } for (const id in b) { const w = s.parts[id], q = V.span(s, id); told++; if (w.lo === w.hi) { fixed++; if (b[id].lo !== w.lo || b[id].hi !== w.lo) { bad++; first = first || `${id} ${J(w)} ${J(b[id])} ${J(g)}`; } } if (b[id].lo < q.lo || b[id].hi > q.hi) { bad++; first = first || `outside ${id} ${J(q)} ${J(b[id])} ${J(g)}`; } }
  }
  check(`4,000 made-up questions against every diagram there is: ${told} parts and totals, ${fixed} told, ${cannot} that cannot be (${loose} only with halves)`, !bad && fixed > 2000 && cannot > 150, first);
}
{
  let bad = 0, first = ''; for (let t = 0; t < 400; t++) { const n = pick([2, 3]), M = V.masks(n), p = M.map(() => +(r() * 0.3).toFixed(2)), g = {}; for (const m of M) g[m] = String(p[m]); const s = V.solve(n, g), T = V.totals(n); if (s.err) { bad++; continue; } for (const id in T) if (Math.abs(s.parts[id].lo - T[id].reduce((a, m) => a + p[m], 0)) > 1e-7) { bad++; first = first || id; } } check('400 diagrams of probabilities, every total added up', !bad, first);
  const t0 = performance.now(); for (let t = 0; t < 60; t++) V.solve(3, { a: String(int(10, 90)), u: '100', iab: 'x' }); const ms = (performance.now() - t0) / 60; check(`three sets with little given are worked out quickly (${ms.toFixed(1)} ms)`, ms < 60);
}
/* sets in signs, against looking at each part by itself */
for (const n of [2, 3]) { let bad = 0, longest = ''; const names = ['A', 'B', 'C']; for (let q = 0; q <= V.full(n); q++) { const w = V.setName(n, names, q), b = V.readSet(n, names, w); if (!w || b.r !== q) bad++; if (w.length > longest.length) longest = w; } check(`${n} sets: every one of the ${V.full(n) + 1} regions has a name that reads back as itself (longest ${longest})`, !bad); }
{
  const sign = d => { const k = r(); if (!d || k < .35) { const i = int(0, 2); return ['PQR'[i], m => !!(m >> i & 1)]; } if (k < .55) { const [t, f] = sign(d - 1); return [(t.length > 1 ? `(${t})` : t) + '′', m => !f(m)]; } const [a, f] = sign(d - 1), [b, g] = sign(d - 1), and = r() < .5, w = t => (t.length > 1 && !/^\([^()]*\)′?$|^.′$/.test(t) ? `(${t})` : t); return [w(a) + (and ? '∩' : '∪') + w(b), m => (and ? f(m) && g(m) : f(m) || g(m))]; };
  let bad = 0, first = ''; for (let t = 0; t < 3000; t++) { const [s, f] = sign(3), v = V.readSet(3, ['P', 'Q', 'R'], s), want = V.masks(3).reduce((o, m) => (f(m) ? o | 1 << m : o), 0); if (v.r !== want) { bad++; first = first || s + ' ' + J(v); } } check('3,000 sets in signs shade the parts they mean', !bad, first);
}
for (const [t, w] of [['A∩B∪C', /brackets/], ['A∩', /finished/], ['(A∪B', /open/], ['D', /no set D/], ['AB', /between/], ['A∪B)', /not opened/], ['', /finished/], ['∩A', /missing/], ['A∩7', /missing/]]) check(`“${t}” is answered in words`, w.test(V.readSet(3, ['A', 'B', 'C'], t).why || ''), J(V.readSet(3, ['A', 'B', 'C'], t)));
eq('n(A∩B′) reads as its set', V.readSet(2, ['A', 'B'], "n(A∩B')").r, 2);
for (const [t, w] of [['12', '12,0'], ['x', '0,1'], ['30−x', '30,-1'], ['2x+5', '5,2'], ['(x+2)', '2,1'], ['x−x', '0,0'], ['.5', '0.5,0']]) eq(`“${t}” as a count`, (c => [c.k, c.b].join())(V.count(t)), w);
for (const t of ['', '−', '30−', 'x+y', 'x²', '5 5', 'ax', '.', '2(x+1)', '1/2', 'A']) check(`“${t}” is not a count, and says why`, !!V.count(t).why);
finish();
