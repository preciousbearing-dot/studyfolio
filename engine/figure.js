/* Shapes (spec tools.md FIG-01 to FIG-11, KEYF-03): what a figure is, and how it is worked out. No drawing here.

   A figure is plain data, kept as typed:
     { kind, n?, names: { p0: 'A' }, val: { s0: { t: '5', u: 'cm' } }, mark: { s0: { eq: 1, par: 1 } }, more: [parts made by a recipe],
       k (next id), g (the shape while too little is known), alt, one, rest, u (the unit offered next), lines, lab (labels he moved),
       turn (degrees it leans, as he drew it), free (a free sketch: g alone is the shape, FIG-06), w (its frame's width, when drawn
       by finger), ink (his own strokes, DRAW-01), size, brg ('c': its bearings are written N 60° E), eye (true: an eye above the ground),
       pole (true: north, east, south and west at every point of a path) }
   A drawing left as he made it is a figure too: kind 'ink', no parts, only its strokes in the frame's own units (size: [w, h]).
   Strokes added to a shape are kept against its first two points, so they grow, turn and move with it.
   Every point, side, angle and circle has an id that never changes; its name is only a label (FIG-02).
     p0.. points, s0.. sides, a0.. angles, c0 the circle: they come with the kind.   x1.. what he added, each by a recipe (FIG-03).
   A recipe names only parts that stand before it, so one pass in order works everything out: there is no general solver.

   Nearly every kind is one triangle in disguise, its core A, B, C: a rectangle is a right angle and two sides, a chord with two
   radii an isosceles triangle, a tangent a right-angled one. So one careful triangle solver (fit) serves them all, and each kind
   only says which of its parts is which measure of the core. */
import * as GF from './graphfig.js';
import * as VF from './vennfig.js';
import * as LF from './nlinefig.js';
import * as CF from './chartfig.js';
import * as SF from './solidfig.js';
import { EX } from './exact.js';
import * as B from './bearing.js';
import * as C from './construct.js';
import { QUADS, solveQuad, sameOf, goodG, pull, exactly } from './quads.js';
import { roomier, stand } from './arcs.js';
export { roomier, stand };
import { ON, arcs, angleForm, lineLen, reason, ruleOf } from './arcs.js';
import { sum, shown, loose, nodesOf, SUM_MAX } from './value.js';
export { sum, shown, loose, nodesOf, SUM_MAX };

const RAD = Math.PI / 180;
const cosd = d => (d === 90 ? 0 : d === 60 ? 0.5 : d === 120 ? -0.5 : Math.cos(d * RAD)), sind = d => (d === 180 ? 0 : d === 30 || d === 150 ? 0.5 : Math.sin(d * RAD));
const acosd = c => Math.acos(Math.max(-1, Math.min(1, c))) / RAD;
export const UNITS = ['', 'mm', 'cm', 'm', 'km'];
const METRE = { mm: 0.001, cm: 0.01, m: 1, km: 1000 };
export const MAX_PARTS = 60, LINES_MIN = 4, LINES_MAX = 24, SIDES_MIN = 3, SIDES_MAX = 12;
export const SIZES = { s: 6, m: 8, l: 12 };
/* the corner names he can choose (DESK-09); the rest of the alphabet follows */
export const NAMINGS = ['ABC', 'PQR', 'XYZ'];

/* ---------- the kinds ---------- */
const CORE = ['AB', 'BC', 'CA', 'A', 'B', 'C'], OPP = { A: 'BC', B: 'CA', C: 'AB' }, L3 = ['A', 'B', 'C'];
/* where the points stand (y up), from AB, BC and the cosine and sine of B, in ordinary numbers or exact ones (f) */
const std = (f, a, b, c, s) => [[f.mul(a, c), f.mul(a, s)], [f.zero, f.zero], [b, f.zero]];
const T3 = { segs: [[0, 1], [1, 2], [2, 0]], sk: ['AB', 'BC', 'CA'], angs: [[1, 0, 2], [0, 1, 2], [1, 2, 0]], ak: ['A', 'B', 'C'] };
export const KINDS = {
  tri: { word: 'Triangle', np: 3, ...T3, order: ['s0', 'a1', 's1', 'a2', 's2', 'a0'], place: std, g: [5, 6.4, 62] },
  right: { word: 'Right-angled triangle', np: 3, ...T3, order: ['s0', 's1', 's2', 'a0', 'a2'], fixed: { B: 90 }, place: std, g: [4, 5, 90] },
  iso: { word: 'Isosceles triangle', np: 3, ...T3, order: ['s0', 's1', 'a1', 'a0'], iso: true, place: std, g: [5, 5, 60], eq: ['s0', 's2'] },
  equi: { word: 'Equilateral triangle', np: 3, ...T3, order: ['s0'], iso: true, fixed: { A: 60, B: 60, C: 60 }, place: std, g: [5, 5, 60], eq: ['s0', 's1', 's2'] },
  /* four sides (FIG-12, engine/quads.js) */
  ...QUADS,
  poly: { word: 'Polygon', order: ['n', 's0'] },
  circle: { word: 'Circle', np: 2, centre: true, segs: [[0, 1]], angs: [], circ: [0, 1], order: ['s0'] },
  diam: { word: 'Circle with a diameter', np: 3, centre: true, segs: [[1, 2]], angs: [], circ: [0, 1], order: ['s0'] },
  chord: { word: 'Circle with a chord', np: 3, centre: true, ...T3, circ: [0, 1], order: ['s0', 's1', 'a0'], iso: true, place: std, g: [5, 7.6, 40.5] },
  tang: { word: 'Circle with a tangent', np: 3, centre: true, ...T3, circ: [0, 1], order: ['s0', 's1', 's2', 'a2', 'a0'], fixed: { B: 90 }, place: std, g: [4, 7, 90] },
  line: { word: 'Line', np: 2, segs: [[0, 1]], angs: [], order: ['s0'] },
  angle: { word: 'Angle', np: 3, segs: [[1, 0], [1, 2]], angs: [[0, 1, 2]], order: ['a0'] },
  elev: { word: 'Angle of elevation', np: 3, ...T3, order: ['s0', 'a0', 's1', 's2', 'a2'], fixed: { B: 90 }, g: [7, 4.4, 90],
    place: (f, a, b) => [[f.zero, f.zero], [a, f.zero], [a, b]], say: { s0: 'Ground', s1: 'Height', s2: 'Line of sight', a0: 'Angle of elevation' },
    eye: { segs: [[3, 0], [4, 2]], order: ['s0', 'a0', 's3', 's4', 's1', 's2'], dim: 's4', say: { s0: 'Ground', s1: 'Height above the eye', s3: 'Eye height', s4: 'Whole height' } } },
  dep: { word: 'Angle of depression', np: 4, segs: [[0, 1], [1, 2], [2, 0]], sk: ['AB', 'BC', 'CA'], angs: [[3, 0, 2], [0, 1, 2], [1, 2, 0]], ak: ['C', 'B', 'C'], unnamed: [3], level: [0, 3],
    order: ['s0', 'a0', 's1', 's2'], fixed: { B: 90 }, g: [4.4, 7, 90], place: (f, a, b, c, s) => [...std(f, a, b, c, s), [b, a]], say: { s0: 'Height', s1: 'Ground', s2: 'Line of sight', a0: 'Angle of depression' },
    eye: { segs: [[0, 4], [4, 1]], order: ['s4', 's3', 'a0', 's1', 's2', 's0'], dim: 's0', say: { s0: 'Height of the eye', s1: 'Ground', s3: 'Eye height', s4: 'Height' } } },
  /* points on a circle (DIA-03, engine/arcs.js): the arcs between them are what is worked out */
  ...Object.fromEntries(Object.entries(ON).map(([k, K]) => [k, { ...K, arc: true, centre: true, ...(k === 'sect' ? {} : { circ: [0, 1] }), ...(k === 'tans' ? { eq: ['s0', 's1'] } : {}) }])),
  /* a path from point to point (DIA-01): sides s0.. with the closing one last, bearings a0.. at the start of each, i0.. the angles between them */
  bear: { word: 'Bearings', order: [] },
};
/* his own strokes, no shape (DRAW-06): made only by a finger, so it is not in the list of kinds to choose from */
Object.defineProperty(KINDS, 'ink', { value: { word: 'Drawing', np: 0, segs: [], angs: [], order: [] }, enumerable: false });
export const LEGS_MAX = 5;
const nOf = f => (Number.isInteger(f.n) ? f.n : f.kind === 'bear' ? 2 : 5);
/* elevation and depression measured at the eye of someone standing (DIA-02): two more points and two more lengths */
const eyeOf = f => (f.eye && KINDS[f.kind].eye) || null;
/* the parts a kind comes with: { p: ids, segs: { id: [p, p] }, angs: { id: [a, corner, b] }, circ } */
const shapes = new Map();
export function base(f) {
  const key = f.kind === 'poly' || f.kind === 'bear' ? f.kind + nOf(f) : f.kind + (eyeOf(f) ? '+eye' : ''); let b = shapes.get(key); if (b) return b;
  if (f.kind === 'bear') { b = path(nOf(f)); shapes.set(key, b); return b; }
  const K = KINDS[f.kind], E = eyeOf(f), n = f.kind === 'poly' ? nOf(f) : E ? 5 : K.np, each = Array.from({ length: n }, (_, i) => i);
  const segs = E ? [...K.segs, ...E.segs] : K.segs || each.map(i => [i, (i + 1) % n]), angs = K.angs || each.map(i => [(i + n - 1) % n, i, (i + 1) % n]), P = i => 'p' + i;
  b = { pts: each.map(P), segs: Object.fromEntries(segs.map((s, i) => ['s' + i, s.map(P)])), angs: Object.fromEntries(angs.map((s, i) => ['a' + i, s.map(P)])), circ: K.circ ? { c0: K.circ.map(P) } : {}, unnamed: (E ? [3, 4] : K.unnamed || []).map(P) };
  shapes.set(key, b); return b;
}
function path(n) {
  const b = { pts: [], segs: {}, angs: {}, circ: {}, unnamed: [], norths: [] }, sides = n > 2 ? n : 1;
  for (let k = 0; k < n; k++) { b.pts.push('p' + k); b.norths.push('n' + k); }
  for (let k = 0; k < sides; k++) { b.segs['s' + k] = ['p' + k, 'p' + (k + 1) % n]; b.angs['a' + k] = ['n' + k, 'p' + k, 'p' + (k + 1) % n]; }
  if (n > 2) for (let k = 0; k < n; k++) b.angs['i' + k] = ['p' + (k + n - 1) % n, 'p' + k, 'p' + (k + 1) % n];
  return b;
}
/* a bearing: an angle whose first arm is a north line */
export const isBrg = p => !!p && p.t === 'ang' && p.of[0][0] === 'n';
/* the side that closes a path of three points or more */
export const closing = f => (f.kind === 'bear' && nOf(f) > 2 ? 's' + (nOf(f) - 1) : '');
/* what each recipe is made from: P a point, S a side given by its two ends (two points), C a circle, # a number */
const RECIPES = { mid: 'PP', foot: 'PPP', bis: 'PPP', par: 'PPP', on: 'C#', tan: 'PC#', cross: 'PPPP' };
/* every part of a figure in order: [{ id, t: 'pt' | 'seg' | 'ang' | 'circ', of }] */
export function parts(f) {
  const b = base(f), o = b.pts.map(id => ({ id, t: 'pt' }));
  for (const id in b.segs) o.push({ id, t: 'seg', of: b.segs[id] });
  for (const id in b.angs) o.push({ id, t: 'ang', of: b.angs[id] });
  for (const id in b.circ) o.push({ id, t: 'circ', of: b.circ[id] });
  for (const m of f.more) o.push(m);
  return o;
}
export const partOf = (f, id) => (id === 'n' && f.kind === 'poly' ? { id, t: 'n' } : parts(f).find(p => p.id === id));
/* the parts "next part" goes round, in order */
export const roundOf = f => (f.kind === 'bear' ? Array.from({ length: nOf(f) - 1 }, (_, k) => ['a' + k, 's' + k]).flat() : (eyeOf(f) || KINDS[f.kind]).order);

/* ---------- names (LAB-01) ---------- */
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const NAME = /^[A-Z][0-9′]?$/;
function letters(first) { const i = ABC.indexOf(first); return ABC.slice(i) + ABC.slice(0, i); }
/* the next letters after `first` that nobody has (O is kept for a centre) */
function* fresh(first, used) { for (const c of letters(first)) if (c !== 'O' && !used.has(c)) yield c; for (let k = 1; k < 10; k++) for (const c of letters(first)) if (!used.has(c + k)) yield c + k; }
export const nameOf = (f, id) => f.names[id] || '';
/* how a part is said: AB, and an angle with its corner in the middle */
export function wordOf(f, id) { const p = partOf(f, id); if (!p) return ''; if (f.eye && EYE[id]) return EYE[id]; if (p.t === 'pt') return nameOf(f, id); if (p.t === 'circ') return nameOf(f, p.of[0]); return p.t === 'n' ? '' : p.of.map(q => (isBrg(p) && q === p.of[0] ? 'N' : nameOf(f, q))).join(''); }
/* the two heights of an eye above the ground have no letters at their ends: in a sum they are E and H */
const EYE = { s3: 'E', s4: 'H' };
const cornerAlone = (f, p) => f.kind !== 'bear' && parts(f).filter(q => q.t === 'ang' && q.of[1] === p.of[1]).length < 2;
/* its title in the line above the keys */
export function titleOf(f, id) {
  const p = partOf(f, id), K = KINDS[f.kind], say = (f.eye && K.eye && K.eye.say[id]) || (K.say && K.say[id]); if (!p) return figTitle(f);
  if (isBrg(p)) return `Bearing of ${nameOf(f, p.of[2])} from ${nameOf(f, p.of[1])}`; if (f.kind === 'bear' && p.t === 'seg') return 'Distance ' + wordOf(f, id);
  if (p.t === 'n') return 'Number of sides'; if (p.t === 'pt') return 'Point ' + nameOf(f, id); if (p.t === 'circ') return 'Circle, centre ' + nameOf(f, p.of[0]);
  if (p.t === 'seg') { if (f.eye && EYE[id]) return say; if (say) return say + ' ' + wordOf(f, id); if (K.circ && p.of.includes('p0') && p.of.some(q => q === 'p1' || (f.kind === 'chord' && q === 'p2'))) return 'Radius ' + wordOf(f, id); if (f.kind === 'diam' && id === 's0') return 'Diameter ' + wordOf(f, id); if (f.kind === 'chord' && id === 's1') return 'Chord ' + wordOf(f, id); if (f.kind === 'tang' && id === 's1') return 'Tangent ' + wordOf(f, id); if (K.arc) { const l = /^s/.test(id) ? K.len[+id.slice(1)] : lineLen(f.kind, p.of); if (l) return (l === 'r' ? 'Radius ' : l === 'd' ? 'Diameter ' : l[0] === 't' ? 'Tangent ' : 'Chord ') + wordOf(f, id); } return (id[0] === 's' && f.kind !== 'angle' && f.kind !== 'line' ? 'Side ' : 'Line ') + wordOf(f, id); }
  return say || 'Angle ' + (cornerAlone(f, p) && f.kind !== 'angle' ? nameOf(f, p.of[1]) : wordOf(f, id));
}
export function figTitle(f) { const b = base(f), K = KINDS[f.kind], w = b.pts.filter(p => !b.unnamed.includes(p)).map(p => nameOf(f, p)).join(''); return K.arc ? `${K.word} ${f.kind === 'sect' ? nameOf(f, 'p0') : ''}${w.replace(nameOf(f, 'p0'), '')}` : K.centre ? `${K.word}, centre ${nameOf(f, 'p0')}` : ['tri', 'angle', 'line', 'bear'].includes(f.kind) ? `${K.word} ${w}` : K.word; }
const short = (f, id) => { const p = partOf(f, id); return f.eye && EYE[id] ? 'the ' + titleOf(f, id).toLowerCase() : isBrg(p) ? `the bearing of ${nameOf(f, p.of[2])} from ${nameOf(f, p.of[1])}` : p.t === 'ang' ? 'angle ' + (cornerAlone(f, p) ? nameOf(f, p.of[1]) : wordOf(f, id)) : wordOf(f, id); };

/* ---------- values, kept as typed ---------- */
const UNKNOWN = /^(\?|(\d{1,3})?[a-zα-ω]([+−]\d{1,3})?)$/u;
/* a number, or a sum that comes to one: √27, 3/2, 180−65 (engine/value.js, KEYF-06) */
export const isNum = t => !!sum(t).v;
export const goodText = t => typeof t === 'string' && (isNum(t) || t.length <= 8 && UNKNOWN.test(t));
export const isLetterValue = t => typeof t === 'string' && UNKNOWN.test(t);
/* in a free sketch he labels as he likes: letters, numbers and the usual signs, up to 12 (FIG-06) */
export const freeText = t => typeof t === 'string' && /^[\p{L}\d .,+−×÷=()√²³πθ°/?′:]{1,12}$/u.test(t) && t.trim() === t;
/* what may stand there while he types ("." and "2x+" are on the way to something) */
export const typing = t => goodText(t) || !!sum(t).unfinished || /^\d{1,3}[a-zα-ω][+−]?$|^[a-zα-ω][+−]$/u.test(t);
/* the unit the figure's own answers come in: the first one he typed */
export function unitOf(f) { for (const p of parts(f)) if (p.t === 'seg' && f.val[p.id] && f.val[p.id].u && isNum(f.val[p.id].t)) return f.val[p.id].u; return ''; }
const inUnit = (v, u, to) => (u && to && u !== to ? v * METRE[u] / METRE[to] : v);
export function numOf(f, id, to = unitOf(f)) { const v = f.val[id]; if (!v) return undefined; if (/^[ax]/.test(id) && f.kind === 'bear' && isBrg(partOf(f, id))) { const w = exactAt(f, id); return w ? w.n : undefined; } if (!isNum(v.t)) return undefined; return inUnit(sum(v.t).v.n, v.u, to); }
/* what a text comes to on this part: a bearing may be 000° and goes no further than 360°, and from north or south no further than 90° */
const NOUGHT = /^0{1,3}(\.0{1,4})?$/;
export function sumAt(f, id, t, q) {
  if (f.kind !== 'bear' || !isBrg(partOf(f, id))) return sum(t); if (NOUGHT.test(t)) return { v: EX.of('0') }; const r = sum(t); if (!r.v) return r;
  return r.v.n > 360 ? { why: 'A bearing goes from 000° to 360°' } : q && r.v.n > 90 ? { why: 'From north or south an angle is at most 90°' } : r;
}
/* a value as an exact number (or a rounded one): a bearing is told clockwise from north however he wrote it */
export function exactAt(f, id) {
  const v = f.val[id], r = v && sumAt(f, id, v.t, v.q); if (!r || !r.v) return null; if (!v.q) return r.v.n === 360 ? EX.of('0') : r.v;
  const x = r.v, w = v.q === 'NE' ? x : v.q === 'SW' ? EX.add(EX.of('180'), x) : EX.sub(EX.of(v.q === 'SE' ? '180' : '360'), x); return w.n === 360 ? EX.of('0') : w;
}
/* a value as it is read on the figure. t, q: what he is typing now */
export function valText(f, id, t, q) {
  const v = f.val[id], p = partOf(f, id); if (t === undefined) { t = v ? v.t : ''; q = v && v.q; } if (!t) return ''; const u = v && v.u;
  if (!isBrg(p) || f.free) return shown(t, isNum(t) ? (p.t === 'ang' ? '°' : u ? ' ' + u : '') : '');
  const r = sumAt(f, id, t, q).v, c = f.brg === 'c', flat = /^\d+(\.\d*)?$/.test(t);
  if (!r) return isLetterValue(t) ? (q && c ? `${q[0]} ${t} ${q[1]}` : t) : t;
  if (c && q) return B.compass(shown(t, '°'), q, r.n); if (!c && !q) return flat ? B.three(t) : shown(t, '°');
  return B.write(q ? B.fromQuad(r.n, q) : r.n, f.brg, 4);
}
export const brgText = (f, n) => B.write(n, f.brg);
/* a text that can stand on this part */
export const goodAt = (f, id, t, q) => (f.free ? freeText(t) : isBrg(partOf(f, id)) && !isLetterValue(t) ? !!sumAt(f, id, t, q).v : goodText(t));
const say2 = x => String(Math.round(x * 100) / 100);
const withUnit = (x, u) => say2(x) + (u ? ' ' + u : '');

/* ---------- the triangle ---------- */
/* what follows at once from what is given: equal sides and angles of an isosceles core, the third angle.  -> { q } or { clash } */
function closure(P, K) {
  const q = { ...P }; for (const k in K.fixed || {}) q[k] = K.fixed[k];
  if (K.iso) {
    if (q.AB === undefined) q.AB = q.CA; else q.CA = q.AB; if (q.CA === undefined) { delete q.AB; delete q.CA; }
    if (q.B === undefined) q.B = q.C; else q.C = q.B; if (q.C === undefined) { delete q.B; delete q.C; }
    if (q.A !== undefined && q.B === undefined && q.A < 180) q.B = q.C = (180 - q.A) / 2;
  }
  const have = L3.filter(k => q[k] !== undefined);
  if (have.length === 2) { const s = q[have[0]] + q[have[1]]; if (s < 180) q[L3.find(k => q[k] === undefined)] = 180 - s; }
  return q;
}
const sss = (c, a, b) => ({ AB: c, BC: a, CA: b, A: acosd((b * b + c * c - a * a) / (2 * b * c)), B: acosd((a * a + c * c - b * b) / (2 * a * c)), C: acosd((a * a + b * b - c * c) / (2 * a * b)) });
const TOL_A = 0.6, tolS = v => v * 0.012 + 0.006;
/* the triangle with these measures (some of AB, BC, CA, A, B, C). -> { r } the six, with two: true when a second one fits (alt picks it)
   or { err: [what, details] } or { need }. need: how many more; 0: the angles are known, only the size is not */
export function fit(P, alt = 0) {
  const q = { ...P }, ang = L3.filter(k => q[k] !== undefined), sum = ang.reduce((t, k) => t + q[k], 0);
  if (ang.length === 3 && Math.abs(sum - 180) > TOL_A) return { err: ['sum', sum, ang] };
  if (ang.length && ang.length < 3 && sum >= 180) return { err: [ang.length === 1 ? 'wide' : 'sum2', sum, ang] };
  if (ang.length === 2) q[L3.find(k => q[k] === undefined)] = 180 - sum;
  const S = ['AB', 'BC', 'CA'].filter(k => q[k] !== undefined), A = L3.filter(k => q[k] !== undefined);
  let r = null, two = false;
  if (S.length === 3) {
    const t = S.slice().sort((x, y) => q[y] - q[x]);
    if (q[t[0]] >= (q[t[1]] + q[t[2]]) * (1 - 1e-9)) return { err: ['reach', t] };
    r = sss(q.AB, q.BC, q.CA);
  } else if (A.length >= 2 && S.length) {
    const k = q[S[0]] / sind(q[L3.find(x => OPP[x] === S[0])]); r = { ...q }; for (const x of L3) r[OPP[x]] = OPP[x] === S[0] ? q[S[0]] : k * sind(q[x]);
  } else if (S.length === 2 && A.length === 1) {
    const x = A[0], far = OPP[x], z = { ...q };
    if (q[far] === undefined) { const [s, t] = S; z[far] = Math.sqrt((q[s] - q[t]) ** 2 + 2 * q[s] * q[t] * (1 - cosd(q[x]))); r = { ...sss(z.AB, z.BC, z.CA), [x]: q[x] }; }
    else {
      const o = S.find(k => k !== far), h = q[o] * sind(q[x]), blunt = q[x] >= 90;
      if (blunt ? q[far] <= q[o] * (1 + 1e-9) : q[far] < h * (1 - 1e-9)) return { err: ['short', far, blunt ? q[o] : h] };
      const along = q[o] * cosd(q[x]), d = Math.sqrt(Math.max(0, q[far] ** 2 - h * h));
      two = !blunt && d > 1e-6 * q[o] && along - d > 1e-6 * q[o];
      z[['AB', 'BC', 'CA'].find(k => !S.includes(k))] = two && alt ? along - d : along + d;
      r = { ...sss(z.AB, z.BC, z.CA), [x]: q[x] };
    }
  }
  if (!r) return { need: S.length ? 3 - S.length - A.length : A.length >= 2 ? 0 : 3 - A.length };
  for (const k in P) if (Math.abs(r[k] - P[k]) > (k.length === 2 ? tolS(P[k]) : TOL_A)) return { err: ['clash', k, r[k], P[k]] };
  return { r, two };
}
/* the core in coordinates, and its six measures from coordinates */
const NUMF = { mul: (a, b) => a * b, sub: (a, b) => a - b, zero: 0 };
const corner = r => [[r.AB * cosd(r.B), r.AB * sind(r.B)], [0, 0], [r.BC, 0]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function angleAt(a, v, b) { const x1 = a[0] - v[0], y1 = a[1] - v[1], x2 = b[0] - v[0], y2 = b[1] - v[1]; return Math.atan2(Math.abs(x1 * y2 - x2 * y1), x1 * x2 + y1 * y2) / RAD; }
const measure = ([a, b, c]) => ({ AB: dist(a, b), BC: dist(b, c), CA: dist(c, a), A: angleAt(b, a, c), B: angleAt(a, b, c), C: angleAt(b, c, a) });
/* too little is known: the triangle nearest to the shape G (its six measures) that has what is known, and how many more are needed */
function nearest(P, K, G) {
  const known = closure(P, K), scale = []; for (const k of ['AB', 'BC', 'CA']) if (known[k] !== undefined) scale.push(known[k] / G[k]);
  const z = scale.length ? scale.reduce((a, b) => a + b, 0) / scale.length : 1, T = { ...G, AB: G.AB * z, BC: G.BC * z, CA: G.CA * z }, goal = corner(T);
  const open = CORE.filter(k => known[k] === undefined);
  for (let n = 1; n <= 3; n++) {
    let best = null, far = Infinity;
    const go = (from, pick) => {
      if (pick.length < n) { for (let i = from; i < open.length; i++) go(i + 1, [...pick, open[i]]); return; }
      const q = { ...known }; for (const k of pick) q[k] = T[k];
      const c = closure(q, K); for (const k of pick) if (Math.abs(c[k] - T[k]) > 1e-9) return;
      for (const alt of [0, 1]) { const o = fit(c, alt); if (!o.r || (alt && !o.two)) break; const m = corner(o.r), d = m.reduce((t, p, i) => t + dist(p, goal[i]) ** 2, 0); if (d < far - 1e-9) { far = d; best = o.r; } }
    };
    go(0, []); if (best) return { r: best, need: n };
  }
  return null;
}

/* ---------- a whole figure worked out ---------- */
const gOf = f => { const g = f.g || KINDS[f.kind].g; return measure(corner({ AB: g[0], BC: g[1], B: g[2] })); };
/* with an eye above the ground: whole height = eye height + the rest. s: the eye's own height, w: elevation's whole height or the
   height he stands on in depression */
function eyeSizes(f, u, r) {
  const up = f.kind === 'elev', far = up ? 's1' : 's0', e = numOf(f, 's3', u), w = numOf(f, 's4', u), c = r ? (up ? r.BC : r.AB) : numOf(f, far, u), o = { e, w };
  if (up) { if (e === undefined && w !== undefined && c !== undefined) o.e = w - c; if (e !== undefined && w !== undefined) o.c = w - e; } else { if (c !== undefined) { if (e === undefined && w !== undefined) o.e = c - w; } if (e !== undefined && w !== undefined) o.c = w + e; if (e !== undefined && w === undefined && c !== undefined && c - e <= 0) o.err = { why: 'The eye height cannot be more than the whole height.', ids: ['s3'] }; }
  if (o.c <= 0) o.err = { why: `The whole height, ${withUnit(w, u)}, must be more than the eye height, ${withUnit(e, u)}.`, ids: ['s3', 's4'] }; else if (o.e <= 0) o.err = { why: up ? 'The whole height must be more than the height above the eye.' : 'The height of the eye must be more than the height below it.', ids: ['s4'] };
  return o;
}
function eyeGives(f, u) { const { c } = eyeSizes(f, u); return c === undefined ? [] : [[f.kind === 'elev' ? 'BC' : 'AB', { id: 's4', v: c }]]; }
/* what he gave, as measures of the core. Two parts that are the same measure must agree */
function given(f, K, u) {
  const P = {}, from = {}, b = base(f), fixed = K.fixed || {};
  const put = (key, id, v) => {
    if (!key) return null; const s = key[0] === '-', k = s ? key.slice(1) : key, x = s ? 180 - v : v, tol = k.length === 2 ? tolS(x) : TOL_A;
    if (fixed[k] !== undefined) return Math.abs(fixed[k] - x) > tol ? { fixed: id, must: s ? 180 - fixed[k] : fixed[k] } : null;
    if (P[k] !== undefined && Math.abs(P[k] - x) > tol) return { same: [from[k][0], id], turned: (from[k][1] === '-') !== s };
    if (P[k] === undefined) { P[k] = x; from[k] = [id, key[0]]; } return null;
  };
  if (f.eye) { const e = eyeSizes(f, u); if (e.err) return { P: {}, from, bad: { say: e.err } }; }
  const twin = K.iso ? { CA: 'AB', C: 'B' } : {}; let bad = null;
  Object.keys(b.segs).forEach((id, i) => { const v = numOf(f, id, u); if (v !== undefined && !bad) bad = put(twin[K.sk[i]] || K.sk[i], id, v); });
  for (const [k, x] of f.eye ? eyeGives(f, u) : []) if (!bad) bad = put(k, x.id, x.v);
  Object.keys(b.angs).forEach((id, i) => { const v = numOf(f, id); if (v === undefined || bad) return; const k = K.ak[i]; bad = v >= 180 ? { wide: id } : put(twin[k] || k, id, v); });
  return { P, from, bad };
}
const idFor = (f, K, from, k) => { if (from[k]) return from[k][0]; const b = base(f), i = k.length === 2 ? K.sk.indexOf(k) : K.ak.indexOf(k); return i < 0 ? null : (k.length === 2 ? Object.keys(b.segs) : Object.keys(b.angs))[i]; };

/* -> { done, pts: { id: [x, y] } (y up, in the figure's unit), r, need, sizeOnly, two, other: pts, err: { why, ids }, apart, size: the size is known } */
export function solve(f0, o = {}) {
  /* a free sketch: the shape is only what he drew or dragged, his values are labels (FIG-06) */
  if (f0.free) { const s = work({ ...f0, val: {} }, {}); s.done = f0.kind !== 'poly' || Number.isInteger(f0.n); s.free = true; s.unit = unitOf(f0); delete s.need; delete s.sizeOnly; return lean(f0, s, 1); }
  return lean(f0, work(f0, o), 1);
}
/* the shape leaning as he drew it (way 1), or stood up again (way -1) */
const LEAN = ['tri', 'right', 'iso', 'equi', 'square', 'rect', 'para', 'rhom', 'trap', 'quad', 'angle', 'line'];
function lean(f, s, way) { if (!f.turn) return s; const c = Math.cos(f.turn * RAD), d = Math.sin(f.turn * RAD) * way, go = P => Object.fromEntries(Object.entries(P).map(([k, [x, y]]) => [k, [c * x - d * y, d * x + c * y]])); return { ...s, pts: go(s.pts), ...(s.other ? { other: go(s.other) } : {}) }; }
export const upright = (f, P) => lean(f, { pts: P }, -1).pts, leaning = (f, P) => lean(f, { pts: P }, 1).pts;
function work(f, o) {
  const K = KINDS[f.kind], u = unitOf(f), out = { unit: u, done: false, err: null, two: false };
  if (K.place) {
    const { P, from, bad } = given(f, K, u), G = gOf(f), name = k => { const id = idFor(f, K, from, k); return id ? short(f, id) : k; };
    let a, know = P;
    if (bad) { a = { err: ['given', bad] }; }
    else {
      const c = closure(P, K); a = fit(c, f.alt ? 1 : 0);
      /* more than enough: say which value does not agree, the one he is typing if the others settle the shape without it */
      if (a.err && o.last && Object.keys(P).length > 1) { const k = Object.keys(from).find(x => from[x][0] === o.last); if (k) { const rest = { ...P }; delete rest[k]; const w = fit(closure(rest, K), f.alt ? 1 : 0); if (w.r && !w.two) a = { err: ['clash', k, w.r[k], P[k]] }; } }
    }
    if (a.err) { out.err = explain(f, a.err, name, u, P, from); if (a.err[0] === 'reach' && K.place === std) out.apart = { long: a.err[1], P: closure(P, K) }; know = {}; }
    let r = a.r;
    if (a.r) { out.done = true; out.two = a.two; }
    else { const w = nearest(know, K, G) || nearest({}, K, G); r = w.r; if (!a.err) { out.need = w.need; out.sizeOnly = fit(closure(P, K)).need === 0; } }
    const put = m => Object.fromEntries(K.place(NUMF, m.AB, m.BC, cosd(m.B), sind(m.B)).map((p, i) => ['p' + i, p]));
    out.r = r; out.pts = put(r); if (a.two) out.other = put(fit(closure(P, K), f.alt ? 0 : 1).r);
    if (f.eye) standing(f, out, u, r);
  } else if (K.quad) { return fourSides(f, o, out, u);
  } else if (f.kind === 'bear') { travel(f, o, out, u);
  } else if (K.arc) { round(f, o, out, u);
  } else if (f.kind === 'poly') {
    const n = nOf(f), vals = Object.keys(base(f).segs).map(id => [id, numOf(f, id, u)]).filter(x => x[1] !== undefined), s = vals.length ? vals[0][1] : 5, R = s / (2 * sind(180 / n)), bad = vals.find(x => Math.abs(x[1] - s) > tolS(s));
    out.pts = Object.fromEntries(base(f).pts.map((id, i) => { const t = (-90 - 180 / n + i * 360 / n) * RAD; return [id, [R * Math.cos(t), R * Math.sin(t)]]; }));
    if (bad) out.err = { why: `All the sides of a regular polygon are equal, so ${short(f, vals[0][0])} and ${short(f, bad[0])} cannot differ.`, ids: [vals[0][0], bad[0]] };
    out.done = !!vals.length && Number.isInteger(f.n) && !bad; if (!out.done && !bad) { out.need = (vals.length ? 0 : 1) + (Number.isInteger(f.n) ? 0 : 1); out.sizeOnly = Number.isInteger(f.n) && !vals.length; }
    for (const id in base(f).angs) { const v = numOf(f, id), must = 180 - 360 / n; if (v !== undefined && Math.abs(v - must) > TOL_A && !out.err) { out.err = { why: `Each angle of a regular polygon with ${n} sides is ${say2(must)}°.`, ids: [id] }; out.done = false; } }
  } else if (f.kind === 'angle') {
    const v = numOf(f, 'a0'), g = v !== undefined && v <= 360 ? v : (f.g ? f.g[2] : 50), L = ['s0', 's1'].map(id => numOf(f, id, u)), q = f.g ? [f.g[0], f.g[1]] : [1, 1], l = L.map((x, i) => x || (L[1 - i] ? L[1 - i] * q[i] / q[1 - i] : 5 * q[i] / Math.max(...q)));
    if (v > 360) out.err = { why: 'An angle is at most 360°.', ids: ['a0'] };
    out.pts = { p0: [l[0] * cosd(g), l[0] * sind(g)], p1: [0, 0], p2: [l[1], 0] }; out.angle = g; out.done = v !== undefined && v <= 360; if (!out.done && !out.err) out.need = 1;
  } else if (f.kind === 'line') {
    const v = numOf(f, 's0', u); out.pts = { p0: [0, 0], p1: [v || 5, 0] }; out.done = v !== undefined; if (!out.done) out.need = 1;
  } else if (f.kind === 'ink') { out.pts = {}; out.done = true;
  } else {                                            /* a circle by its radius or its diameter */
    const v = numOf(f, 's0', u), d = f.kind === 'diam', R = v === undefined ? 4 : d ? v / 2 : v, t = (f.g ? f.g[2] : d ? 0 : 25) * RAD, e = [R * Math.cos(t), R * Math.sin(t)];
    out.pts = d ? { p0: [0, 0], p1: [-e[0], -e[1]], p2: e } : { p0: [0, 0], p1: e }; out.done = v !== undefined; if (!out.done) out.need = 1;
  }
  more(f, out.pts); if (out.other) more(f, out.other);
  /* a value on a part made by a recipe, or on an arm of the shape that the core does not use, must agree with the rest */
  if (out.done && (!K.arc || out.ring.fixed)) for (const p of f.more) {
    if (p.t !== 'seg' && p.t !== 'ang' || K.arc && (out.ring.form(p) || p.t === 'seg' && (!out.ring.sized || lineLen(f.kind, p.of)) || byHand(f, p))) continue;
    const v = p.t === 'ang' ? numOf(f, p.id) : numOf(f, p.id, u); if (v === undefined) continue; const m = sizeOf(f, out, p);
    if ((isBrg(p) ? B.between(m, v) : Math.abs(m - v)) > (p.t === 'ang' ? TOL_A : tolS(v))) { out.err = { why: isBrg(p) ? `The other values make ${short(f, p.id)} ≈ ${B.write(m, f.brg)}, not ${B.write(v, f.brg)}.` : `The other values make ${short(f, p.id)} ≈ ${p.t === 'ang' ? say2(m) + '°' : withUnit(m, u)}, not ${say2(v)}.`, ids: [p.id] }; out.done = false; out.shape = true; break; }
  }
  return out;
}
/* ---------- four sides (engine/quads.js, FIG-12) ---------- */
const FOURS = new Map();
function fourSides(f, o, out, u) {
  const key = JSON.stringify([f.kind, f.g, f.legs, f.val, f.more, f.alt, u, o.last]), had = FOURS.get(key); if (had) return { ...had, pts: { ...had.pts } };
  const ps = parts(f), part = id => ps.find(p => p.id === id), given_ = ps.filter(p => p.t === 'seg' || p.t === 'ang').map(p => ({ id: p.id, v: numOf(f, p.id, u), ang: p.t === 'ang' })).filter(x => x.v !== undefined), wide = given_.find(x => x.ang && x.v >= 180);
  const measure = (P, p) => (!p.of.every(i => P[i]) ? NaN : p.t === 'seg' ? dist(P[p.of[0]], P[p.of[1]]) : angleAt(...p.of.map(i => P[i]))), ask = { g: f.g, given: wide ? [] : given_, more: P => more(f, P), tol: (v, a) => (a ? TOL_A : tolS(v)), last: o.last, measure, part };
  let q = solveQuad(f, ask); if (wide) out.err = { why: 'An angle in this shape is less than 180°.', ids: [wide.id] };
  else if (q.err) { out.err = unlike(f, q.err, Object.fromEntries(given_.map(x => [x.id, x.v])), u); q = solveQuad(f, { ...ask, given: [] }); }
  else if (q.free === 0 || q.free === 1 && !q.sized) { out.done = q.free === 0; if (!out.done) { out.need = 0; out.sizeOnly = true; } } else out.need = q.free;
  const all = [q.P, ...q.others], i = (f.alt || 0) % all.length; out.pts = all[i]; out.z = q.z; out.two = all.length > 1; if (out.two) { out.count = all.length; out.other = all[(i + 1) % all.length]; }
  out.settled = out.err ? () => false : q.settled; if (FOURS.size > 60) FOURS.clear(); FOURS.set(key, out); return { ...out, pts: { ...out.pts } };
}
/* why these values cannot stand together. set: the fewest that clash, on: the one that is said to be wrong, is: what the rest make it */
function unlike(f, { set, on, is }, v, u) {
  const K = KINDS[f.kind], kind = (/^[AEIO]/.test(K.word) ? 'an ' : 'a ') + K.word.toLowerCase(), Cap = t => t[0].toUpperCase() + t.slice(1), p = partOf(f, on), rest = set.filter(x => x !== on), own_ = set.every(x => /^[as]\d$/.test(x)), ids = [on, ...rest], a = rest.length === 1 ? short(f, rest[0]) : '', b = short(f, on), S = f.legs ? 'an isosceles trapezium' : kind;
  if (set.length === 1) return is === null ? { why: `${Cap(b)} cannot be ${p.t === 'ang' ? say2(v[on]) + '°' : withUnit(v[on], u)} in ${S}.`, ids } : { why: `${Cap(b)} is ${say2(is)}° in ${S}.`, ids };
  if (rest.length === 1 && own_ && is !== null) { const w = v[rest[0]]; if (Math.abs(is - w) < 1e-6 * Math.max(1, w)) return { why: `In ${S}, ${a} and ${b} are equal.`, ids }; if (p.t === 'ang' && Math.abs(is + w - 180) < 1e-6) return { why: `In ${S}, ${a} and ${b} make 180° together.`, ids }; }
  if (set.length === 4 && set.every(x => /^a\d$/.test(x))) return { why: `The four angles make ${say2(set.reduce((t, x) => t + v[x], 0))}°. In a shape with four sides they make 360°.`, ids };
  /* sides that cannot reach: any three corners, then all four sides. A side is known by the ones it equals */
  const long = {}, b_ = base(f), same = sameOf(f), L = (i, j) => long[[i, j].sort().join()]; for (const m of parts(f)) if (m.t === 'seg' && set.includes(m.id)) { const g = same.find(q => q.includes(m.id)) || [m.id]; for (const x of g) { const of = b_.segs[x] || m.of; long[[...of].sort().join()] = { v: v[m.id], id: m.id, w: wordOf(f, x) }; } }
  const far = l => { const t = l.slice().sort((x, y) => y.v - x.v), less = t.slice(1).reduce((n, x) => n + x.v, 0); if (t[0].v < less * (1 - 1e-9)) return null; const [q, ...m] = t, names = m.map(x => x.w).sort(); return { why: `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} together are ${withUnit(less, u)}. That cannot reach across ${q.w} = ${withUnit(q.v, u)}.`, ids: [...new Set(t.map(x => x.id))] }; };
  for (const [i, j, k] of [[0, 1, 2], [1, 2, 3], [2, 3, 0], [3, 0, 1]]) { const l = [L('p' + i, 'p' + j), L('p' + j, 'p' + k), L('p' + i, 'p' + k)], r = l.every(Boolean) && far(l); if (r) return r; }
  { const l = [0, 1, 2, 3].map(i => L('p' + i, 'p' + (i + 1) % 4)), r = l.every(Boolean) && far(l); if (r) return r; }
  if (is !== null) return { why: `The other values make ${b} ≈ ${p.t === 'ang' ? say2(is) + '°' : withUnit(is, u)}, not ${p.t === 'ang' ? say2(v[on]) + '°' : withUnit(v[on], u)}.`, ids: [on] };
  return { why: `No ${(f.legs ? 'isosceles ' : '') + K.word.toLowerCase()} has all of these values.`, ids };
}
/* the ticks and the arrows a kind comes with: side -> how many */
export const ticksOf = f => { const K = KINDS[f.kind], o = {}; for (const i of K.eq || []) o[i] = 1; for (const i of K.eq2 || []) o[i] = 2; if (f.legs) o.s1 = o.s3 = 1; return o; };
export const setLegs = (f, on) => clean({ ...f, legs: !!on, g: undefined, alt: 0, one: false });
/* the eye's height put under the shape (elevation) or cut off its top (depression) */
function standing(f, out, u, r) {
  const e = out.err ? {} : eyeSizes(f, u, r), P = out.pts, up = f.kind === 'elev'; let h = e.e;
  if (e.err) { out.err = e.err; out.done = false; h = undefined; delete out.need; delete out.sizeOnly; } else if (!out.err && h === undefined) { out.done = false; out.need = (out.need || 0) + 1; }
  if (h === undefined) h = up ? r.BC * 0.25 : r.AB * 0.2; if (!up && h >= r.AB) h = r.AB * 0.2;
  if (up) { P.p3 = [P.p0[0], P.p0[1] - h]; P.p4 = [P.p1[0], P.p1[1] - h]; } else P.p4 = [P.p0[0], P.p0[1] - h]; out.eye = h;
}
/* ---------- points on a circle (engine/arcs.js, DIA-03) ---------- */
const viaOf = f => Object.fromEntries(f.more.filter(m => m.t === 'pt').map(m => [m.id, m.by]));
/* a point he set on the circle by hand stands where he put it: nothing measured to it is an answer */
function byHand(f, p) { const seen = id => { const m = f.more.find(x => x.id === id); return !!m && (m.by ? m.by[0] === 'on' || m.by.slice(1).some(x => typeof x === 'string' && seen(x)) : false); }; return p.of.some(seen); }
function round(f, o, out, u) {
  const K = KINDS[f.kind], val = {}, via = viaOf(f); for (const [id, v] of [...K.segs.map((_, i) => ['s' + i, u]), ...K.angs.map((_, i) => ['a' + i])]) { const n = numOf(f, id, v); if (n !== undefined) val[id] = n; }
  const lens = f.more.flatMap(p => { const l = p.t === 'seg' && lineLen(f.kind, p.of), n = l && numOf(f, p.id, u); return n ? [{ id: p.id, l, n }] : []; }), asked = f.more.filter(p => p.t === 'ang' && numOf(f, p.id) !== undefined);
  let r = arcs(f.kind, val, f.g, { lens, last: o.last }); const at = q => { const P = { ...q.P }; more(f, P); return P; };
  /* an angle he added is read as the points stand; if they then stand another way round, it is read again */
  for (let i = 0; i < 4 && asked.length && !r.err; i++) {
    const P = at(r), extra = asked.flatMap(p => { const w = angleForm(f.kind, p.of, P, r.u, via); return w ? [{ id: p.id, form: w, n: numOf(f, p.id) }] : []; }); if (!extra.length) break;
    const q = arcs(f.kind, val, r.u, { lens, extra, last: o.last }), Q = at(q); if (q.err || extra.every(e => { const p = asked.find(x => x.id === e.id).of; return Math.abs(angleAt(...p.map(x => Q[x])) - e.n) < TOL_A; })) { r = q; break; } r = i < 3 ? { ...q, err: null } : { ...q, err: { why: 'room', ids: extra.map(e => e.id) } };
  }
  out.pts = r.P; out.u = r.u; const P = at(r), forms = new Map(); out.angs = Object.fromEntries(K.angs.map((_, i) => ['a' + i, K.form[i].reduce((t, x, k) => t + (k ? x * r.u[k - 1] : x), 0)]));
  out.ring = { ...r, form: p => { if (p.t !== 'ang' || byHand(f, p)) return null; if (/^a/.test(p.id)) return K.form[+p.id.slice(1)]; if (!forms.has(p.id)) forms.set(p.id, angleForm(f.kind, p.of, P, r.u, via)); return forms.get(p.id); }, len: p => (/^s/.test(p.id) ? K.len[+p.id.slice(1)] : lineLen(f.kind, p.of)) };
  if (r.err) { out.err = ringErr(f, r.err, u); return; }
  out.many = r.circles > 1; out.done = r.need === 0 && !out.many && (f.kind !== 'sect' || r.sized); if (!out.done) { out.need = r.need; out.sizeOnly = !r.need && !r.sized; }
}
function ringErr(f, e, u) {
  const K = KINDS[f.kind], Cap = s => s[0].toUpperCase() + s.slice(1), n = e.id && short(f, e.id), ids = [e.id, ...(e.ids || [])].filter(Boolean), rule = ruleOf(f.kind, ids); let why;
  if (e.why === 'fixed') why = `${Cap(n)} is always ${say2(e.n)}°. ${ruleOf(f.kind, [e.id]) || ''}`.trim(); else if (e.why === 'big') why = `${Cap(n)} must be less than ${e.most}°.`;
  else if (e.why === 'clash') why = Number.isFinite(e.n) && e.n > 0 ? `${rule ? rule + ' So ' + n : Cap(n)} must be ${say2(e.n)}°.` : 'These angles do not fit together.';
  else if (e.why === 'long') why = `The other values make ${n} ≈ ${withUnit(e.n, u)}.`; else if (e.why === 'chord') why = `No chord is longer than the diameter, ${withUnit(e.n, u)}.`; else why = ruleOf(f.kind, ids) || 'No circle fits all of these values.';
  return { why, ids };
}
/* the angles and lengths the given values settle, exact where every step is */
function ringExact(f, s) {
  const r = s.ring, u = s.unit, num = id => { const v = f.val[id]; if (!v || !isNum(v.t)) return null; const e = sum(v.t).v; return v.u && u && v.u !== u ? EX.mul(e, EX.div(EX.of(METRE[v.u]), EX.of(METRE[u]))) : e; }, of = n => EX.of(String(n)), two = of(2), times = (v, k) => { for (let d = 1; d <= 24; d++) if (Math.abs(k * d - Math.round(k * d)) < 1e-9) { const w = EX.div(EX.mul(v, of(Math.abs(Math.round(k * d)))), of(d)); return w && (k < 0 ? EX.neg(w) : w); } return null; };
  /* a cyclic quadrilateral with its four sides: 7, 15, 20, 24 has right angles, exactly */
  const S4 = f.kind === 'cyc' ? ['s0', 's1', 's2', 's3'].map(num) : [], four = S4.length === 4 && S4.every(Boolean) && r.by && !r.by.id, plus = (...l) => l.reduce((a, b) => a && b && EX.add(a, b)), mul = (...l) => l.reduce((a, b) => a && b && EX.mul(a, b));
  const corner = i => { const [a, b, c, d] = [0, 1, 2, 3].map(k => S4[(i + k) % 4]); return EX.acos(EX.div(EX.sub(plus(mul(a, a), mul(d, d)), plus(mul(b, b), mul(c, c))), mul(two, plus(mul(a, d), mul(b, c))))); };
  const round4 = () => { const [a, b, c, d] = S4, h = EX.div(plus(a, b, c, d), two), m = S4.map(q => EX.sub(h, q)); return EX.div(EX.root(EX.div(mul(plus(mul(a, b), mul(c, d)), plus(mul(a, c), mul(b, d)), plus(mul(a, d), mul(b, c))), mul(...m))), of(4)); };
  let R; const radius = () => { if (R !== undefined) return R; R = null; const { id, l } = r.by || {}; if (!l && !four) return R; const v = num(id); if (four) R = round4(); else if (l === 'r') R = v; else if (l === 'd') R = v && EX.div(v, two); else { const t = add(r.arcOf(l)), h = t && EX.div(t, two); if (h && v) R = l[0] === 'c' ? EX.div(v, EX.mul(two, EX.sin(h))) : EX.div(EX.mul(v, EX.cos(h)), EX.sin(h)); } return R; };
  const arc = q => { const { l, over } = q.len, c = num(q.id), z = radius(); if (!c || !z) return null; const k = EX.div(EX.mul(c, c), EX.mul(z, z)), t = k && EX.acos(l[0] === 'c' ? EX.sub(of(1), EX.div(k, two)) : EX.div(EX.sub(of(1), k), EX.add(of(1), k))); return over ? EX.sub(of(360), t) : t; };
  const add = w => { if (!w) return null; let t = of(0); for (const q of w.of) { const g = q.id && !q.len ? num(q.id) : null, v = q.len ? arc(q) : q.id ? g && EX.sub(g, of(q.c)) : of(q.n); t = v && t && EX.add(t, times(v, q.share)); if (!t) return null; } return w.c ? EX.add(t, of(w.c)) : t; };
  const size = l => { const z = radius(); if (l === 'r') return z; if (l === 'd') return z && EX.mul(two, z); const t = add(r.arcOf(l)), h = t && EX.div(t, two), a = h && EX.sin(h); if (!a || !z) return null; return l[0] === 'c' ? EX.mul(EX.mul(two, z), a) : EX.div(EX.mul(z, a), EX.cos(h)); };
  /* in a semicircle two sides give the third */
  const sq = v => EX.mul(v, v), third = id => { const [d, a, b] = ['s0', 's1', 's2'].map(num); return id === 's0' ? a && b && EX.root(EX.add(sq(a), sq(b))) : d && (id === 's1' ? b && EX.root(EX.sub(sq(d), sq(b))) : a && EX.root(EX.sub(sq(d), sq(a)))); };
  return p => { if (p.t === 'ang') { const w = r.form(p); const t = w && r.settle(w); return w ? { n: t, v: t && (four && /^a\d$/.test(p.id) && near(corner(+p.of[1][1] - 1), t.n) || add(t)) } : null; } const l = r.len(p), w = l && r.long(l); return l ? { n: w, v: w && [() => size(l), () => f.kind === 'semi' && /^s/.test(p.id) && third(p.id), () => l !== 'r' && KINDS[f.kind].len.map((q, i) => (JSON.stringify(q) === JSON.stringify(l) ? num('s' + i) : null)).find(Boolean), () => l === 'r' && f.kind === 'semi' && third('s0') && EX.div(third('s0'), two)].reduce((v, g) => v || near(g(), w.n), null) } : null; };
}
/* ---------- a path of bearings (engine/bearing.js) ---------- */
const PATH = [[5, 60], [5, 130], [5, 215], [5, 290], [5, 10]];
const goalOf = f => { const m = nOf(f) - 1, d = [], b = []; for (let k = 0; k < m; k++) { const g = f.g && f.g.length >= 2 * k + 2 ? [f.g[2 * k], f.g[2 * k + 1]] : [PATH[k][0] * (f.g ? f.g[0] / 5 : 1), PATH[k][1]]; d.push(g[0]); b.push(g[1]); } return { d, b }; };
const placed = s => Object.fromEntries(B.points(s.d, s.b).map((p, k) => ['p' + k, p]));
/* what is given on the way, back bearings turned round; from: which part gave each */
function onTheWay(f, u) {
  const n = nOf(f), K = { d: [], b: [], i: [] }, from = {}, base_ = base(f); for (let k = 0; k < n; k++) for (const [a, id] of [['d', 's'], ['b', 'a'], ['i', 'i']]) { const v = base_.segs[id + k] || base_.angs[id + k] ? numOf(f, id + k, u) : undefined; K[a][k] = v; if (v !== undefined) from[a + k] = id + k; }
  /* the same side told from its other end; and a line back to the start from a point on the way */
  const side = (a, c) => Object.values(base_.segs).findIndex(s => s[0] === a && s[1] === c), home = {};
  for (const m of f.more) { const v = m.t === 'seg' || m.t === 'ang' ? numOf(f, m.id, u) : undefined; if (v === undefined) continue; const [a, c] = m.t === 'seg' ? m.of : m.of.slice(1), brg = isBrg(m);
    if (brg) { const k = side(c, a); if (k >= 0 && K.b[k] === undefined) { K.b[k] = B.turn(v + 180); from['b' + k] = m.id; } }
    if (m.t === 'ang' && !brg) continue; for (const [x, y, z] of [[a, c, 0], [c, a, 180]]) if (y === 'p0' && /^p\d$/.test(x) && +x[1] > 1 && +x[1] < n - 1) { const h = home[x[1]] || (home[x[1]] = {}); if (brg) h.b = B.turn(v + z); else h.d = v; } }
  return { K, from, home };
}
function travel(f, o, out, u) {
  const n = nOf(f), { K, from, home } = onTheWay(f, u), G = goalOf(f), name = k => short(f, k); let last = o.last && Object.keys(from).find(k => from[k] === o.last); last = last ? [last[0], +last.slice(1)] : null;
  /* a shorter path that closes on the way is worked out first */
  let list = [K]; for (const m of Object.keys(home).map(Number).sort()) list = list.flatMap(q => { const r = B.solvePath(m + 1, { d: [...q.d.slice(0, m), home[m].d], b: [...q.b.slice(0, m), home[m].b], i: q.i.slice(0, m + 1).map((v, k) => (k === 0 || k === m ? undefined : v)) }, { d: G.d.slice(0, m), b: G.b.slice(0, m) }, null, fit); return r.done ? r.sols.map(s => ({ ...q, d: q.d.map((v, k) => (k < m ? s.d[k] : v)), b: q.b.map((v, k) => (k < m ? s.b[k] : v)) })) : [q]; });
  const all = list.map(q => B.solvePath(n, q, G, last, fit)), ok = all.filter(r => r.done), sols = ok.flatMap(r => r.sols), R = ok[0] || all[0];
  if (ok.length) { const i = (f.alt || 0) % sols.length, s = sols[i]; out.done = true; out.path = s; out.pts = placed(s); out.two = sols.length > 1; out.count = sols.length; if (out.two) out.other = placed(sols[(i + 1) % sols.length]); return; }
  out.path = R.sols[0]; out.pts = placed(out.path); if (!R.err) { out.need = R.need; return; }
  const [what, x, y, z] = R.err, id = k => ({ d: 's', b: 'a', i: 'i' }[k[0]] + k[1]), len = k => withUnit(k, u), S = k => name('s' + k), given_ = (...l) => l.map(k => from[k]).filter(Boolean);
  if (what === 'clash') { const g = from[x.join('')] || id(x), v = numOf(f, g, u), back = isBrg(partOf(f, g)) && g[0] === 'x', w = back ? B.turn(y + 180) : y, brg = x[0] === 'b', t = q => (brg ? B.write(q, f.brg) : x[0] === 'd' ? len(q) : say2(q) + '°'); out.err = { why: `The other values make ${name(g)} ≈ ${t(w)}, not ${t(v)}.`, ids: [g] }; }
  else if (what === 'short') out.err = { why: `${S(x)} = ${len(K.d[x])} is too short to reach. It needs at least ${len(y)}.`, ids: given_('d' + x) };
  else if (what === 'reach') out.err = { why: `${S(x)} and ${S(y)} together are ${len(K.d[x] + K.d[y])}. They must reach across ${len(z)}.`, ids: given_('d' + x, 'd' + y) };
  else if (what === 'over') out.err = { why: `${S(x)} = ${len(K.d[x])} and ${S(y)} = ${len(K.d[y])} cannot meet across ${len(z)}.`, ids: given_('d' + x, 'd' + y) };
  else if (what === 'along') out.err = { why: `${S(x)} and ${S(y)} lie along the same line, so their lengths cannot be found from these values.`, ids: given_('b' + x, 'b' + y) };
  else if (what === 'never') out.err = { why: `On these bearings ${S(x)} and ${S(y)} never meet.`, ids: given_('b' + x, 'b' + y) };
  else out.err = { why: 'These lengths and angles do not make a triangle.', ids: Object.values(from).filter(k => /^[si]/.test(k)) };
}
/* how long a side is, or how wide an angle, in a figure worked out */
export function sizeOf(f, s, p) { if (p.t === 'seg') return dist(s.pts[p.of[0]], s.pts[p.of[1]]); if (f.kind === 'angle' && p.id === 'a0') return s.angle; if (s.angs && s.angs[p.id] !== undefined) return s.angs[p.id]; if (isBrg(p)) return B.bearing(s.pts[p.of[1]], s.pts[p.of[2]]); return angleAt(...p.of.map(q => s.pts[q])); }

function explain(f, [what, x, y, z], name, u, P, from) {
  const id = k => (from[k] ? from[k][0] : null), some = l => l.map(id).filter(Boolean), Cap = s => s[0].toUpperCase() + s.slice(1), K = KINDS[f.kind], an = /^[AEIO]/.test(K.word) ? 'an ' : 'a ', kind = an + K.word.toLowerCase();
  const val = (k, v) => (k.length === 2 ? withUnit(v, u) : say2(v) + '°');
  if (what === 'given') {
    if (x.say) return x.say; if (x.wide) return { why: 'An angle in this shape is less than 180°.', ids: [x.wide] };
    if (x.fixed) return { why: `${Cap(short(f, x.fixed))} is ${say2(x.must)}° in ${kind}.`, ids: [x.fixed] };
    if (f.eye && x.same.includes('s4')) return { why: 'The heights do not add up.', ids: ['s4', x.same.find(i => i !== 's4')] }; const [a, b] = x.same.map(i => short(f, i)); return { why: x.turned ? `In ${kind}, ${a} and ${b} make 180° together.` : `In ${kind}, ${a} and ${b} are equal.`, ids: x.same };
  }
  if (what === 'sum') return { why: `The three angles make ${say2(x)}°. In a triangle they make 180°.`, ids: some(L3) };
  if (what === 'wide') return { why: 'An angle in a triangle is less than 180°.', ids: some(y) };
  if (what === 'sum2') { const got = some(y); return { why: got.length < 2 ? `${Cap(name(y.find(id)))} is too wide here. A triangle has 180° in all.` : `These two angles already make ${say2(x)}°. A triangle has 180° in all.`, ids: got }; }
  if (what === 'reach') { const q = closure(P, K), [a, b] = CORE.filter(k => k === x[1] || k === x[2]); return { why: `${name(a)} and ${name(b)} together are ${withUnit(q[a] + q[b], u)}. That cannot reach across ${name(x[0])} = ${withUnit(q[x[0]], u)}.`, ids: some(x) }; }
  if (what === 'short') return { why: `${name(x)} = ${withUnit(closure(P, K)[x], u)} is too short to reach. It needs more than ${withUnit(y, u)}.`, ids: some([x]) };
  const flip = id(x) && from[x][1] === '-'; return { why: `The other values make ${name(x)} ≈ ${val(x, flip ? 180 - y : y)}, not ${val(x, flip ? 180 - z : z)}.`, ids: some([x]) };
}

/* ---------- recipes (FIG-03): each is worked out from points that stand before it ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = v => Math.hypot(v[0], v[1]);
export function recipe(by, P, C) {
  const [k, ...a] = by, p = a.map(x => P[x]);
  if (k === 'mid') return [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2];
  if (k === 'foot') { const d = sub(p[2], p[1]), w = sub(p[0], p[1]), t = (w[0] * d[0] + w[1] * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1); return [p[1][0] + t * d[0], p[1][1] + t * d[1]]; }
  if (k === 'bis') { const x = len(sub(p[0], p[1])), y = len(sub(p[2], p[1])), t = x / (x + y || 1); return [p[0][0] + t * (p[2][0] - p[0][0]), p[0][1] + t * (p[2][1] - p[0][1])]; }  /* it cuts the far side in the ratio of the arms */
  if (k === 'par') return [p[0][0] + p[2][0] - p[1][0], p[0][1] + p[2][1] - p[1][1]];
  if (k === 'cross') { const d = sub(p[1], p[0]), e = sub(p[3], p[2]), w = sub(p[2], p[0]), z = d[0] * e[1] - d[1] * e[0]; if (Math.abs(z) < 1e-9 * (len(d) * len(e) || 1)) return null; const t = (w[0] * e[1] - w[1] * e[0]) / z; return [p[0][0] + t * d[0], p[0][1] + t * d[1]]; }
  if (k === 'on') { const c = C[a[0]], R = dist(P[c[0]], P[c[1]]), t = a[1] * RAD; return [P[c[0]][0] + R * Math.cos(t), P[c[0]][1] + R * Math.sin(t)]; }
  if (k === 'tan') { const c = C[a[1]], O = P[c[0]], R = dist(O, P[c[1]]), v = sub(p[0], O), d = len(v); if (d <= R * (1 + 1e-9)) return null; const t = Math.atan2(v[1], v[0]) + a[2] * Math.acos(R / d); return [O[0] + R * Math.cos(t), O[1] + R * Math.sin(t)]; }
  return null;
}
/* one that has nowhere to stand (two parallel lines never cross) is left out, and what was made from it */
function more(f, P) { const C = { ...base(f).circ }; for (const m of f.more) { if (m.t === 'circ') C[m.id] = m.of; if (m.t !== 'pt') continue; const need = needs(m), q = need.every(x => P[x] || C[x]) ? recipe(m.by, P, C) : null; if (q && q.every(Number.isFinite)) P[m.id] = q; } }
export const derive = more;
const needs = m => (m.t === 'pt' ? m.by.slice(1).filter(x => typeof x === 'string') : m.of);

/* ---------- worked-out values, exact when that can be proved (FIG-04) ---------- */
const near = (v, n) => v && v.x && Math.abs(v.n - n) <= 1e-7 * Math.max(1, Math.abs(n)) ? v : null;
/* the core's six measures as exact values where the steps stay exact */
function exactCore(f, s, K) {
  const E = {}, u = s.unit, b = base(f), r = s.r, set = (k, v) => { const w = near(v, r[k]); if (w && !E[k]) { E[k] = w; return true; } return false; };
  const num = (id, len) => { const v = f.val[id]; if (!v || !isNum(v.t)) return null; const e = sum(v.t).v; return len && v.u && u && v.u !== u ? EX.mul(e, EX.div(EX.of(METRE[v.u]), EX.of(METRE[u]))) : e; };
  for (const k in K.fixed || {}) set(k, EX.of(K.fixed[k]));
  Object.keys(b.segs).forEach((id, i) => K.sk[i] && set(K.sk[i], num(id, true))); Object.keys(b.angs).forEach((id, i) => { const v = num(id), k = K.ak[i]; if (v && k) set(k.replace('-', ''), k[0] === '-' ? EX.sub(EX.of(180), v) : v); });
  if (f.eye) { const e = num('s3', true), w = num('s4', true); if (e && w) set(f.kind === 'elev' ? 'BC' : 'AB', f.kind === 'elev' ? EX.sub(w, e) : EX.add(w, e)); }
  return grow(E, K, set);
}
/* everything that follows exactly from what is in E */
function grow(E, K, set) {
  const deg = v => EX.of(v), twin = { AB: 'CA', CA: 'AB', B: 'C', C: 'B' };
  const { add, sub: minus, mul, div, root, sin, cos, acos } = EX, sq = v => mul(v, v), two = EX.of(2);
  for (let go = true, n = 0; go && n < 8; n++) {
    go = false;
    if (K.iso) for (const k in twin) if (E[k] && set(twin[k], E[k])) go = true;
    if (K.iso && E.A && set('B', div(minus(deg(180), E.A), two))) go = true;
    for (const x of L3) {
      const [y, z] = L3.filter(k => k !== x), a = OPP[x], c = OPP[y], d = OPP[z];
      if (E[y] && E[z] && set(x, minus(deg(180), add(E[y], E[z])))) go = true;
      if (!E[a] && E[c] && E[d] && E[x] && set(a, root(minus(add(sq(E[c]), sq(E[d])), mul(two, mul(mul(E[c], E[d]), cos(E[x]))))))) go = true;
      if (!E[x] && E[a] && E[c] && E[d] && set(x, acos(div(minus(add(sq(E[c]), sq(E[d])), sq(E[a])), mul(two, mul(E[c], E[d])))))) go = true;
      for (const w of [y, z]) {
        if (!E[a] && E[x] && E[w] && E[OPP[w]] && set(a, div(mul(E[OPP[w]], sin(E[x])), sin(E[w])))) go = true;
        /* two sides and the angle at the far end of one of them: a = c cos A ± √(...) */
        const v = w === y ? z : y;
        if (!E[a] && E[w] && E[OPP[w]] && E[OPP[v]]) { const al = mul(E[OPP[v]], cos(E[w])), h = root(minus(sq(E[OPP[w]]), sq(mul(E[OPP[v]], sin(E[w]))))); if (set(a, add(al, h)) || set(a, minus(al, h))) go = true; }
      }
    }
  }
  return E;
}
/* exact places for the points, when the core is exact: then what a recipe makes can be exact too */
function exactPoints(f, K, E) {
  const { add, sub: minus, mul, div, root } = EX, sq = v => mul(v, v), two = EX.of(2), one = EX.of(1), F = { mul, sub: minus, zero: EX.of(0) };
  const cb = E.B && EX.cos(E.B).x ? EX.cos(E.B) : E.AB && E.BC && E.CA ? div(minus(add(sq(E.AB), sq(E.BC)), sq(E.CA)), mul(two, mul(E.AB, E.BC))) : null; if (!cb || !E.AB || !E.BC) return null;
  const sb = E.B && EX.sin(E.B).x ? EX.sin(E.B) : root(minus(one, sq(cb))); if (!sb) return null;
  const P = {}; K.place(F, E.AB, E.BC, cb, sb).forEach((p, i) => { P['p' + i] = p; });
  return exactMore(f, P);
}
/* the points made by a recipe, from the exact places of the others */
function exactMore(f, P) {
  const { add, sub: minus, mul, div, root } = EX, two = EX.of(2);
  const S = (a, b) => [minus(a[0], b[0]), minus(a[1], b[1])], dot = (a, b) => add(mul(a[0], b[0]), mul(a[1], b[1])), along = (a, d, t) => [add(a[0], mul(t, d[0])), add(a[1], mul(t, d[1]))];
  for (const m of f.more) {
    if (m.t !== 'pt') continue; const [k, ...a] = m.by, p = a.map(x => P[x]); if (['on', 'tan'].includes(k) || p.some(x => !x)) continue; let q = null;
    if (k === 'mid') q = [div(add(p[0][0], p[1][0]), two), div(add(p[0][1], p[1][1]), two)];
    if (k === 'par') q = S(add2(p[0], p[2]), p[1]);
    if (k === 'foot') { const d = S(p[2], p[1]); q = along(p[1], d, div(dot(S(p[0], p[1]), d), dot(d, d))); }
    if (k === 'bis') { const x = root(dot(S(p[0], p[1]), S(p[0], p[1]))), y = root(dot(S(p[2], p[1]), S(p[2], p[1]))); q = along(p[0], S(p[2], p[0]), div(x, add(x, y))); }
    if (k === 'cross') { const d = S(p[1], p[0]), e = S(p[3], p[2]), w = S(p[2], p[0]), c = (g, h) => minus(mul(g[0], h[1]), mul(g[1], h[0])); q = along(p[0], d, div(c(w, e), c(d, e))); }
    if (q && q[0] && q[1] && q[0].x && q[1].x) P[m.id] = q;
  }
  function add2(a, b) { return [add(a[0], b[0]), add(a[1], b[1])]; }
  return { P, S, dot };
}
/* a path in exact numbers where that can be proved: { d, b, i } by side, and the points' places as exactPoints gives them */
function exactPath(f, s) {
  const n = nOf(f), u = s.unit, T = s.path, { add, sub: minus, mul, div, root, sin, cos, acos } = EX, of = EX.of, D = [], G = [], I = [], half = of(180), full = of(360), N = n > 2 ? n : 1;
  const mod = v => (!v ? null : v.n >= 360 - 1e-9 ? minus(v, full) : v.n < -1e-9 ? add(v, full) : v), at = k => (k + n) % n, num = id => { const v = f.val[id]; if (!v || !isNum(v.t)) return null; const e = sum(v.t).v; return v.u && u && v.u !== u ? mul(e, div(of(METRE[v.u]), of(METRE[u]))) : e; };
  const good = (v, w) => near(v, w), put = (L, k, v, w) => { if (L[k] || !v) return false; const g = good(v, w); if (g) L[k] = g; return !!g; }, inner = k => B.between(T.b[at(k - 1)] + 180, T.b[k]);
  for (let k = 0; k < N; k++) { put(D, k, num('s' + k), T.d[k]); put(G, k, exactAt(f, 'a' + k), T.b[k]); if (n > 2) put(I, k, num('i' + k), inner(k)); }
  for (const m of f.more) if (isBrg(m)) for (let k = 0; k < N; k++) { const [a, c] = base(f).segs['s' + k]; if (m.of[1] === c && m.of[2] === a) { const v = exactAt(f, m.id); if (v) put(G, k, mod(add(v, half)), T.b[k]); } }
  for (let t = 0, go = true; go && t < 6; t++) {
    go = false;
    if (n > 2) for (let k = 0; k < n; k++) {
      const a = G[at(k - 1)], c = G[k]; if (a && c && !I[k]) { let v = minus(add(a, half), c); for (const w of [v, mod(v), mod(minus(c, add(a, half))), mod(mod(v)), mod(mod(minus(c, add(a, half))))]) if (w && put(I, k, w, inner(k))) { go = true; break; } }
      if (I[k] && a && !c) for (const w of [add(add(a, half), I[k]), minus(add(a, half), I[k])]) if (put(G, k, mod(mod(w)), T.b[k])) { go = true; break; }
      if (I[k] && c && !a) for (const w of [add(add(c, half), I[k]), minus(add(c, half), I[k])]) if (put(G, at(k - 1), mod(mod(w)), T.b[at(k - 1)])) { go = true; break; }
    }
    if (n === 3) { const E = {}, r = { AB: T.d[0], BC: T.d[1], CA: T.d[2], A: inner(0), B: inner(1), C: inner(2) }, set = (k, v) => { const w = near(v, r[k]); if (w && !E[k]) { E[k] = w; return true; } return false; }; ['AB', 'BC', 'CA'].forEach((k, m) => D[m] && set(k, D[m])); L3.forEach((k, m) => I[m] && set(k, I[m])); grow(E, {}, set); ['AB', 'BC', 'CA'].forEach((k, m) => { if (E[k] && !D[m]) { D[m] = E[k]; go = true; } }); L3.forEach((k, m) => { if (E[k] && !I[m]) { I[m] = E[k]; go = true; } }); }
    /* one side left over: the way back from the others added up */
    if (n > 2) { const miss = []; for (let k = 0; k < n; k++) if (!D[k] || !G[k]) miss.push(k); if (miss.length === 1) { const k = miss[0]; let x = of(0), y = of(0); for (let m = 0; m < n; m++) if (m !== k) { x = x && add(x, mul(D[m], sin(G[m]) || null)); y = y && add(y, mul(D[m], cos(G[m]) || null)); }
      if (x && y && x.x && y.x) { x = minus(of(0), x); y = minus(of(0), y); const l = root(add(mul(x, x), mul(y, y))); if (T.d[k] > 0 && l) { if (put(D, k, l, T.d[k])) go = true; const v = acos(div(y, l)); if (v && put(G, k, x.n >= 0 ? v : minus(full, v), T.b[k])) go = true; } else if (T.d[k] === 0) D[k] = D[k] || of(0); } } }
  }
  /* exact places, for lines he added */
  const P = {}; let q = [of(0), of(0)]; for (let k = 0; k < n && q; k++) { P['p' + k] = q; const w = D[k] && G[k] ? [mul(D[k], sin(G[k])), mul(D[k], cos(G[k]))] : null; q = w && w[0] && w[1] && w[0].x && w[1].x ? [add(q[0], w[0]), add(q[1], w[1])] : null; }
  const S = (a, c) => [minus(a[0], c[0]), minus(a[1], c[1])], dot = (a, c) => add(mul(a[0], c[0]), mul(a[1], c[1])); return { D, G, I, P, S, dot };
}
/* every side and angle he has not given: { id: { n, nodes, exact } }. Only for a shape that is complete */
export function workedOut(f, s) {
  const o = {}, K = KINDS[f.kind]; if (s.free || !s.done && !((K.arc && s.ring || K.quad) && !s.err)) return o;
  const ring = K.arc ? ringExact(f, s) : null;
  let E = null, X = null, W = null; if (f.kind === 'bear') W = X = exactPath(f, s); if (K.place) { E = exactCore(f, s, K); X = exactPoints(f, K, E); }
  const Z = K.quad && exactly(f, s.pts, parts(f), id => { const v = f.val[id], e = v && isNum(v.t) ? sum(v.t).v : null; return e && v.u && s.unit && v.u !== s.unit ? EX.mul(e, EX.div(EX.of(METRE[v.u]), EX.of(METRE[s.unit]))) : e; }, grow, s.done); if (Z) X = exactMore(f, Z.P);
  const b = base(f), sk = Object.keys(b.segs), ak = Object.keys(b.angs);
  for (const p of parts(f)) {
    if ((p.t !== 'seg' && p.t !== 'ang') || (f.val[p.id] && f.val[p.id].t) || !p.of.every(q => s.pts[q] || q[0] === 'n')) continue;
    if (W && /^[sai]/.test(p.id) && s.path.d.some((d, k) => d === 0 && (p.id === 'a' + k || p.id === 'i' + k || p.id === 'i' + (k + 1) % s.path.d.length))) continue;     /* back where it began: no way to point */
    if (f.kind === 'angle' && p.t === 'seg') continue;                                            /* an arm has no length of its own */
    if (ring) { const q = ring(p); let w = q && q.n; if (!q && s.ring.fixed && !byHand(f, p) && (p.t === 'ang' || s.ring.sized)) w = { n: sizeOf(f, s, p) }; if (w) { const v = near(q && q.v, w.n) || { n: w.n, x: null }; o[p.id] = { n: w.n, ...EX.show(v) }; } continue; }
    if (Z && !s.done && !(p.t === 'ang' && s.settled(p))) continue;                              /* angles can be known before the size is */
    const n = sizeOf(f, s, p); let v = Z ? p.t === 'ang' ? Z.ang(...p.of) : Z.len(...p.of) : null;
    if (W && /^[sai]/.test(p.id)) v = { s: W.D, a: W.G, i: W.I }[p.id[0]][+p.id.slice(1)]; else if (f.eye && /^s[34]$/.test(p.id)) v = eyeExact(f, s, E, p.id);
    else if (K.place && sk.includes(p.id)) v = E[K.sk[sk.indexOf(p.id)]]; else if (K.place && ak.includes(p.id)) { const k = K.ak[ak.indexOf(p.id)], w = E[k.replace('-', '')]; v = w && k[0] === '-' ? EX.sub(EX.of(180), w) : w; }
    else if (f.kind === 'poly') v = p.t === 'ang' ? EX.sub(EX.of(180), EX.div(EX.of(360), EX.of(nOf(f)))) : (() => { const id = sk.find(i => f.val[i] && isNum(f.val[i].t) && (f.val[i].u || s.unit) === s.unit); return id && sk.includes(p.id) ? sum(f.val[id].t).v : null; })();
    if (!v && W && isBrg(p)) { const a = W.P[p.of[1]], c = W.P[p.of[2]]; if (a && c) { const d = W.S(c, a), l = EX.root(W.dot(d, d)), t = l && EX.acos(EX.div(d[1], l)); v = t && (d[0].n >= 0 ? t : EX.sub(EX.of(360), t)); } }
    else if (!v && X && p.of.every(q => X.P[q])) {
      const P = p.of.map(q => X.P[q]), l = (a, c) => { const d = X.S(a, c); return EX.root(X.dot(d, d)); };
      v = p.t === 'seg' ? l(P[0], P[1]) : EX.acos(EX.div(X.dot(X.S(P[0], P[1]), X.S(P[2], P[1])), EX.mul(l(P[0], P[1]), l(P[2], P[1]))));
    }
    v = near(v, n) || { n, x: null }; const w = EX.show(v); o[p.id] = { n, ...w };
  }
  return o;
}

function eyeExact(f, s, E, id) {
  const num = k => { const v = f.val[k]; if (!v || !isNum(v.t)) return null; const e = sum(v.t).v; return v.u && s.unit && v.u !== s.unit ? EX.mul(e, EX.div(EX.of(METRE[v.u]), EX.of(METRE[s.unit]))) : e; }, up = f.kind === 'elev', c = E[up ? 'BC' : 'AB'], e = num('s3'), w = num('s4'); if (!c) return null;
  return id === 's3' ? w && (up ? EX.sub(w, c) : EX.sub(c, w)) : e && (up ? EX.add(c, e) : EX.sub(c, e));
}

/* ---------- the line above the keys ---------- */
/* why a value is what it is, when he asks to see the rest and touches it (DIA-03): only from how the figure is made */
export function whyOf(f, s, id) {
  const K = KINDS[f.kind], p = partOf(f, id); if (!K.arc || !s.ring || s.err || s.free || !p || f.val[id] && f.val[id].t) return ''; const all = workedOut(f, s); if (!all[id]) return '';
  if (!/^[as]\d/.test(id)) return ''; const g = x => !!f.val[x] && isNum(f.val[x].t); return reason(f.kind, id, g, x => !!all[x] && !!reason(f.kind, x, g)) || 'It follows from the other values.';
}
/* a sector's own two sums: the arc and the area */
export function sector(f, s) { if (f.kind !== 'sect' || !s.done || s.err || s.free) return null; const t = s.angs.a0, r = s.ring.R; return { arc: t / 360 * 2 * Math.PI * r, area: t / 360 * Math.PI * r * r }; }
/* the answer itself, for the line: its label is a box to type in while it is lit */
function told(f, s, id) { const v = workedOut(f, s)[id], n = Math.round(v.n * 100) / 100, p = partOf(f, id); return `${Math.abs(n - v.n) < 1e-9 ? '' : '≈ '}${p.t === 'ang' ? say2(v.n) + '°' : withUnit(v.n, s.unit)}.`; }
export function say(f, s, id) {
  if (f.kind === 'ink') return { text: 'Kept as you drew it.' };
  if (s.free) return { text: 'Free sketch. Label it as you like, nothing is checked.' };
  if (s.err) return { text: s.err.why, bad: true };
  if (s.two && !f.one) return { text: f.kind === 'bear' ? `${{ 2: 'Two', 3: 'Three' }[s.count] || 'Four'} paths fit these values.` : KINDS[f.kind].quad ? 'More than one shape fits these values.' : 'Two triangles fit these values.' };
  if (f.kind === 'poly' && !Number.isInteger(f.n)) return { text: `Type the number of sides, ${SIDES_MIN} to ${SIDES_MAX}.` };
  if (s.done && f.kind === 'bear' && s.path.d.some(d => d === 0)) return { text: 'It comes back to where it began.' };
  if (KINDS[f.kind].arc) {
    if (f.rest && id) { const t = whyOf(f, s, id); if (t) return { text: `${told(f, s, id)} ${t}` }; } const q = f.rest && sector(f, s); if (q) return { text: `Arc ≈ ${withUnit(q.arc, s.unit)}, area ≈ ${withUnit(q.area, s.unit)}${s.unit ? '²' : ''}.` };
    if (s.many) return { text: 'More than one circle has these values. Give one more.' }; if (s.done) return { text: s.ring.sized || f.kind === 'semi' && !Object.keys(f.val).length ? 'Complete, drawn to scale.' : 'Every angle here is settled.' }; if (s.sizeOnly) return { text: 'Type the radius.' };
    return { text: s.need === 1 ? `Give 1 more ${['semi', 'tans', 'sect'].includes(f.kind) ? 'value' : 'angle'}.` : `Give ${s.need} more angles.` };
  }
  if (s.done) return { text: 'Complete, drawn to scale.' };
  const unk = parts(f).some(p => f.val[p.id] && f.val[p.id].t && !isNum(f.val[p.id].t));
  if (s.sizeOnly && !unk && !(f.eye && s.need > 1)) return { text: f.kind === 'equi' ? 'Type one side.' : 'The shape is known. One side gives its size.' };
  if (f.kind === 'circle' || f.kind === 'diam') return { text: f.kind === 'diam' ? 'Type the diameter.' : 'Type the radius.' };
  if (f.kind === 'angle') return { text: 'Type the angle.' };
  if (f.kind === 'line') return { text: 'Type its length.' };
  return { text: s.need === 1 ? 'Give 1 more value.' : `Give ${s.need} more values.` };
}

/* ---------- making and changing (each gives a new, clean figure; the old one is never touched) ---------- */
export function make(kind, o = {}) {
  const f = { kind, names: {}, val: {}, mark: {}, more: [], k: 1, lines: o.lines || SIZES.m, u: UNITS.includes(o.u) ? o.u : 'cm' };
  if (kind === 'poly' && o.n) f.n = o.n;
  if (kind === 'bear') { f.n = o.n || 2; f.u = UNITS.includes(o.u) ? o.u : 'km'; if (o.brg) f.brg = o.brg; if (o.pole) f.pole = true; } if (o.eye) f.eye = true;
  if (o.free) f.free = true;
  return clean(name(f, o.first));
}
function name(f, first = 'A') {
  const b = base(f), K = KINDS[f.kind], used = new Set(Object.values(f.names)), names = { ...f.names };
  if (K.centre && !names.p0) { names.p0 = 'O'; used.add('O'); }
  for (const i in K.letters || {}) if (!names['p' + i] && !used.has(K.letters[i])) { names['p' + i] = K.letters[i]; used.add(K.letters[i]); }
  const it = fresh(ABC.includes(first) ? first : 'A', used); for (const p of b.pts) if (!names[p] && !b.unnamed.includes(p)) { const c = it.next().value; names[p] = c; used.add(c); }
  return { ...f, names };
}
const without = (o, k) => { const c = { ...o }; delete c[k]; return c; };
export function setVal(f, id, t, u, q) {
  if (id === 'n') { const n = /^\d{1,2}$/.test(t || '') ? +t : 0; const g = { ...f, n: n >= SIDES_MIN && n <= SIDES_MAX ? n : undefined }; return clean(name(trimTo(g))); }
  const p = partOf(f, id); if (!p || (p.t !== 'seg' && p.t !== 'ang')) return f;
  if (!t) return clean({ ...f, val: without(f.val, id) });
  if (isBrg(p)) return goodAt(f, id, t, q) ? clean({ ...f, val: { ...f.val, [id]: q && !f.free ? { t, q } : { t } }, alt: 0, one: false }) : f;
  if (!(f.free ? freeText : goodText)(t)) return f;
  const unit = p.t === 'seg' && isNum(t) ? (u !== undefined ? u : f.val[id] && f.val[id].u !== undefined ? f.val[id].u : f.u) : '';
  return clean({ ...f, val: { ...f.val, [id]: unit ? { t, u: unit } : { t } }, alt: 0, one: false });
}
/* the names, values and marks of corners a smaller polygon no longer has go with them */
function trimTo(f) { const ids = new Set(parts(f).map(p => p.id)), only = o => Object.fromEntries(Object.entries(o).filter(([k]) => ids.has(k))); return { ...f, names: only(f.names), val: only(f.val), mark: only(f.mark), more: f.more }; }
export function setUnit(f, id, u) {
  if (!UNITS.includes(u)) return f; const v = f.val[id], lens = Object.keys(f.val).filter(k => f.val[k].u !== undefined || (partOf(f, k) || {}).t === 'seg');
  const val = v && isNum(v.t) ? { ...f.val, [id]: u ? { t: v.t, u } : { t: v.t } } : f.val;
  return clean({ ...f, val, u: !lens.length || (lens.length === 1 && lens[0] === id) || !v ? u : f.u });
}
export function setMark(f, id, k, v) { const m = { ...(f.mark[id] || {}) }; if (v) m[k] = v; else delete m[k]; return clean({ ...f, mark: Object.keys(m).length ? { ...f.mark, [id]: m } : without(f.mark, id) }); }
/* -> the figure, or null when another point has that name */
export function rename(f, id, to) { to = String(to).toUpperCase(); if (!NAME.test(to) || f.names[id] === undefined) return null; if (Object.entries(f.names).some(([k, n]) => k !== id && n === to)) return null; return clean({ ...f, names: { ...f.names, [id]: to } }); }
export const patch = (f, o) => clean({ ...f, ...o });
/* a free sketch to true scale and back. -> { f }, or { why } when its values do not allow it: nothing he wrote is lost (FIG-06) */
export function setFree(f, on) {
  if (on) { const s = solve(f), g = s.u ? s.u.map(v => r4(v)) : s.z ? s.z.map(r4) : s.r ? [s.r.AB, s.r.BC, s.r.B] : f.kind === 'angle' ? [dist(s.pts.p0, s.pts.p1), dist(s.pts.p2, s.pts.p1), s.angle] : f.g; return { f: clean({ ...f, free: true, rest: false, alt: 0, one: false, ...(g ? { g } : {}) }) }; }
  const odd = Object.keys(f.val).find(k => !goodAt({ ...f, free: false }, k, f.val[k].t)); if (odd) return { why: `${short(f, odd)} = ${f.val[odd].t} is not a number or one letter, so it cannot be drawn to scale.`, id: odd };
  const g = clean({ ...f, free: false }), s = solve(g); return s.err ? { why: s.err.why, id: s.err.ids[0] } : { f: g };
}
/* parts added by a recipe. list: [{ t, by } or { t, of }], where '$0' is the first of them. -> { f, ids } or null when the figure is full */
export function add(f, list) {
  if (parts(f).length + list.length > MAX_PARTS) return null; const ids = list.map((_, i) => 'x' + (f.k + i)), real = a => a.map(x => (typeof x === 'string' && x[0] === '$' ? ids[+x.slice(1)] : x)), used = new Set(Object.values(f.names)), names = { ...f.names };
  const more = list.map((m, i) => { const o = { id: ids[i], t: m.t }; if (m.by) o.by = real(m.by); if (m.of) o.of = real(m.of); if (m.t === 'pt') { const c = m.name && !used.has(m.name) ? m.name : fresh(f.names.p0 && f.names.p0 !== 'O' ? f.names.p0 : f.names.p1 || 'A', used).next().value; names[ids[i]] = c; used.add(c); } return o; });
  const g = clean({ ...f, names, more: [...f.more, ...more], k: f.k + list.length }); return g && ids.every(i => partOf(g, i)) ? { f: g, ids } : null;
}
export const addMid = (f, id, name) => { const p = partOf(f, id); return p && p.t === 'seg' ? add(f, [{ t: 'pt', by: ['mid', ...p.of], name }]) : null; };
/* the side across from a corner of a triangle, or null */
export function across(f, id) { const b = base(f); if (b.pts.length !== 3 || !b.pts.includes(id) || !KINDS[f.kind].place) return null; return b.pts.filter(p => p !== id); }
/* the side a height from this corner stands on: across a triangle, or the level side a corner of a four-sided shape is not on */
export function groundOf(f, id) { const K = KINDS[f.kind]; if (!K.quad) return across(f, id); return !['para', 'rhom', 'trap', 'quad'].includes(f.kind) || !/^p[0-3]$/.test(id) ? null : /[23]/.test(id) ? ['p0', 'p1'] : ['p2', 'p3']; }
export function addHeight(f, id, name) { const q = groundOf(f, id); return q && add(f, [{ t: 'pt', by: ['foot', id, ...q], name }, { t: 'seg', of: [id, '$0'] }, { t: 'ang', of: [id, '$0', q[1]] }]); }
export function addBisector(f, id, name) { const q = across(f, id); return q && add(f, [{ t: 'pt', by: ['bis', q[0], id, q[1]], name }, { t: 'seg', of: [id, '$0'] }, { t: 'ang', of: [q[0], id, '$0'] }, { t: 'ang', of: ['$0', id, q[1]] }]); }
export function addMedian(f, id, name) { const q = across(f, id); return q && add(f, [{ t: 'pt', by: ['mid', ...q], name }, { t: 'seg', of: [id, '$0'] }]); }
export function addLine(f, a, b) { if (a === b || parts(f).some(p => p.t === 'seg' && p.of.includes(a) && p.of.includes(b))) return null; return add(f, [{ t: 'seg', of: [a, b] }, ...(KINDS[f.kind].arc ? beside(f, a, b) : [])]); }
/* in a circle a new line brings the angles it makes with the lines next to it at each end, and they go with it (DIA-03) */
const barred = (K, v) => (v === 'p1' ? K.ends || [] : []).map(i => 'p' + i);
function beside(f, a, b) {
  const P = solve(f).pts, ps = parts(f), o = [], has = l => ps.concat(o).some(p => p.t === 'ang' && p.of[1] === l[1] && p.of.includes(l[0]) && p.of.includes(l[2]));
  for (const [v, w] of [[a, b], [b, a]]) {
    if (!P[v] || !P[w]) continue; const dir = q => Math.atan2(P[q][1] - P[v][1], P[q][0] - P[v][0]) / RAD, d = ps.filter(p => p.t === 'seg' && p.of.includes(v)).map(p => p.of.find(q => q !== v)).concat(barred(KINDS[f.kind], v)).filter(q => P[q] && q !== w).map(q => [q, ((dir(q) - dir(w)) % 360 + 360) % 360]);
    for (const next of [d.filter(x => x[1] > 0.5 && x[1] < 179.5).sort((x, y) => x[1] - y[1])[0], d.filter(x => x[1] > 180.5 && x[1] < 359.5).sort((x, y) => y[1] - x[1])[0]]) if (next && !has([w, v, next[0]])) o.push({ t: 'ang', of: [w, v, next[0]] });
  }
  return o;
}
export const addOn = (f, c, deg, name) => { const p = partOf(f, c); return p && p.t === 'circ' ? add(f, [{ t: 'pt', by: ['on', c, deg], name }]) : null; };
/* ---------- a path: one leg more or less, a bearing from a line's other end (DIA-01) ---------- */
/* what was written on the old closing side stays, on a line of its own; and comes back when the leg goes */
export function addLeg(f) {
  const n = nOf(f); if (f.kind !== 'bear' || n > LEGS_MAX) return null; const G = goalOf(f), g = []; G.d.forEach((d, k) => g.push(d, G.b[k])); g.push(G.d.reduce((a, d) => a + d, 0) / G.d.length, PATH[n - 1][1]);
  const val = { ...f.val }, mark = { ...f.mark }, keep = [], names = { ...f.names }; let more = f.more.slice(), k = f.k;
  if (n > 2) { const b = base(f); for (const id of ['s' + (n - 1), 'a' + (n - 1), 'i0', 'i' + (n - 1)]) { const v = val[id], m = mark[id]; delete val[id]; delete mark[id]; if (v || m) keep.push([id[0] === 's' ? { t: 'seg', of: b.segs[id] } : { t: 'ang', of: b.angs[id] }, v, m]); } if (keep.length && !keep.some(q => q[0].t === 'seg')) keep.unshift([{ t: 'seg', of: b.segs['s' + (n - 1)] }]); }
  if (parts(f).length + keep.length + 6 > MAX_PARTS) return null; for (const [p, v, m] of keep) { const id = 'x' + k++; more.push({ id, ...p, of: p.of.slice() }); if (v) val[id] = v; if (m) mark[id] = m; }
  return clean(name({ ...f, n: n + 1, val, mark, names, more, k, g, alt: 0, one: false, lab: f.lab ? without(without(f.lab, 's' + (n - 1)), 'a' + (n - 1)) : undefined }));
}
export function dropLeg(f) {
  const n = nOf(f); if (f.kind !== 'bear' || n < 3) return null; const val = { ...f.val }, mark = { ...f.mark }, names = { ...f.names }; let more = f.more.slice(); delete names['p' + (n - 1)];
  for (const id of ['s' + (n - 2), 'a' + (n - 2), 's' + (n - 1), 'a' + (n - 1), 'i0', 'i' + (n - 2), 'i' + (n - 1)]) { delete val[id]; delete mark[id]; }
  const c = 'p' + (n - 2); if (n > 3) for (const [id, of] of [['s' + (n - 2), [c, 'p0']], ['a' + (n - 2), ['n' + (n - 2), c, 'p0']], ['i0', [c, 'p0', 'p1']], ['i' + (n - 2), ['p' + (n - 3), c, 'p0']]]) { const m = more.find(x => x.of && x.of.join() === of.join()); if (!m) continue; if (val[m.id]) val[id] = val[m.id]; if (mark[m.id]) mark[id] = mark[m.id]; more = more.filter(x => x !== m); }
  const gone = new Set(['p' + (n - 1), 'n' + (n - 1)]); more = more.filter(m => { const out = needs(m).some(x => gone.has(x)); if (out) gone.add(m.id); return !out; }); for (const id of Object.keys(names)) if (gone.has(id)) delete names[id];
  return clean({ ...f, n: n - 1, val, mark, names, more, g: f.g ? f.g.slice(0, 2 * (n - 2)) : undefined, alt: 0, one: false, lab: undefined });
}
/* the bearing along a line from one of its ends: the way that is not there yet. -> { f, ids } or null */
export function addBack(f, id) { const p = partOf(f, id), [c, a] = p && p.t === 'seg' ? p.of : []; return f.kind === 'bear' && a && /^p\d$/.test(a) ? (add(f, [{ t: 'ang', of: ['n' + a.slice(1), a, c] }]) || {}).f || null : null; }
export function addBearing(f, id) {
  const p = partOf(f, id); if (f.kind !== 'bear' || !p || p.t !== 'seg') return null; const has = (a, c) => parts(f).some(q => isBrg(q) && q.of[1] === a && q.of[2] === c);
  for (const [a, c] of [p.of, p.of.slice().reverse()]) if (/^p\d$/.test(a) && !has(a, c)) return add(f, [{ t: 'ang', of: ['n' + a.slice(1), a, c] }]); return null;
}
/* the way it is written: three figures or from north and south. Each value stays as he typed it and is read the new way */
export const setStyle = (f, c) => clean({ ...f, brg: c ? 'c' : undefined });
export const setEye = (f, on) => clean({ ...f, eye: !!on, alt: 0, one: false });

/* ---------- constructions (SET-03, SET-04): arcs worked out from the figure's own points every time ---------- */
export const CONS_MAX = 6, canCons = f => f.kind !== 'bear' && f.kind !== 'ink' && !f.eye;
export const consOf = (f, id) => (f.cons || []).find(c => c.id === id);
export function addCons(f, c, of) {
  if (!canCons(f) || (f.cons || []).length >= CONS_MAX) return null; const id = 'y' + f.k, g = clean({ ...f, k: f.k + 1, cons: [...(f.cons || []), { id, c, of, at: 1 }] });
  return g && consOf(g, id) ? { f: g, id } : null;
}
export const setCons = (f, id, o) => clean({ ...f, cons: (f.cons || []).map(c => (c.id === id ? { ...c, ...o } : c)) });
export const dropCons = (f, id) => clean({ ...f, cons: (f.cons || []).filter(c => c.id !== id) });
/* its steps on points P (y up, in the figure's unit); a distance needs a shape whose size is known */
export function consSteps(f, s, c, P = s.pts) {
  const M = C.MAKES[c.c]; let v, text; if (M.v && c.v) { if (!s.done || s.sizeOnly) return { steps: [], why: 'Give the shape a length first, so the distance has a size.' }; const n = sum(c.v.t).v.n, u = s.unit || ''; v = n; if (c.v.u && u && c.v.u !== u) v = n * METRE[c.v.u] / METRE[u]; text = c.v.t + (c.v.u ? ' ' + c.v.u : ''); }
  return C.build(c.c, c.of.map(i => P[i]), c.of.map(i => f.names[i] || ''), { v, text, up: c.up || 1 });
}
function cleanCons(l, f, have) {
  const o = [], ids = new Set(); for (const c of Array.isArray(l) ? l.slice(0, CONS_MAX) : []) {
    if (!obj(c) || typeof c.id !== 'string' || !/^y[1-9]\d{0,5}$/.test(c.id) || ids.has(c.id) || typeof c.c !== 'string' || !own(C.MAKES, c.c)) continue; const M = C.MAKES[c.c];
    if (!Array.isArray(c.of) || c.of.length !== C.needs(c.c) || new Set(c.of).size !== c.of.length || !c.of.every(p => typeof p === 'string' && have.get(p) === 'pt' && f.names[p])) continue;
    const q = { id: c.id, c: c.c, of: c.of.slice(), at: Number.isInteger(c.at) ? Math.max(1, Math.min(C.STEPS[c.c], c.at)) : 1 }; if (c.up === -1 && /^a\d/.test(c.c)) q.up = -1;
    if (M.v && obj(c.v) && typeof c.v.t === 'string' && isNum(c.v.t)) q.v = c.v.u && UNITS.includes(c.v.u) ? { t: c.v.t, u: c.v.u } : { t: c.v.t }; if (c.fade === true) q.fade = true; o.push(q); ids.add(c.id);
  }
  return o;
}

/* ---------- marks made with the ruler, the protractor and the compass (SET-01): lines { l: [x1, y1, x2, y2] } and arcs
   { o: [cx, cy, r, from, turn] }, kept against the figure's first side, so they grow, turn and move with it. dim: drawn faint ---------- */
export const SET_MAX = 60; const SET_FAR = 400, r6 = v => Math.round(v * 1e6) / 1e6 || 0;
const frame2 = P => { const a = P.p0, d = [P.p1[0] - a[0], P.p1[1] - a[1]], z = d[0] * d[0] + d[1] * d[1]; return z > 0 ? { a, d, z, l: Math.sqrt(z), t: Math.atan2(d[1], d[0]) * 180 / Math.PI, in: p => { const x = p[0] - a[0], y = p[1] - a[1]; return [(x * d[0] + y * d[1]) / z, (y * d[0] - x * d[1]) / z]; }, out: p => [a[0] + p[0] * d[0] - p[1] * d[1], a[1] + p[0] * d[1] + p[1] * d[0]] } : null; };
/* m: { a, b } or { c, r, from, turn } on points P, y up */
export function addSet(f, P, m) {
  const q = f.kind !== 'ink' && P.p0 && P.p1 && frame2(P); if (!q || (f.set || []).length >= SET_MAX) return null;
  const e = m.a ? { l: [...q.in(m.a), ...q.in(m.b)].map(r6) } : { o: [...q.in(m.c), m.r / q.l, (m.from - q.t) % 360, m.turn].map(r6) }, g = clean({ ...f, set: [...(f.set || []), e] }); return g && (g.set || []).length === (f.set || []).length + 1 ? g : null;
}
export const dropSet = f => clean({ ...f, set: (f.set || []).slice(0, -1) });
export function setOn(f, P) { const q = f.set && P.p0 && P.p1 && frame2(P); return q ? f.set.map(e => (e.l ? { a: q.out(e.l.slice(0, 2)), b: q.out(e.l.slice(2)) } : { c: q.out(e.o.slice(0, 2)), r: e.o[2] * q.l, from: e.o[3] + q.t, turn: e.o[4] })) : []; }
function cleanSet(l) {
  const o = [], fine = (a, n) => Array.isArray(a) && a.length === n && a.every(v => Number.isFinite(v) && Math.abs(v) <= SET_FAR);
  for (const e of Array.isArray(l) ? l.slice(0, SET_MAX) : []) { if (!obj(e)) continue; if (fine(e.l, 4)) { if (Math.hypot(e.l[0] - e.l[2], e.l[1] - e.l[3]) > 1e-6) o.push({ l: e.l.map(r6) }); } else if (fine(e.o, 5) && e.o[2] > 1e-5 && e.o[4] > 0 && e.o[4] <= 360) o.push({ o: e.o.map(r6) }); }
  return o;
}

/* a part he added goes, with everything made from it; a part of the shape itself only loses its value and marks */
export function remove(f, id) {
  if (!f.more.some(m => m.id === id)) return clean({ ...f, val: without(f.val, id), mark: without(f.mark, id), lab: f.lab ? without(f.lab, id) : undefined });
  const gone = new Set([id]), K = KINDS[f.kind]; if (K.arc) { const left = parts(f).filter(p => p.t === 'seg' && p.id !== id), arm = (v, q) => left.some(p => p.of.includes(v) && p.of.includes(q)) || barred(K, v).includes(q); for (const m of f.more) if (m.t === 'ang' && !(arm(m.of[1], m.of[0]) && arm(m.of[1], m.of[2]))) gone.add(m.id); }
  for (const m of f.more) if (needs(m).some(x => gone.has(x))) gone.add(m.id);
  /* a line and its angles put there with a point go with the line */
  const drop = o => Object.fromEntries(Object.entries(o).filter(([k]) => !gone.has(k)));
  return clean({ ...f, more: f.more.filter(m => !gone.has(m.id)), names: drop(f.names), val: drop(f.val), mark: drop(f.mark), lab: f.lab ? drop(f.lab) : undefined });
}

/* ---------- dragging a corner (FIG-09) ---------- */
/* can this point be moved by itself? Only when something about the shape is not given */
export function canDrag(f, s, id) {
  const m = f.more.find(x => x.id === id); if (m) return m.by[0] === 'on'; if (f.kind === 'circle' || f.kind === 'diam') return id !== 'p0';
  if (KINDS[f.kind].arc) return ringDrag(f, id) && (!!f.free || !s.err && !s.ring.fixed);
  if (f.kind === 'line') return true; if (f.kind === 'ink') return false; if (f.kind === 'bear') return !!f.free || s.need > 0; if (f.eye && /^p[34]$/.test(id) || f.kind === 'square') return false; if (f.free && f.kind !== 'poly') return true;
  if (f.kind === 'angle') return id === 'p0' && !s.done; if (f.kind === 'poly' || s.done || s.err) return false; return s.need > 0 || s.sizeOnly;
}
/* points on a circle: which can be pulled round it, and the arcs when one is. The drawing stays level, so a pair is pulled in step */
const ringDrag = (f, id) => { const K = KINDS[f.kind], i = /^p\d$/.test(id) ? +id[1] : 0; return i === K.meet || i >= 1 && i <= K.on && !(f.kind === 'semi' && i < 3) && !(f.kind === 'alt' && i === 1); };
function dragRing(f, s, id, q) {
  const K = KINDS[f.kind], n = K.on, i = +id[1], u = s.u.slice(), LOW = 12, th = []; if (!ringDrag(f, id)) return f; let t = K.at(u); for (let k = 0; k < n; k++) { th.push(t); t += u[k]; }
  const phi = Math.atan2(q[1], q[0]) / RAD, mod = v => ((v % 360) + 360) % 360, most = (K.most || [])[0] || 360, lead = v => { const w = Math.max(LOW, Math.min(most === 360 ? 360 - LOW * (n - 1) : most - 8, v)), z = (360 - w) / (360 - u[0]); return [w, ...u.slice(1).map(x => x * z)]; };
  let g; if (i === K.meet) { const d = Math.hypot(...q) / s.ring.R; g = lead(d > 1 ? 2 * Math.acos(1 / d) / RAD : LOW); }
  else if (i < 3 && !['semi', 'alt'].includes(f.kind)) { const mid = th[0] + u[0] / 2; g = lead(2 * mod(i === 1 ? mid - phi : phi - mid)); }
  else { const a = u[i - 2], b = u[i - 1], x = Math.max(LOW, Math.min(a + b - LOW, mod(phi - th[i - 2] + LOW) - LOW)); g = u.slice(); g[i - 2] = x; g[i - 1] = a + b - x; }
  return g.every(x => x > 1) ? clean({ ...f, g }) : f;
}
/* the point goes to q (the figure's own coordinates); what is given stays. The base stays on its line, so its ends move along it */
export function drag(f, s, id, q) {
  /* a line's end, or any corner of a free triangle, goes where the finger goes: the lean follows (nearly level is level) */
  const level = t => { const d = ((t + 540) % 360) - 180; return Math.abs(d) < 2.5 ? 0 : d; }, dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD;
  if (f.kind === 'line') { const P = { ...s.pts, [id]: q }; return dist(P.p0, P.p1) > 1e-6 ? clean({ ...f, turn: level(dir(P.p0, P.p1)) }) : f; }
  if (f.free && f.kind === 'tri' && base(f).pts.includes(id)) { const P = { ...s.pts, [id]: q }, [a, b, c] = [P.p0, P.p1, P.p2], m = measure([a, b, c]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return z > 0 && Math.min(m.A, m.B, m.C) > 4 ? clean({ ...f, g: [m.AB, m.BC, m.B], turn: level(dir(b, c)) }) : f; }
  if (f.kind === 'bear' && /^p\d$/.test(id)) { const P = base(f).pts.map(p => (p === id ? q : s.pts[p])), g = [], far = Math.max(...P.map(p => dist(p, P[0]))); for (let k = 0; k + 1 < P.length; k++) { const l = dist(P[k], P[k + 1]); if (l < far * 0.02) return f; g.push(l, B.bearing(P[k], P[k + 1])); } return clean({ ...f, g }); }
  if (KINDS[f.kind].arc) return dragRing(f, s, id, q);
  if (f.turn) { q = upright(f, { q }).q; s = { ...s, pts: upright(f, s.pts) }; }
  const m = f.more.find(x => x.id === id), deg = (o, p) => Math.round(((Math.atan2(p[1] - o[1], p[0] - o[0]) / RAD) + 360) % 360 * 100) / 100;
  if (m) { const c = partOf(f, m.by[1]); return clean({ ...f, more: f.more.map(x => (x === m ? { ...x, by: ['on', m.by[1], deg(s.pts[c.of[0]], q)] } : x)) }); }
  if (f.kind === 'circle' || f.kind === 'diam') return clean({ ...f, g: [1, 1, (deg(s.pts.p0, q) + (id === 'p1' && f.kind === 'diam' ? 180 : 0)) % 360] });
  if (f.kind === 'angle') return clean({ ...f, g: [...(f.g ? f.g.slice(0, 2) : [1, 1]), Math.max(5, Math.min(355, deg([0, 0], q)))] });
  if (KINDS[f.kind].quad) { const g = pull(f, base(f).pts.map(p => s.pts[p]), +id.slice(1), q); return g ? clean({ ...f, g }) : f; }
  const K = KINDS[f.kind], i = +id.slice(1), P = base(f).pts.slice(0, K.np).map(p => s.pts[p].slice()), flat = Math.min(...P.map(p => p[1])), span = Math.max(...P.map(p => Math.abs(p[0])), ...P.map(p => p[1]));
  const low = P[i][1] - flat < 1e-6 * span && !(K.place !== std && i > 1);
  P[i] = low ? [q[0], P[i][1]] : [q[0], Math.max(q[1], flat + span * 0.12)];
  let c;                                              /* the core A, B, C as the finger has it */
  c = P.slice(0, 3);
  if (K.fixed && K.fixed.B === 90) { const v = K.place === std || f.kind === 'dep'; const a = v ? Math.abs(P[0][1] - P[1][1]) : Math.abs(P[1][0] - P[0][0]), b = v ? Math.abs(P[2][0] - (i === 1 ? P[1][0] : 0)) : Math.abs(P[2][1] - P[1][1]); c = corner({ AB: Math.max(a, span * 0.1), BC: Math.max(b, span * 0.1), B: 90 }); }
  if (K.iso && i > 0) { const w = Math.abs(P[2][0] - P[1][0]) / 2, h = s.pts.p0[1]; c = [[w, h], [0, 0], [2 * w, 0]]; } else if (K.iso) { const w = (s.pts.p2[0] - s.pts.p1[0]) / 2; c = [[w, P[0][1]], [0, 0], [2 * w, 0]]; }
  if (K.place === std && !K.iso && !(K.fixed && K.fixed.B)) { if (c[2][0] - c[1][0] < span * 0.1) c[2] = [c[1][0] + span * 0.1, c[1][1]]; }
  const g = measure(c); if (!(g.AB > 0 && g.BC > 0 && g.B > 0.5 && g.B < 179.5)) return f;
  return clean({ ...f, g: [g.AB, g.BC, g.B] });
}

/* ---------- checking: whatever comes from a file or an older app is made whole or refused (null) ---------- */
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const r4 = x => +(+x).toPrecision(8);
/* figures that are not shapes: a graph (graphfig.js), a Venn diagram (vennfig.js), a number line (nlinefig.js), a chart (chartfig.js), a solid (solidfig.js) */
const OWN = { graph: GF, venn: VF, nline: LF, chart: CF, solid: SF };
export const apart = x => !!x && typeof x.kind === 'string' && own(OWN, x.kind), newApart = (kind, o) => OWN[kind].make(o), solids = SF.KINDS, writeApart = x => OWN[x.kind].write(x);
export function clean(x) {
  if (obj(x) && apart(x)) return OWN[x.kind].clean(x);      /* these have data of their own; everything here about shapes leaves them alone: known() is false */
  if (!obj(x) || typeof x.kind !== 'string' || !own(KINDS, x.kind)) return null;
  const f = { kind: x.kind }; if (x.kind === 'poly' && Number.isInteger(x.n) && x.n >= SIDES_MIN && x.n <= SIDES_MAX) f.n = x.n;
  if (x.kind === 'bear') f.n = Number.isInteger(x.n) && x.n >= 2 && x.n <= LEGS_MAX + 1 ? x.n : 2; if (x.eye === true && KINDS[x.kind].eye) f.eye = true; if (x.legs === true && x.kind === 'trap') f.legs = true;
  f.names = {}; f.val = {}; f.mark = {}; f.more = [];
  const b = base(f), have = new Map(); for (const p of b.pts) have.set(p, 'pt'); for (const [t, k] of [['seg', 'segs'], ['ang', 'angs'], ['circ', 'circ']]) for (const id in b[k]) have.set(id, t);
  const is = (id, t) => typeof id === 'string' && have.get(id) === t; let top = 0;
  for (const m of Array.isArray(x.more) ? x.more.slice(0, MAX_PARTS) : []) {
    if (have.size >= MAX_PARTS || !obj(m) || typeof m.id !== 'string' || !/^x[1-9]\d{0,5}$/.test(m.id) || have.has(m.id)) continue; let o = null;
    if (m.t === 'pt' && Array.isArray(m.by) && typeof m.by[0] === 'string' && own(RECIPES, m.by[0])) {
      const [k, ...a] = m.by, want = RECIPES[k], ok = a.length === want.length && [...want].every((w, i) => (w === '#' ? Number.isFinite(a[i]) && (k !== 'tan' || Math.abs(a[i]) === 1) : is(a[i], w === 'P' ? 'pt' : 'circ'))), ps = a.filter((_, i) => want[i] === 'P');
      if (ok && (k === 'cross' ? a[0] !== a[1] && a[2] !== a[3] : new Set(ps).size === ps.length)) o = { id: m.id, t: 'pt', by: [k, ...a.map(v => (typeof v === 'number' ? (k === 'on' ? r4(((v % 360) + 360) % 360) : v) : v))] };
    } else if (x.kind === 'bear' && m.t === 'ang' && Array.isArray(m.of) && m.of.length === 3 && b.norths.includes(m.of[0]) && m.of[1] === 'p' + m.of[0].slice(1) && is(m.of[2], 'pt') && m.of[2] !== m.of[1]) o = { id: m.id, t: 'ang', of: m.of.slice() };
    else if (['seg', 'ang', 'circ'].includes(m.t) && Array.isArray(m.of) && m.of.length === (m.t === 'ang' ? 3 : 2) && m.of.every(p => is(p, 'pt')) && new Set(m.of).size === m.of.length) o = { id: m.id, t: m.t, of: m.of.slice() };
    if (o) { f.more.push(o); have.set(o.id, o.t); top = Math.max(top, +o.id.slice(1)); }
  }
  f.k = Math.max(Number.isInteger(x.k) && x.k > 0 && x.k < 1e6 ? x.k : 1, top + 1);
  const used = new Set(), names = obj(x.names) ? x.names : {}; for (const [id, t] of have) if (t === 'pt' && !b.unnamed.includes(id) && own(names, id) && typeof names[id] === 'string' && NAME.test(names[id]) && !used.has(names[id])) { f.names[id] = names[id]; used.add(names[id]); }
  for (const [id, t] of have) if (t === 'pt' && !b.unnamed.includes(id) && !f.names[id]) { const c = KINDS[f.kind].centre && id === 'p0' && !used.has('O') ? 'O' : fresh('A', used).next().value; f.names[id] = c; used.add(c); }
  { const n = {}; for (const [id, t] of have) if (t === 'pt' && f.names[id]) n[id] = f.names[id]; f.names = n; }
  const val = obj(x.val) ? x.val : {}, mark = obj(x.mark) ? x.mark : {}, lab = obj(x.lab) ? x.lab : {}, L = {};
  for (const [id, t] of have) {
    const brg = t === 'ang' && x.kind === 'bear' && (/^a/.test(id) || isBrg(f.more.find(m => m.id === id)));
    if (brg) { const v = own(val, id) && obj(val[id]) ? val[id] : null, q = v && x.free !== true && B.QUADS.includes(v.q) ? v.q : ''; if (v && typeof v.t === 'string' && goodAt({ ...f, free: x.free === true }, id, v.t, q)) f.val[id] = q ? { t: v.t, q } : { t: v.t }; }
    else if ((t === 'seg' || t === 'ang') && own(val, id) && obj(val[id]) && (x.free === true ? freeText : goodText)(val[id].t)) f.val[id] = t === 'seg' && isNum(val[id].t) && val[id].u && UNITS.includes(val[id].u) ? { t: val[id].t, u: val[id].u } : { t: val[id].t };
    if ((t === 'seg' || t === 'ang' && !brg) && own(mark, id) && obj(mark[id])) { const m = {}; for (const k of t === 'seg' ? ['eq', 'par'] : ['eq']) if ([1, 2, 3].includes(mark[id][k])) m[k] = mark[id][k]; if (Object.keys(m).length) f.mark[id] = m; }
    if (own(lab, id) && Array.isArray(lab[id]) && lab[id].length === 2 && lab[id].every(v => Number.isFinite(v) && Math.abs(v) <= 600)) L[id] = lab[id].map(v => Math.round(v * 10) / 10);
  }
  f.lines = Number.isInteger(x.lines) ? Math.max(LINES_MIN, Math.min(LINES_MAX, x.lines)) : SIZES.m; f.u = UNITS.includes(x.u) ? x.u : '';
  if (KINDS[x.kind].arc && Array.isArray(x.g) && x.g.length === KINDS[x.kind].on && x.g.every(v => Number.isFinite(v) && v > 0.1 && v < 360) && Math.abs(x.g.reduce((a, b) => a + b, 0) - 360) < 0.1) f.g = x.g.map(r4);
  if (KINDS[x.kind].quad && goodG(f, x.g)) f.g = x.g.map(r4);
  if (x.kind !== 'bear' && !KINDS[x.kind].arc && !KINDS[x.kind].quad && Array.isArray(x.g) && x.g.length === 3 && x.g.every(Number.isFinite) && x.g[0] > 0 && x.g[1] > 0 && x.g[0] < 1e8 && x.g[1] < 1e8 && x.g[0] / x.g[1] < 1e4 && x.g[1] / x.g[0] < 1e4 && (['circle', 'diam'].includes(f.kind) ? x.g[2] >= 0 && x.g[2] < 360 : f.kind === 'angle' ? x.g[2] > 0 && x.g[2] <= 360 : x.g[2] > 0 && x.g[2] < 180)) f.g = x.g.map(r4);
  if (x.kind === 'bear' && Array.isArray(x.g) && x.g.length === 2 * (f.n - 1) && x.g.every((v, i) => Number.isFinite(v) && (i % 2 ? v >= 0 && v < 360 : v > 1e-6 && v < 1e8))) f.g = x.g.map(r4);
  if (x.kind === 'bear' && x.brg === 'c') f.brg = 'c'; if (x.kind === 'bear' && x.pole === true) f.pole = true;
  if (x.alt === 1 || (x.kind === 'bear' || KINDS[x.kind].quad) && [2, 3].includes(x.alt)) f.alt = x.alt; if (x.one === true) f.one = true; if (x.rest === true) f.rest = true;
  if (Object.keys(L).length) f.lab = L;
  if (LEAN.includes(f.kind) && Number.isFinite(x.turn) && Math.abs(x.turn) <= 360) { const t = r1(((x.turn + 540) % 360) - 180); if (t) f.turn = t; }
  if (x.free === true && f.kind !== 'ink') f.free = true;
  if (Number.isFinite(x.w)) f.w = Math.round(Math.max(W_MIN, Math.min(W_MAX, x.w)));
  if (x.cons !== undefined && canCons(f)) { const l = cleanCons(x.cons, f, have); if (l.length) { f.cons = l; f.k = Math.max(f.k, ...l.map(c => +c.id.slice(1) + 1)); } }
  if (x.set !== undefined && f.kind !== 'ink') { const l = cleanSet(x.set); if (l.length) { f.set = l; if (x.dim === true) f.dim = true; } }
  const ink = cleanInk(x.ink, f.kind === 'ink'); if (f.kind === 'ink') { if (!ink) return null; f.size = Array.isArray(x.size) && x.size.length === 2 && x.size.every(v => Number.isFinite(v) && v >= 1 && v <= 4000) ? x.size.map(r2) : [f.w || W_MIN, f.lines * 32]; delete f.rest; } if (ink) f.ink = ink;
  return f;
}
/* strokes: lists of x, y, x, y ... A drawing's own are kept to a hundredth of a unit, far finer than a finger's report */
export const INK_MAX = 5000, STROKES_MAX = 80, W_MIN = 100, W_MAX = 518;
const r1 = v => Math.round(v * 10) / 10 || 0, r2 = v => Math.round(v * 100) / 100 || 0, r5 = v => Math.round(v * 1e5) / 1e5 || 0;
export const inkSize = l => (l || []).reduce((n, s) => n + s.length, 0);
function cleanInk(l, own_) {
  if (!Array.isArray(l)) return null; const o = [], most = own_ ? 4000 : 60, r = own_ ? r2 : r5; let n = 0;
  for (const s of l.slice(0, STROKES_MAX)) { if (!Array.isArray(s) || s.length < 4 || s.length % 2 || n + s.length > INK_MAX || !s.every(v => Number.isFinite(v) && Math.abs(v) <= most)) continue; n += s.length; o.push(s.map(r)); }
  return o.length ? o : null;
}
/* a shape's added strokes against its first two points a, b, and back: x along a to b, y square to it */
export const inkIn = (s, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], z = dx * dx + dy * dy || 1, o = []; for (let i = 0; i < s.length; i += 2) { const x = s[i] - a[0], y = s[i + 1] - a[1]; o.push((x * dx + y * dy) / z, (y * dx - x * dy) / z); } return o; };
export const inkOut = (s, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], o = []; for (let i = 0; i < s.length; i += 2) o.push([a[0] + s[i] * dx - s[i + 1] * dy, a[1] + s[i] * dy + s[i + 1] * dx]); return o; };
/* a figure made by a later StudyFolio, of a kind this one does not know: kept as it is and shown as a box that says so (tools.md
   section 4). Only plain data of a sensible size */
export const known = f => !!f && own(KINDS, f.kind);
function plain(x, d = 0) { if (x === null || typeof x === 'boolean') return true; if (typeof x === 'number') return Number.isFinite(x); if (typeof x === 'string') return x.length <= 200; if (typeof x !== 'object' || d > 8) return false; return Object.keys(x).every(k => k !== '__proto__' && k.length <= 40 && plain(x[k], d + 1)); }
export const foreign = x => obj(x) && typeof x.kind === 'string' && /^[a-z]{1,16}$/.test(x.kind) && !own(KINDS, x.kind) && !apart(x) && !(x.kind in {}) && plain(x) && JSON.stringify(x).length <= 40000;
export const linesOf = f => Math.max(f.kind === 'poly' && nOf(f) > 6 ? 6 : LINES_MIN, Number.isInteger(f.lines) ? Math.min(LINES_MAX, f.lines) : SIZES.m);      /* a side of a many-sided polygon must stay long enough to touch */
/* exactly what clean would give: nothing extra, nothing missing */
export const figOk = x => { if (foreign(x)) return true; const c = clean(x); return !!c && JSON.stringify(c) === JSON.stringify(x); };
