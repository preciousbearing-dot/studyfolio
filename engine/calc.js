/* The calculator's arithmetic (spec tools.md CALC-02 to CALC-04, CALC-10, CALC-11). No drawing here.
   calcRow(row, opts) works out a row of the notebook's own nodes, the same ones the keyboard makes on the page, so a fraction,
   a root or a power is read as it stands and never as text or code. It gives
     { value, exact, approx, same, decimal }  exact: nodes (without ids) or null; approx: nodes of the rounded decimal;
                                              same: the decimal is the whole answer, not a rounding; decimal: show it first
     { error, unfinished }                    a plain sentence; unfinished: he is still typing
   opts: deg (default true), dp (decimal places, 3), ans (a value), vars ({ a: value }), names ({ AB: value, '∠B': value }: parts of
   a figure, CALC-06; an angle's value is in degrees and has a: 1),
         turns (an angle written with π and no ° is in radians, whatever deg says: working.js reads sin(π/2) so, the calculator does not).
   A value (engine/exact.js) may have a unit, u: { d: 'length' | 'mass', s: 'cm', p: 2 }; units go through every step and are shown on the answer.
   A value is { n, x }: n the ordinary number, x the exact one or null. x is a sum of terms (p/q)·√r·π^k, kept as a map from
   "r,k" to [p, q]. What cannot be proved exact has x null, and is only ever shown as a rounding. */
import { Bad, bad, unfinished, Q, toNum, num, fromMap, rat, term, whole, asQ, neg, add, mul, root, pow, factorial, choose, log, trig, arc, chars, show, TERMS, BIG, div } from './exact.js';

const MAXROW = 400, DEPTH = 40;

/* ---- units (CALC-06): cm with cm, cm × cm is cm², and what cannot be is refused with the reason ---- */
const UNIT = { mm: ['length', 1n], cm: ['length', 10n], m: ['length', 1000n], km: ['length', 1000000n], g: ['mass', 1n], kg: ['mass', 1000n] };
export const unitOf = (s, p = 1) => (UNIT[s] ? { d: UNIT[s][0], s, p } : null);
const withU = (v, u) => { const { u: _, a, ...o } = v; return u && u.p ? { ...o, u } : o; };
const SMALL = '⁰¹²³⁴⁵⁶⁷⁸⁹', uText = u => u.s + (u.p === 1 ? '' : [...String(u.p)].map(c => (c === '-' ? '⁻' : SMALL[+c])).join(''));
const kindOf = u => (u.d === 'mass' ? (u.p === 1 ? 'a mass' : 'a power of a mass') : u.p === 1 ? 'a length' : u.p === 2 ? 'an area' : u.p === 3 ? 'a volume' : 'neither');
/* v in the unit s of the same sort, exact where v is */
function turned(v, s) { if (v.u.s === s) return v; const a = UNIT[v.u.s][1], b = UNIT[s][1], up = BigInt(Math.abs(v.u.p)), f = v.u.p > 0 ? [a ** up, b ** up] : [b ** up, a ** up]; return withU(mul(v, rat(...Q(...f))), { ...v.u, s }); }
const numberOnly = (v, what) => { if (v.u) bad(`${what} a plain number, not ${uText(v.u)}`); return v; };
function uAdd(a, b) {
  if (!a.u && !b.u) return add(a, b);
  if (!a.u || !b.u) { const u = (a.u || b.u); bad(`A plain number and ${uText(u)} cannot be added or taken away`); }
  if (a.u.d !== b.u.d || a.u.p !== b.u.p) bad(`${uText(a.u)} and ${uText(b.u)} cannot be added or taken away: one is ${kindOf(a.u)}, the other ${kindOf(b.u)}`);
  return withU(add(a, turned(b, a.u.s)), a.u);
}
function uTimes(a, b, d) {
  const f = d ? div : mul; if (!a.u && !b.u) return f(a, b);
  if (!b.u) return withU(f(a, b), a.u); if (!a.u) return withU(f(a, b), d ? { ...b.u, p: -b.u.p } : b.u);
  if (a.u.d !== b.u.d) bad(`The calculator does not ${d ? 'divide' : 'multiply'} ${uText(a.u)} by ${uText(b.u)}`);
  return withU(f(a, turned(b, a.u.s)), { ...a.u, p: a.u.p + (d ? -b.u.p : b.u.p) });
}
const uNeg = v => withU(neg(v), v.u);
function uRoot(v, n) { const r = root(v, n); if (!v.u) return r; if (v.u.p % n) bad(`${uText(v.u)} has no ${n === 2 ? 'square root' : 'root like this'}`); return withU(r, { ...v.u, p: v.u.p / n }); }
function uPow(v, e) { numberOnly(e, 'A power is'); const r = pow(v, e); if (!v.u) return r; const c = asQ(e), p = c && v.u.p * toNum(c); if (!c || !Number.isInteger(p) || Math.abs(p) > 9) bad(`${uText(v.u)} cannot have this power`); return withU(r, { ...v.u, p }); }

/* ---- reading the row ---- */
const FNS = ['cosec', 'sin', 'cos', 'tan', 'sec', 'cot', 'log', 'ln'], ARCS = ['sin', 'cos', 'tan'];
const MINUS = new Set(['−', '-', '–']), TIMES = new Set(['×', '*', '·', '⋅']), OVER = new Set(['÷', '/', ':']);
const digit = n => !!n && n.type === 'char' && /^[0-9]$/.test(n.v);
const letter = n => !!n && n.type === 'char' && /^\p{L}$/u.test(n.v);
export const isBar = n => !!n && n.type === 'accent' && n.mark === 'seg' && !n.sup && !n.sub && n.body.length > 0 && n.body.every(digit);   /* the 2̅ of a bar number */
const plainInt = row => row.length > 0 && row.every(n => digit(n) && !n.sup && !n.sub);

export function calcRow(row, o = {}) {
  const ctx = { deg: o.deg !== false, ans: o.ans || null, vars: o.vars || {}, names: o.names || {}, used: new Set(), turns: !!o.turns, pis: 0, degs: 0, decimal: false, notes: [], count: 0 };
  try {
    const v = evalRow(row, ctx, 0); if (o.quick) return { value: v, used: [...ctx.used] };   /* only its value: asked for thousands of times (working.js) */
    const shown = show(v, o.dp ?? 3);
    if (v.u) { shown.approx = named(shown.approx, v.u); if (shown.exact) shown.exact = named(shown.exact, v.u); }
    return { value: v, ...shown, decimal: shown.same && (ctx.decimal || !shown.exact), used: [...ctx.used], notes: ctx.notes };
  } catch (e) { if (e instanceof Bad) return { error: e.message, unfinished: e.unfinished }; if (e instanceof RangeError) return { error: BIG, unfinished: false }; throw e; }
}

/* a value as plain data, to be kept (the last answer, CALC-08), and read back with every part checked; null when it is not one */
export const pack = v => (v ? { n: v.n, x: v.x ? [...v.x].map(([k, [p, q]]) => [k, String(p), String(q)]) : null, ...(v.u ? { u: [v.u.s, v.u.p] } : {}), ...(v.a ? { a: 1 } : {}) } : null);
export function unpack(o) {
  try {
    if (!o || !Number.isFinite(o.n)) return null; let more = {}; if (o.u) { const u = Array.isArray(o.u) && Object.hasOwn(UNIT, o.u[0]) && Number.isInteger(o.u[1]) && o.u[1] && Math.abs(o.u[1]) <= 99 && unitOf(o.u[0], o.u[1]); if (!u) return null; more = { u }; } if (o.a) more.a = 1;
    if (!o.x) return { n: o.n, x: null, ...more };
    if (!Array.isArray(o.x) || o.x.length > TERMS) return null; const m = new Map();
    for (const [k, p, q] of o.x) { if (!/^[1-9]\d{0,14},-?\d{1,3}$/.test(k) || !/^-?\d{1,330}$/.test(p) || !/^[1-9]\d{0,329}$/.test(q)) return null; m.set(k, [BigInt(p), BigInt(q)]); }
    const v = fromMap(m); return Number.isFinite(v.n) && Math.abs(v.n - o.n) <= 1e-6 * Math.max(1, Math.abs(o.n)) ? { ...v, ...more } : null;
  } catch (e) { return null; }
}
function evalRow(row, ctx, depth) {
  if (!Array.isArray(row) || depth > DEPTH || (ctx.count += row.length) > MAXROW) bad('That sum is too long for the calculator');
  const T = tokens(row, ctx, depth); if (!T.length) unfinished();
  let i = 0;
  const is = k => T[i] && T[i].k === k;
  const starts = () => T[i] && ['num', 'val', 'fn'].includes(T[i].k);
  const raise = (v, sup) => (sup ? uPow(v, evalRow(sup, ctx, depth + 1)) : v);
  function primary() {
    const t = T[i]; if (!t) unfinished();
    if (t.k === 'num' || t.k === 'val') { i++; return raise(t.v(), t.sup); }
    if (t.k === 'fn') return fn();
    if (t.k === 'op' && (MINUS.has(t.v) || t.v === '+')) { i++; const v = joined(); return t.v === '+' ? v : uNeg(v); }
    if (i === 0 || T[i - 1].k === 'op') bad('There is a sign with no number before it');
    unfinished();
  }
  function fn() {
    const t = T[i++], next = T[i]; if (!next) unfinished();
    let inv = false, up = null;
    if (t.sup) { const s = evalRow(t.sup, ctx, depth + 1), c = asQ(s); if (c && c[0] === -1n && c[1] === 1n && ARCS.includes(t.v)) inv = true; else if (c && c[1] === 1n && c[0] > 0n) up = s; else bad(t.v + ' cannot take that power'); }
    let a, after = null; const pis = ctx.pis, degs = ctx.degs;
    if (next.k === 'val' && next.paren) { i++; a = next.v(); after = next.sup; }        /* sin(30)² is (sin 30)² */
    else if (next.k === 'op' && MINUS.has(next.v)) { i++; a = uNeg(product(true)); }
    else a = product(true);
    numberOnly(a, t.v + ' takes'); const deg = ctx.deg && !(ctx.turns && ctx.pis > pis && ctx.degs === degs);
    let v = t.v === 'ln' ? log(a, null) : t.v === 'log' ? log(a, t.sub ? evalRow(t.sub, ctx, depth + 1) : whole(10)) : inv ? arc(t.v, a, ctx.deg) : trig(t.v, a, deg);
    if (up) v = pow(v, up);
    return raise(v, after);
  }
  function post() {
    let v = primary();
    while (is('post')) { const p = T[i++].v; if (p.unit) { if (v.u) bad('There are two units together'); v = withU(v, p.unit); continue; } v = p === '!' ? factorial(numberOnly(v, 'n! needs')) : p === '°' && ++ctx.degs < 0 ? v : p === '%' ? uTimes(v, whole(100), true) : ctx.deg ? numberOnly(v, '° needs') : mul(v, term(1n, 180n, 1n, 1)); }
    return v;
  }
  function comb() { let v = post(); while (is('comb')) { const k = T[i++].v; v = choose(numberOnly(v, 'n' + k + 'r needs'), numberOnly(post(), 'n' + k + 'r needs'), k); } return v; }
  /* things side by side: 2π, 3(4 + 1). They hold together more tightly than ÷, as on a school calculator: 12 ÷ 2π is 12/(2π) */
  function product(inFn) {
    let v = comb();
    while (starts() && !(inFn && T[i].k === 'fn')) { if (T[i].k === 'num' && T[i - 1].k === 'num') bad('There is a sign missing between two numbers'); v = uTimes(v, comb()); }
    return v;
  }
  const joined = () => product(false);
  function times() {
    let v = joined();
    while (is('op') && (TIMES.has(T[i].v) || OVER.has(T[i].v))) { const d = OVER.has(T[i++].v), w = joined(); v = uTimes(v, w, d); }
    return v;
  }
  let v = times();
  while (is('op') && (T[i].v === '+' || MINUS.has(T[i].v))) { const m = MINUS.has(T[i++].v), w = times(); v = uAdd(v, m ? uNeg(w) : w); }
  if (i < T.length) { if (T[i].k === 'post' || T[i].k === 'comb') bad('There is a sign with no number before it'); bad('The calculator cannot read this sum'); }
  return v;
}

/* cm, mm, km or kg after a number; m or g only with a space before it, so 5m stays 5 of the letter m (and a letter with a value
   on the page is always that letter): [unit, index of its last letter] */
function unitAt(row, i, T, ctx) {
  const b = T[T.length - 1]; if (!b || !['num', 'val'].includes(b.k)) return null;
  const L = k => (letter(row[k]) ? row[k].v : ''), two = L(i) + L(i + 1), n = UNIT[two] && two.length === 2 && !row[i].sup && !row[i].sub ? 2 : (L(i) === 'm' || L(i) === 'g') && i && row[i - 1].type === 'space' ? 1 : 0, last = row[i + n - 1];
  if (!n || letter(row[i + n]) && !last.sup || last.sub || [...Array(n)].some((_, k) => Object.hasOwn(ctx.vars, L(i + k)))) return null;
  let p = 1; if (last.sup) { const s = last.sup.map(c => c.v).join('').replace('−', '-'); if (!/^-?[1-9]$/.test(s)) return null; p = +s; }
  return [unitOf(n === 2 ? two : L(i), p), i + n - 1];
}
function tokens(row, ctx, depth) {
  const T = [], sub = r => evalRow(r, ctx, depth + 1), push = (n, k, v, more) => T.push({ k, v, sup: n.sup, ...more });
  const noSub = n => { if (n.sub) bad('The calculator cannot read a small number below here'); };
  for (let i = 0; i < row.length; i++) {
    const n = row[i];
    if (n.type === 'space') continue;
    if (n.type === 'gap') unfinished();
    if (n.type === 'paren') { noSub(n); push(n, 'val', () => { const v = sub(n.body); return n.open === '|' ? (v.n < 0 ? uNeg(v) : v) : v; }, { paren: n.open !== '|' }); continue; }
    if (n.type === 'frac') {
      noSub(n); const before = T[T.length - 1];
      if (before && before.k === 'num' && before.whole && row[i - 1] && digit(row[i - 1]) && !before.sup && plainInt(n.num) && plainInt(n.den)) {
        const w = before.v; before.v = () => uAdd(w(), uTimes(sub(n.num), sub(n.den), true)); before.whole = false; before.sup = n.sup && bad('Put brackets round the mixed number first'); ctx.notes.push('mixed'); continue;
      }
      push(n, 'val', () => uTimes(sub(n.num), sub(n.den), true)); continue;
    }
    if (n.type === 'mixed') { noSub(n); push(n, 'val', () => { const w = sub(n.whole), f = uTimes(sub(n.num), sub(n.den), true); return w.n < 0 ? uAdd(w, uNeg(f)) : uAdd(w, f); }); continue; }
    if (n.type === 'root') { noSub(n); push(n, 'val', () => { let k = 2; if (n.index && n.index.length) { const c = asQ(numberOnly(sub(n.index), 'A root has')); k = c && c[1] === 1n ? Number(c[0]) : NaN; } return uRoot(sub(n.rad), k); }); continue; }
    /* a bar number, as a log below 0 is written: 2̅.5386 is −2 + 0.5386, and is read when it stands by itself or in brackets, or in a sum */
    if (isBar(n)) {
      if (T.length && T[T.length - 1].k !== 'op') bad('There is a sign missing before the bar number'); noSub(n); let f = '', j = i + 1, last = n;
      if (row[j] && row[j].type === 'char' && row[j].v === '.') { last = row[j]; j++; while (digit(row[j]) && !last.sup && !last.sub) { f += row[j].v; last = row[j]; j++; } } noSub(last);
      const w = BigInt(n.body.map(c => c.v).join('')); ctx.decimal = true; push(last, 'val', () => add(rat(-w), rat(BigInt(f || '0'), 10n ** BigInt(f.length)))); if (last.sup) bad('Put brackets round the bar number first'); i = j - 1; continue;
    }
    if (n.type !== 'char') bad('The calculator cannot work this out');
    if (digit(n) || (n.v === '.' && (digit(row[i + 1]) || digit(row[i - 1])))) {
      let s = '', j = i, last = n;
      for (; j < row.length; j++) {
        const c = row[j];
        if (digit(c) || (c.type === 'char' && c.v === '.')) s += c.v;
        else if (c.type === 'char' && c.v === ',' && /^\d{1,3}(,\d{3})*$/.test(s) && [1, 2, 3].every(k => digit(row[j + k])) && !digit(row[j + 4])) s += ',';     /* 12,500 */
        else break;
        last = c; if (c.sup || c.sub) { j++; break; }
      }
      s = s.replace(/,/g, '');
      if ((s.match(/\./g) || []).length > 1) bad('A number can have only one point');
      noSub(last); const [w, f = ''] = s.split('.'); if (s.includes('.')) ctx.decimal = true;
      push(last, 'num', () => rat(BigInt((w || '0') + f), 10n ** BigInt(f.length)), { whole: !s.includes('.') }); i = j - 1; continue;
    }
    if (n.v === 'Ans') { noSub(n); if (!ctx.ans) bad('There is no last answer yet'); push(n, 'val', () => ctx.ans); continue; }
    if (Object.hasOwn(ctx.names, n.v)) { noSub(n); const v = ctx.names[n.v]; push(n, 'val', () => (v.a ? (ctx.deg ? withU(v) : mul(v, term(1n, 180n, 1n, 1))) : v)); continue; }
    if (letter(n)) {
      const un = unitAt(row, i, T, ctx); if (un) { T.push({ k: 'post', v: { unit: un[0] } }); i = un[1]; continue; }
      let w = '', j = i; while (j < row.length && letter(row[j])) { w += row[j].v; j++; if (row[j - 1].sup || row[j - 1].sub) break; }
      const f = FNS.find(x => w.startsWith(x));
      if (f) { const e = row[i + f.length - 1]; if (e.sub && f !== 'log') noSub(e); push(e, 'fn', f, { sub: e.sub }); i += f.length - 1; continue; }
      const name = n.v + (n.sub && plainInt(n.sub) ? n.sub.map(c => c.v).join('') : '');
      if (Object.hasOwn(ctx.vars, name)) { ctx.used.add(name); push(n, 'val', () => { if (name === 'ж') ctx.pis++; return ctx.vars[name]; }); continue; }
      noSub(n);
      if (n.v === 'π') { push(n, 'val', () => { ctx.pis++; return term(1n, 1n, 1n, 1); }); continue; }
      if (n.v === 'e') { push(n, 'val', () => num(Math.E, { e: [1n, 1n] })); continue; }
      if ((n.v === 'C' || n.v === 'P') && !n.sup && T.length && ['num', 'val', 'post'].includes(T[T.length - 1].k)) { T.push({ k: 'comb', v: n.v }); continue; }
      bad('The calculator does not know the value of ' + n.v);
    }
    if (n.sup || n.sub) { if ('!%°'.includes(n.v)) bad('Put brackets round it before the power'); unfinished(); }
    if (n.v === '!' || n.v === '%' || n.v === '°') { T.push({ k: 'post', v: n.v }); continue; }
    if (n.v === '+' || MINUS.has(n.v) || TIMES.has(n.v) || OVER.has(n.v)) { T.push({ k: 'op', v: n.v }); continue; }
    if (n.v === '.') unfinished();
    if (n.v === '=') bad('Leave the = out of the sum');
    bad('The calculator cannot read ' + n.v);
  }
  return T;
}

/* an answer with its unit: 12.5 cm², (1 + √3) cm */
function named(nodes, u) { const l = chars(u.s); if (u.p !== 1) l[l.length - 1].sup = chars(u.p); const many = nodes.some((n, i) => i && n.type === 'char' && (n.v === '+' || n.v === '−')); return [...(many ? [{ type: 'paren', open: '(', close: ')', body: nodes }] : nodes), { type: 'space' }, ...l]; }
