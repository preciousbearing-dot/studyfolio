/* The calculator's arithmetic (spec tools.md CALC-02 to CALC-04, CALC-11), on the notebook's own nodes. */
import { calcRow, pack, unpack } from '../../engine/calc.js';
import { mathify } from '../../engine/mathify.js';
import { check, eq, finish } from './dsl.mjs';

import { row } from './notation.mjs';
const text = r => r.map(n => {
  const t = n.type === 'char' ? n.v : n.type === 'frac' ? '[' + text(n.num) + '/' + text(n.den) + ']' : n.type === 'root' ? '√' + (n.rad.length > 1 ? '(' + text(n.rad) + ')' : text(n.rad)) : '?';
  return t + (n.sup ? '^' + text(n.sup) : '');
}).join('');
const calc = (s, o) => { const r = calcRow(row(s), o); return r.error ? '! ' + r.error : (r.exact ? text(r.exact) : '-') + (r.same ? ' = ' : ' ≈ ') + text(r.approx); };
const is = (s, want, o) => eq(s, calc(s, o), want);

/* exact first (CALC-02) */
is('F[1|3]+F[1|6]', '[1/2] = 0.5');
is('R[5^{2}+7^{2}−2×5×7×cos60°]', '√(39) ≈ 6.245');
is('R[5^{2}+7^{2}]', '√(74) ≈ 8.602');
is('3×450+2×150', '1650 = 1650');
is('R[50]', '5√2 ≈ 7.071'); is('R[F[1|2]]', '[√2/2] ≈ 0.707'); is('R[F[9|16]]', '[3/4] = 0.75');
is('2+R[3]', '2+√3 ≈ 3.732'); is('F[1|2+R[3]]', '2−√3 ≈ 0.268'); is('F[1+R[5]|2]', '[1+√5/2] ≈ 1.618');
is('R[2]×R[8]', '4 = 4'); is('R[2]×R[2]−2', '0 = 0'); is('R[3|27]', '3 = 3'); is('R[3|−8]', '−2 = −2'); is('R[3|10]', '- ≈ 2.154');
is('(R[3]+R[2])(R[3]−R[2])', '1 = 1'); is('2π', '2π ≈ 6.283'); is('π7^{2}', '49π ≈ 153.938'); is('F[4|3]π3^{3}', '36π ≈ 113.097'); is('F[1|π]', '[1/π] ≈ 0.318');
is('0.1+0.2', '[3/10] = 0.3'); is('2^{10}', '1024 = 1024'); is('2^{−3}', '[1/8] = 0.125'); is('8^{F[2|3]}', '4 = 4'); is('(−8)^{F[1|3]}', '−2 = −2');
is('F[1|3]×3', '1 = 1'); is('F[22|7]', '[22/7] ≈ 3.143');
/* bar numbers, as a log below 0 is written */
{ const S = '\u0305', v = t => { const r = calcRow(mathify(t.replace(/~/g, S))); return r.error || +r.value.n.toFixed(6); }; for (const [t, w] of [['2~.5386', -1.4614], ['2~.5386+1.7124', .251], ['(3~.4771)/2', -1.26145], ['1~2~.5', -11.5], ['5-1~.7', 5.3], ['2~', -2], ['32~.5', 'There is a sign missing before the bar number']]) eq('bar number ' + t, v(t), w); }
/* a power with a point in it: never by way of 10^549 (found by the topic Logarithms) */
is('10^{0.549}', '- ≈ 3.54'); is('10^{0.539}', '- ≈ 3.459'); is('10^{1.549}', '- ≈ 35.4'); is('10^{−2+0.549}', '- ≈ 0.035'); is('10^{−0.549}', '- ≈ 0.282'); is('32^{0.2}', '2 = 2'); is('0.25^{1.5}', '[1/8] = 0.125');
is('(−8)^{F[2|3]}', '4 = 4'); is('(−8)^{F[5|3]}', '−32 = −32');
{ const off = []; for (let i = 0; i < 1000; i++) for (const [b, B] of [['10', 10], ['7.3', 7.3], ['0.4', .4]]) { const e = i / 1000 + i % 5, s = e.toFixed(3), r = calcRow(row(`${b}^{${s}}`)), w = B ** +s; if (r.error || Math.abs(r.value.n - w) > 1e-9 * w) off.push(b + '^' + s + ' ' + (r.error || r.value.n)); } check('3000 powers with three places agree with the plain sum', !off.length, off.slice(0, 4).join('; ')); }
/* angles */
is('sin30', '[1/2] = 0.5'); is('sin(45)', '[√2/2] ≈ 0.707'); is('cos30', '[√3/2] ≈ 0.866'); is('tan60', '√3 ≈ 1.732'); is('tan45', '1 = 1'); is('sin75', '[√6+√2/4] ≈ 0.966'); is('sin15', '[√6−√2/4] ≈ 0.259');
is('sin150', '[1/2] = 0.5'); is('cos120', '−[1/2] = −0.5'); is('tan(−30)', '−[√3/3] ≈ −0.577'); is('cos90', '0 = 0'); is('sin−30', '−[1/2] = −0.5'); is('sin40', '- ≈ 0.643'); is('tan15', '2−√3 ≈ 0.268');
is('sin^{2}35+cos^{2}35', '- ≈ 1'); is('sin^{2}30+cos^{2}30', '1 = 1'); is('sin(30)^{2}', '[1/4] = 0.25'); is('sin30cos60', '[1/4] = 0.25');
is('sin^{−1}(F[1|2])', '30 = 30'); is('cos^{−1}0', '90 = 90'); is('tan^{−1}1', '45 = 45'); is('cos^{−1}(F[R[3]|2])', '30 = 30'); is('sin^{−1}0.6', '- ≈ 36.87'); is('tan^{−1}1000000', '- ≈ 90');
is('sin(F[π|6])', '[1/2] = 0.5', { deg: false }); is('sin^{−1}1', '[π/2] ≈ 1.571', { deg: false }); is('sin30°', '[1/2] = 0.5', { deg: false });
/* logs, factorials, choosing */
is('log1000', '3 = 3'); is('log_{2}8', '3 = 3'); is('log_{8}4', '[2/3] ≈ 0.667'); is('log2', '- ≈ 0.301'); is('ln(e^{3})', '3 = 3'); is('lne', '1 = 1'); is('log0.01', '−2 = −2'); is('ln5', '- ≈ 1.609');
is('5!', '120 = 120'); is('0!', '1 = 1'); is('5C2', '10 = 10'); is('5P2', '20 = 20'); is('52C5', '2598960 = 2598960'); is('3!+2', '8 = 8');
/* order of working, signs, side by side */
is('2+3×4', '14 = 14'); is('−3^{2}', '−9 = −9'); is('(−3)^{2}', '9 = 9'); is('3×−2', '−6 = −6'); is('12÷2π', '[6/π] ≈ 1.91'); is('20−5−3', '12 = 12'); is('48÷4÷3', '4 = 4'); is('2^{3^{2}}', '512 = 512'); is('3(4+1)', '15 = 15'); is('A[3−8]', '5 = 5');
is('50%×80', '40 = 40'); is('15%', '[3/20] = 0.15'); is('M[2|1|2]+1', '[7/2] = 3.5'); is('2F[1|2]×2', '5 = 5'); is('12,500÷5', '2500 = 2500'); is('.5+1', '[3/2] = 1.5'); is('2 + 3', '5 = 5');
/* large, small, rounding */
is('1.5×10^{3}', '1500 = 1500'); is('6.02×10^{23}×2', '- = 1.204×10^24'); is('F[1|80000]', '[1/80000] = 1.25×10^−5'); is('0.0012345', '[2469/2000000] ≈ 0.00123'); is('1.0005', '[2001/2000] ≈ 1.001'); is('F[2|3]×1000000', '[2000000/3] ≈ 666666.667'); is('99999×99999', '9999800001 = 9999800001');
/* last answer and letters with a value */
const ans = calcRow(row('R[39]')).value;
is('@^{2}', '39 = 39', { ans }); is('R[a^{2}+b^{2}]', '√(74) ≈ 8.602', { vars: { a: calcRow(row('5')).value, b: calcRow(row('7')).value } });
eq('the letters it used are named', calcRow(row('2a'), { vars: { a: ans, b: ans } }).used.join(), 'a');
check('0.1 + 0.2 shows the decimal first, 1/3 + 1/6 the fraction', calcRow(row('0.1+0.2')).decimal && !calcRow(row('F[1|3]+F[1|6]')).decimal);
/* mistakes: a plain sentence, never a wrong number (CALC-04) */
is('5÷0', '! You cannot divide by 0'); is('F[1|2−2]', '! You cannot divide by 0'); is('F[1|cos90]', '! You cannot divide by 0'); is('R[−4]', '! A negative number has no real square root'); is('tan90', '! tan has no value at this angle');
is('sin^{−1}2', '! sin⁻¹ needs a number from −1 to 1'); is('log0', '! A log needs a number above 0'); is('2.5!', '! n! needs whole numbers, 0 or more'); is('171!', '! That number is too big for the calculator'); is('9^{9^{9^{9}}}', '! That number is too big for the calculator');
is('3C5', '! nCr: the second number cannot be more than the first'); is('1.2.3', '! A number can have only one point'); is('3 4', '! There is a sign missing between two numbers'); is('2x', '! The calculator does not know the value of x'); is('2+3=', '! Leave the = out of the sum'); is('0^{0}', '! 0 to the power 0 has no fixed value'); is('×3', '! There is a sign with no number before it'); is('@', '! There is no last answer yet');
for (const s of ['', '2+', 'F[1|]', 'R[]', '5^{}', 'sin', '3×(', '□+1', '2−']) check('unfinished, said quietly: ' + s, calcRow(row(s)).unfinished === true, calc(s));
/* what it draws can go on the page: only known nodes, and it can read its own answers back */
for (const s of ['F[1+R[5]|2]', 'sin15', 'F[7|3]π', 'R[3]−2', 'F[−22|7]']) { const a = calcRow(row(s)), b = calcRow(a.exact); check('its answer reads back the same: ' + s, b.value && Math.abs(a.value.n - b.value.n) < 1e-12 && text(b.exact) === text(a.exact)); }

/* random sums against ordinary arithmetic: exact and decimal must always agree */
let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
function make(d) {
  const k = d ? rnd(9) : 0;
  if (k < 2) { const v = rnd(12) + 1; return [String(v), v]; }
  const [a, x] = make(d - 1), [b, y] = make(d - 1);
  if (k === 2) return [`(${a}+${b})`, x + y]; if (k === 3) return [`(${a}−${b})`, x - y]; if (k === 4) return [`(${a}×${b})`, x * y];
  if (k === 5) return [`F[${a}|${b}]`, x / y]; if (k === 6) return [`R[${a}]`, Math.sqrt(x)]; if (k === 7) return [`(${a})^{2}`, x * x]; return [`(${a}÷${b})`, x / y];
}
let tried = 0, wrong = [], t0 = Date.now(), slow = 0;
for (let i = 0; i < 6000; i++) {
  const [s, want] = make(4), t = Date.now(), r = calcRow(row(s)); slow = Math.max(slow, Date.now() - t);
  if (r.error) { if (Number.isFinite(want) && Math.abs(want) > 1e-6 && Math.abs(want) < 1e6 && !/divide|negative/.test(r.error)) wrong.push(s + ' ' + r.error); continue; }
  tried++; const near = (p, q) => Math.abs(p - q) <= 1e-7 * Math.max(1, Math.abs(q));
  if (Number.isFinite(want) && !near(r.value.n, want)) wrong.push(s + ' ' + r.value.n + ' ' + want);
  if (r.exact) { const b = calcRow(r.exact); if (!b.value || !near(b.value.n, r.value.n)) wrong.push('exact ' + s + ' ' + text(r.exact)); }
}
check('6000 random sums agree with ordinary arithmetic (' + tried + ' with an answer)', !wrong.length && tried > 3000, wrong.slice(0, 5).join(' ; '));
check('a sum is quick (slowest ' + slow + ' ms)', slow < 200);
/* the last answer is kept between openings: written, read back and used, it gives the very same answer */
const off = [];
for (const s of ['F[1|3]', 'R[39]', 'π', '2^{100}', '1.5', 'R[2]+R[3]+π', '0', '-F[7|12]', 'R[3|5]', '10^{300}', '1÷7', 'sin 1']) {
  const r = calcRow(row(s)); if (r.error) { off.push(s + ' ' + r.error); continue; }
  const u = unpack(JSON.parse(JSON.stringify(pack(r.value)))), a = u && calcRow([{ type: 'char', v: 'Ans', mode: 'math' }], { ans: u }), b = calcRow([{ type: 'char', v: 'Ans', mode: 'math' }], { ans: r.value });
  if (!a || a.error || text(a.exact || a.approx) !== text(b.exact || b.approx) || a.value.n !== b.value.n) off.push(s);
}
check('an answer kept and read back is the same answer', !off.length, off.join(' ; '));
check('anything else is not taken for an answer', [null, 5, {}, { n: 'x' }, { n: 1, x: [['__proto__', '1', '1']] }, { n: 1, x: [['1,0', '1', '0']] }, { n: 1, x: [['1,0', '2', '1']] }, { n: Infinity, x: null }, { n: 1, x: 7 }].every(v => unpack(v) === null));
{ const r = calcRow(row('R[' + '1' + '0'.repeat(15) + '3]')); check('the root of a very large number is worked out, not called too big', !r.error && Math.abs(r.value.n - 1e8) < 1, r.error); }

/* ---- units and named parts of a figure (CALC-06) ---- */
const txt = r => r.map(n => (n.type === 'paren' ? '(' + txt(n.body) + ')' : n.type === 'space' ? ' ' : text([n]))).join('');
const names = { AB: { n: 5, x: null, u: { d: 'length', s: 'cm', p: 1 } }, '∠B': { n: 60, x: null, a: 1 } };
{ const five = calcRow(row('5')).value, sixty = calcRow(row('60')).value, q39 = calcRow(row('R[39]')).value; Object.assign(names, { AB: { ...five, u: names.AB.u }, BC: { ...calcRow(row('7')).value, u: names.AB.u }, CA: { ...q39, u: names.AB.u }, '∠B': { ...sixty, a: 1 } }); }
const MARKS = ['AB', 'BC', 'CA', '∠B'], back = r => r.map(n => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, Array.isArray(v) ? back(v) : k === 'v' && /[\ue000-\ue003]/.test(v) ? MARKS[v.charCodeAt(0) - 0xe000] : v]))), put = s => back(row(s.replace(/AB|BC|CA|∠B/g, m => String.fromCharCode(0xe000 + MARKS.indexOf(m)))));
const U = (s, o) => { const r = calcRow(put(s), { names, ...o }); return r.error ? '! ' + r.error : (r.exact ? txt(r.exact) : '-') + (r.same ? ' = ' : ' ≈ ') + txt(r.approx); };
for (const [s, want] of [
  ['5cm+7cm', '12 cm = 12 cm'], ['5cm+7mm', '[57/10] cm = 5.7 cm'], ['1km−300m', '! The calculator does not know the value of m'], ['1km−300 m', '[7/10] km = 0.7 km'], ['5cm×4cm', '20 cm^2 = 20 cm^2'], ['20cm^{2}÷4cm', '5 cm = 5 cm'], ['2 m÷50cm', '4 = 4'],
  ['5cm+7kg', '! cm and kg cannot be added or taken away: one is a length, the other a mass'], ['5cm+2cm^{2}', '! cm and cm² cannot be added or taken away: one is a length, the other an area'], ['5cm+7', '! A plain number and cm cannot be added or taken away'], ['5cm×2kg', '! The calculator does not multiply cm by kg'],
  ['R[5cm]', '! cm has no square root'], ['R[36cm^{2}]', '6 cm = 6 cm'], ['(3cm)^{2}', '9 cm^2 = 9 cm^2'], ['sin(5cm)', '! sin takes a plain number, not cm'], ['2^{3cm}', '! A power is a plain number, not cm'], ['5kg+250 g', '[21/4] kg = 5.25 kg'], ['50%×8cm', '4 cm = 4 cm'], ['−5cm', '−5 cm = −5 cm'],
  ['AB', '5 cm = 5 cm'], ['AB+BC', '12 cm = 12 cm'], ['F[1|2]AB×BC×sin ∠B', '[35√3/4] cm^2 ≈ 15.155 cm^2'], ['R[AB^{2}+BC^{2}−2AB×BC×cos ∠B]', '√(39) cm ≈ 6.245 cm'], ['AB+CA', '(5+√(39)) cm ≈ 11.245 cm'], ['CA×CA', '39 cm^2 = 39 cm^2'], ['F[AB|BC]', '[5/7] = 0.714'.replace('=', '≈')], ['∠B+30', '90 = 90'], ['2cm 3cm', '6 cm^2 = 6 cm^2'], ['5kgm', null], ['5m', '! The calculator does not know the value of m'], ['5 m', '5 m = 5 m'],
]) { const g = U(s); check('units: ' + s, want === null ? g.startsWith('!') : g === want, g); }
check('units: an angle of a figure in radians', U('sin ∠B', { deg: false }) === U('sin ∠B') && U('∠B', { deg: false }).startsWith('[π/3]'), U('∠B', { deg: false }));
check('units: a letter with a value on the page is that letter, not a unit', calcRow(row('5 m'), { vars: { m: calcRow(row('3')).value } }).value.n === 15 && calcRow(row('5cm'), { vars: { c: calcRow(row('2')).value, m: calcRow(row('3')).value } }).value.n === 30);
{ const r = calcRow(put('AB×BC'), { names }).value, u = unpack(JSON.parse(JSON.stringify(pack(r)))), a = unpack(JSON.parse(JSON.stringify(pack(names['∠B'])))); check('units: kept and read back', u && u.u.s === 'cm' && u.u.p === 2 && u.u.d === 'length' && u.n === 35 && a.a === 1 && !unpack({ n: 1, x: null, u: ['constructor', 1] }) && !unpack({ n: 1, x: null, u: ['cm', 0] }) && !unpack({ n: 1, u: 'cm' })); }
/* 3000 random sums of lengths, against the same sum done in plain millimetres */
{ const mm = { mm: 1, cm: 10, m: 1000, km: 1e6 }, un = Object.keys(mm), off = []; let done = 0, refused = 0;
  const mk = d => { if (!d || rnd(5) === 0) { const v = rnd(40) + 1, u = rnd(4); return u === 0 && rnd(2) ? [String(v), v, 0] : [v + ' ' + un[u], v * mm[un[u]], 1]; } const [a, x, p] = mk(d - 1), [b, y, q] = mk(d - 1), k = rnd(4); return k === 0 ? [`(${a}+${b})`, x + y, p === q ? p : NaN] : k === 1 ? [`(${a}−${b})`, x - y, p === q ? p : NaN] : k === 2 ? [`(${a})×(${b})`, x * y, p + q] : [`F[${a}|${b}]`, x / y, p - q]; };
  for (let i = 0; i < 3000; i++) { const [s, v, p] = mk(3), r = calcRow(row(s)); if (r.error) { if (/added or taken/.test(r.error)) { refused++; if (!Number.isNaN(p)) off.push([s, r.error]); } else if (!/divide by 0|too long/.test(r.error)) off.push([s, r.error]); continue; } if (Number.isNaN(p)) { off.push([s, 'should be refused']); continue; } done++; const u = r.value.u, got = r.value.n * (u ? mm[u.s] ** u.p : 1); if ((u ? u.p : 0) !== p && v !== 0 || Math.abs(got - v) > 1e-7 * Math.max(Math.abs(v), 1e-9) + 1e-7) off.push([s, got, v, p]); }
  check(`units: 3000 random sums of lengths agree with plain millimetres (${done} worked out, ${refused} refused)`, !off.length && done > 1000 && refused > 200, JSON.stringify(off.slice(0, 4))); }
finish();
