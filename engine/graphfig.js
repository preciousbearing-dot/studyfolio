/* A graph on the page (spec tools.md DIA-04): a table of values he fills, axes and a scale of his choice on graph paper, the points
   he plots, and how he joins them. No drawing here (graphdraw.js) and no keys (src/js/graphs.js); the sums are graph.js.
   { kind: 'graph', xn: 'x', xs: [texts], rows: [{ n: name, v: [texts], p: [[x, y]], j: '' | 'line' | 'curve' | 'dots' }],
     ax: [[min, max, step], [min, max, step]], eq: [equations typed for the Plot button], size: 's' | 'm' | 'l', lines }
   The app never writes in the table and never plots a point of it for him. Parts have ids: x2 a value of x, v0_2 a value of row 0,
   nx and n0 the names, p0_3 a plotted point of row 0, e1 an equation. */
import * as G from './graph.js';
import { worth } from './value.js';
import { mathify } from './mathify.js';

export const PITCH = 32, RULE = 30.8, W = 518, COLS = 26, ROWS = 6, EQS = 4, POINTS = 40, SQUARES = 14, TALL = 24;
export const SIZE = { s: 38, m: 50, l: 64 };
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), fin = Number.isFinite, up = i => +i;

/* ---------- what is written ---------- */
const CELL = /^[\d.+−×÷/√()²π]{1,9}$/, SEEN = new Map();
/* a value of the table: −3, 0.5, 1/2, √3. { n } or { why, unfinished } */
export function cell(t) {
  if (!t) return { why: 'A number', unfinished: true }; let r = SEEN.get(t); if (r) return r;
  if (!CELL.test(t)) r = { why: t.length > 9 ? 'Up to 9 signs' : 'A number, such as −3, 0.5 or 1/2' };
  else { const v = worth(t); r = v.why ? v : !fin(v.v.n) || Math.abs(v.v.n) > 1e7 ? { why: 'That is too big for the paper' } : { n: +v.v.n.toPrecision(12) || 0 }; }
  if (SEEN.size > 3000) SEEN.clear(); SEEN.set(t, r); return r;
}
export const num = t => (t ? cell(t).n : undefined);
export const NAME_MAX = 14, EQ_MAX = 40, TEXT = /^[\p{L}\d .,+−×÷/=()√²³^πθ°′|]*$/u;
/* typed text as writing: x², 1/2 and √( ) as the notebook has them; nodes without ids */
export function rowOf(t) { const s = String(t).replace(/²/g, '^2').replace(/³/g, '^3').trim(); return mathify(s) || [...s].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'math' })); }
const EQN = new Map(); let EQ = null;
/* the equations' reader, fetched the first time one is needed; until then a page draws the graph without them */
export const eqReady = () => !!EQ, needEq = () => import('./equation.js').then(m => { EQ = m.equation; });
/* a typed equation: { at } or { up }, or { error, unfinished } */
export function eqn(t) { let r = EQN.get(t); if (!r) { r = !TEXT.test(t) || t.length > EQ_MAX ? { error: 'Up to 40 letters, numbers and signs' } : !EQ ? null : EQ(rowOf(t)); if (!r) return { error: 'Not ready yet' }; if (EQN.size > 200) EQN.clear(); EQN.set(t, r); } return r; }
export const show = n => { const a = Math.abs(n), t = a && (a < 1e-4 || a > 1e7) ? n.toPrecision(3) : String(+n.toFixed(Math.max(0, Math.min(6, 4 - Math.floor(Math.log10(a || 1)))))); return (t === '-0' ? '0' : t).replace('-', '−'); };
/* read off a drawn graph: to a tenth of its small square, no finer than paper can tell */
export const read = (n, step) => { const d = Math.max(0, Math.min(6, 2 - Math.floor(Math.log10(step) + 1e-9))), t = String(+n.toFixed(d)); return (t === '-0' ? '0' : t).replace('-', '−'); };

/* ---------- axes ---------- */
/* what stops these three numbers being an axis, or null */
export function axisWhy(min, max, step) {
  if (![min, max, step].every(fin)) return 'Type a number'; if (!(step > 0)) return 'One square stands for more than 0'; if (!(max > min)) return `It must end above ${show(min)}`;
  const n = Math.ceil(max / step - 1e-9) - Math.floor(min / step + 1e-9); return n > SQUARES ? `That needs ${n > 9999 ? 'far too many' : n} squares; ${SQUARES} is the most. Let one square stand for more` : step < 1e-4 || Math.max(Math.abs(min), Math.abs(max)) > 1e7 ? 'That is outside what the paper can show' : null;
}
/* an axis ends on whole squares */
export const whole = (min, max, step) => [Math.floor(min / step + 1e-9), Math.ceil(max / step - 1e-9)].map(k => +(k * step).toPrecision(12)).concat(step);
export const squares = a => Math.round((a[1] - a[0]) / a[2]);
/* the scale a book would take: his own spacing of x when it is even and fits */
function spaced(v) {
  const s = [...new Set(v)].sort((a, b) => a - b); if (s.length < 3) return null; const d = +(s[1] - s[0]).toPrecision(10); if (s.some((x, i) => i && Math.abs(x - s[i - 1] - d) > d * 1e-6)) return null; let [a, b] = [Math.min(0, s[0]), Math.max(0, s[s.length - 1])]; if (axisWhy(a, b, d)) [a, b] = [s[0], s[s.length - 1]];
  return axisWhy(a, b, d) || Math.abs(a / d - Math.round(a / d)) > 1e-6 ? null : whole(a, b, d);
}
/* which rows are graphs: those he has plotted, or the last one */
export const graphs = f => { const l = f.rows.map((r, i) => i).filter(i => f.rows[i].p.length); return l.length ? [...new Set([...l, f.rows.length - 1])] : [f.rows.length - 1]; };
export function fitted(f) {
  const x = f.xs.map(num).filter(fin), y = graphs(f).flatMap(r => { const c = pairs(f, r).length > 3 && G.smooth(pairs(f, r).map(q => [q[0], q[1]])); return f.rows[r].v.map(num).filter(fin).concat(c ? G.turns(c).map(t => +t.y.toPrecision(9)) : []); }),      /* room for the curve where it turns between two values */
    P = f.rows.flatMap(r => r.p), s = (v, n) => { const a = G.scaleFor(v, n); return [a.min, a.max, a.step]; };
  const X = x.concat(P.map(p => p[0])), Y = y.concat(P.map(p => p[1])); return [X.length ? (P.every(p => x.some(v => v === p[0])) && spaced(x)) || s(X, 10) : f.ax[0], Y.length ? s(Y, 10) : f.ax[1]];
}
const inside = (a, v) => v >= a[0] - a[2] * 1e-6 && v <= a[1] + a[2] * 1e-6;
/* a value of the table the paper does not reach: ['x' or 'y', the value] */
export function outside(f) { for (const x of f.xs) { const v = num(x); if (fin(v) && !inside(f.ax[0], v)) return ['x', v]; } for (const r of graphs(f)) for (const t of f.rows[r].v) { const v = num(t); if (fin(v) && !inside(f.ax[1], v)) return ['y', v]; } return null; }

/* ---------- plotting ---------- */
/* the table's own points of a row: [x, y, column] */
export const pairs = (f, r) => f.xs.flatMap((t, i) => { const x = num(t), y = num(f.rows[r].v[i]); return fin(x) && fin(y) ? [[x, y, i]] : []; });
const small = (f, k) => f.ax[k][2] / 10, close = (f, p, q, z = 0.5) => Math.abs(p[0] - q[0]) <= small(f, 0) * z + 1e-9 && Math.abs(p[1] - q[1]) <= small(f, 1) * z + 1e-9;
export const pairOf = (f, r, p, z) => pairs(f, r).filter(q => close(f, p, q, z)).sort((a, b) => Math.abs(a[0] - p[0]) + Math.abs(a[1] - p[1]) - Math.abs(b[0] - p[0]) - Math.abs(b[1] - p[1]))[0] || null;
export const left = (f, r) => pairs(f, r).filter(q => !f.rows[r].p.some(p => close(f, p, q)));
/* where a finger's place goes: a corner of the small squares, or the table's own point when he is within a small square of it, since
   a value such as 1.25 may lie between the lines */
export function snap(f, r, p, free) {
  const q = !free && pairOf(f, r, p, 0.8); if (q) return [q[0], q[1]];
  return [0, 1].map(k => { const [a, b, s] = f.ax[k], v = Math.round(p[k] / s * 10) * s / 10; return +Math.max(a, Math.min(b, v)).toPrecision(12); });
}
/* one small square along; it stops at the table's point on the way, once */
export function nudge(f, r, p, dx, dy) { const n = [0, 1].map(k => { const d = k ? dy : dx, s = small(f, k), at = p[k] / s; return d ? (d > 0 ? Math.floor(at + 1e-6) + 1 : Math.ceil(at - 1e-6) - 1) * s : p[k]; }), q = pairOf(f, r, n, 0.45); return q && !close(f, p, q, 0.45) ? [q[0], q[1]] : [0, 1].map(k => +Math.max(f.ax[k][0], Math.min(f.ax[k][1], n[k])).toPrecision(12)); }
const on = (f, r, o) => ({ ...f, rows: f.rows.map((q, i) => (i === r ? { ...q, ...o } : q)) });
export function addPoint(f, r, p) { const R = f.rows[r]; if (R.p.length >= POINTS) return null; const have = R.p.findIndex(q => q[0] === p[0] && q[1] === p[1]); return have >= 0 ? { f, i: have } : { f: clean(on(f, r, { p: [...R.p, p] })), i: R.p.length }; }
export const movePoint = (f, r, i, p) => clean(on(f, r, { p: f.rows[r].p.map((q, k) => (k === i ? p : q)) }));
export const dropPoint = (f, r, i) => { const p = f.rows[r].p.filter((_, k) => k !== i); return clean(on(f, r, { p, ...(p.length < 2 ? { j: '' } : {}) })); };
/* why these points cannot be joined that way, or null */
export function joinWhy(f, r, j) { const p = f.rows[r].p; if (p.length < 2) return 'Plot two points or more first'; if (j === 'line') return G.bestFit(p) ? null : 'Those points are straight above each other'; return G.inOrder(p) ? null : 'Two of the points have the same x. Take one away first'; }
export const join = (f, r, j) => clean(on(f, r, { j }));
/* do his points lie on one straight line, as near as the paper shows? */
export function straight(f, r) { const p = f.rows[r].p, b = G.bestFit(p); return !!b && p.every(q => Math.abs(b.m * q[0] + b.c - q[1]) <= small(f, 1) * 0.5 + 1e-9); }

/* ---------- the graphs that are drawn ---------- */
/* { id: 'r0' or 'e1', name, runs: lists of pieces (graph.js) } or, straight up, { up: x } */
const RUNS = new Map();
export function curves(f) {
  const o = [], [X, Y] = f.ax;
  f.rows.forEach((R, r) => { if (!R.j || joinWhy(f, r, R.j)) return; let c; if (R.j === 'line') { const b = G.bestFit(R.p), y = x => b.m * x + b.c; c = G.straight([[X[0], y(X[0])], [X[1], y(X[1])]]); } else c = (R.j === 'curve' ? G.smooth : G.straight)(R.p); if (c) o.push({ id: 'r' + r, name: R.n, runs: [c] }); });
  f.eq.forEach((t, i) => { const key = JSON.stringify([t, X, Y]); let v = RUNS.get(key); if (!v) { const e = eqn(t); if (e.error) return; v = e.up !== undefined ? { up: e.up } : { runs: G.plot(e.at, X[0], X[1], Y[0], Y[1]).map(p => G.smooth(p)).filter(Boolean) }; if (RUNS.size > 60) RUNS.clear(); RUNS.set(key, v); } o.push({ id: 'e' + i, name: t, ...v }); });
  return o;
}
export const curveOf = (f, id) => curves(f).find(c => c.id === id);
export function valueAt(c, x) { for (const r of c.runs || []) { const y = G.yAt(r, x); if (y !== null) return y; } return null; }
export const ends = c => (c.runs && c.runs.length ? [c.runs[0][0].a, c.runs[c.runs.length - 1].slice(-1)[0].b] : null);
/* places worth reading, on the paper only: { roots, turns, meets: [[x, y]] , cut: where it crosses the y-axis } */
export function places(f, id) {
  const c = curveOf(f, id); if (!c || !c.runs) return null; const see = p => inside(f.ax[0], p[0]) && inside(f.ax[1], p[1]), all = fn => c.runs.flatMap(fn).filter(see);
  const meets = curves(f).filter(d => d.id !== id).flatMap(d => (d.up !== undefined ? [[d.up, valueAt(c, d.up)]].filter(p => p[1] !== null) : c.runs.flatMap(a => (d.runs || []).flatMap(b => G.meets(a, b))))).filter(see).sort((a, b) => a[0] - b[0]);
  const y0 = valueAt(c, 0), once = l => l.filter((p, i) => !i || Math.abs(p[0] - l[i - 1][0]) > f.ax[0][2] * 1e-3);
  return { roots: once(all(r => G.xAt(r, 0).map(x => [x, 0]))), turns: once(all(r => G.turns(r).map(t => [t.x, t.y, t.top]))), meets: once(meets), cut: y0 !== null && see([0, y0]) ? [[0, y0]] : [] };
}
/* the curve as lines to draw, cut off at the edge of the paper */
export function strokes(f, c) {
  const [X, Y] = f.ax, o = []; if (c.up !== undefined) return inside(X, c.up) ? [[[c.up, Y[0]], [c.up, Y[1]]]] : [];
  for (const run of c.runs) {
    const p = []; for (const s of run) { const flat = s.ma === s.mb && Math.abs((s.yb - s.ya) / (s.b - s.a) - s.ma) < 1e-9 * (1 + Math.abs(s.ma)), n = flat ? 1 : run.length > 60 ? 1 : 20; for (let i = p.length ? 1 : 0; i <= n; i++) { const x = s.a + (s.b - s.a) * i / n; p.push([x, G.yAt([s], x)]); } }
    let cur = []; const end = () => { if (cur.length > 1) o.push(cur); cur = []; };
    for (let i = 1; i < p.length; i++) { let [a, b] = [p[i - 1], p[i]], t0 = 0, t1 = 1; for (const k of [0, 1]) { const d = b[k] - a[k], [lo, hi] = k ? Y : X; for (const [q, e] of [[-d, a[k] - lo], [d, hi - a[k]]]) { if (Math.abs(q) < 1e-15) { if (e < -1e-9) t1 = -1; } else if (q < 0) t0 = Math.max(t0, e / q); else t1 = Math.min(t1, e / q); } } if (t0 >= t1) { end(); continue; } const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (!cur.length || t0 > 0) { end(); cur.push(at(t0)); } cur.push(at(t1)); if (t1 < 1) end(); } end();
  }
  return o;
}

/* ---------- the table's boxes, and what he may do to it ---------- */
export const rowsN = f => f.rows.length + 1;
export function at(id) { let m; if (id === 'nx') return { t: 'name', r: -1 }; if ((m = /^x(\d+)$/.exec(id || ''))) return { t: 'x', i: up(m[1]) }; if ((m = /^n(\d)$/.exec(id || ''))) return { t: 'name', r: up(m[1]) }; if ((m = /^v(\d)_(\d+)$/.exec(id || ''))) return { t: 'v', r: up(m[1]), i: up(m[2]) }; if ((m = /^p(\d)_(\d+)$/.exec(id || ''))) return { t: 'p', r: up(m[1]), i: up(m[2]) }; if ((m = /^e(\d)$/.exec(id || ''))) return { t: 'e', i: up(m[1]) }; return null; }
export function has(f, id) { const a = at(id); return !!a && (a.t === 'x' ? a.i < f.xs.length : a.t === 'e' ? a.i < f.eq.length : a.r === -1 || a.r < f.rows.length && (a.t === 'name' || a.i < (a.t === 'v' ? f.xs : f.rows[a.r].p).length)); }
export function textAt(f, id) { const a = at(id); return a.t === 'x' ? f.xs[a.i] : a.t === 'v' ? f.rows[a.r].v[a.i] : a.t === 'name' ? (a.r < 0 ? f.xn : f.rows[a.r].n) : a.t === 'e' ? f.eq[a.i] : ''; }
export function setText(f, id, t) {
  const a = at(id), put = l => l.map((v, i) => (i === a.i ? t : v)); return clean(a.t === 'x' ? { ...f, xs: put(f.xs) } : a.t === 'v' ? on(f, a.r, { v: put(f.rows[a.r].v) }) : a.t === 'name' ? (a.r < 0 ? { ...f, xn: t } : on(f, a.r, { n: t })) : { ...f, eq: put(f.eq) });
}
export const addCol = f => (f.xs.length >= COLS ? null : clean({ ...f, xs: [...f.xs, ''], rows: f.rows.map(r => ({ ...r, v: [...r.v, ''] })) }));
export const dropCol = (f, i) => (f.xs.length < 2 ? null : clean({ ...f, xs: f.xs.filter((_, k) => k !== i), rows: f.rows.map(r => ({ ...r, v: r.v.filter((_, k) => k !== i) })) }));
/* empty columns at the end go when he is done with the values of x */
export function trimmed(f) { let n = f.xs.length; while (n > 2 && !f.xs[n - 1] && f.rows.every(r => !r.v[n - 1])) n--; return n === f.xs.length ? f : clean({ ...f, xs: f.xs.slice(0, n), rows: f.rows.map(r => ({ ...r, v: r.v.slice(0, n) })) }); }
export function addRow(f, r = f.rows.length) { if (f.rows.length >= ROWS) return null; const rows = f.rows.slice(); rows.splice(r, 0, { n: r === f.rows.length ? 'y' + (f.rows.some(q => q.n === 'y') ? '′' : '') : '', v: f.xs.map(() => ''), p: [], j: '' }); return clean({ ...f, rows }); }
export const dropRow = (f, r) => (f.rows.length < 2 ? null : clean({ ...f, rows: f.rows.filter((_, i) => i !== r) }));
export const addEq = (f, t) => (f.eq.length >= EQS || eqn(t).error ? null : clean({ ...f, eq: [...f.eq, t] }));
export const dropEq = (f, i) => clean({ ...f, eq: f.eq.filter((_, k) => k !== i) });
/* the next value of x when those before it go up evenly: offered, never put in by itself */
export function carryOn(f, i) { if (i < 2 || f.xs[i]) return null; const a = num(f.xs[i - 2]), b = num(f.xs[i - 1]); if (!fin(a) || !fin(b) || a === b || i > 2 && !(Math.abs(b - 2 * a + num(f.xs[i - 3])) < Math.abs(b - a) * 1e-6)) return null; const t = show(+(2 * b - a).toPrecision(10)); return cell(t).n === undefined ? null : t; }
export const blank = f => !f.xs.some(Boolean) && !f.eq.length && f.rows.every(r => !r.p.length && !r.v.some(Boolean));

/* ---------- sizes: all of them from what is in the graph, so the lines it takes on the page never depend on the phone ---------- */
const wide = t => 10 * [...String(t)].length, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CACHE = new WeakMap();
export function dims(f) {
  let d = CACHE.get(f); if (d) return d;
  const nameW = clamp(18 + Math.max(wide(f.xn), ...f.rows.map(r => wide(r.n.replace(/[\^()]/g, '')))), 40, 170), cw = clamp(12 + Math.max(...f.xs.concat(...f.rows.map(r => r.v)).map(wide)), 38, 104), per = Math.max(1, Math.floor((W - 2 - nameW) / cw)), bands = Math.ceil(f.xs.length / per), n = rowsN(f), tall = (bands * (n + 1) - 1) * PITCH;
  const [X, Y] = f.ax, nx = squares(X), ny = squares(Y), ox = clamp(-X[0] / X[2], 0, nx), oy = clamp(-Y[0] / Y[2], 0, ny), lw = Math.max(...G.ticks({ min: Y[0], max: Y[1], step: Y[2] }).map(v => wide(show(v)))) + 8;
  const R = 26, T = 28, top = RULE + tall + 10, cap = Math.min(SIZE[f.size], (TALL * PITCH - T - 30) / ny); let u = Math.min(cap, (W - R - 14) / nx); u = Math.min(cap, (W - R - Math.max(14, lw - ox * u)) / nx); u = Math.floor(u * 10) / 10;
  const L = Math.max(14, Math.ceil(lw - ox * u)), B = Math.max(8, 28 - oy * u), x0 = L, y0 = top + T + ny * u, h = y0 + B;
  d = { nameW, cw, per, bands, n, u, nx, ny, x0, y0, x1: x0 + nx * u, y1: y0 - ny * u, ax: x0 + ox * u, ay: y0 - oy * u, lines: Math.ceil((h + 2) / PITCH), top };
  d.h = d.lines * PITCH; d.to = p => [x0 + (p[0] - X[0]) / X[2] * u, y0 - (p[1] - Y[0]) / Y[2] * u]; d.from = q => [X[0] + (q[0] - x0) / u * X[2], Y[0] + (y0 - q[1]) / u * Y[2]];
  /* boxes of the table: [id, x, y, w] , the line each is written on at y */
  d.cells = []; for (let b = 0; b < bands; b++) { const y = RULE + b * (n + 1) * PITCH; for (let r = -1; r < f.rows.length; r++) { const Yr = y + (r + 2) * PITCH; d.cells.push([r < 0 ? 'nx' : 'n' + r, 1, Yr, nameW]); for (let i = b * per; i < Math.min(f.xs.length, (b + 1) * per); i++) d.cells.push([r < 0 ? 'x' + i : `v${r}_${i}`, 1 + nameW + (i - b * per) * cw, Yr, cw]); } }
  CACHE.set(f, d); return d;
}
export const onPaper = (f, x, y, m = 0) => { const d = dims(f); return x >= d.x0 - m && x <= d.x1 + m && y >= d.y1 - m && y <= d.y0 + m; };
/* what is under a finger: a box of the table, a plotted point, or null */
export function hit(f, x, y, tol = 14) {
  const d = dims(f); if (y < d.top - 2) { const c = d.cells.find(q => x >= q[1] && x < q[1] + q[3] && y > q[2] - PITCH && y <= q[2]); return c ? c[0] : null; }
  let best = null, far = tol; f.rows.forEach((R, r) => R.p.forEach((p, i) => { if (!inside(f.ax[0], p[0]) || !inside(f.ax[1], p[1])) return; const q = d.to(p), z = Math.hypot(q[0] - x, q[1] - y); if (z < far) { far = z; best = `p${r}_${i}`; } })); return best;
}
/* the graph drawn nearest a finger: { id, x } */
export function near(f, x, y, tol = 22) { const d = dims(f); let best = null, far = tol; for (const c of curves(f)) if (c.runs) for (const s of strokes(f, c)) for (let i = 1; i < s.length; i++) { const a = d.to(s[i - 1]), b = d.to(s[i]), dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), z = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (z < far) { far = z; best = { id: c.id, x: s[i - 1][0] + (s[i][0] - s[i - 1][0]) * t }; } } return best; }

/* ---------- making and checking ---------- */
export const make = (o = {}) => clean({ kind: 'graph', xs: Array(5).fill(''), rows: [{ n: 'y', v: Array(5).fill(''), p: [], j: '' }], size: o.size || 'm' });
export function clean(x) {
  if (!obj(x) || x.kind !== 'graph') return null; const txt = (t, n, d) => (typeof t === 'string' && t.length <= n && TEXT.test(t) ? t : d), val = t => (typeof t === 'string' && num(t) !== undefined ? t : '');
  const f = { kind: 'graph', xn: txt(x.xn, NAME_MAX, 'x'), xs: (Array.isArray(x.xs) && x.xs.length ? x.xs.slice(0, COLS) : ['']).map(val) };
  f.rows = (Array.isArray(x.rows) ? x.rows : []).filter(obj).slice(0, ROWS).map(r => { const p = (Array.isArray(r.p) ? r.p : []).filter(q => Array.isArray(q) && q.length === 2 && q.every(v => fin(v) && Math.abs(v) <= 1e7)).slice(0, POINTS).map(q => q.map(v => +v.toPrecision(12) || 0)); return { n: txt(r.n, NAME_MAX, ''), v: f.xs.map((_, i) => val(Array.isArray(r.v) ? r.v[i] : '')), p, j: p.length > 1 && ['line', 'curve', 'dots'].includes(r.j) ? r.j : '' }; });
  if (!f.rows.length) f.rows = [{ n: 'y', v: f.xs.map(() => ''), p: [], j: '' }];
  f.ax = [[-5, 5, 1], [-5, 5, 1]].map((d, k) => { const a = Array.isArray(x.ax) && x.ax[k]; return Array.isArray(a) && a.length === 3 && !axisWhy(...a) ? whole(...a) : d; });
  f.eq = (Array.isArray(x.eq) ? x.eq : []).filter(t => typeof t === 'string' && t.trim() && t.length <= EQ_MAX && TEXT.test(t)).slice(0, EQS); f.size = typeof x.size === 'string' && Object.hasOwn(SIZE, x.size) ? x.size : 'm'; f.lines = dims(f).lines; return f;
}

/* ---------- in words ---------- */
const JOINED = { line: 'a straight line', curve: 'a smooth curve', dots: 'straight lines from point to point' };
export function write(f) {
  const l = r => r.filter(Boolean).join(', '), pt = p => `(${show(p[0])}, ${show(p[1])})`, axis = (n, a) => `${n} from ${show(a[0])} to ${show(a[1])}, one square to ${show(a[2])}`, o = ['Graph'];
  if (f.xs.some(Boolean)) o.push(`${f.xn || 'x'}: ${l(f.xs)}`); for (const r of f.rows) { if (r.v.some(Boolean)) o.push(`${r.n || 'row'}: ${f.xs.map((_, i) => r.v[i] || '?').join(', ')}`); }
  o.push(axis(f.xn || 'x', f.ax[0]), axis('y', f.ax[1])); for (const r of f.rows) if (r.p.length) o.push(`${r.n || 'Points'} plotted at ${r.p.map(pt).join(' ')}${r.j ? ', joined by ' + JOINED[r.j] : ''}`); for (const e of f.eq) o.push(e + ' plotted'); return o.join('. ') + '.';
}
/* the one line above the keys when nothing is lit: what comes next */
export function say(f, r = f.rows.length - 1) {
  const all = pairs(f, r), wait = left(f, r), out = outside(f), n = f.rows[r].n || 'y'; if (blank(f)) return { text: 'Touch the table and type the values of x.' };
  if (out) return { text: `${out[0] === 'x' ? f.xn || 'x' : n} goes to ${show(out[1])}, off the paper.`, fit: true };
  if (f.rows[r].j) return { text: 'Touch the graph to read it.' };
  if (!all.length) return f.eq.length ? { text: 'Touch the graph to read it.' } : f.rows[r].p.length ? { text: `${f.rows[r].p.length} plotted. Join them when you are ready.`, join: f.rows[r].p.length > 1 } : { text: `Fill in ${n}, then touch the paper to plot.` };
  if (wait.length === all.length) return { text: `Touch the paper to plot (${show(all[0][0])}, ${show(all[0][1])}).` }; if (wait.length) return { text: `${all.length - wait.length} of ${all.length} plotted. Next (${show(wait[0][0])}, ${show(wait[0][1])}).` };
  return all.length > 1 ? { text: f.rows[r].p.length > all.length ? 'All plotted, and one more that is not in the table.' : `All ${all.length} plotted. Now join them.`, join: true } : { text: 'Plotted.' };
}
