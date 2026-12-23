/* Starter diagrams (spec tools.md DIA-07): the drawings school questions ask for again and again, by topic, to be searched. The values are
   always blank. Each is made with the same calls a finger makes, so it can be changed like any other. No page here. */
import * as F from './figure.js';

const f = r => (r && r.f ? r.f : r), tri = (o, k = 'tri') => F.make(k, o), row = (g, n) => F.clean({ ...g, rows: n.map(t => ({ ...g.rows[0], n: t })) }), chart = (type, o, xn, fn = 'f') => F.clean({ ...F.newApart('chart', { type, size: o.size }), xn, fn });
const graph = (o, ax, xn, rows, cols = 7) => { const g = F.newApart('graph', { size: o.size }); return F.clean({ ...g, ax, xn, xs: Array(cols).fill(''), rows: rows.map(n => ({ n, v: Array(cols).fill(''), p: [], j: '' })) }); };
const venn = (o, n, names) => F.clean({ ...F.newApart('venn', { size: o.size, n }), names }), long = o => ({ ...o, lines: Math.max(10, o.lines || 0) }), path = (o, n) => F.make('bear', { ...o, n, u: ['m', 'km'].includes(o.u) ? o.u : 'km', lines: Math.max(o.pole ? 12 : 10, o.lines || 0) });
const M = (g, id, k, v = 1) => F.setMark(g, id, k, v), cons = (g, c, of) => f(F.addCons(g, c, of));
/* [id, topic, name, other words he may search by, how it is made] , o: his settings for shapes { u, lines, size, first, brg, pole } */
const L = [
  ['sohcahtoa', 'Trigonometry', 'Right-angled triangle', 'sin cos tan sohcahtoa pythagoras hypotenuse', o => tri(o, 'right')],
  ['ladder', 'Trigonometry', 'Ladder against a wall', 'right angle foot top pythagoras lean', o => tri(o, 'right')],
  ['sine', 'Trigonometry', 'Triangle for the sine or cosine rule', 'sine cosine rule any scalene area', o => tri(o)],
  ['tower', 'Trigonometry', 'Tower and its angle of elevation', 'elevation tree building pole mast flag kite shadow height', o => tri(o, 'elev')],
  ['eye', 'Trigonometry', 'Tower seen by a boy standing', 'elevation eye level man girl observer height tree building', o => tri({ ...o, eye: true }, 'elev')],
  ['cliff', 'Trigonometry', 'Boat seen from a cliff', 'depression ship lighthouse sea car top window', o => tri(o, 'dep')],
  ['cliffeye', 'Trigonometry', 'Boat seen by a man on a cliff', 'depression eye level observer ship lighthouse', o => tri({ ...o, eye: true }, 'dep')],
  ['iso', 'Trigonometry', 'Isosceles triangle with its height', 'isosceles altitude perpendicular equal sides', o => f(F.addHeight(tri(o, 'iso'), 'p1'))],
  ['two', 'Bearings', 'From A to B, then to C', 'journey ship plane sails walks two legs distance', o => path(o, 3)],
  ['three', 'Bearings', 'A journey with three legs', 'ship plane sails walks bearing distance', o => path(o, 4)],
  ['one', 'Bearings', 'Bearing of B from A', 'direction back bearing north', o => path(o, 2)],
  ['height', 'Triangles', 'Triangle with a height', 'altitude perpendicular base area', o => f(F.addHeight(tri(o), 'p0'))],
  ['median', 'Triangles', 'Triangle with a median', 'midpoint middle', o => f(F.addMedian(tri(o), 'p0'))],
  ['bis', 'Triangles', 'Triangle with an angle bisected', 'bisector half ratio theorem', o => f(F.addBisector(tri(o), 'p0'))],
  ['mids', 'Triangles', 'Mid-point theorem', 'midpoint parallel half similar', o => { const a = F.addMid(tri(o), 's0'), b = F.addMid(a.f, 's2'); return f(F.addLine(b.f, a.ids[0], b.ids[0])); }],
  ['equi', 'Triangles', 'Equilateral triangle with its height', 'equal sixty 60 30', o => f(F.addHeight(tri(o, 'equi'), 'p0'))],
  ['diagr', 'Four sides', 'Rectangle with its diagonal', 'pythagoras oblong square', o => f(F.addLine(tri(o, 'rect'), 'p0', 'p2'))],
  ['diagp', 'Four sides', 'Parallelogram with its diagonals', 'bisect each other', o => f(F.addLine(f(F.addLine(tri(o, 'para'), 'p0', 'p2')), 'p1', 'p3'))],
  ['diags', 'Four sides', 'Square with its diagonal', 'pythagoras equal sides', o => f(F.addLine(tri(o, 'square'), 'p0', 'p2'))],
  ['rhomb', 'Four sides', 'Rhombus with its diagonals', 'equal sides diamond', o => f(F.addLine(f(F.addLine(tri(o, 'rhom'), 'p0', 'p2')), 'p1', 'p3'))],
  ['kitediag', 'Four sides', 'Kite with its diagonals', 'equal sides', o => f(F.addLine(f(F.addLine(tri(o, 'kite'), 'p0', 'p2')), 'p1', 'p3'))],
  ['trapheight', 'Four sides', 'Trapezium with its height', 'parallel sides area trapezoid perpendicular', o => f(F.addHeight(tri(o, 'trap'), 'p3'))],
  ['trapiso', 'Four sides', 'Isosceles trapezium', 'equal legs parallel sides trapezoid', o => F.setLegs(tri(o, 'trap'), true)],
  ['quadany', 'Four sides', 'Quadrilateral with a diagonal', 'any four sides plot of land area two triangles', o => f(F.addLine(tri(o, 'quad'), 'p0', 'p2'))],
  ['pent', 'Polygons', 'Regular pentagon', 'five sides interior exterior angle', o => tri({ ...o, n: 5 }, 'poly')],
  ['hex', 'Polygons', 'Regular hexagon', 'six sides interior exterior angle', o => tri({ ...o, n: 6 }, 'poly')],
  ['oct', 'Polygons', 'Regular octagon', 'eight sides interior exterior angle', o => tri({ ...o, n: 8 }, 'poly')],
  ['chordh', 'Circles', 'Chord and its distance from the centre', 'perpendicular bisects radius', o => f(F.addHeight(tri(o, 'chord'), 'p1'))],
  ['tan1', 'Circles', 'Tangent to a circle', 'radius right angle point outside', o => tri(o, 'tang')],
  ['tan2', 'Circles', 'Two tangents from a point', 'equal outside kite', o => tri(o, 'tans')],
  ['cen', 'Circles', 'Angle at the centre is twice', 'circumference theorem double', o => tri(o, 'cen')],
  ['same', 'Circles', 'Angles in the same segment', 'circumference theorem equal chord', o => tri(o, 'same')],
  ['semi', 'Circles', 'Angle in a semicircle', 'diameter right angle 90 theorem', o => tri(o, 'semi')],
  ['cyc', 'Circles', 'Cyclic quadrilateral', 'opposite angles supplementary 180 theorem', o => tri(o, 'cyc')],
  ['alt', 'Circles', 'Angle between a tangent and a chord', 'alternate segment theorem', o => tri(o, 'alt')],
  ['sect', 'Circles', 'Sector of a circle', 'arc length area pi slice', o => tri(o, 'sect')],
  ['cbis', 'Constructions', 'Bisect a line', 'perpendicular bisector compass construct', o => cons(tri(o, 'line'), 'bisect', ['p0', 'p1'])],
  ['c60', 'Constructions', 'Construct an angle of 60°', 'compass sixty', o => cons(tri(o, 'line'), 'a60', ['p0', 'p1'])],
  ['c30', 'Constructions', 'Construct an angle of 30°', 'compass thirty', o => cons(tri(o, 'line'), 'a30', ['p0', 'p1'])],
  ['c90', 'Constructions', 'Construct an angle of 90°', 'compass right angle perpendicular ninety', o => cons(tri(o, 'line'), 'a90', ['p0', 'p1'])],
  ['c45', 'Constructions', 'Construct an angle of 45°', 'compass forty five', o => cons(tri(o, 'line'), 'a45', ['p0', 'p1'])],
  ['chalf', 'Constructions', 'Bisect an angle', 'compass half bisector', o => cons(tri(o, 'angle'), 'half', ['p0', 'p1', 'p2'])],
  ['quad', 'Graphs', 'Quadratic graph', 'x squared parabola curve table of values', o => graph(o, [[-4, 4, 1], [-10, 10, 2]], 'x', ['x²', 'y'], 8)],
  ['cubic', 'Graphs', 'Cubic graph', 'x cubed curve table of values', o => graph(o, [[-4, 4, 1], [-20, 20, 5]], 'x', ['x³', 'y'], 8)],
  ['lineg', 'Graphs', 'Straight-line graph', 'linear equation gradient intercept', o => graph(o, [[-5, 5, 1], [-5, 5, 1]], 'x', ['y'], 5)],
  ['sing', 'Graphs', 'Graph of sin, cos or tan', 'trigonometric wave degrees sine cosine', o => graph(o, [[0, 360, 60], [-2, 2, 1]], 'θ', ['y'], 13)],
  ['sim', 'Graphs', 'Two graphs on the same axes', 'simultaneous equations meet intersect', o => graph(o, [[-5, 5, 1], [-5, 5, 1]], 'x', ['y₁', 'y₂'], 5)],
  ['venn2', 'Sets', 'Two subjects in a class', 'venn both neither students survey intersection union', o => venn(o, 2, ['Maths', 'Physics'])],
  ['venn3', 'Sets', 'Three subjects in a class', 'venn all three only students survey intersection union', o => venn(o, 3, ['Maths', 'Physics', 'Biology'])],
  ['venn', 'Sets', 'Sets A and B', 'venn intersection union complement', o => venn(o, 2, ['A', 'B'])],
  ['ineq', 'Inequalities', 'Inequality on a number line', 'less greater solution range', o => F.newApart('nline', { size: o.size })],
  ['ineq2', 'Inequalities', 'Two inequalities together', 'simultaneous combined number line both range', o => { const g = F.newApart('nline', { size: o.size }); return F.clean({ ...g, rows: [[], []] }); }],
  ['freq', 'Statistics', 'Marks as a histogram', 'grouped data frequency table mode class', o => chart('hist', o, 'Marks')],
  ['ogive', 'Statistics', 'Cumulative frequency curve', 'ogive median quartile percentile grouped marks', o => chart('cum', o, 'Marks')],
  ['pie', 'Statistics', 'Pie chart', 'sector angles survey budget', o => chart('pie', o, 'Item')],
  ['bars', 'Statistics', 'Bar chart', 'survey days frequency', o => chart('bar', o, 'Day')],
];
export const STARTERS = L.map(([id, topic, name, words]) => ({ id, topic, name, words }));
export const TOPICS = [...new Set(L.map(l => l[1]))];
/* a starter's figure, blank; null when there is none of that name */
export function build(id, o = {}) { const l = L.find(q => q[0] === id); return l ? l[4]({ u: 'cm', lines: 8, size: 'm', first: 'A', pole: true, ...o, free: false }) : null; }
/* which little picture stands for it (keyboard.js) */
const ICON = new Map(); export function iconOf(id) { if (!ICON.has(id)) { const g = build(id); ICON.set(id, g.kind === 'chart' ? g.type : g.kind === 'venn' && g.n === 3 ? 'venn3' : g.kind); } return ICON.get(id); }

/* ---------- searching ---------- */
const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\d]+/gu, ' ').trim(), stem = w => (w.length > 3 ? w.replace(/(?:es|s)$/, '') : w), SKIP = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'and', 'with', 'on', 'for', 'at', 'its', 'or', 'from', 'diagram', 'draw']);
/* one letter wrong, missing or too many, in a word of five letters or more: he is typing on a phone */
function near(a, b) { if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const s = a.slice(i), t = b.slice(i); return s.slice(1) === t.slice(1) || s.slice(1) === t || s === t.slice(1) || (s[0] === t[1] && s[1] === t[0] && s.slice(2) === t.slice(2)); }
/* those that hold every word he typed, the best first. l: { name, topic, words } */
export function find(q, l = STARTERS) {
  const w = plain(q).split(' ').filter(Boolean), ask = w.filter(x => !SKIP.has(x)).map(stem); if (!ask.length) return w.length ? [] : l.slice();
  const as = w.filter(x => !SKIP.has(x)), mark = (x, t, o) => t.reduce((b, y) => Math.max(b, y === o ? 4 : y === x || stem(y) === x ? 3 : y.startsWith(x) ? 2 : near(x, y) || near(x, stem(y)) ? 1 : 0), 0);
  return l.map((s, i) => { const n = plain(s.name).split(' ').filter(x => !SKIP.has(x)), o = plain(s.topic + ' ' + s.words).split(' '); let sum = -n.length / 20; for (let k = 0; k < ask.length; k++) { const m = mark(ask[k], n, as[k]) * 2 || mark(ask[k], o, as[k]); if (!m) return null; sum += m; } return { s, sum, i }; }).filter(Boolean).sort((a, b) => b.sum - a.sum || a.i - b.i).map(x => x.s);
}
