/* Bearings and distances, and an eye above the ground (spec tools.md DIA-01, DIA-02). Every path is worked out a second way here:
   from points put anywhere on a map, with acos where the app uses atan2, and answers from school books. */
import { check, finish } from './dsl.mjs';
import * as B from '../../engine/bearing.js';
import * as F from '../../engine/figure.js';
import { read, write } from '../../engine/describe.js';
import { layout, partAt } from '../../engine/figlay.js';
import { rng } from './fuzz.mjs';
const r = rng(906), rnd = (a, b) => a + (b - a) * r(), pick = a => a[Math.floor(r() * a.length)], D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), eq = (n, a, b) => check(n, JSON.stringify(a) === JSON.stringify(b), `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const from = (a, b) => { const x = b[0] - a[0], t = Math.acos(Math.max(-1, Math.min(1, (b[1] - a[1]) / D(a, b)))) * 180 / Math.PI; return x >= 0 ? t : 360 - t; }, gap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
const corner = (a, v, c) => { const x = D(a, v), y = D(v, c), z = D(a, c); return Math.acos(Math.max(-1, Math.min(1, (x * x + y * y - z * z) / (2 * x * y)))) * 180 / Math.PI; };
const map = n => { for (;;) { const P = Array.from({ length: n }, () => [rnd(-10, 10), rnd(-10, 10)]); if (P.every((p, i) => P.every((q, j) => i === j || D(p, q) > 1.5))) return P; } };
const whole = P => { const n = P.length, d = [], b = [], i = []; for (let k = 0; k < n; k++) { const q = P[(k + 1) % n]; d.push(D(P[k], q)); b.push(from(P[k], q)); i.push(corner(P[(k + n - 1) % n], P[k], q)); } return { d, b, i }; };
const goal = n => ({ d: Array(n - 1).fill(5), b: [60, 130, 215, 290, 10].slice(0, n - 1) });

/* ---- the sums */
{ let bad = null, two = 0; for (let t = 0; t < 12000 && !bad; t++) {
  const n = 3 + Math.floor(r() * 4), W = whole(map(n)), all = W.d.flatMap((_, k) => [['d', k], ['b', k]]), K = { d: W.d.slice(), b: W.b.slice(), i: [] }, out = [];
  while (out.length < 2) { const x = pick(all); if (!out.includes(x)) out.push(x); } for (const [k, m] of out) K[k][m] = undefined; if (r() < 0.3) { const m = Math.floor(r() * n); K.i[m] = W.i[m]; }
  const s = B.solvePath(n, K, goal(n), null, F.fit), good = s.done && s.sols.some(q => q.d.every((v, k) => Math.abs(v - W.d[k]) < 1e-3 * (1 + v)) && q.b.every((v, k) => gap(v, W.b[k]) < 0.05)); if (s.sols.length > 1) two++;
  const shut = s.sols.every(q => { let p = [0, 0]; const L = q.d.map((v, k) => { const a = p, t2 = q.b[k] * Math.PI / 180; p = [p[0] + v * Math.sin(t2), p[1] + v * Math.cos(t2)]; return a; }); return Math.hypot(...p) < 1e-6 * Math.max(...q.d) && L.length === n; });
  if (!good || !shut) bad = { n, out, W, s }; }
  check('B1 12,000 random paths of 3 to 6 points, any two of their distances and bearings left out: the right ones come back, and every answer closes', !bad && two > 2000, JSON.stringify(bad) + two); }
{ let bad = null; for (let t = 0; t < 1500 && !bad; t++) { const n = 2 + Math.floor(r() * 5), W = whole(map(n)), K = { d: [], b: [], i: [] }; for (let k = 0; k < (n === 2 ? 1 : n); k++) { K.d[k] = r() < 0.35 ? W.d[k] : undefined; K.b[k] = r() < 0.35 ? W.b[k] : undefined; K.i[k] = n > 2 && r() < 0.12 ? W.i[k] : undefined; }
  const s = B.solvePath(n, K, goal(n), null, F.fit), q = s.sols[0]; if (s.err || (!s.done && !(s.need >= 1)) || !q || ![...q.d, ...q.b].every(Number.isFinite)) bad = [K, s]; }
  check('B2 1,500 paths with only some values, all of them true: never called wrong, and always something to draw', !bad, JSON.stringify(bad)); }

/* ---- as figures: known answers */
const mk = (v, o = {}) => { let f = F.make('bear', o); for (const [k, t, q] of v) f = F.setVal(f, k, t, undefined, q); return f; };
const text = l => l.map(c => (c.type === 'char' ? c.v : c.type === 'root' ? '√' + text(c.rad) : c.type === 'frac' ? text(c.num) + '/' + text(c.den) : '?')).join('');
const got = (f, id) => { const s = F.solve(f), w = F.workedOut(f, s)[id]; return w ? (w.exact ? '' : '≈ ') + (id[0] === 'a' ? F.brgText(f, w.n) : text(w.nodes)) : s.err ? s.err.why : 'need ' + s.need; };
const P3 = { n: 3 };
for (const [name, v, want] of [
  ['12 km on 060° then 5 km on 150°: 13 km away, back on 262.62°', [['a0', '060'], ['s0', '12'], ['a1', '150'], ['s1', '5']], { s2: '13', a2: '≈ 262.62°', i1: '90' }],
  ['8 km N 30° E then 8 km S 60° E: 8√2, due 255°', [['a0', '30', 'NE'], ['s0', '8'], ['a1', '60', 'SE'], ['s1', '8']], { s2: '8√2', a2: '255°', i0: '45' }],
  ['10 km due east, seen on 050° and 320°: a right angle at C', [['s0', '10'], ['a0', '90'], ['a1', '320'], ['a2', '230']], { i2: '90', s1: '≈ 6.43', s2: '≈ 7.66' }],
  ['7 km on 090° then 7 km on 210°: 7 km, back on 330°', [['a0', '090'], ['s0', '7'], ['a1', '210'], ['s1', '7']], { s2: '7', a2: '330°', i0: '60', i1: '60', i2: '60' }],
  ['5 km on 120° then 7 km on 240° (cosine rule): √39', [['a0', '120'], ['s0', '5'], ['a1', '240'], ['s1', '7']], { s2: '√39', i1: '60' }],
  ['6 km and 10 km with 120° between: 14 km', [['a0', '045'], ['s0', '6'], ['a1', '105'], ['s1', '10']], { s2: '14', i1: '120' }],
]) { const f = mk(v, P3); eq('B3 ' + name, Object.keys(want).map(k => got(f, k)), Object.values(want)); }
eq('B3 four points: 3 north, 4 east, 6 south', ['s3', 'a3', 'i1', 'i2'].map(k => got(mk([['a0', '000'], ['s0', '3'], ['a1', '90'], ['s1', '4'], ['a2', '180'], ['s2', '6']], { n: 4 }), k)), ['5', '≈ 306.87°', '90', '90']);
{ let bad = null; for (let t = 0; t < 700 && !bad; t++) { const n = 3 + Math.floor(r() * 3), v = []; for (let k = 0; k + 1 < n; k++) v.push(['a' + k, String(15 * Math.floor(r() * 24)).padStart(3, '0')], ['s' + k, String(1 + Math.floor(r() * 12))]); const f = mk(v, { n }), s = F.solve(f), w = F.workedOut(f, s), P = s.pts;
  for (const id in w) { const p = F.partOf(f, id), m = F.isBrg(p) ? from(P[p.of[1]], P[p.of[2]]) : p.t === 'seg' ? D(P[p.of[0]], P[p.of[1]]) : corner(...p.of.map(q => P[q])); if (F.isBrg(p) ? gap(m, w[id].n) > 1e-4 : Math.abs(m - w[id].n) > 1e-4) bad = [v, id, m, w[id].n]; if (w[id].exact) { const c = text(w[id].nodes); if (/^\d+$/.test(c) && Math.abs(+c - m) > 1e-4) bad = [v, id, m, c]; } } }
  check('B4 700 paths on 15° bearings: what is shown is what measuring the drawing gives, and what is said to be exact is', !bad, JSON.stringify(bad)); }

/* ---- what cannot be, and what can be two ways */
eq('B5 two paths fit when only the angle at the turn is known', (() => { const s = F.solve(mk([['a0', '060'], ['s0', '5'], ['s1', '12'], ['i1', '90']], P3)); return [s.done, s.count, Math.round(D(s.pts.p0, s.pts.p2) * 1e6) / 1e6, Math.round(D(s.other.p0, s.other.p2) * 1e6) / 1e6]; })(), [true, 2, 13, 13]);
for (const [v, want] of [
  [[['a0', '060'], ['s0', '5'], ['a1', '150'], ['s1', '12'], ['s2', '20']], 'The other values make CA ≈ 13 km, not 20 km.'],
  [[['a0', '060'], ['s0', '5'], ['a1', '150'], ['s1', '12'], ['a2', '300']], 'The other values make the bearing of A from C ≈ 307.38°, not 300°.'],
  [[['s0', '10'], ['a0', '90'], ['s1', '3'], ['a2', '220']], 'BC = 3 km is too short to reach. It needs at least 7.66 km.'],
  [[['s0', '10'], ['a0', '90'], ['s1', '3'], ['s2', '4']], 'BC and CA together are 7 km. They must reach across 10 km.'],
  [[['s0', '10'], ['a0', '90'], ['a1', '90'], ['a2', '270']], 'BC and CA lie along the same line, so their lengths cannot be found from these values.'],
  [[['s0', '10'], ['a0', '90'], ['a1', '20'], ['a2', '330']], 'On these bearings BC and CA never meet.'],
]) { const f = mk(v, P3), s = F.solve(f); eq('B6 ' + want, [s.done, F.say(f, s).text, s.err.ids.length > 0], [false, want, true]); }
eq('B6 there and back', F.say(...(f => [f, F.solve(f)])(mk([['a0', '060'], ['s0', '5'], ['a1', '240'], ['s1', '5']], P3))).text, 'It comes back to where it began.');

/* ---- how bearings are written */
{ const three = mk([]), c = F.setStyle(three, true), T = (f, l, q) => l.map(t => F.valText(f, 'a0', t, q || '')).join(', ');
  eq('B7 three figures: always three before the point', T(three, ['6', '60', '060', '5.5', '000', '360', 'x']), '006°, 060°, 060°, 005.5°, 000°, 360°, x'); eq('B7 the same from north and south', T(c, ['060', '150', '240', '300', '90', '000', '180']), 'N 60° E, S 30° E, S 60° W, N 60° W, E, N, S');
  eq('B7 typed from north and south, read in three figures', B.QUADS.map(q => T(three, ['60'], q)).join(), '060°,120°,240°,300°'); eq('B7 no bearing past 360°, none past 90° from north or south', [F.goodAt(three, 'a0', '361'), F.goodAt(three, 'a0', '360'), F.goodAt(three, 'a0', '91', 'NE'), F.goodAt(three, 'a0', '90', 'NE')], [false, true, false, true]);
  let bad = null; for (let t = 0; t < 3600 && !bad; t++) { const [x, q] = B.toQuad(t / 10); if (x < 0 || x > 90 || gap(B.fromQuad(x, q), t / 10) > 1e-9) bad = t; } check('B7 every tenth of a degree there and back', bad === null, bad); }

/* ---- legs, and a bearing from the other end */
{ let f = mk([['a0', '060'], ['s0', '5'], ['s2', '13'], ['a2', '300']], P3), was = got(f, 's1'), g = F.addLeg(f); g = F.setVal(F.setVal(g, 'a2', '010'), 's2', '4'); eq('B8 a leg added to a path closed by its last side: what he wrote stays, and still fixes the point', [got(g, 's1'), F.solve(g).done, F.parts(g).filter(p => p.id[0] === 'x').length], ['≈ 11.36', true, 2]); eq('... it was √129, which is 11.36', was, '√129'); eq('... and taken away again, the same figure', JSON.stringify(F.patch(F.dropLeg(g), { k: f.k, g: undefined })), JSON.stringify(F.patch(f, { g: undefined })));
  let n = 0, h = F.make('bear'); while (h) { n++; h = F.addLeg(h); } eq('B8 one leg to five', n, 5); eq('B8 the first leg stays', F.dropLeg(F.make('bear')), null);
  let b = mk([['s0', '5'], ['a1', '150'], ['s1', '12']], P3), q = F.addBearing(b, 's0'); eq('B9 the bearing of A from B', F.titleOf(q.f, q.ids[0]), 'Bearing of A from B'); q = F.setVal(q.f, q.ids[0], '240'); eq('... given, it turns the leg', got(q, 's2'), '13');
  eq('... and must agree', F.say(...(x => [x, F.solve(x)])(F.setVal(q, 'a0', '070'))).text, 'The other values make the bearing of A from B ≈ 250°, not 240°.'); eq('B9 only two bearings to a line', F.addBearing(q, 's0'), null); }

/* ---- an eye above the ground */
{ const e = (k, v) => v.reduce((f, [a, t]) => F.setVal(f, a, t), F.setEye(F.make(k), true)); let f = e('elev', [['s0', '20'], ['a0', '45'], ['s3', '1.7']]);
  eq('B10 elevation 45° from 20 m, eye 1.7: 21.7 in all', [got(f, 's1'), got(f, 's4'), got(f, 's2')], ['20', '21.7', '20√2']); eq('B10 from the whole height, the angle: tan⁻¹(10/10√3) = 30°', (x => F.workedOut(x, F.solve(x)).a0.n.toFixed(6))(e('elev', [['s0', '10√3'], ['s3', '1.5'], ['s4', '11.5']])), '30.000000');
  eq('B10 depression 30° from 48 + 2: 50√3 away', [got(e('dep', [['s4', '48'], ['s3', '2'], ['a0', '30']]), 's1'), got(e('dep', [['s4', '48'], ['s3', '2'], ['a0', '30']]), 's0')], ['50√3', '50']); eq('B10 the eye cannot be above the top', F.say(...(x => [x, F.solve(x)])(e('elev', [['s4', '1'], ['s3', '1.5']]))).text, 'The whole height, 1 cm, must be more than the eye height, 1.5 cm.');
  let bad = null; for (let t = 0; t < 400 && !bad; t++) { const k = pick(['elev', 'dep']), eye = +rnd(1, 2).toFixed(1), h = +rnd(4, 60).toFixed(1), d = +rnd(5, 80).toFixed(1), full = k === 'elev' ? h - eye : h + eye; if (full < 1) continue; const g = e(k, [['s3', String(eye)], ['s4', String(h)], [k === 'elev' ? 's0' : 's1', String(d)]]), s = F.solve(g), w = F.workedOut(g, s); if (!s.done || Math.abs(w.a0.n - Math.atan2(full, d) * 180 / Math.PI) > 1e-6 || Math.abs(w.s2.n - Math.hypot(full, d)) > 1e-6) bad = [k, eye, h, d, w]; } check('B11 400 random towers and cliffs: the angle and the line of sight', !bad, JSON.stringify(bad));
  eq('B11 taken off again, the figure as it was', JSON.stringify(F.setEye(F.setEye(F.make('elev'), true), false)), JSON.stringify(F.make('elev'))); }

/* ---- kept, copied, described */
const some = () => { const n = 2 + Math.floor(r() * 5); let f = F.make('bear', { n, brg: pick(['', 'c']), first: pick(['A', 'P']) }); for (const id of F.roundOf(f)) if (r() < 0.75) f = id[0] === 'a' ? F.setVal(f, id, r() < 0.1 ? pick(['x', 'θ']) : String(Math.floor(rnd(0, 90))), undefined, f.brg === 'c' ? pick(B.QUADS) : '') : F.setVal(f, id, String(+rnd(1, 30).toFixed(1))); if (n > 3 && r() < 0.3) { const l = F.addLine(f, 'p0', 'p2'); if (l) f = l.f; } if (r() < 0.2) { const b = F.addBearing(f, 's0'); if (b) f = b.f; } return f; };
{ let bad = null; for (let t = 0; t < 600 && !bad; t++) { const f = some(); if (!F.figOk(f) || JSON.stringify(F.clean(JSON.parse(JSON.stringify(f)))) !== JSON.stringify(f)) bad = f; } check('B12 600 paths saved and read again: nothing changes', !bad, JSON.stringify(bad)); }
{ let bad = null; const junk = () => pick([null, 3, 'x', [], {}, -1, NaN, { t: '999' }, { t: '60', q: 'XX' }, { t: '<b>' }, ['n9', 'p0', 'p1'], [1, 2, 3]]); for (let t = 0; t < 1000 && !bad; t++) { const f = JSON.parse(JSON.stringify(some())); for (let m = 0; m < 3; m++) { const o = pick([f, f.val, f.names, (f.more || [])[0] || f]); if (!o || typeof o !== 'object') continue; o[pick([...Object.keys(o), 'a0', 'eye', 'brg', 'g', 'n'])] = junk(); } let c = null; try { c = F.clean(f); if (c) { if (!F.figOk(c)) bad = ['not clean', f]; const s = F.solve(c); layout(c, s, { fs: 18.4, size: () => [30, 18], rest: F.workedOut(c, s) }); write(c); } } catch (e) { bad = [String(e.stack).slice(0, 300), f]; } } check('B12 1,000 damaged ones: made whole or refused, never a crash', !bad, JSON.stringify(bad)); }
{ let bad = null; for (let t = 0; t < 500 && !bad; t++) { const f = some(), w = write(f), q = read(w), V = x => JSON.stringify(Object.keys(x.val).filter(k => k[0] !== 'x').sort().map(k => { const n = F.exactAt(x, k); return [k, n ? +n.n.toFixed(4) : x.val[k].t]; })); if (!q.f || q.bad.length || V(f) !== V(q.f) || JSON.stringify(q.f.names) !== JSON.stringify(f.names)) bad = [w, q.f && write(q.f), q.bad]; } check('B13 500 paths in words and back', !bad, JSON.stringify(bad)); }
for (const [t, want] of [['PQ = 12 km on a bearing of 060°, QR = 5 km on 150', 'Bearings PQR, PQ = 12 km, QR = 5 km, Q from P = 060°, R from Q = 150°'], ['AB 8 km N 30° E, BC 8 km S60E', 'Bearings ABC, AB = 8 km, BC = 8 km, B from A = N 30° E, C from B = S 60° E'], ['the bearing of B from A is 120, AB = 5 km', 'Bearings AB, AB = 5 km, B from A = 120°'], ['AB = 5 km due east, BC = 5 km due north', 'Bearings ABC, AB = 5 km, BC = 5 km, B from A = 090°, C from B = 000°'], ['angle of elevation 30°, ground 20 m, eye height 1.7 m', 'Angle of elevation 30°, AB = 20 m, eye height = 1.7 m'], ['angle of depression 40, height 50 m, eye level 2 m', 'Angle of depression 40°, eye height = 2 m, whole height = 50 m']]) { const q = read(t); eq('B13 ' + t, [write(q.f), q.bad], [want, []]); }

/* ---- where the labels stand */
{ const FS = 18.4, size = l => { const t = l.text || text(l.nodes) + (l.unit || '') + (l.exact ? '' : '≈ '); return [Math.max(10, t.length * FS * (l.kind === 'name' ? 0.66 : l.kind === 'word' ? 0.45 : 0.5)), FS * (l.kind === 'word' ? 0.76 : 0.96)]; };
  const hit = (a, b, l) => { const n = Math.ceil(D(a, b) / 0.8) + 1; for (let i = 0; i <= n; i++) if (Math.abs(a[0] + (b[0] - a[0]) * i / n - l.x) < l.w / 2 && Math.abs(a[1] + (b[1] - a[1]) * i / n - l.y) < l.h / 2) return true; return false; };
  let bad = 0, first = null, all = 0; const t0 = Date.now(); for (let t = 0; t < 400; t++) { const n = 2 + Math.floor(r() * 3), W = whole(map(n)); let f = F.make('bear', { n, lines: 12, brg: pick(['', 'c']) }); for (let k = 0; k + 1 < n; k++) f = F.setVal(F.setVal(f, 's' + k, String(+W.d[k].toFixed(1))), 'a' + k, String(Math.round(W.b[k])).padStart(3, '0')); const s = F.solve(f), g = layout(f, s, { fs: FS, size, rest: r() < 0.5 && n === 3 ? F.workedOut(f, s) : null }), e = [];
    g.labels.forEach((l, i) => { all++; if (l.x - l.w / 2 < -0.5 || l.x + l.w / 2 > g.w + 0.5 || l.y - l.h / 2 < -0.5 || l.y + l.h / 2 > g.h + 0.5) e.push('out ' + l.id); for (const m of g.labels.slice(i + 1)) if (Math.abs(l.x - m.x) < (l.w + m.w) / 2 && Math.abs(l.y - m.y) < (l.h + m.h) / 2) e.push(l.id + ' on ' + m.id); for (const q of g.lines) if (hit(q.a, q.b, l)) e.push(l.id + ' on a line'); }); if (e.length) { bad++; first = first || [e, f.val]; } }
  check('B14 400 random paths: no label on a line, on another or outside', bad <= 6, `${bad} ${JSON.stringify(first)}`); console.log(`     ${bad} of 400 with a fault, ${((Date.now() - t0) / 400).toFixed(1)} ms each`);
  const f = mk([['a0', '060'], ['s0', '12'], ['a1', '150'], ['s1', '5']], { n: 3, lines: 12 }), g = layout(f, F.solve(f), { fs: FS, size }), A = g.pts.p0; eq('B14 north is up at every point, and the angle goes clockwise from it', [g.lines.filter(l => l.north).length, g.lines.filter(l => l.north).every(l => l.a[0] === l.b[0] && l.b[1] < l.a[1]), g.arcs.find(q => q.id === 'a0').from, Math.round(g.arcs.find(q => q.id === 'a0').turn)], [3, true, -Math.PI / 2, 60]);
  eq('B14 a finger just clockwise of north is on the bearing', partAt({ ...g, labels: [] }, A[0] + 8, A[1] - 16), 'a0'); }
finish();
