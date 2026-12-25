/* What Amani solves on the phone alone, exactly and step by step, and the check of what an AI wrote. It brings the calculator's sums and the
   app's checker with it, so it is fetched only when it is needed (DESK-08): nothing that loads with the app may import it.
     solve(text)      → { kind, rows: [[maths, reason]], say, first } or null: sums, linear and quadratic equations, two equations in two letters
     judge(rows, ask) → each line of an AI's working held against the app's own checker */
import { calcRow } from './calc.js';
import { mathify } from './mathify.js';
import { toText } from './clip.js';
import { check } from './working.js';

/* ---------- exact numbers ---------- */
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
class Far extends Error {}
const fr = (n, d = 1) => { if (!d) throw new Far(); if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); n /= g; d /= g; if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || Math.abs(n) > 1e9 || d > 1e6) throw new Far(); return [n || 0, d]; };
const add = (a, b) => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]), mul = (a, b) => fr(a[0] * b[0], a[1] * b[1]), neg = a => [-a[0] || 0, a[1]], sub = (a, b) => add(a, neg(b)), div = (a, b) => fr(a[0] * b[1], a[1] * b[0]), ONE = [1, 1], NIL = [0, 1];
const S = n => String(n).replace('-', '−'), num = a => (a[1] === 1 ? S(a[0]) : `${S(a[0])}/${a[1]}`), abs = a => [Math.abs(a[0]), a[1]];
const dp = (v, n = 2) => S(String(+v.toFixed(n)));

/* ---------- letters and numbers, multiplied out: a map from 'x', 'x²', 'xy' or '' to its number ---------- */
const plus = (p, q, k = ONE) => { const r = new Map(p); for (const [m, c] of q) { const v = add(r.get(m) || NIL, mul(c, k)); if (v[0]) r.set(m, v); else r.delete(m); } return r; };
const times = (p, q) => { let r = new Map(); for (const [a, c] of p) for (const [b, d] of q) { const m = [...a + b].sort().join(''); if (m.length > 2) throw new Far(); r = plus(r, new Map([[m, mul(c, d)]])); } return r; };
const tidy = t => String(t).replace(/[−–—]/g, '-').replace(/[×·*⋅]/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/([a-z])2(?![\d.])/g, '$1^2').replace(/\s+/g, ' ').trim();
/* one side of an equation read into such a map; anything it does not know is left to others */
function read(t) {
  let i = 0, open = false; const s = t.replace(/\s/g, ''), eat = c => s[i] === c && !!++i;
  const sum = () => { let v = eat('-') ? plus(new Map(), prod(), [-1, 1]) : (eat('+'), prod()); for (;;) { if (eat('+')) v = plus(v, prod()); else if (eat('-')) v = plus(v, prod(), [-1, 1]); else return v; } };
  const prod = () => { let v = pow(); for (;;) { if (eat('*')) v = times(v, pow()); else if (eat('/')) { const d = pow(); if (d.size !== 1 || !d.has('')) throw new Far(); v = times(v, new Map([['', div(ONE, d.get(''))]])); } else if (/[\da-z(.]/.test(s[i] || '')) v = times(v, pow()); else return v; } };
  const pow = () => { const v = one(); if (!eat('^')) return v; if (!eat('2')) throw new Far(); return times(v, v); };
  const one = () => { if (eat('(')) { open = true; const v = sum(); if (!eat(')')) throw new Far(); return v; } if (eat('-')) return plus(new Map(), pow(), [-1, 1]); const m = /^(\d+)(?:\.(\d+))?|^\.\d+/.exec(s.slice(i)); if (m) { i += m[0].length; if (m[1] === undefined) throw new Far(); const f = m[2] || ''; const v = fr(+(m[1] + f), 10 ** f.length); return v[0] ? new Map([['', v]]) : new Map(); } if (/[a-z]/.test(s[i] || '')) return new Map([[s[i++], ONE]]); throw new Far(); };
  const v = sum(); if (i < s.length) throw new Far(); return { p: v, open };
}
const at = (p, m) => p.get(m) || NIL;
const mon = m => (m.length === 2 && m[0] === m[1] ? m[0] + '^2' : m);
const term = (c, m, first) => { if (!c[0]) return ''; const a = abs(c), k = m && a[0] === a[1] ? '' : m && a[1] > 1 ? `(${num(a)})` : num(a); return (first ? (c[0] < 0 ? '−' : '') : c[0] < 0 ? ' − ' : ' + ') + k + mon(m); };
const show = p => { const l = [...p].sort(([a], [b]) => b.length - a.length || (a < b ? -1 : 1)); let t = ''; for (const [m, c] of l) t += term(c, m, !t); return t || '0'; };
const of = (...l) => new Map(l.filter(([, c]) => c[0]));

/* ---------- equations ---------- */
const side = (c, x) => (c[0] < 0 ? `Add ${num(abs(c))}${x} to both sides` : `Take ${num(c)}${x} from both sides`), only = (c, x) => (c[0] === c[1] && x ? [c, ''] : [c, '']) && side(c, x).replace(new RegExp(`\\b1${x || '#'}\\b`), x);
const clean = t => t.replace(/\*/g, ' × ').replace(/-/g, '−').replace(/\s*([=+])\s*/g, ' $1 ').replace(/([\w)])\s*−\s*/g, '$1 − ').replace(/\s+/g, ' ').trim();
function linear(L, R, x, rows) {
  let a = at(L, x), b = at(L, ''), c = at(R, x), d = at(R, '');
  const lcm = [a, b, c, d].reduce((m, q) => m / gcd(m, q[1]) * q[1], 1); if (lcm > 1) { const k = [lcm, 1]; [a, b, c, d] = [a, b, c, d].map(q => mul(q, k)); rows.push([`${show(of([x, a], ['', b]))} = ${show(of([x, c], ['', d]))}`, `Multiply both sides by ${lcm}, so that no fraction is left`]); }
  if (c[0]) { a = sub(a, c); rows.push([`${show(of([x, a], ['', b]))} = ${show(of(['', d]))}`, only(c, x)]); }
  if (!a[0]) return { rows, say: d[0] === b[0] && d[1] === b[1] ? `Both sides are the same, so every value of ${x} makes it true.` : `The ${x} is gone and what is left is not true, so no value of ${x} works.`, none: true };
  if (b[0]) { d = sub(d, b); rows.push([`${show(of([x, a]))} = ${num(d)}`, only(b, '')]); }
  const v = div(d, a); if (a[0] !== a[1]) rows.push([`${x} = ${num(v)}`, a[0] === -1 && a[1] === 1 ? 'Change the sign of both sides' : `Divide both sides by ${num(a)}`]);
  return { rows, say: 'Get the letter alone, one step at a time.' };
}
const root = n => { let out = 1, m = n; for (let k = 2; k * k <= m; k++) while (m % (k * k) === 0) { m /= k * k; out *= k; } return [out, m]; };
function quadratic(p, x, rows) {
  const l = [at(p, x + x), at(p, x), at(p, '')], m = l.reduce((s, q) => s / gcd(s, q[1]) * q[1], 1); let [a, b, c] = l.map(q => q[0] * (m / q[1])); const g = gcd(gcd(a, b), c) * (a < 0 ? -1 : 1); a /= g; b /= g; c /= g; b = b || 0; c = c || 0;
  const std = `${show(of([x + x, [a, 1]], [x, [b, 1]], ['', [c, 1]]))} = 0`, D = b * b - 4 * a * c, q = n => (n < 0 ? `(${S(n)})` : S(n));
  if (rows.length && rows[rows.length - 1][0].replace(/\s/g, '').replace(/²/g, '^2') !== std.replace(/\s/g, '')) { const was = rows.at(-1)[0]; rows.push([std, /=\s*0$/.test(was) ? (g < 0 && Math.abs(g) === 1 ? 'Change every sign, so that it begins with a plus' : m > 1 ? 'Clear the fractions' : Math.abs(g) > 1 ? `Divide every term by ${S(g)}` : 'Open the brackets and put like terms together') : 'Bring everything to one side']); }
  if (!Number.isSafeInteger(D)) throw new Far();
  if (D < 0) { rows.push([`b^2 − 4ac = ${S(b)}^2 − 4 × ${S(a)} × ${q(c)} = ${S(D)}`.replace(/= (−\d+)\^2/, '= ($1)^2'), 'Less than zero, and no real number has a square root there']); return { rows, say: 'No real number makes this one true: its graph never touches the axis.', none: true }; }
  const two = (u, v) => (u === v ? `${x} = ${u} twice` : `${x} = ${u} or ${x} = ${v}`);
  if (!b && c) { const v = fr(-c, a), [k, r] = root(v[0] * v[1]); rows.push([`${x}^2 = ${num(v)}`, a === 1 ? only([c, 1], '') : `${only([c, 1], '')}, then divide by ${a}`]); const u = fr(k, v[1]), t = r === 1 ? num(u) : `${u[0] === 1 ? '' : u[0]}sqrt(${r})${u[1] > 1 ? `/${u[1]}` : ''}`; rows.push([two(t, '−' + t), 'A square root can be plus or minus']); return { rows, say: 'There is only a square and a number, so a square root ends it.' }; }
  const s = Math.sqrt(D);
  if (Number.isInteger(s)) {
    const r1 = fr(-b - s, 2 * a), r2 = fr(-b + s, 2 * a), fac = r => `${show(of([x, [r[1], 1]], ['', [-r[0], 1]]))}`;
    if (!c) { rows.push([`${x}(${show(of([x, [a, 1]], ['', [b, 1]]))}) = 0`, `Both terms have ${x} in them, so take it out`]); rows.push([`${x} = 0 or ${show(of([x, [a, 1]], ['', [b, 1]]))} = 0`, 'A product is zero only if a part of it is']); }
    else {
      const u = (b + s) / 2, v = (b - s) / 2; rows.push([`${q(u)} × ${q(v)} = ${S(a * c)}`, `Two numbers that multiply to ${S(a * c)} and add up to ${S(b)}`]);
      if (a > 1) rows.push([`${show(of([x + x, [a, 1]]))}${term([u, 1], x)}${term([v, 1], x)}${term([c, 1], '')} = 0`, 'Split the middle term with those two']);
      const A = fac(r1), B = fac(r2); rows.push([A === B ? `(${A})^2 = 0` : `(${A})(${B}) = 0`, a > 1 ? 'Take out what is common in each pair' : 'The two numbers go into the brackets']); if (A !== B) rows.push([`${A} = 0 or ${B} = 0`, 'A product is zero only if a part of it is']);
    }
    rows.push([c ? two(num(r1), num(r2)) : two('0', num(b > 0 ? r1 : r2)), 'Get the letter alone in each']); return { rows, say: c ? 'This one breaks into two brackets.' : 'There is no number by itself, so take the letter out.' };
  }
  const [k, r] = root(D), g2 = gcd(gcd(b, k), 2 * a), t = `${b ? S(-b / g2) + ' ± ' : '±'}${k / g2 === 1 ? '' : k / g2}sqrt(${r})`, e = 2 * a / g2;
  rows.push([`${x} = (${S(-b)} ± sqrt(${q(b)}^2 − 4 × ${S(a)} × ${q(c)}))/${2 * a}`.replace('(0 ± ', '(± '), 'The formula, with the numbers put in']); rows.push([e === 1 ? `${x} = ${t}` : `${x} = (${t})/${e}`, 'Work out what is under the root']); rows.push([`${x} = ${dp((-b - s) / 2 / a)} or ${x} = ${dp((-b + s) / 2 / a)}`, 'To two decimal places']); return { rows, say: 'The brackets do not come out whole, so I used the formula.' };
}
function pair(e, f, rows) {
  const ls = [...new Set([...e.keys(), ...f.keys()].join(''))].sort(); if (ls.length !== 2 || [...e.keys(), ...f.keys()].some(m => m.length > 1)) throw new Far(); let [x, y] = ls;
  const L = p => `${show(of([ls[0], at(p, ls[0])], [ls[1], at(p, ls[1])]))} = ${num(neg(at(p, '')))}`; const whole = p => { const m = [...p.values()].reduce((s, q) => s / gcd(s, q[1]) * q[1], 1); return plus(new Map(), p, [m, 1]); };
  e = whole(e); f = whole(f); if (!at(e, x)[0] || !at(e, y)[0] || !at(f, x)[0] || !at(f, y)[0]) throw new Far();
  const need = z => { const a = Math.abs(at(e, z)[0]), b = Math.abs(at(f, z)[0]), m = a / gcd(a, b) * b; return [m / a, m / b, m]; }; if (need(y)[2] > need(x)[2]) [x, y] = [y, x]; const [k, h] = need(y);
  const E = plus(new Map(), e, [k, 1]), F = plus(new Map(), f, [h, 1]); if (k > 1) rows.push([L(E), `Multiply the first by ${k}`]); if (h > 1) rows.push([L(F), `Multiply the second by ${h}`]);
  const same = Math.sign(at(E, y)[0]) === Math.sign(at(F, y)[0]), T = same ? plus(E, F, [-1, 1]) : plus(E, F); const a = at(T, x), d = neg(at(T, '')); if (!a[0]) return { rows, say: d[0] ? 'The letters go away and what is left is not true, so the two have no answer together.' : 'The two are the same line, so there are answers without end.', none: true };
  rows.push([`${show(of([x, a]))} = ${num(d)}`, `${same ? 'Take the second from the first' : 'Add the two'}, and ${y} goes away`]); const v = div(d, a); if (a[0] !== a[1]) rows.push([`${x} = ${num(v)}`, `Divide both sides by ${num(a)}`]);
  const w = div(neg(add(at(e, ''), mul(at(e, x), v))), at(e, y)); rows.push([`${y} = ${num(w)}`, `Put ${x} = ${num(v)} into the first`]); return { rows, say: `Make one letter go away, then the other is easy.` };
}
const nodes = t => mathify(t) || [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'math' }));
const LEAD = /^(?:please\s+)?(?:can you\s+)?(?:solve(?: for [a-z])?|find [a-z]|find the value of [a-z]|what is|what's|whats|calculate|work out|evaluate|simplify|how much is)\s*(?:when|if|in|for|the equations?)?\s*[:.]?\s+/i;
export function solve(text) {
  let raw = String(text || '').trim(); if (!raw || raw.length > 160) return null; raw = raw.replace(LEAD, '').replace(/[?.!]+$/, '').trim(); const t = tidy(raw), eq = (t.match(/=/g) || []).length;
  try {
    if (eq === 2) {
      const l = t.split(/\s*(?:,|;|\band\b|&|\n)\s*/).filter(Boolean); if (l.length !== 2) return null; const p = l.map(s => { const [a, b] = s.split('=').map(read); return plus(a.p, b.p, [-1, 1]); }), rows = l.map((s, i) => [clean(s), i ? 'and this one' : 'Two equations']); return done('pair', pair(p[0], p[1], rows));
    }
    if (eq === 1) {
      const [A, B] = t.split('=').map(read), all = plus(A.p, B.p, [-1, 1]), ls = [...new Set([...A.p.keys(), ...B.p.keys()].join(''))]; if (ls.length !== 1) return null; const x = ls[0], rows = [[clean(t), 'The question']];
      if (at(all, x + x)[0]) return done('quadratic', quadratic(all, x, rows)); const open = `${show(A.p)} = ${show(B.p)}`; if (at(A.p, x + x)[0]) return null; if (open.replace(/[\s()]/g, '') !== rows[0][0].replace(/[\s()]/g, '')) rows.push([open, A.open || B.open ? 'Open the brackets' : 'Put like terms together']);
      if (!at(A.p, x)[0]) { rows.push([`${show(B.p)} = ${show(A.p)}`, 'Turn it round, so that the letter is on the left']); return done('linear', linear(B.p, A.p, x, rows)); } const r = linear(A.p, B.p, x, rows); return r.rows.length > 1 ? done('linear', r) : null;
    }
    if (eq || !/\d/.test(t) || !/[+*/^%√-]|sqrt|\bof\b/.test(t.slice(1) + (/^[√s]/.test(t) ? t[0] === '√' ? '√' : ' sqrt' : ''))) return null; if (!/^[\d\s+*/^().,%√π-]+$/.test(t.replace(/sqrt|cbrt|sin|cos|tan|log|\bof\b/g, ''))) return null;
    if (/\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(t) || /[\d)] +[\d(]/.test(t.replace(/\d+ \d+\/\d+/g, '1').replace(/(?<![\d.])\d{1,3}(?: \d{3})+(?!\d)/g, '1'))) return null;
    const q = t.replace(/(?<![\d.])(\d{1,3}(?:[ ,]\d{3})+)(?!\d)/g, s => s.replace(/[ ,]/g, '')).replace(/(\d+) (\d+)\/(\d+)/g, (m, a, b, c) => (+b < +c ? `((${+a * +c + +b})/(${c}))` : m)).replace(/(\d+(?:\.\d+)?) ?% ?of ?(?=[\d(])/g, '($1/100)*').replace(/%/g, '/100').replace(/\s/g, ''), r = calcRow(nodes(q.replace(/\*/g, '×').replace(/-/g, '−')));
    if (r.error) return /divide by 0/i.test(r.error) ? { kind: 'sum', rows: [], say: 'Nothing can be divided by 0, so this has no answer.', none: true } : null; const near = toText(r.approx), exact = r.exact && toText(r.exact), dec = r.same && /\.\d/.test(t), one = !exact || dec || exact === near ? near : exact, left = clean(raw.replace(/\s*%\s*of\s*/g, '% of '));
    const rows = [[`${left.replace(/% of /g, '% × ').replace(/(\d[\d.]*)% × /g, '($1)/100 × ')} ${r.same ? '=' : exact && one === exact ? '=' : '≈'} ${one}`, '']]; if (one !== near) rows.push([`${one} ${r.same ? '=' : '≈'} ${near}`, r.same ? 'As a decimal' : 'To three decimal places']); return { kind: 'sum', rows, say: '' };
  } catch (e) { if (e instanceof Far) return null; throw e; }
}
/* what the phone worked out is only shown when the app's own checker finds nothing against it */
function done(kind, r) { if (r.rows.length > 14) return null; if (kind !== 'pair') try { if (check(r.rows.map(x => nodes(x[0]))).some(v => ['wrong', 'lost', 'extra'].includes(v.is))) return null; } catch (e) { return null; } return { kind, ...r }; }

/* her lines of working, held against the app's own checker: 'ok', 'no' or '' (not something it can judge) for each */
export function judge(rows, ask) { try { return check(rows.map(r => nodes(r[0])), ask ? { ask } : {}).map(v => (v.is === 'ok' ? 'ok' : v.is === 'wrong' || v.is === 'lost' || v.is === 'extra' ? 'no' : '')); } catch (e) { return rows.map(() => ''); } }
