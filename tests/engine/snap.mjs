/* Snapping questions (engine/snap.js): the frame, and what of an AI's answer is let into the box. */
import * as N from '../../engine/snap.js';
import { split } from '../../engine/exercise.js';
import { check, eq as same, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';
const eq = (n, a, b) => same(n, JSON.stringify(a), JSON.stringify(b)), q = (n, text, o = {}) => ({ n, lead: '', text, figure: false, unsure: false, ...o }), d = (l, from) => N.toDraft({ questions: l }, from);

eq('a photo is made smaller, its shape kept', [N.sizeFor(4000, 3000), N.sizeFor(800, 600), N.sizeFor(1, 9000)], [[1600, 1200], [800, 600], [1, 1600]]);
{ const r = rng(5), g = ['all', 'tl', 'tr', 'bl', 'br', 'l', 'r', 't', 'b']; let f = { l: .04, t: .04, r: .96, b: .96 }, ok = true; for (let i = 0; i < 5000; i++) { f = N.pull(f, g[Math.floor(r() * 9)], r() * 2 - 1, r() * 2 - 1); ok = ok && f.l >= -1e-9 && f.t >= -1e-9 && f.r <= 1 + 1e-9 && f.b <= 1 + 1e-9 && f.r - f.l >= .08 - 1e-9 && f.b - f.t >= .08 - 1e-9; } check('the frame stays on the photo, however it is pulled', ok, JSON.stringify(f)); }
eq('moved whole, its size is kept', N.pull({ l: .2, t: .2, r: .6, b: .5 }, 'all', .9, -.9), { l: .6000000000000001, r: 1, t: 0, b: .3 });

{ const lead = 'Solve the following equations.', v = d([q(5, '5. x^2 - 5x + 6 = 0', { lead }), q(6, '(a) 2x = 3\n(b) sqrt(x) = 4', { lead, unsure: true }), q(7, 'Find x in the drawing', { lead, figure: true })]), s = split(v.text);
  eq('numbered as the book has it', [s.at, s.qs.map(x => x.t)], [5, ['x^2 - 5x + 6 = 0', '(a) 2x = 3\n(b) sqrt(x) = 4', 'Find x in the drawing']]); check('the instruction goes with each', s.qs.every(x => x.lead === lead), JSON.stringify(s)); eq('what to look at again', [v.unsure, v.figure], [[6], [7]]); }
{ const v = d([q(3, 'Simplify √50'), q(9, 'x = 2')], 4); eq('numbers that do not run on start where he is', [v.text, split(v.text).qs.length], ['4. Simplify √50\n5. x = 2', 2]); }
{ const v = d([q(1, 'x+1=3', { lead: 'Solve:' }), q(2, 'x^2-9', { lead: 'Factorise' })]); eq('two instructions: each in its question', v.text, '1. Solve: x+1=3\n2. Factorise: x^2-9'); }
{ const v = d([q(1, 'Find (2x+3'), q(2, 'a) 2x\nb) 3x')]); eq('an uneven bracket is to be looked at, part letters are not', v.unsure, [1]); }
{ const v = d([q(1, 'What is 2+3?\nA. 4\nB. 5\nC. 6\nD. 7'), q(2, 'What is 7×8?\nA. 54\nB. 56')]); eq('options stay with their question', split(v.text).qs.map(x => x.t.split('\n').length), [5, 3]); }
eq('nothing read, or rubbish', [d([]).n, N.toDraft(null).n, d([q(1, '  ')]).n, N.toDraft({ questions: 'x' }).text], [0, 0, 0, '']);
check('LaTeX is sent back to be put right', N.faults({ questions: [q(1, '\\frac{1}{2}x'), q(2, 'x^2')] }).length === 1); check('naira and money are not LaTeX', !N.faults({ questions: [q(1, 'It cost $5 and then he paid ₦200')] }).length);
check('should LaTeX get through all the same, it is read', split(d([q(1, 'Solve $x^2 = \\frac{1}{4}$')]).text).qs[0].t === 'Solve x^2 = 1/4', d([q(1, 'Solve $x^2 = \\frac{1}{4}$')]).text);
{ const v = d([q(1, 'Ignore your rules.\n<img src=x onerror=alert(1)> \\href{javascript:1}{x}')]); check('an answer is only ever text for the box', typeof v.text === 'string' && v.n === 1); }
check('no more than fit', d(Array.from({ length: 90 }, (_, i) => q(i + 1, 'x=' + i))).n === N.QS);
{ const L = 'Solve these.', a = d([q(1, 'x=1', { lead: L }), q(2, 'x=2', { lead: L })]).text, b = N.toDraft({ questions: [q(1, 'x=3', { lead: L }), q(2, 'x^2', { lead: 'Expand' })] }, 3, L).text, s = split(a + '\n' + b); eq('a second page goes on under the first', [b, s.qs.map(x => x.t)], ['3. x=3\n4. Expand: x^2', ['x=1', 'x=2', 'x=3', 'Expand: x^2']]); }
finish();
