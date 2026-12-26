/* A test against the clock (engine/exam.js): the mix of questions, the time, the result and what to study next; and its fields through cleanSets. */
import * as E from '../../engine/exam.js';
import * as X from '../../engine/exercise.js';
import { readFileSync, readdirSync } from 'node:fs';
import { ready } from '../../engine/pack.js';
let n = 0, bad = 0; const ok = (name, v, x) => { n++; if (!v) { bad++; console.log('FAIL ' + name, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const T = (id, exams, k = 5) => ({ id, topic: id.toUpperCase(), exams, questions: [...Array(k * 6).keys()].map(i => ({ id: `q-${i}`, kind: 'k' + (i % k), level: 1 + i % 3, t: `Find ${id} ${i}`, a: String(i) })) });
const all = [T('a', ['WAEC', 'JAMB']), T('b', ['WAEC']), T('c', ['NECO']), T('d', ['WAEC', 'NECO'])];
for (let r = 0; r < 300; r++) for (const [, , size] of E.SIZES) {
  const l = E.pick(all, { n: size }, rnd), by = {}; l.forEach(q => { by[q.on] = (by[q.on] || 0) + 1; });
  ok('as many as asked', l.length === size, l.length); ok('none twice', new Set(l.map(q => q.src)).size === size); ok('spread over the topics', Math.max(...Object.values(by)) - Math.min(...Object.values(by)) <= 1 && Object.keys(by).length === 4, by); ok('easy first', l.every((q, i) => !i || q.level >= l[i - 1].level)); ok('some hard, some easy', l.some(q => q.level === 3) && l.some(q => q.level === 1), l.map(q => q.level));
  const m = E.minutes(l); ok('a fair time, in fives', m % 5 === 0 && m >= size * 1.5 && m <= size * 4 + 5, m);
}
ok('only what that exam asks', E.pick(all, { n: 16, exam: 'JAMB' }, rnd).every(q => q.on === 'A')); ok('fewer when there are fewer', E.pick([T('a', [], 1)], { n: 30 }, rnd).length === 6); ok('nothing from nothing', E.pick([], {}).length === 0 && E.pick(all, { exam: 'SAT' }).length === 0);
{ const l = E.pick([T('a', [])], { n: 5 }, rnd); ok('every kind once before one twice', new Set(l.map(q => +q.src.split('-')[1] % 5)).size === 5); }
{ const l = E.pick([T('a', [], 1)], { n: 3, met: s => (+s.split('-')[1] < 3 ? 1 : 0) }, rnd); ok('those he has not met come first', l.every(q => +q.src.split('-')[1] >= 3), l); }
{ const l = E.pick([{ id: 'quad', topic: 'Quadratic equations', exams: [], questions: [{ id: '1', kind: 'factor', level: 1, t: 'x^2=4', of: 'quad-factor' }] }], { n: 8 }, rnd); ok('one the app makes says which practice', l.length === 1 && l[0].of === 'quad-factor' && !l[0].src, l); }
/* the clock */
ok('clock', E.clock(0) === '0:00' && E.clock(754) === '12:34' && E.clock(3700) === '1:01:40'); ok('left', E.left({ mins: 10, used: 90 }) === 510 && E.left({ mins: 1, used: 90 }) === 0); ok('spent', E.spent(20) === '1 minute' && E.spent(754) === '13 minutes' && E.spent(3660) === '1 hour 1 minute' && E.spent(7200) === '2 hours');
ok('running', E.running({ exam: { mins: 5, used: 0 } }) && !E.running({ exam: { mins: 5, used: 0 }, sub: 1 }) && !E.running({}) && !E.running(null));
/* cleaned */
ok('a damaged one is dropped', [null, 5, {}, { mins: -1 }, { mins: 'x' }, { mins: 1e9 }, []].every(e => E.clean(e) === null)); ok('only its own fields', JSON.stringify(E.clean({ mins: 20, used: 30.4, calc: true, name: 'WAEC', x: 1, over: 0 })) === '{"mins":20,"used":30,"calc":1,"name":"WAEC"}' && !E.clean({ mins: 20, name: '<b>' }).name);
{ const b = { pages: [], pids: [] }, qs = E.pick(all, { n: 8 }, rnd), sid = X.newSet(b, { topic: 'Test', qs, at: 1, key: E.KEY, exam: { mins: 20, calc: 1 }, now: 5 }), s = X.cleanSets(JSON.parse(JSON.stringify(b.sets)))[sid]; ok('it goes into a set and through the cleaning', s && s.exam.mins === 20 && s.exam.used === 0 && s.exam.calc === 1 && s.qs.every(q => q.on && q.src), s); b.sets[sid].qs[0].late = true; ok('late is kept', X.cleanSets(b.sets)[sid].qs[0].late === true); ok('an ordinary set has no clock', !X.cleanSets({ s1: { ...b.sets[sid], exam: undefined } }).s1.exam); }
/* the result, and what next */
const S = { qs: [{ on: 'A', first: 'r' }, { on: 'A', first: 'r', late: true }, { on: 'B', first: 'w', src: 'b/1' }, { on: 'B', first: 'w', src: 'b/2' }, { on: 'B' }, { on: 'C', first: 'w', src: 'c/1' }, { on: 'D' }, { on: 'E', first: 'r' }] };
const R = E.result(S); ok('right in the time, after it, of all', R.right === 2 && R.after === 1 && R.of === 8, R); ok('the weakest topic first', R.topics[0].topic === 'B' && R.topics.at(-1).right === R.topics.at(-1).of, R.topics);
const N = E.next(S, q => (q.src === 'b/1' || q.src === 'b/2' ? { topic: 'B', id: 'p1', t: 'Part 1' } : null)); ok('what he missed most, three at the most', N.length === 3 && N[0].id === 'p1' && N[0].n === 2 && N[1].topic === 'C', N); ok('nothing missed, nothing to say', E.next({ qs: [{ on: 'A', first: 'r' }] }, () => null).length === 0);
/* the real topics */
{ const D = new URL('../../topics/', import.meta.url), P = readdirSync(D).filter(f => /\.\d+\.json$/.test(f)).map(f => ready(JSON.parse(readFileSync(new URL(f, D)))).pack).filter(Boolean); for (const e of ['', ...E.EXAMS]) for (const [, , k] of E.SIZES) { const l = E.pick(P, { n: k, exam: e }, rnd); ok('from the real topics ' + e + k, l.length === k && l.every(q => q.t && q.a), l.length); } console.log(P.length + ' real topics'); }
console.log(bad ? `FAILED ${bad} of ${n}` : `ALL PASSED ${n}`); process.exit(bad ? 1 : 0);
