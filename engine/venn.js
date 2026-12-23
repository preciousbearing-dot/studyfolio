/* Venn diagrams (spec tools.md DIA-05): the sums only. The parts of the diagram are numbered by the sets they are in: 1 is A, 2 is B,
   4 is C, so 3 is in A and B only, 7 in all three, 0 in none. Every total a question gives (n(A), n(A∩B), at least two ...) is some of
   the parts added up, and what he types is a number or one letter's sum such as 30−x. That makes linear equations; together with
   "no part is less than 0" they fix a part, bound it, or cannot be. Nothing is told that is not the same in every case. */

export const masks = n => Array.from({ length: 1 << n }, (_, m) => m), bits = m => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1);
/* what a question may give, beside the parts themselves: id → the parts it adds up. s is a set's letter in ids: a, b, c */
const BIT = { a: 1, b: 2, c: 4 };
export function totals(n) {
  const M = masks(n), o = { a: M.filter(m => m & 1), b: M.filter(m => m & 2) }; if (n > 2) o.c = M.filter(m => m & 4); o.u = M;
  for (const p of n > 2 ? ['ab', 'ac', 'bc'] : ['ab']) { const [x, y] = [BIT[p[0]], BIT[p[1]]]; if (n > 2) o['i' + p] = M.filter(m => m & x && m & y); o['o' + p] = M.filter(m => m & (x | y)); }
  if (n > 2) o.any = M.filter(Boolean); o.one = M.filter(m => bits(m) === 1); if (n > 2) { o.two = M.filter(m => bits(m) === 2); o.more = M.filter(m => bits(m) > 1); } return o;
}

/* ---------- a count as he writes it: 12, 0.35, x, 2x, 30−x, x+5, (x+2) ---------- */
/* { k, b, l }: k + b·l, l the letter or ''. Or { why, unfinished } */
export function count(t) {
  if (/[\d.]\s+[\d.]/.test(t)) return { why: 'One number, or a sum such as 30−x' };
  const s = String(t).replace(/-/g, '−').replace(/\s/g, ''), p = /^\((.*)\)$/.exec(s), e = p && !/[()]/.test(p[1]) ? p[1] : s; if (!e) return { why: 'A number', unfinished: true };
  if (/[()]/.test(e)) return { why: 'Write it without brackets', unfinished: /^\([^()]*$/.test(e) }; if (!/^[\d.+−\p{L}]+$/u.test(e)) return { why: 'A number, or a sum such as 30−x' };
  let k = 0, b = 0, l = '', i = 0; const R = /([+−]?)(\d{1,7}(?:\.\d{0,4})?|\.\d{1,4})?(\p{Ll})?/uy;
  while (i < e.length) { R.lastIndex = i; const m = R.exec(e); if (!m || !m[2] && !m[3]) { const rest = e.slice(i); return /^[+−]?\.?$/.test(rest) ? { why: 'It is not finished', unfinished: true } : { why: 'A number, or a sum such as 30−x' }; } if (i && !m[1]) return { why: 'A number, or a sum such as 30−x' }; if (m[3] && l && m[3] !== l) return { why: 'One letter only' };
    const v = (m[1] === '−' ? -1 : 1) * (m[2] ? +m[2] : 1); if (m[3]) { l = m[3]; b += v; } else k += v; i = R.lastIndex; }
  return { k: tidy(k), b: tidy(b), l: b ? l : '' };
}
const tidy = v => +v.toPrecision(12) || 0, EPS = 1e-9;

/* ---------- what follows from what is given ---------- */
/* given: { '3': text, a: text, iab: text ... }: part numbers and ids of totals(n). Gives
   { parts: { id: { lo, hi } }, x: { lo, hi, l } , err, whole }: every part and total with the least and the most it can be (hi may be
   Infinity), equal when it is fixed. err: { ids, text } when the numbers cannot all be true */
export function solve(n, given) {
  const T = totals(n), M = masks(n), N = M.length, all = { ...Object.fromEntries(M.map(m => [m, [m]])), ...T }; let letter = ''; const eqs = [], ids = [];
  for (const id in given) { if (!all[id] || !given[id]) continue; const c = count(given[id]); if (c.why) continue; if (c.l) { if (letter && c.l !== letter) return { err: { ids: [id], text: 'One letter for the whole diagram' }, parts: {} }; letter = c.l; } const r = Array(N + 2).fill(0); for (const m of all[id]) r[m] = 1; r[N] = -c.b; r[N + 1] = c.k; eqs.push(r); ids.push(id); }
  const scale = Math.max(1, ...eqs.map(r => Math.abs(r[N + 1]))), eps = EPS * scale;
  const run = rows => {
    const A = rows.map(r => r.slice()), piv = []; let row = 0;
    /* the letter is worked out first, then the parts: a part stays free sooner than the letter */
    for (const c of [N, ...M].slice(letter ? 0 : 1)) { let p = -1; for (let i = row; i < A.length; i++) if (Math.abs(A[i][c]) > EPS && (p < 0 || Math.abs(A[i][c]) > Math.abs(A[p][c]))) p = i; if (p < 0) continue; [A[row], A[p]] = [A[p], A[row]]; const d = A[row][c]; A[row] = A[row].map(v => v / d); for (let i = 0; i < A.length; i++) if (i !== row && Math.abs(A[i][c]) > EPS) { const q = A[i][c]; A[i] = A[i].map((v, j) => (Math.abs(v - q * A[row][j]) < EPS * (j > N ? scale : 1) ? 0 : v - q * A[row][j])); } piv[c] = row++; }
    if (A.slice(row).some(r => Math.abs(r[N + 1]) > eps)) return null;
    const free = [N, ...M].slice(letter ? 0 : 1).filter(c => piv[c] === undefined), as = c => (piv[c] === undefined ? { k: 0, f: free.map(q => (q === c ? 1 : 0)) } : { k: A[piv[c]][N + 1], f: free.map(q => -A[piv[c]][q] || 0) }), P = M.map(as), I = P.map(p => [...p.f, p.k]);
    const bound = e => { /* least and most of e.k + e.f·free with every part 0 or more: each free one is taken out in turn (Fourier and Motzkin) */
      let S = I.map(r => [...r.slice(0, -1), 0, r[r.length - 1]]); const w = free.length; S.push([...e.f, -1, e.k], [...e.f.map(v => -v), 1, -e.k]);
      for (let j = 0; j < w; j++) { const up = S.filter(r => r[j] > EPS), dn = S.filter(r => r[j] < -EPS), o = S.filter(r => Math.abs(r[j]) <= EPS); for (const u of up) for (const d of dn) o.push(u.map((v, q) => v / u[j] - d[q] / d[j])); S = slim(o, eps); if (S.some(r => r.slice(0, -1).every(v => Math.abs(v) <= EPS) && r[w + 1] < -eps * 10)) return null; }
      let lo = -Infinity, hi = Infinity; for (const r of S) { const c = r[w], k = r[w + 1]; if (c > EPS) lo = Math.max(lo, -k / c); else if (c < -EPS) hi = Math.min(hi, k / -c); else if (k < -eps * 10) return null; } return lo > hi + eps * 10 ? null : { lo: near(lo), hi: near(hi) }; };
    const sum = l => l.reduce((o, m) => ({ k: o.k + P[m].k, f: o.f.map((v, j) => v + P[m].f[j]) }), { k: 0, f: free.map(() => 0) }); return { bound, sum, x: letter ? as(N) : null };
  };
  const near = v => (Number.isFinite(v) ? (Math.abs(v - Math.round(v)) < 1e-7 * Math.max(1, scale / 1e3) ? Math.round(v) || 0 : tidy(v)) : v);
  const s = run(eqs), ok = s && s.bound(s.sum([0])); if (!ok) {
    /* the shortest story of what is wrong: take each away in turn, and keep only those that matter */
    let keep = eqs.map((_, i) => i); for (const i of keep.slice()) { const l = keep.filter(j => j !== i), t = run(l.map(j => eqs[j])); if (!t || !t.bound(t.sum([0]))) keep = l; } return { err: { ids: keep.map(i => ids[i]) }, parts: {}, letter };
  }
  const parts = {}; for (const id in all) parts[id] = s.bound(s.sum(all[id]));
  const plain = eqs.every((r, i) => { const c = count(given[ids[i]]); return Number.isInteger(c.k) && Number.isInteger(c.b); }), fixed = M.every(m => parts[m].lo === parts[m].hi);
  /* people cannot be cut in half: whole numbers in, whole numbers out */
  const half = plain ? M.filter(m => parts[m].lo === parts[m].hi && !Number.isInteger(parts[m].lo)) : [];
  return { parts, letter, x: s.x ? s.bound(s.x) : null, fixed, half, whole: plain };
}
const slim = (S, eps) => { const o = new Map(); for (const r of S) { const z = Math.max(...r.slice(0, -1).map(Math.abs)); if (z <= EPS) { if (r[r.length - 1] < -eps * 10) return [r]; continue; } const q = r.map(v => v / z), k = q.slice(0, -1).map(v => v.toFixed(7)).join(); const h = o.get(k); if (!h || h[h.length - 1] > q[q.length - 1]) o.set(k, q); } return [...o.values()]; };
/* least and most as counts: 2.3 to 5.8 people is 3 to 5 */
export const span = (s, id) => { const b = s.parts[id]; return b && (s.whole && b.lo !== b.hi ? { lo: Math.ceil(b.lo - 1e-9), hi: Number.isFinite(b.hi) ? Math.floor(b.hi + 1e-9) : b.hi } : b); };

/* ---------- sets in signs: what is shaded, and shading what he types ---------- */
/* a region of the diagram as a number: bit m stands for part m */
export const full = n => (1 << (1 << n)) - 1, own = (n, i) => masks(n).reduce((s, m) => (m & 1 << i ? s | 1 << m : s), 0);
/* A∩B′, (A∪B)′, A∪(B∩C), with the letters of the diagram. { r } or { why, unfinished } */
export function readSet(n, names, text) {
  const t = String(text).replace(/\s/g, '').replace(/'/g, '′').replace(/[nN]\((.*)\)$/, '$1'), F = full(n); let i = 0; const stop = (why, unfinished) => { throw { why, unfinished }; };
  const atom = () => { const c = t[i]; let v; if (c === undefined) stop('It is not finished', true); if (c === '(') { i++; v = any(); if (t[i] === undefined) stop('A bracket is open', true); if (t[i] !== ')') stop('Put ∩ or ∪ between two sets'); i++; } else if (c === 'ξ' || /^U(?!\p{L})/u.test(t.slice(i)) && !names.includes('U')) { i++; v = F; } else if (c === '∅') { i++; v = 0; } else { const w = /^\p{L}[\p{L}\d]*/u.exec(t.slice(i)), k = w ? names.slice(0, n).indexOf(w[0]) : -1; if (k < 0) stop(!w ? 'A set’s letter is missing' : names.slice(0, n).some(q => w[0].startsWith(q)) ? 'Put ∩ or ∪ between two sets' : `There is no set ${w[0]}`); i += w[0].length; v = own(n, k); } while (t[i] === '′') { i++; v = F & ~v; } return v; };
  /* A∩B∪C can be read two ways, so it is asked about */
  const any = () => { let v = atom(), op = ''; while (t[i] === '∩' || t[i] === '∪') { const o = t[i++]; if (op && o !== op) stop('Put brackets round what goes first'); op = o; const w = atom(); v = o === '∩' ? v & w : v | w; } return v; };
  try { const r = any(); if (i < t.length) stop(t[i] === ')' ? 'That bracket was not opened' : 'Put ∩ or ∪ between two sets'); return { r }; } catch (e) { if (!e.why) throw e; return e; }
}
/* the shortest way to write a region: found once for 2 sets and once for 3 by building every region up from the letters */
const BOOK = {};
function book(n) {
  if (BOOK[n]) return BOOK[n]; const F = full(n), best = new Map(), at = []; const put = (r, c, o, e) => { const h = best.get(r); if (h && h.c <= c) return; best.set(r, { c, o, e }); (at[c] = at[c] || []).push(r); };
  for (let i = 0; i < n; i++) put(own(n, i), 1, '', i); put(F, 1, '', 'ξ'); put(0, 1, '', '∅');
  for (let c = 1; c < 24 && best.size <= F; c++) { for (const r of (at[c] || []).filter(r => best.get(r).c === c)) put(F & ~r, c + 1, '′', [r]); for (let a = 1; a * 2 <= c; a++) for (const x of (at[a] || []).filter(r => best.get(r).c === a)) for (const y of (at[c - a] || []).filter(r => best.get(r).c === c - a)) { put(x & y, c + 1, '∩', [x, y]); put(x | y, c + 1, '∪', [x, y]); } }
  return BOOK[n] = best;
}
export function setName(n, names, r) {
  const B = book(n), say = (q, up) => { const h = B.get(q); if (typeof h.e === 'number') return names[h.e]; if (typeof h.e === 'string') return h.e; if (h.o === '′') { const k = B.get(h.e[0]); return typeof k.e === 'object' && k.o !== '′' ? `(${say(h.e[0], '')})′` : say(h.e[0], '′') + '′'; } const l = h.e.map(x => say(x, h.o)).join(h.o); return up && up !== h.o ? `(${l})` : l; }; return B.has(r) ? say(r, '') : '';
}
