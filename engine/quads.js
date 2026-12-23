/* Four-sided shapes (spec tools.md FIG-12): square, rectangle, parallelogram, rhombus, kite, trapezium and any quadrilateral. No page
   here; engine/figure.js holds what a figure is and calls this.
   A kind is a few numbers z that place its corners (at). Every value he gives, on a side, an angle, a diagonal or a height he added, is
   one equation on those numbers; they are solved together, so any values that settle the shape are enough, whichever they are. How many
   are still needed is how many of the numbers are left free. Exact answers are found apart from that (exactly): only from facts of the
   kind and exact steps, each checked against the numbers. */
import { EX } from './exact.js';

const RAD = Math.PI / 180, cos = d => Math.cos(d * RAD), sin = d => Math.sin(d * RAD);
const ALL = ['s0', 's1', 's2', 's3'], SEGS = [[0, 1], [1, 2], [2, 3], [3, 0]], ANGS = [[3, 0, 1], [0, 1, 2], [1, 2, 3], [2, 3, 0]], Q = { np: 4, quad: true, segs: SEGS, angs: ANGS };
const lean = ([a, b, B]) => { const x = a - b * cos(B), y = b * sin(B); return [[0, 0], [a, 0], [x, y], [x - a, y]]; };
/* g: the shape before he says anything; unit: how far each number may wander (L a length, else degrees); eq, eq2: sides with one tick and
   with two; same: sides that are one length; par: marked parallel; own: right angles that are always there */
export const QUADS = {
  square: { word: 'Square', ...Q, order: ['s0'], g: [5], unit: ['L'], at: ([a]) => [[0, 0], [a, 0], [a, a], [0, a]], eq: ALL, same: [ALL], own: ['a0', 'a1', 'a2', 'a3'] },
  rect: { word: 'Rectangle', ...Q, order: ['s0', 's1'], g: [7, 4, 90], unit: ['L', 'L', 0], at: ([a, b]) => [[0, 0], [a, 0], [a, b], [0, b]], same: [['s0', 's2'], ['s1', 's3']], own: ['a0', 'a1', 'a2', 'a3'] },
  para: { word: 'Parallelogram', ...Q, order: ['s0', 's1', 'a1'], g: [7, 4.4, 118], unit: ['L', 'L', 40], at: lean, same: [['s0', 's2'], ['s1', 's3']] },
  rhom: { word: 'Rhombus', ...Q, order: ['s0', 'a0'], g: [5, 62], unit: ['L', 40], at: ([a, A]) => lean([a, a, 180 - A]), eq: ALL, same: [ALL] },
  /* its first corner on top, B to the left */
  kite: { word: 'Kite', ...Q, order: ['s0', 's1', 'a1', 'a0', 'a2'], g: [3, 2.3, 5], unit: ['L', 'L', 'L'], at: ([w, p, q]) => [[0, q + p], [-w, q], [0, 0], [w, q]], eq: ['s0', 's3'], eq2: ['s1', 's2'], same: [['s0', 's3'], ['s1', 's2']] },
  /* AB and DC are the parallel sides */
  trap: { word: 'Trapezium', ...Q, order: ['s0', 's2', 's3', 's1', 'a0', 'a1'], g: [8, 2, 6.4, 3.8], unit: ['L', 'L', 'L', 'L'], at: ([a, x, y, h]) => [[0, 0], [a, 0], [y, h], [x, h]], par: ['s0', 's2'], same: [] },
  quad: { word: 'Quadrilateral', ...Q, order: ['s0', 'a1', 's1', 'a2', 's2', 's3', 'a0', 'a3'], g: [7, 6.1, 4.6, 1.3, 3.5], unit: ['L', 'L', 'L', 'L', 'L'], at: ([a, x, y, u, v]) => [[0, 0], [a, 0], [x, y], [u, v]], same: [] },
};
/* the two slanting sides of a trapezium are equal when he says it is isosceles (f.legs) */
export const sameOf = f => (f.legs ? [['s1', 's3']] : QUADS[f.kind].same);
export const defaultG = f => (f.legs ? [8, 1.8, 6.2, 3.8] : QUADS[f.kind].g);
/* the corners go round one way and every corner is less than 180° */
export function convex(P, S) { for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], c = P[(i + 2) % 4]; if (!((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 1e-7 * S * S)) return false; } return true; }
export const goodG = (f, g) => { const K = QUADS[f.kind]; return Array.isArray(g) && g.length === K.g.length && g.every((v, i) => Number.isFinite(v) && Math.abs(v) < 1e8 && (K.unit[i] === 'L' || v > 0 && v < 180)) && (v => v > 0 && convex(K.at(g), v))(Math.max(...g.map((x, i) => (K.unit[i] === 'L' ? Math.abs(x) : 0)))); };

/* ---------- the equations ---------- */
/* min |J d + r|, the shortest such d nearly: (JᵀJ + m) d = −Jᵀr */
function step(J, r, m) {
  const n = J[0].length, A = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => J.reduce((t, R) => t + R[i] * R[j], 0) + (i === j ? m : 0)), -J.reduce((t, R, k) => t + R[i] * r[k], 0)]);
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; if (!A[i][i]) return null; for (let k = 0; k < n; k++) if (k !== i) { const q = A[k][i] / A[i][i]; if (q) for (let j = i; j <= n; j++) A[k][j] -= q * A[i][j]; } }
  return A.map((R, i) => R[n] / R[i]);
}
const slope = (fn, z, u) => { const cols = z.map((v, i) => { const h = 1e-6 * u[i], a = z.slice(), b = z.slice(); a[i] += h; b[i] -= h; const p = fn(a), q = fn(b); return p.map((x, k) => (x - q[k]) / 2e-6); }); return cols[0].map((_, k) => cols.map(c => c[k])); };
const size = r => Math.sqrt(r.reduce((t, x) => t + x * x, 0));
/* from z down to where fn is least. -> { z, e } */
function settle(fn, z, u, rounds = 60) {
  let r = fn(z), e = size(r), m = 1e-3; if (!Number.isFinite(e)) return null;
  for (let i = 0; i < rounds && e > 1e-13; i++) {
    const J = slope(fn, z, u); let ok = false; if (J.some(R => R.some(x => !Number.isFinite(x)))) return null;
    for (let t = 0; t < 8 && !ok; t++) { const d = step(J, r, m), w = d && z.map((v, k) => v + Math.max(-0.6, Math.min(0.6, d[k])) * u[k]), q = w && fn(w), s = q ? size(q) : NaN; if (s < e) { ok = true; const gain = e - s; z = w; r = q; const far = gain < 1e-9 * e && e > 1e-9; e = s; m = Math.max(1e-10, m / 12); if (far) return { z, e }; } else m *= 8; }
    if (!ok) break;
  }
  return { z, e };
}
/* how many of the rows say something new, and which: the first ones count */
function rank(J) { const B = [], pick = []; J.forEach((R, k) => { const l0 = size(R); let v = R.slice(); for (let t = 0; t < 2; t++) for (const b of B) { const d = v.reduce((s, x, i) => s + x * b[i], 0); v = v.map((x, i) => x - d * b[i]); } const l = size(v); if (l > 1e-5 * Math.max(l0, 1e-3)) { B.push(v.map(x => x / l)); pick.push(k); } }); return pick; }
/* steady numbers for other places to start from, the same every time */
const DICE = [0.42, -0.71, 0.13, 0.88, -0.35, 0.64, -0.92, 0.27, -0.18, 0.55, -0.6, 0.97, 0.05, -0.47, 0.76, -0.83, 0.31, -0.09, 0.69, -0.52, 0.2, 0.93, -0.28, -0.97, 0.49, 0.8, -0.65, 0.11, -0.4, 0.58];

/* f's shape. o: { g: his numbers or none, given: [{ id, v, ang }], more(P): added points put into P, tol(v, ang), last: the part he is typing,
     measure(P, part), part(id) }
   -> { z, P: corners, need, sized, sols, settled(part), err: { set, on, is } } */
export function solveQuad(f, o) {
  const K = QUADS[f.kind], n = K.g.length, named = pts => { const P = Object.fromEntries(pts.map((p, i) => ['p' + i, p])); o.more(P); return P; };
  const G = goodG(f, o.g) ? o.g : defaultG(f), lens = o.given.filter(x => !x.ang), PG = named(K.at(G)), ratio = lens.map(x => x.v / o.measure(PG, o.part(x.id))).filter(x => x > 0 && Number.isFinite(x));
  const grow = ratio.length ? ratio.reduce((a, b) => a + b, 0) / ratio.length : 1, z0 = G.map((v, i) => (K.unit[i] === 'L' ? v * grow : v)), S = Math.max(...z0.map((v, i) => (K.unit[i] === 'L' ? Math.abs(v) : 0))), u = K.unit.map(x => (x === 'L' ? S : x || 1));
  /* a rectangle's third number is only kept for older notes */
  const n1 = K.unit.filter(x => x !== 0).length, full = z => (n1 < n ? [...z, ...G.slice(n1)] : z), at = z => K.at(full(z));
  const legs = f.legs ? [z => { const p = at(z); return (Math.hypot(p[1][0] - p[2][0], p[1][1] - p[2][1]) - Math.hypot(p[0][0] - p[3][0], p[0][1] - p[3][1])) / S; }] : [];
  const val = (z, x) => o.measure(named(at(z)), o.part(x.id)), eqs = list => z => { const P = named(at(z)); return [...legs.map(q => q(z)), ...list.map(x => { const m = o.measure(P, o.part(x.id)); return x.ang ? (m - x.v) * RAD : (m - x.v) / Math.max(x.v, S * 1e-3); })]; };
  const d0 = defaultG(f).map((v, i) => (K.unit[i] === 'L' ? v * S / Math.max(...defaultG(f).filter((_, j) => K.unit[j] === 'L').map(Math.abs)) : v)).slice(0, n1), s0 = z0.slice(0, n1), U = u.slice(0, n1), starts = [s0], want = n1 > 3 ? 26 : n1 > 1 ? 16 : 4; let dice = 11; const die = () => { dice = dice * 16807 % 2147483647; return dice / 1073741823.5 - 1; };
  for (let k = 0; starts.length < want && k < 400; k++) { const w = (k % 2 ? s0 : d0).map((v, j) => v + die() * U[j] * (U[j] === S ? 0.8 : 1.6)); if (convex(at(w), S / 40)) starts.push(w); }
  const fine = (z, list) => { const p = at(z); return convex(p, S) && list.every(x => Math.abs(val(z, x) - x.v) <= o.tol(x.v, x.ang)) && (!legs.length || Math.abs(legs[0](z)) < 1e-6); };
  /* a way to have these values, nearest to the shape as it stands. When there are more than enough, the first ones that settle it are kept
     to exactly and the rest only have to agree with them: he may have rounded. pick: which say something new, counted a little to the
     side of the answer, where nothing happens to line up */
  const way = list => {
    if (!list.length && !legs.length) return { z: s0, pick: [], base: [] }; const fn = eqs(list);
    for (const s of starts) {
      const r = settle(fn, s, U); if (!r || !fine(r.z, list)) continue; const near_ = settle(fn, r.z.map((v, i) => v + DICE[i + 3] * U[i] * 0.02), U), pick = rank(slope(fn, near_ && fine(near_.z, list) ? near_.z : r.z, U));
      const base = pick.filter(k => k >= legs.length).map(k => list[k - legs.length]); if (base.length === list.length) return { z: r.z, pick, base };
      const q = settle(eqs(base), r.z, U); if (q && q.e < 1e-9 && fine(q.z, list)) return { z: q.z, pick, base };
    }
    return null;
  };
  const list = o.given, w0 = way(list); if (!w0) return { ...told(), z: G, P: named(K.at(G)), scale: S };
  const { z, pick, base } = w0, free = n1 - pick.length, sized = lens.length > 0, sols = [z], some = [];
  if (free === 0) for (const s of starts.slice(1)) { const r = settle(eqs(base), s, U); if (r && r.e < 1e-9 && fine(r.z, list) && !sols.some(w => w.every((v, i) => Math.abs(v - r.z[i]) < 1e-5 * U[i]))) sols.push(r.z); }
  /* not settled yet: other shapes that have these values too, so that a part is said to be known only when it is the same in all of them */
  else for (const s of starts.slice(1, 13)) { const r = base.length || legs.length ? settle(eqs(base), s, U) : { z: s, e: 0 }; if (r && r.e < 1e-9 && fine(r.z, list)) some.push(named(at(r.z))); }
  const settled = p => { const m = P => o.measure(P, p), l = free ? some : sols.slice(1).map(w => named(at(w))), v = m(named(at(z))); return free && l.length < 2 ? false : l.every(P => Math.abs(m(P) - v) < 1e-6 * (p.t === 'ang' ? 1 : S)); };
  return { z: full(z), P: named(at(z)), others: sols.slice(1).map(w => named(at(w))), free, sized, settled };

  /* which values cannot stand together, the fewest that already clash; on: the one said to be wrong, is: what the others make it */
  function told() {
    let set = list.slice().sort((a, b) => (a.id === o.last) - (b.id === o.last)); for (const x of set.slice()) { const rest = set.filter(y => y !== x); if (!way(rest)) set = rest; }
    const on = set[set.length - 1], rest = set.slice(0, -1), r = rest.length || set.length === 1 ? solveQuad(f, { ...o, given: rest, last: null }) : null, p = o.part(on.id);
    return { err: { set: set.map(x => x.id), on: on.id, is: r && !r.err && r.settled(p) && (r.sized || p.t === 'ang') ? o.measure(r.P, p) : null }, settled: () => false, others: [], free: 0 };
  }
}
/* the numbers that place the corners as a finger has them: corner i goes to q, the rest stay as the kind allows. P: the corners now */
export function pull(f, P, i, q) {
  const [a, b, c, d] = P.map((p, k) => (k === i ? q : p)), S = Math.max(...P.map(p => Math.hypot(p[0] - P[0][0], p[1] - P[0][1]))), low = S * 0.1, h0 = P[2][1] - P[0][1], deg = (v, w) => Math.atan2(w[1] - v[1], w[0] - v[0]) / RAD, most = v => Math.max(12, Math.min(168, v)), w = Math.max(low, b[0] - a[0]), up = p => Math.max(low, p[1] - P[0][1]); let g = null;
  if (f.kind === 'rect') g = [i < 2 ? w : i === 2 ? Math.max(low, c[0] - P[0][0]) : P[1][0] - P[0][0], i < 2 ? h0 : up(q), 90];
  if (f.kind === 'para') { const v = i === 3 ? [d[0] - P[0][0], up(d)] : i === 2 ? [c[0] - P[1][0], up(c)] : [P[3][0] - P[0][0], h0], A = most(deg([0, 0], v)); g = [i < 2 ? w : P[1][0] - P[0][0], Math.hypot(...v), 180 - A]; }
  if (f.kind === 'rhom') g = i > 1 ? [P[1][0] - P[0][0], most(deg(i === 3 ? P[0] : P[1], [q[0], P[0][1] + up(q)]))] : [w, most(Math.asin(Math.min(1, h0 / w)) / RAD * (P[3][0] < P[0][0] ? -1 : 1) + (P[3][0] < P[0][0] ? 180 : 0))];
  if (f.kind === 'kite') { const y = i === 1 || i === 3 ? Math.max(P[2][1] + low, Math.min(P[0][1] - low, q[1])) : P[1][1], x = i === 1 ? -q[0] : i === 3 ? q[0] : P[3][0]; g = [Math.max(low, x), Math.max(low, a[1] - y), Math.max(low, y - c[1])]; }
  if (f.kind === 'trap' || f.kind === 'quad') { const B = i < 2 ? [Math.max(a[0] + low, b[0]), P[1][1]] : b, A = [a[0], P[0][1]], put = p => [p[0] - A[0], Math.max(low, p[1] - A[1])], C = put(c), D = put(d); g = f.kind === 'quad' ? [B[0] - A[0], ...C, ...D] : [B[0] - A[0], D[0], C[0], i > 1 ? up(q) : h0]; if (f.legs) { if (i === 3) g[2] = g[0] - g[1]; else if (i === 2) g[1] = g[0] - g[2]; else { const t = (g[2] - g[1]) / 2; g[1] = g[0] / 2 - t; g[2] = g[0] / 2 + t; } } }
  return g && goodG(f, g) ? g : null;
}

/* ---------- exact answers ---------- */
const { of, add, sub, mul, div, root } = EX, half = of(180), sq = v => mul(v, v);
const near = (v, n) => (v && v.x && Math.abs(v.n - n) <= 1e-7 * Math.max(1, Math.abs(n)) ? v : null);
/* P: the points, exact(id): a value he gave as an exact number, parts: the figure's sides, angles and added parts, grow: the triangle rules of
   figure.js. Every line has a direction; an angle is the difference of two of them, so parallel lines, corners that make a straight line and
   the angles of any shape in it are all the same kind of equation. -> { ang(a, v, b), len(a, b), P: exact places, sure(id) } */
export function exactly(f, N, parts, exact, grow, done) {
  const p = Object.fromEntries(['p0', 'p1', 'p2', 'p3'].map(i => [i, N[i]])), k = f.kind, x = (a, b, c, d) => { const v = [b[0] - a[0], b[1] - a[1]], w = [d[0] - c[0], d[1] - c[1]], z = v[0] * w[1] - v[1] * w[0], t = ((c[0] - a[0]) * w[1] - (c[1] - a[1]) * w[0]) / z; return [a[0] + t * v[0], a[1] + t * v[1]]; }, at = { ...p, E: x(p.p0, p.p2, p.p1, p.p3) };
  const lines = [['p0', 'p1'], ['p1', 'p2'], ['p2', 'p3'], ['p3', 'p0'], ['p0', 'p2', 'E'], ['p1', 'p3', 'E']], S = Math.max(...Object.values(p).map(q => Math.hypot(q[0] - p.p0[0], q[1] - p.p0[1]))), D = (a, b) => Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]);
  /* a trapezium: CB moved along to start at D makes a triangle of the two slanting sides */
  if (k === 'trap') { at.F = [p.p3[0] + p.p1[0] - p.p2[0], p.p3[1] + p.p1[1] - p.p2[1]]; if (D('F', 'p0') > 1e-6 * S) { lines[0].push('F'); lines.push(['p3', 'F']); } else delete at.F; }
  const facts = [], feet = parts.filter(m => m.t === 'pt' && m.by && m.by[0] === 'foot' && m.by.slice(1).every(i => p[i])).slice(0, 3);
  for (const m of feet) { const [, a, b, c] = m.by, l = lines.find(q => q.includes(b) && q.includes(c)); at[m.id] = N[m.id]; if (['p0', 'p1', 'p2', 'p3'].some(i => D(i, m.id) < 1e-6 * S)) { delete at[m.id]; continue; } l.push(m.id); lines.push([a, m.id]); facts.push([lines.length - 1, lines.indexOf(l), 90]); }
  const dir = lines.map(([a, b]) => Math.atan2(at[b][1] - at[a][1], at[b][0] - at[a][0]) / RAD), lineOf = (a, b) => lines.findIndex(q => q.includes(a) && q.includes(b));
  /* Σ c θ = const, kept solved: rows { c: numbers by line, v: exact } with a leading line each */
  const rows = [], row = (c, v) => { const r = { c: c.slice(), v }; for (const q of rows) { const m = r.c[q.k]; if (m) { r.c = r.c.map((y, i) => y - m * q.c[i]); r.v = sub(r.v, mul(of2(m), q.v)); } } return r; }, of2 = m => { for (let d = 1; d <= 48; d++) if (Math.abs(m * d - Math.round(m * d)) < 1e-9) { const w = div(of(String(Math.abs(Math.round(m * d)))), of(String(d))); return m < 0 ? EX.neg(w) : w; } return null; };
  const put = (c, v) => { const r = row(c, v); if (!r.v) return false; const i = r.c.findIndex(y => Math.abs(y) > 1e-9); if (i < 0) return false; const m = r.c[i]; r.c = r.c.map(y => (Math.abs(y) < 1e-12 ? 0 : y / m)); r.v = div(r.v, of2(m)); r.k = i; if (!r.v) return false; for (const q of rows) { const w = q.c[i]; if (w) { q.c = q.c.map((y, j) => y - w * r.c[j]); q.v = sub(q.v, mul(of2(w), r.v)); } } rows.push(r); return true; };
  const zero = () => lines.map(() => 0), form = (...t) => { const c = zero(); for (const [i, m] of t) c[i] += m; return c; }, now = c => c.reduce((s, m, i) => s + m * dir[i], 0);
  /* a fact known up to half turns: which one is read off the drawing */
  const fact = (c, v) => put(c, add(v, mul(half, of2(Math.round((now(c) - v.n) / 180)))));
  { const t = dir[0]; for (let i = 0; i < dir.length; i++) dir[i] -= t; put(form([0, 1]), of('0')); }
  const same = (i, j) => fact(form([i, 1], [j, -1]), of('0')), square_ = (i, j) => fact(form([i, 1], [j, -1]), of('90')), mirror = (i, j, m) => fact(form([i, 1], [j, 1], [m, -2]), of('0'));
  if (['square', 'rect', 'para', 'rhom', 'trap'].includes(k)) same(0, 2); if (['square', 'rect', 'para', 'rhom'].includes(k)) same(1, 3); if (['square', 'rect'].includes(k)) square_(0, 1);
  if (['square', 'rhom', 'kite'].includes(k)) { square_(4, 5); mirror(0, 3, 4); mirror(1, 2, 4); } if (k === 'rect') mirror(4, 5, 0); if (f.legs) { mirror(1, 3, 0); mirror(4, 5, 0); } if (at.F) same(lines.findIndex(q => q[0] === 'p3' && q[1] === 'F'), 1);
  for (const [i, j] of facts) square_(i, j);
  /* an angle from a to b at v as a sum of directions: ±(θ1 − θ2) + a number of half turns */
  const angle = (a, v, b) => { const i = lineOf(v, a), j = lineOf(v, b); if (i < 0 || j < 0 || i === j) return null; const u1 = Math.atan2(at[a][1] - at[v][1], at[a][0] - at[v][0]), u2 = Math.atan2(at[b][1] - at[v][1], at[b][0] - at[v][0]), n = Math.abs(((u1 - u2) / RAD + 540) % 360 - 180), t = dir[i] - dir[j]; for (const s of [1, -1]) { const h = (n - s * t) / 180; if (Math.abs(h - Math.round(h)) < 1e-6) return { c: form([i, s], [j, -s]), h: Math.round(h), n }; } return null; };
  const ang = (a, v, b) => { const q = angle(a, v, b); if (!q) return null; const r = row(q.c, of('0')); if (!r.v || r.c.some(y => Math.abs(y) > 1e-9)) return null; return near(add(EX.neg(r.v), mul(half, of2(q.h))), q.n); };
  const angIs = (a, v, b, w) => { const q = angle(a, v, b); if (!q || !near(w, q.n) || ang(a, v, b)) return false; return put(q.c, sub(w, mul(half, of2(q.h)))); };
  /* lengths; those that are one length by the kind's nature are one entry */
  const key = (a, b) => (a < b ? a + b : b + a), alias = new Map(), tie = l => l.forEach(q => alias.set(key(...q), key(...l[0]))), L = {}, side = i => ['p' + i, 'p' + (i + 1) % 4], name = (a, b) => alias.get(key(a, b)) || key(a, b);
  for (const g of sameOf(f)) tie(g.map(s => side(+s[1])));
  if (['square', 'rect'].includes(k)) { tie([['p0', 'p2'], ['p1', 'p3']]); tie([['p0', 'E'], ['p1', 'E'], ['p2', 'E'], ['p3', 'E']]); } else if (['para', 'rhom'].includes(k)) { tie([['p0', 'E'], ['p2', 'E']]); tie([['p1', 'E'], ['p3', 'E']]); } else if (k === 'kite') tie([['p1', 'E'], ['p3', 'E']]);
  if (f.legs) { tie([['p0', 'p2'], ['p1', 'p3']]); tie([['p0', 'E'], ['p1', 'E']]); tie([['p2', 'E'], ['p3', 'E']]); } if (at.F) { if (f.legs) alias.set(key('p3', 'F'), name('p1', 'p2')); else tie([['p1', 'p2'], ['p3', 'F']]); tie([['p2', 'p3'], ['p1', 'F']]); }
  const len = (a, b) => L[name(a, b)] || null, lenIs = (a, b, w) => { if (!done || len(a, b) || !near(w, D(a, b))) return false; L[name(a, b)] = w; return true; };
  /* what he gave, on parts between points that are here; a point he made where the diagonals cross, or half way along one, is the same point */
  const who = i => (at[i] ? i : (q => (q && Math.hypot(q[0] - at.E[0], q[1] - at.E[1]) < 1e-9 * S && !['p0', 'p1', 'p2', 'p3'].includes(i) ? 'E' : null))(N[i]));
  for (const m of parts) { const v = (m.t === 'seg' || m.t === 'ang') && exact(m.id); if (!v) continue; const q = m.of.map(who); if (q.some(i => !i)) continue; if (m.t === 'seg') { if (lineOf(...q) >= 0) lenIs(...q, v); } else angIs(...q, v); }
  /* round and round: lengths along a line, then every triangle, till nothing new comes */
  const ids = Object.keys(at), two = of('2'), tri = []; for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) for (let c = b + 1; c < ids.length; c++) { const t = [ids[a], ids[b], ids[c]], l = [lineOf(t[0], t[1]), lineOf(t[1], t[2]), lineOf(t[2], t[0])]; if (l.every(i => i >= 0) && !(l[0] === l[1])) tri.push(t); }
  for (let go = true, n = 0; go && n < 12; n++) {
    go = false;
    for (const l of lines) for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) for (let c = b + 1; c < l.length; c++) { const [d, m, e] = [[l[a], l[b]], [l[b], l[c]], [l[a], l[c]]].sort((v, w) => D(...v) - D(...w)), [s1, s2, s3] = [len(...d), len(...m), len(...e)]; if (s1 && s2 && !s3) go = lenIs(...e, add(s1, s2)) || go; else if (s3 && s1 && !s2) go = lenIs(...m, sub(s3, s1)) || go; else if (s3 && s2 && !s1) go = lenIs(...d, sub(s3, s2)) || go; else if (s3 && !s1 && !s2 && name(...d) === name(...m)) go = lenIs(...d, div(s3, two)) || go; else if (s1 && !s3 && name(...d) === name(...m)) go = lenIs(...e, mul(s1, two)) || go; }
    for (const [a, b, c] of tri) {
      const E = {}, r = { AB: D(a, b), BC: D(b, c), CA: D(c, a), A: angle(b, a, c).n, B: angle(a, b, c).n, C: angle(b, c, a).n }, had = {}, get = (q, v) => { if (v) { E[q] = v; had[q] = true; } };
      get('AB', len(a, b)); get('BC', len(b, c)); get('CA', len(c, a)); get('A', ang(b, a, c)); get('B', ang(a, b, c)); get('C', ang(b, c, a)); const had_ = Object.keys(had).length; if (had_ < 2 || had_ > 5) continue;
      /* two sides that are one length: the angles across from them are equal */
      for (const [s, t, v, w] of [['AB', 'CA', 'C', 'B'], ['AB', 'BC', 'C', 'A'], ['BC', 'CA', 'A', 'B']]) if (E[s] && E[t] && sub(E[s], E[t]).n === 0 && !E[v]) { const o = ['A', 'B', 'C'].find(y => y !== v && y !== w); if (E[o]) { const z = near(div(sub(half, E[o]), two), r[v]); if (z) E[v] = E[w] = z; } }
      grow(E, {}, (q, v) => { const w = near(v, r[q]); if (w && !E[q]) { E[q] = w; return true; } return false; });
      if (E.AB && !had.AB) go = lenIs(a, b, E.AB) || go; if (E.BC && !had.BC) go = lenIs(b, c, E.BC) || go; if (E.CA && !had.CA) go = lenIs(c, a, E.CA) || go; if (E.A && !had.A) go = angIs(b, a, c, E.A) || go; if (E.B && !had.B) go = angIs(a, b, c, E.B) || go; if (E.C && !had.C) go = angIs(b, c, a, E.C) || go;
    }
  }
  /* exact places: the first two corners with a known distance, then each corner from two that stand */
  const O = {}; if (done) {
    const c4 = ids, F = c4.flatMap((a, i) => c4.slice(i + 1).map(b => [a, b])).find(([a, b]) => lineOf(a, b) >= 0 && len(a, b));
    if (F) {
      const [a, b] = F; O[a] = [of('0'), of('0')]; O[b] = [len(a, b), of('0')]; const t = Math.atan2(at[b][1] - at[a][1], at[b][0] - at[a][0]), turn = q => { const v = [at[q][0] - at[a][0], at[q][1] - at[a][1]]; return [v[0] * Math.cos(t) + v[1] * Math.sin(t), v[1] * Math.cos(t) - v[0] * Math.sin(t)]; }, M = Object.fromEntries(ids.map(i => [i, turn(i)]));
      const long = (i, j) => len(i, j) || (O[i] && O[j] ? root(add(sq(sub(O[i][0], O[j][0])), sq(sub(O[i][1], O[j][1])))) : null);
      for (let go = true, n = 0; go && n < 8; n++) { go = false; for (const q of ids) { if (O[q]) continue; pair: for (const i of ids) { if (!O[i]) continue; for (const j of ids) {
        if (i === j || !O[j]) continue; const d = long(i, j), r = long(i, q); if (!d || !d.x || !r || !r.x) continue; const on = lineOf(i, j) >= 0 && lineOf(i, j) === lineOf(i, q); let c = null;
        const w = angle(q, i, j), e = long(j, q), y = w && ang(q, i, j); if (on) c = of(D(j, q) < Math.max(D(i, j), D(i, q)) ? '1' : '-1'), c = c || EX.neg(of('1')); else { c = y && EX.cos(y); if (!c || !c.x) c = e && e.x ? div(sub(add(sq(d), sq(r)), sq(e)), mul(two, mul(d, r))) : null; } if (!c || !c.x) continue;
        const s = on ? of('0') : root(sub(of('1'), sq(c))); if (!s || !s.x) continue; const h = (M[j][0] - M[i][0]) * (M[q][1] - M[i][1]) - (M[j][1] - M[i][1]) * (M[q][0] - M[i][0]) < 0 ? EX.neg(s) : s, vx = div(sub(O[j][0], O[i][0]), d), vy = div(sub(O[j][1], O[i][1]), d); if (!vx || !vy) continue;
        const X1 = add(O[i][0], mul(r, sub(mul(c, vx), mul(h, vy)))), Y1 = add(O[i][1], mul(r, add(mul(c, vy), mul(h, vx)))), ok = (v, n0) => v && v.x && Math.abs(v.n - n0) < 1e-7 * S; if (ok(X1, M[q][0]) && ok(Y1, M[q][1])) { O[q] = [X1, Y1]; go = true; break pair; }
      } } } }
    }
  }
  return { P: Object.fromEntries(['p0', 'p1', 'p2', 'p3'].filter(i => O[i]).map(i => [i, O[i]])), len: (a, b) => { const q = [who(a), who(b)]; return q[0] && q[1] && lineOf(...q) >= 0 ? len(...q) : null; }, ang: (a, v, b) => { const q = [who(a), who(v), who(b)]; return q.every(Boolean) && new Set(q).size === 3 ? ang(...q) : null; } };
}
