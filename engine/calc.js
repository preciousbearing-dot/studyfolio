/* The calculator's arithmetic (spec tools.md CALC-02 to CALC-04, CALC-10, CALC-11). No drawing here.
   calcRow(row, opts) works out a row of the notebook's own nodes, the same ones the keyboard makes on the page, so a fraction,
   a root or a power is read as it stands and never as text or code. It gives
     { value, exact, approx, same, decimal }  exact: nodes (without ids) or null; approx: nodes of the rounded decimal;
                                              same: the decimal is the whole answer, not a rounding; decimal: show it first
     { error, unfinished }                    a plain sentence; unfinished: he is still typing
   opts: deg (default true), dp (decimal places, 3), ans (a value), vars ({ a: value }), names ({ AB: value, '∠B': value }: parts of
   a figure, CALC-06; an angle's value is in degrees and has a: 1).
   A value may have a unit, u: { d: 'length' | 'mass', s: 'cm', p: 2 }; units go through every step and are shown on the answer.
   A value is { n, x }: n the ordinary number, x the exact one or null. x is a sum of terms (p/q)·√r·π^k, kept as a map from
   "r,k" to [p, q]. What cannot be proved exact has x null, and is only ever shown as a rounding. */
const DIGITS = 330, TERMS = 8, MAXROW = 400, DEPTH = 40;
class Bad extends Error { constructor(m, unfinished) { super(m); this.unfinished = !!unfinished; } }
const bad = m => { throw new Bad(m); };
const unfinished = () => { throw new Bad('The sum is not finished', true); };
const DIV0 = 'You cannot divide by 0', BIG = 'That number is too big for the calculator';

/* ---- whole numbers and fractions ---- */
const abs = a => (a < 0n ? -a : a);
const gcd = (a, b) => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; };
const lcm = (a, b) => a / gcd(a, b) * b;
const long = a => abs(a).toString().length > DIGITS;
const Q = (p, q) => { if (q < 0n) { p = -p; q = -q; } const g = gcd(p, q) || 1n; return [p / g, q / g]; };
/* p/q as an ordinary number, for any size */
function toNum([p, q]) {
  const s = p < 0n ? -1 : 1; p = abs(p); if (!p) return 0;
  const sh = q.toString(2).length - p.toString(2).length + 64;
  const t = sh >= 0 ? (p << BigInt(sh)) / q : p / (q << BigInt(-sh));
  let v = Number(t); for (let k = -sh; k;) { const st = Math.max(-1000, Math.min(1000, k)); v *= 2 ** st; k -= st; }
  return s * v;
}
/* the whole nth root of a, or null */
function iroot(a, n) {
  if (a < 2n) return a;
  let lo = 1n, hi = 1n << BigInt(Math.ceil(a.toString(2).length / n));
  while (lo < hi) { const m = (lo + hi + 1n) >> 1n; if (m ** BigInt(n) <= a) lo = m; else hi = m - 1n; }
  return lo ** BigInt(n) === a ? lo : null;
}
/* a = out² × r with r free of squares; null when a is too large to be sure */
function square(a) {
  const whole = iroot(a, 2); if (whole !== null) return [whole, 1n];
  if (a > 1000000000000000n) return null;
  let m = Number(a), out = 1, r = 1;
  for (let f = 2; f * f <= m && f <= 100000; f++) { let c = 0; while (m % f === 0) { m /= f; c++; } if (c) { out *= f ** (c >> 1); if (c & 1) r *= f; } }
  const s = Math.round(Math.sqrt(m)); if (m > 1 && s * s === m) { out *= s; m = 1; }
  return [BigInt(out), BigInt(r) * BigInt(m)];
}

/* ---- values ---- */
const num = (n, more) => { if (Number.isNaN(n)) bad('That has no real answer'); if (!Number.isFinite(n)) bad(BIG); return { n, x: null, ...more }; };
const PI_K = k => Math.PI ** k;
function fromMap(m) {
  for (const [k, [p, q]] of m) { if (!p) m.delete(k); else if (long(p) || long(q)) return null; }
  if (m.size > TERMS) return null;
  let n = 0, top = 0; for (const [k, c] of m) { const [r, e] = k.split(',').map(Number), t = toNum(c) * Math.sqrt(r) * PI_K(e); n += t; top = Math.max(top, Math.abs(t)); }
  if (!Number.isFinite(n)) bad(BIG);
  return { n, x: m };
}
const rat = (p, q = 1n) => fromMap(new Map([['1,0', Q(p, q)]])) || num(toNum(Q(p, q)));
const term = (p, q, r, k) => fromMap(new Map([[r + ',' + k, Q(p, q)]]));
export const whole = i => rat(BigInt(i));
/* the plain fraction [p, q] a value is, or null */
const asQ = v => { if (!v.x) return null; if (!v.x.size) return [0n, 1n]; return v.x.size === 1 && v.x.has('1,0') ? v.x.get('1,0') : null; };
const isZero = v => (v.x ? v.x.size === 0 : v.n === 0);
const neg = v => mul(v, whole(-1));
function add(a, b) {
  if (a.x && b.x) {
    const m = new Map(a.x);
    for (const [k, [p, q]] of b.x) { const o = m.get(k) || [0n, 1n]; m.set(k, Q(o[0] * q + p * o[1], o[1] * q)); }
    const v = fromMap(m); if (v) return v;
  }
  const n = a.n + b.n;
  return num(Math.abs(n) < 1e-14 * Math.max(Math.abs(a.n), Math.abs(b.n)) ? 0 : n);
}
function mul(a, b) {
  if (a.x && b.x) {
    const m = new Map(); let sure = true;
    for (const [k1, [p1, q1]] of a.x) for (const [k2, [p2, q2]] of b.x) {
      const [r1, e1] = k1.split(','), [r2, e2] = k2.split(','), R1 = BigInt(r1), R2 = BigInt(r2), g = gcd(R1, R2);
      const key = (R1 / g) * (R2 / g) + ',' + (+e1 + +e2), o = m.get(key) || [0n, 1n], p = p1 * p2 * g, q = q1 * q2;
      if ((R1 / g) * (R2 / g) > 1000000000000000n) sure = false;
      m.set(key, Q(o[0] * q + p * o[1], o[1] * q));
    }
    const v = sure && fromMap(m); if (v) return v;
  }
  return num(a.n * b.n);
}
function inverse(b) {
  if (isZero(b)) bad(DIV0);
  if (b.x && b.x.size === 1) { const [[k, [p, q]]] = b.x, [r, e] = k.split(','); const v = term(q, p * BigInt(r), r, -e); if (v) return v; }
  if (b.x && b.x.size === 2) {                        /* 1/(2 + √3): times the same with the sign changed */
    const [[k1, c1], [k2, [p, q]]] = b.x, other = fromMap(new Map([[k1, c1], [k2, [-p, q]]])), d = other && mul(b, other);
    if (d && d.x && d.x.size === 1) return mul(other, inverse(d));
  }
  return num(1 / b.n);
}
const div = (a, b) => { const i = inverse(b); return i.x && a.x ? mul(a, i) : num(a.n / b.n); };
function root(v, n) {
  if (!Number.isInteger(n) || n < 1 || n > 1000) bad('A root needs a whole number on it');
  if (n === 1 || isZero(v)) return v;
  if (v.n < 0) { if (n % 2) return neg(root(neg(v), n)); bad(n === 2 ? 'A negative number has no real square root' : 'A negative number has no real root like this'); }
  const c = asQ(v);
  if (c) {
    const a = iroot(c[0], n), b = iroot(c[1], n); if (a !== null && b !== null) return rat(a, b);
    if (n === 2) { const s = square(c[0] * c[1]); if (s) { const o = term(s[0], c[1], s[1], 0); if (o) return o; } }
    if (n > 2 && n % 2 === 0) { const a2 = iroot(c[0], n / 2), b2 = iroot(c[1], n / 2); if (a2 !== null && b2 !== null) return root(rat(a2, b2), 2); }
  }
  return num(v.n ** (1 / n), v.e && { e: Q(v.e[0], v.e[1] * BigInt(n)) });
}
function pow(a, b) {
  const e = asQ(b);
  if (isZero(a)) { if (isZero(b)) bad('0 to the power 0 has no fixed value'); if (b.n < 0) bad(DIV0); return a; }
  if (isZero(b)) return whole(1);
  if (e && e[1] === 1n) {
    const up = abs(e[0]);
    if (a.x && up <= 2000n) {
      let r = whole(1), s = a, k = Number(up);
      while (k) { if (k & 1) r = mul(r, s); k >>= 1; if (k) { if (!r.x || !s.x) break; s = s.x && mulSafe(s); if (!s) break; } }
      if (!k && r.x) return b.n < 0 ? inverse(r) : r;
    }
    return num(a.n ** b.n, a.e && { e: Q(a.e[0] * e[0], a.e[1]) });
  }
  if (e && e[1] <= 1000n) return root(pow(a, rat(e[0])), Number(e[1]));
  if (a.n < 0) bad('That has no real answer');
  return num(a.n ** b.n);
}
const mulSafe = s => { try { const v = mul(s, s); return v.x ? v : null; } catch { return null; } };
const count = (v, what) => { const c = asQ(v); if (!c || c[1] !== 1n || c[0] < 0n) bad(what + ' needs whole numbers, 0 or more'); return c[0]; };
function factorial(v) { const n = count(v, 'n!'); if (n > 170n) bad(BIG); let r = 1n; for (let i = 2n; i <= n; i++) r *= i; return rat(r); }
function choose(a, b, kind) {
  const what = kind === 'C' ? 'nCr' : 'nPr', n = count(a, what); let r = count(b, what);
  if (r > n) bad(what + ': the second number cannot be more than the first');
  if (kind === 'C' && r > n - r) r = n - r;
  if (r > 1000n) bad(BIG);
  let t = 1n, d = 1n; for (let i = 0n; i < r; i++) { t *= n - i; if (kind === 'C') d *= i + 1n; if (long(t / d)) bad(BIG); }
  return rat(t, d);
}
function log(v, base) {
  if (v.n <= 0 || isZero(v)) bad('A log needs a number above 0');
  if (base && (base.n <= 0 || base.n === 1)) bad('The base of a log must be above 0, and not 1');
  if (isOne(v)) return whole(0);
  if (!base) return v.e ? rat(v.e[0], v.e[1]) : num(Math.log(v.n));
  const a = asQ(v), b = asQ(base), g = Math.log(v.n) / Math.log(base.n);
  if (a && b) for (let q = 1; q <= 6; q++) {           /* log₈ 4 = 2/3 because 4³ = 8² */
    const p = Math.round(g * q); if (Math.abs(p) > 1000 || Math.abs(g * q - p) > 1e-9) continue;
    const l = pow(v, whole(q)), r = pow(base, whole(p)), x = asQ(l), y = asQ(r);
    if (x && y && x[0] === y[0] && x[1] === y[1]) return rat(BigInt(p), BigInt(q));
  }
  return num(base.n === 10 ? Math.log10(v.n) : base.n === 2 ? Math.log2(v.n) : g);
}
const isOne = v => { const c = asQ(v); return !!c && c[0] === 1n && c[1] === 1n; };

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

/* ---- angles: sin, cos and tan are exact at every 15° ---- */
const S15 = [[[0n, 1n, 1]], [[1n, 4n, 6], [-1n, 4n, 2]], [[1n, 2n, 1]], [[1n, 2n, 2]], [[1n, 2n, 3]], [[1n, 4n, 6], [1n, 4n, 2]], [[1n, 1n, 1]]]
  .map(t => fromMap(new Map(t.map(([p, q, r]) => [r + ',0', [p, q]]))));
/* sin of k × 15° */
function sin15(k) { k = ((k % 24) + 24) % 24; if (k > 12) return neg(sin15(k - 12)); return S15[k > 6 ? 12 - k : k]; }
/* the angle as a whole number of 15° steps, or null */
function steps(v, deg) {
  if (isZero(v)) return v.x ? 0 : null; if (!v.x || v.x.size !== 1) return null;
  const c = v.x.get(deg ? '1,0' : '1,1'); if (!c) return null;
  const s = deg ? Q(c[0], c[1] * 15n) : Q(c[0] * 12n, c[1]);
  return s[1] === 1n ? Number(s[0] % 24n) : null;
}
function trig(f, v, deg) {
  if (f === 'sec') return over('sec', trig('cos', v, deg)); if (f === 'cosec') return over('cosec', trig('sin', v, deg));
  if (f === 'cot') { const s = trig('sin', v, deg); if (isZero(s)) bad('cot has no value at this angle'); return div(trig('cos', v, deg), s); }
  const k = steps(v, deg);
  if (k !== null) {
    if (f === 'sin') return sin15(k); if (f === 'cos') return sin15(k + 6);
    if (((k % 12) + 12) % 12 === 6) bad('tan has no value at this angle');
    return div(sin15(k), sin15(k + 6));
  }
  const a = deg ? (v.n % 360) * Math.PI / 180 : v.n;
  return num(Math[f](a));
}
const over = (f, v) => { if (isZero(v)) bad(f + ' has no value at this angle'); return div(whole(1), v); };
function arc(f, v, deg) {
  if (f !== 'tan' && Math.abs(v.n) > 1 + 1e-15) bad(f + '⁻¹ needs a number from −1 to 1');
  const a = Math[{ sin: 'asin', cos: 'acos', tan: 'atan' }[f]](Math.max(-1, Math.min(1, f === 'tan' ? 0 : v.n)) + (f === 'tan' ? v.n : 0));
  const k = Math.round(a * 12 / Math.PI);
  if (v.x && !(f === 'tan' && Math.abs(k) === 6)) {
    const t = f === 'sin' ? sin15(k) : f === 'cos' ? sin15(k + 6) : div(sin15(k), sin15(k + 6));
    if (t.x && add(t, neg(v)).x?.size === 0) return deg ? whole(k * 15) : k ? term(BigInt(k), 12n, 1n, 1) : whole(0);
  }
  return num(deg ? a * 180 / Math.PI : a);
}

/* ---- reading the row ---- */
const FNS = ['cosec', 'sin', 'cos', 'tan', 'sec', 'cot', 'log', 'ln'], ARCS = ['sin', 'cos', 'tan'];
const MINUS = new Set(['−', '-', '–']), TIMES = new Set(['×', '*', '·', '⋅']), OVER = new Set(['÷', '/', ':']);
const digit = n => !!n && n.type === 'char' && /^[0-9]$/.test(n.v);
const letter = n => !!n && n.type === 'char' && /^\p{L}$/u.test(n.v);
const plainInt = row => row.length > 0 && row.every(n => digit(n) && !n.sup && !n.sub);

export function calcRow(row, o = {}) {
  const ctx = { deg: o.deg !== false, ans: o.ans || null, vars: o.vars || {}, names: o.names || {}, used: new Set(), decimal: false, notes: [], count: 0 };
  try {
    const v = evalRow(row, ctx, 0), shown = show(v, o.dp ?? 3);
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
    let a, after = null;
    if (next.k === 'val' && next.paren) { i++; a = next.v(); after = next.sup; }        /* sin(30)² is (sin 30)² */
    else if (next.k === 'op' && MINUS.has(next.v)) { i++; a = uNeg(product(true)); }
    else a = product(true);
    numberOnly(a, t.v + ' takes');
    let v = t.v === 'ln' ? log(a, null) : t.v === 'log' ? log(a, t.sub ? evalRow(t.sub, ctx, depth + 1) : whole(10)) : inv ? arc(t.v, a, ctx.deg) : trig(t.v, a, ctx.deg);
    if (up) v = pow(v, up);
    return raise(v, after);
  }
  function post() {
    let v = primary();
    while (is('post')) { const p = T[i++].v; if (p.unit) { if (v.u) bad('There are two units together'); v = withU(v, p.unit); continue; } v = p === '!' ? factorial(numberOnly(v, 'n! needs')) : p === '%' ? uTimes(v, whole(100), true) : ctx.deg ? numberOnly(v, '° needs') : mul(v, term(1n, 180n, 1n, 1)); }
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
      if (Object.hasOwn(ctx.vars, name)) { ctx.used.add(name); push(n, 'val', () => ctx.vars[name]); continue; }
      noSub(n);
      if (n.v === 'π') { push(n, 'val', () => term(1n, 1n, 1n, 1)); continue; }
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

/* ---- the answer as the notebook's own nodes ---- */
const ch = v => ({ type: 'char', v, mode: 'math' });
const chars = s => [...String(s)].map(c => ch(c === '-' ? '−' : c));
/* an answer with its unit: 12.5 cm², (1 + √3) cm */
function named(nodes, u) { const l = chars(u.s); if (u.p !== 1) l[l.length - 1].sup = chars(u.p); const many = nodes.some((n, i) => i && n.type === 'char' && (n.v === '+' || n.v === '−')); return [...(many ? [{ type: 'paren', open: '(', close: ')', body: nodes }] : nodes), { type: 'space' }, ...l]; }
function show(v, dp) {
  const q = asQ(v); let exact = null, same = false, approx;
  if (v.x) exact = exactNodes(v.x);
  if (q) { const r = rounded(q, dp); approx = r.nodes; same = r.same; } else approx = rounded(v.n, dp).nodes;
  return { exact, approx, same };
}
/* one term's top: 3√5 π²; a lone 1 is left out */
function topNodes(p, r, k) {
  const o = [], bare = r === '1' && !k;
  if (p !== 1n || bare) o.push(...chars(p));
  if (r !== '1') o.push({ type: 'root', rad: chars(r) });
  if (k) o.push(k > 1 ? { ...ch('π'), sup: chars(k) } : ch('π'));
  return o;
}
function exactNodes(x) {
  if (!x.size) return chars('0');
  let den = 1n, low = 0; for (const [k, [, q]] of x) { den = lcm(den, q); low = Math.min(low, +k.split(',')[1]); }
  const T = [...x].map(([k, [p, q]]) => { const [r, e] = k.split(','); return { p: p * (den / q), r, k: +e - low }; })
    .sort((a, b) => (a.p < 0n) - (b.p < 0n) || (x.size > 1 && den > 1n ? 0 : 0) || Number(a.r !== '1') - Number(b.r !== '1') || a.k - b.k || Number(b.r) - Number(a.r));
  if (T.some(t => abs(t.p).toString().length > 12) || den.toString().length > 9) return null;       /* too long to be of use written out */
  const top = [], minus = T[0].p < 0n && T.length === 1;
  T.forEach((t, i) => { if (i || (t.p < 0n && !minus)) top.push(ch(t.p < 0n ? '−' : '+')); top.push(...topNodes(abs(t.p), t.r, t.k)); });
  const under = den > 1n || low ? topNodes(den, '1', -low) : null;
  const body = under ? [{ type: 'frac', form: 'stacked', num: top, den: under }] : top;
  return minus ? [ch('−'), ...body] : body;
}
/* rounded to dp places (small numbers to 3 figures), or in standard form when very large or very small; half goes up, away from 0 */
function rounded(v, dp) {
  const q = Array.isArray(v) ? v : decimalOf(v), minus = q[0] < 0n, p = abs(q[0]); if (!p) return { nodes: chars('0'), same: Array.isArray(v) };
  let ex = p.toString().length - q[1].toString().length; const T = k => (k >= 0 ? [p, q[1] * 10n ** BigInt(k)] : [p * 10n ** BigInt(-k), q[1]]);
  { const [a, b] = T(ex); if (a < b) ex--; }                                                       /* 10^ex ≤ v < 10^(ex + 1) */
  const cut = (a, b) => { const t = (2n * a + b) / (2n * b); return [t, t * b === a]; };
  const put = (t, places) => { const s = t.toString().padStart(places + 1, '0'), w = places ? s.slice(0, -places) : s, f = places ? s.slice(-places).replace(/0+$/, '') : ''; return w + (f ? '.' + f : ''); };
  let s, same;
  if (ex >= 12 || ex < -4) {
    const m = Math.max(dp, 3); let [t, e] = (() => { const [a, b] = T(ex); return cut(a * 10n ** BigInt(m), b); })(); same = e;
    if (t >= 10n ** BigInt(m + 1)) { t /= 10n; ex++; }
    s = [...chars(put(t, m)), ch('×'), ch('1'), { ...ch('0'), sup: chars(ex) }];
  } else { const places = ex < -2 ? Math.max(dp, 2 - ex) : dp; const [t, e] = cut(p * 10n ** BigInt(places), q[1]); same = e; s = chars(put(t, places)); }
  return { nodes: minus ? [ch('−'), ...s] : s, same: same && Array.isArray(v) };
}
/* an ordinary number as the fraction its first 14 figures write */
function decimalOf(n) { const [m, e] = n.toExponential(13).split('e'), [w, f] = m.split('.'), k = +e - f.length, i = BigInt(w + f); return k >= 0 ? [i * 10n ** BigInt(k), 1n] : [i, 10n ** BigInt(-k)]; }

/* the same exact arithmetic for the shapes (engine/figure.js, FIG-04): of('4.5') is a value, and every step keeps it exact or
   says that it is not (x null). A step with no real answer gives null */
const safe = f => (...a) => { if (a.some(v => v === null)) return null; try { return f(...a); } catch (e) { if (e instanceof Bad) return null; throw e; } };
export const EX = {
  of: s => { const [w, f = ''] = String(s).split('.'); return rat(BigInt((w || '0') + f), 10n ** BigInt(f.length)); },
  add: safe(add), sub: safe((a, b) => add(a, neg(b))), mul: safe(mul), div: safe(div), root: safe(v => root(v, 2)), neg: safe(neg),
  sin: safe(v => trig('sin', v, true)), cos: safe(v => trig('cos', v, true)), acos: safe(v => arc('cos', v, true)),
  /* { nodes, exact }: as he would write it: 3.5, 5√3, or a rounding */
  show: (v, dp = 2) => { const s = show(v, dp); if (s.same) return { nodes: s.approx, exact: true }; if (v.x && v.x.size === 1 && !asQ(v) && s.exact && JSON.stringify(s.exact).length < 420) return { nodes: s.exact, exact: true }; return { nodes: s.approx, exact: false }; },
};
