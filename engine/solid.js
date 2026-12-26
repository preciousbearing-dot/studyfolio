/* The sums of solids (spec tools.md DIA-06): from the lengths that are known, what is missing, the volume and the surfaces, each with
   its working as he would write it: the formula, the numbers put in, the answer. Exact (engine/exact.js) as long as it can be.
   A length is { t: as typed, v: { n, x } }. No drawing here. */
import { Bad, add as plus, neg, mul as times, div as over, root, rat, term, show } from './exact.js';

const safe = f => (...a) => { if (a.some(v => !v)) return null; try { const v = f(...a); return v && Number.isFinite(v.n) && v.n > 0 ? v : null; } catch (e) { if (e instanceof Bad) return null; throw e; } };
const N = (p, q = 1) => rat(BigInt(p), BigInt(q)), add = safe(plus), sub = safe((a, b) => plus(a, neg(b))), mul = safe((...a) => a.reduce(times)), div = safe(over), sq = a => mul(a, a), rt = safe(v => root(v, 2)), cb = safe(v => root(v, 3));
export const PIS = ['', '22/7', '3.142'], piOf = p => (p === '22/7' ? N(22, 7) : p === '3.142' ? N(3142, 1000) : term(1n, 1n, 1, 1));
/* q: its lengths, [id, the letter in the formulas, its name]. made: { id: ways to find it, each [what it needs, the formula, how the numbers go in, f(v, π)] };
   gives: what can be asked, [id, name, formula, numbers, f, power of the unit]. {r} is a length's number, p is π */
const V = 'Volume', S = 'Total surface', C = 'Curved surface';
export const SOLIDS = {
  cube: { name: 'Cube', q: [['a', 'a', 'Edge']], made: { a: [['V', '∛V', '∛{V}', v => cb(v.V)]] },
    gives: [['V', V, 'a^3', '{a}^3', v => mul(v.a, v.a, v.a), 3], ['S', S, '6a^2', '6×{a}^2', v => mul(N(6), sq(v.a)), 2], ['d', 'Long diagonal', 'a√3', '{a}×√3', v => mul(v.a, rt(N(3))), 1]] },
  cuboid: { name: 'Cuboid', q: [['l', 'l', 'Length'], ['b', 'b', 'Breadth'], ['h', 'h', 'Height']], made: { l: [['bhV', 'V/(bh)', '{V}/({b}×{h})', v => div(v.V, mul(v.b, v.h))]], b: [['lhV', 'V/(lh)', '{V}/({l}×{h})', v => div(v.V, mul(v.l, v.h))]], h: [['lbV', 'V/(lb)', '{V}/({l}×{b})', v => div(v.V, mul(v.l, v.b))]] },
    gives: [['V', V, 'lbh', '{l}×{b}×{h}', v => mul(v.l, v.b, v.h), 3], ['S', S, '2(lb+bh+lh)', '2({l}×{b}+{b}×{h}+{l}×{h})', v => mul(N(2), add(add(mul(v.l, v.b), mul(v.b, v.h)), mul(v.l, v.h))), 2], ['d', 'Long diagonal', '√(l^2+b^2+h^2)', '√({l}^2+{b}^2+{h}^2)', v => rt(add(add(sq(v.l), sq(v.b)), sq(v.h))), 1]] },
  cyl: { name: 'Cylinder', q: [['r', 'r', 'Radius'], ['h', 'h', 'Height']], made: { h: [['rV', 'V/(πr^2)', '{V}/(p×{r}^2)', (v, p) => div(v.V, mul(p, sq(v.r)))]], r: [['hV', '√(V/(πh))', '√({V}/(p×{h}))', (v, p) => rt(div(v.V, mul(p, v.h)))]] },
    gives: [['V', V, 'πr^2h', 'p×{r}^2×{h}', (v, p) => mul(p, sq(v.r), v.h), 3], ['C', C, '2πrh', '2×p×{r}×{h}', (v, p) => mul(N(2), p, v.r, v.h), 2], ['S', S, '2πr(r+h)', '2×p×{r}×({r}+{h})', (v, p) => mul(N(2), p, v.r, add(v.r, v.h)), 2], ['O', 'Open at one end', 'πr^2+2πrh', 'p×{r}^2+2×p×{r}×{h}', (v, p) => add(mul(p, sq(v.r)), mul(N(2), p, v.r, v.h)), 2]] },
  cone: { name: 'Cone', q: [['r', 'r', 'Radius'], ['h', 'h', 'Height'], ['s', 'l', 'Slant height']],
    made: { s: [['rh', '√(r^2+h^2)', '√({r}^2+{h}^2)', v => rt(add(sq(v.r), sq(v.h)))]], h: [['rs', '√(l^2-r^2)', '√({s}^2-{r}^2)', v => rt(sub(sq(v.s), sq(v.r)))], ['rV', '3V/(πr^2)', '(3×{V})/(p×{r}^2)', (v, p) => div(mul(N(3), v.V), mul(p, sq(v.r)))]], r: [['hs', '√(l^2-h^2)', '√({s}^2-{h}^2)', v => rt(sub(sq(v.s), sq(v.h)))], ['hV', '√(3V/(πh))', '√((3×{V})/(p×{h}))', (v, p) => rt(div(mul(N(3), v.V), mul(p, v.h)))]] },
    gives: [['V', V, '1/3πr^2h', '1/3×p×{r}^2×{h}', (v, p) => mul(N(1, 3), p, sq(v.r), v.h), 3], ['C', C, 'πrl', 'p×{r}×{s}', (v, p) => mul(p, v.r, v.s), 2], ['S', S, 'πr(r+l)', 'p×{r}×({r}+{s})', (v, p) => mul(p, v.r, add(v.r, v.s)), 2]] },
  pyr: { name: 'Pyramid', q: [['l', 'l', 'Length'], ['b', 'b', 'Breadth'], ['h', 'h', 'Height']], made: { l: [['bhV', '3V/(bh)', '(3×{V})/({b}×{h})', v => div(mul(N(3), v.V), mul(v.b, v.h))]], b: [['lhV', '3V/(lh)', '(3×{V})/({l}×{h})', v => div(mul(N(3), v.V), mul(v.l, v.h))]], h: [['lbV', '3V/(lb)', '(3×{V})/({l}×{b})', v => div(mul(N(3), v.V), mul(v.l, v.b))]] },
    gives: [['V', V, '1/3lbh', '1/3×{l}×{b}×{h}', v => mul(N(1, 3), v.l, v.b, v.h), 3], ['e', 'Slant edge', '√(h^2+(l/2)^2+(b/2)^2)', '√({h}^2+({l}/2)^2+({b}/2)^2)', v => rt(add(add(sq(v.h), sq(div(v.l, N(2)))), sq(div(v.b, N(2))))), 1],
      ['S', S, 'lb+l√(h^2+(b/2)^2)+b√(h^2+(l/2)^2)', '{l}×{b}+{l}×√({h}^2+({b}/2)^2)+{b}×√({h}^2+({l}/2)^2)', v => add(add(mul(v.l, v.b), mul(v.l, rt(add(sq(v.h), sq(div(v.b, N(2))))))), mul(v.b, rt(add(sq(v.h), sq(div(v.l, N(2))))))), 2]] },
  prism: { name: 'Triangular prism', q: [['b', 'b', 'Base'], ['h', 'h', 'Height'], ['l', 'l', 'Length']], made: { l: [['bhV', '2V/(bh)', '(2×{V})/({b}×{h})', v => div(mul(N(2), v.V), mul(v.b, v.h))]], h: [['blV', '2V/(bl)', '(2×{V})/({b}×{l})', v => div(mul(N(2), v.V), mul(v.b, v.l))]], b: [['hlV', '2V/(hl)', '(2×{V})/({h}×{l})', v => div(mul(N(2), v.V), mul(v.h, v.l))]] },
    gives: [['A', 'Area of the end', '1/2bh', '1/2×{b}×{h}', v => mul(N(1, 2), v.b, v.h), 2], ['V', V, '1/2bhl', '1/2×{b}×{h}×{l}', v => mul(N(1, 2), v.b, v.h, v.l), 3]] },
  sph: { name: 'Sphere', q: [['r', 'r', 'Radius']], made: { r: [['V', '∛(3V/(4π))', '∛((3×{V})/(4×p))', (v, p) => cb(div(mul(N(3), v.V), mul(N(4), p)))]] },
    gives: [['V', V, '4/3πr^3', '4/3×p×{r}^3', (v, p) => mul(N(4, 3), p, v.r, v.r, v.r), 3], ['S', 'Surface', '4πr^2', '4×p×{r}^2', (v, p) => mul(N(4), p, sq(v.r)), 2]] },
  hemi: { name: 'Hemisphere', q: [['r', 'r', 'Radius']], made: { r: [['V', '∛(3V/(2π))', '∛((3×{V})/(2×p))', (v, p) => cb(div(mul(N(3), v.V), mul(N(2), p)))]] },
    gives: [['V', V, '2/3πr^3', '2/3×p×{r}^3', (v, p) => mul(N(2, 3), p, v.r, v.r, v.r), 3], ['C', C, '2πr^2', '2×p×{r}^2', (v, p) => mul(N(2), p, sq(v.r)), 2], ['S', S, '3πr^2', '3×p×{r}^2', (v, p) => mul(N(3), p, sq(v.r)), 2]] },
  frus: { name: 'Frustum of a cone', q: [['R', 'R', 'Radius of the base'], ['r', 'r', 'Radius of the top'], ['h', 'h', 'Height']], made: { h: [['RrV', '3V/(π(R^2+Rr+r^2))', '(3×{V})/(p×({R}^2+{R}×{r}+{r}^2))', (v, p) => div(mul(N(3), v.V), mul(p, add(add(sq(v.R), mul(v.R, v.r)), sq(v.r))))]] },
    gives: [['V', V, '1/3πh(R^2+Rr+r^2)', '1/3×p×{h}×({R}^2+{R}×{r}+{r}^2)', (v, p) => mul(N(1, 3), p, v.h, add(add(sq(v.R), mul(v.R, v.r)), sq(v.r))), 3], ['s', 'Slant height', '√(h^2+(R-r)^2)', '√({h}^2+({R}-{r})^2)', v => rt(add(sq(v.h), sq(sub(v.R, v.r)))), 1], ['C', C, 'π(R+r)√(h^2+(R-r)^2)', 'p×({R}+{r})×√({h}^2+({R}-{r})^2)', (v, p) => mul(p, add(v.R, v.r), rt(add(sq(v.h), sq(sub(v.R, v.r))))), 2]] },
};
export const letterOf = (k, id) => (id === 'V' ? 'V' : (SOLIDS[k].q.find(q => q[0] === id) || [])[1]);
/* v: { id: { t, v } } of what he gave, the volume among it when he gave that → { v: all lengths known, how: { id: the way it was found }, why: what cannot be } */
export function complete(k, given, pi = '') {
  const K = SOLIDS[k], v = {}, how = {}, p = piOf(pi); for (const id in given) v[id] = given[id].v;
  if (k === 'cone' && v.r && v.h && v.s && Math.abs(Math.hypot(v.r.n, v.h.n) / v.s.n - 1) > 2e-3) return { v, how, why: 'These three do not fit: l² must be r² + h²' };
  if (k === 'cone' && v.s) for (const [id, w] of [['r', 'radius'], ['h', 'height']]) if (v[id] && v[id].n >= v.s.n) return { v, how, why: `The slant height must be longer than the ${w}` };
  if (k === 'frus' && v.R && v.r && v.r.n >= v.R.n) return { v, how, why: 'The top must be smaller than the base' };
  for (let go = true; go;) { go = false; for (const [id] of K.q) if (!v[id]) for (const [need, t, s, f] of K.made[id] || []) if ([...need].every(n => v[n]) && !(need.includes('V') && how.V)) { const w = f(v, p); if (w) { v[id] = w; how[id] = { t, s, need }; go = true; break; } } }
  /* he gave the volume and every length: they must agree */
  if (given.V && K.q.every(([id]) => given[id] && !how[id])) { const w = K.gives.find(g => g[0] === 'V')[4](v, p); if (w && Math.abs(w.n / v.V.n - 1) > 6e-3) return { v, how, why: 'The volume does not fit these lengths' }; }
  return { v, how, why: '' };
}
const uses = (s, f) => [...s.matchAll(/\{(\w)\}/g)].map(m => m[1]).filter((x, i, l) => l.indexOf(x) === i);
/* what can be worked out now, and what each still needs → [{ id, name, v, up: the unit's power, need: [ids], lines }] ; a line { t: typed maths } or
   { a: before the sign, v: the value, up } */
/* a length as it goes into a formula: as he typed it, or as it was found (5√3 whole, 12.21 rounded) */
const flat = l => l.map(n => (n.type === 'root' ? `√${n.rad.length > 1 ? `(${flat(n.rad)})` : flat(n.rad)}` : n.type === 'frac' ? `(${flat(n.num)})/(${flat(n.den)})` : n.v || '')).join('');
const inside = t => (/^[\d.]+$/.test(t) ? t : `(${t})`);
export function plain(v, dp = 2) { const s = show(v, dp), one = v.x && v.x.size === 1 && s.exact && !s.exact.some(n => n.sup || n.type === 'frac'); return flat(s.same ? s.approx : one ? s.exact : s.approx).replace('−', '-'); }
/* a value as nodes: { exact: nodes or null, near: nodes or null, same: what is rounded is all of it } */
export function answer(v, dp = 2) { const s = show(v, dp); return s.same ? { exact: s.approx, near: null } : { exact: v.x && v.x.size <= 2 ? s.exact : null, near: s.approx }; }
export function results(k, given, pi = '') {
  const K = SOLIDS[k], all = complete(k, given, pi), p = piOf(pi), P = pi || 'π'; if (all.why) return [];
  const put = s => s.replace(/\{(\w)\}/g, (m, id) => inside(all.how[id] ? plain(all.v[id], 4) : given[id].t)).replace(/p/g, P), way = (id, seen) => { const h = all.how[id]; if (!h || seen.has(id)) return []; seen.add(id); const L = letterOf(k, id); return [...[...h.need].flatMap(n => way(n, seen)), { t: `${L}=${h.t}` }, { t: `${L}=${put(h.s)}` }, { a: L, v: all.v[id], up: 1, dp: 4 }]; };
  const got = K.q.filter(([id]) => all.how[id]).map(([id, , name]) => ({ id, name, v: all.v[id], up: 1, need: [], lines: way(id, new Set()) }));
  return [...got, ...K.gives.filter(g => !(g[0] === 'V' && given.V)).map(([id, name, t, s, f, up]) => { const need = uses(s).filter(n => !all.v[n]), v = need.length ? null : f(all.v, p), L = id === 'e' || id === 'O' ? (id === 'e' ? 'e' : 'A') : id === 'C' || id === 'S' ? 'A' : id === 's' ? 'l' : id; const seen = new Set(); return { id, name, v, up, need, lines: v ? [...uses(s).flatMap(n => way(n, seen)), { t: `${L}=${t}` }, { t: `${L}=${put(s)}` }, { a: L, v, up }] : [] }; })];
}
