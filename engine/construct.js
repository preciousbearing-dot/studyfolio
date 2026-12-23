/* Constructions with ruler and compasses (spec tools.md SET-03, SET-04). Only what a pair of compasses and a straight edge can do:
   an arc from a centre with a radius taken between two points, a line through two points, and the points where they cross.
   A construction is kept as { id, c: kind, of: [the figure's points], v?: a distance, at: steps done }; the arcs are worked out from
   the figure's points every time, so they move and grow with it. Points are [x, y], y up. No drawing here. */

const RAD = Math.PI / 180, sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1], det = (a, b) => a[0] * b[1] - a[1] * b[0];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD, norm = t => ((t % 360) + 360) % 360, side = (a, b, p) => Math.sign(det(sub(b, a), sub(p, a)));

/* where two circles cross, the one to the left of c1 -> c2 first; [] when they do not */
export function circles(c1, r1, c2, r2) {
  const d = dist(c1, c2); if (d < 1e-12 || d > r1 + r2 || d < Math.abs(r1 - r2)) return [];
  const a = (d * d + r1 * r1 - r2 * r2) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a)), u = mul(sub(c2, c1), 1 / d), m = add(c1, mul(u, a));
  return [[m[0] - u[1] * h, m[1] + u[0] * h], [m[0] + u[1] * h, m[1] - u[0] * h]];
}
/* where the whole line a b crosses a circle, in the order they come along it */
export function onLine(a, b, c, r) {
  const u = mul(sub(b, a), 1 / dist(a, b)), t = dot(sub(c, a), u), h2 = r * r - (dot(sub(c, a), sub(c, a)) - t * t); if (h2 < 0) return [];
  const h = Math.sqrt(h2); return [add(a, mul(u, t - h)), add(a, mul(u, t + h))];
}

/* ---------- what can be made, and from what ----------
   of: P a point, S a line's two ends, A an angle's three points; most: how many steps */
export const MAKES = {
  bisect: { word: 'Bisect a line', of: 'S' }, half: { word: 'Bisect an angle', of: 'A' },
  a60: { word: '60° angle', of: 'S' }, a30: { word: '30° angle', of: 'S' }, a90: { word: '90° angle', of: 'S' }, a45: { word: '45° angle', of: 'S' },
  drop: { word: 'Perpendicular from a point', of: 'PS' }, para: { word: 'Parallel through a point', of: 'PS' },
  same: { word: 'As far from two points', of: 'S', locus: true }, arms: { word: 'As far from two lines', of: 'A', locus: true },
  round: { word: 'A fixed distance from a point', of: 'P', locus: true, v: true }, along: { word: 'A fixed distance from a line', of: 'S', locus: true, v: true },
};
/* how many steps each has (checked in tests/engine/construct.mjs) */
export const STEPS = { bisect: 3, half: 3, a60: 3, a30: 4, a90: 3, a45: 5, drop: 3, para: 3, same: 3, arms: 3, round: 1, along: 2 };
const NEED = { P: 1, S: 2, A: 3 };
export const needs = c => [...MAKES[c].of].reduce((n, k) => n + NEED[k], 0);

/* the steps of one construction. p: its points; n: their names; o: { v: a distance in the figure's units, text: how it is written,
   up: the side to build on (1 left of the line, -1 right) }
   -> { steps: [{ say, arcs: [{ c, r, at: [the points it must pass], full? }], lines: [{ a, b, on? }], pts: [] }], why } */
export function build(c, p, n, o = {}) {
  const flat = needs(c); if (p.length !== flat || p.some(q => !q || !q.every(Number.isFinite))) return { steps: [], why: 'Choose the points first.' };
  const steps = [], up = o.up || 1, st = (say, arcs = [], lines = [], pts = []) => steps.push({ say, arcs, lines, pts }), arc = (c0, r, ...at) => ({ c: c0, r, at });
  const no = why => ({ steps: [], why }), left = l => (up > 0 ? l[0] : l[1]);
  if (c === 'bisect' || c === 'same') {
    const [A, B] = p, d = dist(A, B); if (d < 1e-9) return no('The two points are at the same place.');
    const r = d * 0.65, [P, Q] = circles(A, r, B, r);
    st(`Compasses on ${n[0]}, open more than half of ${n[0]}${n[1]}. Draw an arc above and below.`, [arc(A, r, P), arc(A, r, Q)]);
    st(`Keep the same width. From ${n[1]}, cut both arcs.`, [arc(B, r, P), arc(B, r, Q)], [], [P, Q]);
    st(c === 'same' ? `Join the crossings. Every point on this line is as far from ${n[0]} as from ${n[1]}.` : `Join the crossings. This line cuts ${n[0]}${n[1]} in half, at 90°.`, [], [{ a: P, b: Q }], c === 'same' ? [] : [mul(add(A, B), 0.5)]);
    return { steps, line: [P, Q] };
  }
  if (c === 'half' || c === 'arms') {
    const [A, V, B] = p, a = dist(A, V), b = dist(B, V); if (a < 1e-9 || b < 1e-9) return no('An angle needs three different points.');
    const t = Math.abs(det(sub(A, V), sub(B, V))) / (a * b); if (t < 1e-6) return no(dot(sub(A, V), sub(B, V)) > 0 ? 'The two arms lie on each other.' : 'That is a straight line. Make a 90° angle there instead.');
    const r = Math.min(a, b) * 0.45, h = halve(V, A, B, r); name(st, n[1], `${n[0]}${n[1]}`, `${n[2]}${n[1]}`, V, r, h);
    st(c === 'arms' ? `Join ${n[1]} to the crossing. Every point on this line is as far from ${n[1]}${n[0]} as from ${n[1]}${n[2]}.` : `Join ${n[1]} to the crossing. The angle is cut in half.`, [], [{ a: V, b: h.F, on: 1.35 }]);
    return { steps, line: [V, h.F] };
  }
  if (c === 'a60' || c === 'a30') {
    const [A, B] = p, d = dist(A, B); if (d < 1e-9) return no('The two points are at the same place.');
    const r = d * 0.45, P = add(A, mul(sub(B, A), r / d)), Q = left(circles(A, r, P, r));
    st(`Compasses on ${n[0]}. Draw a wide arc that cuts ${n[0]}${n[1]}.`, [arc(A, r, P, Q)], [], [P]);
    st('Keep the same width. From where it cuts, cut the arc again.', [arc(P, r, Q)], [], [Q]);
    if (c === 'a60') { st(`Join ${n[0]} to that crossing. The angle is 60°.`, [], [{ a: A, b: Q, on: 1.9 }]); return { steps, line: [A, Q] }; }
    const s = r * 0.8, F = far(A, circles(P, s, Q, s));
    st('From the two cuts, with one width, draw two arcs that cross.', [arc(P, s, F), arc(Q, s, F)], [], [F]); st(`Join ${n[0]} to the crossing. Half of 60° is 30°.`, [], [{ a: A, b: F, on: 1.35 }]); return { steps, line: [A, F] };
  }
  if (c === 'a90' || c === 'a45') {
    const [A, B] = p, d = dist(A, B); if (d < 1e-9) return no('The two points are at the same place.');
    const r = d * 0.36, u = mul(sub(B, A), 1 / d), P = add(A, mul(u, r)), Q = sub(A, mul(u, r)), s = r * 1.6, R = left(circles(Q, s, P, s));
    st(`Make ${n[1]}${n[0]} longer past ${n[0]}. Compasses on ${n[0]}: cut the line on both sides.`, [arc(A, r, P), arc(A, r, Q)], [{ a: A, b: sub(A, mul(u, r * 1.35)) }], [P, Q]);
    st('Open wider. From each cut draw an arc, so the two cross.', [arc(P, s, R), arc(Q, s, R)], [], [R]);
    if (c === 'a90') { st(`Join ${n[0]} to the crossing. The angle is 90°.`, [], [{ a: A, b: R, on: 1.2 }]); return { steps, line: [A, R] }; }
    const T = add(A, mul(sub(R, A), r / dist(A, R))), F = far(A, circles(P, r, T, r));
    st(`Join ${n[0]} to the crossing: 90°. With the first width, cut this line from ${n[0]}.`, [arc(A, r, T)], [{ a: A, b: R, on: 1.1 }], [T]);
    st('From that cut and the first one, with one width, draw two arcs that cross.', [arc(P, r, F), arc(T, r, F)], [], [F]); st(`Join ${n[0]} to the crossing. Half of 90° is 45°.`, [], [{ a: A, b: F, on: 1.35 }]); return { steps, line: [A, F] };
  }
  if (c === 'drop') {
    const [P, A, B] = p, d = dist(A, B); if (d < 1e-9) return no('The two points are at the same place.');
    const u = mul(sub(B, A), 1 / d), t = dot(sub(P, A), u), foot = add(A, mul(u, t)), h = dist(P, foot); if (h < 1e-6 * d) return no(`${n[0]} is on the line already. Make a 90° angle there instead.`);
    const r = Math.max(h * 1.25, Math.hypot(h, d * 0.16)), [C, D] = onLine(A, B, P, r), s = dist(C, D) * 0.68, Q = far(P, circles(C, s, D, s)), w = dist(C, D) / 2, ends = [[t - w, C], [t + w, D]].filter(([x]) => x < 0 || x > d);
    st(`Compasses on ${n[0]}. Draw an arc that cuts ${n[1]}${n[2]} twice.` + (ends.length ? ' Make the line longer where it is needed.' : ''), [arc(P, r, C), arc(P, r, D)], ends.map(([x, q]) => ({ a: x < 0 ? A : B, b: q })), [C, D]);
    st('From each cut, with one width, draw two arcs that cross on the other side.', [arc(C, s, Q), arc(D, s, Q)], [], [Q]);
    st(`Join ${n[0]} to the crossing. It meets ${n[1]}${n[2]} at 90°.`, [], [{ a: P, b: Q }], [foot]); return { steps, line: [P, Q], foot };
  }
  if (c === 'para') {
    const [P, A, B] = p, d = dist(A, B); if (d < 1e-9) return no('The two points are at the same place.');
    const h = Math.abs(det(sub(B, A), sub(P, A))) / d; if (h < 1e-6 * d) return no(`${n[0]} is on the line already.`);
    /* a rhombus: from A along the line and up to P are the same width. The start is the end of the line nearer to P's far side, so it leans well */
    const near = dist(P, A) <= dist(P, B), S = near ? A : B, E = near ? B : A, r = dist(P, S), u = mul(sub(E, S), 1 / d), R = add(S, mul(u, r)), T = add(P, mul(u, r)), s = near ? 0 : 1;
    st(`Open the compasses from ${n[1 + s]} to ${n[0]}. From ${n[1 + s]}, cut ${n[1]}${n[2]} with that width.`, [arc(S, r, P, R)], r > d ? [{ a: E, b: R }] : [], [R]);
    st(`Keep the same width. Draw an arc from ${n[0]} and one from the cut, so they cross.`, [arc(P, r, T), arc(R, r, T)], [], [T]);
    st(`Join ${n[0]} to the crossing. It is parallel to ${n[1]}${n[2]}.`, [], [{ a: P, b: T, on: 1.25 }]); return { steps, line: [P, T] };
  }
  const v = o.v, w = o.text || String(v); if (!(v > 0)) return no('Type the distance first.');
  if (c === 'round') { const [P] = p; st(`Open the compasses to ${w}. From ${n[0]}, draw the whole circle. Every point on it is ${w} from ${n[0]}.`, [{ c: P, r: v, at: [], full: true }]); return { steps, circle: [P, v] }; }
  const [A, B] = p, d = dist(A, B); if (d < 1e-9) return no('The two points are at the same place.');
  const u = mul(sub(B, A), v / d), m = [-u[1], u[0]], A1 = add(A, m), B1 = add(B, m), A2 = sub(A, m), B2 = sub(B, m), t = dir(A, B);
  st(`Open the compasses to ${w}. Draw half a circle round ${n[0]} and one round ${n[1]}.`, [{ c: A, r: v, at: [], from: t + 90, turn: 180 }, { c: B, r: v, at: [], from: t - 90, turn: 180 }]);
  st(`Join them on both sides. Every point on this track is ${w} from ${n[0]}${n[1]}.`, [], [{ a: A1, b: B1 }, { a: A2, b: B2 }]); return { steps, line: [A1, B1], other: [A2, B2] };
}
const far = (v, l) => l.slice().sort((a, b) => dist(b, v) - dist(a, v))[0];
function halve(V, A, B, r) { const D = add(V, mul(sub(A, V), r / dist(A, V))), E = add(V, mul(sub(B, V), r / dist(B, V))), s = Math.max(r * 0.8, dist(D, E) * 0.66); let F = far(V, circles(D, s, E, s)); return { D, E, s, F }; }
function name(st, v, a, b, V, r, h) {
  st(`Compasses on ${v}. Draw an arc that cuts ${a} and ${b}.`, [{ c: V, r, at: [h.D, h.E] }], [], [h.D, h.E]);
  st('From each cut, with one width, draw two arcs that cross.', [{ c: h.D, r: h.s, at: [h.F] }, { c: h.E, r: h.s, at: [h.F] }], [], [h.F]);
}
/* how much of an arc is drawn: past every point it must meet by a little, never more than it needs (degrees, anticlockwise) */
export const SPARE = 13;
export function sweep(a) {
  if (a.full) return { from: 0, turn: 360 }; if (a.turn) return { from: norm(a.from), turn: a.turn };
  const t = a.at.map(q => dir(a.c, q)); if (t.length === 1) return { from: norm(t[0] - SPARE), turn: 2 * SPARE };
  const s = ((t[1] - t[0] + 540) % 360) - 180; return { from: norm((s >= 0 ? t[0] : t[1]) - SPARE), turn: Math.abs(s) + 2 * SPARE };
}
