/* A frequency table's sums (spec tools.md DIA-05), for bar and pie charts, histograms and cumulative frequency. No drawing.
   Discrete or named: values with frequencies. Grouped: classes as written ('10 – 14', '10–<20', '0.5–1.5'), their limits and boundaries. */
const near = v => +v.toPrecision(12) || 0, fin = Number.isFinite;

/* ---------- classes ---------- */
/* one class as he writes it: { lo, hi, under } , under: the upper one does not belong (10 ≤ x < 20); or { why, unfinished } */
export function klass(t) {
  const s = String(t).replace(/\s+/g, '').replace(/<=/g, '≤').replace(/[−–—]/g, '-'); if (!s) return { why: 'A class, such as 10 – 14', unfinished: true };
  const N = '(-?(?:\\d{1,7}(?:\\.\\d{0,4})?|\\.\\d{1,4}))'; let m = new RegExp(`^${N}([≤<])\\p{Ll}([≤<])${N}$`, 'u').exec(s); if (m) return pair(+m[1], +m[4], m[3] === '<' || m[2] === '<', m[2] === '<' && m[3] === '≤');
  m = new RegExp(`^${N}(?:-|to)(<?)${N}$`).exec(s); if (m) return pair(+m[1], +m[3], m[2] === '<'); return { why: 'Write it as 10 – 14', unfinished: new RegExp(`^${N}?(?:-|to?|[≤<]\\p{Ll}?[≤<]?)?<?-?$`, 'u').test(s) };
}
const pair = (lo, hi, under, over) => (hi > lo ? { lo, hi, ...(under ? { under: true } : {}), ...(over ? { over: true } : {}) } : hi === lo && !under ? { lo, hi } : { why: `It must end above ${String(lo).replace('-', '−')}` });
/* boundaries of all the classes: the gap between 14 and 15 is shared (14.5); classes that meet, or 10 ≤ x < 20, keep their limits.
   { b: [[lower, upper] ...] } or { why, at } */
export function boundaries(cs) {
  if (!cs.length) return { b: [] }; const gaps = []; for (let i = 1; i < cs.length; i++) { const g = near(cs[i].lo - cs[i - 1].hi); if (g < 0) return { why: cs[i].lo <= cs[i - 1].lo ? 'The classes must go up' : 'These two classes lie over each other', at: i }; gaps.push(g); }
  const open = cs.some(c => c.under || c.over); if (open) { const i = gaps.findIndex(g => g > 0); return i >= 0 ? { why: 'There is a gap before this class', at: i + 1 } : { b: cs.map(c => [c.lo, c.hi]) }; }
  /* 10 – 14, 15 – 19: the gap is one unit of what is counted, and it is the same all along */
  const g = gaps.length ? Math.min(...gaps) : unit(cs), i = gaps.findIndex(q => Math.abs(q - g) > 1e-9); if (i >= 0) return { why: 'There is a gap before this class', at: i + 1 };
  /* a gap wider than one place of what is counted is a class left out: 1 – 10, 21 – 30. Counted in tens (0 – 90, 100 – 190) it is ten */
  if (g > unit(cs) + 1e-9) { const e = Math.log10(g), tens = Math.abs(e - Math.round(e)) < 1e-9 && cs.every(c => c.hi - c.lo > g && [c.lo, c.hi].every(v => Math.abs(v / g - Math.round(v / g)) < 1e-9)); if (!tens) return { why: 'There is a gap before this class', at: 1 }; }
  if (gaps.length && g === 0 && cs.some(c => c.lo === c.hi)) return { why: 'This class has no width', at: cs.findIndex(c => c.lo === c.hi) }; return { b: cs.map(c => [near(c.lo - g / 2), near(c.hi + g / 2)]) };
}
/* one class alone: the last place it is written to */
const unit = cs => { const d = Math.max(...cs.flatMap(c => [c.lo, c.hi]).map(v => (String(v).split('.')[1] || '').length)); return +(10 ** -d).toFixed(d); };

/* ---------- sums ---------- */
export const total = f => near(f.reduce((s, v) => s + v, 0));
export const running = f => { let s = 0; return f.map(v => s = near(s + v)); };
export const angles = f => { const n = total(f); return n > 0 ? f.map(v => near(v / n * 360)) : null; }, percents = f => { const n = total(f); return n > 0 ? f.map(v => near(v / n * 100)) : null; };
export const middles = b => b.map(([a, c]) => near((a + c) / 2)), widths = b => b.map(([a, c]) => near(c - a)), densities = (b, f) => b.map(([a, c], i) => near(f[i] / (c - a))), even = b => widths(b).every(w => Math.abs(w - (b[0][1] - b[0][0])) < 1e-9);
/* values with frequencies: mean, median, mode(s), range */
export function plain(x, f) {
  const n = total(f), l = x.map((v, i) => [v, f[i]]).filter(q => q[1] > 0).sort((a, b) => a[0] - b[0]); if (!(n > 0)) return null; const mean = near(l.reduce((s, [v, k]) => s + v * k, 0) / n), at = k => { let s = 0; for (const [v, q] of l) { s += q; if (k <= s + 1e-9) return v; } return l[l.length - 1][0]; };
  const top = Math.max(...l.map(q => q[1])), mode = l.filter(q => q[1] === top).map(q => q[0]), vr = l.reduce((s, [v, k]) => s + (v - mean) ** 2 * k, 0) / n; return { n, mean, median: near(Number.isInteger(n) && n % 2 === 0 ? (at(n / 2) + at(n / 2 + 1)) / 2 : at((n + 1) / 2)), mode: mode.length === l.length && l.length > 1 ? [] : mode, range: near(l[l.length - 1][0] - l[0][0]), var: near(vr), sd: near(Math.sqrt(vr)) };
}
/* the points of the cumulative frequency curve: (upper boundary, running total), from 0 at the first lower boundary */
export const ogive = (b, f) => [[b[0][0], 0], ...running(f).map((s, i) => [b[i][1], s])];
/* the value below which a part q of them lie, along straight lines between those points; and the count below a value */
export function valueAt(b, f, q) { const p = ogive(b, f), k = q * p[p.length - 1][1]; if (!(p[p.length - 1][1] > 0) || q < 0 || q > 1) return null; for (let i = 1; i < p.length; i++) if (p[i][1] >= k - 1e-9 && p[i][1] > p[i - 1][1]) return near(p[i - 1][0] + Math.max(0, k - p[i - 1][1]) / (p[i][1] - p[i - 1][1]) * (p[i][0] - p[i - 1][0])); return p[p.length - 1][0]; }
export function below(b, f, x) { const p = ogive(b, f); if (x <= p[0][0]) return 0; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return near(p[i - 1][1] + (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0]) * (p[i][1] - p[i - 1][1])); return p[p.length - 1][1]; }
/* grouped: mean from the middles, median and quartiles along the curve, the modal class and the mode by the histogram's crossed lines */
export function grouped(b, f) {
  const n = total(f); if (!(n > 0)) return null; const m = middles(b), mean = near(m.reduce((s, v, i) => s + v * f[i], 0) / n), d = densities(b, f), top = Math.max(...d), i = d.findIndex(v => v === top), one = d.filter(v => Math.abs(v - top) < 1e-9).length === 1, l = top - (d[i - 1] || 0), r = top - (d[i + 1] || 0), vr = m.reduce((s, v, k) => s + (v - mean) ** 2 * f[k], 0) / n;
  return { n, mean, median: valueAt(b, f, .5), q1: valueAt(b, f, .25), q3: valueAt(b, f, .75), modal: one ? i : null, mode: one && l + r > 0 ? near(b[i][0] + l / (l + r) * (b[i][1] - b[i][0])) : null, var: near(vr), sd: near(Math.sqrt(vr)) };
}
export const ok = v => fin(v) && v >= 0;
