/* From a finger's drawing to a figure and its place on the page (spec tools.md DRAW-03 to DRAW-06). engine/strokes.js says what was
   drawn; here it becomes a figure of engine/figure.js standing where he drew it: the same corners, the same size, the same slant.
   No value is ever given (DRAW-05). Points are in the page's units, y down; a figure's own coordinates have y up. */
import * as F from './figure.js';
import { PITCH, RULE } from './figlay.js';
import { boxOf } from './strokes.js';

const RAD = Math.PI / 180, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), up = p => p.map(([x, y]) => [x, -y]);
const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD, turnOf = t => ((t + 540) % 360) - 180;
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) / 2;
const ccw = p => (area(p) < 0 ? p.slice().reverse() : p), roll = (p, i) => p.slice(i).concat(p.slice(0, i));
const at = (a, v, b) => { const x = [a[0] - v[0], a[1] - v[1]], y = [b[0] - v[0], b[1] - v[1]]; return Math.atan2(Math.abs(x[0] * y[1] - x[1] * y[0]), x[0] * y[0] + x[1] * y[1]) / RAD; };
/* a line he meant to be level is level */
export const LEVEL = 7;
const level = t => (Math.abs(turnOf(t)) <= LEVEL ? 0 : turnOf(t));
/* the numbering of the corners that leans least: with three or four to choose from, the base ends up at the bottom */
const least = (p, lean) => p.map((_, i) => roll(p, i)).sort((a, b) => Math.abs(turnOf(lean(a))) - Math.abs(turnOf(lean(b))))[0];

/* what a drawn shape could also be, the closest first (Other shape, DRAW-05): nearly right and nearly equal are offered, never assumed */
export function choices(of) {
  const o = of.slice(), t = of.find(s => s.kind === 'tri');
  if (t) {
    const p = t.p, a = p.map((v, i) => at(p[(i + 1) % 3], v, p[(i + 2) % 3])), l = p.map((v, i) => dist(p[(i + 1) % 3], p[(i + 2) % 3])), more = [];
    const same = i => Math.abs(l[(i + 1) % 3] - l[(i + 2) % 3]) / Math.max(l[(i + 1) % 3], l[(i + 2) % 3]), k = [0, 1, 2].sort((x, y) => same(x) - same(y))[0], q = [0, 1, 2].sort((x, y) => Math.abs(a[x] - 90) - Math.abs(a[y] - 90))[0];
    if (Math.abs(a[q] - 90) < 9) more.push({ kind: 'right', p, at: q, off: Math.abs(a[q] - 90) / 9 });
    if (a.every(x => Math.abs(x - 60) < 8)) more.push({ kind: 'equi', p, off: 0 }); if (same(k) < 0.1) more.push({ kind: 'iso', p, at: k, off: same(k) / 0.1 });
    o.splice(o.indexOf(t) + 1, 0, ...more.sort((x, y) => x.off - y.off));
  }
  return o.slice(0, 4);
}
/* the figure for a drawn shape: { kind, g, turn } in figure.js's terms */
function core(s) {
  if (s.kind === 'circle') return {};
  let p = up(s.p); const len = i => dist(p[i], p[(i + 1) % p.length]);
  if (s.kind === 'line') { if (p[0][0] > p[1][0] + 1e-9 || Math.abs(p[0][0] - p[1][0]) <= 1e-9 && p[0][1] < p[1][1]) p.reverse(); const t = dir(p[0], p[1]), v = Math.abs(Math.abs(t) - 90) <= 4 ? Math.sign(t) * 90 : t; return { turn: level(v) }; }
  if (s.kind === 'angle') { const g = turnOf(dir(p[1], p[0]) - dir(p[1], p[2])); if (g < 0) p.reverse(); return { g: [dist(p[0], p[1]), dist(p[1], p[2]), Math.abs(g)], turn: level(dir(p[1], p[2])) }; }
  if (s.kind === 'tri') { p = least(ccw(p), q => dir(q[1], q[2])); return { g: [len(0), len(1), at(p[0], p[1], p[2])], turn: level(dir(p[1], p[2])) }; }
  if (s.kind === 'right') { const c = p[s.at]; p = ccw(p); p = roll(p, (p.indexOf(c) + 2) % 3); return { g: [len(0), len(1), 90], turn: level(dir(p[1], p[2])) }; }
  if (s.kind === 'iso') { const c = p[s.at]; p = ccw(p); p = roll(p, p.indexOf(c)); const l = (len(0) + len(2)) / 2, b = Math.min(len(1), l * 1.98); return { g: [l, b, Math.acos(b / 2 / l) / RAD], turn: level(dir(p[1], p[2])) }; }
  if (s.kind === 'equi') { p = least(ccw(p), q => dir(q[1], q[2])); return { turn: level(dir(p[1], p[2])) }; }
  p = least(ccw(p), q => dir(q[0], q[1])); return { g: [len(0), len(1), s.kind === 'rect' ? 90 : at(p[0], p[1], p[2])], turn: level(dir(p[0], p[1])) };
}

/* o: { first, u, free, fs: the size of his writing, left, right: how far the paper may be used, top: its first line, pad: a note's own edge }
   -> { fig, x, y }: the figure and the place of its note, or null */
export function toFigure(s, o) {
  const b = s.kind === 'circle' ? { l: s.c[0] - s.R, r: s.c[0] + s.R, t: s.c[1] - s.R, b: s.c[1] + s.R, w: 2 * s.R, h: 2 * s.R } : boxOf(s.p), side = o.fs * 2.5;
  /* the frame that makes the layout (figlay.js fitted) draw it exactly as large as he did */
  const w = Math.max(F.W_MIN, Math.min(F.W_MAX, o.right - o.left, Math.ceil(b.w * 0.2 / 0.6 < side ? b.w / 0.6 : b.w + 2 * side))), n = Math.max(F.LINES_MIN, Math.min(F.LINES_MAX, Math.ceil((Math.max(30, b.h) + o.fs * 1.75 - RULE) / PITCH - 0.02) + 2));
  const f0 = F.make(s.kind, { first: o.first, u: o.u, lines: n, free: o.free }), c = core(s), fig = f0 && F.patch(f0, { w, ...(c.g ? { g: c.g } : {}), ...(c.turn ? { turn: c.turn } : {}) }); if (!fig) return null;
  const base = RULE + PITCH * (n - 2);
  return { fig, ...stand((b.l + b.r) / 2 - w / 2, b.b - base, w, n, o) };
}
/* on the paper's lines, inside its edges */
function stand(x, y, w, n, o) { return { x: Math.round(Math.max(o.left, Math.min(o.right - w, x))) || 0, y: o.top + Math.max(0, Math.round((y - o.top) / PITCH)) * PITCH }; }

/* his strokes (lists of points of the page) as a figure of their own, every point where the finger was -> { fig, x, y } or null when
   there is too much of it */
export function toDrawing(strokes, o) {
  const b = boxOf(strokes.flat()), x = Math.round(Math.max(o.left, Math.min(b.l - 6, o.right - F.W_MIN))), y = o.top + Math.max(0, Math.floor((b.t - 3 - o.top) / PITCH)) * PITCH;
  const n = Math.max(F.LINES_MIN, Math.ceil((b.b + 3 - y) / PITCH)), h = n * PITCH, w = Math.max(F.W_MIN, Math.min(F.W_MAX, o.right - x, Math.ceil(b.r - x + 6)));
  if (n > F.LINES_MAX) return null; const ink = strokes.map(s => s.flatMap(p => [p[0] - x, p[1] - y])); if (F.inkSize(ink) > F.INK_MAX || ink.length > F.STROKES_MAX) return null;
  const fig = F.clean({ kind: 'ink', lines: n, w, size: [w, h], ink }); return fig && fig.ink.length === ink.length ? { fig, x, y } : null;
}
/* the strokes of a drawing back as points of the page; at: where its frame stands there, k: how much larger it is drawn */
export const pointsOf = (fig, at0, k = 1) => fig.ink.map(s => { const o = []; for (let i = 0; i < s.length; i += 2) o.push([at0[0] + s[i] * k, at0[1] + s[i + 1] * k]); return o; });
