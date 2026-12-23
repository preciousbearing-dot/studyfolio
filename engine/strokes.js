/* Reading a shape drawn with one finger (spec tools.md DRAW-03 to DRAW-05). No drawing and no page here: points in, shapes out.

     read(points) -> null                     nothing clear: the drawing is left alone
                     { sure, of: [shape...] }  of[0] is the nearest shape, the others are what it could also be (Other shape);
                                              sure: false when the first two are too close to choose between: he is asked (DRAW-04)
     a shape: { kind, p: [corners], c, R }    corners stand where he drew them, in his own coordinates (y down)

   How: the stroke is made even (the same number of points for a slow and a fast finger). Its best line, circle, two arms, three
   and four sides are each found by least squares over ALL the points, so a wobble averages out and a corner is where two sides
   meet, not where the finger happened to turn. What is measured is how far his line runs from each of them, as a part of the
   drawing's size: the same reader for a small and a large drawing. The limits were set on drawings by many people and tried on
   others it had not seen (tests/engine/strokes.mjs). */

const N = 72, RAD = Math.PI / 180;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const boxOf = p => { let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity; for (const [x, y] of p) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; } return { l, r, t, b, w: r - l, h: b - t }; };
export const lengthOf = p => { let s = 0; for (let i = 1; i < p.length; i++) s += dist(p[i - 1], p[i]); return s; };
/* n points at even steps along the stroke */
export function even(p, n = N) {
  const L = lengthOf(p); if (!(L > 0)) return []; const o = [p[0].slice()], st = L / (n - 1); let i = 1, a = p[0], left = st;
  while (o.length < n - 1 && i < p.length) { const d = dist(a, p[i]); if (d >= left && d > 0) { const t = left / d; a = [a[0] + (p[i][0] - a[0]) * t, a[1] + (p[i][1] - a[1]) * t]; o.push(a); left = st; } else { left -= d; a = p[i++]; } }
  while (o.length < n) o.push(p[p.length - 1].slice()); return o;
}
/* the best straight line through points i..j of a list (going round its end when j is past it), from running sums:
   [how far they are from it, squared and added; a point on it; its direction] */
function lines(p) {
  const n = p.length, S = [[0, 0, 0, 0, 0]]; for (let i = 0; i < 2 * n; i++) { const [x, y] = p[i % n], s = S[i]; S.push([s[0] + x, s[1] + y, s[2] + x * x, s[3] + x * y, s[4] + y * y]); }
  const sums = (i, j) => { const a = S[i], b = S[j + 1], m = j - i + 1, x = (b[0] - a[0]) / m, y = (b[1] - a[1]) / m; return [m, x, y, b[2] - a[2] - m * x * x, b[3] - a[3] - m * x * y, b[4] - a[4] - m * y * y]; };
  return {
    off(i, j) { const [, , , xx, xy, yy] = sums(i, j); return Math.max(0, (xx + yy - Math.hypot(xx - yy, 2 * xy)) / 2); },
    line(i, j) { const [, x, y, xx, xy, yy] = sums(i, j); let t = Math.atan2(2 * xy, xx - yy) / 2; const a = p[i % n], b = p[j % n]; if (Math.cos(t) * (b[0] - a[0]) + Math.sin(t) * (b[1] - a[1]) < 0) t += Math.PI; return { p: [x, y], d: [Math.cos(t), Math.sin(t)] }; },
  };
}
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const between = (d, e) => Math.atan2(Math.abs(cross(d, e)), d[0] * e[0] + d[1] * e[1]) / RAD;
/* where two sides meet; when they hardly turn, or meet far from his corner, his own corner */
function meet(f, g, near, far) { const z = cross(f.d, g.d); if (Math.abs(z) < 0.2) return near; const w = [g.p[0] - f.p[0], g.p[1] - f.p[1]], t = cross(w, g.d) / z, q = [f.p[0] + t * f.d[0], f.p[1] + t * f.d[1]]; return dist(q, near) > far ? near : q; }

/* the closed shape with k straight sides nearest to the points: { e, p: corners, turn: how much each corner turns } */
function polygon(q, L, k, D) {
  const n = q.length, least = Math.max(3, Math.round(n * 0.07)); let best = Infinity, cut = null;
  for (let a = 0; a < Math.ceil(n / k) + 1; a++) {
    /* cost[j]: the best way to have come from corner a to corner j with s sides */
    let cost = new Float64Array(n + 1).fill(Infinity); const from = [];
    for (let j = a + least; j < n + a && j <= n; j++) cost[j] = L.off(a, j);
    for (let s = 2; s < k; s++) { const c2 = new Float64Array(n + 1).fill(Infinity), f = new Int16Array(n + 1); for (let j = a + s * least; j <= n; j++) for (let i = a + (s - 1) * least; i <= j - least; i++) { const c = cost[i] + L.off(i, j); if (c < c2[j]) { c2[j] = c; f[j] = i; } } from.push(f); cost = c2; }
    for (let j = a + (k - 1) * least; j <= n && j <= n + a - least; j++) { const c = cost[j] + L.off(j, n + a); if (c < best) { best = c; const l = [j]; for (let s = from.length - 1; s >= 0; s--) l.unshift(from[s][l[0]]); cut = [a, ...l]; } }
  }
  if (!cut) return null; const f = cut.map((c, i) => L.line(c, i + 1 < k ? cut[i + 1] : cut[0] + n));
  return { e: Math.sqrt(best / n) / D, p: cut.map((c, i) => meet(f[(i + k - 1) % k], f[i], q[c % n], D * 0.16)), turn: cut.map((_, i) => between(f[(i + k - 1) % k].d, f[i].d)) };
}
/* the circle nearest to the points (Kåsa's least squares) */
function circle(q, D) {
  const n = q.length; let mx = 0, my = 0; for (const p of q) { mx += p[0] / n; my += p[1] / n; } let uu = 0, uv = 0, vv = 0, a = 0, b = 0, rr = 0;
  for (const p of q) { const u = p[0] - mx, v = p[1] - my, w = u * u + v * v; uu += u * u; uv += u * v; vv += v * v; a += w * u; b += w * v; rr += w; }
  const z = 2 * (uu * vv - uv * uv); if (Math.abs(z) < 1e-9 * (uu + vv) ** 2) return null; const x = (a * vv - b * uv) / z, y = (b * uu - a * uv) / z, R = Math.sqrt(x * x + y * y + rr / n), c = [mx + x, my + y];
  const e = Math.sqrt(q.reduce((s, p) => s + (dist(p, c) - R) ** 2, 0) / n) / D, h = Math.hypot(uu - vv, 2 * uv); return { e, c, R, round: Math.sqrt((uu + vv - h) / (uu + vv + h)) };
}
/* two arms: { e, p: [end, corner, end], turn } */
function arms(q, L, D) {
  const n = q.length; let best = Infinity, at = 0; for (let j = 5; j < n - 5; j++) { const c = L.off(0, j) + L.off(j, n - 1); if (c < best) { best = c; at = j; } } const f = L.line(0, at), g = L.line(at, n - 1), v = meet(f, g, q[at], D * 0.12);
  const foot = (l, p) => { const t = (p[0] - l.p[0]) * l.d[0] + (p[1] - l.p[1]) * l.d[1]; return [l.p[0] + t * l.d[0], l.p[1] + t * l.d[1]]; };
  return { e: Math.sqrt(best / n) / D, p: [foot(f, q[0]), v, foot(g, q[n - 1])], turn: between(f.d, g.d) };
}
/* the ends of a closed shape seldom meet: the finger stops short, or runs past where it began. What runs past is left out */
function close(q, D) { let best = Infinity, at = [0, q.length - 1]; const m = Math.floor(q.length * 0.16); for (let i = 0; i <= m; i++) for (let j = q.length - 1 - m; j < q.length; j++) { const d = dist(q[i], q[j]) + (i + q.length - 1 - j) * D * 0.004; if (d < best) { best = d; at = [i, j]; } } return { gap: dist(q[at[0]], q[at[1]]) / D, p: q.slice(at[0], at[1] + 1) }; }
export function measure(pts) {
  let q = even(pts); if (q.length < N) return null; const b = boxOf(q), D = Math.hypot(b.w, b.h), len = lengthOf(q); if (!(D > 0)) return null;
  const o = { D, len: len / D, ends: dist(q[0], q[N - 1]) / D }, L = lines(q);
  /* a line: how far off it, and how often he crosses it (a wave crosses it again and again) */
  { const l = L.line(0, N - 1), s = q.map(p => cross(l.d, [p[0] - l.p[0], p[1] - l.p[1]]) / D); let side = 0, n = 0; for (const x of s) if (Math.abs(x) > 0.012) { const g = Math.sign(x); if (side && g !== side) n++; side = g; } const t = p => (p[0] - l.p[0]) * l.d[0] + (p[1] - l.p[1]) * l.d[1]; o.line = { e: Math.sqrt(L.off(0, N - 1) / N) / D, waves: n, far: Math.max(...s.map(Math.abs)), p: [q[0], q[N - 1]].map(p => [l.p[0] + t(p) * l.d[0], l.p[1] + t(p) * l.d[1]]) }; }
  o.arms = arms(q, L, D); o.arc = circle(q, D);
  const c = close(q, D); o.gap = c.gap; const r = even([...c.p, c.p[0]], N + 1).slice(0, N), b2 = boxOf(r), D2 = Math.hypot(b2.w, b2.h), L2 = lines(r); o.len2 = lengthOf(r) / D2;
  o.circle = circle(r, D2); o.tri = polygon(r, L2, 3, D2); o.quad = polygon(r, L2, 4, D2); o.six = polygon(r, L2, 6, D2); let area = 0; r.forEach((p, i) => { area += cross(p, r[(i + 1) % N]) / 2; }); o.area = Math.abs(area) / D2 ** 2;
  return o;
}

/* four corners as the nearest rectangle and the nearest parallelogram: { p, off: how far a corner had to move, as a part of the size } */
const far = (p, q, D) => Math.max(...p.map((x, i) => dist(x, q[i]))) / D;
function rect(p, D) {
  let s = 0, c = 0; const c0 = [0, 1].map(k => p.reduce((t, q) => t + q[k], 0) / 4), side = i => [p[(i + 1) % 4][0] - p[i][0], p[(i + 1) % 4][1] - p[i][1]];
  for (let i = 0; i < 4; i++) { const v = side(i), t = Math.atan2(v[1], v[0]) * 4, l = Math.hypot(...v); s += l * Math.sin(t); c += l * Math.cos(t); }
  let t = Math.atan2(s, c) / 4; const v = side(0); while (Math.cos(t) * v[0] + Math.sin(t) * v[1] < Math.SQRT1_2 * Math.hypot(...v) - 1e-9) t += Math.PI / 2;
  const u = [Math.cos(t), Math.sin(t)], w = [-u[1], u[0]], along = (a, b) => a[0] * b[0] + a[1] * b[1], W = (along(side(0), u) - along(side(2), u)) / 2, H = (along(side(1), w) - along(side(3), w)) / 2, at = (x, y) => [c0[0] + x * W / 2 * u[0] + y * H / 2 * w[0], c0[1] + x * W / 2 * u[1] + y * H / 2 * w[1]];
  const q = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]; return { p: q, off: far(p, q, D), least: Math.min(Math.abs(W), Math.abs(H)) / D };
}
function para(p, D) { const c = [0, 1].map(k => p.reduce((t, q) => t + q[k], 0) / 4), h = i => [0, 1].map(k => (p[i][k] - p[i + 2][k]) / 2), a = h(0), b = h(1), q = [[c[0] + a[0], c[1] + a[1]], [c[0] + b[0], c[1] + b[1]], [c[0] - a[0], c[1] - a[1]], [c[0] - b[0], c[1] - b[1]]]; return { p: q, off: far(p, q, D) }; }

/* four straight sides that are neither: a trapezium when two of them run the same way, else a quadrilateral (FIG-12) */
function other(p, D, ring) {
  const s = i => [p[(i + 1) % 4][0] - p[i][0], p[(i + 1) % 4][1] - p[i][1]], turns = p.map((_, i) => cross(s(i), s((i + 1) % 4)) / Math.hypot(...s(i)) / Math.hypot(...s((i + 1) % 4))), way = Math.sign(turns[0]); if (turns.some(x => x * way < 0.3) || Math.min(...p.map((_, i) => Math.hypot(...s(i)))) < 0.12 * D) return null;
  const off = i => 180 - between(s(i), s(i + 2)), k = off(0) <= off(1) ? 0 : 1, any = { kind: 'quad', p }, t = off(k) < 9 && { kind: 'trap', p, at: k, slant: off(1 - k) }; return { sure: !t || off(k) < 6, of: t ? [t, any, ring] : [any, ring] };
}

/* the smallest drawing that is read: anything shorter is a dot or a slip of the finger (his page's units) */
export const LEAST = 34;
export function read(points, least = LEAST) {
  const m = points.length > 3 ? measure(points) : null; if (!m || m.D < least) return null;
  const line = { kind: 'line', p: m.line.p }, v = { kind: 'angle', p: m.arms.p }, ring = m.circle && { kind: 'circle', c: m.circle.c, R: m.circle.R }, yes = (...of) => ({ sure: true, of }), ask = (...of) => ({ sure: false, of });
  /* open: a line, or two arms. An arc is neither: it lies nearer to a circle than to two arms */
  const a = m.arms, slight = a.turn < 50 ? 0.0085 : 0.02, leg = Math.min(dist(a.p[0], a.p[1]), dist(a.p[1], a.p[2])) / m.D, bent = a.e < slight && a.turn > 24 && a.turn < 172 && leg > 0.2 && !(m.arc && m.arc.e < a.e * 0.62) && m.len * m.D < 1.12 * (dist(a.p[0], a.p[1]) + dist(a.p[1], a.p[2]));
  if (m.line.waves <= 2 && m.line.e < 0.027 && m.line.far < 0.068 && m.len < 1.1) return bent && m.line.e > 0.017 ? (a.e < m.line.e * 0.3 ? ask(v, line) : yes(line, v)) : yes(line);
  if (bent) return yes(v);
  if (m.gap > 0.3) return null;
  /* closed */
  const t = m.tri, q = m.quad, four = q && m.gap < 0.24 && Math.min(...q.turn) > 40, tri = t && m.gap < 0.24 && Math.min(...t.turn) > 32 && Math.max(...t.turn) < 168 && m.area > 0.045 && { kind: 'tri', p: t.p }, D = m.D, once = m.len2 < 2.95; let out = null;
  if (!once) return null;
  const Q = () => { const r = rect(q.p, D), p = para(q.p, D), R = { kind: 'rect', p: r.p }, P = { kind: 'para', p: p.p }; /* how far from square its sides lean */
    const u = [0, 1].map(i => [p.p[i + 1][0] - p.p[i][0], p.p[i + 1][1] - p.p[i][1]]), skew = Math.abs(90 - between(u[0], u[1])); if (r.least < 0.08) return null; if (p.off < 0.045 && skew > 17) return [skew > 22, ...(skew > 19.5 ? [P, R] : [R, P])]; if (r.off < 0.075) return [true, R, P]; if (p.off < 0.05) return r.off < 0.1 ? [false, R, P] : [true, P, R]; return r.off < 0.1 ? [true, R, P] : null; };
  const round = ring && m.circle.round > 0.6 && m.circle.e < 0.062 && m.area > 0.27 && m.len2 < 2.5, straight = m.six && m.six.e < 0.0088;      /* six straight sides fit that well: not round */
  if (tri && t.e < 0.0245 && !(four && q.e < t.e * 0.45 && q.e < 0.012 && Math.min(...q.turn) > 48)) out = round && t.e > 0.0215 ? ask(tri, ring) : yes(tri, ring);
  else if (four && q.e < 0.0205) { const o = round ? null : other(q.p, D, ring), x = o && o.of[0].slant > 25 ? null : Q(); if (x) out = q.e > 0.0165 && round ? ask(x[1], ring) : { sure: x[0], of: [x[1], x[2], ring] }; else out = o; }
  if (!out && round && !straight) out = q.e < 0.0225 && four ? (x => x ? ask(ring, x[1]) : yes(ring))(Q()) : tri && t.e < 0.03 ? ask(ring, tri) : yes(ring, four ? { kind: 'rect', p: rect(q.p, D).p } : tri || ring);
  if (out) out.of = out.of.filter((x, i, l) => x && l.findIndex(y => y && y.kind === x.kind) === i); return out;
}
