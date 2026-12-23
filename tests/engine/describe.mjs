/* Describe it (spec tools.md KEYF-04, KEYF-05): the question's own words make the figure; what cannot be read is marked, the rest used. */
import { check, eq, finish } from './dsl.mjs';
import * as F from '../../engine/figure.js';
import { read, write } from '../../engine/describe.js';
import { rng } from './fuzz.mjs';
const say = t => { const r = read(t); return !r.f ? 'nothing' : write(r.f) + (r.bad.length ? ' | ' + r.bad.map(([a, b]) => t.slice(a, b)).join('; ') : ''); };
for (const [t, w] of [
  ['triangle ABC, AB = 5, BC = 7, ∠B = 60°', 'Triangle ABC, AB = 5, BC = 7, ∠ABC = 60°'],
  ['Triangle abc, angle B = 60, ab=5cm, bc=7 cm', 'Triangle ABC, AB = 5 cm, BC = 7 cm, ∠ABC = 60°'],
  ['triangle ABC, ∠ABC = 60, AB is 5 and CB = 7.5 m', 'Triangle ABC, AB = 5, BC = 7.5 m, ∠ABC = 60°'],
  ['TRIANGLE PQR; PQ = 6; ANGLE PQR = 30 degrees', 'Triangle PQR, PQ = 6, ∠PQR = 30°'],
  ['right-angled triangle, AB = 4, BC = 3', 'Right-angled triangle ABC, right angle at B, AB = 4, BC = 3'],
  ['right angled triangle ABC, right angle at A, AB = 3, AC = 4', 'Right-angled triangle BAC, right angle at A, BA = 3, AC = 4'],
  ['triangle ABC, right-angled at C, AC = 3 cm, BC = 4 cm', 'Right-angled triangle ACB, right angle at C, AC = 3 cm, CB = 4 cm'],
  ['isosceles triangle ABC with AB = AC, BC = 6, AB = 5', 'Isosceles triangle ABC, AB = AC, AB = 5, BC = 6'],
  ['isosceles triangle PQR, QP = QR, angle Q = 40', 'Isosceles triangle QPR, QP = QR, ∠PQR = 40°'],
  ['equilateral triangle, side 6', 'Equilateral triangle ABC, AB = 6'], ['AB = 5, BC = 6, CA = 7', 'Triangle ABC, AB = 5, BC = 6, CA = 7'], ['XY = 5, YZ = 6', 'Triangle XYZ, XY = 5, YZ = 6'],
  ['rectangle ABCD, length 8 cm, width 6 cm', 'Rectangle ABCD, AB = 8 cm, BC = 6 cm'], ['a square, side 5', 'Rectangle ABCD, AB = 5, BC = 5'], ['rectangle, AB = 12, diagonal AC = 13', 'Rectangle ABCD, AB = 12, diagonal AC = 13'], ['parallelogram PQRS, PQ = 7, QR = 4, ∠Q = 120', 'Parallelogram PQRS, PQ = 7, QR = 4, ∠PQR = 120°'],
  ['regular hexagon, side 4', 'Polygon ABCDEF, 6 sides, AB = 4'], ['polygon, 9 sides', 'Polygon ABCDEFGHI, 9 sides'], ['circle, radius 6', 'Circle, centre O, radius = 6'], ['circle centre P, radius 6 cm', 'Circle, centre P, radius = 6 cm'], ['circle, diameter 10', 'Circle, centre O, diameter AB = 10'], ['circle, radius 13, chord PQ = 24', 'Circle, centre O, radius = 13, chord PQ = 24'], ['circle, radius 5, tangent 12', 'Circle, centre O, radius = 5, tangent AB = 12'],
  ['angle ABC = 50', 'angle ABC = 50°'], ['∠PQR = 135°', 'angle PQR = 135°'], ['angle of elevation 30°, ground 20 m', 'Angle of elevation 30°, AB = 20 m'], ['angle of depression 40, height 50 m', 'Angle of depression 40°, AB = 50 m'],
  ['triangle ABC, AB = x, BC = 2x+1, ∠A = θ', 'Triangle ABC, AB = x, BC = 2x+1, ∠BAC = θ'], ['triangle ABC, AB = 5, M is the midpoint of BC', 'Triangle ABC, AB = 5, M midpoint of BC'], ['triangle ABC, AD perpendicular to BC, AD = 4', 'Triangle ABC, AD ⊥ BC, AD = 4'], ['triangle ABC, AD bisects angle A', 'Triangle ABC, AD bisects ∠BAC'],
  ['triangle ABC, AB 5 cm, BC 6', 'Triangle ABC, AB = 5 cm, BC = 6'], ['triangle, AB = 5, banana, BC = 6', 'Triangle ABC, AB = 5, BC = 6 | banana'], ['triangle ABC, XY = 5', 'Triangle ABC | XY = 5'], ['circle, radius 6, AB = 60°', 'Circle, centre O, radius = 6 | AB = 60°'], ['triangle ABC, AB = 5, AB = 6', 'Triangle ABC, AB = 5 | AB = 6'], ['cyclic quadrilateral ABCD, angle A = 82', 'Cyclic quadrilateral ABCD, centre O, ∠DAB = 82°'], ['a cyclic quadrilateral PQRS with ∠P = 2x and ∠R = 100', 'Cyclic quadrilateral PQRS, centre O, ∠SPQ = 2x, ∠QRS = 100°'],
  ['angle at the centre ABC, centre O, ∠ACB = 50°', 'Angle at the centre ABC, centre O, ∠ACB = 50°'], ['angle at the centre PQR, ∠POQ = 100', 'Angle at the centre PQR, centre O, ∠POQ = 100°'], ['semicircle ABC, diameter AB = 10 cm, AC = 6 cm', 'Semicircle ABC, centre O, AB = 10 cm, CA = 6 cm'], ['semi-circle, diameter 10', 'Semicircle ABC, centre O, AB = 10'],
  ['two tangents ABT, radius 5, ∠ATB = 60', 'Two tangents ABT, centre O, OA = 5, ∠ATB = 60°'], ['two tangents PQT, TP = 12, radius 5', 'Two tangents PQT, centre O, TP = 12, OP = 5'], ['sector OAB, radius 7 cm, ∠AOB = 90°', 'Sector AB, centre O, OA = 7 cm, ∠AOB = 90°'], ['sector AB, centre P, angle P = 150', 'Sector AB, centre P, ∠APB = 150°'],
  ['alternate segment ABC, ∠ACB = 65', 'Alternate segment ABCTS, centre O, ∠ACB = 65°'], ['same segment ABCD, angle C = 38, join OA', 'Same segment ABCD, centre O, ∠ACB = 38°, join OA'], ['sector OAB, radius 7, banana', 'Sector AB, centre O, OA = 7 | banana'],
  ['banana', 'nothing'], ['', 'nothing'],
]) eq('D1 ' + (t || '(nothing)'), say(t), w);
{ /* every figure he can type, said in words and read back, is the same shape with the same values */
  const r = rng(7), pick = a => a[Math.floor(r() * a.length)]; let bad = null, n = 0;
  for (let i = 0; i < 3000 && !bad; i++) {
    const kind = pick(Object.keys(F.KINDS)); let f = F.make(kind, { u: '', first: pick(['A', 'P', 'X']) }); if (kind === 'poly') f = F.setVal(f, 'n', String(3 + Math.floor(r() * 10)));
    for (const p of F.parts(f)) if (r() < 0.4) f = F.setVal(f, p.id, pick(['5', '7.5', 'x', '60', '2x+1']), p.t === 'seg' ? pick(['', 'cm', 'm']) : ''); if (['tri', 'iso', 'right'].includes(kind) && r() < 0.4) f = pick([F.addMid, F.addHeight, F.addBisector])(f, pick(['p0', 's1']))?.f || f;
    if (kind === 'angle') for (const s of ['s0', 's1']) f = F.remove(f, s);
    const t = write(f), g = read(t); n++; if (!g.f || g.bad.length || write(g.f) !== t) bad = [t, g.f && write(g.f), g.bad.map(([a, b]) => t.slice(a, b))];
  }
  check(`D2 ${n} figures in words and back: nothing lost`, !bad, JSON.stringify(bad));
}
{ let bad = null; const r = rng(9), W = ['triangle', 'ABC', 'AB', '=', '5', ',', '∠', 'B', 'circle', 'radius', '\\href', '<b>', 'and', 'with', '60°', 'cm', 'M', 'midpoint of', 'BC', '.', '\n', 'x', '((', '0', '99999999', '\u0000', 'AA', 'square']; const t0 = Date.now();
  for (let i = 0; i < 20000 && !bad; i++) { const t = Array.from({ length: 1 + Math.floor(r() * 14) }, () => W[Math.floor(r() * W.length)]).join(r() < 0.8 ? ' ' : ''); try { const o = read(t); if (o.f && !F.figOk(o.f)) bad = ['not whole', t]; if (o.bad.some(([a, b]) => !(a >= 0 && b > a && b <= t.length))) bad = ['place', t]; } catch (e) { bad = [t, e.message]; } }
  check('D3 20,000 jumbled lines: never breaks, always a whole figure or none', !bad, JSON.stringify(bad)); check('D3 ... and is quick', Date.now() - t0 < 8000, Date.now() - t0); }
finish();
