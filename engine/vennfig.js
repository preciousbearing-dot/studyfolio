/* A Venn diagram as a figure of a note (spec tools.md DIA-05): what is kept, where everything stands, and what it says. No drawing here
   (venndraw.js) and no sums (venn.js). { kind:'venn', n: 2 | 3, names, v: { id: text }, sh: the shaded parts, rest, size, lines }.
   Ids: a part by its number ('0' to '7'), or a total ('u' all, 'a', 'iab', 'any' ...), as venn.js has them. */
import { PITCH, RULE, W, show } from './graphfig.js';
import * as V from './venn.js';

export { PITCH, RULE, W, show };
export const NAME_MAX = 10, VAL_MAX = 12, SCALE = { s: 0.84, m: 1, l: 1.14 };
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), wide = t => 9.6 * [...t].length;
export const NAME = /^\p{L}[\p{L}\d]*$/u;
export function nameWhy(f, i, t) { return !t ? 'A set needs a name' : [...t].length > NAME_MAX ? `Up to ${NAME_MAX} letters` : !NAME.test(t) ? 'Letters only, such as M or Maths' : /^[ξ∅]/.test(t) ? 'That sign has its own meaning' : f.names.some((q, k) => k !== i && q === t) ? `Another set is called ${t}` : ''; }

/* ---------- what each number is of, in the words and signs of his book ---------- */
const ORDER = { 2: ['u', 'a', 'b', '3', '1', '2', '0', 'oab', 'one'], 3: ['u', 'a', 'b', 'c', '7', '3', '5', '6', '1', '2', '4', '0', 'iab', 'iac', 'ibc', 'any', 'one', 'two', 'more', 'oab', 'oac', 'obc'] };
export const ids = f => ORDER[f.n], has = (f, id) => ORDER[f.n].includes(id), isPart = id => /^[0-7]$/.test(id || '');
/* the totals that have no place inside the drawing: they are written in a line under it */
export const under = f => ORDER[f.n].filter(id => !isPart(id) && !['u', 'a', 'b', 'c'].includes(id));
export function titleOf(f, id) {
  const [A, B, C] = f.names, two = p => [...p].map(c => f.names['abc'.indexOf(c)]);
  if (id === 'u') return 'n(ξ)'; if (/^[abc]$/.test(id)) return `n(${f.names['abc'.indexOf(id)]})`; if (/^i/.test(id)) return `n(${two(id.slice(1)).join('∩')})`; if (/^o[abc]{2}$/.test(id)) return `n(${two(id.slice(1)).join('∪')})`;
  if (id === 'any') return `n(${[A, B, C].join('∪')})`; if (id === 'one') return 'Exactly one'; if (id === 'two') return 'Exactly two'; if (id === 'more') return 'At least two';
  const l = f.names.slice(0, f.n).filter((_, i) => +id & 1 << i); if (!l.length) return f.n === 2 ? 'Neither' : 'None of them'; if (l.length === f.n) return f.n === 2 ? `${A} and ${B}` : 'All three'; return l.join(' and ') + ' only';
}

/* ---------- sums, kept for the drawing they belong to ---------- */
const SOLVED = new WeakMap();
export const solve = f => { let s = SOLVED.get(f); if (!s) SOLVED.set(f, s = V.solve(f.n, f.v)); return s; };
/* what the app has worked out: id → text, only what is the same in every case and not typed */
export function worked(f) { const s = solve(f), o = {}; if (s.err || s.half.length) return o; for (const id of ORDER[f.n]) if (!f.v[id] && s.parts[id].lo === s.parts[id].hi) o[id] = show(s.parts[id].lo); return o; }

/* ---------- where everything stands ---------- */
const R0 = { 2: 80, 3: 90 }, HIGH = { 2: 240, 3: 346 }, WIDE = { 2: 400, 3: 420 };
const ring = n => (n === 2 ? [[-48, 0], [48, 0]] : [[-54, -34], [54, -34], [0, 58]]);
/* the middle of a part: where the largest box shaped like a number fits, and how wide a number may be there. In the size of 'm' */
const MID = {};
function middle(n) {
  if (MID[n]) return MID[n]; const C = ring(n), r = R0[n], at = (x, y) => C.reduce((m, c, i) => (Math.hypot(x - c[0], y - c[1]) < r ? m | 1 << i : m), 0), o = {};
  const fits = (m, x, y, a, b) => { for (let i = -4; i <= 4; i++) { const u = a * i / 4, v = b * i / 4; if (at(x + u, y - b) !== m || at(x + u, y + b) !== m || at(x - a, y + v) !== m || at(x + a, y + v) !== m) return false; } return true; };
  for (let m = 1; m < 1 << n; m++) { let best = null, t = 0; for (let y = -r - 60; y <= r + 60; y += 2) for (let x = -r - 60; x <= r + 60; x += 2) { if (at(x, y) !== m) continue; while (fits(m, x, y, 19 * (t + .04), 9 * (t + .04))) { t += .04; best = [x, y]; } } let w = 10; while (w < 90 && fits(m, best[0], best[1], w + 1, 10)) w++; o[m] = [...best, w * 2]; }
  return MID[n] = o;
}
const CACHE = new WeakMap();
export function dims(f) {
  let d = CACHE.get(f); if (d) return d; const k = SCALE[f.size], r = R0[f.n] * k, bw = Math.round(WIDE[f.n] * k), bx = 2, by = 6, low = under(f).filter(id => f.v[id]);
  /* the totals under it, as many to a line as there is room for */
  const chips = []; let x = bx, line = 0; for (const id of low) { const w = wide(`${titleOf(f, id)} = ${f.v[id]}`) + 18; if (x > bx && x + w > W) { x = bx; line++; } chips.push({ id, x, line, w: Math.min(w, W - bx) }); x += w + 8; }
  const box = Math.ceil((HIGH[f.n] * k + by + 6) / PITCH), rows = chips.length ? line + 1 : 0; d = { lines: box + rows, h: (box + rows) * PITCH, bx, by, bw, bh: box * PITCH - by - 6, r, k };
  const cx = bx + bw / 2, cy = by + d.bh / 2 + (f.n === 2 ? 12 : -7 * k + 2); d.c = ring(f.n).map(([a, b]) => [cx + a * k, cy + b * k]); const M = middle(f.n); d.at = {}; for (const m in M) d.at[m] = [cx + M[m][0] * k, cy + M[m][1] * k, M[m][2] * k]; d.at[0] = [bx + bw - 40, by + d.bh - 20, 68];
  /* a set's name stands outside its circle: [middle, line it is written on, room] */
  const side = (bw - 16) / 2; d.name = d.c.map((c, i) => (i === 2 ? [c[0], c[1] + r + 22, bw - 170] : [cx + (i ? 1 : -1) * Math.min(side / 2 + 2, 74 * k + 6), d.c[i][1] - r - 9, Math.min(side - 4, 150 * k)])); d.all = [bx + 10, by + 21, 110];
  for (const c of chips) c.y = (box + c.line + 1) * PITCH - 7 - (PITCH - RULE); d.chips = chips; CACHE.set(f, d); return d;
}
export const nameText = (f, i) => { const id = 'abc'[i], v = f.v[id] || f.rest && worked(f)[id]; return v ? `${f.names[i]} (${v})` : f.names[i]; };
export const inside = (f, x, y) => { const d = dims(f); return x >= d.bx && x <= d.bx + d.bw && y >= d.by && y <= d.by + d.bh; };
/* the part under a finger, or a name or a total: an id, or null off the drawing */
export function hit(f, x, y) {
  const d = dims(f); for (const c of d.chips) if (x >= c.x - 4 && x <= c.x + c.w + 4 && y > c.y - 24 && y <= c.y + 8) return c.id; if (!inside(f, x, y)) return null;
  const m = d.c.reduce((s, c, i) => (Math.hypot(x - c[0], y - c[1]) < d.r ? s | 1 << i : s), 0); if (m) return String(m);
  for (let i = 0; i < f.n; i++) { const [a, b, w] = d.name[i], half = Math.min(w, wide(nameText(f, i)) + 26) / 2; if (Math.abs(x - a) <= Math.max(24, half) && y > b - 26 && y < b + 10) return 'abc'[i]; }
  return x < d.all[0] + Math.max(44, wide('ξ = ' + (f.v.u || '')) + 8) && y < d.all[1] + 16 ? 'u' : '0';
}
/* the lines of the shading: slanting strokes, each cut where it leaves a shaded part. holes: [x, y, w, h] kept clear for the writing */
export function hatch(f, sh = f.sh, gap = 8, holes = []) {
  const d = dims(f), o = []; if (!sh) return o; const [x0, y0, x1, y1] = [d.bx, d.by, d.bx + d.bw, d.by + d.bh], q = Math.SQRT1_2;
  for (let s = x0 + y0 + gap; s < x1 + y1; s += gap) {      /* the line x + y = s, walked by x */
    const a = Math.max(x0, s - y1), b = Math.min(x1, s - y0), cut = [a, b]; for (const c of d.c) { const e = (c[0] + c[1] - s) * q; if (Math.abs(e) >= d.r) continue; const m = c[0] - e * q, w = Math.sqrt(d.r * d.r - e * e) * q; cut.push(m - w, m + w); }
    const gone = holes.map(([x, y, w, h]) => [Math.max(x, s - y - h), Math.min(x + w, s - y)]).filter(g => g[0] < g[1]); cut.push(...gone.flat());
    const l = cut.filter(x => x >= a && x <= b).sort((u, v) => u - v); let from = null; for (let i = 1; i < l.length; i++) { const mid = (l[i - 1] + l[i]) / 2, m = d.c.reduce((z, c, j) => (Math.hypot(mid - c[0], s - mid - c[1]) < d.r ? z | 1 << j : z), 0), on = sh >> m & 1 && !gone.some(g => mid > g[0] && mid < g[1]); if (on && from === null) from = l[i - 1]; if (from !== null && (!on || i === l.length - 1)) { const to = on ? l[i] : l[i - 1]; if (to - from > .5) o.push([[from, s - from], [to, s - to]]); from = null; } }
  }
  return o;
}

/* ---------- changing it: a new figure each time, or null ---------- */
export const setText = (f, id, t) => { if (!has(f, id)) return null; const v = { ...f.v }; if (t) v[id] = t; else delete v[id]; return clean({ ...f, v }); };
export const rename = (f, i, t) => (nameWhy(f, i, t) ? null : clean({ ...f, names: f.names.map((q, k) => (k === i ? t : q)) }));
export const shade = (f, sh) => clean({ ...f, sh }), flip = (f, m) => shade(f, f.sh ^ 1 << m);
/* two sets become three with what is known kept: A∩B then is the total of the two, and A only is no longer known. Back again likewise */
export function sets(f, n) {
  if (n === f.n) return f; const v = {}; for (const id of ['u', 'a', 'b', '0', 'one']) if (f.v[id]) v[id] = f.v[id]; delete v.one; delete v[0]; if (n === 3) { if (f.v[3]) v.iab = f.v[3]; if (f.v.oab) v.oab = f.v.oab; } else { if (f.v.iab) v[3] = f.v.iab; if (f.v.oab) v.oab = f.v.oab; }
  return clean({ ...f, n, v, sh: 0 });
}
export const blank = f => !Object.keys(f.v).length && !f.sh;
export const next = (f, id) => { const l = ORDER[f.n].slice(0, f.n + 1 + (1 << f.n)), i = l.indexOf(id); return i < 0 ? null : l[i + 1] || null; };
export const beside = (f, id, by) => { const l = ORDER[f.n], i = l.indexOf(id) + by; return l.slice(0, f.n + 1 + (1 << f.n))[i] || null; };

export const make = (o = {}) => clean({ kind: 'venn', n: o.n || 2, size: o.size || 'm' });
export function clean(x) {
  if (!obj(x) || x.kind !== 'venn') return null; const f = { kind: 'venn', n: x.n === 3 ? 3 : 2, names: ['A', 'B', 'C'], v: {}, sh: 0 }, n = Array.isArray(x.names) ? x.names : []; f.names = f.names.map((d, i) => (typeof n[i] === 'string' && !nameWhy({ names: [] }, i, n[i]) ? n[i] : d)); if (new Set(f.names).size < 3) f.names = fresh(f.names);
  if (obj(x.v)) for (const id of ORDER[f.n]) if (own(x.v, id) && typeof x.v[id] === 'string' && x.v[id].length <= VAL_MAX && !V.count(x.v[id]).why) f.v[id] = x.v[id];
  f.sh = Number.isInteger(x.sh) && x.sh >= 0 && x.sh <= V.full(f.n) ? x.sh : 0; if (x.rest === true) f.rest = true; f.size = typeof x.size === 'string' && own(SCALE, x.size) ? x.size : 'm'; f.lines = dims(f).lines; return f;
}
/* two names the same: the later one takes the next letter that is free. The third set waits unseen while there are two */
const fresh = l => l.reduce((o, t) => [...o, o.includes(t) ? [...'ABCDEFG'].find(c => !o.includes(c) && !l.includes(c)) : t], []);

/* ---------- in words ---------- */
export const shadeName = f => { const t = f.sh ? V.setName(f.n, f.names, f.sh) : ''; return t && [...t.replace(/\p{L}+/gu, 'A')].length <= 13 ? t : ''; };
export function write(f) {
  const o = [`Venn diagram of ${f.names.slice(0, f.n - 1).join(', ')} and ${f.names[f.n - 1]}`]; for (const id of ORDER[f.n]) if (f.v[id]) o.push(`${titleOf(f, id)} ${isPart(id) || !/^n/.test(titleOf(f, id)) ? '' : '= '}${f.v[id]}`.replace('  ', ' '));
  if (f.rest) { const w = worked(f), l = ORDER[f.n].filter(id => w[id] && isPart(id)); if (l.length) o.push('Worked out: ' + l.map(id => `${titleOf(f, id)} ${w[id]}`).join(', ')); }
  if (f.sh) o.push(shadeName(f) ? `${shadeName(f)} is shaded` : `Shaded: ${V.masks(f.n).filter(m => f.sh >> m & 1).map(m => titleOf(f, String(m)).toLowerCase() === 'all three' ? 'all three' : titleOf(f, String(m))).join(', ')}`); return o.join('. ') + '.';
}
/* what is wrong, or null */
export function trouble(f) {
  const s = solve(f); if (s.err) { if (s.err.text) return { text: s.err.text + '.', ids: s.err.ids }; const by = ORDER[f.n].filter(id => s.err.ids.includes(id)), l = by.slice(0, 4).map(id => `${titleOf(f, id)} = ${f.v[id]}`), more = by.length > 4;
    return { text: l.length === 1 ? `${l[0]} cannot be.` : `${more ? l.join(', ') + ' and the rest' : l.slice(0, -1).join(', ') + ' with ' + l[l.length - 1]} cannot ${l.length === 2 ? 'both' : 'all'} be true.`, ids: s.err.ids }; }
  if (s.half.length) { const m = String(s.half[0]); return { text: `That makes ${titleOf(f, m)} ${show(s.parts[m].lo)}, not a whole number.`, ids: [] }; } return null;
}
/* the one line above the keys. more: the app has something to show that he has not typed */
export function say(f, id) {
  const bad = trouble(f); if (bad) return { text: bad.text, bad: true }; const s = solve(f), more = Object.keys(worked(f)).length > 0 && Object.keys(f.v).length > 0, x = s.letter && s.x && s.x.lo === s.x.hi ? `${s.letter} = ${show(s.x.lo)}. ` : '';
  if (id) { if (f.rest) { const q = V.span(s, id); if (f.v[id] && s.letter && V.count(f.v[id]).l && s.x.lo === s.x.hi) return { text: `${f.v[id]} = ${show(q.lo)}.`, more }; if (!f.v[id]) return { text: q.lo === q.hi ? `It must be ${show(q.lo)}.` : `${q.lo > 0 ? `At least ${show(q.lo)}` : 'Not fixed yet'}${Number.isFinite(q.hi) ? `${q.lo > 0 ? ', at' : ': at'} most ${show(q.hi)}` : ''}.`, more }; } return { text: f.v[id] ? 'Type to change it.' : 'A number, x, or a sum like 30−x.', more }; }
  if (!Object.keys(f.v).length) return { text: f.sh ? (shadeName(f) ? `Shaded: ${shadeName(f)}` : 'Touch a part to type its number.') : 'Touch a part, a name or ξ to type its number.' };
  return { text: f.rest && x ? x + (s.fixed ? 'Every part is known.' : '') : s.fixed ? (f.rest || !more ? 'Every part is known.' : 'Enough is given to find every part.') : more && !f.rest ? 'Some parts can be worked out now.' : 'Not enough is given yet to find every part.', more };
}
