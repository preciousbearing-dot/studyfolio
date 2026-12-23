/* A frequency table and its chart as a figure of a note (spec tools.md DIA-05): what is kept, where everything stands, what it says. The
   sums are stats.js, the drawing chartdraw.js. { kind:'chart', type:'bar'|'pie'|'hist'|'cum', xn, fn, xs: [text], f: [text], rest, mark,
   size, lines }. Ids: nx, nf the names; x3, f3 a box. rest: the row the app works out is shown. mark: the median and quartiles, or the mode */
import { PITCH, RULE, W, show, cell, num, rowOf as mathRow } from './graphfig.js';
import * as S from './stats.js';

export { PITCH, RULE, W, show, cell, num };
export const COLS = 12, NAME_MAX = 14, X_MAX = 12, TYPES = ['bar', 'pie', 'hist', 'cum'], HIGH = { s: 160, m: 224, l: 288 }, TITLE = { bar: 'Bar chart', pie: 'Pie chart', hist: 'Histogram', cum: 'Cumulative frequency' };
export const TEXT = /^[\p{L}\d .,+−–÷/()<≤°′&’-]*$/u;
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), near = v => +v.toPrecision(12) || 0, clamp = (v, a, b) => Math.max(a, Math.min(b, v)); export const wide = t => 9.4 * [...t].length;

/* ---------- the table ---------- */
export const freqWhy = t => { const c = cell(t); return c.why ? c.why : c.n < 0 ? 'A frequency is never less than 0' : ''; }, half = t => !!cell(t).unfinished;
/* the columns that are full: { i, x, f } */
export const rows = f => f.xs.map((x, i) => ({ i, x, f: num(f.f[i]) })).filter(r => r.x && r.f !== undefined);
const TIDY = t => { const m = /^\s*([−-]?[\d.]+)\s*[−–-]\s*([−-]?[\d.]+)\s*$/.exec(t); return m ? `${m[1].replace('-', '−')}–${m[2].replace('-', '−')}` : t.trim().replace(/\s+/g, ' '); };
const DATA = new WeakMap();
/* all a chart needs, or { why } in words with the box to look at */
export function data(f) {
  let d = DATA.get(f); if (d) return d; const r = rows(f); d = make1(); DATA.set(f, d); return d;
  function make1() {
    if (!r.length) return { r, why: '' }; const n = r.map(q => q.f), sum = S.total(n); if (!(sum > 0)) return { r, why: 'Every frequency is 0' }; const o = { r, n, sum };
    if (f.type === 'pie') return { ...o, angles: S.angles(n) }; if (f.type === 'bar') { const v = r.map(q => num(q.x)); return { ...o, ...(v.every(q => q !== undefined) ? { v } : {}) }; }
    const c = r.map(q => { const k = S.klass(q.x), v = num(q.x); return k.why && v !== undefined ? { lo: v, hi: v } : k; }), i = c.findIndex(k => k.why); if (i >= 0) return { ...o, why: `${r[i].x}: ${c[i].why[0].toLowerCase() + c[i].why.slice(1)}`, id: 'x' + r[i].i };
    const b = S.boundaries(c); if (b.why) return { ...o, why: `${r[b.at].x}: ${b.why[0].toLowerCase() + b.why.slice(1)}`, id: 'x' + r[b.at].i }; if (b.b.some(([p, q]) => !(q > p))) return { ...o, why: 'These classes have no width' }; const even = S.even(b.b); return { ...o, b: b.b, even, dens: S.densities(b.b, n), run: S.running(n), g: S.grouped(b.b, n) };
  }
}
/* the row the app can work out for this chart: [name, a value for each full column] */
export function worked(f) { const d = data(f); if (d.why !== undefined || !d.r.length) return null; const by = l => Object.fromEntries(d.r.map((q, i) => [q.i, l[i]])), sh = v => show(Math.round(v * 100) / 100); return f.type === 'pie' ? ['Angle', by(d.angles.map(v => sh(v) + '°'))] : f.type === 'cum' ? ['Cum. freq.', by(d.run.map(show))] : f.type === 'hist' && !d.even ? ['Density', by(d.dens.map(sh))] : null; }
/* the averages: said only when he asks */
export function averages(f) {
  const d = data(f); if (d.why || !d.r.length) return ''; const sh = v => show(Math.round(v * 100) / 100), eq = v => (Math.abs(v - Math.round(v * 100) / 100) < 1e-9 ? '=' : '≈');
  if (d.g) return `By the formulas: mean ${eq(d.g.mean)} ${sh(d.g.mean)}, median ${eq(d.g.median)} ${sh(d.g.median)}${d.g.modal !== null ? `, modal class ${d.r[d.g.modal].x}` : ''}`; const top = Math.max(...d.n), mode = d.r.filter(q => q.f === top); if (f.type === 'bar' && d.v && new Set(d.v).size === d.v.length) { const p = S.plain(d.v, d.n); return `Mean ${eq(p.mean)} ${sh(p.mean)}, median ${eq(p.median)} ${sh(p.median)}${p.mode.length ? `, mode ${p.mode.map(show).join(' and ')}` : ', no mode'}`; } return `Total ${show(d.sum)}${mode.length === 1 ? `. ${mode[0].x} has the most` : ''}`;
}
/* the smooth curve of the running totals never turns back (Fritsch and Carlson): its height at x, and the x of a height */
export function ogive(b, n) {
  const p = S.ogive(b, n), m = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), t = p.map((_, i) => (i === 0 ? m[0] : i === p.length - 1 ? m[i - 1] : m[i - 1] * m[i] <= 0 ? 0 : (() => { const h0 = p[i][0] - p[i - 1][0], h1 = p[i + 1][0] - p[i][0], w = 2 * h1 + h0, z = h1 + 2 * h0; return (w + z) / (w / m[i - 1] + z / m[i]); })()));
  t[0] = Math.min(t[0], 3 * m[0]); const y = x => { if (x <= p[0][0]) return 0; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const h = p[i][0] - p[i - 1][0], s = (x - p[i - 1][0]) / h, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * p[i - 1][1] + (s3 - 2 * s2 + s) * h * t[i - 1] + (3 * s2 - 2 * s3) * p[i][1] + (s3 - s2) * h * t[i]; } return p[p.length - 1][1]; };
  return { p, y, x: k => { let a = p[0][0], c = p[p.length - 1][0]; for (let i = 0; i < 60; i++) { const q = (a + c) / 2; if (y(q) < k - 1e-12) a = q; else c = q; } return near(+((a + c) / 2).toFixed(9)); } };
}
/* a scale from 0 a book would take: { step, top } with 4 to 8 steps */
export function scale(max) { if (!(max > 0)) return { step: 1, top: 5 }; for (let e = -4; e < 9; e++) for (const k of [1, 2, 5]) { const s = +(k * 10 ** e).toPrecision(3), n = Math.ceil(max / s - 1e-9); if (n <= 8) return { step: s, top: near(Math.max(n, 2) * s) }; } return { step: max, top: max }; }

/* words stand upright (Monday), anything else is maths (0≤x<5) */
export const rowOf = t => (/\p{L}{2}|^\p{Lu}$/u.test(t) ? [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'text' })) : mathRow(t));

/* ---------- where everything stands ---------- */
/* a pie's names stand beside it, left and right, never one on another: { i, a, b: the slice's angles, side, x, y, w } */
const LINE = 23;
function pie(d, f, q, top) {
  const H = HIGH[f.size], r = d.r = H / 2 - 6; d.slices = []; let a = 0; if (d.good) q.r.forEach((z, i) => { const b = a + q.angles[i]; if (q.angles[i] > 0) d.slices.push({ i, a, b, m: (a + b) / 2, t: z.x }); a = b; });
  const R = d.slices.filter(s => s.m < 180), L = d.slices.filter(s => s.m >= 180).reverse(), tall = Math.max(H, LINE * R.length, LINE * L.length), c = d.c = [W / 2, top + 14 + tall / 2], lo = c[1] - tall / 2 + 14, hi = c[1] + tall / 2 - 2;
  for (const [l, s] of [[R, 1], [L, -1]]) { l.forEach(z => { const t = z.m * Math.PI / 180; z.side = s; z.y = c[1] - (r + 12) * Math.cos(t) + 6; z.x = c[0] + s * Math.max(12, (r + 14) * Math.abs(Math.sin(t))); }); l.forEach((z, i) => { z.y = Math.max(z.y, lo + i * LINE, i ? l[i - 1].y + LINE : 0); }); for (let i = l.length - 1; i >= 0; i--) l[i].y = Math.min(l[i].y, hi - (l.length - 1 - i) * LINE); for (const z of l) { const dy = Math.abs(z.y - 6 - c[1]), out = r + 12 > dy ? Math.sqrt((r + 12) ** 2 - dy * dy) : 0; z.x = c[0] + s * Math.max(out, 10); z.w = s > 0 ? W - 4 - z.x : z.x - 4; } }
  d.foot = c[1] + tall / 2 + 14;
}
const CACHE = new WeakMap();
export function dims(f) {
  let d = CACHE.get(f); if (d) return d; const w = f.rest ? worked(f) : null, n = w ? 3 : 2, nameW = clamp(16 + Math.max(wide(f.xn), wide(f.fn), w ? wide(w[0]) : 0), 56, 150), cw = clamp(14 + Math.max(...f.xs.concat(f.f, w ? Object.values(w[1]) : []).map(wide)), 44, 128), per = Math.max(1, Math.floor((W - 2 - nameW) / cw)), bands = Math.ceil(f.xs.length / per), tall = (bands * (n + 1) - 1) * PITCH, top = RULE + tall + 12;
  d = { nameW, cw, per, bands, n, top, cells: [], w }; for (let b = 0; b < bands; b++) for (let r = 0; r < n; r++) { const y = RULE + b * (n + 1) * PITCH + (r + 1) * PITCH, k = r === 0 ? 'x' : r === 1 ? 'f' : 'w'; d.cells.push(['n' + k, 1, y, nameW]); for (let i = b * per; i < Math.min(f.xs.length, (b + 1) * per); i++) d.cells.push([k + i, 1 + nameW + (i - b * per) * cw, y, cw]); }
  const H = HIGH[f.size], q = data(f), good = q.r.length && q.why === undefined; d.good = !!good;
  if (f.type === 'pie') pie(d, f, q, top);
  else {
    const v = !good ? 5 : f.type === 'cum' ? q.sum : f.type === 'hist' && !q.even ? Math.max(...q.dens) : Math.max(...q.n), s = d.s = scale(v), num0 = Math.max(...Array.from({ length: Math.round(s.top / s.step) + 1 }, (_, i) => wide(show(near(i * s.step))))); d.x0 = Math.ceil(num0 + 14); d.x1 = W - 26; d.y1 = top + 26; d.y0 = d.y1 + H; d.toY = k => d.y0 - k / s.top * H;
    if (f.type === 'bar') { const c = Math.max(1, q.r.length), slot = d.slot = (d.x1 - d.x0) / c, need = Math.max(0, ...q.r.map(z => wide(z.x))) + 6; d.two = need > slot; d.bars = q.r.map((z, i) => [d.x0 + slot * (i + .5) - Math.min(slot * .32, 34), Math.min(slot * .64, 68)]); d.fit = d.two ? slot * 2 - 8 : slot - 4; d.foot = d.y0 + (d.two ? 48 : 28) + 24; }
    else { const b = good ? q.b : [[0, 5]], lo = b[0][0], hi = b[b.length - 1][1], pad = (d.x1 - d.x0) * .05; d.lo = lo; d.toX = x => d.x0 + pad + (x - lo) / (hi - lo) * (d.x1 - d.x0 - pad * 1.6); d.fromX = p => lo + (p - d.x0 - pad) / (d.x1 - d.x0 - pad * 1.6) * (hi - lo); const e = good ? [lo, ...b.map(z => z[1])] : []; let last = -99; d.edges = e.map(x => { const p = d.toX(x), t = wide(show(x)) + 8, named = p - t / 2 > last; if (named) last = p + t / 2; return { x, p, named }; }); d.foot = d.y0 + 28 + 24; }
  }
  d.lines = Math.ceil((d.foot + 4) / PITCH); d.h = d.lines * PITCH; CACHE.set(f, d); return d;
}
export function hit(f, x, y) { for (const [id, cx, cy, w] of dims(f).cells) if (x >= cx && x <= cx + w && y > cy - PITCH && y <= cy) return /^(nw|w)/.test(id) ? 'w' : id; return y > dims(f).top ? 'chart' : null; }
export const at = id => { const m = /^([xf])(\d+)$/.exec(id || ''); return m ? { t: m[1], i: +m[2] } : id === 'nx' || id === 'nf' ? { t: 'n', k: id === 'nx' ? 'xn' : 'fn' } : null; }, has = (f, id) => { const a = at(id); return !!a && (a.t === 'n' || a.i < f.xs.length); }, textAt = (f, id) => { const a = at(id); return a.t === 'n' ? f[a.k] : a.t === 'x' ? f.xs[a.i] : f.f[a.i]; };

/* ---------- changing it ---------- */
export function setText(f, id, t) { const a = at(id); return clean(a.t === 'n' ? { ...f, [a.k]: t } : { ...f, [a.t === 'x' ? 'xs' : 'f']: f[a.t === 'x' ? 'xs' : 'f'].map((q, i) => (i === a.i ? t : q)) }); }
export const settle = (f, id) => { const a = at(id), t = a && a.t === 'x' ? TIDY(f.xs[a.i]) : null; return t !== null && t !== f.xs[a.i] ? setText(f, id, t) : f; };
export const addCol = f => (f.xs.length >= COLS ? null : clean({ ...f, xs: [...f.xs, ''], f: [...f.f, ''] })), dropCol = (f, i) => (f.xs.length < 2 ? null : clean({ ...f, xs: f.xs.filter((_, k) => k !== i), f: f.f.filter((_, k) => k !== i) }));
export function trimmed(f) { let n = f.xs.length; while (n > 1 && !f.xs[n - 1] && !f.f[n - 1]) n--; return n === f.xs.length ? f : clean({ ...f, xs: f.xs.slice(0, n), f: f.f.slice(0, n) }); }
/* the next class goes on as the last two did: 10–14, 15–19 → 20–24 */
export function carryOn(f, i) {
  if (i < 2 || f.xs[i]) return null; const [p, q] = [f.xs[i - 2], f.xs[i - 1]].map(t => S.klass(t)), a = num(f.xs[i - 2]), b = num(f.xs[i - 1]), sh = v => show(near(v)); if (a !== undefined && b !== undefined && b > a) return sh(2 * b - a); if (p.why || q.why) return null; const d = near(q.lo - p.lo); if (!(d > 0) || Math.abs(q.hi - p.hi - d) > 1e-9) return null; const t = f.xs[i - 1], m = /^(.*?)([\d.]+)(\D+)([\d.]+)$/.exec(t); if (!m || /[−-]$/.test(m[1]) || q.lo < 0) return null; const r = sh(q.lo + d) + m[3] + sh(q.hi + d); return [...r].length <= X_MAX ? r : null;
}
export const blank = f => !f.xs.some(Boolean) && !f.f.some(Boolean);
export const make = (o = {}) => clean({ kind: 'chart', type: o.type || 'bar', xs: Array(4).fill(''), f: Array(4).fill(''), size: o.size || 'm', xn: 'x', fn: 'f' });
export function clean(x) {
  if (!obj(x) || x.kind !== 'chart') return null; const txt = (t, n, d) => (typeof t === 'string' && [...t].length <= n && TEXT.test(t) ? t : d), xs = (Array.isArray(x.xs) && x.xs.length ? x.xs.slice(0, COLS) : ['']).map(t => txt(t, X_MAX, '')), F = Array.isArray(x.f) ? x.f : [];
  const f = { kind: 'chart', type: TYPES.includes(x.type) ? x.type : 'bar', xn: txt(x.xn, NAME_MAX, 'x'), fn: txt(x.fn, NAME_MAX, 'f'), xs, f: xs.map((_, i) => (typeof F[i] === 'string' && F[i] && !freqWhy(F[i]) ? F[i] : '')) }; if (x.rest === true) f.rest = true; if (x.mark === true && (f.type === 'cum' || f.type === 'hist')) f.mark = true; f.size = typeof x.size === 'string' && own(HIGH, x.size) ? x.size : 'm'; f.lines = dims(f).lines; return f;
}
/* ---------- in words ---------- */
export function write(f) { const d = data(f), o = [`${TITLE[f.type]}. ${f.xn || 'x'}: ${f.xs.filter(Boolean).join(', ') || 'empty'}. ${f.fn || 'f'}: ${f.f.map((t, i) => t || (f.xs[i] ? '?' : '')).filter(Boolean).join(', ') || 'empty'}`], w = f.rest && worked(f); if (w) o.push(`${w[0]}: ${Object.values(w[1]).join(', ')}`); if (f.mark && d.g) o.push(marks(f).map(m => `${m.name} ≈ ${m.t}`).join(', ')); return o.filter(Boolean).join('. ') + '.'; }
/* what is marked on the drawing: Q1, the median and Q3 read off the curve, or the mode of a histogram by its crossed lines */
export function marks(f) { const d = data(f), sh = v => show(Math.round(v * 10) / 10); if (!d.g) return []; if (f.type === 'cum') { const o = ogive(d.b, d.n); return [['Q1', .25], ['Median', .5], ['Q3', .75]].map(([name, q]) => { const x = o.x(q * d.sum); return { name, x, y: q * d.sum, t: sh(x) }; }); } return f.type === 'hist' && d.g.mode !== null ? [{ name: 'Mode', x: d.g.mode, i: d.g.modal, t: sh(d.g.mode) }] : []; }
export function say(f) {
  const d = data(f); if (blank(f)) return { text: f.type === 'hist' || f.type === 'cum' ? 'Type the classes, such as 10–14.' : 'Type the values or names, then how many.' }; if (d.why) return { text: d.why + '.', bad: true, id: d.id }; if (!d.r.length) return { text: 'Now type the frequencies.' }; const miss = f.xs.findIndex((t, i) => t && !f.f[i]); return { text: miss >= 0 ? `${f.xs[miss]} has no frequency yet.` : `Total ${show(d.sum)}.`, id: miss >= 0 ? 'f' + miss : undefined };
}
