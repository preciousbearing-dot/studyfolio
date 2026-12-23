/* Shapes (spec tools.md FIG, KEYF-03, LAB-01, LAB-04), without drawing. Every figure is worked out by engine/figure.js and then
   checked by a second method that shares no code with it: from the corners' coordinates alone, against the sine rule, the cosine
   rule, the angle sum and two area formulas; and worked questions of the kind WAEC sets, whose answers are known. */
import { check, eq, finish } from './dsl.mjs';
import { calcRow } from '../../engine/calc.js';
import * as F from '../../engine/figure.js';
import { rng, genOps, runOps } from './fuzz.mjs';
import { fresh, keys } from './dsl.mjs';
import { freeCursor, isFree } from '../../engine/doc.js';
import { toText, cleanNodes, pasteNodes } from '../../engine/clip.js';
import { validateDoc, checkAll } from '../../engine/check.js';
import { repairRecord, toRecord, fromRecord } from '../../engine/persist.js';
import { toJSON, fromJSON } from '../../engine/serialize.js';
import { readLine } from '../../engine/pagesum.js';
import { move } from '../../engine/nav.js';

const R = Math.PI / 180, r = rng(20261223), rnd = (a, b) => a + (b - a) * r(), pick = a => a[Math.floor(r() * a.length)];
const t4 = x => String(+x.toFixed(x < 100 ? 4 : 2)), close = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const D = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
/* an angle by the cosine rule from three distances (figure.js uses the directions of the arms) */
const cosA = (a, v, b) => { const x = D(a, v), y = D(v, b), z = D(a, b); return Math.acos(Math.max(-1, Math.min(1, (x * x + y * y - z * z) / (2 * x * y)))) / R; };
const fill = (kind, vals, o) => { let f = F.make(kind, o); for (const [k, v] of Object.entries(vals)) f = F.setVal(f, k, String(v)); return f; };
const text = nodes => nodes.map(n => n.type === 'root' ? '√' + text(n.rad) : n.type === 'frac' ? text(n.num) + '/' + text(n.den) : n.v).join('');
const out = (f, id) => { const s = F.solve(f), w = F.workedOut(f, s)[id]; return w ? (w.exact ? '' : '≈ ') + text(w.nodes) : 'none'; };
const msg = f => F.say(f, F.solve(f)).text;

/* the whole second method for one triangle: null, or what is wrong */
function second(s, [a, b, c]) {
  const A = s.pts[a], B = s.pts[b], C = s.pts[c], x = D(B, C), y = D(C, A), z = D(A, B), al = cosA(B, A, C), be = cosA(A, B, C), ga = cosA(B, C, A);
  if (!close(al + be + ga, 180, 1e-7)) return 'angle sum ' + (al + be + ga);
  const k = [x / Math.sin(al * R), y / Math.sin(be * R), z / Math.sin(ga * R)]; if (Math.min(al, be, ga) > 1 && (!close(k[0], k[1], 1e-5) || !close(k[1], k[2], 1e-5))) return 'sine rule ' + k;
  const shoe = Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])) / 2, half = x * y * Math.sin(ga * R) / 2, p = (x + y + z) / 2, heron = Math.sqrt(Math.max(0, p * (p - x) * (p - y) * (p - z)));
  if (Math.min(al, be, ga) > 1 && (!close(shoe, half, 1e-5) || !close(shoe, heron, 1e-4))) return 'areas ' + [shoe, half, heron];
  return null;
}
const givenHold = (f, s, tol = 2e-6) => { for (const p of F.parts(f)) { const v = f.val[p.id]; if (!v || !F.isNum(v.t)) continue; const m = p.t === 'seg' ? D(s.pts[p.of[0]], s.pts[p.of[1]]) : cosA(...p.of.map(q => s.pts[q])); if (!close(m, parseFloat(v.t), tol)) return p.id + ' is ' + m + ', given ' + v.t; } return null; };

{ /* 4,000 random triangles, given in every way that settles them */
  const WAYS = { sss: ['s0', 's1', 's2'], sas: ['s0', 'a1', 's1'], sas2: ['s1', 'a2', 's2'], sas3: ['s2', 'a0', 's0'], asa: ['a1', 's1', 'a2'], aas: ['a0', 'a1', 's1'], aas2: ['a0', 'a2', 's0'], ssa: ['s0', 's2', 'a1'], ssa2: ['s1', 's0', 'a0'], ssa3: ['s2', 's1', 'a1'] };
  const bad = {}, two = { yes: 0, no: 0 }; let n = 0;
  for (let i = 0; i < 4000; i++) {
    const P = [[rnd(-9, 9), rnd(1, 9)], [0, 0], [rnd(2, 12), 0]], z = D(P[0], P[1]), x = D(P[1], P[2]), y = D(P[2], P[0]), A = [cosA(P[1], P[0], P[2]), cosA(P[0], P[1], P[2]), cosA(P[1], P[2], P[0])];
    if (Math.min(...A) < 4) continue; n++;
    const all = { s0: t4(z), s1: t4(x), s2: t4(y), a0: t4(A[0]), a1: t4(A[1]), a2: t4(A[2]) };
    for (const [w, ids] of Object.entries(WAYS)) {
      const f = fill('tri', Object.fromEntries(ids.map(k => [k, all[k]]))), s = F.solve(f); let why = s.done ? second(s, ['p0', 'p1', 'p2']) || givenHold(f, s) : 'not done: ' + msg(f);
      const wants = [z, x, y], got = q => [D(q.p0, q.p1), D(q.p1, q.p2), D(q.p2, q.p0)], same = q => got(q).every((v, k) => Math.abs(v - wants[k]) < 0.02 * Math.max(...wants) + 1e-3);
      if (!why && s.two) { two.yes++; const o = { ...s, pts: s.other }; why = second(o, ['p0', 'p1', 'p2']) || givenHold(f, o) || (same(s.pts) || same(s.other) ? null : 'neither is the one it came from'); if (!why && got(s.pts).every((v, k) => close(v, got(s.other)[k], 1e-6))) why = 'the two are the same'; const swap = F.solve(F.patch(f, { alt: 1 })); if (!why && !got(swap.pts).every((v, k) => close(v, got(s.other)[k]))) why = 'the other is not the other'; }
      else if (!why) { two.no++; if (!same(s.pts)) why = 'not the one it came from'; }
      if (why && !(w.startsWith('ssa') && /too short/.test(why) && Math.abs(Math.min(...A.map(v => Math.abs(v - 90)))) < 1)) bad[w] = bad[w] || [i, all, why];
    }
  }
  check(`F1 ${n} random triangles, ten ways of giving each: coordinates, sine rule, cosine rule and areas agree`, !Object.keys(bad).length, JSON.stringify(bad)); check('F2 ... and among them many with two answers', two.yes > 2000, two);
}
{ /* SSA against a count made by hand: how many triangles have A, AB = c, BC = a? */
  let bad = 0, seen = [0, 0, 0];
  for (let i = 0; i < 6000; i++) { const A = Math.round(rnd(5, 170)), c = Math.round(rnd(10, 90)) / 10, a = Math.round(rnd(5, 120)) / 10, h = c * Math.sin(A * R); if (Math.abs(a - h) < 1e-3 || Math.abs(a - c) < 1e-6 && A < 90) continue;
    const want = A >= 90 ? (a > c ? 1 : 0) : a < h ? 0 : a < c ? 2 : 1, s = F.solve(fill('tri', { a0: A, s0: c, s1: a })), got = s.done ? (s.two ? 2 : 1) : 0; seen[want]++; if (got !== want) bad++; }
  check('F3 two sides and an angle not between them: none, one or two triangles, as the ruler and compass give', bad === 0 && Math.min(...seen) > 200, [bad, seen]);
}
{ /* worked questions, the answers known */
  const Q = [
    ['cosine rule: 5 and 7 with 60° between gives √39 (TT-04)', 'tri', { s0: 5, a1: 60, s1: 7 }, { s2: '√39' }],
    ['3, 4, 5 is right-angled', 'tri', { s0: 3, s1: 4, s2: 5 }, { a1: '90', a0: '≈ 53.13', a2: '≈ 36.87' }],
    ['5, 7 and 8 have 60° across from the 7', 'tri', { s0: 5, s1: 8, s2: 7 }, { a1: '60' }],
    ['3, 5 and 7 have 120° across from the 7', 'tri', { s0: 3, s1: 5, s2: 7 }, { a1: '120' }],
    ['sine rule: angle 30° across from 5, angle 45°', 'tri', { a0: 30, a1: 45, s1: 5 }, { s2: '5√2', a2: '105' }],
    ['30, 60, 90 with hypotenuse 10', 'right', { s2: 10, a0: 30 }, { s1: '5', s0: '5√3', a2: '60' }],
    ['a ladder 13 m long, its foot 5 m from the wall', 'right', { s2: 13, s1: 5 }, { s0: '12' }],
    ['legs 1 and 1', 'right', { s0: 1, s1: 1 }, { s2: '√2', a0: '45', a2: '45' }],
    ['legs 1.5 and 2', 'right', { s0: '1.5', s1: 2 }, { s2: '2.5' }],
    ['isosceles, equal sides 10, base 12', 'iso', { s0: 10, s1: 12 }, { s2: '10', a1: '≈ 53.13', a0: '≈ 73.74' }],
    ['isosceles with 40° at the top', 'iso', { a0: 40, s0: 6 }, { a1: '70', a2: '70', s2: '6' }],
    ['isosceles, 120° at the top, equal sides 6: base 6√3', 'iso', { a0: 120, s0: 6 }, { s1: '6√3', a1: '30' }],
    ['equilateral, side 4', 'equi', { s0: 4 }, { s1: '4', s2: '4', a0: '60' }],
    ['a rectangle 8 by 6', 'rect', { s0: 8, s1: 6 }, { s2: '8', s3: '6', a0: '90' }],
    ['a parallelogram 5, 4, 120°', 'para', { s0: 5, s1: 4, a1: 120 }, { s2: '5', a0: '60', a2: '60', a3: '120' }],
    ['a regular pentagon', 'poly', { n: 5, s0: 3 }, { a0: '108', s3: '3' }],
    ['a regular octagon', 'poly', { n: 8, s0: 2 }, { a5: '135' }],
    ['a regular polygon with 7 sides', 'poly', { n: 7, s0: 2 }, { a0: '≈ 128.57' }],
    ['chord: radius 13, chord 24', 'chord', { s0: 13, s1: 24 }, { a0: '≈ 134.76', s2: '13' }],
    ['chord: radius 7 and 60° at the centre', 'chord', { s0: 7, a0: 60 }, { s1: '7', a1: '60' }],
    ['chord: radius 6 and 90° at the centre', 'chord', { s0: 6, a0: 90 }, { s1: '6√2' }],
    ['tangent: radius 5, 13 from the centre', 'tang', { s0: 5, s2: 13 }, { s1: '12' }],
    ['tangent: radius 6, tangent 8', 'tang', { s0: 6, s1: 8 }, { s2: '10' }],
    ['elevation: 20 m away, 60°: height 20√3', 'elev', { s0: 20, a0: 60 }, { s1: '20√3', s2: '40', a2: '30' }],
    ['elevation: 50 m away, 28°', 'elev', { s0: 50, a0: 28 }, { s1: '≈ 26.59', a2: '62' }],
    ['depression: from 80 m up, 30°: 80√3 away', 'dep', { s0: 80, a0: 30 }, { s1: '80√3', s2: '160', a2: '30' }],
    ['depression: from 45 m up, 45°', 'dep', { s0: 45, a0: 45 }, { s1: '45' }],
  ];
  for (const [n, kind, vals, want] of Q) { const f = fill(kind, vals); eq('F4 ' + n, Object.keys(want).map(k => out(f, k)).join(), Object.values(want).join()); }
  const h = F.addHeight(fill('iso', { s0: 10, s1: 12 }), 'p0'); eq('F5 the height of the 10, 10, 12 triangle is 8, and stands square on the base', h.ids.slice(1).map(i => out(h.f, i)).join(), '8,90');
  const m = F.addMedian(fill('right', { s0: 6, s1: 8 }), 'p1'); eq('F5 the median to the hypotenuse is half of it', out(m.f, m.ids[1]), '5');
  const b = F.addBisector(fill('tri', { s0: 6, s2: 9, s1: 10 }), 'p0'), q = F.addLine(b.f, 'p1', b.ids[0]); eq('F5 a bisector cuts the far side in the ratio of the arms: 6 : 9 of 10 is 4', out(q.f, q.ids[0]), '4');
  const d = F.addLine(fill('rect', { s0: 8, s1: 6 }), 'p0', 'p2'); eq('F5 the diagonal of 8 by 6', out(d.f, d.ids[0]), '10');
  let g = F.addLine(F.make('rect'), 'p0', 'p2'); g = F.setVal(F.setVal(g.f, 's0', '12'), g.ids[0], '13'); eq('F5 length 12 and diagonal 13 settle the rectangle', out(g, 's1'), '5');
}
{ /* what is called exact is exact: worked out again by the calculator, and against the drawing */
  let bad = null, ex = 0, all = 0;
  for (let i = 0; i < 3000 && !bad; i++) {
    const kind = pick(Object.keys(F.KINDS)), K = F.KINDS[kind], f0 = F.make(kind); let f = f0; const side = () => String(Math.round(rnd(1, 20)) / pick([1, 1, 2])), an = () => String(pick([15, 30, 45, 60, 75, 120, 135, 50, 72]));
    if (kind === 'poly') f = F.setVal(f, 'n', String(3 + Math.floor(r() * 10)));
    for (const id of K.order) if (id !== 'n' && r() < 0.6 && !F.solve(f).done) f = F.setVal(f, id, id[0] === 's' ? side() : an());
    const s = F.solve(f); if (!s.done) continue; const w = F.workedOut(f, s);
    for (const [id, v] of Object.entries(w)) { all++; const p = F.partOf(f, id), m0 = p.t === 'seg' ? D(s.pts[p.of[0]], s.pts[p.of[1]]) : cosA(...p.of.map(q => s.pts[q])), m = p.t === 'ang' && p.of[1] === 'p0' && s.u && s.u[0] > 180 ? 360 - m0 : m0, c = calcRow(v.nodes, { dp: 6 }).value.n; if (v.exact) ex++; if (v.exact ? !close(c, m, 1e-6) : Math.abs(c - m) > 0.00501) bad = [kind, f.val, id, text(v.nodes), m]; if (!v.exact && Number.isInteger(+m.toFixed(9)) && ['rect', 'equi', 'poly'].includes(kind)) bad = ['should be exact', kind, f.val, id, m]; }
    const h = givenHold(f, s); if (h) bad = [kind, f.val, h];
  }
  check(`F6 ${all} worked-out values: ${ex} called exact, each one proved; the rest right to 2 places`, !bad && ex > 1500 && all > 5000, JSON.stringify(bad) + ex + ' ' + all);
}
{ /* recipes, by what each one promises */
  let bad = null; const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), dot = (a, b, c) => (a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1]);
  for (let i = 0; i < 2000 && !bad; i++) {
    const f0 = F.patch(F.make('tri'), { g: [rnd(2, 9), rnd(2, 9), rnd(20, 150)] }), A = 'p0', B = 'p1', C = 'p2';
    const o = F.add(f0, [{ t: 'pt', by: ['mid', A, B] }, { t: 'pt', by: ['foot', A, B, C] }, { t: 'pt', by: ['bis', B, A, C] }, { t: 'pt', by: ['par', A, B, C] }, { t: 'circ', of: [B, C] }, { t: 'pt', by: ['on', '$4', rnd(0, 360)] }, { t: 'pt', by: ['cross', A, '$1', C, '$0'] }]);
    const P = F.solve(o.f).pts, [m, h, b, q, , on, x] = o.ids.map(k => P[k]), a = P.p0, bb = P.p1, c = P.p2, e = 1e-6;
    if (!close(D(m, a), D(m, bb)) || Math.abs(cross(a, bb, m)) > e) bad = 'mid'; if (Math.abs(dot(a, h, c)) > 1e-5 && D(h, c) > e || Math.abs(cross(bb, c, h)) > e) bad = 'foot';
    if (!close(cosA(bb, a, b), cosA(b, a, c), 1e-5) || Math.abs(cross(bb, c, b)) > 1e-5) bad = 'bisector'; if (!close(D(a, q), D(bb, c)) || !close(D(a, bb), D(q, c))) bad = 'parallel'; if (!close(D(bb, on), D(bb, c))) bad = 'on the circle';
    if (x && (Math.abs(cross(a, h, x)) > 1e-4 * (1 + D(a, x) + D(a, h)) ** 2 || Math.abs(cross(c, m, x)) > 1e-4 * (1 + D(c, x)) ** 2)) bad = 'crossing';
    const t = F.add(f0, [{ t: 'circ', of: [B, A] }, { t: 'pt', by: ['tan', C, '$0', pick([1, -1])] }]), T = t && F.solve(t.f), tp = T && T.pts[t.ids[1]], out2 = D(c, bb) > D(a, bb);
    if (out2 !== !!tp && Math.abs(D(c, bb) - D(a, bb)) > 1e-6 || tp && (!close(D(bb, tp), D(bb, a)) || Math.abs(cosA(bb, tp, c) - 90) > 1e-3)) bad = 'tangent';
  }
  check('F7 2,000 sets of recipes: midpoint, foot, bisector, parallel, on a circle, tangent and crossing keep their promises', !bad, bad);
  const p = F.add(F.make('rect'), [{ t: 'pt', by: ['cross', 'p0', 'p1', 'p2', 'p3'] }]); check('F7 two parallel lines never cross: the point is not drawn, nothing breaks', p && !F.solve(p.f).pts[p.ids[0]]);
}
{ /* too little, too much, impossible (FIG-07) and two (FIG-08) */
  const T = v => fill('tri', v);
  eq('F8 nothing yet', msg(T({})), 'Give 3 more values.'); eq('F8 one side', msg(T({ s0: 5 })), 'Give 2 more values.'); eq('F8 two', msg(T({ s0: 5, a1: 60 })), 'Give 1 more value.');
  eq('F8 angles only: the shape, not the size', msg(T({ a0: 50, a1: 60 })), 'The shape is known. One side gives its size.'); eq('F8 one angle', msg(T({ a0: 50 })), 'Give 2 more values.');
  eq('F8 isosceles: the base alone', msg(fill('iso', { s1: 6 })), 'Give 1 more value.'); eq('F8 right-angled: one side', msg(fill('right', { s0: 6 })), 'Give 1 more value.'); eq('F8 right-angled: an angle', msg(fill('right', { a0: 30 })), 'The shape is known. One side gives its size.');
  eq('F8 rectangle: length', msg(fill('rect', { s0: 6 })), 'Give 1 more value.'); eq('F8 parallelogram: two sides', msg(fill('para', { s0: 6, s1: 4 })), 'Give 1 more value.');
  const no = T({ s0: 2, s1: 3, s2: 8 }), s = F.solve(no); eq('F9 2, 3, 8 cannot meet, and why (TT-05)', msg(no), 'AB and BC together are 5 cm. That cannot reach across CA = 8 cm.'); check('F9 ... what he typed is kept, the three sides are named, and they are drawn apart', no.val.s2.t === '8' && s.err.ids.length === 3 && s.apart.long[0] === 'CA' && !s.done, s.err);
  eq('F9 1, 2, 3 is a flat line, not a triangle', F.solve(T({ s0: 1, s1: 2, s2: 3 })).done, false); eq('F9 0.1, 0.2, 0.3 too', F.solve(T({ s0: '0.1', s1: '0.2', s2: '0.3' })).done, false);
  eq('F9 angles past 180', msg(T({ a0: 100, a1: 90 })), 'These two angles already make 190°. A triangle has 180° in all.'); eq('F9 one of 180', msg(T({ a0: 180 })), 'An angle in this shape is less than 180°.');
  eq('F9 three angles that do not add up', msg(T({ a0: 60, a1: 60, a2: 70 })), 'The three angles make 190°. In a triangle they make 180°.');
  eq('F9 too short to reach', msg(T({ s0: 10, a0: 30, s1: 4 })), 'BC = 4 cm is too short to reach. It needs more than 5 cm.'); eq('F9 a hypotenuse shorter than a side', msg(fill('right', { s0: 5, s2: 4 })), 'CA = 4 cm is too short to reach. It needs more than 5 cm.');
  eq('F9 too much: which one does not agree', msg(T({ s0: 3, s1: 4, s2: 5, a1: 80 })), 'The other values make angle B ≈ 90°, not 80°.');
  { const f = T({ s0: 3, s1: 4, a1: 90, s2: 6 }); eq('F9 ... the one he is typing, when the rest settle the shape', F.solve(f, { last: 's2' }).err.why, 'The other values make CA ≈ 5 cm, not 6 cm.'); }
  check('F9 values rounded as at school agree: 3, 4, 5 with 53° and 37°', F.solve(T({ s0: 3, s1: 4, s2: 5, a0: 53, a2: 37 })).done && F.solve(T({ s0: 5, a1: 60, s1: 7, s2: '6.24' })).done);
  eq('F9 rectangle: opposite sides', msg(fill('rect', { s0: 6, s2: 7 })), 'In a rectangle, AB and CD are equal.'); eq('F9 parallelogram: neighbouring angles', msg(fill('para', { a0: 70, a1: 100 })), 'In a parallelogram, angle A and angle B make 180° together.'); eq('F9 rectangle: an angle', msg(fill('rect', { a0: 80 })), 'Angle A is 90° in a rectangle.');
  eq('F9 equilateral: an angle', msg(fill('equi', { a0: 50 })), 'Angle A is 60° in an equilateral triangle.'); eq('F9 isosceles: base angles', msg(fill('iso', { a1: 50, a2: 60 })), 'In an isosceles triangle, angle B and angle C are equal.'); eq('F9 isosceles: a base angle of 95', msg(fill('iso', { a1: 95 })), 'Angle B is too wide here. A triangle has 180° in all.');
  eq('F9 a chord longer than the diameter', msg(fill('chord', { s0: 5, s1: 11 })), 'OA and BO together are 10 cm. That cannot reach across AB = 11 cm.');
  eq('F9 a polygon with two different sides', msg(fill('poly', { n: 5, s0: 4, s2: 5 })), 'All the sides of a regular polygon are equal, so AB and CD cannot differ.'); eq('F9 a polygon with 20 sides', msg(fill('poly', { n: 20 })), 'Type the number of sides, 3 to 12.');
  { const h = F.addHeight(T({ s0: 3, s1: 5, a1: 90 }), 'p0'); eq('F9 a height that disagrees', msg(F.setVal(h.f, h.ids[1], '4')), 'The other values make AD ≈ 3 cm, not 4.'); }
  const two = T({ s0: 7, s1: 5, a0: 40 }), z = F.solve(two); check('F10 AB = 7, BC = 5, A = 40° has two answers, and says so (TT-06)', z.two && z.done && !!z.other && msg(two) === 'Two triangles fit these values.', msg(two)); eq('F10 ... once chosen it is complete', msg(F.patch(two, { one: true })), 'Complete, drawn to scale.');
  check('F11 a letter stays a letter: never worked out, never swapped', (() => { const f = F.setVal(T({ s0: 5, a1: 60, s1: 7 }), 's2', 'x'), s2 = F.solve(f); return s2.done && !F.workedOut(f, s2).s2 && f.val.s2.t === 'x'; })());
}
{ /* units (FIG-10) */
  let f = F.make('tri', { u: 'cm' }); f = F.setVal(f, 's0', '5'); f = F.setVal(f, 's1', '80'); f = F.setUnit(f, 's1', 'mm'); f = F.setVal(f, 'a1', '90');
  eq('F12 5 cm and 80 mm: the third side comes in cm, the first unit', out(f, 's2') + ' ' + F.unitOf(f), '√89 cm'); f = F.setUnit(f, 's0', ''); f = F.setUnit(f, 's1', ''); eq('F12 none typed, none shown', F.unitOf(f), '');
  let g = F.setUnit(F.setVal(F.make('right', { u: 'cm' }), 's0', '3'), 's0', 'm'); g = F.setVal(g, 's1', '4'); eq('F12 the first unit is offered for the next side', g.val.s1.u, 'm'); eq('F12 an angle has none', JSON.stringify(F.setVal(g, 'a0', '3').val.a0), '{"t":"3"}');
  eq('F12 km and m', out(fill('right', {}) && F.setUnit(F.setVal(F.setUnit(F.setVal(F.make('right'), 's0', '3'), 's0', 'km'), 's1', '4000'), 's1', 'm'), 's2'), '5');
}
{ /* names (LAB-01, FIG-02) */
  eq('F13 names in order, for each kind', Object.keys(F.KINDS).map(k => k + ':' + Object.values(F.make(k).names).join('')).join(' '), 'tri:ABC right:ABC iso:ABC equi:ABC square:ABCD rect:ABCD para:ABCD rhom:ABCD kite:ABCD trap:ABCD quad:ABCD poly:ABCDE circle:OA diam:OAB chord:OAB tang:OAB line:AB angle:ABC elev:ABC dep:ABC cen:OABC same:OABCD semi:OABC cyc:OABCD alt:OABCTS tans:OABT sect:OAB bear:AB');
  eq('F13 P, Q, R and X, Y, Z', Object.values(F.make('rect', { first: 'P' }).names).join('') + Object.values(F.make('rect', { first: 'X' }).names).join(''), 'PQRSXYZA');
  let f = fill('tri', { s0: 5, s1: 7, a1: 60 }); const g = F.rename(f, 'p0', 'k'); check('F13 renaming A to K changes only the name', g.names.p0 === 'K' && JSON.stringify(g.val) === JSON.stringify(f.val) && F.titleOf(g, 's0') === 'Side KB' && F.wordOf(g, 'a1') === 'KBC'); eq('F13 a name is never used twice', F.rename(f, 'p0', 'B'), null);
  const h = F.addHeight(f, 'p0'); eq('F13 an added point takes the next letter', h.f.names[h.ids[0]], 'D'); eq('F13 with two angles at a corner, the angle is named by three letters', F.titleOf(F.addBisector(f, 'p0').f, 'a0'), 'Angle BAC');
  const b = F.make('poly', { n: 12 }); check('F13 twelve corners, twelve names, within 60 parts', new Set(Object.values(b.names)).size === 12 && F.parts(b).length <= F.MAX_PARTS && F.figOk(b));
  let k = f; let c = 0; for (;;) { const o = F.addMid(k, 's0'); if (!o) break; k = o.f; c++; } check('F13 at most 60 parts, and it says no instead of breaking', F.parts(k).length === F.MAX_PARTS && F.figOk(k) && new Set(Object.values(k.names)).size === Object.keys(k.names).length, F.parts(k).length);
  const gone = F.remove(h.f, h.ids[0]); eq('F13 deleting a point takes what was made from it', JSON.stringify(gone.more), '[]'); check('F13 deleting a side only empties it', JSON.stringify(F.remove(f, 's0').val) === JSON.stringify({ s1: f.val.s1, a1: f.val.a1 }) && F.parts(F.remove(f, 's0')).length === 9);
}
{ /* dragging (FIG-09): 5,000 drags, what is given never changes */
  let bad = null, near = 0, n = 0;
  for (let i = 0; i < 5000 && !bad; i++) {
    const kind = r() < 0.25 ? 'tri' : pick(Object.keys(F.KINDS)), K = F.KINDS[kind]; let f = F.make(kind); for (const id of K.order) if (id !== 'n' && r() < 0.35) f = F.setVal(f, id, id[0] === 's' ? t4(rnd(3, 9)) : t4(rnd(25, 80)));
    const s = F.solve(f); if (s.err) continue; const id = pick(F.base(f).pts), can = F.canDrag(f, s, id); if (!can) { if (K.arc ? !s.done && !s.sizeOnly && !F.base(f).pts.some(q => F.canDrag(f, s, q)) : !s.done && kind !== 'poly' && kind !== 'square' && kind !== 'circle' && kind !== 'diam' && kind !== 'angle') bad = ['cannot drag', kind, f.val]; continue; }
    const to = [s.pts[id][0] + rnd(-3, 3), s.pts[id][1] + rnd(-3, 3)], g = F.drag(f, s, id, to), z = F.solve(g); n++;
    if (JSON.stringify(g.val) !== JSON.stringify(f.val) || !F.figOk(g)) bad = ['values', kind, f, g]; const h = Object.keys(f.val).length ? givenHold(g, z, Object.keys(f.val).length > 1 ? 0.02 : 2e-6) : null; if (h && !z.err) bad = [kind, f.val, h]; if (z.done !== s.done || z.err) bad = ['state', kind, f.val, z.err];
    if (kind === 'tri' && !Object.keys(f.val).length && id === 'p0' && to[1] > 1) { if (D(z.pts.p0, to) > 1e-3) bad = ['does not follow', z.pts.p0, to]; near++; }
  }
  check(`F14 ${n} drags: what is given is unchanged and a free corner is where the finger is`, !bad && near > 15, JSON.stringify(bad));
  const f = fill('tri', { s0: 5 }), s = F.solve(f), g = F.drag(f, s, 'p2', [s.pts.p2[0] + 2, 0]), z = F.solve(g); check('F14 AB = 5: dragging C along the base makes only BC longer', close(D(z.pts.p0, z.pts.p1), 5) && D(z.pts.p1, z.pts.p2) > D(s.pts.p1, s.pts.p2) + 1.5, z.pts);
  check('F14 when the values fix the shape no corner can be dragged by itself', !F.canDrag(fill('tri', { s0: 5, s1: 6, s2: 7 }), F.solve(fill('tri', { s0: 5, s1: 6, s2: 7 })), 'p0'));
}
{ /* TT-09, the engine's part: 1,000 random changes, twenty times over */
  let bad = null, n = 0;
  for (let run = 0; run < 20 && !bad; run++) {
    let f = F.make(pick(Object.keys(F.KINDS)));
    for (let i = 0; i < 1000 && !bad; i++) {
      const ps = F.parts(f), p = pick(ps), y = r(); let g = f, was = JSON.stringify(f);
      try {
        if (y < 0.4) g = F.setVal(f, p.id, pick(['5', '60', '7.5', 'x', 'θ', '?', '', '2x+10', '0', '300', '1.', '12', '90', '0.01', '<b>', '99999']));
        else if (y < 0.5) g = F.setUnit(f, p.id, pick(F.UNITS)); else if (y < 0.6) g = F.rename(f, p.id, pick(['A', 'B', 'Q', 'z', 'AA', '', 'K2'])) || f; else if (y < 0.7) g = F.setMark(f, p.id, pick(['eq', 'par']), pick([0, 1, 2, 3]));
        else if (y < 0.76) g = (pick([F.addMid, F.addHeight, F.addBisector, F.addMedian])(f, p.id) || { f }).f; else if (y < 0.86) g = F.remove(f, p.id); else if (y < 0.9) g = F.setVal(f, 'n', String(Math.floor(r() * 15))); else if (y < 0.93) g = F.patch(f, { rest: r() < 0.5, alt: r() < 0.5 ? 1 : 0, lines: 2 + Math.floor(r() * 30) });
        else { const s = F.solve(f); if (p.t === 'pt' && s.pts[p.id] && F.canDrag(f, s, p.id)) g = F.drag(f, s, p.id, [s.pts[p.id][0] + rnd(-20, 20), s.pts[p.id][1] + rnd(-20, 20)]); }
        if (JSON.stringify(f) !== was) bad = ['changed the old one']; if (!F.figOk(g)) bad = ['not whole', was, JSON.stringify(g)]; const s = F.solve(g); for (const q of Object.values(s.pts)) if (!q.every(Number.isFinite)) bad = ['no place', g]; F.say(g, s); if (i % 5 === 0) F.workedOut(g, s); for (const q of F.parts(g)) if (/undefined/.test(F.titleOf(g, q.id))) bad = ['title', q]; n++;
      } catch (e) { bad = [e.stack.split('\n').slice(0, 3).join('|'), was, y, p]; }
      f = g;
    }
  }
  check(`F15 ${n} random changes: the figure is always whole and always has a shape`, !bad, JSON.stringify(bad));
}
{ /* what comes from a file */
  const ok = fill('tri', { s0: 5 }); check('F16 a good figure is left as it is, through a file and back', F.figOk(JSON.parse(JSON.stringify(ok))));
  for (const x of [null, 5, 'tri', [], {}, { kind: 'nope' }, { kind: '__proto__' }, { kind: 'constructor' }]) if (F.clean(x) !== null) check('F16 refused: ' + JSON.stringify(x), false);
  const c = F.clean({ kind: 'tri', evil: 1, names: { p0: '<img>', p1: 'Q', p2: 'Q', zz: 'R' }, val: { s0: { t: '\\href{x}' }, s1: { t: '5', u: 'lb' }, zz: { t: '5' }, a0: { t: '5', u: 'cm' } }, mark: { s0: { eq: 9, par: 2, z: 1 } }, more: [{ id: 'x2', t: 'pt', by: ['mid', 'x3', 'p0'] }, { id: 'x3', t: 'pt', by: ['mid', 'p0', 'p1'] }, { id: 'x3', t: 'pt', by: ['mid', 'p0', 'p2'] }, { id: 'x4', t: 'seg', of: ['x3', 'x3'] }, { id: 'x9', t: 'pt', by: ['toString', 'p0'] }], lines: 900, g: [1, NaN, 3], lab: { s0: [1e9, 2], s1: [3.33, 4] }, k: 1, rest: 'yes' });
  eq('F16 a damaged one comes out whole, with nothing in it but what a figure may hold', JSON.stringify(c), '{"kind":"tri","names":{"p0":"A","p1":"Q","p2":"B","x3":"C"},"val":{"s1":{"t":"5"},"a0":{"t":"5"}},"mark":{"s0":{"par":2}},"more":[{"id":"x3","t":"pt","by":["mid","p0","p1"]}],"k":4,"lines":24,"u":"","lab":{"s1":[3.3,4]}}'); check('F16 ... and stays so', F.figOk(c));
}
{ /* the figure as a note of the page (FIG-01): saved, read back, copied, undone, mended */
  const at = (y = 96) => { const e = fresh(); e.setCursor(freeCursor(68, y)); e.structure('figure', { fig: fill('tri', { s0: 5 }) }); return e; }, node = e => e.ed.doc.blocks[e.ed.doc.order[0]].row[0];
  const e = at(), id = e.ed.doc.order[0], n = node(e);
  check('F18 it is one part of a note, the cursor after it, the document whole', n.type === 'figure' && !isFree(e.ed.cursor) && checkAll(e.ed.doc, e.ed.cursor, move).length === 0, checkAll(e.ed.doc, e.ed.cursor, move));
  let f = n.fig; for (const t of ['6', '60']) { f = F.setVal(f, 'a1', t); e.figure(id, n.id, f, 'a1'); } f = F.setVal(f, 's1', '7'); e.figure(id, n.id, f, 's1');
  eq('F18 60 typed in one part is one step in Undo, the next part another', [e.ed.history.undo.length, e.undo() && node(e).fig.val.s1, e.undo() && node(e).fig.val.a1, e.redo() && node(e).fig.val.a1.t].join(), '3,,,60'); e.redo();
  const J = d => JSON.stringify(d.order.map(k => d.blocks[k])); const a = fromJSON(toJSON(e.ed.doc)), b = fromRecord(JSON.parse(JSON.stringify(toRecord('k', 'p', e.ed.doc, 1)))); check('F18 saved and read back, the same', J(a.doc) === J(e.ed.doc) && J(b.doc) === J(e.ed.doc));
  const c = cleanNodes(e.ed.doc.blocks[id].row), p = pasteNodes(e.ed.doc, freeCursor(68, 800), null, c); check('F18 copied and pasted: the same figure, with a name of its own in the document', p && validateDoc(p.doc).length === 0 && JSON.stringify(p.doc.blocks[p.doc.order[1]].row[0].fig) === JSON.stringify(node(e).fig) && p.doc.blocks[p.doc.order[1]].row[0].id !== n.id); eq('F18 copied to another app it is words', toText(c), 'Triangle ABC, AB = 5 cm, BC = 7 cm, ∠ABC = 60°');
  e.duplicateBlock(id); check('F18 a copy of the note', e.ed.doc.order.length === 2 && validateDoc(e.ed.doc).length === 0); e.undo(); e.setCursor({ block: id, row: 'root', after: n.id, hint: 1 }); e.backspace(); eq('F18 deleted like any part, and brought back', [e.ed.doc.order.length, e.undo() && e.ed.doc.order.length].join(), '0,1'); e.script('sup'); check('F18 a figure takes no power', node(e).sup === undefined); e.undo();
  check('F18 a change that is not a figure is refused', !e.figure(id, n.id, { kind: 'tri' }) && !e.figure(id, n.id, null) && !e.structure('figure', {}) && !e.structure('figure', { fig: { kind: 'nope!' } }));
  const hurt = JSON.parse(JSON.stringify(toRecord('k', 'p', e.ed.doc, 1))); hurt.blocks[0].row[0].fig.val.s0.t = '<script>'; hurt.blocks[0].row[0].fig.junk = 1; hurt.blocks[0].row[0].fig.names.p0 = 'Q'; const m = repairRecord(hurt); check('F18 a damaged one is mended, and keeps what was good', m && m.repairs === 1 && m.doc.blocks[id].row[0].fig.names.p0 === 'Q' && !m.doc.blocks[id].row[0].fig.val.s0 && m.doc.blocks[id].row[0].fig.val.a1.t === '60', m);
  const later = { kind: 'prism', faces: [[1, 2, 3]], h: 4 }; const L = JSON.parse(JSON.stringify(toRecord('k', 'p', e.ed.doc, 1))); L.blocks[0].row[0].fig = later; const k = repairRecord(L); check('F18 a kind from a later app is kept as it is', F.foreign(later) && k && JSON.stringify(k.doc.blocks[id].row[0].fig) === JSON.stringify(later) && !F.known(later) && toText(k.doc.blocks[id].row) === 'A shape'); check('F18 ... unless it is not plain data', !F.foreign({ kind: 'prism', a: 'x'.repeat(300) }) && !F.foreign({ kind: 'constructor' }) && !F.foreign({ kind: 'prism', a: { b: NaN } }));
  const q = fresh(); q.setCursor(freeCursor(68, 96)); keys(q, '2 + 3 ='); const r0 = readLine(q.ed.doc, q.ed.doc.order[0]); q.structure('figure', { fig: F.make('tri') }); const r1 = readLine(q.ed.doc, q.ed.doc.order[0]); check('F18 the calculator reads round it', r0.options.length === 1 && r1.options && r1.options.length === 1, r1);
  const ran = [1, 2, 3, 4, 5, 6].map(s => runOps(genOps(s, 700, true), { sweepEvery: 25 })).find(Boolean); check('F18 4,200 random steps among notes and figures: always whole, Undo always exact (TT-09)', !ran, ran && JSON.stringify([ran.step, ran.op, ran.problems]));
}
{ const t0 = performance.now(); let f = fill('tri', { s0: 5 }); for (let i = 0; i < 2000; i++) { const s = F.solve(f); f = F.drag(f, s, 'p0', [2 + i % 5, 3 + i % 3]); } const ms = (performance.now() - t0) / 2000; check('F17 one step of a drag is worked out in well under a millisecond or two', ms < 3, ms); }
finish();
