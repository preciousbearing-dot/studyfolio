/* Where everything in a figure stands (spec tools.md FIG-01, FIG-05, LAB-03): from the figure worked out (figure.js solve) to lines,
   arcs, marks and labels in page units, inside a frame of whole lines whose base is a blue line. No drawing here (figdraw.js).
   Labels: each tries a list of places, nearest and most usual first, and takes the first where it touches no line, mark or other
   label; when there is none it stands in the nearest clear place, joined to its part by a thin line. */
import * as F from './figure.js';
import { sweep } from './construct.js';
import { bearing, step, write } from './bearing.js';

/* how far from the wall the whole height stands, with an eye above the ground */
const DIM = 30, SIDE = 72;
export const PITCH = 32, RULE = 30.8, MIN = 24;
const RAD = Math.PI / 180, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mid = (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const unit = (a, b) => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
export const frameOf = (f, room = 518) => { const n = F.linesOf(f); return { w: f.w ? Math.min(f.w, Math.max(100, room)) : Math.min(518, Math.max(140, room), Math.max(200, 44 * n)), h: PITCH * n, base: RULE + PITCH * (n - 2) }; };

/* a line piece and a box (centre, half sizes) touch */
function cuts(l, cx, cy, hw, hh) {
  const x1 = l[0] - cx, y1 = l[1] - cy, x2 = l[2] - cx, y2 = l[3] - cy;
  if (x1 > hw && x2 > hw || x1 < -hw && x2 < -hw || y1 > hh && y2 > hh || y1 < -hh && y2 < -hh) return false;
  if (Math.abs(x1) <= hw && Math.abs(y1) <= hh || Math.abs(x2) <= hw && Math.abs(y2) <= hh) return true;
  /* neither end is in the box: it passes through when the box's corners are not all on one side of it */
  const dx = x2 - x1, dy = y2 - y1; return Math.abs(dx * y1 - dy * x1) <= Math.abs(dx) * hh + Math.abs(dy) * hw;
}
const over = (a, b, pad) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + pad;
/* how far a box's edge is from its middle in a direction */
const reach = (w, h, [x, y]) => Math.min(Math.abs(x) > 1e-9 ? w / 2 / Math.abs(x) : Infinity, Math.abs(y) > 1e-9 ? h / 2 / Math.abs(y) : Infinity);

/* every construction as drawn on points P (y up): only the steps he has done, or all of them, so its room is there from the first */
function consOn(f, s, P, all) {
  return (f.cons || []).map(c => { const q = F.consSteps(f, s, c, P); return { c, arcs: [], lines: [], pts: [], ...(q.steps.length ? { arcs: q.steps.slice(0, all ? 99 : c.at).flatMap(t => t.arcs), lines: q.steps.slice(0, all ? 99 : c.at).flatMap((t, i, l) => t.lines.map(e => ({ ...e, end: i === q.steps.length - 1 && l.length === q.steps.length }))), pts: q.steps.slice(0, all ? 99 : c.at).flatMap(t => t.pts) } : {}) }; });
}
const tip = l => (l.on ? [l.a[0] + (l.b[0] - l.a[0]) * l.on, l.a[1] + (l.b[1] - l.a[1]) * l.on] : l.b);
const along = (a, n = 12) => { const w = sweep(a); return Array.from({ length: n + 1 }, (_, i) => { const t = (w.from + w.turn * i / n) * RAD; return [a.c[0] + a.r * Math.cos(t), a.c[1] + a.r * Math.sin(t)]; }); };
const setReach = (f, P) => F.setOn(f, P).flatMap(m => (m.a ? [m.a, m.b] : along({ ...m, full: false }, 16)));
const reachOf = (f, s, P) => setReach(f, P).concat(f.cons ? consOn(f, s, P, true).flatMap(q => [...q.arcs.flatMap(a => along(a)), ...q.lines.flatMap(l => [l.a, tip(l)])]) : []);

/* a path of bearings: room above for the north lines (NORTH long, their N on top); a leg too short to touch is drawn longer */
const NORTH = 40, POLE = 32;             /* the other three poles, when he wants all four (DIA-08) */
function fittedPath(f, s, fr, fs, shrink) {
  const ids = F.base(f).pts, low = f.pole ? POLE + fs * 0.5 : 0, mx = Math.min(fr.w * 0.2, Math.max(fs * 2.5, f.pole ? POLE + 24 : 0)) + shrink * 14, W = Math.max(40, fr.w - 2 * mx), H = Math.max(30, fr.base - NORTH - low - fs * 1.1 - shrink * 6); let P = { ...s.pts }, k, nts = false;
  const box = () => { const L = Object.values(P).concat(f.set ? setReach(f, P) : []), X = L.map(p => p[0]), Y = L.map(p => p[1]); return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; }, scale = () => { const [a, b, c, d] = box(), z = Math.min(W / Math.max(1e-9, b - a), H / Math.max(1e-9, d - c)); return z < 1e8 ? z : 1; };
  k = scale(); for (let i = 0; i < 8; i++) {
    let small = false; const q = { p0: [0, 0] }; for (let j = 0; j + 1 < ids.length; j++) { const a = s.pts[ids[j]], c = s.pts[ids[j + 1]], l = dist(a, c); let w = dist(P[ids[j]], P[ids[j + 1]]); if (w * k < MIN - 0.5) { small = nts = true; w = (MIN + 1) / k; } const u = l > 0 ? step(bearing(a, c)) : [1, 0]; q[ids[j + 1]] = [q[ids[j]][0] + u[0] * w, q[ids[j]][1] + u[1] * w]; }
    if (!small) break; P = q; F.derive(f, P); k = scale();
  }
  const [x0, x1, y0] = box(); return { P, k, ox: fr.w / 2 - (x0 + x1) / 2 * k, oy: fr.base - low + y0 * k, nts };
}
/* the shape scaled to its frame; a part that would be too small is drawn bigger and the figure says so (FIG-05) */
function fitted(f, s, fr, fs, shrink) {
  if (f.kind === 'bear') return fittedPath(f, s, fr, fs, shrink);
  const b = F.base(f), box = P => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; const take = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }; for (const p of Object.values(P)) take(...p); if (f.cons || f.set) for (const p of reachOf(f, s, P)) take(...p); for (const [o, e] of circles(f)) if (P[o] && P[e]) { const r = dist(P[o], P[e]); take(P[o][0] - r, P[o][1] - r); take(P[o][0] + r, P[o][1] + r); } if (f.kind === 'sect') for (const p of rim(s)) take(...p); return [x0, x1, y0, y1]; };
  const eye = f.eye && F.KINDS[f.kind].eye, mx = Math.min(fr.w * 0.2, fs * 2.5) + shrink * 14, W = Math.max(40, fr.w - 2 * mx - (eye ? SIDE : 0)), H = Math.max(30, fr.base - fs * 1.75 - shrink * 6);
  let P = { ...s.pts }, k, nts = false; const both = () => (s.other && !f.one ? { ...P, ...Object.fromEntries(Object.entries(s.other).map(([i, p]) => ['o' + i, p])) } : P);
  const scale = () => { const [x0, x1, y0, y1] = box(both()); return Math.min(W / Math.max(1e-9, x1 - x0), H / Math.max(1e-9, y1 - y0)); };
  k = scale(); const redo = () => { const q = {}; for (const id of b.pts) q[id] = P[id]; P = q; F.derive(f, P); if (f.turn) P = F.leaning(f, P); };
  const short = () => Object.entries(b.segs).filter(([id]) => !eye || !/^s[34]$/.test(id)).map(q => q[1]).find(([a, c]) => P[a] && P[c] && dist(P[a], P[c]) * k < MIN - 0.5);
  if (f.kind !== 'poly' && f.kind !== 'angle' && !circular(f)) {
    for (let i = 0; i < 6; i++) {
      if (f.turn) P = F.upright(f, P);                       /* a shape that leans is measured, and drawn bigger, standing up */
      const L = b.pts.map(p => P[p]), h = (Math.max(...L.map(p => p[1])) - Math.min(...L.map(p => p[1]))) * k, w = (Math.max(...L.map(p => p[0])) - Math.min(...L.map(p => p[0]))) * k, sg = short(); if (h >= MIN - 0.5 && w >= MIN - 0.5 && !sg) { if (f.turn) P = F.leaning(f, P); break; } nts = true;
      if (h < MIN - 0.5) for (const p of b.pts) P[p] = [P[p][0], P[p][1] * (MIN + 1) / Math.max(h, 1e-6)];
      else if (w < MIN - 0.5) for (const p of b.pts) P[p] = [P[p][0] * (MIN + 1) / Math.max(w, 1e-6), P[p][1]];
      else { const [a, c] = sg, d = unit(P[a], P[c]), g = (MIN + 2) / k - dist(P[a], P[c]), go = f.kind === 'para' || f.kind === 'rhom' ? (a === 'p0' ? [c, 'p2'] : ['p3', 'p0']) : [c]; if (f.kind === 'kite') { const top = a === 'p0' || c === 'p0'; P[top ? 'p0' : 'p2'] = [0, P[top ? 'p0' : 'p2'][1] + (top ? 1 : -1) * g * 1.5]; redo(); k = scale(); continue; } const m = (f.kind === 'tang' || f.kind === 'right') && c === 'p1' ? [a, [-d[0], -d[1]]] : null; for (const p of m ? [m[0]] : go) { const v = m ? m[1] : d; P[p] = [P[p][0] + v[0] * g, P[p][1] + v[1] * g]; } }
      redo(); k = scale();
    }
  }
  /* on a circle the arcs themselves are made roomier (DIA-03) */
  let turns = s.u; if (F.KINDS[f.kind].arc && s.u) for (let i = 0; i < 80; i++) { const at = Object.values(b.segs).findIndex(([a, c]) => dist(P[a], P[c]) * k < MIN - 0.5), v = at < 0 ? null : F.roomier(f.kind, turns, at); if (!v) break; turns = v; nts = true; P = F.stand(f.kind, turns, s.ring.R); F.derive(f, P); k = scale(); }
  /* someone's height beside a tower is far too small to see: it is drawn as tall as can be touched */
  if (eye) for (let i = 0; i < 6; i++) { const up = f.kind === 'elev', q = up ? 'p3' : 'p4'; if ((P.p0[1] - P[q][1]) * k >= MIN - 0.5) break; nts = true; const h = (MIN + 1) / k; P[q] = [P[q][0], P.p0[1] - h]; if (up) P.p4 = [P.p4[0], P.p1[1] - h]; k = scale(); }
  const [x0, x1, y0, y1] = box(both()), ox = fr.w / 2 - (eye ? (f.kind === 'elev' ? 1 : -1) * SIDE / 2 : 0) - (x0 + x1) / 2 * k, oy = fr.base + y0 * k; void y1;
  return { P, k, ox, oy, nts };
}
const circular = f => F.KINDS[f.kind].arc || f.kind === 'circle' || f.kind === 'diam' || f.kind === 'line';
/* the rim of a sector, as points (y up) */
const rim = (s, n = 24) => { const [x, y] = s.pts.p1, r = Math.hypot(x, y), t = Math.atan2(y, x); return Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(t + s.u[0] * RAD * i / n), r * Math.sin(t + s.u[0] * RAD * i / n)]); };
export const circles = f => F.parts(f).filter(p => p.t === 'circ').map(p => p.of);

/* o: { fs: the writing's size in page units, size(label): its [width, height], sel: the lit part, view: a scale to keep (while a finger drags),
        rest: values worked out ({ id: { nodes } }) }
   label: { id, kind: 'name' | 'val' | 'rest' | 'ask' | 'word', text or nodes } */
export function layout(f, s, o) {
  if (f.kind === 'ink') return drawing(f, o);
  let best = null, idle = 0;                     /* one value on a thin line is no reason to draw the shape smaller */
  for (let shrink = 0; shrink < 5 && idle < 2; shrink++) { const L = once(f, s, o, shrink); if (!best || L.out < best.out) { best = L; idle = 0; } else idle++; if (L.out < 1 || o.view) break; }
  return best;
}
function once(f, s, o, shrink) {
  const fr = frameOf(f, o.room), fs = o.fs, z = o.view ? { ...o.view, P: s.pts } : fitted(f, s, fr, fs, shrink), at = p => [z.ox + p[0] * z.k, z.oy - p[1] * z.k], V = {}, b = F.base(f), K = F.KINDS[f.kind], ps = F.parts(f);
  for (const id in z.P) V[id] = at(z.P[id]);
  const g = { ...fr, strokes: [], cons: [], k: z.k, ox: z.ox, oy: z.oy, nts: z.nts || !!(o.view && o.view.nts) || !!(f.free && Object.values(f.val).some(v => /\d/.test(v.t))), pts: V, lines: [], circles: [], arcs: [], squares: [], dots: [], ticks: [], arrows: [], labels: [], hits: [] }, dash = !s.done, wall = [];
  const line = (a, c, m = {}) => { g.lines.push({ a, b: c, ...m }); wall.push([...a, ...c]); };
  const say = (id, kind, x, places, anchor) => { want.push({ id, kind, ...x, places, anchor }); }, want = [], sel = o.sel, val = id => f.val[id] && f.val[id].t, draft = id => (sel === id && o.draft !== undefined && o.draft !== null ? o.draft : null);
  /* what a part's value reads as, or null */
  const words = p => { if (F.isBrg(p)) { const live = draft(p.id), t = live ?? (val(p.id) || ''), w = o.rest && o.rest[p.id]; return t ? { kind: 'val', text: live !== null ? F.valText(f, p.id, live, o.quad || '') : F.valText(f, p.id) } : sel === p.id ? { kind: 'ask', text: '?' } : w ? { kind: 'rest', text: (w.exact ? '' : '≈ ') + write(w.n, f.brg), exact: w.exact } : null; } const t = draft(p.id) ?? (val(p.id) || ''), u = f.val[p.id] && f.val[p.id].u, end = F.isNum(t) ? (p.t === 'ang' ? '°' : u ? ' ' + u : '') : '', text = F.shown(t, end); if (t) return t.includes('√') && !f.free ? { kind: 'val', text, nodes: F.nodesOf(end && F.loose(t) ? `(${t})` : t), exact: true, unit: end } : { kind: 'val', text }; if (sel === p.id) return { kind: 'ask', text: '?' }; const w = o.rest && o.rest[p.id]; return w ? { kind: 'rest', nodes: w.nodes, exact: w.exact, unit: p.t === 'ang' ? '°' : s.unit ? ' ' + s.unit : '' } : null; };

  if (s.apart) return apart(f, s, o, fr, g, words, wall, want);
  const mean = (() => { const l = b.pts.map(p => V[p]); return [l.reduce((t, p) => t + p[0], 0) / l.length, l.reduce((t, p) => t + p[1], 0) / l.length]; })();
  if (s.two && s.other && !f.one) for (const id in b.segs) { const [p, q] = b.segs[id].map(i => at(s.other[i])); if (dist(p, V[b.segs[id][0]]) > 1 || dist(q, V[b.segs[id][1]]) > 1) line(p, q, { ghost: true }); }
  /* circles, as many short lines for the labels to keep clear of */
  for (const p of ps) if (p.t === 'circ' && V[p.of[0]] && V[p.of[1]]) { const c = V[p.of[0]], r = dist(c, V[p.of[1]]); g.circles.push({ id: p.id, c, r, dash: dash && b.circ[p.id] }); for (let i = 0; i < 40; i++) wall.push([c[0] + r * Math.cos(i * Math.PI / 20), c[1] + r * Math.sin(i * Math.PI / 20), c[0] + r * Math.cos((i + 1) * Math.PI / 20), c[1] + r * Math.sin((i + 1) * Math.PI / 20)]); g.dots.push({ id: p.of[0], p: c }); }
  if (f.kind === 'sect' && V.p0 && V.p1) { const l = rim(s, 40).map(at); g.bow = { c: V.p0, r: dist(V.p0, V.p1), a: V.p1, b: V.p2, turn: s.u[0], dash }; l.forEach((p, i) => { if (i) wall.push([...l[i - 1], ...p]); }); g.dots.push({ id: 'p0', p: V.p0 }); }
  /* the tangent line itself: his values are never on it */
  if (K.ends) line(V['p' + K.ends[0]], V['p' + K.ends[1]], { dash });
  /* north at every point (DIA-01) */
  const N = {}; if (f.kind === 'bear') for (const id of b.pts) { const v = V[id], t = [v[0], v[1] - NORTH], n = 'n' + id.slice(1); N[n] = t; g.lines.push({ a: v, b: t, north: true }); g.arrows.push([[t[0] - 3.6, t[1] + 8], t, [t[0] + 3.6, t[1] + 8]]); wall.push([...v, ...t], [t[0] - 3.6, t[1] + 8, t[0] + 3.6, t[1] + 8]); want.push({ id: n, kind: 'word', text: 'N', pad: 7, opt: true, anchor: null, places: ([w, h]) => [[t[0], t[1] - h / 2 - 2.5], [t[0] + w / 2 + 6, t[1] + h / 2], [t[0] - w / 2 - 6, t[1] + h / 2]] }); }
  /* the whole cross of N, E, S and W (DIA-08): thinner than north itself, shorter where two points stand close; a letter that has no room is left out */
  const poles = []; if (f.pole && f.kind === 'bear') for (const id of b.pts) {
    const v = V[id], l = Math.max(16, Math.min(POLE, 0.44 * Math.min(...b.pts.filter(q => q !== id).map(q => dist(v, V[q])).filter(d => d > 1), 1e4)));
    for (const [t, x, y] of [['E', 1, 0], ['S', 0, 1], ['W', -1, 0]]) { const e = [v[0] + x * l, v[1] + y * l]; g.lines.push({ a: v, b: e, pole: true }); wall.push([...v, ...e]); poles.push({ id: t + id.slice(1), kind: 'word', text: t, pad: 4, opt: true, anchor: null, places: ([w, h]) => [0, 4, 9].flatMap(q => x ? [[e[0] + x * (w / 2 + 3 + q), e[1]], [e[0] + x * (w / 2 + 3 + q), e[1] - 5], [e[0] + x * (w / 2 + 3 + q), e[1] + 5]] : [[e[0], e[1] + h / 2 + 3 + q], [e[0] + 5, e[1] + h / 2 + 3 + q], [e[0] - 5, e[1] + h / 2 + 3 + q]]) }); }
  }
  const X = { ...V, ...N }, close = F.closing(f), eye = f.eye && K.eye;
  /* with an eye above the ground the whole height stands beside the wall, between two short marks (DIA-02) */
  const ends = p => { const l = p.of.map(i => V[i]); if (!eye || p.id !== eye.dim) return l; const x = V.p1[0] + (f.kind === 'elev' ? DIM : -DIM); return l.map(q => [x, q[1]]); };
  for (const p of ps) if (p.t === 'seg' && V[p.of[0]] && V[p.of[1]]) { const [a, c] = ends(p); if (eye && p.id === eye.dim) { line(a, c, { thin: true }); for (const q of [a, c]) line([q[0] - 5, q[1]], [q[0] + 5, q[1]], { thin: true }); } else line(a, c, { id: p.id, dash, ...(p.id === close && !words(p) || eye && f.kind === 'elev' && p.id === 's0' ? { faint: true } : {}) }); g.hits.push({ id: p.id, a, b: c }); }
  if (eye) { g.dots.push({ id: 'p0', p: V.p0 }); if (f.kind === 'elev') { line(V.p3, V.p4, { dash }); line(V.p4, V.p1, { dash }); } }
  if (K.level) { const [a, c] = K.level.map(i => V['p' + i]); line(a, c, { faint: true }); }
  for (const m of f.more) if (m.t === 'pt' && V[m.id]) {
    const p = V[m.id]; if (['mid', 'on', 'tan', 'cross'].includes(m.by[0])) g.dots.push({ id: m.id, p });
    if (m.by[0] === 'foot' || m.by[0] === 'cross') for (const [x, y] of m.by[0] === 'foot' ? [[2, 3]] : [[1, 2], [3, 4]]) { const a = V[m.by[x]], c = V[m.by[y]], l = dist(a, c); if (dist(a, p) + dist(p, c) > l * 1.001 + 0.5) line(dist(a, p) < dist(c, p) ? a : c, p, { faint: true }); }
  }
  /* equal and parallel marks. A side with its midpoint marked shows the equal halves */
  const tick = (a, c, t, n) => { const d = unit(a, c), m = mid(a, c, t); for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * 5, x = m[0] + d[0] * q, y = m[1] + d[1] * q, w = [x - d[1] * 5.5, y + d[0] * 5.5, x + d[1] * 5.5, y - d[0] * 5.5]; g.ticks.push(w); wall.push(w); } };
  const ticks = F.ticksOf(f), mids = f.more.filter(m => m.t === 'pt' && m.by[0] === 'mid' && V[m.id]); const marked = Object.values(f.mark).map(m => m.eq || 0).concat(Object.values(ticks)); let next = Math.max(0, ...marked);
  for (const p of ps) {
    if (p.t !== 'seg' || !V[p.of[0]] || !V[p.of[1]]) continue; const [a, c] = p.of.map(i => V[i]), m = f.mark[p.id] || {}, l = dist(a, c), n = m.eq || ticks[p.id] || 0, par = m.par || (K.par && K.par.includes(p.id) ? 1 : 0); if (l < 16) continue;
    if (n) tick(a, c, mids.some(x => x.by.includes(p.of[0]) && x.by.includes(p.of[1])) ? 0.36 : 0.5, n);
    if (par) { const d = (a[0] - c[0] || (a[1] - c[1]) * 1e-6) > 0 ? unit(c, a) : unit(a, c), q = mid(a, c, n ? 0.64 : 0.5); for (let i = 0; i < par; i++) { const w = (i - (par - 1) / 2) * 6, t = [q[0] + d[0] * (w + 3.5), q[1] + d[1] * (w + 3.5)], e = [-1, 1].map(z2 => [t[0] - d[0] * 7 - d[1] * 5 * z2, t[1] - d[1] * 7 + d[0] * 5 * z2]); g.arrows.push([e[0], t, e[1]]); wall.push([...e[0], ...t], [...t, ...e[1]]); } }
  }
  mids.forEach(m => { const [, x, y] = m.by; if (dist(V[x], V[y]) < 40) return; const n = (next % 3) + 1; next++; tick(V[x], V[m.id], 0.5, n); tick(V[m.id], V[y], 0.5, n); });
  /* construction arcs and lines, thinner than the shape's own (SET-04) */
  for (const m of F.setOn(f, z.P)) {
    if (m.a) { const a = at(m.a), b = at(m.b); g.cons.push({ set: true, fade: !!f.dim, a, b, end: true }); wall.push([...a, ...b]); continue; }
    g.cons.push({ set: true, fade: !!f.dim, c: at(m.c), r: m.r * z.k, from: -m.from, turn: -m.turn }); along(m, Math.max(6, Math.ceil(m.turn / 10))).map(at).forEach((p, i, l) => { if (i) wall.push([...l[i - 1], ...p]); });
  }
  if (f.cons) for (const q of consOn(f, s, z.P)) {
    const fade = !!q.c.fade; for (const a of q.arcs) { const w = sweep(a), l = along(a, Math.max(6, Math.ceil(w.turn / 10))).map(at); g.cons.push({ id: q.c.id, fade, c: at(a.c), r: a.r * z.k, from: -w.from, turn: -w.turn }); l.forEach((p, i) => { if (i) wall.push([...l[i - 1], ...p]); }); }
    for (const l of q.lines) { const a = at(l.a), c = at(tip(l)); g.cons.push({ id: q.c.id, fade: fade && !l.end, a, b: c, end: l.end }); wall.push([...a, ...c]); }
    for (const p of q.pts) g.dots.push({ id: q.c.id, p: at(p), con: true, fade });
  }
  /* strokes he added by finger, for the labels to keep clear of too */
  if (f.ink && V.p0 && V.p1) for (const l of f.ink) { const q = F.inkOut(l, V.p0, V.p1); g.strokes.push(q); for (let i = 4; i < q.length; i += 4) wall.push([...q[i - 4], ...q[i]]); }
  /* angles: a square for a right angle, else an arc when there is something to say about it */
  const halves = new Set(); f.more.forEach((m, i) => { if (m.t === 'pt' && m.by[0] === 'bis') for (const q of f.more.slice(i + 1, i + 4)) if (q.t === 'ang' && q.of[1] === m.by[2] && q.of.includes(m.id)) halves.add(q.id); });
  const atV = {};
  /* an angle's value belongs to its own corner: no line between them, and no other corner nearer; else it gets a thin line to its arc */
  const corners = [...new Set(ps.filter(p => p.t === 'ang' && p.of.every(i => X[i]) && words(p)).map(p => p.of[1]))];
  const its = (x, v) => { const d = dist(x, v); if (corners.some(c => V[c] !== v && dist(x, V[c]) < d + 8)) return false; const a = [v[0] + (x[0] - v[0]) * 0.1, v[1] + (x[1] - v[1]) * 0.1]; return !g.lines.some(l => meet(a, x, l.a, l.b)) && !g.circles.some(c => (dist(a, c.c) < c.r) !== (dist(x, c.c) < c.r)); };
  for (const p of ps) {
    if (p.t !== 'ang' || !p.of.every(i => X[i])) continue; const [a, v, c] = p.of.map(i => X[i]), brg = F.isBrg(p), t1 = Math.atan2(a[1] - v[1], a[0] - v[0]), t2 = Math.atan2(c[1] - v[1], c[0] - v[0]);
    let from = t1, turn = ((t2 - t1) / RAD + 540) % 360 - 180; if (f.kind === 'angle' && p.id === 'a0') { from = t2; turn = -s.angle; } if (s.angs && s.angs[p.id] > 180) turn -= Math.sign(turn) * 360; if (brg) turn = (turn + 360) % 360;
    const w = words(p), size = Math.abs(turn), arm = brg ? dist(c, v) : Math.min(dist(a, v), dist(c, v)), i = +p.id.slice(1), key = K.ak && b.angs[p.id] && K.ak[i] ? K.ak[i].replace('-', '') : '', fact = !brg && ((K.own && K.own.includes(p.id)) || (K.fixed && K.fixed[key] === 90) || F.numOf(f, p.id) === 90 || f.more.some(m => m.t === 'pt' && m.by[0] === 'foot' && m.id === p.of[1] && p.of.includes(m.by[1])) || (w && w.kind === 'rest' && w.exact && o.rest[p.id].n === 90)), M = (from + turn / 2 * RAD), dir = [Math.cos(M), Math.sin(M)];
    g.hits.push({ id: p.id, v, r: Math.min(34, arm * 0.45), from, turn });
    if (fact && Math.abs(size - 90) < 25 && !(p.id === sel && draft(p.id) !== null)) { const q = Math.min(13, arm * 0.35), u1 = unit(v, a), u2 = unit(v, c), A = [v[0] + u1[0] * q, v[1] + u1[1] * q], C = [v[0] + u2[0] * q, v[1] + u2[1] * q], B = [A[0] + u2[0] * q, A[1] + u2[1] * q]; g.squares.push([A, B, C]); wall.push([...A, ...B], [...B, ...C]); if (!(p.id === sel && w && w.kind === 'ask')) continue; }
    const eq = (f.mark[p.id] || {}).eq || (halves.has(p.id) ? 1 : 0); if (!w && !eq && f.kind !== 'angle') continue;
    const n0 = atV[p.of[1]] || 0, r = Math.min(20 + n0 * 6, arm * 0.5); atV[p.of[1]] = n0 + 1;
    if (size < 359.5 && size > 0.5) for (let j = 0; j < Math.max(1, eq); j++) { const q = r + j * 4; g.arcs.push({ id: p.id, v, r: q, from, turn }); let was = null; const n = Math.max(4, Math.ceil(size / 12)); for (let e = 0; e <= n; e++) { const t = from + turn * e / n * RAD, x = [v[0] + q * Math.cos(t), v[1] + q * Math.sin(t)]; if (was) wall.push([...was, ...x]); was = x; } }
    if (w) say(p.id, w.kind, { ...w, ang: true }, sz => { const l = []; for (const q of [0, 8, 16, 26, 38, 52, 68, 86]) for (const e of [0, 0.12, -0.12, 0.25, -0.25]) { const d = [Math.cos(M + turn * e * RAD), Math.sin(M + turn * e * RAD)], R = r + (Math.max(1, eq) - 1) * 4 + 5 + reach(...sz, d) + q; const at = [v[0] + d[0] * R, v[1] + d[1] * R]; if (its(at, v)) l.push(at); } return l; }, [v[0] + dir[0] * (r + 1), v[1] + dir[1] * (r + 1)]);
  }
  /* names, outside the shape: away from everything that meets at the point */
  const list = []; for (const p of ps) {
    if (p.t !== 'pt' || !V[p.id] || !f.names[p.id]) continue; const v = V[p.id], dirs = [];
    for (const q of ps) if (q.t === 'seg' && V[q.of[0]] && V[q.of[1]]) { if (q.of[0] === p.id) dirs.push(unit(v, V[q.of[1]])); else if (q.of[1] === p.id) dirs.push(unit(v, V[q.of[0]])); }
    const m = f.more.find(x => x.id === p.id); if (m && ['mid', 'foot', 'bis'].includes(m.by[0])) { const [x, y] = m.by[0] === 'mid' ? [1, 2] : m.by[0] === 'foot' ? [2, 3] : [1, 3], d = unit(V[m.by[x]], V[m.by[y]]); dirs.push(d, [-d[0], -d[1]]); }
    const c = ps.find(q => q.t === 'circ' && q.of[1] === p.id || (f.kind === 'chord' || f.kind === 'diam') && q.id === 'c0' && ['p1', 'p2'].includes(p.id) || K.arc && q.id === 'c0' && /^p[1-9]$/.test(p.id) && +p.id[1] <= K.on); if (K.ends) { const e = K.ends.map(i => 'p' + i); if (p.id === 'p1') dirs.push(...e.map(q => unit(v, V[q]))); else if (e.includes(p.id)) dirs.push(unit(v, V.p1)); } if (c) { const d = unit(v, V[c.of[0]]); dirs.push(d, d); }
    if (N['n' + p.id.slice(1)] && p.id[0] === 'p') dirs.push([0, -1], ...(f.pole ? [[1, 0], [0, 1], [-1, 0]] : []));
    /* the middle of the widest opening */
    let M; if (!dirs.length) M = Math.PI / 2; else { const t = dirs.map(d => Math.atan2(d[1], d[0])).sort((x, y) => x - y); let w = -1; t.forEach((x, i) => { const y = i + 1 < t.length ? t[i + 1] : t[0] + 2 * Math.PI; if (y - x > w + 1e-6) { w = y - x; M = (x + y) / 2; } }); if (t.length > 1 && Math.abs(w - Math.PI) < 1e-3) { const d = [Math.cos(M), Math.sin(M)], out = [v[0] - mean[0], v[1] - mean[1]]; if (d[0] * out[0] + d[1] * out[1] < 0) M += Math.PI; } }
    list.push([p.id, sz => { const l = []; for (const q of [0, 5, 11, 18, 27, 38]) for (const e of [0, 18, -18, 36, -36, 54, -54, 75, -75, 100, -100, 130, -130, 165, -165]) { const d = [Math.cos(M + e * RAD), Math.sin(M + e * RAD)], R = 7 + reach(...sz, d) + q; l.push([v[0] + d[0] * R, v[1] + d[1] * R, q + Math.abs(e) / 9]); } return l.sort((x, y) => x[2] - y[2]); }, v]);
  }
  /* values beside their sides, outside first */
  const sides = []; for (const p of ps) {
    if (p.t !== 'seg' || !V[p.of[0]] || !V[p.of[1]]) continue; const w = words(p); if (!w) continue; const [a, c] = ends(p), d = unit(a, c), m = mid(a, c); let n = [-d[1], d[0]]; if (n[0] * (m[0] - mean[0]) + n[1] * (m[1] - mean[1]) < -1e-6 || Math.abs(n[0] * (m[0] - mean[0]) + n[1] * (m[1] - mean[1])) <= 1e-6 && n[1] > 0) n = [-n[0], -n[1]];
    sides.push([p.id, w, sz => { const l = []; for (const q of [0, 6, 13, 21, 31]) for (const e of [1, -1]) for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74]) { const R = 5 + reach2(sz, n) + q, x = mid(a, c, t); l.push([x[0] + n[0] * e * R, x[1] + n[1] * e * R, q + (e < 0 ? 16 : 0) + Math.abs(t - 0.5) * 30]); } return l.sort((x, y) => x[2] - y[2]); }, m]);
  }
  want.unshift(...list.map(([id, places, anchor]) => ({ id, kind: 'name', text: f.names[id], places, anchor })), ...sides.map(([id, w, places, anchor]) => ({ id, ...w, places, anchor })));
  want.push(...poles);
  return place(f, o, g, wall, want);
}
/* a drawing left as he made it: his strokes where he made them; made larger or smaller, all in step (DRAW-06) */
function drawing(f, o) {
  const fr = frameOf(f, o.room), z = Math.min(fr.h / f.size[1], fr.w / f.size[0], 1e3), k = Math.abs(z - 1) < 1e-3 ? 1 : z;
  return { ...fr, k, ox: 0, oy: 0, pts: {}, lines: [], circles: [], arcs: [], squares: [], dots: [], ticks: [], arrows: [], labels: [], hits: [], cons: [], out: 0, strokes: f.ink.map(s => { const q = []; for (let i = 0; i < s.length; i += 2) q.push([s[i] * k, s[i + 1] * k]); return q; }) };
}
/* the distance from a line at which a box beside it just clears it: the box's half size across the line */
const reach2 = (sz, n) => Math.abs(n[0]) * sz[0] / 2 + Math.abs(n[1]) * sz[1] / 2;

/* three sides that cannot meet: the longest along the base, the other two from its ends, the gap between them (FIG-07) */
function apart(f, s, o, fr, g, words, wall, want) {
  const b = F.base(f), K = F.KINDS[f.kind], P = s.apart.P, ids = Object.keys(b.segs), idOf = k => ids[K.sk.indexOf(k)], [lo, x, y] = s.apart.long, C = { A: 'p0', B: 'p1', C: 'p2' }, [e1, e2] = [lo[0], lo[1]], first = x.includes(e1) ? x : y, second = first === x ? y : x, W = fr.w - 2 * Math.min(fr.w * 0.18, o.fs * 2.4), k = W / P[lo], L = [(fr.w - W) / 2, fr.base], R = [(fr.w + W) / 2, fr.base];
  const up = (p, sign, l) => { const t = 0.42, q = Math.max(l * k, 14); return [p[0] + sign * q * Math.cos(t), Math.max(o.fs * 2, p[1] - q * Math.sin(t))]; }, A = up(L, 1, P[first]), B = up(R, -1, P[second]);
  const add = (a, c, k2) => { const id = idOf(k2); g.lines.push({ a, b: c, id, dash: false }); g.hits.push({ id, a, b: c }); wall.push([...a, ...c]); const w = words({ id, t: 'seg' }); if (w) { const m = mid(a, c), d = unit(a, c); let n = [d[1], -d[0]]; if (k2 === lo) n = [0, 1]; else if (n[1] > 0) n = [-n[0], -n[1]]; want.push({ id, ...w, anchor: m, places: sz => [0, 6, 13, 21].flatMap(q => [0.5, 0.38, 0.62, 0.25].map(t => { const p = mid(a, c, t), r = 5 + reach2(sz, n) + q; return [p[0] + n[0] * r, p[1] + n[1] * r]; })) }); } };
  add(L, R, lo); add(L, A, first); add(R, B, second); g.lines.push({ a: A, b: B, gap: true }); wall.push([...A, ...B]); g.pts = { [C[e1]]: L, [C[e2]]: R };
  for (const [p, e] of [[L, e1], [R, e2]]) want.unshift({ id: C[e], kind: 'name', text: f.names[C[e]], anchor: p, places: sz => [[p[0] + (e === e1 ? -1 : 1) * (sz[0] / 2 + 3), p[1] + sz[1] / 2 + 4], [p[0] + (e === e1 ? -1 : 1) * (sz[0] / 2 + 6), p[1] - 2]] });
  { const m = mid(A, B); want.push({ id: 'gap', kind: 'gap', text: 'gap', anchor: m, places: sz => [6, 14, 24].flatMap(q => [[m[0], m[1] - sz[1] / 2 - q], [m[0], m[1] + sz[1] / 2 + q]]) }); }
  g.apart = true; return place(f, o, g, wall, want);
}

/* when a label ends in a poor place (its line crosses another label, or no room was left), it is placed first and all are placed again */
function place(f, o, g, wall, want) {
  if (g.nts) want.push({ id: 'nts', kind: 'word', text: 'Not to scale', anchor: null, places: ([w, h]) => [[g.w - w / 2 - 2, h / 2 + 2], [w / 2 + 2, h / 2 + 2], [g.w - w / 2 - 2, h * 1.6 + 2], [w / 2 + 2, h * 1.6 + 2]] });
  let best = null, order = want; const been = new Set();
  for (let i = 0; i < 7; i++) {
    const t = placeOnce(f, o, { ...g }, wall.slice(), order.slice()); if (!best || t.out < best.out) best = t; const poor = t.labels.find(l => l.poor && !been.has(l.id)); if (!poor || o.view) break;
    been.add(poor.id); order = order.filter(l => l.id === poor.id).concat(order.filter(l => l.id !== poor.id));
  }
  return best;
}
function placeOnce(f, o, g, wall, want) {
  const PAD = 1.5, put = []; g.out = 0;
  const clear = (x, y, w, h, own) => { if (wall.some(l => cuts(l, x, y, w / 2 + PAD, h / 2 + PAD))) return false; const me = { x, y, w, h }; return !put.some(q => q !== own && over(q, me, Math.max(2, q.pad || 0))); };
  const inside = (x, y, w, h) => x - w / 2 >= 1 && x + w / 2 <= g.w - 1 && y - h / 2 >= 1 && y + h / 2 <= g.h - 1;
  /* what he moved himself comes first and stays where he put it, tied to its part (LAB-03) */
  const moved = l => f.lab && f.lab[l.id] && l.anchor; want.sort((a, b) => (moved(b) ? 1 : 0) - (moved(a) ? 1 : 0));
  for (const l of want) {
    const [w, h] = o.size(l), e = { id: l.id, kind: l.kind, text: l.text, nodes: l.nodes, exact: l.exact, unit: l.unit, w, h, anchor: l.anchor, ...(l.pad ? { pad: l.pad } : {}) }; let at = null;
    if (moved(l)) { const m = f.lab[l.id]; at = [Math.max(w / 2, Math.min(g.w - w / 2, l.anchor[0] + m[0])), Math.max(h / 2, Math.min(g.h - h / 2, l.anchor[1] + m[1]))]; if (Math.hypot(at[0] - l.anchor[0], at[1] - l.anchor[1]) > Math.max(w, h) / 2 + 34) e.leader = tie(l.anchor, at, w, h); }
    else {
      const ps = l.places([w, h]), ok = ps.filter(p => clear(p[0], p[1], w, h)); at = ok.find(p => inside(p[0], p[1], w, h)); if (!at && l.opt) continue;
      if (!at && ok.length && !o.view && !l.ang) { const near = ok[0]; g.out = Math.max(g.out, 1); at = near; }
      if (!at || !inside(at[0], at[1], w, h)) {
        /* a thin line to the nearest clear place */
        const from = l.anchor || [g.w / 2, 20]; let best = null, bd = Infinity;
        const near = (a, b, st, to) => { const l = []; for (let q = a; q <= b; q += st) l.push(q); return l.sort((x, y) => Math.abs(x - to) - Math.abs(y - to)); }, xs = near(w / 2 + 2, g.w - w / 2 - 1, 9, from[0]);
        for (const y of near(h / 2 + 2, g.h - h / 2 - 1, 7, from[1])) { const dy = y - from[1]; if (Math.abs(dy) >= bd) break; for (const x of xs) { const dx = x - from[0], d = Math.sqrt(dx * dx + dy * dy); if (Math.abs(dx) >= bd) break; if (d >= bd || !clear(x, y, w, h)) continue; const t = tie(from, [x, y], w, h), c0 = d + (put.some(q => cuts(t, q.x, q.y, q.w / 2 + 1, q.h / 2 + 1)) ? 400 : 0); if (c0 >= bd) continue; const a1 = [t[0], t[1]], a2 = [t[2], t[3]]; let c = c0; for (const q of g.lines) if (meet(a1, a2, q.a, q.b)) c += 45; if (c < bd) { bd = c; best = [x, y]; } } }
        if (best) { at = best; if (l.anchor && l.kind !== 'gap') e.leader = tie(from, at, w, h); g.out += 0.5; if (bd > 400) { e.poor = true; g.out += 4; } } else { at = at || ps[0] || from; at = [Math.max(w / 2, Math.min(g.w - w / 2, at[0])), Math.max(h / 2, Math.min(g.h - h / 2, at[1]))]; g.out += 5; e.poor = true; }
      }
    }
    e.x = at[0]; e.y = at[1]; put.push(e); if (e.leader) wall.push(e.leader);
  }
  g.labels = put; g.wall = wall; return g;
}
/* do two pieces of line cross? */
function meet(a, b, c, d) { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; }
/* from the part to the nearest edge of its label */
function tie(a, c, w, h) { const x = Math.max(c[0] - w / 2 - 1, Math.min(c[0] + w / 2 + 1, a[0])), y = Math.max(c[1] - h / 2 - 1, Math.min(c[1] + h / 2 + 1, a[1])), d = Math.hypot(x - a[0], y - a[1]) || 1; return [a[0] + (x - a[0]) * Math.min(1, 3 / d), a[1] + (y - a[1]) * Math.min(1, 3 / d), x, y]; }
/* which part is under a point of the frame (page units)? Corners first, then values, sides, angles; tol: how near counts */
export function partAt(g, x, y, tol = 14) {
  let best = null, bd = Infinity; const take = (id, d) => { if (d < bd) { bd = d; best = id; } }, corner = Object.values(g.pts).some(p => Math.hypot(x - p[0], y - p[1]) < 6);
  for (const l of g.labels) if (l.kind !== 'word' && l.kind !== 'gap' && Math.abs(x - l.x) <= l.w / 2 + 4 && Math.abs(y - l.y) <= l.h / 2 + 4 && (Math.abs(x - l.x) <= l.w / 2 && Math.abs(y - l.y) <= l.h / 2 || !corner)) take(l.id, 0);   /* round a label a little counts as the label, but never on a corner itself */
  if (best) return best;
  for (const id in g.pts) { const d = Math.hypot(x - g.pts[id][0], y - g.pts[id][1]); if (d <= Math.min(tol, 13)) take(id, d * 0.8); }
  for (const h of g.hits) if (h.a) { const l2 = (h.b[0] - h.a[0]) ** 2 + (h.b[1] - h.a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - h.a[0]) * (h.b[0] - h.a[0]) + (y - h.a[1]) * (h.b[1] - h.a[1])) / l2)), d = Math.hypot(x - h.a[0] - t * (h.b[0] - h.a[0]), y - h.a[1] - t * (h.b[1] - h.a[1])); if (d <= tol) take(h.id, d + 1); }
  if (best && bd < 6) return best;
  for (const h of g.hits) if (h.v) { const d = Math.hypot(x - h.v[0], y - h.v[1]); if (d > h.r + 14) continue; let t = (Math.atan2(y - h.v[1], x - h.v[0]) - h.from) / RAD; t = h.turn > 0 ? ((t % 360) + 360) % 360 : -((((-t) % 360) + 360) % 360); if (Math.abs(t) <= Math.abs(h.turn)) take(h.id, 4 + d * 0.05 + Math.abs(h.turn) * 1e-4); }
  if (best) return best;
  for (const c of g.circles) { const d = Math.abs(Math.hypot(x - c.c[0], y - c.c[1]) - c.r); if (d <= tol) take(c.id, d + 2); }
  return best;
}
