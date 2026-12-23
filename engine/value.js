/* A sum typed as a value on a shape (spec tools.md KEYF-06): √27, 3/2, 180−65, 2√3, (5+4)/2. It is kept and shown as he typed it and
   worked out exactly (engine/exact.js). sum(text) gives
     { v }                    v: the value { n, x }
     { why, unfinished }      a plain sentence; unfinished: he may still be typing it
   A division followed at once by a product with no sign (3/2√2) can be read two ways, so it is asked about, never guessed. */
import { Bad, unfinished, Q, rat, add, neg, mul, div, root, term } from './exact.js';

export const SUM_MAX = 14;
const CHARS = /^[\d.+−×÷/√()²π]*$/, NUMBER = /^(?:\d+(?:\.\d*)?|\.\d*)/, FITS = /^(\d{1,6}(\.\d{0,4})?|\.\d{1,4})$/;
const starts = c => c !== undefined && /[\d.√(π]/.test(c);

/* what no more typing can mend, unlike a sum that is only not finished or not possible yet (1/0 on the way to 1/0.5) */
const wrong = m => { const e = new Bad(m); e.wrong = true; throw e; };
function read(t) {
  let i = 0;
  const number = () => { const s = NUMBER.exec(t.slice(i))[0]; if (s === '.') { if (i + 1 >= t.length) unfinished(); wrong('A point needs a number'); } if (!FITS.test(s)) wrong('That number is too long'); i += s.length; const [w, f = ''] = s.split('.'); return rat(...Q(BigInt((w || '0') + f), 10n ** BigInt(f.length))); };
  const atom = () => {
    const c = t[i]; if (c === undefined) unfinished(); let v;
    if (c === '√') { i++; return root(atom(), 2); }
    if (c === '(') { i++; v = plus(); if (t[i] === undefined) unfinished(); if (t[i] !== ')') wrong('Something is missing before the bracket closes'); i++; }
    else if (c === 'π') { i++; v = term(1n, 1n, 1, 1); } else if (/[\d.]/.test(c)) v = number(); else wrong(c === '²' ? 'Nothing to square' : c === ')' ? 'That bracket was not opened' : `Something is missing before ${c}`);
    while (t[i] === '²') { i++; v = mul(v, v); }
    return v;
  };
  /* factors side by side: 2√3, 3π, 2(4+1) */
  const run = () => { let v = atom(), n = 1; while (starts(t[i])) { if (/[\d.]/.test(t[i])) wrong('Put × between those two numbers'); v = mul(v, atom()); n++; } return { v, n }; };
  const times = () => {
    let { v } = run(), over = false;
    while (/[×÷/]/.test(t[i] || '')) { const op = t[i++], r = run(); over = op !== '×'; if (over && r.n > 1) wrong('Put brackets round what is under the line'); v = over ? div(v, r.v) : mul(v, r.v); }
    return v;
  };
  const plus = () => { let v = t[i] === '−' ? (i++, neg(times())) : times(); while (/[+−]/.test(t[i] || '')) v = t[i++] === '+' ? add(v, times()) : add(v, neg(times())); return v; };
  const v = plus(); if (i < t.length) wrong(t[i] === ')' ? 'That bracket was not opened' : 'That is not a sum'); return v;
}
const SEEN = new Map();
export function sum(t) {
  if (typeof t !== 'string' || !t) return { why: 'A number', unfinished: true }; let r = SEEN.get(t); if (r) return r;
  if (!CHARS.test(t)) r = { why: 'A number, a sum such as √27, or one letter such as x' }; else if (t.length > SUM_MAX) r = { why: `Up to ${SUM_MAX} signs` };
  else try { const v = read(t); r = v.n > 0 && v.n < 1e6 && v.n >= 1e-4 ? { v } : { why: v.n >= 1e6 ? 'That is too big for a drawing' : v.n > 0 ? 'That is too small for a drawing' : `That comes to ${String(Math.round(v.n * 100) / 100).replace('-', '−')}. It must be more than 0`, unfinished: true }; } catch (e) { if (!(e instanceof Bad)) throw e; r = e.wrong ? { why: e.message } : { why: e.message, unfinished: true }; }
  if (SEEN.size > 3000) SEEN.clear(); SEEN.set(t, r); return r;
}
/* the same reading for a table of values, where 0 and less than 0 are as good as any: { v } or { why, unfinished } */
export function worth(t) { try { return { v: read(t) }; } catch (e) { if (!(e instanceof Bad)) throw e; return e.wrong ? { why: e.message } : { why: e.message, unfinished: true }; } }
/* a plain number needs no brackets before its unit; a sum with + or − outside brackets does: (5+3) cm, (180−65)° */
export function loose(t) { let d = 0; for (const c of t) { if (c === '(') d++; else if (c === ')') d--; else if (!d && (c === '+' || c === '−')) return true; } return false; }
export const shown = (t, unit) => (unit && CHARS.test(t) && loose(t) ? `(${t})${unit}` : t + (unit || ''));
/* the text as writing: a root has its line over what it covers. Nodes for engine/render.js, without ids */
/* where the thing under a root ends: a bracket, a number, π, or another root's own */
function under(t, j) {
  if (t[j] === '√') return under(t, j + 1); if (t[j] === 'π') return j + 1;
  if (t[j] === '(') { let d = 0, k = j; do { d += t[k] === '(' ? 1 : t[k] === ')' ? -1 : 0; k++; } while (d && k < t.length); return k; }
  return j + (NUMBER.exec(t.slice(j)) || [''])[0].length;
}
export function nodesOf(t) {
  const o = [];
  for (let i = 0; i < t.length;) {
    if (t[i] !== '√') { o.push({ type: 'char', v: t[i++], mode: 'math' }); continue; }
    const j = i + 1, k = under(t, j), s = t.slice(j, k);
    o.push({ type: 'root', rad: nodesOf(s[0] === '(' ? s.slice(1, s.length > 1 && s.endsWith(')') && sound(s) ? -1 : undefined) : s) }); i = k;
  }
  return o;
}
const sound = s => s.split('(').length === s.split(')').length;
