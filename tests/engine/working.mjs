/* Check my working, the engine (engine/working.js): cases by hand, then thousands of workings made up by rule. A right working must never be
   called wrong, and a line with a slip must never be called right: what is right is found here with whole-number fractions, not by the engine. */
import { mathify } from '../../engine/mathify.js';
import { check as judge } from '../../engine/working.js';
import { check, eq, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';
/* node tests/engine/working.mjs [part ...]: the parts run side by side */
const only = process.argv.slice(2), on = p => !only.length || only.includes(p);
const R = t => mathify(t) || [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'math' })), is = l => judge(l.map(R)).map(x => x.is).join(' ');
const T = [
 [['log(x)=-2','x=0.02'],'first wrong'],[['log(x)=-2','x=-0.01'],'first wrong'],[['log(x)=7','x=1000000'],'first wrong'],[['4.76×2.83','=10^0.6776×10^0.4618'],'first wrong'],[['x^2=0.0001','x=0.01'],'first lost'],[['log(8)/log(2)','=4'],'first wrong'],[['2̅.5386×3','=6̅.6158'],'first wrong'],[['log(0.03456)','=2̅.5396'],'first wrong'],[['5+.6158','=6+.6158'],'first wrong'],
 [['√(9a^2)','=4a'],'first wrong'],[['√(9a^2)','=-3a'],'first wrong'],[['(16x^4)^(3/4)','=8x^4'],'first wrong'],[['√(a^2+b^2)','=a+b'],'first wrong'],[['√(x^2+9)','=x+3'],'first wrong'],[['(8x^6)^(2/3)','=-4x^4'],'first wrong'],[['√(a^2)-b','=a+b'],'first wrong'],
 [['3(x+2)=21', '3x+6=21', '3x=15', 'x=5'], 'first ok ok ok'], [['3(x+2)=21', '3x+2=21', '3x=19', 'x=19/3'], 'first wrong ok ok'], [['x^2-5x+6=0', '(x-2)(x-3)=0', 'x=2 or x=3'], 'first ok ok'], [['x^2-5x+6=0', 'x=2 or 3'], 'first ok'], [['x^2-5x+6=0', '(x+2)(x-3)=0'], 'first wrong'], [['x^2=9', 'x=3'], 'first lost'], [['x^2=9', 'x=±3'], 'first ok'], [['√(x+2)=x', 'x+2=x^2'], 'first extra'],
 [['3x=7', 'x=2.33'], 'first ok'], [['3x=7', 'x=2.34'], 'first wrong'], [['2x-5=9', '2x=9-5'], 'first wrong'], [['x+y=5', 'x-y=1', '2x=6', 'x=3', '3+y=5', 'y=2'], 'first maybe ok ok ok ok'], [['A=1/2 bh', 'A=1/2×4×5', 'A=10'], 'first skip ok'], [['b=4', 'h=5', 'A=1/2 bh', 'A=1/2×4×5', 'A=10'], 'first maybe maybe ok ok'], [['3(x+2)+4', '=3x+6+4', '=3x+10'], 'first ok ok'], [['3(x+2)+4', '=3x+2+4'], 'first wrong'],
 [['y=mx+c', 'y-c=mx', 'x=(y-c)/m'], 'first ok ok'], [['(x+1)/(x-1)=3', 'x+1=3(x-1)', 'x+1=3x-3', '4=2x', 'x=2'], 'first ok ok ok ok'], [['2^x=8', '2^x=2^3', 'x=3'], 'first ok ok'], [['sin x=0.5', 'x=30'], 'first ok'], [['x^2+4=0', 'x=2'], 'first wrong'], [['hello world', 'x=2'], 'skip first'], [['x=500 cm', 'x=5 m'], 'first skip'], [['3x=15 cm', 'x=5 cm'], 'first ok'], [['5m=10', 'm=2'], 'first ok'], [['x^2=16', 'x=4 or x=-4', ], 'first ok'], [['x^2+2x=8','x^2+2x+1=9','(x+1)^2=9','x+1=±3','x=2 or x=-4'],'first ok ok ok ok'], [['1/x+1/2=1','1/x=1/2','x=2'],'first ok ok'],[['C=2πr','r=C/(2π)'],'first ok'],[['tan θ=1','θ=45'],'first ok'],[['∴ x=2','∴ x=2'],'first ok'],[['2x','='],'first skip'], [['17×23=391'], 'first'], [['2+3=6'], 'wrong'], [['x=2+3=6'], 'wrong'], [['x^3=8', 'x=2'], 'first ok'], [['x^2=2x', 'x=2'], 'first lost'],
 [['log_10 x=2', 'x=10^2', 'x=100'], 'first ok ok'], [['x=5 cm', 'x=5'], 'first ok'],[['C=2×π×7','=2×22/7×7','=44'],'first ok ok'],[['A=π×7^2','A=22/7×49','A=154'],'first ok ok'],[['A=π×5^2','A=3.142×25','A=78.55'],'first ok ok'],[['A=π×5^2','A=3.142×25','A=78.6'],'first ok ok'],[['A=π×5^2','A=3.142×25','A=87.55'],'first ok wrong'],[['A=π×5^2','A=3.24×25'],'first wrong'],
 [['x=10×sin 40','x=10×0.6428','x=6.428'],'first ok ok'],[['x=10 sin 40','=10×0.6428','=6.43'],'first ok ok'],[['x=10 sin 40','=10×0.6482'],'first wrong'],[['2.5x=10','x=4.05'],'first wrong'],[['2.5x=10','x=4'],'first ok'],[['x/4=3','0.25x=3','x=12'],'first ok ok'],[['x/4=3','0.26x=3'],'first wrong'],
 [['7x=100','x=14.2857','x≈14.3','x≈14'],'first ok ok ok'],[['x=1234','x≈1200'],'first ok'],[['x=1234','x≈1300'],'first wrong'],[['x=1234','x=1200'],'first wrong'],[['x=19/3','x=6.33 (3 s.f.)'],'first ok'],[['x=19/3','x=6.33 (2 d.p.)'],'first ok'],
 [['x+y=5 ...(1)','2x+y=7 ...(2)','x=2','y=3'],'first maybe ok ok'],[['x+y=5 (1)','x-y=1 (2)','2x=6','x=3'],'first maybe ok ok'],[['x+y=5 ---(i)','x-y=1 ---(ii)','2x=6'],'first maybe ok'],[['x=5 (2)','x=5'],'first ok'],
 [['x+y=5','x-y=-1','x=2, y=3'],'first maybe ok'],[['x+y=5','x-y=-1','x=2 and y=3'],'first maybe ok'],[['x+y=5','x-y=-1','x=2, y=4'],'first maybe wrong'],[['a=1, b=-5, c=6'],'first'],
 [['sin θ=3/5','θ=sin^-1(3/5)','θ=36.87°'],'first ok ok'],[['sin θ=0.6','θ=36.87°'],'first ok'],[['sin θ=0.6','θ=37.87°'],'first wrong'],[['cos x=0.5','x=60°'],'first ok'],
 [['x^2+x+1=0','x^2+x+5=0'],'first wrong'],[['x(x+5)=4x-1','x^2+x+1=0'],'first ok'],[['x^2+x+1=0','2x^2+2x+2=0'],'first ok'],[['x^2+4=0','x^2=-4'],'first ok'],[['x^2+4=0','x^2=-5'],'first wrong'],
 [['x^2-5x+6=0','x=(5±√(25-24))/2','x=(5±1)/2','x=3 or 2'],'first ok ok ok'],[['x^2+3x-5=0','x=(-3±√29)/2','x=1.19 or -4.19'],'first ok ok'],[['x^2+3x-5=0','x=1.19 or x=4.19'],'first wrong'],
 [['I=500×4×3/100','I=6000/100','I=60'],'first ok ok'],[['y=kx','k=4','y=4x'],'first skip ok'],[['x+y=5','x-y=-1','x=2','y=4'],'first maybe ok wrong'],[['x^2+y^2=25','x=3','y=4'],'first skip maybe'],[['c^2=3^2+4^2','c^2=25','c=5'],'first ok ok'],[['c^2=3^2+4^2','c=√25','c=5'],'first ok ok'],[['c^2=3^2+4^2','c=-5'],'first lost'],[['x^2=25','x=5'],'first lost'],[['x_1=3','x_2=5','m=x_2-x_1','m=2','m=3'],'first maybe maybe ok wrong'],[['x=2 1/3','x=7/3','x=8/3'],'first ok wrong'],[['x=√8','x=2√2','x=2.828'],'first ok ok'],[['1/3+1/4','=4/12+3/12','=7/12'],'first ok ok'],[['1/3+1/4','=2/7'],'first wrong'],[['log_2 x+log_2 4=5','log_2 4x=5','4x=32','x=8'],'first ok ok ok'],
 [['0.1x+0.2=0.5','x+2=5','x=3'],'first ok ok'],[['x=2/3','x=0.667'],'first ok'],[['x=2/3','x=0.66'],'first wrong'],[['2x+3>7','x>2'],'skip skip'],[['S=n/2(2a+(n-1)d)','S=10/2(2×3+9×2)','S=5×24','S=120'],'first skip ok ok']];
/* whole solutions, all right: none of their lines may be called a slip, and most must be passed */
const RIGHT = [
  /* logs: an answer very near 0 or far out, a log over a number, rounded numbers up in a power (found by the topic Logarithms) */
  ['log(x)=-2', 'x=10^-2', 'x=0.01'], ['log(x)=-3', 'x=0.001'], ['log(x)=5', 'x=100000'], ['log(x)=7', 'x=10000000'], ['x=0.283^4', 'log(x)=4×log(0.283)'], ['log_2(x)/2=3', 'log_2(x)=6', 'x=64'], ['log(8)/log(2)', '=3log(2)/log(2)', '=3'],
  ['log(0.03456)', '=2̅.5386'], ['2̅.5386×3', '=5̅.6158'], ['log(x)=2̅.5490', 'x=0.0354'], ['x=2̅.3010-1̅.6990', 'x=2̅.6020'],
  ['4.76×2.83', '=10^0.6776×10^0.4518', '=10^1.1294', '=13.47'], ['√x=100', 'x=10000'],
  /* letters under a root stand for numbers above 0 */
  ['√(9a^2)', '=3a'], ['(16x^4)^(3/4)', '=8x^3'], ['(x^2)^(1/2)', '=x'], ['√(50x^2)', '=√(25x^2×2)', '=5x√2'], ['√(x^2-6x+9)', '=√((x-3)^2)', '=x-3'], ['√(a^2)+b', '=a+b'], ['(81m^4)^(1/4)', '=3m'],
  /* powers that shrink to nothing far to the left have no answer there */
  ['4^(x+1)=8^x', '2^(2x+2)=2^(3x)', '2x+2=3x', 'x=2'], ['25^x=5^(x+3)', '5^(2x)=5^(x+3)', '2x=x+3', 'x=3'], ['4^x=8^(x-1)', '2^(2x)=2^(3x-3)', 'x=3'], ['9^(x+1)=27^x', '2x+2=3x', 'x=2'],
 ['x^2+5x+6=0','x^2+2x+3x+6=0','x(x+2)+3(x+2)=0','(x+3)(x+2)=0','x+3=0 or x+2=0','x=-3 or x=-2'],
 ['2x^2-7x+3=0','2x^2-6x-x+3=0','2x(x-3)-1(x-3)=0','(2x-1)(x-3)=0','x=1/2 or 3'],
 ['x^2-4x-7=0','x^2-4x=7','x^2-4x+4=7+4','(x-2)^2=11','x-2=±√11','x=2±√11','x=5.32 or -1.32'],
 ['3x+2y=12','5x-3y=1','9x+6y=36','10x-6y=2','19x=38','x=2','3(2)+2y=12','6+2y=12','2y=6','y=3'],
 ['x+y=7','x-y=3','y=7-x','x-(7-x)=3','2x-7=3','2x=10','x=5','y=7-5','y=2'],
 ['log_10 x+log_10 5=2','log_10 5x=2','5x=10^2','5x=100','x=20'],
 ['2^(x+1)=16','2^(x+1)=2^4','x+1=4','x=3'], ['9^x=27','3^(2x)=3^3','2x=3','x=3/2','x=1.5'],
 ['(1/8)^x=4','2^(-3x)=2^2','-3x=2','x=-2/3'],
 ['c^2=a^2+b^2','c^2=6^2+8^2','c^2=36+64','c^2=100','c=√100','c=10'],
 ['a^2=7^2+9^2-2×7×9×cos 60','a^2=49+81-126×0.5','a^2=130-63','a^2=67','a=√67','a=8.19'],
 ['x/(sin 40)=12/(sin 75)','x=(12 sin 40)/(sin 75)','x=12×0.6428/0.9659','x=7.7136/0.9659','x=7.99'],
 ['tan θ=5/12','θ=tan^-1(5/12)','θ=22.62°','θ=22.6°'], ['sin x=√3/2','x=60 or 120'],
 ['A=πr^2','A=22/7×7×7','A=22×7','A=154'], ['V=1/3πr^2h','V=1/3×22/7×3^2×14','V=132'], ['V=4/3×π×3^3','V=36π','V=113.1'],
 ['T=a+(n-1)d','T=3+(20-1)×4','T=3+19×4','T=3+76','T=79'], ['S=n/2(2a+(n-1)d)','S=20/2(2×3+19×4)','S=10(6+76)','S=10×82','S=820'],
 ['I=PRT/100','I=(5000×8×3)/100','I=1200','A=5000+1200','A=6200'], ['A=P(1+r/100)^n','A=5000(1+10/100)^2','A=5000×1.1^2','A=5000×1.21','A=6050'],
 ['3/4+2/3','=9/12+8/12','=17/12','=1 5/12'], ['2 1/2÷1 1/4','=5/2÷5/4','=5/2×4/5','=2'], ['√50-√18','=5√2-3√2','=2√2'], ['1/(√3-1)','=(√3+1)/((√3-1)(√3+1))','=(√3+1)/2'],
 ['(x+3)^2-(x-3)^2','=x^2+6x+9-(x^2-6x+9)','=12x'], ['(x^2-9)/(x-3)','=(x-3)(x+3)/(x-3)','=x+3'], ['1/x+1/(x+1)','=(x+1+x)/(x(x+1))','=(2x+1)/(x^2+x)'],
 ['v=u+at','v-u=at','t=(v-u)/a'], ['A=1/2(a+b)h','2A=(a+b)h','2A/h=a+b','b=2A/h-a'], ['T=2π√(l/g)','T/(2π)=√(l/g)','T^2/(4π^2)=l/g','l=gT^2/(4π^2)'],
 ['y=x^3-3x','dy/dx=3x^2-3'], ['m=(y_2-y_1)/(x_2-x_1)','m=(9-1)/(6-2)','m=8/4','m=2'], ['x̄=(2+4+6+8)/4','x̄=20/4','x̄=5'],
 ['P=3/6×2/5','P=6/30','P=1/5','P=0.2'], ['5!/(2!3!)','=(5×4)/2','=10'], ['0.00345×200','=3.45×10^-3×2×10^2','=6.9×10^-1','=0.69'],
 ['y=kx','12=3k','k=4','y=4x','y=4×5','y=20'], ['23.47×8.12','=190.58','≈191'], ['x=17/3','x=5 2/3','x≈5.67','x=6 (1 s.f.)'], ['2(3x-1)-4(x+2)=6','6x-2-4x-8=6','2x-10=6','2x=16','∴ x=8'],
 ['√(2x+3)=5','2x+3=25','2x=22','x=11'], ['5x/3-x/2=7','10x-3x=42','7x=42','x=6'], ['x-3y=0','x=3y','x/y=3'], ['180(n-2)=1440','n-2=8','n=10'], ['360/n=24','n=360/24','n=15'], ['cos θ=0.5','θ=60° or 300°'], ['a+b+c=180','50+60+c=180','110+c=180','c=70°'],
];
if (on('cases')) {
{ let bad = '', n = 0, ok = 0; for (const l of RIGHT) judge(l.map(R)).forEach((v, i) => { n++; if (v.is === 'ok') ok++; if (['wrong', 'lost', 'extra'].includes(v.is)) bad = bad || l[i - 1] + ' → ' + l[i] + ': ' + v.is; }); check(`${RIGHT.length} solutions, ${n} lines: ${ok} passed, no slip called`, !bad && ok >= 138, bad || ok); }
{ let n = 0, bad = []; for (const l of RIGHT) judge(l.map(R)).forEach((x, i) => { if (x.is !== 'ok') return; const t = l[i]; [...t].forEach((c, k) => { if (!/\d/.test(c)) return; const m = t.slice(0, k) + ((+c + 1 + (i % 7)) % 10) + t.slice(k + 1); if (/\/0|÷0/.test(m)) return; n++; if (judge([...l.slice(0, i), m].map(R))[i].is === 'ok') bad.push(l[i - 1] + ' → ' + m); }); }); check(`one wrong digit in them, ${n} ways: all but ${bad.length} noticed`, bad.length <= 2, bad.join('; ')); }
eq('sums with no = sign say nothing of each other', is(['20+1', '30+1']), 'first maybe');
for (const [l, w] of T) eq(l.join('  |  '), is(l), w);
eq('one slip is told once, where it is', is(['5(x-2)=3x+4', '5x-10=3x+4', '2x=6', 'x=3']), 'first ok wrong ok');
eq('the kind of slip, not the answer', judge(['5(x-2)=20', '5x+10=20'].map(R))[1].hint, 'Look at the signs.');
check('no verdict tells an answer', T.every(([l]) => judge(l.map(R)).every(v => !/\d/.test((v.say || '').replace(/0° to 360°/, '') + (v.hint || '')))));
}
const r = rng(20261223), I = (a, b) => a + Math.floor(r() * (b - a + 1)), N0 = (a, b) => { let v = 0; while (!v) v = I(a, b); return v; }, t = (n, v = '') => (n < 0 ? '-' : '+') + (v && Math.abs(n) === 1 ? '' : Math.abs(n)) + v, lead = (n, v = '') => t(n, v).replace(/^\+/, ''), g = (a, b) => (b ? g(b, a % b) : Math.abs(a)), fr = (a, b) => { const k = g(a, b) * (b < 0 ? -1 : 1); return b / k === 1 ? `${a / k}` : `${a / k < 0 ? '-' : ''}${Math.abs(a / k)}/${b / k}`; };
/* a(x + b) = cx + d worked out in five lines; then the same with one number or sign of one line changed. px + q = 0 is held as p and q */
if (on('lines')) { let bad = '', miss = '', n = 0, told = 0; for (let i = 0; i < 1500; i++) {
  const a = N0(-9, 9), b = N0(-9, 9), c = I(-9, 9), d = I(-20, 20); if (a === c || !c || !d) continue; const p = a - c, q = d - a * b, L = [`${lead(a)}(x${t(b)})=${lead(c, 'x')}${t(d)}`, `${lead(a, 'x')}${t(a * b)}=${lead(c, 'x')}${t(d)}`, `${lead(a, 'x')}${t(-c, 'x')}=${lead(d)}${t(-a * b)}`, `${lead(p, 'x')}=${q}`, `x=${fr(q, p)}`].map(x => (x.startsWith('1(') ? x.slice(1) : x.startsWith('-1(') ? '-' + x.slice(2) : x)); n++; const v = is(L); if (v !== 'first ok ok ok ok') bad = bad || L.join(' | ') + ' → ' + v;
  /* a slip in line two: the value of x it gives, against the true one, in fractions */
  const e = N0(-5, 5), ab = a * b + e; { const v2 = is([L[0], `${lead(a, 'x')}${t(ab || 77)}=${lead(c, 'x')}${t(d)}`]); if (v2 !== 'first wrong') miss = miss || L[0] + ' ' + ab + ' → ' + v2; else told++; } { const w = q + e, v3 = is([...L.slice(0, 3), `${lead(p, 'x')}=${w}`]); if (v3 !== 'first ok ok wrong') miss = miss || L[2] + ' ' + w + ' → ' + v3; else told++; } }
  check(`${n} right workings of simple equations: every line passed`, !bad, bad); check(`${told} slips in them, all found on their own line`, !miss, miss); }
/* quadratics by factors, one root lost, one sign turned */
if (on('quads')) { let bad = '', n = 0; for (let i = 0; i < 700; i++) { const p = N0(-9, 9), q = N0(-9, 9), k = I(1, 4); if (p + q === 0) continue; const A = `${lead(k, 'x^2')}${t(-k * (p + q), 'x')}${t(k * p * q)}=0`, B = `x^2${t(-(p + q), 'x')}${t(p * q)}=0`, F = `(x${t(-p)})(x${t(-q)})=0`; n++; const v = is([A, B, F, p === q ? `x=${p}` : `x=${p} or x=${q}`]); if (v !== 'first ok ok ok') bad = bad || [A, B, F].join(' | ') + ' → ' + v; if (p !== q) { const l = is([F, `x=${p}`]); if (l !== 'first lost') bad = bad || F + ' one root → ' + l; } if (p !== -q && p !== q) { const w = is([B, `(x${t(p)})(x${t(q)})=0`]); if (w !== 'first wrong') bad = bad || B + ' turned → ' + w; } } check(`${n} quadratics: right, a root lost, and signs turned`, !bad, bad); }
/* sums worked out step by step, and rounding */
if (on('sums')) { let bad = '', n = 0; for (let i = 0; i < 700; i++) { const a = I(2, 60), b = I(2, 30), c = I(2, 9); n++; let v = is([`${a}+${b}×${c}`, `=${a}+${b * c}`, `=${a + b * c}`]); if (v !== 'first ok ok') bad = bad || `${a}+${b}×${c} → ${v}`; v = is([`${a}+${b}×${c}`, `=${(a + b) * c}`]); if ((a + b) * c !== a + b * c && v !== 'first wrong') bad = bad || `${a}+${b}×${c} left to right → ${v}`; const e = (a / b), dp = I(1, 3), w = e.toFixed(dp); v = is([`${b}x=${a}`, `x=${w}`]); if (v !== 'first ok') bad = bad || `${b}x=${a}, x=${w} → ${v}`; v = is([`${b}x=${a}`, `x=${(+w + 2 * 10 ** -dp).toFixed(dp)}`]); if (v !== 'first wrong') bad = bad || `${b}x=${a} rounded badly → ${v}`; } check(`${n} sums and roundings`, !bad, bad); }
/* two equations together */
if (on('pairs')) { let bad = '', n = 0; for (let i = 0; i < 500; i++) { const x = I(-9, 9), y = I(-9, 9), a = N0(-6, 6), b = N0(-6, 6), c = N0(-6, 6), d = N0(-6, 6), D = a * d - b * c; if (!D) continue; n++; const L = [`${lead(a, 'x')}${t(b, 'y')}=${a * x + b * y}`, `${lead(c, 'x')}${t(d, 'y')}=${c * x + d * y}`, `${lead(D, 'x')}=${D * x}`, `x=${x}`, `y=${y}`], v = is(L); if (v !== 'first maybe ok ok ok' && !(v === 'first ok ok ok ok')) bad = bad || L.join(' | ') + ' → ' + v; const w = is([L[0], L[1], `x=${x + 1}`]); if (/ok$/.test(w)) bad = bad || L.slice(0, 2).join(' | ') + ` | x=${x + 1} → ${w}`; } check(`${n} pairs of equations, worked out and with a wrong x`, !bad, bad); }
/* rounding: a division or a root rounded and carried on is never a slip; three in its last place is */
if (on('round')) { let bad = '', n = 0; for (let i = 0; i < 400; i++) { const a = I(2, 40), b = I(3, 30), c = I(2, 12), dp = I(2, 4), q = a / b, w = q.toFixed(dp); if (+w === q) continue; n++; const end = (c * +w).toFixed(dp), good = [`${c}×${a}/${b}`, `=${c}×${w}`, `=${end}`], v = is(good); if (v !== 'first ok ok') bad = bad || good.join(' ') + ' → ' + v; const off = (+w + 3 * 10 ** -dp).toFixed(dp), v2 = is([good[0], `=${c}×${off}`]); if (v2 !== 'first wrong') bad = bad || `${good[0]} =${c}×${off} → ${v2}`; const k = I(2, 9), v3 = is([`r=${k}`, 'A=πr^2', `A=22/7×${k * k}`, `A=${(22 / 7 * k * k).toFixed(1)}`]); if (!/ok ok$/.test(v3)) bad = bad || `r=${k} → ${v3}`; } check(`${n} roundings carried on, and roundings done wrong`, !bad, bad); }
/* anything at all: always a verdict, never a crash, never slow */
if (on('any')) { const S = ['x', 'y', '2', '7', '+', '-', '=', '(', ')', '/', '^2', '√', ' ', 'or', '±', ',', '.', '×', 'sin ', '≈', '∴', '<', 'cm']; let bad = '', slow = 0; const t0 = Date.now(); for (let i = 0; i < 1200; i++) { const L = Array.from({ length: I(1, 5) }, () => Array.from({ length: I(0, 9) }, () => S[I(0, S.length - 1)]).join('')), a = Date.now(); let v; try { v = judge(L.map(x => R(x))); } catch (e) { bad = bad || L.join(' | ') + ' ' + e.message; continue; } slow = Math.max(slow, Date.now() - a); if (v.length !== L.length || v.some(q => !['first', 'ok', 'wrong', 'lost', 'extra', 'maybe', 'skip'].includes(q.is))) bad = bad || L.join(' | '); } check(`1,200 pages of anything: no crash, the slowest ${slow} ms, all in ${Date.now() - t0} ms`, !bad && slow < 1500, bad || slow); }
finish();
