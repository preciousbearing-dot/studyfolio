/* What the later topics showed: derivatives, integrals and ways of counting, in Check my working and in the marking (engine/calculus.js). node tests/engine/calculus.mjs */
import { check } from '../../engine/working.js';
import { mark } from '../../engine/marking.js';
import { mathify } from '../../engine/mathify.js';
import { picture } from '../../engine/pictures.js';
let n = 0, bad = 0; const eq = (what, a, b) => { n++; if (a !== b) { bad++; console.log(`FAIL ${what}\n  got  ${a}\n  want ${b}`); } };
const R = t => mathify(t) || [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'math' })), is = (l, ask) => check(l.map(R), { ask }).map(v => v.is).join(' ');
const page = l => { const d = { nextId: 999, order: [], blocks: {} }; l.forEach((t, i) => { const id = 'b' + (i + 1); d.order.push(id); d.blocks[id] = { id, type: 'note', x: 80, y: 100 + i * 32, row: R(t).map((q, k) => ({ ...q, id: `n${i}_${k}` })) }; }); return [d]; }, m = (a, l, t = 'Find it.') => mark({ t, a }, page(l)).is;

for (const [l, want, ask] of [
  [['y=4x^3-2x^2+7x-9', '(dy)/(dx)=12x^2-4x+7'], 'first ok'], [['y=x^3-2x', '(dy)/(dx)=3x^2+2'], 'first wrong'], [['y=1/x', '(dy)/(dx)=1/x^2'], 'first wrong'],
  [['y=4√x', '(dy)/(dx)=2x^(-1/2)', '(dy)/(dx)=2/(√x)'], 'first ok ok'], [['y=x^3', '(d^2y)/(dx^2)=6x'], 'first ok'], [['y=x^3', '(dy)/(dx)=3x^2', '(d^2y)/(dx^2)=3x'], 'first ok wrong'],
  [['y=sin(4x)', '(dy)/(dx)=4cos(4x)'], 'first ok'], [['y=sin(4x)', '(dy)/(dx)=cos(4x)'], 'first wrong'], [['y=sin(x)', '(dy)/(dx)=cos(x)', '(dy)/(dx)=cos(π/3)', '(dy)/(dx)=1/2'], 'ok ok ok ok', 'Find the gradient of y = sin x at x = π/3.'],
  [['u=3x+1', 'y=u^4', '(dy)/(du)=4u^3', '(du)/(dx)=3', '(dy)/(dx)=4u^3×3', '(dy)/(dx)=12(3x+1)^3'], 'maybe ok ok ok ok ok', 'Differentiate y = (3x + 1)⁴.'], [['(dy)/(dx)=4(3x+1)^3'], 'wrong', 'Differentiate y = (3x + 1)⁴.'],
  [["f(x)=x^2+1", "f'(x)=2x", "f'(3)=6", 'f(2)=5', 'f(2)=6'], 'first ok ok ok wrong'], [["f(x)=x^2+1", "f'(3)=9"], 'first wrong'],
  /* a value put in: the question's, or none that is known; never wrong */
  [['(dy)/(dx)=2x-3', '(dy)/(dx)=2×4-3', '(dy)/(dx)=5', 'y-5=5(x-4)', 'y=5x-15'], 'ok ok ok ok ok', 'Find the equation of the tangent to y = x² − 3x + 1 at the point (4, 5).'], [['(dy)/(dx)=2×3-3'], 'skip', 'Find the gradient of y = x² − 3x + 1 at x = 4.'], [['(dy)/(dx)=2×4-3', '(dy)/(dx)=6'], 'ok wrong', 'Find the gradient of y = x² − 3x + 1 at x = 4.'],
  [['y=x^2-3x+1', '(dy)/(dx)=2×4-3', '(dy)/(dx)=5', 'y-5=-1/5(x-4)'], 'first ok ok ok', 'Find the equation of the normal to y = x² − 3x + 1 at (4, 5).'],
  /* the stationary points */
  [['y=x^3-12x+5', '(dy)/(dx)=3x^2-12', 'x^2=4', 'x=2 or x=-2', '(d^2y)/(dx^2)=6×2', 'y=2^3-12×2+5', 'y=-11'], 'first ok ok ok ok ok ok'], [['y=x^2-6x+5', '(dy)/(dx)=2x-6', '2x-6=0', 'x=4'], 'first ok ok wrong'], [['y=x^3-12x', '(dy)/(dx)=3x^2-12', 'x=2'], 'first ok lost'],
  /* rates joined */
  [['V=4/3πr^3', '(dV)/(dr)=4π×6^2', '(dV)/(dr)=144π', '(dV)/(dt)=144π×0.5', '(dV)/(dt)=72π'], 'first ok ok ok ok', 'The radius of a balloon grows at 0.5 cm/s. How fast is its volume, V = 4/3πr³, growing when r = 6 cm?'],
  /* integrals */
  [['∫(6x^2-4x+5)dx=2x^3-2x^2+5x+c'], 'ok'], [['∫(3x^2)dx=x^3'], 'maybe'], [['∫(3x^2)dx=6x+c'], 'wrong'], [['∫(sin(x))dx=cos(x)+c'], 'wrong'], [['∫(2x+1)^3dx=(2x+1)^4/(4×2)+c', '(2x+1)^4/(4×2)+c=(2x+1)^4/8+c'], 'ok first'],
  [['y=∫(3x^2-4x)dx', 'y=x^3-2x^2+c', '1=2^3-2×2^2+c', 'c=1'], 'ok ok ok ok', 'A curve has gradient dy/dx = 3x² − 4x and passes through (2, 1). Find its equation.'], [['y=∫(4x)dx', 'y=4x^2+c'], 'first wrong'],
  [['∫_1^3(2x)dx=3^2-1^2', '3^2-1^2=8'], 'first ok'], [['∫_1^3(2x)dx=9'], 'wrong'], [['∫_1^4(x^(1/2))dx=14/3'], 'first'], [['∫_0^4(x^2-4x)dx=-32/3'], 'first'], [['∫_0^(π/2)(cos(x))dx=sin(90°)-sin(0°)'], 'first'], [['∫_0^(π/2)(cos(x))dx=sin(π/2)-sin(0)'], 'first'],
  /* the square bracket with limits */
  [['∫_1^3(2x)dx=[x^2]_1^3', '[x^2]_1^3=3^2-1^2', '3^2-1^2=8'], 'first ok ok'], [['∫_1^3(2x)dx=[x^3]_1^3'], 'wrong'], [['A=∫_0^2(x^2+1)dx', 'A=[x^3/3+x]_0^2', 'A=8/3+2', 'A=14/3'], 'first ok ok ok'], [['A=∫_0^2(x^2+1)dx', 'A=[x^3/3+x]_0^2', 'A=8/3+1'], 'first ok wrong'], [['∫_0^π(sin(x))dx=[-cos(x)]_0^π', '=1+1', '=2'], 'first ok ok'], [['V=π[x^3/3]_0^3', 'V=9π'], 'first ok'],
  /* an angle written with π is in radians; one that is not stays in degrees */
  [['sin(π/2)-sin(0)=1'], 'first'], [['sin(π/2)=0.5'], 'wrong'], [['sin(30)=0.5'], 'first'], [['cos(π/3)', '=1/2'], 'first ok'], [['x²=9', 'x=3 or x=-3'], 'first ok'],
  /* ways of counting: 9C7 is a number, not 9 × C × 7; 4!=24 is a factorial */
  [['9C7=36', '9C2=36'], 'first ok'], [['9C7=9C2', '9C2=(9×8)/(2×1)'], 'first ok'], [['6P6=720', '6P5=720'], 'first ok'], [['5C2=10', '5C2=11'], 'first wrong'], [['x=5C2×6C3', 'x=200'], 'first ok'], [['4!=24'], 'first'], [['4!=25'], 'wrong'], [['C=2πr', 'r=C/(2π)'], 'first ok'], [['5×2=10', '5×2=11'], 'first wrong'],
  /* the next of two points */
  [['x=(2+4)/2', 'x=3', 'y=(1+5)/2', 'y=3', 'x=(3+7)/2', 'x=5'], 'first ok maybe ok maybe ok'], [['x=(2+4)/2', 'x=4'], 'first wrong'], [['2x=6', 'x=3', 'x=4'], 'first ok wrong'],
]) eq(l.join(' | '), is(l, ask), want);

for (const [a, l, w] of [['M(5, 5)', ['M(5, 5)'], 'r'], ['B(7, −5)', ['(-5, 7)'], 'w'], ['AB = 5, BC = 5', ['AB=5', 'BC=5'], 'r'], ['AB = 5, BC = 7', ['AB=7', 'BC=5'], 'w'], ['(2, −15) and (−2, 17)', ['(-2, 17)', '(2, -15)'], 'r'], ['(2, −15) and (−2, 17)', ['(-2, 17)'], 'u'], ['(2, −15) and (−2, 17)', ['(-2, 17), (2, 15)'], 'w'],
  ['minimum (1, −2)', ['minimum point (1, -2)'], 'r'], ['minimum (1, −2)', ['(1, -2)'], 'u'], ['minimum (1, −2)', ['maximum (1, -2)'], 'w'], ['(5, 0) or (−5, 0)', ['(-5,0) or (5,0)'], 'r'], ['Maximum', ['It is a maximum'], 'r'], ['Maximum', ['minimum'], 'w'], ['Maximum', ['6'], 'u'],
  ['36π cm²/s', ['(dA)/(dt)=36π cm²/s'], 'r'], ['36π cm²/s', ['36π'], 'r'], ['36π cm²/s', ['30π cm²/s'], 'w'], ['36π cm²/s', ['36π cm/s'], 'u'], ['10 m/s^2', ['10 m/s²'], 'r'], ['6x²', ['6x^2'], 'r'], ['6x^2', ['6x²'], 'r'],
  ['(dy)/(dx) = 12x^2(x^3 + 1)^3', ['(dy)/(dx)=12x^2(x^3+1)^3'], 'r'], ['(dy)/(dx) = 4(x^3 + 2x)^3(3x^2 + 2)', ['(dy)/(dx)=4(3x^2+2)(x^3+2x)^3'], 'r'], ['(dy)/(dx) = 4(x^3 + 2x)^3(3x^2 + 2)', ['(dy)/(dx)=4(x^3+2x)^3'], 'w'], ['(dy)/(dx) = 2x', ["f'(x)=2x"], 'r'], ['(dy)/(dx) = 2x', ['2x'], 'r'], ['x^4 + c', ['∫(4x^3)dx=x^4+c'], 'r']]) eq(`mark ${a} | ${l.join(' | ')}`, m(a, l), w);
eq('x != 3 is still not equal', JSON.stringify(mathify('x != 3')).includes('≠'), true);
eq('a curve in a picture is named with a raised figure', JSON.stringify(picture('line', { x: [-1, 3], y: [-2, 6], curves: [{ eq: 'y = x^2' }], lines: [{ eq: 'y = 2x − 1' }] }).key.map(k => k[0])), JSON.stringify(['y = 2x − 1', 'y = x²']));

/* many curves: the right derivative and integral always pass, and one with a number changed is always found */
let z = 20261225; const I = (a, b) => a + Math.floor((z = z * 48271 % 2147483647) / 2147483647 * (b - a + 1)), poly = c => c.map((k, i) => (k ? `${k < 0 ? '-' : '+'}${Math.abs(k)}${i ? `x${i > 1 ? '^' + i : ''}` : ''}` : '')).reverse().join('').replace(/^\+/, '') || '0';
let miss = '', wrong = ''; for (let i = 0; i < 150; i++) {
  const c = Array.from({ length: I(2, 5) }, () => I(-9, 9)); c[c.length - 1] ||= 3; const d = c.slice(1).map((k, j) => k * (j + 1)), e = d.slice(); e[I(0, e.length - 1)] += I(1, 4); const y = 'y=' + poly(c);
  if (is([y, `(dy)/(dx)=${poly(d)}`]) !== 'first ok') wrong ||= y; if (is([y, `(dy)/(dx)=${poly(e)}`]) !== 'first wrong' && e.slice(1).some(Boolean)) miss ||= `${y} ${poly(e)}`;
  if (is([`∫(${poly(d)})dx=${poly([0, ...c.slice(1)])}+c`]) !== 'ok') wrong ||= '∫ ' + poly(d); if (is([`∫(${poly(e)})dx=${poly([0, ...c.slice(1)])}+c`]) !== 'wrong') miss ||= '∫ ' + poly(e);
}
eq('150 right derivatives and integrals', wrong, ''); eq('150 slips in them', miss, '');
console.log(bad ? `${bad} of ${n} FAILED` : `ALL PASSED ${n}`); process.exit(bad ? 1 : 0);
