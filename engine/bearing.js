/* Bearings and distances (spec tools.md DIA-01): the sums. A path goes from point to point, each leg a distance and a bearing
   (clockwise from north), and a last side closes it, back to where it began. No drawing and no figure here (engine/figure.js).

   A path of n points has n sides, the closing one last, and going all round comes back to the start: so when all but two of its
   2n distances and bearings are known the two left over follow. Which two they are says how: one side's own pair (add up the
   others), two distances (two lines that cross), a distance and a bearing (a circle and a line, perhaps twice), or two bearings
   (two circles, a pair of mirror pictures). x is east, y is north. */
const RAD = Math.PI / 180, near = (x, y, t = 1e-9) => Math.abs(x - y) <= t;
const snap = d => { const r = Math.round(d); return near(d, r, 1e-10) ? r : d; };
export const turn = d => { const t = ((d % 360) + 360) % 360; return near(t, 360, 1e-9) ? 0 : t; };
/* unit step on a bearing; the corners of the compass come out whole */
export const step = b => { const t = snap(turn(b)); return t === 0 ? [0, 1] : t === 90 ? [1, 0] : t === 180 ? [0, -1] : t === 270 ? [-1, 0] : [t === 30 || t === 150 ? 0.5 : t === 210 || t === 330 ? -0.5 : Math.sin(t * RAD), t === 60 || t === 300 ? 0.5 : t === 120 || t === 240 ? -0.5 : Math.cos(t * RAD)]; };
export const bearing = (a, b) => turn(Math.atan2(b[0] - a[0], b[1] - a[1]) / RAD);
/* the angle between two directions, 0 to 180 */
export const between = (a, b) => { const d = turn(a - b); return d > 180 ? 360 - d : d; };

/* ---------- how a bearing is written: 060° or N 60° E ---------- */
export const QUADS = ['NE', 'SE', 'SW', 'NW'];
/* from an angle measured from north or south towards east or west to the bearing, and back */
export const fromQuad = (x, q) => (q === 'NE' ? x : q === 'SE' ? 180 - x : q === 'SW' ? 180 + x : turn(360 - x));
export function toQuad(b) { b = turn(b); return b <= 90 ? [b, 'NE'] : b < 180 ? [180 - b, 'SE'] : b <= 270 ? [b - 180, 'SW'] : [360 - b, 'NW']; }
export const three = t => { const [w, d] = String(t).split('.'); return w.padStart(3, '0') + (d === undefined ? '' : '.' + d) + '°'; };
/* deg: how the angle itself is written, its ° included */
export const compass = (deg, q, n) => (near(n, 0) ? (q[0] === 'N' ? 'N' : 'S') : near(n, 90) ? q[1] : `${q[0]} ${deg} ${q[1]}`);
const plain = (n, dp) => String(+n.toFixed(dp));
export const write = (n, style, dp = 2) => { let b = turn(+turn(n).toFixed(dp)); if (style !== 'c') return three(plain(b, dp)); const [x, q] = toQuad(b); return compass(plain(x, dp) + '°', q, x); };

/* ---------- a path ---------- */
export function points(d, b) { const P = [[0, 0]]; for (let i = 0; i < d.length - 1; i++) { const [x, y] = step(b[i]), p = P[i]; P.push([p[0] + d[i] * x, p[1] + d[i] * y]); } return P; }
/* the last side from the others */
function close(d, b, n) { const P = points([...d.slice(0, n - 1), 0], b), a = P[n - 1], l = Math.hypot(...a), far = Math.max(...d.slice(0, n - 1)); d[n - 1] = l < 1e-9 * far ? 0 : l; b[n - 1] = l < 1e-9 * far ? 0 : bearing(a, P[0]); return { d, b }; }

/* two left over: every way they can be. -> [{ d, b }] or { err: [what, ...] } */
function pair(n, d, b, [k1, i], [k2, j]) {
  let x = 0, y = 0, size = 0; for (let m = 0; m < n; m++) if (m !== i && m !== j) { const u = step(b[m]); x += d[m] * u[0]; y += d[m] * u[1]; size = Math.max(size, d[m]); }
  const put = (...set) => { const D = d.slice(), B = b.slice(); for (const [k, m, v] of set) (k === 'd' ? D : B)[m] = v; return { d: D, b: B }; };
  if (i === j) { const l = Math.hypot(x, y); return l < 1e-9 * size ? [put(['d', i, 0], ['b', i, 0])] : [put(['d', i, l], ['b', i, bearing([x, y], [0, 0])])]; }
  if (k1 === 'd' && k2 === 'd') {
    const u = step(b[i]), v = step(b[j]), z = u[0] * v[1] - u[1] * v[0]; if (Math.abs(z) < 1e-9) return { err: ['along', i, j] };
    const p = (-x * v[1] + y * v[0]) / z, q = (-u[0] * y + u[1] * x) / z; return p > 1e-9 * size && q > 1e-9 * size ? [put(['d', i, p], ['d', j, q])] : { err: ['never', i, j] };
  }
  if (k1 !== k2) {
    if (k1 === 'b') [i, j] = [j, i];                                       /* i: its distance is not known; j: its bearing is not */
    const u = step(b[i]), r = d[j]; size = Math.max(size, r); const h = x * u[0] + y * u[1], far = Math.abs(x * u[1] - y * u[0]); if (r < far * (1 - 1e-9)) return { err: ['short', j, far] };
    const w = Math.sqrt(Math.max(0, r * r - far * far)), o = [];
    for (const t of w < 1e-6 * size ? [-h] : [-h + w, -h - w]) if (t > 1e-6 * size) o.push(put(['d', i, t], ['b', j, bearing([x + t * u[0], y + t * u[1]], [0, 0])]));
    return o.length ? o : { err: ['never', i, j] };
  }
  const r = d[i], s = d[j], D = Math.hypot(x, y), a = [-x, -y]; if (D > (r + s) * (1 + 1e-9)) return { err: ['reach', i, j, D] }; if (D < Math.abs(r - s) * (1 - 1e-9) || D < 1e-9 * (r + s)) return { err: ['over', i, j, D] };
  const t = (D * D + r * r - s * s) / (2 * D), h = Math.sqrt(Math.max(0, r * r - t * t)), e = [a[0] / D, a[1] / D], o = [];
  for (const g of h < 1e-6 * r ? [0] : [h, -h]) { const p = [e[0] * t - e[1] * g, e[1] * t + e[0] * g]; o.push(put(['b', i, bearing([0, 0], p)], ['b', j, bearing(p, a)])); }
  return o;
}

const TOL_A = 0.6, tolS = v => v * 0.012 + 0.006;
/* known: { d: [n], b: [n], i: [n] }, undefined where not given; i[k] is the angle at point k between the side in and the side out.
   goal: { d, b } of the first n - 1 sides, the shape to stay near while too little is known.  last: ['d' | 'b' | 'i', k] typed last.
   -> { done, sols: [{ d, b }], need, err } ; sols[0] is always there to draw */
export function solvePath(n, known, goal, last, fit) {
  const K = { d: known.d.slice(), b: known.b.slice(), i: (known.i || []).slice() }, G = { d: goal.d.slice(), b: goal.b.slice() };
  if (n === 2) { const need = (K.d[0] === undefined) + (K.b[0] === undefined), d = K.d[0] ?? G.d[0], b = K.b[0] ?? G.b[0]; return { done: !need, need, sols: [{ d: [d, d], b: [b, turn(b + 180)] }] }; }
  const ratio = []; for (let k = 0; k < n - 1; k++) if (K.d[k] !== undefined) ratio.push(K.d[k] / G.d[k]);
  const full = z => close([...G.d.map(v => v * z), 0], [...G.b, 0], n); let z = ratio.length ? ratio.reduce((a, v) => a + v, 0) / ratio.length : 1; if (!ratio.length && K.d[n - 1] !== undefined) z = K.d[n - 1] / (full(1).d[n - 1] || 1); const T = full(z), aim = points(T.d, T.b);
  const off = s => points(s.d, s.b).reduce((t, p, k) => t + (p[0] - aim[k][0]) ** 2 + (p[1] - aim[k][1]) ** 2, 0);
  const at = (s, k) => between(s.b[(k + n - 1) % n] + 180, s.b[k]), vec = (s, q) => (q[0] === 'i' ? at(s, q[1]) : s[q[0]][q[1]]);
  /* does a finished path have everything that was given? -> the first that it has not */
  const agree = (s, not) => { for (const k of ['d', 'b', 'i']) for (let m = 0; m < n; m++) { const v = K[k][m]; if (v === undefined || (not && not[0] === k && not[1] === m)) continue; const w = vec(s, [k, m]); if (k === 'd' ? Math.abs(w - v) > tolS(v) : k === 'b' ? between(w, v) > TOL_A : Math.abs(w - v) > TOL_A) return [k, m]; } return null; };
  const one = (list, s) => list.some(o => points(o.d, o.b).every((p, k) => { const q = points(s.d, s.b)[k]; return Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6 * Math.max(...s.d); }));
  /* an angle at a point, with the bearing of one side of it, gives the bearing of the other: to the left or to the right */
  function widen(list) {
    for (let go = true; go;) { go = false; const next = [];
      for (const q of list) { let hit = -1, way; for (let k = 0; k < n && hit < 0; k++) { const a = (k + n - 1) % n; if (q.i[k] === undefined || (q.b[a] === undefined) === (q.b[k] === undefined)) continue; hit = k; way = q.b[a] === undefined; }
        if (hit < 0) { next.push(q); continue; } go = true; const a = (hit + n - 1) % n, from = way ? q.b[hit] : turn(q.b[a] + 180), v = q.i[hit];
        for (const t of near(v, 180) ? [v] : [v, -v]) { const c = { ...q, b: q.b.slice() }; if (way) c.b[a] = turn(from + t + 180); else c.b[hit] = turn(from + t); next.push(c); } }
      list = next; if (list.length > 64) break; }
    return list;
  }
  const open = q => { const o = []; for (let m = 0; m < n; m++) for (const k of ['d', 'b']) if (q[k][m] === undefined) o.push([k, m]); return o; };
  /* all the ways the given values allow, or the first thing wrong. skip: one value left out, to see what the others make of it */
  function ways(skip) {
    const S = { d: K.d.slice(), b: K.b.slice(), i: K.i.slice() }; if (skip) S[skip[0]][skip[1]] = undefined; let err = null, least = Infinity; const sols = [];
    for (const q of widen([S])) {
      const u = open(q); least = Math.min(least, Math.max(0, u.length - 2)); if (u.length > 2) continue;
      /* more than enough: the closing side is worked out, and compared after */
      const drop = [['b', n - 1], ['d', n - 1], ...Array.from({ length: n - 1 }, (_, m) => [['b', n - 2 - m], ['d', n - 2 - m]]).flat()].filter(([k, m]) => q[k][m] !== undefined), rest = u.slice(), c = { d: q.d.slice(), b: q.b.slice() };
      while (rest.length < 2) { const [k, m] = drop.shift(); c[k][m] = undefined; rest.push([k, m]); }
      const r = pair(n, c.d, c.b, rest[0], rest[1]); if (r.err) { err = err || r.err; continue; }
      for (const s of r) { const bad = agree(s, skip); if (bad) { err = err || ['clash', bad, vec(s, bad)]; continue; } if (!one(sols, s)) sols.push(s); }
    }
    /* three points: the triangle may be fixed by its sides and angles alone, and one bearing turns it to its place */
    if (n === 3 && least > 0 && !sols.length) {
      const P = {}; ['AB', 'BC', 'CA'].forEach((k, m) => { if (S.d[m] !== undefined) P[k] = S.d[m]; }); ['A', 'B', 'C'].forEach((k, m) => { const a = S.b[(m + 2) % 3], c = S.b[m]; if (S.i[m] !== undefined) P[k] = S.i[m]; else if (a !== undefined && c !== undefined) P[k] = between(a + 180, c); });
      const m0 = S.b.findIndex(v => v !== undefined), r0 = fit(P, 0); if (r0.err) err = err || ['shape', r0.err];
      if (r0.r) { if (m0 < 0) least = 1; else for (const r of r0.two ? [r0.r, fit(P, 1).r] : [r0.r]) for (const way of [1, -1]) { const s = { d: [r.AB, r.BC, r.CA], b: [] }; s.b[m0] = S.b[m0]; for (let m = m0 + 1; m < m0 + 3; m++) s.b[m % 3] = turn(s.b[(m - 1) % 3] + 180 + way * r['ABC'[m % 3]]); if (!agree(s, skip) && !one(sols, s)) sols.push(s); } if (sols.length) least = 0; }
    }
    return { sols, need: least, err: sols.length ? null : err };
  }
  let w = ways(null);
  /* say which value does not agree: the one he is typing, when the others settle the path without it */
  if (w.err && last && K[last[0]] && K[last[0]][last[1]] !== undefined) { const r = ways(last); if (r.sols.length === 1) return { done: false, err: ['clash', last, vec(r.sols[0], last)], sols: r.sols }; }
  if (w.sols.length) { w.sols.sort((a, b) => off(a) - off(b)); return { done: true, need: 0, sols: w.sols }; }
  if (!w.err) for (let k = 0; k < n; k++) { const a = K.b[(k + n - 1) % n], c = K.b[k], v = K.i[k]; if (a !== undefined && c !== undefined && v !== undefined && Math.abs(between(a + 180, c) - v) > TOL_A) { w.err = ['clash', ['i', k], between(a + 180, c)]; break; } }
  if (w.err) return { done: false, err: w.err, sols: [T] };
  /* too little: what is given, and for the rest the path nearest to the one drawn now */
  let best = null, least = Infinity;
  /* an angle between two sides of which neither has a bearing: one of them keeps the direction it is drawn in now */
  const seeds = []; { let list = widen([{ d: K.d, b: K.b, i: K.i }]); while (list.length) { const next = []; for (const q of list) { const k = q.i.findIndex((v, m) => v !== undefined && q.b[m] === undefined && q.b[(m + n - 1) % n] === undefined); if (k < 0) seeds.push(q); else for (const m of [k, (k + n - 1) % n]) { const b = q.b.slice(); b[m] = T.b[m]; next.push(...widen([{ ...q, b }])); } } list = next.length > 64 ? next.slice(0, 64) : next; } }
  for (const grow of [1, 0.6, 1.6, 0.3, 3]) {
    for (const q of seeds) { const u = open(q), v2 = (k, m) => (k === 'd' ? T.d[m] * grow : T.b[m]); if (u.length < 2) { const c = { d: q.d.slice(), b: q.b.slice() }, r = u.slice(); for (const x of [['b', n - 1], ['d', n - 1], ['b', n - 2], ['d', n - 2]]) if (r.length < 2 && c[x[0]][x[1]] !== undefined) { c[x[0]][x[1]] = undefined; r.push(x); } take(pair(n, c.d, c.b, r[0], r[1])); continue; }
      for (let i = 0; i < u.length; i++) for (let j = i + 1; j < u.length; j++) { const c = { d: q.d.map((v, m) => v ?? v2('d', m)), b: q.b.map((v, m) => v ?? v2('b', m)) }; for (const [k, m] of [u[i], u[j]]) c[k][m] = undefined; take(pair(n, c.d, c.b, u[i], u[j])); } }
    if (best) break;
  }
  function take(r) { if (!r.err) for (const s of r) if (s.d.every(v => v > 0) && !agree(s, null)) { const o = off(s); if (o < least - 1e-9) { least = o; best = s; } } }
  return { done: false, need: Math.max(1, w.need), sols: [best || T] };
}
