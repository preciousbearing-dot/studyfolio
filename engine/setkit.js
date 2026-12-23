/* Ruler, protractor and compass: the sums (spec tools.md SET-01, SET-02). No screen here. Points are in the page's units, y down;
   angles in degrees, turning the way a clock does, as the screen has them. src/js/setkit.js draws the instruments. */
import * as F from './figure.js';
import { PITCH } from './figlay.js';

const RAD = Math.PI / 180;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), norm = t => ((t % 360) + 360) % 360, half = t => { const v = norm(t); return v > 180 ? v - 360 : v; };
export const dirOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD, go = (p, t, l) => [p[0] + l * Math.cos(t * RAD), p[1] + l * Math.sin(t * RAD)];

/* what one unit is, in page units: { k, u, about, own }. Never the phone's glass (SET-02).
   A shape drawn to scale: its own. A rough one with a length written on it: from that length, and only "about".
   With no length written: the paper's, a line space to the centimetre; on clear paper that is exact, beside a rough shape "about" */
export function scaleOf(fig, g) {
  const paper = { k: PITCH, u: 'cm', about: !!fig, own: false }; if (!fig || !g || fig.kind === 'ink') return paper;
  const s = F.solve(fig); if (s.done && !s.sizeOnly && !s.err && !fig.free && !g.nts && g.k > 0) return Object.values(fig.val).some(v => F.isNum(v.t)) ? { k: g.k, u: s.unit || '', about: false, own: true } : paper;
  for (const p of F.parts(fig)) { const v = fig.val[p.id]; if (p.t !== 'seg' || !v || !F.isNum(v.t) || !g.pts[p.of[0]] || !g.pts[p.of[1]]) continue; const l = dist(g.pts[p.of[0]], g.pts[p.of[1]]), n = F.numOf(fig, p.id, v.u || ''); if (l > 1 && n > 0) return { k: l / n, u: v.u || '', about: true, own: true }; }
  return paper;
}
/* the marks of a ruler: px is how large one unit is on the glass -> { minor, major } in units, 1, 2 or 5 of some power of ten */
const nice = least => { const e = Math.floor(Math.log10(least)), b = 10 ** e; for (const m of [1, 2, 5, 10]) if (m * b >= least * (1 - 1e-9)) return m * b; return 10 * b; };
export function ticks(px) {
  const major = nice(30 / px), lead = +(major / 10 ** Math.floor(Math.log10(major) + 1e-9)).toFixed(0), way = lead === 5 ? [10, 5] : lead === 2 ? [20, 10, 4, 2] : [10, 5, 2]; let n = 1; for (const w of way) if (major / w * px >= 4.6) { n = w; break; }
  return { major, minor: major / n, n, fine: Math.min(major / n, nice(1.8 / px)) };
}
const places = s => Math.max(0, Math.min(6, -Math.floor(Math.log10(s) + 1e-9)));
/* by hand: a mark of the ruler when he is nearly on it, else the finest step that can be told apart on the glass */
export const byHand = (v, t, px) => { const m = toStep(v, t.minor); return Math.abs(m - v) * px < 3 ? m : toStep(v, t.fine); };
export const toStep = (v, s) => +(Math.round(v / s) * s).toFixed(places(s) + 1);
/* a length as he reads it: to the ruler's own small mark; "about" for a rough drawing */
export function say(len, sc, step) { const v = len / sc.k, t = String(+v.toFixed(places(step))); return (sc.about ? 'about ' : '') + t + (sc.u ? ' ' + sc.u : ''); }

/* everything there is to hold on to in a figure as drawn (g from figlay.js), its frame at o on the page:
   { pts: [{ p, id, name }], segs: [[a, b]], arcs: [{ c, r, from, turn }], x: the crossings } */
export function holds(fig, g, o) {
  const at = p => [p[0] + o[0], p[1] + o[1]], pts = Object.keys(g.pts || {}).map(id => ({ p: at(g.pts[id]), id, name: fig.names[id] || '' })), segs = (g.lines || []).filter(l => l.a && l.b).map(l => [at(l.a), at(l.b)]), arcs = (g.circles || []).map(c => ({ c: at(c.c), r: c.r, from: 0, turn: 360 }));
  for (const c of g.cons || []) if (c.a) segs.push([at(c.a), at(c.b)]); else arcs.push({ c: at(c.c), r: c.r, from: c.turn < 0 ? c.from + c.turn : c.from, turn: Math.abs(c.turn) });
  const x = [], add = p => { if (!pts.some(q => dist(q.p, p) < 2) && !x.some(q => dist(q, p) < 2)) x.push(p); }, all = [...segs.slice(0, 40).map(s => ({ s })), ...arcs.slice(0, 40).map(a => ({ a }))];
  for (let i = 0; i < all.length && x.length < 80; i++) for (let j = i + 1; j < all.length; j++) for (const p of meet(all[i], all[j])) add(p);
  return { pts, segs, arcs, x };
}
const onArc = (a, p) => a.turn >= 359.9 || norm(dirOf(a.c, p) - a.from + 1) <= a.turn + 2;
function meet(m, n) {
  if (m.s && n.s) { const [a, b] = m.s, [c, d] = n.s, u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]], z = u[0] * v[1] - u[1] * v[0]; if (Math.abs(z) < 1e-6 * Math.hypot(...u) * Math.hypot(...v)) return []; const t = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / z, w = ((c[0] - a[0]) * u[1] - (c[1] - a[1]) * u[0]) / z, e = 1.5 / Math.hypot(...u), h = 1.5 / Math.hypot(...v); return t >= -e && t <= 1 + e && w >= -h && w <= 1 + h ? [[a[0] + t * u[0], a[1] + t * u[1]]] : []; }
  if (m.a && n.a) { const d = dist(m.a.c, n.a.c), [r, q] = [m.a.r, n.a.r]; if (d < 1e-6 || d > r + q || d < Math.abs(r - q)) return []; const a = (r * r - q * q + d * d) / 2 / d, h = Math.sqrt(Math.max(0, r * r - a * a)), t = dirOf(m.a.c, n.a.c), b = go(m.a.c, t, a); return [go(b, t + 90, h), go(b, t - 90, h)].filter(p => onArc(m.a, p) && onArc(n.a, p)); }
  const [a, b] = (m.s || n.s), q = m.a || n.a, u = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...u); if (l < 1e-6) return []; const f = [a[0] - q.c[0], a[1] - q.c[1]], B = (f[0] * u[0] + f[1] * u[1]) / l, D = B * B - (f[0] * f[0] + f[1] * f[1] - q.r * q.r); if (D < 0) return [];
  return [-B - Math.sqrt(D), -B + Math.sqrt(D)].filter(t => t >= -1.5 && t <= l + 1.5).map(t => [a[0] + u[0] * t / l, a[1] + u[1] * t / l]).filter(p => onArc(q, p));
}
/* the nearest thing to hold on to within d: a point first, then a crossing, then a line -> { p, id, name } or null */
export function snap(H, p, d) {
  let b = null, w = d; for (const q of H.pts) { const e = dist(q.p, p); if (e < w) { w = e; b = q; } } if (b) return b;
  for (const q of H.x) { const e = dist(q, p); if (e < w) { w = e; b = { p: q, name: '' }; } } if (b) return b; w = d * 0.6;
  for (const [a, c] of H.segs) { const l = dist(a, c); if (l < 1e-6) continue; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (c[0] - a[0]) + (p[1] - a[1]) * (c[1] - a[1])) / l / l)), q = [a[0] + t * (c[0] - a[0]), a[1] + t * (c[1] - a[1])], e = dist(q, p); if (e < w) { w = e; b = { p: q, name: '', on: [a, c] }; } }
  return b;
}
/* the directions there are to line up with from a place: to every point and crossing, and along a line it is on */
export const ways = (H, p) => [...H.pts.map(q => ({ p: q.p, name: q.name, id: q.id })), ...H.x.map(q => ({ p: q, name: '' }))].filter(q => dist(q.p, p) > 14).map(q => ({ ...q, t: dirOf(p, q.p) }));
/* an angle turned by hand: to a point he is nearly in line with, else a whole 15°, else a whole degree */
export function snapTurn(t, to, near = 3) { let b = null, w = near; for (const q of to) { const e = Math.abs(half(t - q.t)); if (e < w) { w = e; b = q; } } if (b) return { t: half(b.t), to: b }; const c = Math.round(t / 15) * 15; return { t: half(Math.abs(t - c) < 2 ? c : Math.round(t)) }; }
/* which points lie along an edge from p in direction t, how far -> [{ d, name }] */
export const along = (H, p, t, l) => [...H.pts, ...H.x.map(q => ({ p: q, name: '' }))].map(q => { const v = [q.p[0] - p[0], q.p[1] - p[1]], c = Math.cos(t * RAD), s = Math.sin(t * RAD); return { ...q, d: v[0] * c + v[1] * s, off: Math.abs(v[1] * c - v[0] * s) }; }).filter(q => q.off < 2 && q.d > -2 && q.d < l).sort((a, b) => a.d - b.d);
/* the angle read at c between the zero line (direction t) and a way, on the side the protractor covers: 0 to 180 or null */
export function read(t, way) { const v = norm(t - way); return v <= 180.0001 ? v : v > 359.5 ? 0 : v < 180.5 ? 180 : null; }
/* turning the pencil: the arc so far, followed round and round, never more than once round */
export function wind(arc, t) { const d = half(t - arc.now), sum = Math.max(-360, Math.min(360, arc.sum + d)); return { ...arc, now: t, sum }; }
/* the two shapes a page is given: from the page (y down) to a figure's own points (y up) */
export const inFig = (g, o, p) => [(p[0] - o[0] - g.ox) / g.k, (g.oy - p[1] + o[1]) / g.k];
export const arcIn = (g, o, a) => ({ c: inFig(g, o, a.c), r: a.r / g.k, from: norm(-(a.from + (a.sum < 0 ? 0 : a.sum))), turn: Math.min(360, Math.abs(a.sum)) });
