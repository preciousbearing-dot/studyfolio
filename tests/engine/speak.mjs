/* Maths read aloud: lines as a teacher would say them, then every line and sentence of the lessons read with no sign left in it.
   node tests/engine/speak.mjs [show] */
import { aloud, said, voiced } from '../../engine/speak.js';
import { LESSON } from '../../engine/lessonquad.js';
import { eq, finish } from './dsl.mjs';

const T = {
  'x^2-5x+6=0': 'x squared minus 5 x plus 6 equals 0',
  '(x+3)^2=8': 'x plus 3, all squared, equals 8',
  '(x-2)(x+5)=0': 'x minus 2, times x plus 5, equals 0',
  '2x(x+3)+1(x+3)=0': '2 x, times x plus 3, plus 1, times x plus 3, equals 0',
  'x=(-b±√(b^2-4ac))/(2a)': 'x equals minus b plus or minus the square root of b squared minus 4 a c, all over 2 a',
  'x=3/2 or x=-4': 'x equals 3 over 2 or x equals minus 4',
  'x=2/3 or x=-1/2': 'x equals 2 thirds or x equals minus a half',
  'x=3.58 or x=0.42': 'x equals 3.58 or x equals 0.42',
  'α^2+β^2=(α+β)^2-2αβ': 'alpha squared plus beta squared equals alpha plus beta, all squared, minus 2 alpha beta',
  'x+3=±√8': 'x plus 3 equals plus or minus the square root of 8',
  '2^x=8': '2 to the power x equals 8',
  'log_10 x=2': 'log to base 10 of x equals 2',
  'log(8)=3log(2)': 'log 8 equals 3 log 2',
  '120/x-120/(x+10)=1': '120 over x minus 120 over x plus 10, equals 1',
  'a^(m+n)': 'a to the power m plus n',
  '=(3/2)^2-2(-2)': 'equals 3 over 2, all squared, minus 2 times minus 2',
  'x^2+(x+7)^2=13^2': 'x squared plus x plus 7, all squared, equals 13 squared',
};
for (const [a, b] of Object.entries(T)) eq(a, aloud(a), b);
eq('a sentence', said('Put $x = 3$ in **the** equation: $3^2 - 6 × 3$. The area is 40 m².'), 'Put x equals 3 in the equation: 3 squared minus 6 times 3. The area is 40 square metres.');
eq('signs among words', said('a × c = −12. Product −12, sum −1: they are −4 and 3.'), 'a times c equals minus 12. Product minus 12, sum minus 1: they are minus 4 and 3.');
eq('for a voice', voiced('So $a$ is a number, $x = 1/2$ and "$b$" too.'), 'So A is a number, X equals a half and B too.');

const of = b => {
  if (b[0] === 'p') return [b[1]];
  if (b[0] === 'm') return b.slice(1).map(t => `$${t}$`);
  if (b[0] === 'list') return b[1];
  if (b[0] === 'slip') return b.slice(1);
  if (b[0] === 'ex') return [b[1], b[3], ...b[2].flatMap(l => [`$${l[0]}$`, l[1]])];
  if (b[0] === 'ask') return [b[1], ...b[2].flatMap(c => [c[0], c[2]])];
  return [];
};
const all = LESSON.parts.flatMap(p => [p.goal, ...p.b.flatMap(of)]).filter(Boolean);
const bad = all.map(t => [t, said(t)]).filter(([, s]) => !s || /[$^*_=+−±√×÷()²³αβ/?]{1}(?!$)|undefined|,,| ,/.test(s.replace(/\?/g, '')));
eq('every line of the lesson can be read out', JSON.stringify(bad.slice(0, 12)), '[]');
console.log(all.length, 'lines read');
if (process.argv[2]) all.forEach(t => console.log(said(t)));
finish();
