/* Constructions (spec tools.md SET-03): 1,000s of random points; each result is measured with formulas the construction does not use. */
import { check, finish } from './dsl.mjs';
import * as C from '../../engine/construct.js';
import { rng } from './fuzz.mjs';
const r = rng(4107), rnd = (a, b) => a + (b - a) * r(), D = C.dist, pt = () => [rnd(-10, 10), rnd(-10, 10)], N = ['A', 'B', 'C'];
const slope = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), turn = (l, m) => { const t = Math.abs(slope(...l) - slope(...m)) * 180 / Math.PI % 360; return Math.min(t, 360 - t); };       /* between two rays */
const lines = (l, m) => { const t = turn(l, m); return Math.min(t, 180 - t); }, off = (p, a, b) => Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / D(a, b), at = (l, t) => [l[0][0] + (l[1][0] - l[0][0]) * t, l[0][1] + (l[1][1] - l[0][1]) * t];
const good = P => P.every((p, i) => P.every((q, j) => i === j || D(p, q) > 1)) && (P.length < 3 || off(P[0], P[1], P[2]) > 0.4 && off(P[2], P[0], P[1]) > 0.4);
const draw = n => { for (;;) { const P = Array.from({ length: n }, pt); if (good(P)) return P; } };
/* the rules of the game: an arc's radius is met by every point it is said to pass, and a line joins points already made or given */
const fair = (P, q) => { const known = P.slice(), has = x => known.some(k => D(k, x) < 1e-7) || q.steps.some(s => s.lines.some(l => off(x, l.a, l.b) < 1e-7)); for (const s of q.steps) { for (const a of s.arcs) if (!has(a.c) || a.at.some(x => Math.abs(D(a.c, x) - a.r) > 1e-7) || a.at.some(x => { const w = C.sweep(a), t = Math.atan2(x[1] - a.c[1], x[0] - a.c[0]) * 180 / Math.PI; return ((t - w.from) % 360 + 360) % 360 > w.turn + 1e-6; })) return false; known.push(...s.pts, ...s.arcs.flatMap(a => a.at)); for (const l of s.lines) if (!has(l.a)) return false; } return true; };
const RULE = {
  bisect: ([A, B], q) => lines([A, B], q.line) > 90 - 1e-6 && Math.abs(D(A, q.steps[2].pts[0]) - D(B, q.steps[2].pts[0])) < 1e-9 && off(q.steps[2].pts[0], ...q.line) < 1e-9,
  same: ([A, B], q) => [-3, 0.2, 5].every(t => Math.abs(D(A, at(q.line, t)) - D(B, at(q.line, t))) < 1e-7),
  half: ([A, V, B], q) => Math.abs(turn([V, A], q.line) - turn([V, B], q.line)) < 1e-6 && Math.abs(turn([V, A], q.line) * 2 - turn([V, A], [V, B])) < 1e-6,
  arms: ([A, V, B], q) => [0.3, 2, 7].every(t => Math.abs(off(at(q.line, t), V, A) - off(at(q.line, t), V, B)) < 1e-7),
  a60: ([A, B], q) => Math.abs(turn([A, B], q.line) - 60) < 1e-6, a30: ([A, B], q) => Math.abs(turn([A, B], q.line) - 30) < 1e-6,
  a90: ([A, B], q) => Math.abs(turn([A, B], q.line) - 90) < 1e-6, a45: ([A, B], q) => Math.abs(turn([A, B], q.line) - 45) < 1e-6,
  drop: ([P, A, B], q) => lines([A, B], q.line) > 90 - 1e-5 && off(q.foot, A, B) < 1e-7 && Math.abs(D(P, q.foot) - off(P, A, B)) < 1e-7,
  para: ([P, A, B], q) => lines([A, B], q.line) < 1e-5 && D(q.line[0], P) < 1e-9 && Math.abs(off(q.line[1], A, B) - off(P, A, B)) < 1e-7,
  round: ([P], q) => q.circle[1] === 2.5 && D(q.circle[0], P) === 0, along: ([A, B], q) => [q.line, q.other].every(l => l.every(x => Math.abs(off(x, A, B) - 2.5) < 1e-9)),
};
for (const c in C.MAKES) { let bad = null; for (let t = 0; t < 1500 && !bad; t++) { const P = draw(C.needs(c)), up = r() < 0.5 ? 1 : -1, q = C.build(c, P, N, { v: 2.5, text: '2.5 cm', up }); if (q.why || !q.steps.length || !fair(P, q) || !RULE[c](P, q) || q.steps.some(s => !s.say.endsWith('.'))) bad = [P, up, q]; }
  check(`S1 ${C.MAKES[c].word}: 1,500 anywhere on the page, measured another way`, !bad, JSON.stringify(bad).slice(0, 600)); }
{ let bad = null; for (let t = 0; t < 500 && !bad; t++) { const [A, B] = draw(2), s = u => { const l = C.build('a60', [A, B], N, { up: u }).line[1]; return Math.sign((B[0] - A[0]) * (l[1] - A[1]) - (B[1] - A[1]) * (l[0] - A[0])); }; if (s(1) !== 1 || s(-1) !== -1) bad = [A, B]; } check('S2 an angle is made on the side he chooses', !bad, JSON.stringify(bad)); }
for (const [c, P, want] of [['bisect', [[1, 1], [1, 1]], 'same place'], ['half', [[0, 0], [1, 0], [2, 0]], 'straight line'], ['half', [[1, 0], [0, 0], [2, 0]], 'lie on each other'], ['drop', [[1, 0], [0, 0], [2, 0]], 'on the line'], ['para', [[1, 0], [0, 0], [2, 0]], 'on the line'], ['round', [[0, 0]], 'distance first'], ['a90', [[0, 0]], 'points first']]) { const q = C.build(c, P, N); check(`S3 ${c}: ${want}`, !q.steps.length && q.why.includes(want), q.why); }
finish();
