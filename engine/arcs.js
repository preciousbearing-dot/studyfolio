/* Points on a circle (spec tools.md DIA-03). The unknowns are the arcs between the points, going round against the clock and
   adding up to 360°. Every angle a school question asks for is then a plain sum of arcs: at the centre the whole arc, at the
   circle half of the arc it stands on, between tangent and chord half of the arc cut off, where two tangents meet 180° less the
   arc. So a few linear equations hold every circle theorem, and a value is worked out only when they settle it. A theorem is named
   from how the figure is made, never from how a drawing looks. No screen here. y up, angles in degrees, point 0 is the centre. */
const RAD = Math.PI / 180, TOL = 0.06, E9 = 1e-9;
const T = {
  centre: 'The angle at the centre is twice the angle at the circle.', same: 'Angles in the same segment are equal.', semi: 'The angle in a semicircle is 90°.', cyc: 'Opposite angles of a cyclic quadrilateral add up to 180°.',
  alt: 'The angle between tangent and chord equals the angle in the alternate segment.', tan: 'A tangent meets the radius at 90°.', tans: 'In the four-sided figure of two tangents and two radii, the angles at the centre and outside add up to 180°.', sum: 'The angles of a triangle add up to 180°.', line: 'Angles on a straight line add up to 180°.', eq: 'Tangents from the same point are equal.',
};
/* on: how many points stand on the circle (p1 to pn, in order round it); g: the arcs it starts with; at: where the first point stands,
   from the arcs; segs and angs as in figure.js; form: each angle as [a number, a share of every arc]; len: each side as
   'r' radius, 'd' diameter, ['c', i, j] the chord over the arcs from point i to point j, ['t', i] the tangent over half of arc i */
export const ON = {
  cen: { word: 'Angle at the centre', np: 4, on: 3, g: [100, 125, 135], at: u => 270 - u[0] / 2, segs: [[1, 0], [2, 0], [1, 3], [2, 3]], angs: [[1, 3, 2], [1, 0, 2]], form: [[0, .5, 0, 0], [0, 1, 0, 0]], len: ['r', 'r', ['c', 3, 1], ['c', 2, 3]], order: ['a0', 'a1'], why: [[['a0', 'a1'], 'centre']] },
  same: { word: 'Same segment', np: 5, on: 4, g: [110, 80, 85, 85], at: u => 270 - u[0] / 2, segs: [[1, 3], [2, 3], [1, 4], [2, 4]], angs: [[1, 3, 2], [1, 4, 2], [3, 1, 4], [3, 2, 4]], form: [[0, .5, 0, 0, 0], [0, .5, 0, 0, 0], [0, 0, 0, .5, 0], [0, 0, 0, .5, 0]], len: [['c', 1, 3], ['c', 2, 3], ['c', 4, 1], ['c', 2, 4]], order: ['a0', 'a1', 'a2', 'a3'], why: [[['a0', 'a1'], 'same'], [['a2', 'a3'], 'same']] },
  semi: { word: 'Angle in a semicircle', np: 4, on: 3, g: [180, 70, 110], fixed: [[180, 1, 0, 0]], at: () => 180, segs: [[1, 2], [2, 3], [3, 1]], angs: [[1, 3, 2], [3, 1, 2], [1, 2, 3]], form: [[0, .5, 0, 0], [0, 0, .5, 0], [0, 0, 0, .5]], len: ['d', ['c', 2, 3], ['c', 3, 1]], order: ['a1', 'a2', 's0', 's1', 's2'], own: ['a0'], why: [[['a0'], 'semi'], [['a1', 'a2'], 'sum']] },
  cyc: { word: 'Cyclic quadrilateral', np: 5, on: 4, g: [115, 75, 90, 80], at: u => 270 - u[0] / 2, segs: [[1, 2], [2, 3], [3, 4], [4, 1]], angs: [[4, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4, 1]], form: [[0, 0, .5, .5, 0], [0, 0, 0, .5, .5], [0, .5, 0, 0, .5], [0, .5, .5, 0, 0]], len: [['c', 1, 2], ['c', 2, 3], ['c', 3, 4], ['c', 4, 1]], order: ['a0', 'a1', 'a2', 'a3'], why: [[['a0', 'a2'], 'cyc'], [['a1', 'a3'], 'cyc']] },
  alt: { word: 'Tangent and chord', np: 6, on: 3, g: [110, 120, 130], at: () => 270, ends: [4, 5], segs: [[4, 5], [1, 2], [2, 3], [3, 1]], angs: [[5, 1, 2], [1, 3, 2], [4, 1, 3], [1, 2, 3], [2, 1, 3]], form: [[0, .5, 0, 0], [0, .5, 0, 0], [0, 0, 0, .5], [0, 0, 0, .5], [0, 0, .5, 0]], len: [null, ['c', 1, 2], ['c', 2, 3], ['c', 3, 1]], order: ['a0', 'a1', 'a2', 'a3', 'a4'], letters: { 4: 'T', 5: 'S' }, why: [[['a0', 'a1'], 'alt'], [['a2', 'a3'], 'alt'], [['a0', 'a2', 'a4'], 'line'], [['a1', 'a3', 'a4'], 'sum']] },
  tans: { word: 'Two tangents', np: 4, on: 2, g: [125, 235], at: u => 180 - u[0] / 2, meet: 3, segs: [[3, 1], [3, 2], [0, 1], [0, 2]], angs: [[1, 3, 2], [1, 0, 2], [0, 1, 3], [0, 2, 3]], form: [[180, -1, 0], [0, 1, 0], [90, 0, 0], [90, 0, 0]], len: [['t', 1], ['t', 1], 'r', 'r'], order: ['a0', 'a1', 's0', 's2'], own: ['a2', 'a3'], letters: { 3: 'T' }, most: [178, 360], why: [[['a0', 'a1'], 'tans'], [['a2'], 'tan'], [['a3'], 'tan'], [['s0', 's1'], 'eq']] },
};
for (const k in ON) ON[k].angs.forEach((a, i) => { if (ON[k].form[i].length !== ON[k].on + 1) throw new Error('arcs ' + k + i); });
const span = (n, i, j) => { const v = Array(n).fill(0); for (let k = i; ; k = k % n + 1) { v[k - 1] = 1; if (k % n + 1 === j) return v; } };

/* rows of arcs kept in reduced form, each knowing which given values it is made of */
function basis(n) {
  const R = [], sift = (v, l) => { v = v.slice(); l = l.slice(); for (const r of R) { const c = v[r.p]; if (Math.abs(c) > E9) { for (let i = 0; i < n; i++) v[i] -= c * r.v[i]; r.l.forEach((x, i) => { l[i] = (l[i] || 0) - c * x; }); } } return { v, l }; };
  return { R, sift, add(v, l) { const q = sift(v, l), p = q.v.findIndex(x => Math.abs(x) > E9); if (p < 0) return q; const c = q.v[p]; q.v = q.v.map(x => x / c); q.l = Array.from(q.l, x => (x || 0) / c); for (const r of R) { const d = r.v[p]; if (Math.abs(d) > E9) { r.v = r.v.map((x, i) => x - d * q.v[i]); q.l.forEach((x, i) => { r.l[i] = (r.l[i] || 0) - d * x; }); } } R.push({ v: q.v, l: q.l, p }); return null; } };
}
/* val: { id: number } in one unit. -> { u: the arcs, R, P, ang: { id: { n, of: [[share, id or null, number]] } } that are settled, sure: which
   sides are, need, sized, err: { why: 'clash' | 'room' | 'long' | 'big', ... } } */
export function arcs(kind, val, g0) {
  const K = ON[kind], n = K.on, B = basis(n), src = [], out = { err: null, ang: {}, seg: {} }, sum = l => l.reduce((s, x, i) => s + (x || 0) * src[i].n, 0), row = (v, num, id) => { const i = src.length; src.push({ n: num, id }); const l = []; l[i] = 1; const back = B.add(v, l); return back && Math.abs(sum(back.l)) > TOL ? back : null; };
  const names = l => [...new Set(l.flatMap((x, i) => (Math.abs(x || 0) > E9 && src[i].id ? [src[i].id] : [])))];
  row(Array(n).fill(1), 360, null); for (const f of K.fixed || []) row(f.slice(1), f[0], null);
  const settled = (k, v) => { const q = B.sift(v, []); return q.v.every(x => Math.abs(x) < 1e-7) ? { n: k - sum(q.l), l: q.l.map(x => -x) } : null; };
  /* the angles he gave; the last one that does not agree is the one spoken of */
  for (let i = 0; i < K.angs.length && !out.err; i++) {
    const id = 'a' + i, v = val[id], f = K.form[i]; if (v === undefined) continue; const most = f.slice(1).every(x => x === 0) ? null : f[0] ? f[0] : f.some(x => x === 1) ? 360 : 180;
    if (most === null) { if (Math.abs(v - f[0]) > TOL) out.err = { why: 'fixed', id, n: f[0] }; continue; } if (v >= most || v <= 0) { out.err = { why: 'big', id, most }; break; }
    const back = row(f.slice(1), v - f[0], id); if (back) { const w = settled(f[0], f.slice(1)); out.err = { why: 'clash', id, n: w ? w.n : NaN, ids: names(back.l) }; }
  }
  /* the lengths: with the radius known a chord or tangent gives its arc, with the arc known it gives the radius */
  const left = new Map(K.segs.map((s, i) => ['s' + i, K.len[i]]).filter(([id, l]) => l && val[id] !== undefined)); let R = null, by = null;
  const minor = v => { const w = settled(0, v); return w ? w.n : null; }, vec = l => (l[0] === 't' ? span(n, l[1], l[1] % n + 1) : span(n, l[1], l[2])), long = (l, t) => (l[0] === 'c' ? 2 * Math.sin(t / 2 * RAD) : Math.tan(t / 2 * RAD));
  for (let turn = 0; turn < 8 && left.size && !out.err; turn++) for (const [id, l] of [...left]) {
    const v = val[id], t = typeof l === 'string' ? null : minor(vec(l)); let r = null;
    if (l === 'r') r = v; else if (l === 'd') r = v / 2; else if (t !== null) { if (t <= 0 || t >= 360) continue; r = v / long(l, t); }
    if (r !== null) { left.delete(id); if (R === null) { R = r; by = id; } else if (Math.abs(r - R) > Math.max(0.006 * R, 1e-6)) out.err = { why: 'long', id, n: v * R / r, ids: [id, by] }; continue; }
    if (R === null) continue; left.delete(id); if (l[0] === 'c' && v > 2 * R * (1 + 1e-6)) { out.err = { why: 'chord', id, n: 2 * R }; continue; }
    const th = l[0] === 'c' ? 2 * Math.asin(Math.min(1, v / 2 / R)) / RAD : 2 * Math.atan(v / R) / RAD, back = row(vec(l), l[0] === 'c' && (g0 || K.g).reduce((s, x, i) => s + x * vec(l)[i], 0) > 180 ? 360 - th : th, id); if (back) out.err = { why: 'room', ids: names(back.l) };
  }
  /* where the points stand: as near as can be to where they were, true to everything given, each with room to be seen */
  let u = place(B, n, sum, g0 || K.g, K.most); if (!u) { out.err = out.err || { why: 'room', ids: names(src.map(() => 1)) }; const C = basis(n); C.add(Array(n).fill(1), [1]); (K.fixed || []).forEach((f, i) => { const l = []; l[i + 1] = 1; C.add(f.slice(1), l); }); u = place(C, n, sum, g0 || K.g, K.most) || K.g; }
  out.u = u; const st = K.at(u), r = R || 5, P = { p0: [0, 0] }; let t = st; for (let i = 1; i <= n; i++) { P['p' + i] = [r * Math.cos(t * RAD), r * Math.sin(t * RAD)]; t += u[i - 1]; }
  if (K.ends) { P['p' + K.ends[0]] = [-r * 1.25, -r]; P['p' + K.ends[1]] = [r * 1.25, -r]; } if (K.meet) P['p' + K.meet] = [-r / Math.cos(u[0] / 2 * RAD), 0];
  out.P = P; out.R = r; out.sized = R !== null; if (out.err) return out;
  /* what the given values settle */
  let miss = 0; const all = basis(n), copy = B.R.map(q => q.v); copy.forEach(v => all.add(v, [])); const rank = all.R.length;
  K.form.forEach((f, i) => { const w = settled(f[0], f.slice(1)); if (w) out.ang['a' + i] = { n: w.n, of: [[f[0], null, 1], ...w.l.flatMap((x, j) => (Math.abs(x) > E9 ? [[x, src[j].id, src[j].n]] : []))] }; else all.add(f.slice(1), []); }); miss = all.R.length - rank;
  K.segs.forEach((s, i) => { const l = K.len[i]; if (!l || R === null) return; const v = typeof l === 'string' ? 1 : settled(0, vec(l)); if (v) out.seg['s' + i] = l === 'r' ? R : l === 'd' ? 2 * R : R * long(l, v.n); });
  out.need = miss; return out;
}
/* the arcs nearest to g that keep every row: turn by turn onto the rows and into the room each arc must have */
function place(B, n, sum, g, most = []) {
  const O = []; for (const r of B.R) { const v = r.v.slice(); let b = sum(r.l); for (const o of O) { const d = v.reduce((s, x, i) => s + x * o.v[i], 0); for (let i = 0; i < n; i++) v[i] -= d * o.v[i]; b -= d * o.b; } const l = Math.hypot(...v); if (l > 1e-9) O.push({ v: v.map(x => x / l), b: b / l }); }
  const flat = x => { const y = x.slice(); for (const o of O) { const d = o.b - y.reduce((s, q, i) => s + q * o.v[i], 0); for (let i = 0; i < n; i++) y[i] += d * o.v[i]; } return y; };
  for (const m of [26, 14, 6, 2, 0.4]) { let x = flat(g), p = Array(n).fill(0); for (let k = 0; k < 400; k++) { const y = x.map((q, i) => Math.max(m, Math.min((most[i] || 360) - (most[i] ? 0 : m), q + p[i]))); p = p.map((q, i) => x[i] + q - y[i]); const z = flat(y), d = Math.hypot(...z.map((q, i) => q - x[i])); x = z; if (d < 1e-9) break; } if (x.every((q, i) => q > m * 0.6 && q < (most[i] || 360))) return x; }
  return null;
}
/* why a part is what it is: the theorem that gives it from parts that are given. ask(id): is that part given? */
export function reason(kind, id, ask) { const K = ON[kind]; let far = null; for (const [ids, t] of K.why) { if (!ids.includes(id)) continue; if (ids.every(x => x === id || ask(x) || (K.own || []).includes(x))) return T[t]; far = far || T[t]; } return null; }
export const ruleOf = (kind, ids) => { const w = ON[kind].why.find(([l]) => ids.every(x => l.includes(x))); return w ? T[w[1]] : null; };
