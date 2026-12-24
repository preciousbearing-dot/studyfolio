/* The pen of the lessons' pictures (engine/pictures.js): it collects lines and words on a sheet 320 wide, and finds each word a place
   where it lies on no line and no other word. No page here: what it gives is numbers and texts, drawn by shell/src/Picture.tsx.
   { box: [x, y, w, h], items: [['path', d, look], ['dot', x, y, look], ['text', x, y, text, anchor, look, size]], tight: [words with no free place] } */
export const W = 320, FS = 13.5;
const NARROW = /[iljftrI.,:;′'()|°\s·]/, BROAD = /[mwMW@%ℰ—]/, UP = /[A-ZΑ-Ω\d₦=+−×÷<>≤≥]/;
/* how wide a word is, a little on the safe side: measured in no browser, so the same everywhere */
export const wide = (t, s = FS) => [...String(t)].reduce((n, c) => n + (NARROW.test(c) ? 0.34 : BROAD.test(c) ? 0.9 : UP.test(c) ? 0.66 : 0.58), 0) * s;
export const n1 = v => (Math.round(v * 10) / 10 || 0), P = p => n1(p[0]) + ' ' + n1(p[1]), lineOf = l => 'M' + l.map(P).join('L');
export const minus = t => String(t).replace(/-/g, '−');
export const tidy = v => minus(+(+v).toPrecision(10));
const RAD = Math.PI / 180;

/* does the line a to b go through the box? how much of it lies inside */
function through(a, b, [x, y, w, h]) {
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - x], [dx, x + w - a[0]], [-dy, a[1] - y], [dy, y + h - a[1]]]) { if (!p) { if (q < 0) return 0; continue; } const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); if (t0 >= t1) return 0; }
  return (t1 - t0) * Math.hypot(dx, dy);
}
const over = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));

export function pen() {
  const items = [], boxes = [], segs = [], tight = []; let top = Infinity, low = -Infinity; const see = y => { top = Math.min(top, y); low = Math.max(low, y); };
  const me = {
    items, tight, boxes,
    /* solid: words keep off it */
    line(l, look = 'l', solid = true) { items.push(['path', lineOf(l), look]); l.forEach(p => see(p[1])); if (solid) for (let i = 1; i < l.length; i++) segs.push([l[i - 1], l[i]]); return me; },
    path(d, look, ys = []) { items.push(['path', d, look]); ys.forEach(see); return me; },
    /* a filling that lies under everything drawn so far */
    under(d, look, ys = []) { items.unshift(['path', d, look]); ys.forEach(see); return me; },
    shape(l, look) { items.push(['path', lineOf(l) + 'Z', look]); l.forEach(p => see(p[1])); return me; },
    avoid(l) { for (let i = 1; i < l.length; i++) segs.push([l[i - 1], l[i]]); return me; },
    /* an arc about c from one angle to another, anticlockwise, in degrees */
    arc(c, r, from, to, look = 'l', solid = true, ry = r) { const l = [], n = Math.max(6, Math.ceil(Math.abs(to - from) / 5)); for (let i = 0; i <= n; i++) { const t = (from + (to - from) * i / n) * RAD; l.push([c[0] + r * Math.cos(t), c[1] - ry * Math.sin(t)]); } return me.line(l, look, solid); },
    dot(p, look = 'dot') { items.push(['dot', n1(p[0]), n1(p[1]), look]); see(p[1] - 3); see(p[1] + 3); boxes.push([p[0] - 3.5, p[1] - 3.5, 7, 7]); return me; },
    /* a word with its middle at x, y; sure: it stands there whatever is under it */
    word(t, x, y, look = '', s = FS, anchor = 'middle') { const w = wide(t, s), a = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x; boxes.push([a, y - s * .55, w, s * 1.1]); see(y - s * .65); see(y + s * .65); items.push(['text', n1(x), n1(y + s * .36), String(t), anchor, look, s]); return me; },
    /* a word at the best of these places, given as middles; the first that is free wins */
    place(t, spots, look = '', s = FS) { const best = me.spot(t, spots, s); if (best.hit > 2) tight.push(String(t)); return me.word(t, best.x, best.y, look, s); },
    /* where it would stand; hit over 2 says that it is not free there */
    spot(t, spots, s = FS) {
      const w = wide(t, s) + 2, h = s * 1.12; let best = null;
      spots.forEach(([x, y], i) => { x = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x)); const b = [x - w / 2, y - h / 2, w, h]; const hit = boxes.reduce((n, q) => n + over(b, q), 0) / 12 + segs.reduce((n, q) => n + through(q[0], q[1], b), 0) / 4, c = hit * 100 + i; if (!best || c < best.c) best = { c, x, y, hit }; });
      return best;
    },
    /* a/b as a fraction standing at the middle x, y; anything else as a word */
    frac(t, x, y, look = '', s = 12) { const m = /^\s*(\S+)\/(\S+)\s*$/.exec(t); if (!m) return me.word(t, x, y, look, s); const w = Math.max(wide(m[1], s), wide(m[2], s)); me.word(m[1], x, y - s * .66, look, s).word(m[2], x, y + s * .66, look, s); items.push(['path', lineOf([[x - w / 2 - 1, y], [x + w / 2 + 1, y]]), 'bar']); return me; },
    done(more = {}) { const y = Math.floor(top - 8), h = Math.ceil(low + 8 - y); return { box: [0, y, W, h], items, tight, ...more }; },
  };
  return me;
}
/* what cannot be drawn says why, for whoever wrote it */
export class Cannot extends Error {}
export const no = t => { throw new Cannot(t); };
export const list = (v, n = 60) => (Array.isArray(v) ? v : []).slice(0, n), fin = Number.isFinite, obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export const text = (v, n = 40) => (typeof v === 'string' || fin(v) ? minus(String(v)).replace(/[$*\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, n) : '');
export const pair = v => Array.isArray(v) && v.length === 2 && v.every(fin);
