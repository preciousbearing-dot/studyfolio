/* Graphs (spec tools.md DIA-04): the sums only, no drawing. Scales as a book chooses them, the smooth curve through his points,
   a line of best fit, what can be read off a graph, and the runs of an equation's graph.
   A point is [x, y] in the graph's own numbers. A curve is a list of pieces { a, b, ya, yb, ma, mb }: a cubic from x = a to b. */

/* ---------- axes ---------- */
const tidy = v => (v === 0 ? 0 : +v.toPrecision(12));
/* the steps a scale is written in: 1, 2 or 5 and their tens. The smallest that is not under v */
export function niceStep(v) { if (!(v > 0) || !Number.isFinite(v)) return 1; const p = 10 ** Math.floor(Math.log10(v) + 1e-12); for (const k of [1, 2, 5, 10]) if (k * p >= v * (1 - 1e-9)) return tidy(k * p); return tidy(10 * p); }
/* a scale for these numbers with at most `room` steps (2 cm each on the page): zero is on it unless the numbers are far from zero */
export function scaleFor(vals, room, zero = true) {
  const v = vals.filter(Number.isFinite); let lo = v.length ? Math.min(...v) : 0, hi = v.length ? Math.max(...v) : room; if (zero || lo <= 0 && hi >= 0) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (lo === hi) { if (lo === 0) hi = 1; else { lo -= Math.abs(lo) / 2; hi += Math.abs(hi) / 2; } }
  for (let step = niceStep((hi - lo) / room), n = 0; n < 6; n++, step = niceStep(step * 1.5)) { const a = Math.floor(lo / step + 1e-9), b = Math.ceil(hi / step - 1e-9); if (b - a <= room) return { min: tidy(a * step), max: tidy(b * step), step }; }
  return { min: lo, max: hi, step: hi - lo };
}
export function ticks({ min, max, step }) { const o = []; if (!(step > 0) || (max - min) / step > 200) return o; for (let k = Math.ceil(min / step - 1e-9); k * step <= max + step * 1e-9; k++) o.push(tidy(k * step)); return o; }

/* ---------- the curve through his points ---------- */
/* one y for each x, from left to right; two different y at one x cannot be on one curve */
export function inOrder(pts) {
  const s = pts.filter(p => p.every(Number.isFinite)).slice().sort((a, b) => a[0] - b[0]), o = []; for (const p of s) { const q = o[o.length - 1]; if (q && Math.abs(q[0] - p[0]) < 1e-12 * Math.max(1, Math.abs(p[0]))) { if (Math.abs(q[1] - p[1]) > 1e-9 * Math.max(1, Math.abs(p[1]))) return null; } else o.push(p); } return o;
}
/* the slope at point i of the polynomial through the points of w */
function slopeAt(p, w, i) { let m = 0; const x = p[i][0]; for (const j of w) { let d = 0, den = 1; for (const k of w) if (k !== j) den *= p[j][0] - p[k][0]; for (const l of w) { if (l === j) continue; let t = 1; for (const k of w) if (k !== j && k !== l) t *= x - p[k][0]; d += t; } m += p[j][1] * d / den; } return m; }
const around = (n, i, k) => { const a = Math.max(0, Math.min(n - k, i - (k >> 1))); return Array.from({ length: Math.min(k, n) }, (_, q) => a + q); };
/* do these points lie on a cubic, as nearly as a table with rounded numbers can say? */
function onCubic(p, w) { const x = w.map(i => p[i][0]); let d = w.map(i => p[i][1]), was = d; for (let k = 1; k < w.length; k++) { was = d; d = d.slice(1).map((v, i) => (v - was[i]) / (x[i + k] - x[i])); } return w.length < 5 || Math.abs(d[0]) * (x[4] - x[0]) <= 0.35 * Math.max(...was.map(Math.abs)); }
/* smooth through every point. A parabola or a cubic he has plotted comes out as itself; where five points do not agree on one
   slope (a point plotted wrong, readings of an experiment) only its neighbours decide, so one bad point does not bend the rest */
export function smooth(pts) {
  const p = inOrder(pts); if (!p || p.length < 2) return null; const n = p.length;
  const m = p.map((_, i) => { if (n === 2) return (p[1][1] - p[0][1]) / (p[1][0] - p[0][0]); const three = slopeAt(p, around(n, i, 3), i); if (n < 4) return three; const five = slopeAt(p, around(n, i, 5), i), w = around(n, i, 3), c = w.slice(1).map((k, q) => (p[k][1] - p[w[q]][1]) / (p[k][0] - p[w[q]][0])), wide = Math.abs(c[1] - c[0]); return Math.abs(five - three) <= wide * 0.75 + 1e-12 || onCubic(p, around(n, i, 5)) ? five : three; });
  return p.slice(1).map((q, i) => ({ a: p[i][0], b: q[0], ya: p[i][1], yb: q[1], ma: m[i], mb: m[i + 1] }));
}
export const straight = pts => { const p = inOrder(pts); return p && p.length > 1 ? p.slice(1).map((q, i) => { const m = (q[1] - p[i][1]) / (q[0] - p[i][0]); return { a: p[i][0], b: q[0], ya: p[i][1], yb: q[1], ma: m, mb: m }; }) : null; };
/* the piece as a cubic in t = x − a: y = c0 + c1 t + c2 t² + c3 t³ */
const cubic = s => { const h = s.b - s.a, d = (s.yb - s.ya) / h; return [s.ya, s.ma, (3 * d - 2 * s.ma - s.mb) / h, (s.ma + s.mb - 2 * d) / (h * h)]; };
const pieceAt = (c, x) => c.find(s => x >= s.a - 1e-9 * (s.b - s.a) && x <= s.b + 1e-9 * (s.b - s.a));
export function yAt(c, x) { const s = pieceAt(c, x); if (!s) return null; const k = cubic(s), t = x - s.a; return k[0] + t * (k[1] + t * (k[2] + t * k[3])); }
export function slope(c, x) { const s = pieceAt(c, x); if (!s) return null; const k = cubic(s), t = x - s.a; return k[1] + t * (2 * k[2] + 3 * t * k[3]); }
/* roots of c0 + c1 t + c2 t² + c3 t³ between 0 and h: found between its turning points, so none is missed */
function rootsIn(k, h) {
  const f = t => k[0] + t * (k[1] + t * (k[2] + t * k[3])), size = Math.max(...k.map((c, i) => Math.abs(c) * h ** i), 1e-300), eps = size * 1e-11; if (Math.max(Math.abs(f(0)), Math.abs(f(h)), Math.abs(f(h / 3)), Math.abs(f(h / 2))) < eps) return null;
  const cut = [0, ...quad(3 * k[3], 2 * k[2], k[1]).filter(t => t > 0 && t < h), h], o = [];
  for (const t of cut) if (Math.abs(f(t)) <= eps) o.push(t);
  for (let i = 1; i < cut.length; i++) { let a = cut[i - 1], b = cut[i]; const fa = f(a); if (Math.abs(fa) <= eps || Math.abs(f(b)) <= eps || fa * f(b) > 0) continue; for (let n = 0; n < 80; n++) { const m = (a + b) / 2; if (f(m) * fa > 0) a = m; else b = m; } o.push((a + b) / 2); }
  return o.sort((a, b) => a - b);
}
function quad(a, b, c) { if (Math.abs(a) < 1e-14 * (Math.abs(b) + Math.abs(c))) return b ? [-c / b] : []; const D = b * b - 4 * a * c; if (D < 0) return []; const q = -(b + (b < 0 ? -1 : 1) * Math.sqrt(D)) / 2; return (q ? [q / a, c / q] : [0]).sort((x, y) => x - y); }
const once = (l, gap) => l.sort((a, b) => a - b).filter((x, i) => !i || x - l[i - 1] > gap);
const width = c => c[c.length - 1].b - c[0].a;
/* where the curve has this y (0 for the roots). A stretch that lies along it has no one answer and is left out */
export function xAt(c, y) { const o = []; for (const s of c) { const k = cubic(s); k[0] -= y; for (const t of rootsIn(k, s.b - s.a) || []) o.push(s.a + t); } return once(o, width(c) * 1e-7); }
/* the highest and lowest points between the ends, where the curve turns */
export function turns(c) {
  const o = [], W = width(c); for (const s of c) { const k = cubic(s), h = s.b - s.a; for (const t of quad(3 * k[3], 2 * k[2], k[1])) if (t >= -h * 1e-9 && t <= h * (1 + 1e-9)) o.push(s.a + t); }
  return once(o, W * 1e-6).flatMap(x => { const e = W * 1e-4; if (x - e < c[0].a || x + e > c[c.length - 1].b) return []; const y = yAt(c, x), l = yAt(c, x - e), r = yAt(c, x + e); return l < y && r < y ? [{ x, y, top: true }] : l > y && r > y ? [{ x, y, top: false }] : []; });
}
/* where two graphs meet, between the ends they share */
export function meets(c, d) {
  const o = [], cuts = once([...c, ...d].flatMap(s => [s.a, s.b]), 1e-12);
  for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1], b = cuts[i], m = (a + b) / 2, p = pieceAt(c, m), q = pieceAt(d, m); if (!p || !q) continue; const at = s => { const k = cubic(s), t = a - s.a; return [k[0] + t * (k[1] + t * (k[2] + t * k[3])), k[1] + t * (2 * k[2] + 3 * t * k[3]), k[2] + 3 * t * k[3], k[3]]; }, u = at(p), v = at(q); for (const t of rootsIn(u.map((x, j) => x - v[j]), b - a) || []) o.push(a + t); }
  return once(o, Math.max(width(c), width(d)) * 1e-7).map(x => [x, yAt(c, x) ?? yAt(d, x)]);
}
/* the straight line nearest to the points: through their mean, as it is taught */
export function bestFit(pts) {
  const n = pts.length; if (n < 2) return null; const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n; let sx = 0, sxy = 0; for (const [x, y] of pts) { sx += (x - mx) ** 2; sxy += (x - mx) * (y - my); }
  if (sx < 1e-18 * Math.max(1, mx * mx)) return null; const m = sxy / sx; return { m, c: my - m * mx, mean: [mx, my] };
}

/* ---------- an equation's graph (equation.js reads what he typed) ---------- */
/* the equation's graph between two x: runs of points, broken where it has no value or leaps (1 ÷ x, tan x). `y0`, `y1`: what the
   paper shows, so a leap is told from a steep climb */
export function plot(at, a, b, y0, y1, n = 240) {
  const runs = [], H = y1 - y0; let cur = []; const end = () => { if (cur.length > 1) runs.push(cur); cur = []; }, close = (x, y, u, v) => { for (let i = 0; i < 40; i++) { const m = (x + u) / 2, w = at(m); if (w === null) return false; if (Math.abs(w - y) > Math.abs(v - w)) { u = m; v = w; } else { x = m; y = w; } } return Math.abs(v - y) < H * 1e-3 + Math.abs(v) * 1e-6; };
  /* where it begins or ends inside the paper (√x at 0), as near as numbers go; not where it runs away (1 ÷ x) */
  const edge = ([x, y], u, first) => { const x0 = x, yy = y; for (let k = 0; k < 50; k++) { const m = (x + u) / 2, w = at(m); if (w === null) u = m; else { x = m; y = w; } } if (x !== x0 && Math.abs(y - yy) < H / 4) cur.push(first ? [+x.toPrecision(12) || 0, y] : [x, y]); };
  let last = null; for (let i = 0; i <= n; i++) { const x = tidy(a + (b - a) * i / n), y = at(x); if (y === null) { if (last) edge(last, x); end(); last = null; continue; } if (!last && i) { const e = [x, y]; edge(e, tidy(a + (b - a) * (i - 1) / n), true); } if (last && Math.abs(y - last[1]) > H / 4 && !close(last[0], last[1], x, y)) end(); cur.push([x, y]); last = [x, y]; } end(); return runs;
}
