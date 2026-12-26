/* A solid as a figure of a note (spec tools.md DIA-06): what is kept and where it stands. The sums are solid.js, the drawing soliddraw.js.
   { kind:'solid', is: a kind of SOLIDS, v: { id: as typed }, u: the unit, pi: '', '22/7' or '3.142', rest: show what was found, size, lines }
   v holds the lengths he gave, and the volume (V) when he gave that. A value is a number, a sum such as 5√3, or one letter. */
import { PITCH, RULE, W } from './graphfig.js';
import { sum, shown, nodesOf, SUM_MAX } from './value.js';
import { SOLIDS, PIS, complete, results, answer, letterOf } from './solid.js';

export { PITCH, RULE, W, SOLIDS, PIS, nodesOf, answer, letterOf };
export const SIZES = { s: [250, 6], m: [320, 8], l: [400, 10] }, UNITS = ['', 'mm', 'cm', 'm', 'km'], KINDS = Object.keys(SOLIDS);
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), LETTER = /^[a-zθ]$/;
export const idsOf = f => [...SOLIDS[f.is].q.map(q => q[0]), 'V'], nameOf = (f, id) => (id === 'V' ? 'Volume' : SOLIDS[f.is].q.find(q => q[0] === id)[2]);
/* may this stand in a box: {} , or { why, unfinished } */
export function judge(t) { if (LETTER.test(t)) return {}; const s = sum(t); return s.why ? { why: s.why, unfinished: s.unfinished } : {}; }
export const setVal = (f, id, t) => { const v = { ...f.v }; if (t) v[id] = t; else delete v[id]; return clean({ ...f, v }); };
export const givenOf = f => Object.fromEntries(Object.entries(f.v).filter(([, t]) => !LETTER.test(t)).map(([id, t]) => [id, { t, v: sum(t).v }]));
const DONE = new WeakMap();
export function solved(f) { let d = DONE.get(f); if (!d) DONE.set(f, d = { ...complete(f.is, givenOf(f), f.pi), list: results(f.is, givenOf(f), f.pi) }); return d; }

/* ---------- where it stands ---------- */
const ratio = (l, d) => { const k = l.filter(Boolean), a = k.length ? k.reduce((p, q) => p + q, 0) / k.length : 1; return l.map((v, i) => Math.max(a * .4, Math.min(a * 2.2, v || a * d[i]))); };
const E = .26, CACHE = new WeakMap(), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n1 = x => Math.round(x * 10) / 10, P = p => `${n1(p[0])} ${n1(p[1])}`;
/* { w, h, faces: [path, shade], solid: [path], dash: [path], marks: { id: { a, b, at, n } } }: a length from a to b, its label going out from `at` along n.
   out: { room, x, y, n, bar }: a label wider than room does not fit there and stands at x, y instead, beside a measure of its own (bar) */
export function dims(f) {
  let d = CACHE.get(f); if (d) return d; const [w, lines] = SIZES[f.size], h = lines * PITCH, top = 24, foot = h - 32, AW = w - 110, AH = foot - top, K = solved(f).v, N = id => (K[id] ? K[id].n : 0), marks = {}, faces = [], line = [], dash = [], m = (id, a, b, n, at = mid(a, b), out) => { marks[id] = { a, b, at, n, ...(out ? { out } : {}) }; }, L = (...p) => 'M' + p.map(P).join('L'), cx = w / 2;
  if (['cube', 'cuboid', 'pyr', 'prism'].includes(f.is)) {
    const [l, b, t] = f.is === 'cube' ? [1, 1, 1] : f.is === 'prism' ? ratio([N('b'), N('l'), N('h')], [1, 1.5, .9]) : ratio([N('l'), N('b'), N('h')], [1.3, 1, 1.05]), s = Math.min(AW / (l + .5 * b), AH / (t + .34 * b)), X = l * s, Y = t * s, Z = [.5 * b * s, .34 * b * s], x0 = cx - (X + Z[0]) / 2, y0 = top + (AH + Y + Z[1]) / 2, q = (i, j, k) => [x0 + i * X + k * Z[0], y0 - j * Y - k * Z[1]], v = q;
    if (f.is === 'pyr') { const c = q(.5, 0, .5), a = [c[0], Math.max(top, c[1] - Y)], B = [q(0, 0, 0), q(1, 0, 0), q(1, 0, 1), q(0, 0, 1)]; faces.push([L(a, B[0], B[1]) + 'Z', 1], [L(a, B[1], B[2]) + 'Z', 2]); line.push(L(B[0], B[1], B[2], a, B[0]), L(B[1], a)); dash.push(L(B[0], B[3], B[2]), L(B[3], a), L(a, c)); line.push(['thin', L([c[0] + 8, c[1]], [c[0] + 8, c[1] - 8], [c[0], c[1] - 8])]); m('l', B[0], B[1], [0, 1]); m('b', B[1], B[2], [.8, .6]); m('h', a, c, [-1, 0], [c[0], a[1] + (c[1] - a[1]) * .6], { room: (c[0] - B[3][0]) * .6 - 4, x: B[0][0] - 12, y: mid(a, c)[1], n: [-1, 0], bar: [a[1], c[1]] }); }
    else if (f.is === 'prism') { const F = [q(0, 0, 0), q(1, 0, 0), q(.5, 1, 0)], G = [q(0, 0, 1), q(1, 0, 1), q(.5, 1, 1)], c = q(.5, 0, 0); faces.push([L(F[1], G[1], G[2], F[2]) + 'Z', 2], [L(...F) + 'Z', 1]); line.push(L(...F) + 'Z', L(F[1], G[1], G[2], F[2]), ['thin', L([c[0] + 8, c[1]], [c[0] + 8, c[1] - 8], [c[0], c[1] - 8])]); dash.push(L(F[0], G[0], G[1]), L(G[0], G[2]), L(F[2], c)); m('b', F[0], F[1], [0, 1]); m('h', F[2], c, [-1, 0], [c[0], c[1] - Y * .36], { room: X * .32 - 4, x: F[0][0] - 12, y: c[1] - Y * .6, n: [-1, 0], bar: [F[2][1], c[1]] }); m('l', F[1], G[1], [.8, .6]); }
    else { faces.push([L(v(0, 0, 0), v(1, 0, 0), v(1, 1, 0), v(0, 1, 0)) + 'Z', 1], [L(v(1, 0, 0), v(1, 0, 1), v(1, 1, 1), v(1, 1, 0)) + 'Z', 2], [L(v(0, 1, 0), v(1, 1, 0), v(1, 1, 1), v(0, 1, 1)) + 'Z', 3]); line.push(L(v(0, 0, 0), v(1, 0, 0), v(1, 1, 0), v(0, 1, 0)) + 'Z', L(v(1, 0, 0), v(1, 0, 1), v(1, 1, 1), v(1, 1, 0)), L(v(0, 1, 0), v(0, 1, 1), v(1, 1, 1))); dash.push(L(v(0, 0, 0), v(0, 0, 1), v(1, 0, 1)), L(v(0, 0, 1), v(0, 1, 1))); m(f.is === 'cube' ? 'a' : 'l', v(0, 0, 0), v(1, 0, 0), [0, 1]); if (f.is === 'cuboid') { m('b', v(1, 0, 0), v(1, 0, 1), [.8, .6]); m('h', v(0, 0, 0), v(0, 1, 0), [-1, 0]); } }
  } else {
    const R = N('R') || N('r') || 1, hN = N('h'), big = f.is === 'frus' ? N('R') : N('r'), t = big && hN ? Math.max(.7, Math.min(4, hN / big)) : f.is === 'frus' ? 1.5 : 2.1, ball = f.is === 'sph', dome = f.is === 'hemi', tall = ball ? 2 : dome ? 1 + E : f.is === 'cone' ? t + E : f.is === 'frus' ? t + E * 1.6 : t + 2 * E, r = Math.min(AW / 2, AH / tall), H = t * r, y1 = top + (AH + tall * r) / 2 - (ball ? r : r * E), y0 = y1 - H, oval = (y, q, up = false) => { const e = q * E; (up ? line : dash).push(`M${n1(cx - q)} ${n1(y)}A${n1(q)} ${n1(e)} 0 0 1 ${n1(cx + q)} ${n1(y)}`); line.push(`M${n1(cx - q)} ${n1(y)}A${n1(q)} ${n1(e)} 0 0 0 ${n1(cx + q)} ${n1(y)}`); }, rad = (id, y, q, n = [0, -1], at) => { line.push(['thin', L([cx, y], [cx + q, y])]); m(id, [cx, y], [cx + q, y], n, at, at ? undefined : { room: q - 14, x: cx + q, y, n: [1, 0] }); };
    if (ball) { faces.push([`M${n1(cx - r)} ${n1(y1)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`, 1]); line.push(faces[0][0]); oval(y1, r); rad('r', y1, r); }
    else if (dome) { faces.push([`M${n1(cx - r)} ${n1(y1)}A${n1(r)} ${n1(r)} 0 0 1 ${n1(cx + r)} ${n1(y1)}A${n1(r)} ${n1(r * E)} 0 0 1 ${n1(cx - r)} ${n1(y1)}Z`, 1]); line.push(`M${n1(cx - r)} ${n1(y1)}A${n1(r)} ${n1(r)} 0 0 1 ${n1(cx + r)} ${n1(y1)}`); oval(y1, r); rad('r', y1, r); }
    else {
      const q = f.is === 'cyl' ? r : f.is === 'cone' ? 0 : r * Math.max(.25, Math.min(.85, N('R') && N('r') ? N('r') / R : .55)); faces.push([`M${n1(cx - q)} ${n1(y0)}L${n1(cx - r)} ${n1(y1)}A${n1(r)} ${n1(r * E)} 0 0 0 ${n1(cx + r)} ${n1(y1)}L${n1(cx + q)} ${n1(y0)}Z`, 1]); line.push(L([cx - q, y0], [cx - r, y1]), L([cx + q, y0], [cx + r, y1])); oval(y1, r); if (q) { faces.push([`M${n1(cx - q)} ${n1(y0)}a${n1(q)} ${n1(q * E)} 0 1 0 ${n1(2 * q)} 0a${n1(q)} ${n1(q * E)} 0 1 0 ${n1(-2 * q)} 0Z`, 3]); oval(y0, q, true); }
      rad(f.is === 'frus' ? 'R' : 'r', y1, r); if (f.is === 'frus') rad('r', y0, q, [0, -1], [cx + q / 2, y0 - q * E]);
      if (f.is === 'cyl') m('h', [cx - r, y0], [cx - r, y1], [-1, 0]); else { dash.push(L([cx, y0], [cx, y1])); m('h', [cx, y0], [cx, y1], [-1, 0], [cx, y0 + H * .62], { room: q + (r - q) * .62 - 6, x: cx - r - 12, y: y0 + H * .5, n: [-1, 0], bar: [y0, y1] }); line.push(['thin', L([cx - 8, y1], [cx - 8, y1 - 8], [cx, y1 - 8])]); } if (f.is === 'cone') { const g = Math.hypot(H, r); m('s', [cx, y0], [cx + r, y1], [H / g, -r / g], [cx + r * .5, y0 + H * .5]); }
    }
  }
  d = { w, h, lines, faces, line: line.filter(q => typeof q === 'string'), thin: line.filter(q => typeof q !== 'string').map(q => q[1]), dash, marks }; CACHE.set(f, d); return d;
}
const near = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y); };
/* the length under a finger: its label first, then its line. boxes: { id: { x, y, w, h } } from the drawing */
export function hit(f, x, y, tol = 16, boxes = {}) {
  for (const id in boxes) { const b = boxes[id]; if (Math.abs(x - b.x) < Math.max(20, b.w / 2 + 6) && Math.abs(y - b.y) < Math.max(18, b.h / 2 + 6)) return id; }
  const M = dims(f).marks; let best = null, far = tol; for (const id in M) { const q = near([x, y], M[id].a, M[id].b); if (q < far) { far = q; best = id; } } return best;
}

/* ---------- making, cleaning, words ---------- */
export const make = (o = {}) => clean({ kind: 'solid', is: o.is, size: o.size, u: o.u, v: {} });
export function clean(x) {
  if (!obj(x) || x.kind !== 'solid') return null; const f = { kind: 'solid', is: typeof x.is === 'string' && own(SOLIDS, x.is) ? x.is : 'cuboid', v: {} }, v = obj(x.v) ? x.v : {};
  for (const id of idsOf(f)) if (own(v, id) && typeof v[id] === 'string' && v[id].length <= SUM_MAX && !judge(v[id]).why) f.v[id] = v[id];
  f.u = UNITS.includes(x.u) ? x.u : ''; f.pi = PIS.includes(x.pi) ? x.pi : ''; if (x.rest === true) f.rest = true; f.size = typeof x.size === 'string' && own(SIZES, x.size) ? x.size : 'm'; f.lines = SIZES[f.size][1]; return f;
}
const POW = ['', '', '²', '³'];
export const unitText = (f, up) => (f.u ? f.u + POW[up] : up > 1 ? '' : '');
/* a value on the drawing or in a box, with its unit */
export const labelOf = (f, id) => (LETTER.test(f.v[id]) ? f.v[id] : shown(f.v[id], f.u ? ' ' + unitText(f, id === 'V' ? 3 : 1) : ''));
/* nodes as one line of plain text, for what is said and shown on a button */
export const flat = l => l.map(n => (n.type === 'root' ? `√${n.rad.length > 1 ? `(${flat(n.rad)})` : flat(n.rad)}` : n.type === 'frac' ? `${flat(n.num)}/${flat(n.den)}` : (n.v || '') + (n.sup ? [...flat(n.sup)].map(c => ({ '−': '⁻' })[c] || '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c] || c).join('') : ''))).join('');
export function sayValue(f, r) { const a = answer(r.v), u = unitText(f, r.up), t = [a.exact && flat(a.exact), a.near && flat(a.near)].filter(Boolean); return (a.exact ? '' : '≈ ') + t.join(' ≈ ') + (u ? ' ' + u : ''); }
export function write(f) { const g = idsOf(f).filter(id => f.v[id]); return `${SOLIDS[f.is].name}. ${g.length ? g.map(id => `${nameOf(f, id)} ${labelOf(f, id)}`).join(', ') : 'No lengths yet'}.`; }
/* what still has to be given for a result, in words */
export const needs = (f, r) => { const l = r.need.map(id => nameOf(f, id).toLowerCase()); return `needs ${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : 'the ' + l[0]}`; };
