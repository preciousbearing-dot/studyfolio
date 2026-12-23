/* The number line (spec tools.md DIA-05): sums only. A set of numbers is a list of pieces, apart and in order:
   { a, ac, b, bc }: from a to b, ac and bc true when the end belongs (closed, a filled dot). a may be −Infinity, b Infinity, never closed. */
export const INF = Infinity;
const ok = p => p.a < p.b || p.a === p.b && p.ac && p.bc;
/* one list in order, pieces that touch or lie over each other made one */
export function tidy(l) {
  const o = []; for (const p of l.filter(ok).map(p => ({ a: p.a, ac: p.a > -INF && !!p.ac, b: p.b, bc: p.b < INF && !!p.bc })).sort((p, q) => p.a - q.a || (q.ac ? 1 : 0) - (p.ac ? 1 : 0))) {
    const e = o[o.length - 1]; if (e && (p.a < e.b || p.a === e.b && (p.ac || e.bc))) { if (p.b > e.b) { e.b = p.b; e.bc = p.bc; } else if (p.b === e.b) e.bc = e.bc || p.bc; } else o.push(p); } return o;
}
export const holds = (l, x) => l.some(p => (x > p.a || x === p.a && p.ac) && (x < p.b || x === p.b && p.bc));
export const either = (l, m) => tidy([...l, ...m]);
export const both = (l, m) => tidy(l.flatMap(p => m.map(q => ({ a: Math.max(p.a, q.a), ac: p.a === q.a ? p.ac && q.ac : p.a > q.a ? p.ac : q.ac, b: Math.min(p.b, q.b), bc: p.b === q.b ? p.bc && q.bc : p.b < q.b ? p.bc : q.bc }))));
export function outside(l) { const o = []; let a = -INF, ac = false; for (const p of tidy(l)) { o.push({ a, ac, b: p.a, bc: !p.ac }); a = p.b; ac = !p.bc; } o.push({ a, ac, b: INF, bc: false }); return tidy(o.filter(p => !(p.a === INF || p.b === -INF))); }

/* ---------- in signs ---------- */
const FLIP = { '<': '>', '>': '<', '≤': '≥', '≥': '≤', '=': '=', '≠': '≠' };
const one = (s, n) => ({ '<': [{ a: -INF, b: n }], '>': [{ a: n, b: INF }], '≤': [{ a: -INF, b: n, bc: true }], '≥': [{ a: n, ac: true, b: INF }], '=': [{ a: n, ac: true, b: n, bc: true }], '≠': [{ a: -INF, b: n }, { a: n, b: INF }] }[s]);
/* what he types: x<3, 3>x, −2≤x<5, x≤−1 or x>2, x>1 and x<4. num: how a number is read → a number or undefined.
   { set, x } or { why, unfinished } */
export function read(text, num) {
  const t = String(text).replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/!=/g, '≠').replace(/-/g, '−').trim(); if (!t) return { why: 'An inequality, such as x<3', unfinished: true };
  const words = t.split(/\s*(?:\b(or|and)\b|(,))\s*/i).filter(w => w !== undefined), set = [], ops = []; let letter = '';
  for (let i = 0; i < words.length; i++) { if (i % 2) { ops.push(/or/i.test(words[i]) ? 'or' : 'and'); continue; } const w = words[i].replace(/\s/g, ''); if (!w) return { why: 'It is not finished', unfinished: i === words.length - 1 };
    const s = w.split(/([<>≤≥=≠])/), side = s.filter((_, k) => !(k % 2)), sg = s.filter((_, k) => k % 2); if (!sg.length) return { why: 'Put <, >, ≤ or ≥', unfinished: true }; if (sg.length > 2) return { why: 'Two signs at most, such as −2<x≤5' };
    const at = side.findIndex(q => /^\p{Ll}$/u.test(q)); const miss = side.findIndex(q => !q); if (at < 0) return miss >= 0 ? { why: 'It is not finished', unfinished: miss === side.length - 1 } : { why: 'One side must be a letter by itself, such as x' }; if (letter && side[at] !== letter) return { why: 'One letter only' }; letter = side[at];
    const v = side.map((q, k) => (k === at ? null : num(q))), bad = v.findIndex(q => q === undefined); if (bad >= 0) return side[bad] ? { why: `${side[bad]} is not a number`, unfinished: bad === side.length - 1 && /[−./√(]$/.test(side[bad]) } : { why: 'It is not finished', unfinished: bad === side.length - 1 };
    if (sg.length === 1) set.push(tidy(one(at ? FLIP[sg[0]] : sg[0], v[at ? 0 : 1]))); else {
      if (at !== 1) return { why: `${letter} stands in the middle, such as −2<${letter}≤5` }; const up = q => /[<≤]/.test(q), dn = q => /[>≥]/.test(q); if (!(up(sg[0]) && up(sg[1]) || dn(sg[0]) && dn(sg[1]))) return { why: 'Both signs must point the same way' }; const p = both(one(FLIP[sg[0]], v[0]), one(sg[1], v[2])); if (!p.length) return { why: `No number is ${up(sg[0]) ? `above ${side[0]} and below ${side[2]}` : `below ${side[0]} and above ${side[2]}`}` }; set.push(p); } }
  if (new Set(ops).size > 1) return { why: 'Use only or, or only and' }; const r = set.reduce((l, m) => (ops[0] === 'or' ? either(l, m) : both(l, m))); return { set: r, x: letter };
}
/* the shortest way to write a set of numbers; show: how a number is written */
export function write(l, x, show) {
  const s = tidy(l), le = (n, c) => `${x} ${c ? '≤' : '<'} ${show(n)}`, ge = (n, c) => `${x} ${c ? '≥' : '>'} ${show(n)}`; if (!s.length) return `no value of ${x}`; if (s.length === 1 && s[0].a === -INF && s[0].b === INF) return `every value of ${x}`;
  if (s.length === 2 && s[0].a === -INF && s[1].b === INF && s[0].b === s[1].a) return `${x} ≠ ${show(s[0].b)}`;
  return s.map(p => (p.a === p.b ? `${x} = ${show(p.a)}` : p.a === -INF ? le(p.b, p.bc) : p.b === INF ? ge(p.a, p.ac) : `${show(p.a)} ${p.ac ? '≤' : '<'} ${x} ${p.bc ? '≤' : '<'} ${show(p.b)}`)).join(' or ');
}
/* the whole numbers in it: { list } or null when they do not end */
export function wholes(l, max = 60) { const s = tidy(l); if (s.some(p => p.a === -INF || p.b === INF)) return null; const o = []; for (const p of s) for (let n = Math.ceil(p.a); n <= p.b; n++) { if (holds(s, n) && !o.includes(n)) o.push(n || 0); if (o.length > max) return null; } return { list: o }; }
