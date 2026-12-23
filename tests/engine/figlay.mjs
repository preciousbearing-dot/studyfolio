/* Where a figure's parts and labels stand (spec tools.md FIG-01, FIG-05, LAB-03), checked with plain geometry of this file's own. */
import { check, finish } from './dsl.mjs';
import * as F from '../../engine/figure.js';
import { layout, frameOf, partAt } from '../../engine/figlay.js';
import { rng } from './fuzz.mjs';
const r = rng(4242), rnd = (a, b) => a + (b - a) * r(), pick = a => a[Math.floor(r() * a.length)], R = Math.PI / 180;
const count = l => (l.nodes ? l.nodes.reduce((t, n) => t + (n.type === 'root' ? 1.3 + n.rad.length : 1), 0) + (l.exact ? 0 : 1.6) + (l.unit || '').length : l.text.length);
const FS = 18.4, size = l => [Math.max(10, count(l) * FS * (l.kind === 'name' ? 0.66 : 0.52)), l.nodes && l.nodes.some(n => n.type === 'root') ? FS * 1.2 : FS];
/* does a line piece pass through a box? Walked in small steps: slow, and nothing like figlay's own test */
const through = (a, b, l) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8) + 1; for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; if (Math.abs(x - l.x) < l.w / 2 && Math.abs(y - l.y) < l.h / 2) return true; } return false; };
function faults(g) {
  const o = [], L = g.labels;
  L.forEach((l, i) => {
    if (l.x - l.w / 2 < -0.5 || l.x + l.w / 2 > g.w + 0.5 || l.y - l.h / 2 < -0.5 || l.y + l.h / 2 > g.h + 0.5) o.push('outside ' + l.id);
    for (const m of L.slice(i + 1)) if (Math.abs(l.x - m.x) < (l.w + m.w) / 2 && Math.abs(l.y - m.y) < (l.h + m.h) / 2) o.push(l.id + ' on ' + m.id);
    for (const s of g.lines) if (through(s.a, s.b, l)) o.push(l.id + ' on a line'); for (const t of g.ticks) if (through([t[0], t[1]], [t[2], t[3]], l)) o.push(l.id + ' on a mark'); for (const q of g.squares) if (through(q[0], q[1], l) || through(q[1], q[2], l)) o.push(l.id + ' on a square');
    for (const a of g.arcs) for (let k = 0; k < 40; k++) { const t = a.from + a.turn * k / 40 * R, t2 = a.from + a.turn * (k + 1) / 40 * R; if (through([a.v[0] + a.r * Math.cos(t), a.v[1] + a.r * Math.sin(t)], [a.v[0] + a.r * Math.cos(t2), a.v[1] + a.r * Math.sin(t2)], l)) { o.push(l.id + ' on an arc'); break; } }
    for (const c of g.circles) for (let k = 0; k < 90; k++) if (through([c.c[0] + c.r * Math.cos(k * 4 * R), c.c[1] + c.r * Math.sin(k * 4 * R)], [c.c[0] + c.r * Math.cos((k + 1) * 4 * R), c.c[1] + c.r * Math.sin((k + 1) * 4 * R)], l)) { o.push(l.id + ' on a circle'); break; }
    for (const m of L) if (m !== l && m.leader && through([m.leader[0], m.leader[1]], [m.leader[2], m.leader[3]], l)) o.push(l.id + ' on a leader');
  });
  return o;
}
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const run = (name, n, make, most = 0) => { const bad = []; let lead = 0, all = 0; for (let i = 0; i < n; i++) { const f = make(); if (!f) continue; const s = F.solve(f), g = layout(f, s, { fs: FS, size, rest: f.rest ? F.workedOut(f, s) : null }), e = faults(g); all += g.labels.length; lead += g.labels.filter(l => l.leader).length; if (e.length) bad.push([JSON.stringify(f.val), f.kind, f.lines, e.join(', ')]); } check(`${name} (${all} labels, ${lead} with a leader line)`, bad.length <= most, bad.length + ': ' + bad.slice(0, 4).join(' || ')); };
const v = (a, b) => String(+rnd(a, b).toFixed(pick([0, 1, 1, 2])));
const tri = (o = {}) => { for (;;) { const P = [[rnd(-6, 9), rnd(1.2, 9)], [0, 0], [rnd(2.5, 12), 0]], a = [D(P[0], P[1]), D(P[1], P[2]), D(P[2], P[0])].map(x => String(+x.toFixed(2))); let f = F.make('tri', o); f = F.setVal(F.setVal(F.setVal(f, 's0', a[0]), 's1', a[1]), 's2', a[2]); if (!F.solve(f).done) continue; return f; } };
run('L1 500 random triangles, three sides and three names: no label touches a line or another label (LAB-03)', 500, () => tri());
run('L2 500 more with every side and angle written on them', 500, () => F.patch(tri(), { rest: true }));
run('L3 300 large ones', 300, () => F.patch(tri({ lines: 12 }), { rest: true }));
run('L4 300 small ones, all values', 300, () => F.patch(tri({ lines: 6 }), { rest: true }), 3);
{ let bad = null; for (let i = 0; i < 700 && !bad; i++) {
  const n = 2 + Math.floor(r() * 5); let f = F.make('bear', { n, pole: true, lines: 12 }); for (let j = 0; j < n - 1; j++) { f = F.setVal(f, 'a' + j, String(Math.floor(r() * 360)).padStart(3, '0')); f = F.setVal(f, 's' + j, String(1 + Math.floor(r() * 20))); }
  const s = F.solve(f), g = layout(f, s, { fs: 19, room: 518, size: l => [l.kind === 'word' ? 11 : 9 * String(l.text || 'xxxxx').length, l.kind === 'word' ? 12 : 18], rest: i % 2 ? F.workedOut(f, s) : null }); if (JSON.stringify(F.clean(f)) !== JSON.stringify(f)) bad = ['clean', f];
  if (g.lines.filter(l => l.pole).length !== 3 * n) bad = ['poles', f.val];
  for (const l of g.labels) if (/^[nESW]\d$/.test(l.id)) { const p = g.pts['p' + l.id[1]], x = l.x - p[0], y = l.y - p[1]; if (!{ n: -y > Math.abs(x), S: y > Math.abs(x), E: x > Math.abs(y), W: -x > Math.abs(y) }[l.id[0]] || Math.hypot(x, y) > 62 || l.x - l.w / 2 < 0 || l.x + l.w / 2 > g.w || l.y - l.h / 2 < 0 || l.y + l.h / 2 > g.h) bad = [l.id, x, y, f.val]; }
  } check('L12 700 paths with all four poles: each letter at its own pole, or left out, never astray', !bad, bad); }
const polar = m => { const n = 2 + Math.floor(r() * 2); let f = F.make('bear', { n, pole: true, lines: 12 }); for (let j = 0; j < n - 1; j++) { f = F.setVal(f, 'a' + j, String(Math.floor(r() * 360)).padStart(3, '0')); f = F.setVal(f, 's' + j, String(3 + Math.floor(r() * 9))); } return m ? F.patch(f, { rest: true }) : f; };
run('L13 300 paths of one or two legs with all four poles: no label on a pole or on another', 300, () => polar(false), 3);
run('L5 600 of every kind, some values, worked out where they can be', 600, () => { const k = pick(Object.keys(F.KINDS)); let f = F.make(k, { lines: pick([8, 8, 12]) }); if (k === 'poly') f = F.setVal(f, 'n', String(3 + Math.floor(r() * 8))); for (const id of F.KINDS[k].order) if (id !== 'n' && !F.solve(f).done && r() < 0.8) f = F.setVal(f, id, id[0] === 's' ? v(3, 12) : v(25, 75)); return F.patch(f, { rest: r() < 0.5 && k !== 'poly' }); }, 6);
run('L6 300 triangles with a height, a bisector or a midpoint, and marks', 300, () => { let f = tri(); f = pick([F.addHeight, F.addBisector, F.addMedian])(f, pick(['p0', 'p1', 'p2'])).f; if (r() < 0.5) f = F.setMark(f, 's0', 'eq', 2); if (r() < 0.5) f = F.setMark(f, 's1', 'par', 2); return f; }, 3);
{ let bad = [], n = 0; for (let i = 0; i < 2000; i++) {       /* true proportion, base on a blue line, never too small (FIG-01, FIG-05) */
  const k = pick(Object.keys(F.KINDS).filter(x => x !== 'poly')); let f = F.make(k, { lines: 4 + Math.floor(r() * 21) }); for (const id of F.KINDS[k].order) if (!F.solve(f).done) f = F.setVal(f, id, id[0] === 's' ? String(pick([0.5, 1, 3, 8, 20, 100])) : v(2, 88)); const s = F.solve(f); if (!s.done) continue; n++;
  const g = layout(f, s, { fs: FS, size }), fr = frameOf(f), P = Object.values(g.pts), b = F.base(f), segs = Object.values(b.segs).map(([p, q]) => [D(g.pts[p], g.pts[q]), D(s.pts[p], s.pts[q])]);
  let low = Math.max(...P.map(p => p[1])); for (const c of g.circles) low = Math.max(low, c.c[1] + c.r); if (Math.abs(low - fr.base) > 0.6) bad.push([k, 'base', low, fr.base]); if (Math.abs((fr.base - 30.8) / 32 - Math.round((fr.base - 30.8) / 32)) > 1e-6 || fr.h % 32) bad.push('not on a line');
  if (!g.nts && segs.some(([a, c]) => Math.abs(a - c * g.k) > 0.01 * a + 0.01)) bad.push([k, 'proportion', f.val]); if (segs.some(([a]) => a < 22) && k !== 'angle') bad.push([k, 'too small', f.val, f.lines, segs.map(x => x[0])]); if (g.nts !== g.labels.some(l => l.text === 'Not to scale')) bad.push('does not say so');
  if (P.some(p => p[0] < 0 || p[0] > fr.w || p[1] < 0)) bad.push([k, 'outside', f.val]); }
  check(`L7 ${n} figures: in true proportion or marked Not to scale, base on a blue line, no part too small to see`, !bad.length, bad.length + JSON.stringify(bad.slice(0, 3))); }
{ let bad = null; for (let i = 0; i < 400 && !bad; i++) { const f = tri(), g = layout(f, F.solve(f), { fs: FS, size }); for (const id of ['p0', 'p1', 'p2']) if (partAt(g, ...g.pts[id]) !== id) bad = [id, partAt(g, ...g.pts[id])]; for (const h of g.hits) if (h.a) { const m = [(h.a[0] + h.b[0]) / 2, (h.a[1] + h.b[1]) / 2]; if (D(h.a, h.b) > 60 && partAt(g, ...m) !== h.id && Math.min(...Object.values(g.pts).map(p => D(p, m))) > 28) bad = [h.id, partAt(g, ...m)]; } for (const l of g.labels) if (partAt(g, l.x, l.y) !== l.id && l.kind !== 'word') bad = [l.id, 'its label']; if (partAt(g, 2, 2) && !g.labels.some(l => l.x - l.w / 2 < 8 && l.y - l.h / 2 < 8) && Math.min(...Object.values(g.pts).map(p => D(p, [2, 2]))) > 40) bad = 'empty space'; } check('L8 a tap finds the corner, side or value under it', !bad, JSON.stringify(bad)); }
{ const T = []; for (let i = 0; i < 120; i++) { const f = F.patch(tri(), { rest: true }), s = F.solve(f), w = F.workedOut(f, s), t0 = performance.now(); for (let k = 0; k < 4; k++) layout(f, s, { fs: FS, size, rest: w, view: null }); T.push((performance.now() - t0) / 4); } const ms = T.sort((a, b) => a - b)[60]; check('L9 laid out in well under a frame (the middle one of 120 triangles)', ms < 5, ms); console.log("     " + ms.toFixed(2) + " ms"); }
{ const f = [[2, 3, 8], [1, 2, 9], [5, 5, 10], [100, 1, 1]].map(l => l.reduce((g, x, i) => F.setVal(g, 's' + i, String(x)), F.make('tri'))); const bad = f.map(x => { const s = F.solve(x), g = layout(x, s, { fs: FS, size }); return g.apart ? faults(g) : ['not apart']; }).flat(); check('L10 sides that cannot meet are drawn apart, labels clear', !bad.length, bad); }
{ const f = F.patch(tri(), { lab: { s0: [-60, 10] } }), g = layout(f, F.solve(f), { fs: FS, size }), l = g.labels.find(x => x.id === 's0'), h = g.hits.find(x => x.id === 's0'), m = [(h.a[0] + h.b[0]) / 2, (h.a[1] + h.b[1]) / 2]; check('L11 a label he moved keeps its place beside its part', Math.abs(l.x - Math.max(l.w / 2, m[0] - 60)) < 0.6 && Math.abs(l.y - m[1] - 10) < 0.6, [l, m]); }
{ /* an angle's value without a line to it stands nearer its own corner than any other that has one, on its own side of every line */
  let bad = [], n = 0; for (let i = 0; i < 700; i++) { let f = pick([() => tri(), () => F.setVal(F.setVal(F.make('chord'), 's0', '5'), 's1', v(1, 9.7)), () => F.setVal(F.setVal(F.make('tang'), 's0', v(2, 9)), 's1', v(2, 12)), () => F.setVal(F.setVal(F.make('iso'), 's0', '6'), 's1', v(1, 11))])(); f = F.patch(f, { rest: true }); const s = F.solve(f); if (!s.done) continue; const g = layout(f, s, { fs: FS, size, rest: F.workedOut(f, s) }), A = g.labels.filter(l => l.id[0] === 'a'), V = id => g.hits.find(h => h.id === id).v; n += A.length;
    for (const l of A) if (!l.leader) { const own = D([l.x, l.y], V(l.id)); if (A.some(m => m !== l && D(V(m.id), V(l.id)) > 1 && D([l.x, l.y], V(m.id)) < own)) bad.push([f.kind, f.val, l.id]); } }
  check(`L12 ${n} angle values: each beside its own corner, or tied to it by a thin line`, !bad.length, bad.length + JSON.stringify(bad.slice(0, 3))); }
finish();
