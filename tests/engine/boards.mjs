/* The lessons at the board: the form, every sentence can be read aloud, and every line of maths is true. Arithmetic is worked out by plain numbers;
   an equation's roots are found by numbers and compared with the line after it. node tests/engine/boards.mjs [show] */
import { BOARDS } from '../../engine/boardquad.js';
import { faults, flat, piece, lineNodes, spoken, lasts, hasBoards, boardsFor } from '../../engine/boards.js';
import { LESSON } from '../../engine/lessonquad.js';
import { said } from '../../engine/speak.js';
import { check, eq as same, finish } from './dsl.mjs';
const eq = (n, a, b) => same(n, JSON.stringify(a), JSON.stringify(b));

eq('a board for every part of the lesson', Object.keys(BOARDS), LESSON.parts.map(p => p.id));
eq('nothing is wrong with their form', Object.values(BOARDS).flatMap(faults), []);
eq('it is data and nothing else', JSON.parse(JSON.stringify(BOARDS)), BOARDS);
check('found by the lesson\'s name', hasBoards('quad') && !hasBoards('toString') && (await boardsFor('quad')) === BOARDS);
eq('pieces', [piece('b^2-4ac'), piece('(x+3)'), flat(lineNodes(['w', 'x=(-b±√(b^2-4ac))/(2a)'])), flat(lineNodes(['t', 'x + 2']))], ['b2−4ac', '(x+3)', 'x=−b±b2−4ac2a', 'x+2']);
check('how long a sentence takes', spoken('') === 0 && spoken('One two three four five.') > 2 && spoken('One two three four five.') < 4);
const len = Object.fromEntries(Object.entries(BOARDS).map(([k, b]) => [k, Math.round(lasts(b))])); check('each part takes between one and five minutes', Object.values(len).every(s => s > 60 && s < 300), JSON.stringify(len));

/* what an AI might send that is not a lesson */
const g = { c: [[1, 0, 0]], x: [0, 1], ax: [[0, 1, 1], [0, 1, 1]], say: 'x' }, B = (...a) => [{ t: 'T', s: [['Say', ['w', 'x=2']], ['Say', ...a]] }];
eq('good ones pass', [B(['o', 'x']), B(['g', g]), B(['r', 'x', 'y']), B(['-', 2]), B(['a', 'x', '2', 'v'])].map(faults), [[], [], [], [], []]);
eq('bad ones do not', [null, [], [{}], [{ t: 'T', s: [] }], [{ t: 'T', s: [['']] }], [{ t: 'T', s: [['$x']] }], B(['o', 'y']), B(['o', 'x', 'red']), B(['w', '']), B(['w', 'x'.repeat(99)]), B(['html', '<b>']), B('w'), B(['-', 99]), B(['g', { ...g, c: 'x' }]), B(['g', { ...g, ax: [[0, 9e9, 1], [0, 1, 1]] }]), B(['g', { ...g, x: [0, NaN] }]), B(['r', 'x'])].map(b => faults(b).length > 0), Array(17).fill(true));

/* every line, by numbers */
const js = t => { let s = t.replace(/−/g, '-').replace(/×/g, '*').replace(/\s+/g, ''); s = s.replace(/√(\d+(?:\.\d+)?)/g, 'Q($1)').replace(/√\(/g, 'Q('); s = s.replace(/(\d|[a-zαβ)])(?=[a-zαβ(Q])/g, '$1*').replace(/Q\*\(/g, 'Q('); s = s.replace(/\)(?=\d)/g, ')*'); return s.replace(/\^/g, '**').replace(/(^|[(=+*/-])-(\d+(?:\.\d+)?|[a-z])\*\*/g, '$1-1*$2**'); };
const val = (t, v = {}) => new Function(...Object.keys(v), 'Q', 'return ' + js(t))(...Object.values(v), Math.sqrt), near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
/* the roots of an equation in one letter: where the difference of its sides changes sign or touches 0 (its fractions cleared by the search itself) */
const rootsOf = (t, v) => { const [l, r] = t.split('='), f = x => val(l, { [v]: x }) - val(r, { [v]: x }), out = []; const h = 1 / 64; let a = -64, fa = f(a);
  for (let i = 1; i <= 128 * 64; i++) { const b = -64 + i * h, fb = f(b); if (fb === 0) out.push(b); else if (fa !== 0 && Number.isFinite(fa * fb) && fa * fb < 0) { let p = a, q = b, fp = fa; for (let k = 0; k < 60; k++) { const m = (p + q) / 2, fm = f(m); if (fp * fm <= 0) q = m; else { p = m; fp = fm; } } if (Math.abs(f((p + q) / 2)) < 1) out.push((p + q) / 2); } a = b; fa = fb; }
  return out; };
const letters = t => [...new Set((t.replace(/\bor\b/g, '').match(/[a-zαβ]/g) || []))];
const setOf = t => { const v = letters(t); if (v.length !== 1 || !t.includes('=')) return null; const out = t.split(/ or /).flatMap(s => (s.includes('±') ? [s.replace('±', '+'), s.replace('±', '-')] : [s])).flatMap(s => rootsOf(s, v[0])); return out.map(x => Math.round(x * 1000) / 1000 + 0).sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 0.002); };
/* lines that are not meant to follow from the one before: a new equation begins (N), or a slip shown on purpose (S) */
const say = [], sums = []; let compared = 0;
for (const [k, bs] of Object.entries(BOARDS)) for (const [i, b] of bs.entries()) {
  let was = null;
  for (const s of b.s) for (const a of s.slice(1)) if (a[0] === 'w') {
    const t = a[1]; if (!letters(t.replace(/[A-Z]/g, 'q')).length) { const ps = t.split('=').filter(Boolean); if (ps.length > 1 && !ps.every(p => near(val(p), val(ps[0])))) sums.push(t); continue; }
    const now = setOf(t); if (!now) { was = null; continue; }
    if (was && letters(was.t)[0] === letters(t)[0]) { compared++; if (now.length !== was.r.length || now.some((x, j) => !near(x, was.r[j], 0.006))) say.push(`${k} ${i + 1}: ${was.t} → ${t}`); }
    was = { t, r: now };
  }
}
eq('sums are right', sums, []);
eq('every equation has the roots of the one before, but for these', say, [
  'zero 2: x=3/2 or x=-4 → x(x-6)=0', 'zero 3: (x-2)(x-3)=2 → x-2=2 or x-3=2', 'zero 3: x-2=2 or x-3=2 → x^2-5x+6=2', 'factor 3: x=-3 or x=5 → x^2+20=9x', 'special 1: x=0 or x=4 → x=4',
  'square 1: x^2+6x+1=0 → (x+3)^2=x^2+6x+9', 'roots 1: x^2+3x-10=0 → x=1/2 or x=-3', 'graph 3: x^2-2x-3=2 → x=-1.4 or x=3.4']);   /* new questions, two slips shown on purpose, and a reading from a graph */
check('many were compared', compared > 60, compared);

const heard = Object.values(BOARDS).flat().flatMap(b => [b.t, ...b.s.map(s => s[0])]);
eq('every sentence can be read aloud', heard.filter(t => !said(t) || /[$^*_=+−±√×÷()²³αβ/]|undefined|,,| ,/.test(said(t))), []);
if (process.argv[2]) heard.forEach(t => console.log(said(t)));
finish();
