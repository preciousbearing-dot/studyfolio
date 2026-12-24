/* Exercises: reading pasted questions, naming the topic, the pages of a set, and marking (engine/exercise.js, engine/marking.js).
   A right answer must never be marked wrong: the answers here are worked out by whole numbers, not by the engine that marks. */
import * as X from '../../engine/exercise.js';
import { mark, asks } from '../../engine/marking.js';
import { mathify } from '../../engine/mathify.js';
import { toText } from '../../engine/clip.js';
import { check, eq as same, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';

const eq = (n, a, b) => same(n, JSON.stringify(a), JSON.stringify(b));

/* ---------- pasted text ---------- */
const sp = t => X.split(t), ts = t => sp(t).qs.map(q => q.t);
eq('numbers with points', ts('1. Solve x+2=5\n2. Solve 3x=9\n3. Find 2.5 x 4'), ['Solve x+2=5', 'Solve 3x=9', 'Find 2.5 x 4']);
eq('2) and (3) and Q4.', [ts('1) one\n2) two').length, ts('(1) one\n(2) two').length, ts('Q1. one\nQ2. two').length, ts('Question 1: one\nQuestion 2: two').length], [2, 2, 2, 2]);
eq('a question over two lines, with parts', ts('1. A ladder 13 m long leans\nagainst a wall.\n(a) How high?\n(b) What angle?\n2. Next'), ['A ladder 13 m long leans\nagainst a wall.\n(a) How high?\n(b) What angle?', 'Next']);
eq('a number in the question is not a new one', ts('1. He has\n7. No wait\n2. Next').length, 2);
eq('it starts at 5', [sp('5. a+b\n6. c+d').at, ts('5. a+b\n6. c+d').length], [5, 2]);
{ const r = sp('Solve the following equations:\n1. x+1=2\n2. x+2=5'); eq('the instruction goes with each', r.qs.map(q => q.lead), ['Solve the following equations:', 'Solve the following equations:']); }
{ const r = sp('Exercise 4B\n1. Solve x+1=2\n2. Solve x+2=5'); eq('a heading does not', [r.qs[0].lead, r.head], ['', 'Exercise 4B']); }
eq('empty lines between', ts('What is 2+2?\n\nWhat is 3+3?').length, 2); eq('a line each', ts('x^2-4=0\n2x+1=7\n3x=12').length, 3); eq('one question in many lines', ts('A man walks 4 km due\nnorth and then 3 km\neast. How far is he?').length, 1);
eq('all in one line', ts('1. Solve x+2=5 2. Solve 3x=9 3. Find x').length, 3); eq('one alone', ts('Solve x^2 = 9'), ['Solve x^2 = 9']); eq('nothing', [ts(''), ts('   \n '), ts(null)], [[], [], []]);
eq('small raised numbers', X.tidy('x² − 5x + 6 = 0, 2⁻³, 2½'), 'x^2 − 5x + 6 = 0, 2^-3, 2 1/2'); eq('LaTeX', X.tidy('Solve $\\frac{x+1}{2} = \\sqrt{16}$ and $x^{2}\\times 3$'), 'Solve (x+1)/2 = sqrt(16) and x^2×3'); eq('hidden marks go', X.tidy('a\u202eb\u200bc\u0007'), 'a b c'); check('too many are cut at 100', sp(Array.from({ length: 140 }, (_, i) => `${i + 1}. q`).join('\n')).qs.length === 100);

/* ---------- the topic ---------- */
for (const [q, t] of [['Solve x^2 - 5x + 6 = 0', 'Quadratic equations'], ['Solve 2x² + 7x + 3 = 0 by completing the square', 'Quadratic equations'], ['Solve 2x + 3 = 11', 'Linear equations'], ['Solve x + y = 5, x - y = 1', 'Simultaneous equations'], ['Solve 3x - 2 > 7', 'Linear inequalities'], ['Evaluate log_10 100', 'Logarithms'], ['Simplify √50 + √8', 'Surds'], ['Convert 1011 in base two to base ten', 'Number bases'], ['The bearing of B from A is 060°', 'Bearings and distances'], ['Find the determinant of the matrix', 'Matrices and determinants'], ['The 5th term of an A.P. is 17', 'Sequences and series'], ['y varies inversely as x', 'Variation'], ['Two dice are thrown. Find the probability of a total of 7', 'Probability'], ['Find the volume of a cone of radius 7 cm', 'Surface areas and volumes'], ['Find the standard deviation of 2, 4, 6', 'Measures of spread'], ['Differentiate x^3 + 2x', 'Differentiation'], ['In a class of 40 students, 25 offer maths, 20 offer physics and 8 offer both', 'Sets'], ['The angle of elevation of the top of a tower is 30°', 'Trigonometric ratios'], ['Write a letter to your friend', '']]) eq('topic: ' + q, X.topicOf(q), t);
eq('of a set', [X.topicFor(sp('1. Solve x^2=9\n2. Solve x^2-x=0\n3. Find log_10 5').qs), X.topicFor(sp('1. Solve x^2-1=0\n2. Find log_10 5\n3. Differentiate x^3').qs), X.topicFor([{ t: 'hello' }])], ['Quadratic equations', 'Mixed questions', '']);

/* ---------- as writing ---------- */
const line = t => X.lineNodes(t).map(toText);
eq('maths is made, words are not', line('Solve x^2 + 3/4 = 0, and/or 60 km/h.'), ['Solve', 'x²', '+', '3/4', '=', '0,', 'and/or', '60', 'km/h.']); eq('brackets with spaces stay whole', line('Find sqrt(x + 1) now').length, 3);
check('a power is a power', X.lineNodes('x^2')[0][0].sup !== undefined); check('3/4 is a fraction', X.lineNodes('3/4')[0][0].type === 'frac'); check('a minus is a minus', X.lineNodes('x - 2')[1][0].v === '−'); eq('a word is text', X.lineNodes('Find x')[0][0].mode + X.lineNodes('Find x')[1][0].mode, 'textmath'); eq('(x+1)/2', X.lineNodes('(x+1)/2')[0][0].type, 'frac');

/* ---------- the pages of a set ---------- */
const doc = (...rows) => ({ nextId: 1 + rows.length * 60, order: rows.map((_, i) => 'b' + (i * 60 + 1)), blocks: Object.fromEntries(rows.map((r, i) => { const id = 'b' + (i * 60 + 1), ask = r.startsWith('?'), t = r.replace(/^\?/, ''), box = t.startsWith('#'); let k = i * 60 + 2; const nodes = (mathify(t.replace('#', '')) || [...t.replace('#', '')].map(v => ({ type: 'char', v, mode: 'math' }))), ids = l => l.map(n => { const m = { id: 'n' + k++, ...n }; for (const s in m) if (Array.isArray(m[s])) m[s] = ids(m[s]); return m; }); return [id, { id, x: 68, y: 96 + 32 * i * 2, row: ids(nodes), ...(ask ? { ask: true } : {}), ...(box ? { look: { box: 'blue' } } : {}) }]; })) });
const bk = { pages: [doc('1'), doc(), doc('?q'), doc('?q', '1'), doc()], pids: ['0', '1', 'p2', 'p3', 'p4'], looks: {} }, sid = X.newSet(bk, { topic: ' Quadratic  equations ', qs: [{ t: 'a' }, { t: 'b' }, { t: '' }, { t: 'c', a: 'x=1' }], now: 5 });
eq('a set', [sid, bk.sets.s1.topic, bk.sets.s1.qs.map(q => q.id)], ['s1', 'Quadratic equations', ['q1', 'q2', 'q3']]); check('none from nothing', X.newSet(bk, { topic: 'x', qs: [], now: 1 }) === null);
bk.looks = { 1: { ex: { s: 's1' } }, p2: { ex: { s: 's1', q: 'q1' } }, p3: { ex: { s: 's1', q: 'q2' } } };
eq('which page is which', [X.here(bk, 0), X.here(bk, 1).kind, X.here(bk, 2).n, X.here(bk, 3).q.id], [null, 'list', 1, 'q2']);
eq('turning passes the solving pages over', [X.step(bk, 1, 1), X.step(bk, 4, -1), X.step(bk, 0, 1), X.step(bk, 4, 1, true), X.step(bk, 4, 1, false), X.step(bk, 0, -1)], [{ to: 4 }, { to: 1 }, { to: 1 }, { to: 5, add: 'page' }, null, null]);
eq('solving, it stays with the question', [X.step(bk, 3, -1), X.step(bk, 3, 1), X.step(bk, 2, 1)], [null, { to: 4, add: 'work' }, null]);
eq('how each stands', bk.sets.s1.qs.map(q => X.stateOf(bk, 's1', q)), ['new', 'part', 'new']); eq('where the next goes', [X.placeFor(bk, 's1', 'q1'), X.placeFor(bk, 's1', 'q3')], [2, 4]);
bk.sets.s1.qs[1].st = 2; bk.sets.s1.qs[1].mk = 'r'; bk.sets.s1.qs[1].first = 'w'; eq('the tally', [X.tally(bk, 's1').right, X.tally(bk, 's1').new, X.tally(bk, 's1').score, X.tally(bk, 's1').fixed], [1, 2, 0, 1]);
{ const c = X.cleanSets({ s1: { topic: 'a\u202e<b>', at: -4, qs: [{ id: 'q1', t: 'x', st: 9, mk: 'z', evil: 1 }, { id: 'q1', t: 'again' }, { id: '__proto__', t: 'x' }, { id: 'q2', t: 5 }, null] }, bad: { qs: [] }, s2: { qs: [] }, s3: 7 }); eq('from a file it is cleaned', c, { s1: { topic: 'a <b>', at: 1, qs: [{ id: 'q1', t: 'x' }] } }); eq('... and what is good stays', X.cleanSets(JSON.parse(JSON.stringify(bk.sets))), bk.sets); eq('a page link too', [X.cleanEx({ s: 's1', q: 'x' }), X.cleanEx({ s: 's1', q: 'q2', z: 1 }), X.cleanEx([])], [null, { s: 's1', q: 'q2' }, null]); }

/* ---------- marking ---------- */
const mk = (q, ...rows) => mark(typeof q === 'string' ? { t: q } : q, [doc('?' + (q.t || q).slice(0, 5), ...rows)]).is;
const M = [
  ['Solve x^2 - 5x + 6 = 0', ['(x-2)(x-3)=0', 'x=2 or x=3'], 'r'], ['Solve x² − 5x + 6 = 0.', ['x=2, 3'], 'r'], ['Solve x^2 - 5x + 6 = 0', ['x=2', 'x=3'], 'r'], ['Solve x^2 - 5x + 6 = 0', ['x=2'], 'w'], ['Solve x^2 - 5x + 6 = 0', ['x=-2 or x=-3'], 'w'], ['Solve x^2 - 5x + 6 = 0', ['(x-2)(x-3)=0'], 'u'], ['Solve x^2 - 5x + 6 = 0', [], 'u'],
  ['Solve the quadratic equation x^2 - 4x + 1 = 0, correct to 2 decimal places', ['x=3.73 or x=0.27'], 'r'], ['Solve x^2 - 4x + 1 = 0 correct to 2 d.p.', ['x=3.7 or x=0.3'], 'u'], ['Solve x^2 - 4x + 1 = 0', ['x=2±√3'], 'r'],
  ['Solve 2x + 3 = 11', ['2x=8', 'x=4'], 'r'], ['Solve 2x + 3 = 11', ['2x=14', 'x=7'], 'w'], ['Solve the equation 3(x + 2) = 21', ['x=5'], 'r'], ['Find x if 2x = 6', ['x=3'], 'u'],
  ['Solve x + y = 5, x - y = 1', ['x=3, y=2'], 'r'], ['Solve x + y = 5 and x - y = 1', ['x=3', 'y=2'], 'r'], ['Solve x + y = 5, x - y = 1', ['x=2, y=3'], 'w'], ['Solve x + y = 5, x - y = 1', ['x=3'], 'u'],
  ['Evaluate 1/2 + 1/3', ['=5/6'], 'r'], ['Evaluate 1/2 + 1/3', ['=2/5'], 'w'], ['Evaluate 1/2 + 1/3', ['=3/6+2/6'], 'u'], ['Simplify √50', ['=√25×√2', '=5√2'], 'r'], ['Simplify √50', ['√50'], 'u'], ['Work out 12 × 13', ['156'], 'r'], ['Evaluate 2^3 × 2^2', ['32'], 'r'],
  ['Factorise x^2 - 9', ['(x-3)(x+3)'], 'r'], ['Factorise x^2 - 9', ['=x^2-3^2'], 'u'], ['Factorise x^2 - 9', ['(x-3)(x-3)'], 'w'], ['Factorize completely 2x^2 - 8', ['2(x-2)(x+2)'], 'r'], ['Expand (x + 2)(x + 3)', ['=x^2+5x+6'], 'r'], ['Expand (x + 2)(x + 3)', ['=x^2+6x+5'], 'w'], ['Simplify 3x + 2x - x', ['4x'], 'u'],
  ['A ladder 13 m long leans against a wall. Its foot is 5 m from it. How high does it reach?', ['h=12 m'], 'u'], ['(a) Solve x+1=2 (b) Solve x+2=5', ['x=1', 'x=3'], 'u'], ['Prove that √2 is irrational', ['x=2'], 'u'],
  [{ t: 'How high does it reach?', a: '12' }, ['h^2=13^2-5^2', 'h=12 m'], 'r'], [{ t: 'How high does it reach?', a: '12 m' }, ['h=13 m'], 'w'], [{ t: 'Find the roots', a: 'x=2 or x=3' }, ['x=3 or 2'], 'r'], [{ t: 'Find the roots', a: 'x=2 or x=3' }, ['x=3'], 'w'], [{ t: 'Which? A. 1 B. 2', a: 'B' }, ['x=2', 'B'], 'r'], [{ t: 'Which? A. 1 B. 2', a: 'B' }, ['Ans: C'], 'w'], [{ t: 'Which? A. 1 B. 2', a: 'B' }, ['x=2'], 'u'], [{ t: 'State the theorem', a: 'angles in the same segment' }, ['12'], 'u'],
  ['Solve 2x + 3 = 11', ['#x=4', '2(4)+3=11'], 'r'],
];
for (const [q, l, want] of M) eq(`mark: ${(q.t || q).slice(0, 44)} → ${l.join(' ; ')}`, mk(q, ...l), want);
for (const lead of ['Solve these equations.', 'Solve the following quadratic equations:', 'Solve each of the following equations', 'Solve the following pairs of simultaneous equations.', 'Solve']) eq('with the instruction: ' + lead, [mk({ lead, t: 'x^2 - 5x + 6 = 0' }, 'x=2 or x=3'), mk({ lead, t: 'x + y = 5, x - y = 1' }, 'x=3, y=2'), mk({ lead, t: '2x + 3 = 11' }, 'x=7')], ['r', 'r', 'w']);
for (const lead of ['Simplify the following expressions:', 'Evaluate the following.', 'Simplify each of these.']) eq('with the instruction: ' + lead, mk({ lead, t: '√50' }, '5√2'), 'r');
eq('what is asked', [asks('Solve the equation x^2=9'), asks('Find x when y=3')].map(a => a && a.kind), ['solve', null]);
/* thousands made up by rule: whole-number roots, so what is right is known without the engine */
{ const r = rng(2026), n = (a, b) => a + Math.floor(r() * (b - a + 1)), s = v => (v < 0 ? '-' : '+') + Math.abs(v); let bad = [];
  for (let i = 0; i < 500; i++) { const k = n(1, 4), p = n(-9, 9), q = n(-9, 9), B = -k * (p + q), C_ = k * p * q, eqn = `${k === 1 ? '' : k}x^2${B ? s(B) + 'x' : ''}${C_ ? s(C_) : ''}=0`.replace(/([+-])1x(?!\^)/, '$1x'), Q = ['Solve ', 'Solve the equation ', 'Find the roots of the equation '][n(0, 1)] + eqn;
    const right = p === q ? `x=${p}` : n(0, 1) ? `x=${q} or x=${p}` : `x=${p}, x=${q}`; if (mk(Q, right) !== 'r') bad.push([Q, right, mk(Q, right)]); const w = `x=${p + 1} or x=${q + 2}`, truth = [p, q].sort().join() === [p + 1, q + 2].sort().join(); if (!truth && mk(Q, w) === 'r') bad.push([Q, w, 'called right']); if (p !== q && mk(Q, `x=${p}`) !== 'w') bad.push([Q, `x=${p}`, mk(Q, `x=${p}`)]); }
  for (let i = 0; i < 500; i++) { const a = n(2, 9), x = n(-12, 12), b = n(-20, 20), Q = `Solve ${a}x${b ? s(b) : ''}=${a * x + b}`; if (mk(Q, `x=${x}`) !== 'r') bad.push([Q, x, mk(Q, `x=${x}`)]); if (mk(Q, `x=${x + 1}`) !== 'w') bad.push([Q, x + 1, 'not wrong']); const u = n(1, 9), v = n(2, 9), c = n(1, 9), d = n(2, 9), E = `Evaluate ${u}/${v}+${c}/${d}`, N = u * d + c * v, D = v * d; if (mk(E, `=${N}/${D}`) !== 'r' && N % D) bad.push([E, `${N}/${D}`, mk(E, `=${N}/${D}`)]); if (mk(E, `=${N + 1}/${D}`) !== 'w') bad.push([E, `${N + 1}/${D}`, 'not wrong']); }
  check('2,500 markings made up by rule', !bad.length, JSON.stringify(bad.slice(0, 6)) + ' ' + bad.length); }
/* ---------- his working in the list ---------- */
{ const nt = (y, h = 30, x = 68) => ({ b: { id: 'b' + y, x, y, row: [] }, t: y, b1: y + h }), ys = (pages, y) => { const g = X.gather(pages, y); return [g.put.map(p => p.y), g.end]; };
  eq('lines one under another', ys([[nt(192), nt(224), nt(256)]], 320), [[320, 352, 384], 416]); eq('one empty line stays, more close up', ys([[nt(192), nt(256), nt(512)]], 320), [[320, 384, 448], 480]);
  eq('side by side stays side by side', ys([[nt(192), nt(192, 30, 300), nt(224)]], 96), [[96, 96, 128], 160]); eq('a tall note keeps the lines it takes', ys([[nt(192, 90), nt(288)]], 96), [[96, 192], 224]); eq('a second page goes on under the first', ys([[nt(192)], [], [nt(96), nt(128)]], 320), [[320, 352, 384], 416]); eq('nothing written', ys([[]], 320), [[], 320]);
  let n = 1; const L = {}, c = X.copyNote({ id: 'b1', x: 68, y: 96, from: { a: 1 }, num: { list: 'Lq', k: 'n', f: '.', at: 1, lv: 0 }, look: { box: true }, row: mathify('x^2=1/2') }, 'b9', () => n++, L); const ids = JSON.stringify(c.row).match(/"id":"n\d+"/g); check('a copy has ids of its own and is not his to change', c.ask === true && c.id === 'b9' && !c.from && c.look.box && new Set(ids).size === ids.length && ids.length === 6 && /^Lw\d+$/.test(c.num.list), JSON.stringify(c)); }
{ const Q = (t, a) => ({ t, a }), all = (l) => l.map(([q, r]) => mk(q, r)).join('');
  eq('answers in naira and with spaced thousands', all([[Q('Find 20% of the price.', '₦900'), '=900'], [Q('Find the cost.', '₦54 600'), '54600'], [Q('Find the cost.', '54 600'), '₦54 600'], [Q('Find the cost.', '₦54 600'), '54 000']]), 'rrrw');
  eq('an answer with a base', all([[Q('23_5 + 21_5', '44_5'), '=44_5'], [Q('23_5 + 21_5', '44_5'), '=43_5'], [Q('23_5 + 21_5', '44_5'), '=24'], [Q('23_5 + 21_5', '44_5'), '=23_5+21_5'], [Q('101_2', '5'), '=5'], [Q('101_2', '5'), '=101_2']]), 'rwuuru');
  eq('an unknown base', all([['Find x 21_x = 9', 'x=4'], ['Find x 21_x = 9', 'x=5'], ['Find x 43_x = 27_8', 'x=5'], ['Find x 102_x = 51', 'x=7'], ['Find x 102_x = 51', 'x=-7'], ['Find x 102_x = 51', 'x=8']]), 'rwrrww');
  eq('a count left as a decimal', all([[Q('How many?', '17 songs'), '≈17.14'], [Q('How many?', '8 bounces'), 'n=7.23'], [Q('How many?', '17 songs'), '=19.2']]), 'uuw');
  eq('a number and what it counts', all([[Q('How many?', '420 bottles'), '=420'], [Q('How many?', '420 bottles'), '420 bottles'], [Q('How many?', '420 bottles'), '=402'], [Q('How long?', '13 1/3 days'), '=13 1/3'], [Q('How long?', '30 minutes'), '=0.5'], [Q('How much?', '₦36 000 each'), '=₦36 000'], [Q('Rate?', '5% per year'), '=5%'], [Q('How many?', '420 bottles'), '420 crates'], [Q('How long?', '6 days'), '60÷10=6']]), 'rrwrurrur');
  { const O = (t, a, l) => mk(Q(t, a), l); eq('answers about sets', [O('Find A ∪ B.', 'A ∪ B = {1, 3, 5}', 'A∪B={5,3,1}'), O('Find A ∪ B.', 'A ∪ B = {1, 3, 5}', 'A∪B={1,3}'), O('Find P ∩ Q.', 'P ∩ Q = ∅', 'P∩Q={ }'), O('Simplify A ∪ (A ∩ B).', 'A', '=A'), O('Simplify A ∪ (A ∩ B).', 'A', '=B'), O('Simplify (A′ ∩ B′)′.', 'A ∪ B', '=B∪A'), O('Simplify (A′ ∩ B′)′.', 'A ∪ B', '=(A′∩B′)′'), O('List the region B only.', '{7, 8}', '{8,7}'), O('List all the subsets of {3, 7}.', '∅, {3}, {7} and {3, 7}', '{7},∅,{3},{7,3}'), O('List all the subsets of {3, 7}.', '∅, {3}, {7} and {3, 7}', '{7},{3},{7,3}'), O('Find B and n(B).', 'B = {1, 2}, n(B) = 2', 'B={2,1}, n(B)=2'), O('Find B and n(B).', 'B = {1, 2}, n(B) = 2', 'B={1,2}'), O('Are they disjoint?', 'Yes, they are disjoint', 'yes')].join(''), 'rwrrwrurrwruu'); }
  eq('to so many significant figures', all([['Work out 4.7 × 3.9, to 2 significant figures.', '=18'], ['Work out 4.7 × 3.9, to 2 significant figures.', '=18.3'], ['Work out 4.7 × 3.9, to 2 significant figures.', '=19'], ['Work out 4.7 × 3.9, to 1 significant figure.', '≈20'], ['Work out 4.7 × 3.9, to 2 significant figures.', '18.33']]), 'ruwru'); }
eq('a number inside a sentence is not a question number', X.split('1. One root of x^2 + kx - 12 = 0 is 2. Find k. 2. Solve x = 3').qs.length, 2);
eq('... and numbers in a row still are', X.split('1. x + 2 = 5 2. x + 3 = 9 3. x = 4').qs.length, 3);
finish();
