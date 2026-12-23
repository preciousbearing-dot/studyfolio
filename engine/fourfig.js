/* Four-figure tables (spec tools.md REF-02), worked out, not copied: every figure of the body is the true value rounded, and a mean
   difference is the average, over the ten columns of its row, of what one, two, three... more in the last figure really adds. Printed sets
   differ from each other by 1 in some of these; the body is the same in all. Where one average cannot serve a whole row the row has none.
     look(id, text) reads the table as a pupil does: { row, col, d, body, add, sum, steps, answer, exact } or { say } when it cannot. */
const up = x => Math.floor(x + .5 + 1e-9), RAD = Math.PI / 180;
/* f: the true value of a row, column and last figure; dp: figures after the point; last: how many difference columns; down: subtract them */
const kinds = {
  log: { name: 'Logarithms', rows: [10, 99], f: v => Math.log10(v / 100), at: (r, c, d) => r * 10 + c + d / 10, dp: 4, last: 9, x: r => (r / 10).toFixed(1), bare: true },
  anti: { name: 'Antilogarithms', rows: [0, 99], f: v => 10 ** (v / 1000), at: (r, c, d) => r * 10 + c + d / 10, dp: 3, last: 9, x: r => '.' + String(r).padStart(2, '0') },
  sin: { name: 'Sines', rows: [0, 89], f: v => Math.sin(v * RAD), at: (r, c, d) => r + (c * 6 + d) / 60, dp: 4, last: 5, x: r => r + '°', angle: true },
  cos: { name: 'Cosines', rows: [0, 89], f: v => Math.cos(v * RAD), at: (r, c, d) => r + (c * 6 + d) / 60, dp: 4, last: 5, x: r => r + '°', angle: true, down: true },
  tan: { name: 'Tangents', rows: [0, 89], f: v => Math.tan(v * RAD), at: (r, c, d) => r + (c * 6 + d) / 60, dp: 4, last: 5, x: r => r + '°', angle: true },
  sq: { name: 'Squares', rows: [10, 99], f: v => (v / 100) ** 2, at: (r, c, d) => r * 10 + c + d / 10, dp: 3, last: 9, x: r => (r / 10).toFixed(1) },
  root: { name: 'Square roots, 1 to 10', rows: [10, 99], f: v => Math.sqrt(v / 100), at: (r, c, d) => r * 10 + c + d / 10, dp: 3, last: 9, x: r => (r / 10).toFixed(1) },
  root10: { name: 'Square roots, 10 to 100', rows: [10, 99], f: v => Math.sqrt(v / 10), at: (r, c, d) => r * 10 + c + d / 10, dp: 3, last: 9, x: r => String(r) },
  rec: { name: 'Reciprocals', rows: [10, 99], f: v => 100 / v, at: (r, c, d) => r * 10 + c + d / 10, dp: 4, last: 9, x: r => (r / 10).toFixed(1), down: true },
};
export const TABLES = Object.keys(kinds).map(id => ({ id, name: kinds[id].name }));
/* squares and tangents of 10 and more are given to two places, as in print */
const places = (k, v) => (k.dp === 3 && k === kinds.sq && v >= 9.9995 || k === kinds.tan && v >= 9.99995 ? 2 : k.dp);
export const value = (id, r, c, d = 0) => kinds[id].f(kinds[id].at(r, c, d));
/* a cell of the body: { t: as printed, n: its figures as a whole number, dp } */
export function cell(id, r, c) { const k = kinds[id], v = value(id, r, c), dp = places(k, v), n = up(v * 10 ** dp); return { n, dp, t: k.bare ? String(n).padStart(4, '0') : (n / 10 ** dp).toFixed(dp) }; }
/* the mean differences of a row, or null when its figures change too fast for one average (or its cells are not all to the same places) */
const DIFF = {};
export function diffs(id, r) {
  const key = id + r; if (key in DIFF) return DIFF[key]; const k = kinds[id], dp = cell(id, r, 0).dp, out = []; let ok = cell(id, r, 9).dp === dp;
  for (let d = 1; ok && d <= k.last; d++) { let s = 0; for (let c = 0; c < 10; c++) s += Math.abs(value(id, r, c, d) - value(id, r, c)); out.push(up(s / 10 * 10 ** dp)); }
  for (let c = 0; ok && c < 10; c++) for (let d = 1; d <= k.last; d++) { const read = cell(id, r, c).n + (k.down ? -1 : 1) * out[d - 1]; if (Math.abs(read / 10 ** dp - value(id, r, c, d)) > LOOSE[id] / 10 ** dp) { ok = false; break; } }
  return DIFF[key] = ok ? out : null;
}
/* how far (in the last figure) a reading may be from the truth before a row is given no differences */
const LOOSE = { log: 3, anti: 2, sin: 2, cos: 2, tan: 4, sq: 3, root: 2, root10: 2, rec: 5 };
export const rowsOf = id => { const [a, b] = kinds[id].rows; return Array.from({ length: b - a + 1 }, (_, i) => a + i); };
export const rowName = (id, r) => kinds[id].x(r);
export const heads = id => ({ cols: Array.from({ length: 10 }, (_, c) => (kinds[id].angle ? c * 6 + '′' : String(c))), sub: kinds[id].angle ? Array.from({ length: 10 }, (_, c) => '.' + c) : null, last: Array.from({ length: kinds[id].last }, (_, d) => d + 1 + (kinds[id].angle ? '′' : '')), down: !!kinds[id].down });

/* ---------- reading ---------- */
const NUM = /^\d{1,12}(\.\d{0,12})?$|^\.\d{1,12}$/;
/* the first four figures of x > 0, and the power of ten of its first: exact, from the digits as typed */
function figures(t) { let [a, b = ''] = t.split('.'); a = a.replace(/^0+/, ''); let e; let s; if (a) { e = a.length - 1; s = a + b; } else { const z = /^0*/.exec(b)[0].length; e = -z - 1; s = b.slice(z); } if (!s || /^0*$/.test(s)) return null; const long = /[1-9]/.test(s.slice(4)); let n = +s.slice(0, 4).padEnd(4, '0'); if (long && +s[4] >= 5) n++; if (n === 10000) { n = 1000; e++; } return { n, e, long }; }
const plain = (n, dp, shift) => { const v = n / 10 ** dp * 10 ** shift, places_ = Math.max(0, dp - shift); return places_ > 12 ? null : v.toFixed(places_); };
const bar = (c, m) => (c < 0 ? [...String(-c)].map(x => x + '\u0305').join('') : String(c)) + '.' + m;
const four = x => { if (x === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(x)) + 1e-12); return e >= 9 || e < -6 ? x.toExponential(3).replace(/e([+-]\d+)/, (_, p) => ' × 10^' + +p).replace('-', '−') : x.toFixed(Math.max(0, 3 - e)); };
export function look(id, text) {
  const k = kinds[id]; let t = String(text ?? '').trim().replace(/,/g, '.').replace(/[−–]/g, '-').replace(/\s+/g, ' '); if (!t) return { say: '' };
  let r, c, d, note = '', E = 0, whole = '', x;
  if (k.angle) {
    const m = /^(\d{1,2})\s*°?\s*(?:(\d{1,2})\s*['′]?)$/.exec(/[°'′ ]/.test(t) ? t : '') || /^(\d{1,2})\s*°\s*()$/.exec(t); let min;
    if (m && (m[2] === '' || +m[2] < 60)) min = +m[1] * 60 + +(m[2] || 0); else { const q = t.replace(/°$/, ''); if (!NUM.test(q) || +q > 90) return { say: 'Give an angle from 0° to 90°, such as 34.5 or 34° 30′.' }; min = up(+q * 60); if (Math.abs(+q * 60 - min) > 1e-6) note = `Taken as ${Math.floor(min / 60)}° ${min % 60}′, the nearest minute.`; }
    x = min / 60; if (min > 5400) return { say: 'Give an angle from 0° to 90°, such as 34.5 or 34° 30′.' };
    if (min === 5400) return id === 'tan' ? { say: 'tan 90° has no value.' } : { say: `${id} 90° = ${id === 'sin' ? 1 : 0}. The table stops just before it.` };
    r = Math.floor(min / 60); c = Math.floor(min % 60 / 6); d = min % 60 % 6;
  } else if (id === 'anti') {
    const B = /^((?:\d\u0305)+)(?:\.(\d{0,12}))?$/.exec(t);   /* a bar number, as a log below 0 is written: 2\u0305.3705 is −2 + 0.3705 */
    if (B) { const f = (B[2] || ''), c0 = +B[1].replace(/\u0305/g, ''), n4 = +f.slice(0, 4).padEnd(4, '0') + (+f[4] >= 5 ? 1 : 0), v = n4 - c0 * 10000; return { ...look('anti', (v / 10000).toFixed(4)), ask: `antilog ${t}`, steps: look('anti', (v / 10000).toFixed(4)).steps.slice(v < 0 ? 1 : 0), note: /[1-9]/.test(f.slice(4)) ? 'Taken to four figures after the point.' : '' }; }
    if (!/^-?(\d{1,2}(\.\d{0,12})?|\.\d{1,12})$/.test(t)) return { say: 'Give a logarithm, such as 1.3705 or −0.6295.' };
    const neg = t[0] === '-', [a, b = ''] = t.replace('-', '').split('.'), long = /[1-9]/.test(b.slice(4)); let v = (+a || 0) * 10000 + +(b.slice(0, 4).padEnd(4, '0')) + (+b[4] >= 5 ? 1 : 0); if (neg) v = -v; E = Math.floor(v / 10000); const m = v - E * 10000; if (long) note = 'Taken to four figures after the point.'; if (neg) whole = `${t.replace('-', '−')} is ${bar(E, String(m).padStart(4, '0'))}: the part after the point must not be negative.`;
    r = Math.floor(m / 100); c = Math.floor(m / 10) % 10; d = m % 10; x = v / 10000;
  } else {
    if (!NUM.test(t)) return { say: t[0] === '-' ? (id === 'log' ? 'Only a number above 0 has a logarithm.' : 'Give a number above 0.') : 'Give a number, such as 23.47.' };
    const f = figures(t); if (!f) return { say: id === 'log' ? 'Only a number above 0 has a logarithm.' : 'Give a number above 0.' }; if (f.long) note = 'Taken to four figures.'; E = f.e; r = Math.floor(f.n / 100); c = Math.floor(f.n / 10) % 10; d = f.n % 10; x = f.n * 10 ** (E - 3);
    if (id === 'root' || id === 'root10') { const want = E % 2 === 0 ? 'root' : 'root10'; if (want !== id) return { say: `${t} is in the other table: pair its figures off from the point.`, other: want }; }
  }
  const b = cell(id, r, c), D = diffs(id, r), none = d > 0 && !D, add = d ? (D ? D[d - 1] : 0) : 0, sum = b.n + (k.down ? -add : add), H = heads(id), steps = []; const pt = n => (k.bare ? '.' + String(n).padStart(4, '0') : (n / 10 ** b.dp).toFixed(b.dp));
  if (whole) steps.push(whole); steps.push(`Row ${rowName(id, r)}, under ${H.cols[c]}: ${pt(b.n)}`);
  if (d) steps.push(none ? `The figures change too fast here for mean differences, so the ${H.last[d - 1]} is left out.` : `Mean difference for ${H.last[d - 1]}: ${add}${k.down ? ', taken away' : ''}`); if (d && !none) steps.push(`${pt(b.n)} ${k.down ? '−' : '+'} ${(add / 10 ** b.dp).toFixed(b.dp).slice(k.bare ? 1 : 0)} = ${pt(sum)}`);
  let answer, exact, ask;
  if (k.angle) { answer = pt(sum); exact = k.f(x).toFixed(b.dp); const mm = Math.round(x * 60); ask = `${id} ${Math.floor(mm / 60)}°${mm % 60 ? ' ' + mm % 60 + '′' : ''}`; }
  else if (id === 'log') { let m = sum, e = E; if (m >= 10000) { m -= 10000; e++; } answer = bar(e, String(m).padStart(4, '0')); const v = Math.log10(x), n = up(v * 1e4), ee = Math.floor(n / 1e4); exact = bar(ee, String(n - ee * 1e4).padStart(4, '0')); ask = `log ${t}`; steps.push(E >= 0 ? `Before the point: ${E}, one less than its ${E + 1} figure${E ? 's' : ''} before the point.` : `Before the point: ${bar(E, '').slice(0, -1)}, since the first figure is number ${-E} after the point.`); }
  else if (id === 'anti') { answer = plain(sum, 3, E); exact = four(10 ** x); ask = `antilog ${whole ? bar(E, String(r * 100 + c * 10 + d).padStart(4, '0')) : t}`; if (answer === null) answer = `${(sum / 1000).toFixed(3)} × 10^${E}`.replace('-', '−'); steps.push(E >= 0 ? `The ${E} before the point: ${E + 1} figure${E ? 's' : ''} before the point.` : `The ${bar(E, '').slice(0, -1)} before the point: the first figure is number ${-E} after the point.`); }
  else { const p = id === 'sq' ? 2 * E : id === 'rec' ? -E : id === 'root' ? E / 2 : (E - 1) / 2; const v = id === 'sq' ? x * x : id === 'rec' ? 1 / x : Math.sqrt(x); answer = plain(sum, b.dp, p); if (answer === null || Math.abs(p) > 9) answer = `${(sum / 10 ** b.dp).toFixed(b.dp)} × 10^${p}`.replace('-', '−'); exact = four(v); ask = id === 'sq' ? `${t}²` : id === 'rec' ? `1 ÷ ${t}` : `√${t}`; if (p) steps.push(`Then the point is moved ${Math.abs(p)} place${Math.abs(p) > 1 ? 's' : ''} to the ${p > 0 ? 'right' : 'left'}.`); }
  return { row: r, col: c, d, add, none, body: b.n, sum, steps, note, ask, answer, exact, value: x };
}
