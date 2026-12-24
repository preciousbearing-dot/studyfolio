/* Topic packs in the app (engine/pack.js) and giving them out (tools/topics.mjs). node tests/engine/pack.mjs */
import { mkdtempSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import * as P from '../../engine/pack.js';
import { pieces, plain } from '../../engine/lessons.js';
import { cleanSets, addQs } from '../../engine/exercise.js';
import { giveOut, checkOut } from '../../tools/topics.mjs';
import { small, second, model } from './smallpack.mjs';
import { check, eq as same, finish } from './dsl.mjs';
const eq = (n, a, b) => same(n, JSON.stringify(a), JSON.stringify(b));
const raw = small('indices', 'Indices and standard form'), rnd = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; }, r = P.ready(raw), p = r.pack;
{ /* reading */
  check('a whole pack is read and nothing is left out', p && !r.bad.length, JSON.stringify(r)); eq('its parts keep their order', p.parts.map(x => x.id), raw.plan.parts.map(x => x.id)); check('the lesson says what the model says', isDeepStrictEqual(p.parts.map(x => x.b), raw.parts.map(x => x.b))); eq('no form and no version is the first of both', [p.version, P.FORM], [1, 1]);
  const f = structuredClone(raw); f.plan.form = P.FORM + 1; eq('a form this app does not know is refused as newer', P.ready(f), { no: 'newer' }); for (const j of [null, 1, 'x', [], {}, { plan: 1 }, { plan: { id: '../x', topic: 'a' } }, { plan: { id: 'a', topic: 'A', form: 'x' } }, { plan: { id: 'a', topic: 'A' }, parts: [{}, null], questions: [null, {}] }]) if (P.ready(j).no !== 'bad') check('rubbish refused: ' + JSON.stringify(j), false);
  const h = structuredClone(raw), b = h.parts[0].b; b.push(['html', '<b>x</b>'], ['p', 7], ['graph', { c: [[1, 0, 'x']], x: [0, 1], ax: [[0, 1, 1], [0, 1, 1]] }], ['graph', { c: [[1, 0, 0]], x: [0, 1], ax: [[0, 1e9, .001], [0, 1, 1]] }], ['table', ['a'], [['1', '2']]], ['ask', 'q', [['a', 0, '']]], ['pic', { type: 'pie', data: { onclick: 'x' }, say: 'Look.' }], ['p', 'a\u0000\u202eb']); h.questions.push({ id: 'monic-1', kind: 'monic', t: 'x', a: '1' }, { id: 'z', kind: 'none', t: 'x', a: '1' }, { id: 'y"><i', kind: 'monic', t: 'x', a: '1' }); const c = P.ready(h);
  eq('what is not of the form is left out, the rest stays', [c.bad.length, c.pack.parts[0].b.slice(-2), c.pack.questions.length], [9, [['pic', { type: 'pie', say: 'Look.', data: { onclick: 'x' } }], ['p', 'a b']], raw.questions.length]);
}
{ /* maths in a sentence, as it is drawn; found with the first new topic, Indices, on 24 December */
  const show = t => { const go = l => l.map(q => (q.sup ? `[${go(q.of)}]` : q.t)).join(''); return go(pieces(t)).replace(/\u2060/g, '').replace(/\u00a0/g, ' '); };
  for (const [t, want] of [['$2^12$', '2[12]'], ['$2^30 = (2^10)^3$', '2[30] = (2[10])[3]'], ['$x^-2$', 'x[−2]'], ['$x^23y$', 'x[23]y'], ['$x^2y$', 'x[2]y'], ['$5^(n^2)$', '5[n[2]]'], ['$2^(3(x+1))$', '2[3(x+1)]'], ['$x^(-3/2) = 1/8$', 'x[−3/2] = 1/8'], ['$a^n$ is $a$', 'a[n] is a']]) eq('drawn right: ' + t, show(t), want);
  eq('and read out right', plain('$5^(n^2) = 2^12$'), '5 to the power n squared = 2 to the power 12');
}
{ /* the lesson */
  const l = P.toLesson(p), of = i => l.parts.find(x => x.id === i); eq('six to practise where there are kinds, none where a part is only read, and the test', [of('factor').n, of('what').n, of('all').n, of('all').test, of('factor').test], [6, 0, 3, 0, undefined]); eq('its exams', of('factor').ex, ['NECO', 'JAMB']);
  check('School finds it by its id and by its title', P.teaches(p, 'Indices') && P.teaches(p, 'indices and Standard form') && !P.teaches(p, 'Surds')); check('a topic may have more than one', P.teaches({ id: 'variation', topic: 'Variation' }, 'Simple equations and variation') && P.teaches({ id: 'linear-equations', topic: 'x' }, 'Simple equations and variation'));
}
/* a notebook that got a practice */
const book = (qs, more = {}) => { const s = { topic: 'Indices', at: 1, qs: [] }; addQs(s, qs); Object.assign(s, more); return { sets: { s1: s } }; };
{ /* practice */
  const go = rnd(), books = [], ids = []; for (let i = 0; i < 4; i++) { const l = P.practice(p, 'factor', books, go); if (l.length !== 6) check('six each time', false); ids.push(l.map(q => q.src)); books.push(book(l)); } const n = p.questions.filter(q => !q.new).length;
  check('no question comes twice before every one was met', new Set(ids.slice(0, Math.floor(n / 6)).flat()).size === Math.floor(n / 6) * 6, ids); const lv = P.practice(p, 'factor', [], rnd()).map(q => p.questions.find(x => 'indices/' + x.id === q.src)); check('easy to hard, from every kind', lv[0].level === 1 && lv[5].level === 3 && new Set(lv.map(q => q.kind)).size === 3, lv.map(q => [q.kind, q.level]));
  check('a new situation is never in a practice', !ids.flat().some(s => s.includes('new'))); const t = P.practice(p, 'all', []); eq('the test is the writer’s own', t.map(q => q.src), raw.plan.test.map(i => 'indices/' + i)); const t2 = P.practice(p, 'all', [book(t)], rnd()); check('again, it is others of the same kinds', t2.length === 3 && !t2.some(q => t.some(x => x.src === q.src)) && new Set(t2.map(q => p.questions.find(x => 'indices/' + x.id === q.src).kind)).size === 3, t2);
  eq('a part that is only read gives none', P.practice(p, 'what', []), []); const b = book(t, { key: 'number-bases-from', part: 'From base ten' }), k = cleanSets(b.sets).s1; eq('where a question came from, and the part’s name, survive a saved copy', [k.qs[0].src, k.key, k.part], [t[0].src, 'number-bases-from', 'From base ten']); eq('a made-up source does not', cleanSets({ s1: { qs: [{ id: 'q1', t: 'x', src: '../../x' }] } }).s1.qs[0].src, undefined);
}
{ /* a newer printing */
  const s2 = second(raw), now = P.ready(s2).pack; now.version = 2; eq('the parts that changed; a new name alone is no change', P.changedParts(p, now), ['factor']);
  const pick = i => p.questions.filter(q => i.includes(q.id)).map(q => ({ t: q.t, a: q.a, src: 'indices/' + q.id })), b = book(pick(['monic-1', 'monic-2', 'monic-3', 'monic-4'])), Q = b.sets.s1.qs; Object.assign(Q[1], { st: 2, mk: 'w', first: 'w' }); Object.assign(Q[2], { st: 2, mk: 'r', first: 'r', self: true });
  for (const i of ['monic-2', 'monic-3']) now.questions.find(q => q.id === i).a = 'x = 99'; eq('answers put right', P.mend([b], now), 2); eq('marked with the wrong answer: marked again', [Q[1].a, Q[1].mk, Q[1].first, Q[1].st], ['x = 99', undefined, undefined, 2]); eq('his own mark stays', [Q[2].a, Q[2].mk, Q[2].first], ['x = 99', 'r', 'r']); eq('a question with other words is left as it was', Q[0].a, 'x = -2 or x = -3'); eq('and nothing more the second time', P.mend([b], now), 0);
  const kept = P.keepOld([b], p, now); eq('the replaced question is kept for its solution', kept.map(q => q.id), ['monic-1']); eq('kept once', P.keepOld([b], p, now, kept).length, 1); eq('its own solution opens', P.solution(now, kept, 'indices/monic-1', Q[0].t).steps.at(-1)[0], 'x=-2 or x=-3'); eq('the new question’s under its new id', P.solution(now, kept, 'indices/monic-1x', 'x^2 + 7x + 12 = 0').steps.length, 3); eq('never the solution of other words', P.solution(now, [], 'indices/monic-1', Q[0].t), null);
  now.changes = [{ v: 1, t: 'a' }, { v: 2, t: 'b' }, { v: 3, t: 'c' }]; eq('what is new since his', P.news(now, 1), ['b', 'c']);
}
{ /* giving out */
  const d = mkdtempSync(join(tmpdir(), 'topics-')), ix = () => JSON.parse(readFileSync(join(d, 'index.json'), 'utf8')); try {
    const a = giveOut(raw, d); eq('the first printing', [a.version, readdirSync(d).sort()], [1, ['index.json', 'indices.1.json']]); check('the app reads the list', P.cleanIndex(ix()).length === 1); check('nothing changed: refused', /nothing has changed/.test(giveOut(raw, d, 'x').errors)); check('without a word of what changed: refused', /say what changed/.test(giveOut(second(raw), d).errors));
    const lost = structuredClone(raw); lost.questions.push({ ...lost.questions[0], id: 'monic-19', t: 'x^2 + 7x + 12 = 0', a: 'x = -3 or x = -4', steps: [['x^2+7x+12=0', ''], ['(x+3)(x+4)=0', 'Product 12, sum 7.'], ['x=-3 or x=-4', 'One of the brackets must be 0.']] }); lost.questions.shift(); check('an id that vanishes: refused', /monic-1 was given out/.test(giveOut(lost, d, 'x').errors), giveOut(lost, d, 'x').errors); check('the model alone is not a whole topic: refused', giveOut(model(), d, 'x').errors.length > 5);
    const b = giveOut(second(raw), d, 'One answer was put right.'); eq('the second takes the first one’s place', [b.version, readdirSync(d).sort(), ix().topics.length], [2, ['index.json', 'indices.2.json'], 1]); const got = P.ready(JSON.parse(readFileSync(join(d, 'indices.2.json'), 'utf8'))).pack; eq('it carries its number and its news', [got.version, got.changes], [2, [{ v: 2, t: 'One answer was put right.' }]]); eq('the list is whole', checkOut(d), []);
    writeFileSync(join(d, 'indices.2.json'), '{}'); check('a file changed by hand is seen', checkOut(d).length > 0);
  } finally { rmSync(d, { recursive: true, force: true }); }
  eq('what stands in topics/ is whole', checkOut(new URL('../../topics/', import.meta.url).pathname), []);
  const e = (version, form) => ({ id: 'a', topic: 'A', version, form, file: `a.${version}.json`, sha: '0'.repeat(64) }), l = P.cleanIndex({ topics: [e(3, 1), e(4, 2), { ...e(5, 1), file: '../a.5.json' }, { ...e(6, 1), sha: 'x' }, null] }); eq('the newest this app can read, and that a newer waits', [P.offer(l, 'a', 1).e.version, P.offer(l, 'a', 1).newer, P.offer(l, 'a', 2).e.version, P.offer(l, 'a', 2).newer, P.offer(l, 'b').e], [3, true, 4, false, null]);
}
finish();
