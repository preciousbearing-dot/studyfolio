/* Points on a circle (spec tools.md DIA-03). The unknowns are the arcs between the points, going round against the clock and
   adding up to 360°. Every angle a school question asks for is then a plain sum of arcs: at the centre the whole arc, at the
   circle half of the arc it stands on, between tangent and chord half of the arc cut off, where two tangents meet 180° less the
   arc. So a few linear equations hold every circle theorem, and a value is worked out only when they settle it. A theorem is named
   from how the figure is made, never from how a drawing looks. No screen here. y up, angles in degrees, point 0 is the centre. */
const RAD = Math.PI / 180, TOL = 0.11, E9 = 1e-9;
const T = {
  centre: 'The angle at the centre is twice the angle at the circle.', same: 'Angles in the same segment are equal.', semi: 'The angle in a semicircle is 90°.', cyc: 'Opposite angles of a cyclic quadrilateral add up to 180°.',
  alt: 'The angle between tangent and chord equals the angle in the alternate segment.', tan: 'A tangent meets the radius at 90°.', tans: 'In the four-sided figure of two tangents and two radii, the angles at the centre and outside add up to 180°.', sum: 'The angles of a triangle add up to 180°.', line: 'Angles on a straight line add up to 180°.', eq: 'Tangents from the same point are equal.', pyth: 'Pythagoras: the angle in a semicircle is 90°.', rad: 'All radii of a circle are equal.',
};
/* on: how many points stand on the circle (p1 to pn, in order round it); g: the arcs it starts with; at: where the first point stands,
   from the arcs; rows: what is always so; own: parts that need no value; segs and angs as in figure.js; form: each angle as [a number, a share of every arc]; len: each side as
   'r' radius, 'd' diameter, ['c', i, j] the chord over the arcs from point i to point j, ['t', i] the tangent over half of arc i */
export const ON = {
  cen: { word: 'Angle at the centre', np: 4, on: 3, g: [100, 125, 135], at: u => 270 - u[0] / 2, segs: [[1, 0], [2, 0], [1, 3], [2, 3]], angs: [[1, 3, 2], [1, 0, 2]], form: [[0, .5, 0, 0], [0, 1, 0, 0]], len: ['r', 'r', ['c', 3, 1], ['c', 2, 3]], order: ['a0', 'a1'], why: [[['a0', 'a1'], 'centre'], [['s0', 's1'], 'rad']] },
  same: { word: 'Same segment', np: 5, on: 4, g: [110, 80, 85, 85], at: u => 270 - u[0] / 2, segs: [[1, 3], [2, 3], [1, 4], [2, 4]], angs: [[1, 3, 2], [1, 4, 2], [3, 1, 4], [3, 2, 4]], form: [[0, .5, 0, 0, 0], [0, .5, 0, 0, 0], [0, 0, 0, .5, 0], [0, 0, 0, .5, 0]], len: [['c', 1, 3], ['c', 2, 3], ['c', 4, 1], ['c', 2, 4]], order: ['a0', 'a1', 'a2', 'a3'], why: [[['a0', 'a1'], 'same'], [['a2', 'a3'], 'same']] },
  semi: { word: 'Angle in a semicircle', np: 4, on: 3, g: [180, 70, 110], rows: [[180, 1, 0, 0]], at: () => 180, segs: [[1, 2], [2, 3], [3, 1]], angs: [[1, 3, 2], [3, 1, 2], [1, 2, 3]], form: [[0, .5, 0, 0], [0, 0, .5, 0], [0, 0, 0, .5]], len: ['d', ['c', 2, 3], ['c', 3, 1]], order: ['a1', 'a2', 's0', 's1', 's2'], own: ['a0'], why: [[['a0'], 'semi'], [['a1', 'a2'], 'sum'], [['s0', 's1', 's2'], 'pyth']] },
  cyc: { word: 'Cyclic quadrilateral', np: 5, on: 4, g: [115, 75, 90, 80], at: u => 270 - u[0] / 2, segs: [[1, 2], [2, 3], [3, 4], [4, 1]], angs: [[4, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4, 1]], form: [[0, 0, .5, .5, 0], [0, 0, 0, .5, .5], [0, .5, 0, 0, .5], [0, .5, .5, 0, 0]], len: [['c', 1, 2], ['c', 2, 3], ['c', 3, 4], ['c', 4, 1]], order: ['a0', 'a1', 'a2', 'a3'], why: [[['a0', 'a2'], 'cyc'], [['a1', 'a3'], 'cyc']] },
  alt: { word: 'Tangent and chord', np: 6, on: 3, g: [110, 120, 130], at: () => 270, ends: [4, 5], segs: [[1, 2], [2, 3], [3, 1]], angs: [[5, 1, 2], [1, 3, 2], [4, 1, 3], [1, 2, 3], [2, 1, 3]], form: [[0, .5, 0, 0], [0, .5, 0, 0], [0, 0, 0, .5], [0, 0, 0, .5], [0, 0, .5, 0]], len: [['c', 1, 2], ['c', 2, 3], ['c', 3, 1]], order: ['a0', 'a1', 'a2', 'a3', 'a4'], letters: { 4: 'T', 5: 'S' }, why: [[['a0', 'a1'], 'alt'], [['a2', 'a3'], 'alt'], [['a0', 'a2', 'a4'], 'line'], [['a1', 'a3', 'a4'], 'sum']] },
  tans: { word: 'Two tangents', np: 4, on: 2, g: [125, 235], at: u => 180 - u[0] / 2, meet: 3, segs: [[3, 1], [3, 2], [0, 1], [0, 2]], angs: [[1, 3, 2], [1, 0, 2], [0, 1, 3], [0, 2, 3]], form: [[180, -1, 0], [0, 1, 0], [90, 0, 0], [90, 0, 0]], len: [['t', 1], ['t', 1], 'r', 'r'], order: ['a0', 'a1', 's0', 's2'], own: ['a2', 'a3'], letters: { 3: 'T' }, most: [178, 360], why: [[['a0', 'a1'], 'tans'], [['a2'], 'tan'], [['a3'], 'tan'], [['s0', 's1'], 'eq'], [['s2', 's3'], 'rad']] },
  sect: { word: 'Sector', np: 3, on: 2, g: [75, 285], at: u => 90 - u[0] / 2, segs: [[0, 1], [0, 2]], angs: [[1, 0, 2]], form: [[0, 1, 0]], len: ['r', 'r'], order: ['a0', 's0', 's1'], why: [[['s0', 's1'], 'rad']] },
};
for (const k in ON) ON[k].angs.forEach((a, i) => { if (ON[k].form[i].length !== ON[k].on + 1) throw new Error('arcs ' + k + i); });
const span = (n, i, j) => { const v = Array(n).fill(0); for (let k = i; ; k = k % n + 1) { v[k - 1] = 1; if (k % n + 1 === j) return v; } };

/* rows of arcs kept in reduced form, each knowing which given values it is made of */
function basis(n) {
  const R = [], sift = (v, l) => { v = v.slice(); l = l.slice(); for (const r of R) { const c = v[r.p]; if (Math.abs(c) > E9) { for (let i = 0; i < n; i++) v[i] -= c * r.v[i]; r.l.forEach((x, i) => { l[i] = (l[i] || 0) - c * x; }); } } return { v, l }; };
  return { R, sift, add(v, l) { const q = sift(v, l), p = q.v.findIndex(x => Math.abs(x) > E9); if (p < 0) return q; const c = q.v[p]; q.v = q.v.map(x => x / c); q.l = Array.from(q.l, x => (x || 0) / c); for (const r of R) { const d = r.v[p]; if (Math.abs(d) > E9) { r.v = r.v.map((x, i) => x - d * q.v[i]); q.l.forEach((x, i) => { r.l[i] = (r.l[i] || 0) - d * x; }); } } R.push({ v: q.v, l: q.l, p }); return null; } };
}
/* val: { id: number } in one unit; o: { extra: angles he added, [{ id, form, n }] (see angleForm), lens: lines he added, [{ id, l, n }], last: the
   value he is typing, which is the one spoken of when two do not agree }.
   -> { u: the arcs, R, P: where the points stand, need, sized, fixed: every arc is known, settle(form): what the given values make of an
   angle, or null when they leave it open, long(l): the same for a length, circles: how many different ones have these values, err: { why: 'clash' | 'fixed' | 'big' | 'long' | 'chord' | 'room', id, n, ids } } */
export function arcs(kind, val, g0, o = {}) {
  /* A chord cuts two arcs, and an angle he added can be read on either side. So every circle that has his values is looked for; the one
     drawn is the first, nearest to the drawing as it is, and only what is the same on all of them is ever told */
  const E = o.extra || [], alt = E.map(q => { const c = q.form.slice(1), lo = q.form[0] + 360 * Math.min(...c), hi = q.form[0] + 360 * Math.max(...c); return [360 - q.n, -q.n].find(v => v > lo + 1e-6 && v < hi - 1e-6 && Math.abs(v - q.n) > 1e-6); }), two = alt.flatMap((v, i) => (v === undefined ? [] : [i]));
  const fit = []; let first = null, runs = 0, capped = two.length > 5;
  for (let m = 0; m < 1 << Math.min(5, two.length); m++) {
    const x = m ? { ...o, extra: E.map((q, i) => { const k = two.indexOf(i); return k >= 0 && m >> k & 1 ? { ...q, n: alt[i], side: true } : q; }) } : o;
    const go = (mask, from) => { if (runs++ > 600) { capped = true; return; } const r = run(kind, val, g0, x, mask); first = first || r; if (!r.err) fit.push(r); for (let k = 1; k < (r.roots || 0); k++) { const q = run(kind, val, g0, x, mask, k); if (!q.err) fit.push(q); } for (let i = from; i < r.chords.length; i++) go(mask | 1 << i, i + 1); }; go(0, 0);
  }
  const r = fit[0] || first, all = (get, l) => { const v = get(r, l); if (!v || r.err) return null; return !capped && fit.every(q => { const w = get(q, l); return w && Math.abs(w.n - v.n) < 1e-6 * Math.max(1, Math.abs(v.n)); }) ? v : null; };
  return { ...r, circles: fit.length, settle: f => all((q, l) => q.settle(l), f), long: l => all((q, x) => q.long(x), l), fixed: r.fixed && fit.length === 1 && !capped };
}
/* where the points are with these arcs, on a circle of radius r about 0 */
export function stand(kind, u, r) {
  const K = ON[kind], P = { p0: [0, 0] }; let t = K.at(u); for (let i = 1; i <= K.on; i++) { P['p' + i] = [r * Math.cos(t * RAD), r * Math.sin(t * RAD)]; t += u[i - 1]; }
  if (K.ends) { P['p' + K.ends[0]] = [-r * 1.25, -r]; P['p' + K.ends[1]] = [r * 1.25, -r]; } if (K.meet) P['p' + K.meet] = [-r / Math.cos(u[0] / 2 * RAD), 0]; return P;
}
/* the arcs with side i made longer (way 1) by a few degrees, or a radius that is too small beside its tangents: for a drawing where every part
   can be touched. null when it cannot be */
export function roomier(kind, u, i) {
  const K = ON[kind], l = K.len[i], v = u.slice(), step = 2; if (l === 'r') { if (!K.meet || v[0] < 60) return null; v[0] -= step; v[1] += step; return v; } if (l === 'd') return null;
  const mine = l[0] === 't' ? [l[1] - 1] : span(K.on, l[1], l[2]).flatMap((x, k) => (x ? [k] : [])), held = k => (K.rows || []).some(r => r[k + 1]), long = mine.reduce((s, k) => s + u[k], 0) > 180, from = u.map((x, k) => k).filter(k => mine.includes(k) === long && !held(k)), to = u.map((x, k) => k).filter(k => mine.includes(k) !== long && !held(k)); if (!from.length || !to.length) return null;
  const a = from.reduce((p, k) => (v[k] > v[p] ? k : p)), b = to.reduce((p, k) => (v[k] < v[p] ? k : p)); if (v[a] < 8) return null; v[a] -= step; v[b] += step; return v;
}
function run(kind, val, g0, o, mask, root = 0) {
  const K = ON[kind], n = K.on, B = basis(n), src = [], out = { err: null, chords: [] }, sum = l => l.reduce((s, x, i) => s + (x || 0) * src[i].n, 0), row = (v, num, id, len, tol = TOL, c = 0) => { const i = src.length; src.push({ n: num, id, len, c }); const l = []; l[i] = 1; const back = B.add(v, l); return back && Math.abs(sum(back.l)) > tol ? back : null; };
  const names = l => [...new Set(l.flatMap((x, i) => (Math.abs(x || 0) > E9 && src[i].id ? [src[i].id] : [])))], g = g0 && g0.length === n ? g0 : K.g;
  row(Array(n).fill(1), 360, null); for (const f of K.rows || []) row(f.slice(1), f[0], null);
  const settle = f => { const q = B.sift(f.slice(1), []); return q.v.every(x => Math.abs(x) < 1e-7) ? { n: f[0] - sum(q.l), c: f[0], of: q.l.flatMap((x, i) => (Math.abs(x || 0) > E9 ? [{ share: -x, ...src[i] }] : [])) } : null; };
  const base = K.form.map((f, i) => ({ id: 'a' + i, form: f, n: val['a' + i], own: true })).filter(q => q.n !== undefined), given = base.concat(o.extra || []).sort((a, b) => (a.id === o.last) - (b.id === o.last));
  for (const q of given) {
    const f = q.form, v = q.n; if (f.slice(1).every(x => x === 0)) { if (Math.abs(v - f[0]) > TOL) { out.err = { why: 'fixed', id: q.id, n: f[0] }; break; } continue; }
    const most = !q.own || f[0] === 180 || !f.includes(1) ? 180 : 360; if (!q.side && (v >= most || v <= 0)) { out.err = { why: 'big', id: q.id, most }; break; }
    const back = row(f.slice(1), v - f[0], q.id, null, TOL, f[0]); if (back) { const w = settle(f); out.err = { why: 'clash', id: q.id, n: w ? w.n : NaN, ids: names(back.l).filter(x => x !== q.id) }; break; }
  }
  /* the lengths: with the radius known a chord or tangent gives its arc, with the arc known it gives the radius */
  const left = K.segs.map((s, i) => ({ id: 's' + i, l: K.len[i], n: val['s' + i] })).filter(q => q.l && q.n !== undefined).concat(o.lens || []).sort((a, b) => (a.id === o.last) - (b.id === o.last)); let R = null, by = null;
  const vec = l => (l[0] === 't' ? span(n, l[1], l[1] % n + 1) : span(n, l[1], l[2])), long = (l, t) => (l[0] === 'c' ? 2 * Math.sin(t / 2 * RAD) : Math.tan(t / 2 * RAD)), arcOf = l => settle([0, ...vec(l)]);
  for (let turn = 0; turn < 12 && left.length && !out.err; turn++) for (let i = 0; i < left.length && !out.err; i++) {
    const { id, l, n: v } = left[i], t = typeof l === 'string' ? null : arcOf(l); let r = null;
    if (l === 'r') r = v; else if (l === 'd') r = v / 2; else if (t) { if (t.n <= 0 || t.n >= (l[0] === 't' ? 180 : 360)) { out.err = { why: 'room', ids: [id] }; break; } r = v / long(l, t.n); }
    if (r !== null) { left.splice(i--, 1); if (R === null) { R = r; by = { id, l }; } else if (Math.abs(r - R) > 0.012 * R + 0.006) out.err = { why: 'long', id, n: v * R / r, ids: [by.id] }; continue; }
    if (R === null) continue; left.splice(i--, 1); if (l[0] === 'c' && v > 2 * R * (1 + 1e-6)) { out.err = { why: 'chord', id, n: 2 * R, ids: [by.id] }; break; }
    let th = l[0] === 'c' ? 2 * Math.asin(Math.min(1, v / 2 / R)) / RAD : 2 * Math.atan(v / R) / RAD, over = false;
    if (l[0] === 'c' && th < 180 - 1e-9) { over = g.reduce((s, x, k) => s + x * vec(l)[k], 0) > 180; if (mask >> out.chords.length & 1) over = !over; out.chords.push(id); if (over) th = 360 - th; }
    if (row(vec(l), th, id, { l, over }, 1.3)) out.err = { why: 'room', ids: [id, by.id] };
  }
  /* lengths but no radius: when together they close the circle, only one radius (or a few) lets their arcs do so. Else the drawing still keeps
     to them, at a radius of its own, and nothing is told */
  let D = B, total = sum, own = null;
  if (R === null && left.length && !out.err) {
    const C = basis(n), at = src.length, over = left.map(q => q.l[0] === 'c' && g.reduce((s, x, k) => s + x * vec(q.l)[k], 0) > 180), flip = []; let dep = null; B.R.forEach(q => C.R.push({ v: q.v.slice(), l: q.l.slice(), p: q.p }));
    left.forEach((q, j) => { if (q.l[0] === 'c') { flip[j] = mask >> out.chords.length & 1; out.chords.push(q.id); } const l = []; l[at + j] = 1; const back = C.add(vec(q.l), l); if (back && !dep) dep = back.l; });
    const least = Math.max(...left.map(q => (q.l[0] === 'c' ? q.n / 2 : q.n / 50))), th = (q, j, z) => { if (q.l[0] === 't') return 2 * Math.atan(q.n / z) / RAD; const a = 2 * Math.asin(Math.min(1, q.n / 2 / z)) / RAD; return over[j] !== !!flip[j] ? 360 - a : a; }, sumAt = (l, z) => l.reduce((s, x, i) => s + (x || 0) * (i < at ? src[i].n : th(left[i - at], i - at, z)), 0);
    if (dep) {
      const roots = [], z = i => least * (1 + 1e-12) * Math.exp((i / 300) ** 2 * 7); let was = sumAt(dep, z(0)), flat = Math.abs(was) < 1e-7; if (flat) roots.push(z(0));
      for (let i = 1; i <= 300; i++) { const h = sumAt(dep, z(i)); if (Math.abs(h) > 1e-7) flat = false; if (was * h < 0) { let a = z(i - 1), b = z(i); for (let k = 0; k < 70; k++) { const m = (a + b) / 2; if (sumAt(dep, m) * was > 0) a = m; else b = m; } roots.push((a + b) / 2); } was = h; }
      if (!flat && !roots.length) out.err = { why: 'room', ids: left.map(q => q.id) };
      else if (!flat) { out.roots = roots.length; R = roots[Math.min(root, roots.length - 1)]; by = { id: null, l: null }; left.forEach((q, j) => { if (row(vec(q.l), th(q, j, R), q.id, { l: q.l, over: over[j] !== !!flip[j] }, 1.3)) out.err = { why: 'room', ids: left.map(x => x.id) }; }); }
    }
    if (R === null && !out.err) {
      const q = left[0], a = vec(q.l).reduce((s, x, k) => s + x * g[k], 0); let z = Math.max(least * 1.0001, q.n / Math.max(0.05, Math.abs(long(q.l, Math.min(a, q.l[0] === 't' ? 175 : 359))))); 
      for (let k = 0; k < 24; k++, z *= 1.15) if (place(C, n, l => sumAt(l, z), g, K.most)) { D = C; own = z; total = l => sumAt(l, own); break; }
      if (own === null) { let ok = false; for (let k = 0, y = least * 1.0001; k < 60 && !ok; k++, y *= 1.06) if (place(C, n, l => sumAt(l, y), g, K.most)) { ok = true; D = C; own = y; total = l => sumAt(l, own); } if (!ok) out.err = { why: 'room', ids: left.map(x => x.id) }; }
    }
  }
  /* where the points stand: as near as can be to where they were, true to everything given, each with room to be seen */
  let u = place(D, n, total, g, K.most); if (!u) { out.err = out.err || { why: 'room', ids: names(src.map(() => 1)) }; const C = basis(n), k = []; let j = 0; const put = f => { const l = []; l[j++] = 1; k.push(f[0]); C.add(f.slice(1), l); }; put([360, ...Array(n).fill(1)]); (K.rows || []).forEach(put); u = place(C, n, l => l.reduce((s, x, i) => s + (x || 0) * k[i], 0), g, K.most) || K.g; }
  const r = R || own || 5, P = stand(kind, u, r);
  const all = basis(n); B.R.forEach(q => all.add(q.v, [])); const rank = all.R.length; K.form.forEach(f => all.add(f.slice(1), []));
  return Object.assign(out, { u, P, R: r, sized: R !== null, by, settle, fixed: rank === n, need: all.R.length - rank, arcOf, long: l => { if (R === null) return null; if (typeof l === 'string') return { n: l === 'r' ? R : 2 * R, of: [] }; const w = arcOf(l); return w && { n: R * long(l, w.n), of: w.of }; } });
}
/* the line through two points of the figure as a sum of arcs, up to half a turn: [a number, a share of every arc], or null. via: { id: how a
   point he added was made } (figure.js: ['cross', a, b, c, d], ['mid', a, b]) */
function line(K, v, w, via) {
  const n = K.on, num = p => (/^p\d$/.test(p) ? +p[1] : -1), i = num(v), j = num(w), is = k => k >= 1 && k <= n, th = k => [0, ...Array.from({ length: n }, (_, m) => (m < k - 1 ? 1 : 0))], half = (a, b, c) => a.map((x, k) => (k ? (x + b[k]) / 2 : c));
  if (is(i) && is(j)) return half(th(i), th(j), 90); if (i === 0 && is(j)) return th(j); if (j === 0 && is(i)) return th(i);
  if (K.ends) { const e = K.ends; if (e.includes(i) && (j === 1 || e.includes(j)) || e.includes(j) && i === 1) return [90, ...th(1).slice(1)]; }
  if (K.meet) for (const [a, b] of [[i, j], [j, i]]) if (a === K.meet) { if (b === 0) return half(th(1), th(2), 0); if (is(b)) return [90, ...th(b).slice(1)]; }
  for (const [a, b] of [[v, w], [w, v]]) { const m = via[a]; if (!m) continue; const s = m[0] === 'cross' ? [[m[1], m[2]], [m[3], m[4]]] : m[0] === 'mid' ? [[m[1], m[2]]] : []; for (const [x, y] of s) if (b === x || b === y) return line(K, x, y, {}); if (m[0] === 'mid' && b === 'p0' && is(num(m[1])) && is(num(m[2]))) return half(th(num(m[1])), th(num(m[2])), 0); }
  return null;
}
/* the angle a, corner v, c as a sum of arcs, for the way the points stand now in P */
export function angleForm(kind, [a, v, c], P, u, via = {}) {
  const K = ON[kind], x = line(K, v, a, via), y = line(K, v, c, via); if (!x || !y || !P[a] || !P[v] || !P[c]) return null;
  const to = q => Math.atan2(P[q][1] - P[v][1], P[q][0] - P[v][0]) / RAD, w = ((to(c) - to(a)) % 360 + 360) % 360, s = w <= 180 ? 1 : -1, m = s > 0 ? w : 360 - w; if (m < 1e-3 || m > 180 - 1e-3) return null;
  const f = y.slice(1).map((q, i) => s * (q - x[i + 1])), k = m - f.reduce((t, q, i) => t + q * u[i], 0), r = Math.round(k / 90) * 90; return Math.abs(k - r) < 1e-5 ? [r, ...f] : null;
}
/* a line he added between two points: its length over the arcs, or null */
export function lineLen(kind, [a, b]) { const n = ON[kind].on, i = +a.slice(1), j = +b.slice(1); if (a[0] !== 'p' || b[0] !== 'p' || i > n || j > n) return null; return !i || !j ? 'r' : i < j ? ['c', i, j] : ['c', j, i]; }
/* the arcs nearest to g that keep every row: turn by turn onto the rows and into the room each arc must have */
function place(B, n, sum, g, most = []) {
  const O = []; for (const r of B.R) { const v = r.v.slice(); let b = sum(r.l); for (const o of O) { const d = v.reduce((s, x, i) => s + x * o.v[i], 0); for (let i = 0; i < n; i++) v[i] -= d * o.v[i]; b -= d * o.b; } const l = Math.hypot(...v); if (l > 1e-9) O.push({ v: v.map(x => x / l), b: b / l }); }
  const flat = x => { const y = x.slice(); for (const o of O) { const d = o.b - y.reduce((s, q, i) => s + q * o.v[i], 0); for (let i = 0; i < n; i++) y[i] += d * o.v[i]; } return y; };
  for (const m of [26, 14, 6, 2, 0.4]) { let x = flat(g), p = Array(n).fill(0); for (let k = 0; k < 400; k++) { const y = x.map((q, i) => Math.max(m, Math.min((most[i] || 360) - (most[i] ? 0 : m), q + p[i]))); p = p.map((q, i) => x[i] + q - y[i]); const z = flat(y), d = Math.hypot(...z.map((q, i) => q - x[i])); x = z; if (d < 1e-9) break; } if (x.every((q, i) => q > m * 0.6 && q < (most[i] || 360))) return x; }
  return null;
}
/* why a part is what it is: the theorem that gives it from parts he gave (given), or from parts settled before it (known). null: from the rest */
export function reason(kind, id, given, known = () => false) { const K = ON[kind], own = x => (K.own || []).includes(x); for (const ok of [given, x => given(x) || known(x)]) for (const [ids, t] of K.why) if (ids.includes(id) && (t !== 'pyth' || ok === given) && ids.every(x => x === id || ok(x) || own(x))) return T[t]; return null; }
export const ruleOf = (kind, ids) => { const w = ON[kind].why.find(([l]) => ids.every(x => l.includes(x))); return w ? T[w[1]] : null; };
