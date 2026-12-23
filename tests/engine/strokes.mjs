/* Shapes drawn by finger (spec tools.md DRAW-03 to DRAW-06, TT-07), without a screen. The reader is tried on drawings by many real
   people that played no part in setting its limits; then the figure made from a drawing is laid out as the page does it, and its
   corners are compared with the corners he drew, which nothing in the engine is told. */
import fs from 'fs';
import { check, eq, finish } from './dsl.mjs';
import { read, even, lengthOf, boxOf } from '../../engine/strokes.js';
import { toFigure, toDrawing, pointsOf, choices, closed } from '../../engine/drawn.js';
import { layout, frameOf } from '../../engine/figlay.js';
import * as F from '../../engine/figure.js';
import { rng } from './fuzz.mjs';

const R = Math.PI / 180, r = rng(101), rnd = (a, b) => a + (b - a) * r(), D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const REAL = JSON.parse(fs.readFileSync(new URL('../fixtures/strokes.json', import.meta.url))), pts = l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return o; };
{ /* DRAW-04 */
  const WANT = { circle: 'circle', square: 'rect', triangle: 'tri', line: 'line', angle: 'angle' }; let all = 0, right = 0, asked = 0; const wrong = [];
  for (const k in WANT) REAL[k].forEach((l, i) => { if ((REAL.unclear[k] || []).includes(i)) return; all++; const q = read(pts(l)); if (q && q.of[0].kind === WANT[k] && q.sure) right++; else if (q && !q.sure && q.of.slice(0, 2).some(s => s.kind === WANT[k])) asked++; else wrong.push(k + i + ':' + (q ? q.of[0].kind : 'left alone')); });
  console.log(`     ${all} clear drawings by real people: ${right} read right, ${asked} asked, ${wrong.length} not: ${wrong.join(' ')}`);
  check('S1 at least 95% of the clear drawings are read right', right / all >= 0.95, right / all);
  const made = REAL.squiggle.map((l, i) => [i, read(pts(l))]).filter(x => x[1]); check('S1 no wavy line of a hundred becomes a shape', !made.length, made.map(([i, q]) => i + ':' + q.of[0].kind).join(' '));
}
/* a finger's version of a path: uneven speed, a slow wander of the hand, a little shake, ends that miss each other */
function finger(corners, closed, size) {
  const p = closed ? [...corners, corners[0]] : corners, o = [], a = rnd(0, 6), b = rnd(0, 6), w = size * 0.006, miss = closed ? rnd(-0.04, 0.03) * size : 0; const L = lengthOf(p); let s = closed ? Math.max(0, -miss) : 0; const end = L + Math.min(0, miss);
  while (s < end) { let q = s, i = 1; while (i < p.length - 1 && q > D(p[i - 1], p[i])) q -= D(p[i - 1], p[i++]); const t = q / D(p[i - 1], p[i]); o.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t + w * Math.sin(s / size * 7 + a) + rnd(-0.6, 0.6), p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t + w * Math.cos(s / size * 6 + b) + rnd(-0.6, 0.6)]); s += rnd(2, 9); }
  return o;
}
const spin = (p, t, c) => p.map(([x, y]) => [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)]);
const size = l => [(l.text || '').length * 9 + 2, 17.7], O = { first: 'A', u: 'cm', fs: 18.4, left: 68, right: 586, top: 96 };
/* the figure's corners back on the page, as the page lays it out */
function onPage(m) { const g = layout(m.fig, F.solve(m.fig), { fs: O.fs, size, room: 586 - m.x }); return { g, p: F.base(m.fig).pts.map(i => [m.x + g.pts[i][0], m.y + g.pts[i][1]]) }; }
/* how far the two sets of corners are apart, best matched, when the whole may slide (it is put on the paper's lines) */
function apart(p, q) { const c = l => [0, 1].map(k => l.reduce((s, x) => s + x[k], 0) / l.length), a = c(p), b = c(q); let best = 1e9; for (let k = 0; k < p.length; k++) for (const w of [1, -1]) best = Math.min(best, Math.max(...p.map((x, i) => { const y = q[(((k + w * i) % q.length) + q.length) % q.length]; return D([x[0] - a[0], x[1] - a[1]], [y[0] - b[0], y[1] - b[1]]); }))); return [best, D(a, b)]; }
{
  let bad = [], n = 0, worst = 0, slid = 0, leans = 0;
  for (let i = 0; i < 1500; i++) {
    const kind = ['tri', 'rect', 'para', 'line', 'angle'][i % 5], S = rnd(90, 260), c = [rnd(230, 400), rnd(400, 900)]; let p;
    if (kind === 'tri') { const a = rnd(35, 90), b = rnd(35, Math.min(90, 145 - a)); const z = S / Math.sin((a + b) * R); p = [[0, 0], [S, 0], [z * Math.sin(b * R) * Math.cos(a * R), -z * Math.sin(b * R) * Math.sin(a * R)]].map(([x, y]) => [x - S / 2, y + S / 3]); if (Math.max(D(p[0], p[1]), D(p[1], p[2]), D(p[2], p[0])) > 330) continue; }
    else if (kind === 'line') p = [[-S / 2, 0], [S / 2, 0]]; else if (kind === 'angle') { const t = rnd(30, 140) * R; p = [[S * Math.cos(t), -S * Math.sin(t)], [0, 0], [S * rnd(0.7, 1), 0]]; }
    else { const h = S * rnd(0.4, 1), k = kind === 'para' ? h / Math.tan(rnd(50, 66) * R) : 0; p = [[-S / 2, h / 2], [S / 2, h / 2], [S / 2 + k, -h / 2], [-S / 2 + k, -h / 2]]; }
    p = spin(p, rnd(-180, 180) * R, c); if (r() < 0.5) p.reverse(); const q = read(finger(p, kind !== 'line' && kind !== 'angle', S)); n++;
    if (!q || q.of[0].kind !== kind) { bad.push([kind, q ? q.of[0].kind : 'none', S.toFixed(0)]); continue; }
    const m = toFigure(q.of[0], O); if (!m || Object.keys(m.fig.val).length || !F.figOk(m.fig)) { bad.push([kind, 'no figure or a value', JSON.stringify(m && m.fig.val)]); continue; }
    const s = onPage(m), b = boxOf(p); if (b.l < 120 || b.r > 535) continue; const [d, slide] = apart(s.p, p), lim = 0.075 * S + (Math.min(...[0, 90, 180, -180, -90].map(t => Math.abs(t - (m.fig.turn || 0)))) < 0.1 ? 0.13 * S : 0);
    worst = Math.max(worst, d / S); slid = Math.max(slid, slide); if (m.fig.turn) leans++; if (d > lim || slide > 40) bad.push([kind, 'off', d.toFixed(1), 'of', S.toFixed(0), 'slid', slide.toFixed(0), m.fig.turn, m.fig.lines]);
  }
  check(`S2 ${n} drawn shapes at any slant: read, made, and laid out with the corners where he drew them, no value given`, bad.length <= n * 0.01, bad.length + ' ' + JSON.stringify(bad.slice(0, 6))); console.log(`     furthest corner ${(worst * 100).toFixed(1)}% of its size, moved at most ${slid.toFixed(0)} units to stand on the lines, ${leans} at a slant`);
}
{ /* circles */
  let bad = null; for (let i = 0; i < 200 && !bad; i++) { const c = [rnd(250, 380), rnd(300, 800)], Q = rnd(40, 120), a = rnd(0, 6), l = []; for (let t = 0; t < 6.2; t += rnd(0.03, 0.12)) l.push([c[0] + Q * Math.cos(a + t) + rnd(-1, 1), c[1] + Q * Math.sin(a + t) + rnd(-1, 1)]); const q = read(l); if (!q || q.of[0].kind !== 'circle') { bad = 'not read'; break; } const m = toFigure(q.of[0], O), g = layout(m.fig, F.solve(m.fig), { fs: O.fs, size, room: 586 - m.x }), o = g.circles[0]; if (Math.abs(o.r - Q) > 0.06 * Q + 1 || Math.abs(m.x + o.c[0] - c[0]) > 4 || Math.abs(m.y + o.c[1] - c[1]) > 18) bad = [Q, o.r, c, m.x + o.c[0], m.y + o.c[1]]; }
  check('S3 200 circles: the same size, in the same place', !bad, JSON.stringify(bad));
}
{ /* DRAW-05: nearly right and nearly equal are offered, and it is a plain triangle until he says so */
  const t = (p) => ({ kind: 'tri', p }), k = p => choices([t(p), { kind: 'circle', c: [0, 0], R: 5 }]).map(s => s.kind).join();
  eq('S4 a corner of 86° offers the right angle', k([[0, 0], [100, 0], [5, 70]]).split(',').slice(0, 2).join(), 'tri,right');
  eq('S4 two sides nearly equal offer isosceles', k([[0, 0], [100, 0], [48, 130]]).split(',').slice(0, 2).join(), 'tri,iso'); eq('S4 three nearly equal offer equilateral first', k([[0, 0], [100, 0], [51, 88]]).split(',').slice(0, 2).join(), 'tri,equi'); eq('S4 a plain one offers neither', k([[0, 0], [100, 0], [130, 50]]), 'tri,circle');
  let bad = null; for (let i = 0; i < 300 && !bad; i++) { const a = rnd(60, 200), b = rnd(60, 200), g = rnd(84, 96) * R, p = spin([[0, 0], [a, 0], [b * Math.cos(g), -b * Math.sin(g)]], rnd(-3, 3), [330, 500]); const s = choices([t(p)]).find(x => x.kind === 'right'); if (!s) { bad = 'not offered'; break; } const m = toFigure(s, O), w = onPage(m), A = F.solve(m.fig).pts; const [u, v] = [[A.p0[0] - A.p1[0], A.p0[1] - A.p1[1]], [A.p2[0] - A.p1[0], A.p2[1] - A.p1[1]]]; if (Math.abs(u[0] * v[0] + u[1] * v[1]) > 1e-6 * a * b || D(w.p[1], p[0]) > 60 || apart(w.p, p)[0] > 0.2 * Math.max(a, b)) bad = [i, apart(w.p, p), D(w.p[1], p[0])]; }
  check('S4 300 made right-angled: exactly square, at the corner that was nearly square', !bad, JSON.stringify(bad));
}
{ /* DRAW-06, TT-07: dot for dot */
  let bad = null; for (let i = 0; i < 300 && !bad; i++) { const n = 1 + Math.floor(r() * 6), l = Array.from({ length: n }, () => { let x = rnd(80, 500), y = rnd(110, 500); return Array.from({ length: 5 + Math.floor(r() * 60) }, () => [x = Math.max(40, Math.min(590, x + rnd(-9, 9))), y = Math.max(97, y + rnd(-9, 9))]); }), m = toDrawing(l, O); if (!m) { if (boxOf(l.flat()).h < 700) bad = 'refused'; continue; } const back = pointsOf(m.fig, [m.x, m.y]), g = layout(m.fig, F.solve(m.fig), { fs: 18, size, room: 586 - m.x }); if (back.length !== n || back.some((s, j) => s.length !== l[j].length || s.some((q, k) => D(q, l[j][k]) > 0.008))) bad = 'moved'; if (g.strokes.flat().some((q, k) => { const w = l.flat()[k]; return D([q[0] + m.x, q[1] + m.y], w) > 0.008; })) bad = 'drawn elsewhere ' + g.k; if (!F.figOk(JSON.parse(JSON.stringify(m.fig)))) bad = 'not whole after saving'; }
  check('S5 300 drawings kept: every dot where the finger was, to a hundredth of a unit', !bad, bad);
  const big = Array.from({ length: 9 }, () => Array.from({ length: 300 }, (_, i) => [100 + i, 200])); check('S5 too much for one drawing is refused, never cut short', toDrawing(big, O) === null);
}
{ /* strokes added to a shape stay on it */
  let bad = null; for (let i = 0; i < 400 && !bad; i++) { const a = [rnd(0, 300), rnd(0, 300)], b = [a[0] + rnd(20, 200), a[1] + rnd(-200, 200)], l = Array.from({ length: 12 }, () => [rnd(0, 300), rnd(0, 300)]), q = F.inkOut(F.inkIn(l.flat(), a, b), a, b); if (l.some((p, k) => D(p, q[k]) > 1e-6)) bad = 'not back'; const t = rnd(0, 6), z = rnd(0.3, 3), mv = p => { const [[x, y]] = spin([[p[0] * z, p[1] * z]], t, [40, 9]); return [x, y]; }, w = F.inkOut(F.inkIn(l.flat(), a, b), mv(a), mv(b)); if (l.some((p, k) => D(mv(p), w[k]) > 1e-6)) bad = 'does not follow'; }
  check('S6 strokes on a shape grow, turn and move with it', !bad, bad);
}
{ /* FIG-06 */
  let f = F.make('tri', { free: true }), was = F.solve(f); f = F.setVal(F.setVal(F.setVal(f, 's0', '2'), 's1', '3'), 's2', '8'); let s = F.solve(f);
  check('S7 a free sketch is not judged: 2, 3, 8 stand on it and its shape has not moved', !s.err && s.done && ['p0', 'p1', 'p2'].every(p => D(s.pts[p], was.pts[p]) < 1e-9)); eq('S7 it works nothing out', Object.keys(F.workedOut(f, s)).length, 0);
  const g = l => layout(l, F.solve(l), { fs: 18.4, size }); check('S7 it says Not to scale only when a value is written on it', g(f).nts && !g(F.make('tri', { free: true })).nts && !g(F.setVal(F.make('tri', { free: true }), 's0', 'x')).nts);
  const no = F.setFree(f, false); check('S7 to true scale: refused with the reason, nothing lost', !!no.why && /cannot reach/.test(no.why) && f.val.s2.t === '8', JSON.stringify(no));
  f = F.setVal(f, 's0', '12 km'); check('S7 a label of his own is kept', f.val.s0.t === '12 km' && F.figOk(f)); check('S7 and stands in the way of true scale, by name', /AB = 12 km/.test(F.setFree(f, false).why)); check('S7 no label can carry a sign that is more than writing', F.setVal(f, 's0', '\\href{x}').val.s0.t === '12 km' && F.setVal(f, 's0', '<b>').val.s0.t === '12 km');
  f = F.setVal(F.setVal(F.setVal(f, 's0', '5'), 's1', '7'), 's2', ''); f = F.setVal(f, 'a1', '60'); const ok = F.setFree(f, false); check('S7 5, 60°, 7 allow it: true scale, CA = √39', ok.f && !ok.f.free && Math.abs(D(F.solve(ok.f).pts.p2, F.solve(ok.f).pts.p0) - Math.sqrt(39)) < 1e-9);
  const back = F.setFree(ok.f, true).f, a = F.solve(ok.f).pts, b = F.solve(back).pts; check('S7 and back to a sketch of the very same shape', ['p0', 'p1', 'p2'].every(p => D(a[p], b[p]) < 1e-3), JSON.stringify([a, b]));
  let bad = null; for (let i = 0; i < 500 && !bad; i++) { let h = F.make('tri', { free: true }); h = F.setVal(h, 's0', '5'); const s0 = F.solve(h), id = 'p' + i % 3, q = [s0.pts[id][0] + rnd(-3, 3), s0.pts[id][1] + rnd(-3, 3)], k = F.drag(h, s0, id, q); if (k === h) continue; const z = F.solve(k).pts, want = { ...s0.pts, [id]: q }; for (const [x, y] of [['p0', 'p1'], ['p1', 'p2'], ['p2', 'p0']]) if (Math.abs(D(z[x], z[y]) - D(want[x], want[y])) > 1e-4) bad = [id, x, y]; if (k.val.s0.t !== '5') bad = 'value'; }
  check('S7 any corner of a free triangle goes where the finger takes it, whatever is written on it', !bad, JSON.stringify(bad));
}
{ /* a shape that leans has the same lengths, angles and worked-out values as one that stands */
  let bad = null; for (let i = 0; i < 600 && !bad; i++) { let f = F.make(['tri', 'right', 'iso', 'equi', 'rect', 'para', 'line'][i % 7]); for (const id of F.KINDS[f.kind].order) if (!F.solve(f).done) f = F.setVal(f, id, id[0] === 's' ? String(Math.round(rnd(4, 9))) : String(Math.round(rnd(40, 80)))); const g = F.patch(f, { turn: rnd(-180, 180) }), a = F.solve(f), b = F.solve(g); if (a.done !== b.done || JSON.stringify(F.workedOut(f, a)) !== JSON.stringify(F.workedOut(g, b)) && Object.entries(F.workedOut(f, a)).some(([k, v]) => Math.abs(v.n - F.workedOut(g, b)[k].n) > 1e-9 || v.exact !== F.workedOut(g, b)[k].exact)) bad = [f.kind, g.turn]; const L = layout(g, b, { fs: 18.4, size }); if (!L.nts) for (const [p, q] of Object.values(F.base(g).segs)) if (Math.abs(D(L.pts[p], L.pts[q]) - L.k * D(a.pts[p], a.pts[q])) > 1e-6) bad = [f.kind, 'proportion']; }
  check('S8 leaning changes no length, no angle and no answer', !bad, JSON.stringify(bad));
}
{ /* DRAW-07: lines drawn one by one, in any order and direction, whose ends nearly meet. Second way: the true corners, known only here */
  let bad = [], n = 0; for (let i = 0; i < 1200; i++) {
    const S = rnd(90, 240), four = i % 3 === 0, t = rnd(0, 6.28); let p; if (four) { const h = S * rnd(0.45, 1), k = i % 2 ? h / Math.tan(rnd(50, 66) * R) : 0; p = [[0, 0], [S, 0], [S + k, h], [k, h]]; } else { const a = rnd(30, 100), b = rnd(30, Math.min(100, 148 - a)), z = S * Math.sin(b * R) / Math.sin((a + b) * R); p = [[0, 0], [S, 0], [z * Math.cos(a * R), z * Math.sin(a * R)]]; }
    p = spin(p, t, [300, 500]); const m = p.length, off = q => [q[0] + rnd(-5, 5), q[1] + rnd(-5, 5)]; let l = p.map((v, j) => { const e = [off(v), off(p[(j + 1) % m])]; return r() < 0.5 ? e : e.reverse(); });
    if (!four && i % 4 === 1) l = [[off(p[2]), off(p[0])], [off(p[0]), off(p[1]), off(p[2])]]; l.sort(() => r() - 0.5); const far = [[700, 90], [700, 200]]; l.push(far); const g = closed(l); n++;
    if (!g || g.use.includes(l.length - 1) || g.use.length !== l.length - 1 || (four ? !['rect', 'para'].includes(g.shape.kind) : g.shape.kind !== 'tri')) { bad.push([m, l.length, g && g.shape.kind, S.toFixed()]); continue; } const [d] = apart(g.shape.p, p); if (d > 0.075 * S + 8) bad.push(['off', d, S]);
    if (closed(l.filter((_, j) => j !== 1))) bad.push('closed with one missing');
  }
  check(`S10 ${n} shapes drawn line by line are found, with their corners; with a side missing, none`, bad.length <= n * 0.005, bad.length + JSON.stringify(bad.slice(0, 6)));
  check('S10 lines that cross, or a fork from one point, are no shape', !closed([[[0, 0], [100, 100]], [[0, 100], [100, 0]], [[50, 0], [50, 120]]]) && !closed([[[0, 0], [100, 0]], [[0, 0], [0, 100]], [[0, 0], [90, 90]]]));
}
{ /* whatever a file holds, nothing but plain strokes comes in */
  const bad = [{ kind: 'ink' }, { kind: 'ink', ink: [] }, { kind: 'ink', ink: [[1, 2]] }, { kind: 'ink', ink: [[1, 2, 'x', 4]] }, { kind: 'ink', ink: [[1, 2, NaN, 4]] }, { kind: 'ink', ink: [[1, 2, 9e9, 4]] }]; check('S9 a damaged drawing is refused', bad.every(x => F.clean(x) === null)); const c = F.clean({ kind: 'ink', lines: 4, ink: [[1, 2, 3, 4], ['a', 1, 2, 3], [1.23456, 2, 3, 4]], onload: 'x' }); check('S9 its good strokes are kept, rounded, and nothing else', JSON.stringify(c.ink) === '[[1,2,3,4],[1.23,2,3,4]]' && !('onload' in c) && F.figOk(c));
  const e = even([[0, 0], [10, 0], [10, 30]], 5); check('S9 even steps along a stroke', e.length === 5 && Math.abs(lengthOf(e) - 40) < 5 && D(e[4], [10, 30]) < 1e-9); const t0 = performance.now(); for (let i = 0; i < 40; i++) read(pts(REAL.triangle[i])); const ms = (performance.now() - t0) / 40; console.log(`     read in ${ms.toFixed(1)} ms`); check('S9 read in a moment', ms < 40, ms);
}
void frameOf; finish();
