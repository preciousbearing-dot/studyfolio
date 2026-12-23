/* Four-sided shapes (tools.md FIG-12), checked a second way: a shape is made here from its corners, with nothing of the app's; some of its
   sizes are typed into the app's figure; and the app must come back to the same shape, or say truly how much is missing.
   node tests/engine/quads.mjs [how many random shapes of each kind] */
import * as F from '../../engine/figure.js';
import * as D from '../../engine/describe.js';
import { read } from '../../engine/strokes.js';
import { choices, toFigure } from '../../engine/drawn.js';
const N = +process.argv[2] || 60; let bad = 0, n = 0; const ok = (c, t) => { n++; if (!c) { bad++; if (bad < 25) console.log('FAIL', t); } };
let seed = 7; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }, RAD = Math.PI / 180;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), ang = (a, v, b) => { const x = [a[0] - v[0], a[1] - v[1]], y = [b[0] - v[0], b[1] - v[1]]; return Math.acos(Math.max(-1, Math.min(1, (x[0] * y[0] + x[1] * y[1]) / Math.hypot(...x) / Math.hypot(...y)))) / RAD; };
const rot = (P, t) => P.map(([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]), ccw = P => P.every((a, i) => { const b = P[(i + 1) % 4], c = P[(i + 2) % 4]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 1.5; });
const MAKE = {
  square: () => { const a = R(2, 9); return [[0, 0], [a, 0], [a, a], [0, a]]; }, rect: () => { const a = R(2, 9), b = R(2, 9); return [[0, 0], [a, 0], [a, b], [0, b]]; },
  para: () => { const a = R(3, 9), v = [R(-3, 3), R(2, 6)]; return [[0, 0], [a, 0], [a + v[0], v[1]], v]; }, rhom: () => { const a = R(3, 9), t = R(35, 145) * RAD, v = [a * Math.cos(t), a * Math.sin(t)]; return [[0, 0], [a, 0], [a + v[0], v[1]], v]; },
  kite: () => { const w = R(2, 5), p = R(1, 5), q = R(2, 8); return [[0, p], [-w, 0], [0, -q], [w, 0]]; }, trap: () => { const a = R(6, 11), h = R(2, 5), x = R(-1, 3), c = R(2, 5); return [[0, 0], [a, 0], [x + c, h], [x, h]]; },
  legs: () => { const a = R(6, 11), h = R(2, 5), c = R(1.5, 5); return [[0, 0], [a, 0], [(a + c) / 2, h], [(a - c) / 2, h]]; }, quad: () => [[R(-1, 1), R(-1, 1)], [R(5, 8), R(-1, 1)], [R(5, 8), R(4, 7)], [R(-1, 1), R(4, 7)]],
};
/* a number as he could type it, a fraction of whole numbers with an error far below what is measured */
const typed = v => { let [h0, h1, k0, k1, x] = [0, 1, 1, 0, v]; for (;;) { const a = Math.floor(x), h = a * h1 + h0, k = a * k1 + k0; if (k > 9999 || h > 99999) break; [h0, h1, k0, k1] = [h1, h, k1, k]; if (x - a < 1e-9) break; x = 1 / (x - a); } return k1 === 1 ? String(h1) : `${h1}/${k1}`; };
const FREE = { square: 1, rect: 2, para: 3, rhom: 2, kite: 3, trap: 4, legs: 3, quad: 5 };
for (const kind of Object.keys(MAKE)) for (let t = 0; t < N; t++) {
  let P; do P = MAKE[kind](); while (!ccw(P)); P = rot(P, R(0, 6));
  let f = F.make(kind === 'legs' ? 'trap' : kind, { u: '' }); if (kind === 'legs') f = F.setLegs(f, true);
  f = F.addLine(F.addLine(f, 'p0', 'p2').f, 'p1', 'p3').f; const h = R() < 0.4 && F.addHeight(f, 'p3'); if (h) f = h.f;
  const at = { p0: P[0], p1: P[1], p2: P[2], p3: P[3] }; if (h) { const [, a, b, c] = F.partOf(f, h.ids[0]).by.map(i => at[i] || i), d = [c[0] - b[0], c[1] - b[1]], k = ((a[0] - b[0]) * d[0] + (a[1] - b[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2); at[h.ids[0]] = [b[0] + k * d[0], b[1] + k * d[1]]; }
  const ps = F.parts(f).filter(p => (p.t === 'seg' || p.t === 'ang') && !(h && p.t === 'ang' && p.id === h.ids[2])), size = p => (p.t === 'seg' ? dist(at[p.of[0]], at[p.of[1]]) : ang(...p.of.map(i => at[i]))), same = s => ps.every(p => Math.abs(F.sizeOf(f, { ...s, angs: null }, p) - size(p)) < 2e-3 * Math.max(1, size(p)));
  /* values one by one, in any order, till it is settled */
  const order = ps.slice().sort(() => R() - 0.5); let s = F.solve(f), last = 99, k = 0;
  while (!s.done && k < order.length) { const p = order[k++]; f = F.setVal(f, p.id, typed(size(p))); s = F.solve(f); if (s.err) break; const need = s.done ? 0 : s.need + (s.sizeOnly ? 1 : 0); ok(need <= last, `${kind} ${t}: more needed after ${p.id}`); last = need; ok(k + need >= FREE[kind], `${kind} ${t}: ${k} values and ${need} more are too few`);
    /* an angle it says it knows already is the true one */
    if (!s.done) for (const [id, w] of Object.entries(F.workedOut(f, s))) ok(Math.abs(w.n - size(F.partOf(f, id))) < 1e-3, `${kind} ${t}: said ${id} = ${w.n} too early, it is ${size(F.partOf(f, id))} ` + JSON.stringify(f.val)); }
  ok(!s.err && s.done, `${kind} ${t}: ${s.err ? s.err.why : 'not done'} ` + JSON.stringify(f.val)); if (!s.done) continue;
  let hit = same(s); for (let a = 1; !hit && a < (s.count || 1); a++) hit = same(F.solve({ ...f, alt: a })); ok(hit, `${kind} ${t}: another shape (${s.count || 1} found) ` + JSON.stringify(f.val));
  /* every other size it works out is right; and one wrong value more is refused */
  if (same(s) && !s.two) { for (const [id, w] of Object.entries(F.workedOut(f, s))) ok(Math.abs(w.n - size(F.partOf(f, id))) < 2e-3 * Math.max(1, w.n), `${kind} ${t}: ${id} = ${w.n}`); const q = order.slice(k).find(p => p.t === 'seg'); if (q) { const g = F.setVal(f, q.id, typed(size(q) * 1.2)), e = F.solve(g, { last: q.id }); if (!e.err && F.parts(g).every(p => !g.val[p.id] || Math.abs(F.sizeOf(g, { ...e, angs: null }, p) - F.numOf(g, p.id)) < (p.t === 'ang' ? 0.61 : F.numOf(g, p.id) * 0.0121 + 0.007))) continue;   /* a side so nearly square to it that the rounding allows it */
    ok(e.err && e.err.ids.includes(q.id), `${kind} ${t}: a wrong ${q.id} went through ${JSON.stringify(e.err)} ${JSON.stringify(g.val)}`); } }
  ok(JSON.stringify(F.clean(f)) === JSON.stringify(f), `${kind} ${t}: not whole`);
}
/* questions of the kind examinations ask, the answers known */
const V = (f, id) => { const w = F.workedOut(f, F.solve(f))[id]; return w ? (w.exact ? '' : '≈ ') + JSON.stringify(w.nodes).replace(/"mode":"math"|"id":"[^"]*"|"type":"[^"]*"/g, '').replace(/[^\d√.r]|(?<=a|e)r/g, c => (c === 'r' ? '√' : '')) : ''; };
const ASK = [
  ['the diagonals of a rhombus are 16 and 12: its side', 'rhombus ABCD, diagonal AC = 16, diagonal BD = 12', { AB: 10 }], ['a square with a diagonal of 10', 'square ABCD, diagonal AC = 10', { AB: Math.sqrt(50) }],
  ['a rhombus of side 6 with an angle of 60°', 'rhombus ABCD, AB = 6, ∠A = 60°', { BD: 6, AC: 6 * Math.sqrt(3) }], ['a rectangle 8 by 6', 'rectangle ABCD, AB = 8, BC = 6', { AC: 10 }],
  ['a kite with sides 10 and 17 and a diagonal of 16', 'kite ABCD, AB = 10, BC = 17, diagonal BD = 16', { AC: 21 }], ['a trapezium with a height', 'trapezium ABCD, AB = 14, DC = 8, AD = 5, height = 4', { BC: 5 }], ['a trapezium whose other two sides are parallel', 'trapezium PQRS, QR ∥ PS, QR = 14, PS = 8, PQ = 5, SR = 5', { PR: Math.sqrt(121 + 16) }], ['a trapezium with equal sides said the other way', 'trapezium ABCD with AD = BC, AB = 16, DC = 10, AD = 5', { BC: 5 }],
  ['an isosceles trapezium', 'isosceles trapezium ABCD, AB = 16, DC = 10, AD = 5', { BC: 5, AC: Math.sqrt(13 * 13 + 16) }], ['a parallelogram by its two diagonals and a side', 'parallelogram ABCD, AB = 7, diagonal AC = 8, diagonal BD = 10', { BC: Math.sqrt((64 + 100 - 98) / 2) }],
  ['a right-angled trapezium', 'trapezium ABCD, AB = 12, DC = 7, ∠A = 90°, AD = 12', { BC: 13 }], ['any quadrilateral', 'quadrilateral ABCD, AB = 3, BC = 4, ∠B = 90°, CD = 12, DA = 13', { AC: 5 }],
];
for (const [t, words, want] of ASK) { const { f: f0, bad: b } = D.read(words); ok(f0 && !b.length, `${t}: "${words}" not read ${JSON.stringify(b)}`); if (!f0) continue; let f = f0; for (const l of Object.keys(want)) { const id = c => Object.keys(f.names).find(k => f.names[k] === c), has = F.parts(f).some(p => p.t === 'seg' && F.wordOf(f, p.id).split('').sort().join('') === l.split('').sort().join('')); if (!has) f = F.addLine(f, id(l[0]), id(l[1])).f; } const s = F.solve(f), w = F.workedOut(f, s); ok(s.done, `${t}: ${s.err ? s.err.why : 'needs ' + s.need}`); for (const [l, v] of Object.entries(want)) { const p = F.parts(f).find(q => q.t === 'seg' && F.wordOf(f, q.id).split('').sort().join('') === l.split('').sort().join('')), m = w[p.id]; ok(m && Math.abs(m.n - v) < 1e-9 && m.exact, `${t}: ${l} = ${m && m.n} ${m && m.exact}, not ${v}`); } ok(JSON.stringify(D.read(D.write(f)).f && F.solve(D.read(D.write(f)).f).pts) === JSON.stringify(F.solve({ ...D.read(D.write(f)).f }).pts) && D.read(D.write(f)).bad.length === 0, `${t}: written as "${D.write(f)}"`); }
/* what is said when the values cannot be */
const SAY = [['square', { a0: 80 }, 'Angle A is 90° in a square.'], ['square', { s0: 4, s1: 5 }, 'In a square, AB and BC are equal.'], ['rhom', { a0: 60, a1: 100 }, 'In a rhombus, angle A and angle B make 180° together.'], ['trap', { a0: 60, a3: 100 }, 'In a trapezium, angle A and angle D make 180° together.'], ['kite', { a1: 100, a3: 90 }, 'In a kite, angle B and angle D are equal.'],
  ['quad', { a0: 100, a1: 100, a2: 100, a3: 100 }, 'The four angles make 400°. In a shape with four sides they make 360°.'], ['quad', { s0: 20, s1: 3, s2: 4, s3: 5 }, 'BC, CD and DA together are 12. That cannot reach across AB = 20.'], ['quad', { a0: 190 }, 'An angle in this shape is less than 180°.'], ['rect', { a2: 85 }, 'Angle C is 90° in a rectangle.'], ['para', { s0: 5, s2: 6 }, 'In a parallelogram, AB and CD are equal.']];
for (const [k, v, t] of SAY) { let f = F.make(k); for (const i in v) f = F.setVal(f, i, String(v[i]), ''); const s = F.solve(f, { last: Object.keys(v).pop() }); ok(s.err && s.err.why === t, `${k} ${JSON.stringify(v)}: "${s.err && s.err.why}"`); }
/* a corner pulled by a finger: what is given stays, the shape stays of its kind, and where it can the corner follows */
for (const kind of ['rect', 'para', 'rhom', 'kite', 'trap', 'legs', 'quad']) for (let t = 0; t < N / 2; t++) {
  let f = F.make(kind === 'legs' ? 'trap' : kind, { u: '' }); if (kind === 'legs') f = F.setLegs(f, true); const i = Math.floor(R(0, 4)), s = F.solve(f), p = s.pts['p' + i], q = [p[0] + R(-1, 1), p[1] + R(-1, 1)], g = F.drag(f, s, 'p' + i, q), z = F.solve(g); ok(g && F.figOk(g) && !z.err, `${kind}: pull ${i}`);
  if (['kite', 'quad'].includes(kind) === false && i > 1 || kind === 'quad' && i > 1) ok((kind === 'rect' && i === 3 ? Math.abs(z.pts.p3[1] - q[1]) : dist(z.pts['p' + i], q)) < 0.02 || kind === 'rhom' || kind === 'para' && z.r, `${kind}: corner ${i} did not follow, ${dist(z.pts['p' + i], q).toFixed(3)} away`);
  const v = F.setVal(f, 's0', '6', ''), w = F.solve(v), x = F.solve(F.drag(v, w, 'p' + i, [w.pts['p' + i][0] + 0.8, w.pts['p' + i][1] + 0.6])); ok(!x.err && Math.abs(dist(x.pts.p0, x.pts.p1) - 6) < 1e-6, `${kind}: the 6 went with a pull`);
}
/* drawn with a finger, a little shaky: the right name is offered, first when it is clear, and the figure has the drawing's own proportions */
{ const count = {}; for (const kind of ['square', 'rect', 'para', 'rhom', 'trap', 'quad']) for (let t = 0; t < N / 2; t++) {
  const FIX = { square: [[0, 0], [90, 0], [90, 90], [0, 90]], rect: [[0, 0], [130, 0], [130, 80], [0, 80]], para: [[0, 0], [130, 0], [175, 75], [45, 75]], rhom: [[0, 0], [100, 0], [150, 86], [50, 86]], trap: [[0, 0], [150, 0], [115, 80], [30, 80]], quad: [[0, 0], [150, 15], [120, 110], [20, 70]] }[kind], P = rot(FIX, R(-0.05, 0.05)).map(([x, y]) => [x + 200 + R(-1, 1), 300 - y + R(-1, 1)]), path = []; P.concat([P[0]]).forEach((v, i, l) => { if (i) for (let j = 0; j < 25; j++) path.push([l[i - 1][0] + (v[0] - l[i - 1][0]) * j / 25 + R(-0.6, 0.6), l[i - 1][1] + (v[1] - l[i - 1][1]) * j / 25 + R(-0.6, 0.6)]); });
  const r = read(path), c = r ? choices(r.of) : [], k = c.map(x => x.kind); count[kind] = (count[kind] || 0) + (k[0] === kind ? 1 : 0); ok(k.includes(kind), `drawn ${kind}: offered ${k}`); const it = c.find(x => x.kind === kind); if (!it) continue;
  const g = toFigure(it, { first: 'A', u: '', fs: 20, left: 68, right: 586, top: 40, pad: 0 }), z = F.solve(g.fig), want = P.map((a, i) => dist(a, P[(i + 1) % 4])), got = P.map((_, i) => dist(z.pts['p' + i], z.pts['p' + (i + 1) % 4])), sum = l => l.reduce((a, b) => a + b, 0), norm = l => l.map(x => x / sum(l)).sort((a, b) => a - b), w = norm(want); ok(norm(got).every((x, i) => Math.abs(x - w[i]) < 0.03), `drawn ${kind}: ${norm(got).map(x => x.toFixed(3))} for ${w.map(x => x.toFixed(3))}`);
} for (const k in count) ok(count[k] >= N / 2 * 0.8, `${k} came first only ${count[k]} times of ${N / 2}`); }
console.log(bad ? `${bad} of ${n} checks failed` : `quads: ${n} checks, all good`); process.exit(bad ? 1 : 0);
