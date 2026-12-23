/* A number line as a figure of a note (spec tools.md DIA-05): what is kept and where it stands. The sums are numline.js, the drawing
   nlinedraw.js. { kind:'nline', x: the letter, ax: [from, to, step], rows: [[piece ...] ...], size, lines }, a piece { a, ac, b, bc }
   with null for an end that runs on. A row is one inequality; the first stands on the line, the others above it. */
import { PITCH, RULE, W, show, num, cell, axisWhy, whole } from './graphfig.js';
import * as N from './numline.js';

export { PITCH, RULE, W, show, num, cell };
export const ROWS = 4, PIECES = 6, TICKS = 40, WIDE = { s: 380, m: 450, l: 514 }, UP = 28;
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), fin = Number.isFinite, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), wide = t => 9.6 * [...t].length, near = v => +v.toPrecision(12) || 0;
const inn = p => ({ a: p.a === null ? -Infinity : p.a, ac: p.ac, b: p.b === null ? Infinity : p.b, bc: p.bc }), out = p => ({ a: fin(p.a) ? near(p.a) : null, ac: p.ac, b: fin(p.b) ? near(p.b) : null, bc: p.bc });
export const rowSet = (f, r) => f.rows[r].map(inn), read = t => { const r = N.read(t, num), m = r.why && !r.unfinished && /^(.*) is not a number$/.exec(r.why), w = m && cell(m[1]).why; return w && /^[\d.−]+$/.test(m[1]) ? { why: `${m[1]} is too long for the line` } : r; }, inSigns = (f, r) => N.write(rowSet(f, r), f.x, show);

/* ---------- the line itself: from, to and step; and one that fits what is on it ---------- */
export function axisBad(a, b, s) { const w = axisWhy(a, b, s); return w && !/squares/.test(w) ? w : fin(a) && fin(b) && fin(s) && s > 0 && (b - a) / s > TICKS + 1e-9 ? `That is ${show(Math.ceil((b - a) / s))} steps. Up to ${TICKS} fit` : ''; }
/* the scale a book would take: every end on a mark (or half way), ends apart from each other, 0 on the line when it is not too far off */
const STEPS = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9].flatMap(k => [k / 1e3, 2 * k / 1e3, 5 * k / 1e3]);
export function roomy(f, pieces = f.rows.flat()) {
  const v = [...new Set(pieces.flatMap(p => [p.a, p.b]).filter(fin))].sort((p, q) => p - q); if (!v.length) return f.ax; const lo = v[0], hi = v[v.length - 1], gap = Math.min(...v.slice(1).map((q, i) => q - v[i])), on = (s, part) => v.every(q => { const m = q / s * part, z = Math.round(m); return Math.abs(m - z) < 1e-6 && (z !== 0 || q === 0); });
  const inside = lo > f.ax[0] && hi < f.ax[1], apart = s => !(gap < s * .5 - 1e-9), s0 = f.ax[2]; if (inside && apart(s0) && on(s0, 2)) return f.ax;
  const grow = (a, b, s, most = 16) => { let m = Math.floor(a / s + 1e-6) - 1, n = Math.ceil(b / s - 1e-6) + 1; while (n - m < 6) { m--; if (n - m < 6) n++; } return n - m <= most && Math.max(Math.abs(m), Math.abs(n)) * s <= 1e7 ? [near(m * s), near(n * s), s] : null; };
  for (const [zero, most] of [[1, 12], [1, 16], [0, 12], [0, 16]]) for (const s of STEPS) { if (!on(s, 1) || !apart(s)) continue; const g = grow(zero ? Math.min(0, lo) : lo, zero ? Math.max(0, hi) : hi, s, most); if (g && !axisBad(...g)) return g; }
  if (inside && apart(s0)) return f.ax;      /* 1/3 or √2 stands between two marks */
  for (const zero of [1, 0]) for (const s of STEPS) { const g = grow(zero ? Math.min(0, lo) : lo, zero ? Math.max(0, hi) : hi, s); if (g && !axisBad(...g)) return g; } return f.ax;
}
const CACHE = new WeakMap();
export function dims(f) {
  let d = CACHE.get(f); if (d) return d; const w = WIDE[f.size], [a, b, s] = f.ax, x0 = 26, x1 = w - 30, n = Math.round((b - a) / s), u = (x1 - x0) / n, rows = Math.max(1, f.rows.length), lines = Math.ceil((26 + rows * UP + 34) / PITCH), h = lines * PITCH, y = h - 32;
  /* as many numbers as stand clear of each other; 0 always among them when it is on the line */
  const t = Array.from({ length: n + 1 }, (_, i) => near(a + i * s)), need = Math.max(...t.map(v => wide(show(v)))) + 8, every = [1, 2, 5, 10, 20, 40].find(k => k * u >= need) || n || 1, z = Math.round(-a / s);
  d = { w, x0, x1, u, n, h, lines, y, ticks: t.map((v, i) => ({ v, x: x0 + i * u, named: ((i - z) % every + every) % every === 0 })), to: v => x0 + (v - a) / s * u, from: q => a + (q - x0) / u * s, rowY: r => y - (r ? 14 + r * UP : 0) }; CACHE.set(f, d); return d;
}
/* the number under a finger: whole steps, or halves of them when they are wide enough to tell apart; on an end already there, that one */
export function snap(f, px, k = 1) { const d = dims(f), s = f.ax[2], v = d.from(px), ends = f.rows.flat().flatMap(p => [p.a, p.b]).filter(fin).find(e => Math.abs(d.to(e) - px) * k < 9); if (ends !== undefined) return ends; const m = d.u * k >= 40 ? s / 2 : s; return near(Math.max(f.ax[0], Math.min(f.ax[1], Math.round((v - f.ax[0]) / m) * m + f.ax[0]))); }
/* what is touched: an end { r, i, e }, a row { r }, the line { r: 0 } or null */
export function hit(f, x, y, tol = 16) { const d = dims(f); let best = null, far = tol; f.rows.forEach((R, r) => R.forEach((p, i) => { for (const e of ['a', 'b']) if (p[e] !== null) { const q = Math.hypot(d.to(p[e]) - x, d.rowY(r) - y); if (q < far - 1e-9) { far = q; best = { r, i, e }; } } })); if (best) return best; for (let r = f.rows.length - 1; r > 0; r--) if (Math.abs(y - d.rowY(r)) < UP / 2 && x > 0 && x < d.w) return { r }; return x > 0 && x < d.w && y > d.y - 24 && y < d.h + 4 ? { r: 0 } : null; }

/* ---------- changing it ---------- */
const withRow = (f, r, l) => clean({ ...f, rows: f.rows.map((q, i) => (i === r ? N.tidy(l.map(inn)).map(out) : q)) });
export const setRow = (f, r, set, x) => { const g = clean({ ...f, x: x || f.x, rows: f.rows.map((q, i) => (i === r ? set.map(out) : q)) }); return clean({ ...g, ax: roomy(g) }); };
export const addRow = f => (f.rows.length >= ROWS ? null : clean({ ...f, rows: [...f.rows, []] })), dropRow = (f, r) => (f.rows.length < 2 ? clean({ ...f, rows: [[]] }) : clean({ ...f, rows: f.rows.filter((_, i) => i !== r) }));
/* a piece put on row r; the row is made tidy, so pieces that meet become one */
export const addPiece = (f, r, p) => { const l = N.tidy([...f.rows[r], p].map(inn)); return l.length > PIECES ? null : withRow(f, r, l.map(out)); };
export const dropPiece = (f, r, i) => withRow(f, r, f.rows[r].filter((_, k) => k !== i));
/* open to closed and back. A single number has both ends closed: opened, it is everything but that number */
export function flip(f, r, i, e) { const p = f.rows[r][i], c = e + 'c'; if (p.a === p.b) return clean({ ...f, rows: f.rows.map((q, k) => (k === r ? N.either(q.filter((_, j) => j !== i).map(inn), [{ a: -Infinity, b: p.a }, { a: p.a, b: Infinity }]).map(out) : q)) }); return withRow(f, r, f.rows[r].map((q, k) => (k === i ? { ...q, [c]: !q[c] } : q))); }
/* an end moved along; it never passes its other end, and two ends together must both be closed */
export function moveEnd(f, r, i, e, v) { const p = f.rows[r][i], o = e === 'a' ? p.b : p.a, q = { ...p, [e]: near(v) }; if (o !== null && (e === 'a' ? v > o : v < o)) return null; if (o === v && !(p.ac && p.bc)) return null; const l = f.rows[r].map((z, k) => (k === i ? q : z)), t = N.tidy(l.map(inn)); if (t.length < l.length) return null; return withRow(f, r, l); }
export const find = (f, r, e, v) => f.rows[r].findIndex(p => p[e] === near(v));
export const blank = f => f.rows.every(r => !r.length);

export const make = (o = {}) => clean({ kind: 'nline', size: o.size || 'm' });
export function clean(x) {
  if (!obj(x) || x.kind !== 'nline') return null; const f = { kind: 'nline', x: typeof x.x === 'string' && /^\p{Ll}$/u.test(x.x) ? x.x : 'x' }, a = Array.isArray(x.ax) && x.ax.length === 3 && !axisBad(...x.ax) ? x.ax : [-5, 5, 1]; f.ax = [...whole(...a), a[2]].slice(0, 3); if ((f.ax[1] - f.ax[0]) / f.ax[2] > TICKS + 1e-9) f.ax = [-5, 5, 1];
  const end = v => v === null || fin(v) && Math.abs(v) <= 1e7; f.rows = (Array.isArray(x.rows) ? x.rows : []).filter(Array.isArray).slice(0, ROWS).map(r => N.tidy(r.filter(p => obj(p) && end(p.a) && end(p.b)).slice(0, 12).map(p => inn({ a: p.a, ac: p.ac === true, b: p.b, bc: p.bc === true }))).slice(0, PIECES).map(out)); if (!f.rows.length) f.rows = [[]];
  f.size = typeof x.size === 'string' && own(WIDE, x.size) ? x.size : 'm'; f.lines = dims(f).lines; return f;
}
/* ---------- in words ---------- */
export function write(f) { const o = [`Number line from ${show(f.ax[0])} to ${show(f.ax[1])}, in steps of ${show(f.ax[2])}`]; f.rows.forEach((r, i) => r.length && o.push(inSigns(f, i))); return o.join('. ') + '.'; }
/* what the rows have in common, or together, when there are two or more: said only when he asks */
export function together(f, how) { const l = f.rows.map((r, i) => i).filter(i => f.rows[i].length); if (l.length < 2) return ''; return N.write(l.map(i => rowSet(f, i)).reduce(how === 'or' ? N.either : N.both), f.x, show); }
export function wholes(f, r) { const w = f.rows[r].length && N.wholes(rowSet(f, r)); return !w ? null : w.list.length ? w.list.map(show).join(', ') : 'none'; }
