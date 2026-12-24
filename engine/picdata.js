/* The lessons' pictures of numbers: graphs, charts, number lines, Venn diagrams, trees and mappings, each from its facts alone
   (docs/topics/kit/FORM.md says what each one takes). */
import { W, FS, pen, wide, no, list, text, fin, obj, pair, tidy, minus, n1, P } from './picpen.js';
import { equation } from './equation.js';
import { rowOf, whole } from './graphfig.js';
import { scaleFor } from './graph.js';
import { worth } from './value.js';
import { make as vennOf, dims as vennAt } from './vennfig.js';

export const value = t => { if (fin(t)) return t; const s = String(t ?? '').replace(/(\d) (?=\d{3})/g, '$1').replace(/−/g, '-').replace(/^₦/, ''); if (/^-?\d+(\.\d+)?$/.test(s)) return +s; const r = worth(s); return r && r.v && fin(r.v.n) ? r.v.n : NaN; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b)), LOOKS = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5'];
const steps = ([a, b, s]) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => +(a + i * s).toPrecision(12));

/* ---------- a graph: lines, curves, points, regions ---------- */
const same = t => t.replace(/≤|≥|<|>/, '=');
function rule(eq, deg) { const r = equation(rowOf(text(eq, 60)), { deg }); if (r.error) no(`"${eq}" cannot be read: ${r.error}`); return r; }
/* an inequality → how much it is held by (0 on its line, above 0 inside) */
function half(t) {
  const m = /^(.+?)(≤|≥|<|>)(.+)$/.exec(text(t, 60).replace(/<=/, '≤').replace(/>=/, '≥')); if (!m) no(`"${t}" is not an inequality`); const sgn = /[≥>]/.test(m[2]) ? 1 : -1, r = rule(m[1] + '=' + m[3], true);
  /* which side: a place off the line is put into both sides */
  const put = (s, x, y) => { const q = equation(rowOf('y=' + s.replace(/y/g, `(${y})`)), {}); return q.at ? q.at(x) : NaN; };
  const on = r.up !== undefined ? [r.up + 1, 0] : [0.37, r.at(0.37) + 1], d = put(m[1], ...on) - put(m[3], ...on); if (!fin(d) || !d) no(`"${t}" cannot be read`); const up = Math.sign(d) * sgn;
  return { line: r, strict: /[<>]/.test(m[2]), in: (x, y) => up * (r.up !== undefined ? x - r.up : y - r.at(x)) };
}
export function plane(d) {
  if (!pair(d.x) || !pair(d.y) || d.x[0] >= d.x[1] || d.y[0] >= d.y[1]) no('x and y are the ends of the axes, such as [-3, 5]');
  const st = list(d.step), ax = [d.x, d.y].map((q, k) => { const s = fin(st[k]) && st[k] > 0 ? st[k] : scaleFor(q, 10).step; return whole(q[0], q[1], s); }), [X, Y] = ax, nx = steps(X).length - 1, ny = steps(Y).length - 1; if (nx > 24 || ny > 24) no('more than 24 squares on an axis: give a larger step');
  const p = pen(), deg = d.radians !== true, L = X[0] < 0 ? 26 : Math.max(26, ...steps(Y).map(v => wide(tidy(v), 11) + 9)), uw = (W - L - 18) / nx, uh = Math.max(14, Math.min(uw, 30, 300 / ny)), H = uh * ny, x = v => L + (v - X[0]) / (X[1] - X[0]) * (W - L - 18), y = v => H - (v - Y[0]) / (Y[1] - Y[0]) * H, x0 = x(Math.max(X[0], Math.min(X[1], 0))), y0 = y(Math.max(Y[0], Math.min(Y[1], 0)));
  p.path(steps(X).map(v => `M${n1(x(v))} 0V${n1(H)}`).join('') + steps(Y).map(v => `M${n1(L)} ${n1(y(v))}H${W - 18}`).join(''), 'grid', [0, H]);
  /* what is shaded lies under everything */
  const all = [...list(d.lines, 6), ...list(d.curves, 6)].map((c, i) => ({ ...obj(c), i, r: c && c.eq && !c.points ? rule(c.eq, deg) : null, from: fin(c?.from) ? c.from : X[0], to: fin(c?.to) ? c.to : X[1] }));
  for (const c of all) { if (c.points) { c.pts = list(c.points, 60).filter(pair); if (c.pts.length < 2) no('a line needs two points, a curve more'); let r = null; if (c.eq) { r = equation(rowOf(text(c.eq, 60)), { deg }); if (!r.error) for (const q of c.pts) if (r.up !== undefined ? !near(q[0], r.up, 1e-3) : !(Math.abs(r.at(q[0]) - q[1]) <= Math.max((Y[1] - Y[0]) / 150, Math.abs(q[1]) * .006))) no(`(${q}) is not on ${c.eq}`); } if (r && !r.error) { c.r = r; if (!fin(c?.from)) c.from = r.up !== undefined ? X[0] : Math.min(...c.pts.map(q => q[0])); if (!fin(c?.to)) c.to = Math.max(...c.pts.map(q => q[0])); if (i0(c, all, d)) { c.from = X[0]; c.to = X[1]; } } }
    else if (!c.r) no('a line or curve needs eq or points'); }
  const inY = v => Math.max(Y[0], Math.min(Y[1], v));
  for (const a of list(d.area, 3)) { const c = all[a.of ?? 0], o = fin(a.and) ? all[a.and] : null; if (!c || !c.r || !c.r.at || !fin(a.from) || !fin(a.to)) no('area needs of (which curve), from and to'); const n = 60, xs = Array.from({ length: n + 1 }, (_, i) => a.from + (a.to - a.from) * i / n), up = xs.map(v => [x(v), y(inY(c.r.at(v)))]), dn = xs.map(v => [x(v), y(o && o.r.at ? inY(o.r.at(v)) : 0)]).reverse(); p.shape([...up, ...dn], 'shade'); }
  if (list(d.region).length) { const hs = list(d.region, 8).map(half); let poly = [[X[0], Y[0]], [X[1], Y[0]], [X[1], Y[1]], [X[0], Y[1]]]; const curved = hs.some(h => h.line.at && !near(h.line.at(0) + h.line.at(2), 2 * h.line.at(1)));
    if (curved) { const col = (X[1] - X[0]) / 120, row = (Y[1] - Y[0]) / 120; let dd = ''; for (let i = 0; i < 120; i++) { const a = X[0] + (i + .5) * col; let s = null; for (let j = 0; j <= 120; j++) { const on = j < 120 && hs.every(h => h.in(a, Y[0] + (j + .5) * row) > 0); if (on && s === null) s = j; if (!on && s !== null) { dd += `M${n1(x(a - col / 2))} ${n1(y(Y[0] + s * row))}V${n1(y(Y[0] + j * row))}H${n1(x(a + col / 2) + .3)}V${n1(y(Y[0] + s * row))}Z`; s = null; } } } if (!dd) no('nothing is in every one of these inequalities'); p.path(dd, 'shade'); }
    else { for (const h of hs) { const o = []; poly.forEach((q, i) => { const r = poly[(i + 1) % poly.length], a = h.in(...q), b = h.in(...r); if (a >= 0) o.push(q); if (a * b < 0) { const t = a / (a - b); o.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); } }); poly = o; if (poly.length < 3) no('nothing is in every one of these inequalities'); } p.shape(poly.map(q => [x(q[0]), y(q[1])]), 'shade'); }
    hs.forEach((h, i) => { const t = text(list(d.region)[i], 60); if (h.line.up === 0 || h.line.at && near(h.line.at(0), 0) && near(h.line.at(1), 0)) return; all.push({ r: h.line, from: X[0], to: X[1], dash: h.strict, eq: same(t), i: all.length }); }); }
  p.path(`M${n1(L - 4)} ${n1(y0)}H${W - 8}m-5-3.500l5 3.500-5 3.500M${n1(x0)} ${n1(H + 4)}V-8m-3.500 5l3.500-5 3.500 5`, 'axis', [-8, H + 4]).avoid([[L, y0], [W - 8, y0]]).avoid([[x0, H], [x0, -8]]);
  const numbers = () => {
  const sx = Math.ceil(Math.max(...steps(X).map(v => wide(tidy(v), 11))) / uw + .25), num = 11;
  steps(X).forEach((v, i) => { if (v && (Math.round(v / X[2]) % sx === 0)) p.word(tidy(v), x(v), y0 + 10, 'num', num); }); steps(Y).forEach(v => { if (v && !(v === Y[1] && x0 > W - 90) && (uh >= 13 || Math.round(v / Y[2]) % 2 === 0)) p.word(tidy(v), x0 - 5, y(v), 'num', num, 'end'); });
  if (X[0] <= 0 && Y[0] <= 0 && (X[0] < 0 || Y[0] < 0)) p.word('0', x0 - 5, y0 + 10, 'num', num, 'end'); else { if (X[0]) p.word(tidy(X[0]), x(X[0]), y0 + 10, 'num', num); if (Y[0]) p.word(tidy(Y[0]), x0 - 5, y(Y[0]), 'num', num, 'end'); } };
  const names = all.filter(c => c.eq), many = all.length > 1;
  all.forEach((c, k) => { const look = `${LOOKS[k % 6]}${c.dash ? ' dash' : ''}`; let runs = [];
    if (c.r && c.r.up !== undefined) runs = [[[x(c.r.up), 0], [x(c.r.up), H]]];
    else if (c.r && c.r.at) { const n = 240; let run = [], was = null; for (let i = 0; i <= n; i++) { const v = c.from + (c.to - c.from) * i / n, w = c.r.at(v), ok = fin(w) && w !== null && w >= Y[0] - 1e-9 && w <= Y[1] + 1e-9;
          const cut = was && fin(w) && w !== null && fin(was[1]) && Math.abs(w - was[1]) < (Y[1] - Y[0]) * .8 ? [Y[0], Y[1]].map(e => ({ e, t: (e - was[1]) / (w - was[1]) })).filter(q => q.t > 0 && q.t < 1).map(q => [x(was[0] + (v - was[0]) * q.t), y(q.e)])[0] : null;
          if (ok) { if (!run.length && cut) run.push(cut); run.push([x(v), y(w)]); } else if (run.length) { if (cut) run.push(cut); runs.push(run); run = []; } was = [v, w === null ? NaN : w]; } if (run.length) runs.push(run); }
    else if (k < list(d.lines, 6).length) runs = [c.pts.map(q => [x(q[0]), y(q[1])])];
    else { const q = c.pts.map(z => [x(z[0]), y(z[1])]), m = q.map((z, i) => { if (!i || i === q.length - 1) { const a = q[i ? i - 1 : 0], b = q[i ? i : 1]; return (b[1] - a[1]) / (b[0] - a[0] || 1); } const l = (z[1] - q[i - 1][1]) / (z[0] - q[i - 1][0] || 1), r = (q[i + 1][1] - z[1]) / (q[i + 1][0] - z[0] || 1); return l * r <= 0 ? 0 : 2 * l * r / (l + r); }), o = [q[0]]; for (let i = 1; i < q.length; i++) for (let j = 1; j <= 10; j++) { const t = j / 10, h = q[i][0] - q[i - 1][0], a = q[i - 1][1], b = q[i][1]; o.push([q[i - 1][0] + h * t, (2 * t ** 3 - 3 * t * t + 1) * a + (t ** 3 - 2 * t * t + t) * h * m[i - 1] + (3 * t * t - 2 * t ** 3) * b + (t ** 3 - t * t) * h * m[i]]); } runs = [o]; }
    if (!runs.some(r => r.length > 1)) no(`${c.eq || 'a line'} lies outside the axes`); runs.filter(r => r.length > 1).forEach(r => p.line(r, look)); }); numbers();
  const spots = (a, b, w) => [[a + 8 + w / 2, b - 11], [a - 8 - w / 2, b - 11], [a + 8 + w / 2, b + 11], [a - 8 - w / 2, b + 11], [a, b - 15], [a, b + 15], [a + 12 + w / 2, b - 24], [a - 12 - w / 2, b - 24], [a + 12 + w / 2, b + 24], [a - 12 - w / 2, b + 24], [a + 18 + w / 2, b], [a - 18 - w / 2, b], [a, b - 28], [a, b + 28], [a + 30 + w / 2, b - 10], [a - 30 - w / 2, b - 10], [a + 30 + w / 2, b + 10], [a - 30 - w / 2, b + 10]], inn = q => q[0] >= X[0] - 1e-9 && q[0] <= X[1] + 1e-9 && q[1] >= Y[0] - 1e-9 && q[1] <= Y[1] + 1e-9;
  const pts = list(d.mark, 20).map(q => { if (!Array.isArray(q) || !fin(q[0]) || !fin(q[1])) no('mark is [x, y] or [x, y, "name"]'); if (!inn(q)) no(`(${q[0]}, ${q[1]}) lies outside the axes`); return q; }); pts.forEach(q => p.dot([x(q[0]), y(q[1])], q[3] === 'open' ? 'open' : 'dot'));
  for (const q of pts) { const t = q[2] === '' ? '' : q[2] !== undefined ? text(q[2], 24) : `(${tidy(q[0])}, ${tidy(q[1])})`; if (t) p.place(t, spots(x(q[0]), y(q[1]), wide(t, 12)), 'strong', 12); }
  p.word(text(d.xn, 18) || 'x', W - 5, y0 - 10, 'var', 13, 'end'); p.word(text(d.yn, 18) || 'y', x0 + (x0 > W - 90 ? -7 : 7), -4, 'var', 13, x0 > W - 90 ? 'end' : 'start');
  return p.done({ key: names.map(c => [text(c.eq, 60), LOOKS[all.indexOf(c) % 6], !!c.dash]), alone: !many });
}
/* a straight line goes on across the paper; a curve stops where its table stops unless it is told */
const i0 = (c, all, d) => c.i < list(d.lines, 6).length && c.r && c.from !== undefined && !fin(list(d.lines, 6)[c.i].from) && !fin(list(d.lines, 6)[c.i].to);

/* ---------- charts ---------- */
const numbers = (l, w) => { const o = list(l, 40).map(value); if (!o.length || o.some(v => !fin(v) || v < 0)) no(`${w} are numbers, none below 0`); return o; };
/* the words under an axis, on two lines when they are long */
function under(p, names, xs, room, y) { names.forEach((t, i) => { const s = 11; if (wide(t, s) <= room) return p.word(t, xs[i], y, 'num', s); const w = t.split(' '); let k = 1; while (k < w.length && wide(w.slice(0, k + 1).join(' '), s) <= room) k++; const a = w.slice(0, k).join(' '), b = w.slice(k).join(' '); if ([a, b].some(q => wide(q, s) > room + 6)) p.tight.push(t); p.word(a, xs[i], y, 'num', s); if (b) p.word(b, xs[i], y + 13, 'num', s); }); }
function frame(top, yn, xn, xw, H = 190) { const s = scaleFor([0, top], 6), hi = Math.max(s.step, Math.ceil(top / s.step - 1e-9) * s.step), p = pen(), st = steps([0, hi, s.step]), L = Math.max(...st.map(v => wide(tidy(v), 11))) + 10, y = v => H - v / hi * H; p.path(st.map(v => `M${n1(L)} ${n1(y(v))}H${W - 6}`).join(''), 'grid', [0, H]); st.forEach(v => p.word(tidy(v), L - 5, y(v), 'num', 11, 'end')); if (yn) p.word(text(yn, 34), 4, -18, 'strong', 12, 'start'); p.path(`M${n1(L)} 0V${H}H${W - 6}`, 'axis'); return { p, L, y, H, R: W - 6, base(b) { if (xn) p.word(text(xn, 34), (L + W - 6) / 2, b, 'strong', 12); } }; }
export function bar(d) {
  const names = list(d.names, 12).map(t => text(t, 24)), G = d.groups ? Object.entries(obj(d.groups)).slice(0, 4).map(([k, v]) => [text(k, 20), numbers(v, 'values')]) : [['', numbers(d.values, 'values')]]; if (names.length < 2 || G.some(g => g[1].length !== names.length)) no('names and values, as many of each');
  const F = frame(Math.max(...G.flatMap(g => g[1])), d.y, d.x), { p, L, y, H, R } = F, w = (R - L) / names.length, bw = Math.min(34, (w - 8) / G.length), xs = names.map((_, i) => L + w * (i + .5));
  G.forEach(([, v], g) => v.forEach((q, i) => { const a = xs[i] + (g - G.length / 2) * bw + 1, h = y(q), b = a + bw - 2, r = Math.min(3, (H - h) / 2); if (q) p.path(`M${n1(a)} ${H}V${n1(h + r)}q0 ${-r} ${r} ${-r}H${n1(b - r)}q${r} 0 ${r} ${r}V${H}Z`, 'fill ' + LOOKS[g]); if (wide(tidy(q), 11) <= bw + 6) p.word(tidy(q), (a + b) / 2, h - 8, 'num', 11); })); under(p, names, xs, w - 3, H + 11); F.base(H + (names.some(t => wide(t, 11) > w - 3) ? 41 : 30));
  return p.done({ key: G.length > 1 ? G.map(([k], g) => [k, LOOKS[g], false, 'box']) : [], words: true });
}
export function pie(d) {
  const names = list(d.names, 8).map(t => text(t, 22)), v = numbers(d.values, 'values'), sum = v.reduce((a, b) => a + b, 0); if (names.length < 2 || v.length !== names.length || !sum) no('names and values, as many of each'); if (names.length > 6) no('more than 6 parts are not told apart: put the small ones together');
  const p = pen(), R = 96, c = [160, 100], show = d.show || 'values', at = (t, r) => [c[0] + r * Math.sin(t), c[1] - r * Math.cos(t)]; let a = 0; const mids = [];
  v.forEach((q, i) => { const s = q / sum * 2 * Math.PI, b = a + s; if (q) { const [A, B] = [at(a, R), at(b, R)]; p.path(q === sum ? `M${P([c[0], c[1] - R])}A${R} ${R} 0 1 1 ${P([c[0] - .1, c[1] - R])}Z` : `M${P(c)}L${P(A)}A${R} ${R} 0 ${s > Math.PI ? 1 : 0} 1 ${P(B)}Z`, 'slice ' + LOOKS[i], [c[1] - R, c[1] + R]); } mids.push([(a + b) / 2, s]); a = b; });
  v.forEach((q, i) => { const deg = tidy(+(q / sum * 360).toFixed(1)) + '°', t = show === 'degrees' ? deg : show === 'percent' ? tidy(+(q / sum * 100).toFixed(1)) + '%' : show === 'none' ? '' : (q === d.values[i] || !d.values ? tidy(q) : text(d.values[i], 12)), [m, s] = mids[i]; if (!t) return; const r = R * .66; if (s * r > wide(t) + 4 || s > 1.2) p.word(t, ...at(m, r), 'onc', 13); else p.word(t, ...at(m, R + 14), '', 12); });
  return p.done({ key: names.map((t, i) => [t, LOOKS[i], false, 'box']), words: true });
}
/* class boundaries: [0.5, 10.5, 20.5], or classes such as "1–10" from which they follow */
function bounds(d, n) {
  let b = list(d.bounds, 14); if (!b.length) { const c = list(d.classes, 13).map(t => /^\s*(-?[\d.]+)\s*[–−-]\s*(-?[\d.]+)\s*$/.exec(text(t).replace(/^−/, '-'))); if (c.length && c.every(Boolean)) { const q = c.map(m => [+m[1], +m[2]]), gap = q.length > 1 ? q[1][0] - q[0][1] : 0; b = [q[0][0] - gap / 2, ...q.map(z => z[1] + gap / 2)]; } }
  if (b.length !== n + 1 || b.some((v, i) => !fin(v) || i && v <= b[i - 1])) no('bounds are the class boundaries, one more than the values, each larger than the last'); return b;
}
export function histogram(d) {
  const v = numbers(d.values, 'values'), b = bounds(d, v.length), ws = v.map((_, i) => b[i + 1] - b[i]), even = ws.every(w => near(w, ws[0])), h = even ? v : v.map((q, i) => q / ws[i]), F = frame(Math.max(...h), d.y || (even ? 'Frequency' : 'Frequency density'), d.x), { p, L, y, H, R } = F, lo = b[0], x = q => L + 8 + (q - lo) / (b[b.length - 1] - lo) * (R - L - 16);
  h.forEach((q, i) => p.path(`M${n1(x(b[i]))} ${H}V${n1(y(q))}H${n1(x(b[i + 1]))}V${H}Z`, 'block ' + (list(d.look).includes(i) ? 'c1' : 'c0'))); const tw = Math.max(...b.map(q => wide(tidy(q), 11))) + 5, sk = Math.ceil(tw / Math.min(...ws.map((_, i) => x(b[i + 1]) - x(b[i])))); b.forEach((q, i) => { if (i % sk === 0) p.word(tidy(q), x(q), H + 11, 'num', 11); });
  if (d.mode) { const i = h.indexOf(Math.max(...h)), l = h[i - 1] || 0, r = h[i + 1] || 0, a = h[i] - l, z = h[i] - r, m = b[i] + a / (a + z) * ws[i], ym = h[i] - (m - b[i]) / ws[i] * (h[i] - r); p.line([[x(b[i]), y(h[i])], [x(b[i + 1]), y(r)]], 'dash c3').line([[x(b[i + 1]), y(h[i])], [x(b[i]), y(l)]], 'dash c3').line([[x(m), y(ym)], [x(m), H]], 'dash c3'); p.place(`mode ≈ ${tidy(+m.toPrecision(3))}`, [[x(m), -6], [x(m) + 60, 12], [x(m) - 60, 12]], 'strong', 12); }
  F.base(H + 30); return p.done({ words: true });
}
export function cumulative(d) {
  const v = numbers(d.values, 'values'), b = bounds(d, v.length), c = [0]; v.forEach(q => c.push(c[c.length - 1] + q)); const N = c[c.length - 1]; if (!N) no('values are the frequencies of the classes'); const F = frame(N, d.y || 'Cumulative frequency', d.x, 0, 230), { p, L, y, H, R } = F, x = q => L + 8 + (q - b[0]) / (b[b.length - 1] - b[0]) * (R - L - 20);
  p.path(b.map(q => `M${n1(x(q))} 0V${H}`).join(''), 'grid'); const q = b.map((t, i) => [x(t), y(c[i])]), s = q.slice(1).map((z, i) => (z[1] - q[i][1]) / (z[0] - q[i][0])), m = q.map((_, i) => (!i || i === q.length - 1 ? s[Math.min(i, s.length - 1)] : s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]))), o = [q[0]];
  for (let i = 1; i < q.length; i++) for (let j = 1; j <= 16; j++) { const t = j / 16, h = q[i][0] - q[i - 1][0]; o.push([q[i - 1][0] + h * t, (2 * t ** 3 - 3 * t * t + 1) * q[i - 1][1] + (t ** 3 - 2 * t * t + t) * h * m[i - 1] + (3 * t * t - 2 * t ** 3) * q[i][1] + (t ** 3 - t * t) * h * m[i]]); }
  p.line(o, 'c0'); q.forEach(z => p.dot(z)); const tw = Math.max(...b.map(z => wide(tidy(z), 11))) + 5, sk = Math.ceil(tw / Math.min(...b.slice(1).map((z, i) => x(z) - x(b[i])))); b.forEach((z, i) => { if (i % sk === 0) p.word(tidy(z), x(z), H + 11, 'num', 11); });
  const read = list(d.read, 5), at = t => { const Y = y(t); let i = 1; while (i < o.length - 1 && o[i][1] > Y) i++; const a = o[i - 1], z = o[i], f = (a[1] - Y) / (a[1] - z[1] || 1); return a[0] + (z[0] - a[0]) * f; };
  const said = []; read.forEach(r => { const [t, w] = Array.isArray(r) ? r : [r]; const k = t === 'median' ? N / 2 : t === 'Q1' ? N / 4 : t === 'Q3' ? N * 3 / 4 : value(t); if (!(k >= 0 && k <= N)) no('read holds median, Q1, Q3 or a cumulative frequency'); const X = at(k), Y = y(k), got = b[0] + (X - L - 8) / (R - L - 20) * (b[b.length - 1] - b[0]); p.line([[L, Y], [X, Y], [X, H]], 'dash c3'); const name = text(w, 16) || (fin(t) ? '' : t), say = `${name ? name + ' ' : ''}≈ ${tidy(+got.toPrecision(3))}`; said.push([say, X, Y]); }); said.forEach(([say, X, Y]) => { p.place(say, [[X - 8 - wide(say, 12) / 2, Y - 11], [X + 8 + wide(say, 12) / 2, Y + 12], [X + 8 + wide(say, 12) / 2, Y + 26], [X + 8 + wide(say, 12) / 2, (Y + H) / 2], [X - 8 - wide(say, 12) / 2, (Y + H) / 2]], 'strong', 12); });
  F.base(H + 30); return p.done({ words: true });
}

/* ---------- a number line ---------- */
export function numberLine(d) {
  const [a, b] = [d.from, d.to], s = fin(d.step) && d.step > 0 ? d.step : 1; if (!fin(a) || !fin(b) || a >= b || (b - a) / s > 40) no('from, to and step: the ends of the line and its marks'); const p = pen(), x = v => 24 + (v - a) / (b - a) * (W - 48), ts = steps([a, b, s]);
  const rows = list(d.shade, 4), up = rows.length > 1, ends = []; rows.forEach((r, i) => { const y = up ? -16 - 20 * i : 0, L = fin(r.from) ? x(r.from) : 8, R = fin(r.to) ? x(r.to) : W - 8, k = LOOKS[i % 6]; if (!fin(r.from) && !fin(r.to) || L > R) no('shade needs from, to, or both; one that is left out goes on for ever'); p.line([[L, y], [R, y]], 'thick ' + k, up); if (!fin(r.to)) p.path(`M${W - 8} ${y}l-7-5m7 5l-7 5`, 'thick ' + k, [y]); if (!fin(r.from)) p.path(`M8 ${y}l7-5m-7 5l7 5`, 'thick ' + k, [y]); for (const [v, o] of [[r.from, r.openFrom], [r.to, r.openTo]]) if (fin(v)) ends.push([[x(v), y], `big ${o ? 'open ' : ''}${k}`]); if (up && r.name) p.place(text(r.name, 20), [[(L + R) / 2, y - 10], [R + 30, y], [L - 30, y]], '', 12); });
  p.line([[6, 0], [W - 6, 0]], 'l').path(`M${W - 6} 0l-6-4m6 4l-6 4M6 0l6-4m-6 4l6 4` + ts.map(v => `M${n1(x(v))} -5V5`).join(''), 'l', [-5, 5]); const sk = Math.ceil((Math.max(...ts.map(v => wide(tidy(v), 12))) + 4) / (x(a + s) - x(a))); ts.forEach(v => { if (Math.round(v / s) % sk === 0) p.word(tidy(v), x(v), 17, 'num', 12); });
  ends.forEach(q => p.dot(...q)); list(d.dots, 12).forEach(o => { const v = fin(o) ? o : value(o.at); if (!(v >= a && v <= b)) no('a dot lies outside the line'); p.dot([x(v), 0], `big ${o.open ? 'open ' : ''}c0`); if (o.name) p.place(text(o.name, 16), [[x(v), up ? 36 : -17], [x(v), 36]], 'strong', 12); }); return p.done();
}

/* ---------- a Venn diagram ---------- */
export function venn(d) {
  const sets = list(d.sets).map(t => text(t, 18)), n = sets.length; if (n !== 2 && n !== 3 || sets.some(t => !t)) no('sets are two or three names'); const p = pen(), f = vennAt(vennOf({ n, size: 'm' })), z = 312 / f.bw, r = f.r * z * (n === 2 ? 1.12 : 1.02), U = text(d.universal, 40) || 'ℰ', low = n === 2 && wide(U) > 40 ? 24 : 0, H = f.bh * z * 1.02 + low, sx = v => 4 + (v - f.bx) * z, mid = f.c.reduce((q, c) => [q[0] + c[0] / n, q[1] + c[1] / n], [0, 0]), k = n === 2 ? 1.1 : 1.04, cy = (H + low) / 2 + (n === 2 ? 8 : -2), at = c => [W / 2 + (c[0] - mid[0]) * z * k, cy + (c[1] - mid[1]) * z * k], C = f.c.map(at);
  /* a region by its name: "A only", "A and B", "A and B only", "both", "all three", "outside" */
  const maskOf = t => { const s = text(t, 80); if (/^(outside|neither|none)/i.test(s)) return 0; if (/^(both|all( three)?)$/i.test(s)) return (1 << n) - 1; const l = s.replace(/\s+only$/i, '').split(/\s*(?:,|\band\b|∩|&)\s*/).filter(Boolean).map(q => sets.indexOf(q)); if (!l.length || l.some(i => i < 0)) no(`"${t}" is no region: use the names of the sets, such as "${sets[0]} only" or "${sets[0]} and ${sets[1]}${n === 3 ? ' only' : ''}", or "outside"`); return l.reduce((m, i) => m | 1 << i, 0); };
  const R = [], sh = new Set(list(d.shade).map(maskOf)); for (const [t, v] of Object.entries(obj(d.regions))) { const m = maskOf(t); if (R[m]) no(`${t} stands there twice`); R[m] = (Array.isArray(v) ? v : [v]).map(q => text(q, 24)).filter(Boolean); }
  if (sh.size) { const inC = (x, y) => C.reduce((m, c, i) => (Math.hypot(x - c[0], y - c[1]) < r ? m | 1 << i : m), 0); let q = ''; for (let y = 1; y < H; y += 1.5) { let s = null; for (let x = 4; x <= 317; x++) { const on = x < 316 && sh.has(inC(x + .5, y + .75)); if (on && s === null) s = x; if (!on && s !== null) { q += `M${s} ${y}H${x}V${n1(Math.min(H, y + 1.6))}H${s}Z`; s = null; } } } p.path(q, 'shade'); }
  p.line([[4, 0], [316, 0], [316, H], [4, H], [4, 0]], 'l'); C.forEach((c, i) => p.arc(c, r, 0, 360, `l ${LOOKS[i]}`)); p.word(U, 10, 13, 'strong', 13, 'start');
  const nm = n === 2 ? [[C[0][0] - 34, C[0][1] - r - 9], [C[1][0] + 34, C[1][1] - r - 9]] : [[C[0][0] - 46, C[0][1] - r + 1], [C[1][0] + 46, C[1][1] - r + 1], [C[2][0], C[2][1] + r + 10]]; sets.forEach((t, i) => { const w = wide(t) / 2 + 8; p.place(t, [[Math.max(w + 2, Math.min(W - w, nm[i][0])), nm[i][1]], [Math.max(w + 2, Math.min(W - w, nm[i][0])), nm[i][1] - 5], ...[18, 34, 50].map(e => [Math.max(w + 2, Math.min(W - w, nm[i][0] + (n === 2 || i < 2 ? (i ? e : -e) : 0))), nm[i][1]])], 'strong'); });
  R.forEach((v, m) => { if (!v || !v.length) return; let [x, y, room] = m ? [...at(f.at[m]), f.at[m][2] * z] : [0, H - 13, 300]; if (!m) { const t = v.join(', '); return p.word(t, 308, y, '', 13, 'end'); }
    if (v.length === 1) { const s = wide(v[0]) <= room + 6 ? FS : 12; if (wide(v[0], s) > room + 14) p.tight.push(v[0]); return p.word(v[0], x, y, '', s); } const per = Math.max(1, Math.min(v.length, Math.floor(room / (Math.max(...v.map(q => wide(q, 13))) + 8)))), rows = Math.ceil(v.length / per); if (rows > 4) p.tight.push(v.join(' ')); for (let i = 0; i < rows; i++) p.word(v.slice(i * per, (i + 1) * per).join(', ') + ((i + 1) * per < v.length ? ',' : ''), x, y + (i - (rows - 1) / 2) * 16, '', 13); }); return p.done();
}

/* ---------- a tree of chances ---------- */
export function tree(d) {
  const p = pen(), kids = l => list(l, 6).map(q => { if (!Array.isArray(q) || !text(q[0])) no('a branch is ["name", "chance", [the branches after it]]'); return { t: text(q[0], 14), c: text(q[1], 10), k: kids(q[2]) }; }), T = kids(d.branches); if (!T.length) no('branches are needed');
  const deep = l => (l.length ? 1 + Math.max(...l.map(q => deep(q.k))) : 0), D = deep(T); if (D > 3) no('three steps at the most'); const check = (l, w) => { if (!l.length) return; const v = l.map(q => value(q.c)); if (v.every(fin) && !near(v.reduce((a, b) => a + b, 0), 1, 1e-3)) no(`the chances ${w ? 'after ' + w : 'at the start'} add up to ${tidy(+v.reduce((a, b) => a + b, 0).toFixed(4))}, not 1`); l.forEach(q => check(q.k, q.t)); }; check(T, '');
  let n = 0; const G = JSON.stringify(T).includes('/') ? 50 : 34, set = l => { l.forEach(q => { if (q.k.length) { set(q.k); q.y = (q.k[0].y + q.k[q.k.length - 1].y) / 2; } else q.y = n++ * G; }); }; set(T); if (n > 16) no('more than 16 ends do not fit'); const ends = d.ends !== false, name = Math.max(...(function all(l) { return l.flatMap(q => [wide(q.t, 13), ...all(q.k)]); })(T)), room = ends ? 88 : 10, col = (W - 10 - room - name) / D;
  /* the chance multiplied along the branches */
  const product = path => { const f = path.map(q => /^(\d+)\/(\d+)$/.exec(q.c)); if (f.every(Boolean)) return `${f.reduce((a, m) => a * +m[1], 1)}/${f.reduce((a, m) => a * +m[2], 1)}`; const v = path.map(q => value(q.c)); return v.every(fin) ? tidy(+v.reduce((a, b) => a * b, 1).toPrecision(6)) : ''; }, on = list(d.look).map(t => text(t, 60).replace(/\s/g, ''));
  const go = (l, x, y, path) => l.forEach(q => { const way = [...path, q], X = x + col - name, lit = on.includes(way.map(z => z.t).join(',')) || on.some(o => o.startsWith(way.map(z => z.t).join(',') + ',')); p.line([[x, y], [X, q.y]], lit ? 'l c3' : 'l', false); if (q.c) { const fr = /^\S+\/\S+$/.test(q.c), side = fr && Math.abs(q.y - y) > 8 ? Math.sign(q.y - y) : 0, mx = x + (X - x) * (side ? .5 : .55), my = y + (q.y - y) * (side ? .5 : .55) + side * (15 + 9 * Math.abs(q.y - y) / (X - x)), w = (fr ? 16 : wide(q.c, 12)) + 5; if (!side) p.items.push(['pad', n1(mx - w / 2), n1(my - (fr ? 16 : 8)), n1(w), fr ? 32 : 16]); p.frac(q.c, mx, my, 'strong', 11.5); } p.word(q.t, X + 4, q.y, '', 13, 'start'); if (q.k.length) go(q.k, X + name + 6, q.y, way); else if (ends) { const c = product(way); if (path.length) { p.word(way.map(z => (way.every(o => o.t.length < 3) ? z.t : z.t[0])).join(''), W - 48, q.y, 'num', 12, 'end'); } if (c && path.length) p.frac(c, W - 24, q.y, lit ? 'strong' : '', 11.5); } });
  go(T, 8, (T[0].y + T[T.length - 1].y) / 2, []); return p.done();
}

/* ---------- a mapping ---------- */
export function mapping(d) {
  const S = [d.from, d.to].map(q => ({ name: text(obj(q).name, 16), items: list(obj(q).items, 10).map(t => text(t, 12)) })); if (S.some(s => !s.items.length)) no('from and to each need a name and items'); const p = pen(), G = 28, h = Math.max(...S.map(s => s.items.length)) * G + 24, X = [82, 238]; S.forEach((s, i) => { p.path(`M${X[i] - 44} ${h / 2}a44 ${h / 2} 0 1 0 88 0a44 ${h / 2} 0 1 0 -88 0`, 'l', [0, h]); if (s.name) p.word(s.name, X[i], -13, 'strong'); s.at = s.items.map((_, j) => h / 2 + (j - (s.items.length - 1) / 2) * G); s.items.forEach((t, j) => p.word(t, X[i], s.at[j])); });
  list(d.arrows, 30).forEach(q => { const [i, j] = list(q).map((t, k) => S[k].items.indexOf(text(t, 12))); if (!(i >= 0) || !(j >= 0)) no(`arrow ${q}: both ends are items of the sets`); const a = [X[0] + 6 + wide(S[0].items[i]) / 2, S[0].at[i]], b = [X[1] - 7 - wide(S[1].items[j]) / 2, S[1].at[j]], t = Math.atan2(b[1] - a[1], b[0] - a[0]), w = s => P([b[0] - 8 * Math.cos(t + s), b[1] - 8 * Math.sin(t + s)]); p.line([a, b], 'l c0', false).path(`M${w(.45)}L${P(b)}L${w(-.45)}`, 'l c0'); }); return p.done();
}
