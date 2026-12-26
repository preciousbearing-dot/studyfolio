/* Wrong answers come back, and a topic is finished by solving (engine/again.js). */
import fs from 'node:fs';
import * as A from '../../engine/again.js';
import { cleanSets, newSet, addQs } from '../../engine/exercise.js';
import { ready } from '../../engine/pack.js';
import { check, eq as same, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';
const eq = (n, a, b) => same(n, JSON.stringify(a), JSON.stringify(b)), D = 86400e3, t0 = new Date(2026, 0, 5, 18).getTime(), day = n => new Date(2026, 0, 5 + n, 18).getTime();
const kindOf = s => ({ 'surds/a-1': 'a', 'surds/a-2': 'a', 'surds/b-1': 'b', 'indices/c-1': 'c' }[s] || ''), Q = (src, first) => ({ id: 'q1', t: src, src, ...(first ? { first } : {}) });
const book = (...l) => ({ sets: Object.fromEntries(l.map(([at, qs, o], i) => ['s' + (i + 1), { topic: 'Surds', qs, sub: at, ...o }])) }), st = (...l) => A.stand(l.map(([at, ok]) => ({ at, ok }))), on = x => x && [x.lv, Math.round((x.due - A.morning(t0)) / D)];

eq('the skill of a question', [A.skillOf(Q('surds/a-1'), {}, kindOf), A.skillOf({ t: 'x' }, { key: 'quad-factor' }), A.skillOf({ t: 'x', of: 'quad-split' }, { key: 'again' }), A.skillOf({ t: ' X  = 2', lead: 'Solve' }, {}), A.skillOf({ t: 'x' }, { key: 'quad-all' }), A.skillOf(Q('gone/z-1'), {}, kindOf)], ['k:surds/a', 'p:quad-factor', 'p:quad-split', 't:solve x = 2', 't:x', 't:gone/z-1']);
eq('right the first time: nothing comes back', st([day(0), true]), null); eq('wrong: after 3 days', on(st([day(0), false])), [0, 3]);
eq('right then: after 7 more', on(st([day(0), false], [day(3), true])), [1, 10]); eq('again: after 21 more', on(st([day(0), false], [day(3), true], [day(10), true])), [2, 31]); eq('and then it is learnt', st([day(0), false], [day(3), true], [day(10), true], [day(31), true]), null);
eq('right the same evening shows nothing yet', on(st([day(0), false], [day(0) + 3600e3, true])), [0, 3]); eq('the day before it is due counts', on(st([day(0), false], [day(2), true])), [1, 9]); eq('late is as good', on(st([day(0), false], [day(20), true])), [1, 27]);
eq('wrong again: from the beginning', on(st([day(0), false], [day(3), true], [day(10), false])), [0, 13]); eq('learnt, then missed: it comes back', on(st([day(0), false], [day(3), true], [day(10), true], [day(31), true], [day(40), false])), [0, 43]); eq('one wrong among those handed in together', on(st([day(0), true], [day(0), false])), [0, 3]);
eq('one in the morning belongs to the evening before', A.morning(new Date(2026, 0, 6, 1).getTime()), A.morning(t0));
const b = [book([day(0), [Q('surds/a-1', 'w'), Q('surds/b-1', 'r'), { id: 'q3', t: 'his own' }]], [day(1), [Q('indices/c-1', 'w')], { topic: 'Indices' }], [0, [Q('surds/b-1', 'w')]])], c = A.coming(b, kindOf);
eq('what is on its way, the first due first', c.map(x => [x.skill, x.topic, x.last.src]), [['k:surds/a', 'Surds', 'surds/a-1'], ['k:indices/c', 'Indices', 'indices/c-1']]); eq('due on the third day', [A.due(b, kindOf, day(2)).length, A.due(b, kindOf, day(3)).length, A.due(b, kindOf, day(4)).length], [0, 1, 2]);
const late = [...b, book([day(4), [{ ...Q('surds/a-2', 'r'), on: 'Surds' }, { ...Q('indices/c-1', 'w'), on: 'Indices' }], { key: A.KEY, topic: A.TITLE }])]; eq('answered when it came back, in another notebook', A.coming(late, kindOf).map(x => [x.skill, x.lv, x.topic]), [['k:indices/c', 0, 'Indices'], ['k:surds/a', 1, 'Surds']]);
eq('a set not handed in is found', [A.open(late), A.open([book([0, [Q('surds/a-1')], { key: A.KEY }])]).sid], [null, 's1']); eq('topics take turns', A.turns([1, 2, 3, 4].map(n => ({ topic: 'A', n })).concat([5, 6].map(n => ({ topic: 'B', n }))), 5).map(x => x.n), [1, 5, 2, 6, 3]);
/* another of its kind, in every topic there is */
{ let bad = '', n = 0; for (const f of fs.readdirSync('topics').filter(f => /\.\d+\.json$/.test(f))) { const p = ready(JSON.parse(fs.readFileSync('topics/' + f))).pack; for (const q of p.questions) { if (q.new) continue; const s = A.similar(p, { src: p.id + '/' + q.id, t: q.t }, () => 0, rng(n)); n++; if (!s || s.id === q.id || s.kind !== q.kind || s.new || s.t === q.t) bad = p.id + '/' + q.id; } } check(`${n} questions of the topics: each has another of its kind`, !bad && n > 2000, bad); }
{ const p = { questions: [1, 2, 3].map(i => ({ id: 'a-' + i, kind: 'a', level: i, t: 'q' + i })) }; eq('the one he met least, else the nearest in level', [A.similar(p, { src: 'p/a-1', t: 'q1' }).id, A.similar(p, { src: 'p/a-1', t: 'q1' }, i => (i === 'a-2' ? 1 : 0)).id, A.similar(p, { src: 'p/zz', t: '' })], ['a-2', 'a-3', null]); }
/* kept, cleaned */
{ const bk = { sets: {} }, sid = newSet(bk, { topic: A.TITLE, qs: [{ t: 'x = 1', of: 'quad-factor', on: 'Quadratic equations' }], key: A.KEY, now: 5 }); eq('kept with the question', bk.sets[sid].qs[0], { id: 'q1', t: 'x = 1', of: 'quad-factor', on: 'Quadratic equations' }); eq('and through a saved copy', cleanSets(bk.sets), bk.sets); const x = structuredClone(bk.sets); x[sid].qs[0].of = '<b>'; x[sid].qs[0].on = 7; eq('nothing else gets in', cleanSets(x)[sid].qs[0], { id: 'q1', t: 'x = 1' }); }
/* finished by solving */
const P = (n, of, o) => ({ n: 6, best: of ? { n, of } : null, ...o }); eq('two of three right the first time', A.solved([P(4, 6), P(3, 6), P()]), { done: 1, of: 3, all: false }); eq('all parts', A.solved([P(4, 6), P(6, 6), { n: 0, best: null }]), { done: 2, of: 2, all: true });
eq('its test finishes it', A.solved([P(), P(), P(16, 24, { test: true })]), { done: 2, of: 2, all: true }); eq('a test not passed changes nothing', A.solved([P(5, 6), P(), P(10, 24, { test: true })]), { done: 1, of: 2, all: false }); eq('nothing to solve is not solved', A.solved([]), { done: 0, of: 0, all: false });
/* any history: it is never due before 2 days, and always ends when he goes on getting it right */
{ const r = rng(7); let bad = ''; for (let k = 0; k < 500 && !bad; k++) { const l = []; let d = 0; for (let i = 0; i < 12; i++) { l.push({ at: day(d), ok: r() < .5 }); d += Math.floor(r() * 9); } const s = A.stand(l); if (s && s.due < A.morning(l.at(-1).at) + D && l.at(-1).ok === false) bad = 'too soon'; for (let i = 0; i < 4; i++) { const x = A.stand(l); if (!x) break; l.push({ at: Math.max(x.due + 3600e3, l.at(-1).at + 1), ok: true }); } if (A.stand(l)) bad = JSON.stringify(l); } check('it ends', !bad, bad); }
finish();
