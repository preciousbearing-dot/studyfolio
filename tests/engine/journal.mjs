/* One notebook for each subject: its size, the pages of a topic, Contents (engine/journal.js). */
import * as J from '../../engine/journal.js';
import * as PL from '../../engine/pagelist.js';
import { newSet } from '../../engine/exercise.js';
import { check, eq as same, finish } from './dsl.mjs';
import { rng } from './fuzz.mjs';
const eq = (n, a, b) => same(n, JSON.stringify(a), JSON.stringify(b));
const w = () => ({ nextId: 3, order: ['b1'], blocks: { b1: { id: 'b1', x: 68, y: 96, row: [{ id: 'n2', type: 'char', v: '1', mode: 'math' }] } } }), e = () => ({ nextId: 1, order: [], blocks: {} });
const book = (...p) => ({ leaves: 40, pages: p, pids: p.map((_, i) => 'p' + i), dates: p.map((_, i) => 'd' + i), looks: {} });

eq('sizes', J.SIZES, [40, 60, 80, 100]); const b = book(w(), e(), w(), e(), e()); eq('used, left', [J.used(b), J.left(b), J.room(b)], [3, 75, 80]);
eq('the size it needs', [1, 80, 81, 120, 121, 200, 201, 240, 241, 5000].map(n => J.leavesFor(b, n)), [40, 40, 60, 60, 80, 100, 120, 120, 140, 500]); eq('never made smaller by itself', J.leavesFor({ ...b, leaves: 100 }, 3), 100); eq('sizes it can be given', J.sizesFor({ pages: Array(130) }), [80, 100]);
eq('one topic, spelt two ways', [J.same(' Quadratic  Equations.'), J.same('Sine & cosine rules') === J.same('sine and cosine rules')], ['quadratic equations', true]); eq('a mark from a file', [J.cleanOn({ k: 'n', t: ' A\u202eb ', z: 1 }), J.cleanOn({ k: 'x', t: 'a' }), J.cleanOn({ k: 'n', t: ' ' }), J.cleanOn('n')], [{ k: 'n', t: 'A b' }, null, null, null]);

const Q = 'Quadratic equations', S = 'Surds'; const m = book(w(), w(), w(), w(), w(), w(), e()); m.looks = { p0: { on: { k: 'n', t: Q }, title: Q }, p1: { on: { k: 'n', t: Q } }, p2: { on: { k: 'p', t: Q }, title: Q }, p3: { on: { k: 'n', t: S }, title: 'My surds' }, p4: { title: 'Diary' } };
eq('pages of a topic', [J.pagesOf(m, 'n', 'quadratic equations'), J.pagesOf(m, 'p', Q), J.pagesOf(m, 'n', 'Sets')], [[0, 1], [2], []]); eq('Notes opens the last', [J.lastFor(m, 'n', Q), J.lastFor(m, 'p', Q), J.lastFor(m, 'p', S)], [1, 2, -1]);
eq('... or the page he left', [J.visit(m, 0), J.visit(m, 0), J.lastFor(m, 'n', Q), J.visit(m, 5)], [true, false, 0, false]); PL.movePage(m, 0, 3); eq('it follows its page when moved', J.lastFor(m, 'n', Q), 3); PL.movePage(m, 3, 0); eq('the next free page is the empty one at the end', J.nextFree(m), 6);
eq('Contents, in order', J.contents(m).map(x => [x.k, x.t, x.i, x.n]), [['n', Q, 0, 2], ['p', Q, 2, 1], ['n', S, 3, 1], ['w', 'Diary', 4, 2]]); eq('by topic', J.topics(m).map(x => [x.t, x.list.length]), [[Q, 2], [S, 1], ['Diary', 1]]);
const sid = newSet(m, { topic: 'quadratic equations', qs: [{ t: 'a' }, { t: 'b' }], now: 9 }); m.pages[6] = w(); m.looks.p6 = { ex: { s: sid } }; PL.insertPage(m, 7, w(), 'd'); m.looks[m.pids[7]] = { ex: { s: sid, q: 'q1' } }; m.sets[sid].qs[0].st = 2;
eq('its exercise', J.setFor(m, Q), { sid, i: 6 }); eq('none for another', J.setFor(m, S), null); eq('in Contents with how it stands', J.contents(m).slice(-1).map(x => [x.k, x.i, x.n, x.all, x.finished, x.sub]), [['e', 6, 2, 2, 1, false]]); eq('under its topic', J.topics(m)[0].list.map(x => x.k), ['n', 'p', 'e']);
eq('an empty notebook', [J.contents(book(e())), J.nextFree(book(e())), J.lastFor(book(e()), 'n', Q)], [[], 0, -1]); PL.removePage(m, 0, 1); eq('a page he left and then deleted: the last one', J.lastFor(m, 'n', Q), 0);
/* anything at all: every used page is in Contents once, and a place is always inside the notebook */
{ const r = rng(5), I = n => Math.floor(r() * n), T = [Q, S, 'Sets']; let bad = ''; for (let k = 0; k < 400 && !bad; k++) { const n = 1 + I(14), x = book(...Array.from({ length: n }, () => (r() < .7 ? w() : e()))); x.pids.forEach(p => { const z = r(); x.looks[p] = z < .5 ? { on: { k: 'np'[I(2)], t: T[I(3)] } } : z < .6 ? { title: 'T' + I(3) } : {}; });
  const c = J.contents(x), sum = c.reduce((s, v) => s + v.n, 0), want = x.pages.filter((_, i) => PL.inUse(x, i)).length; if (sum !== want) bad = `${sum} pages listed, ${want} used`; for (const t of T) for (const K of 'np') { const i = J.lastFor(x, K, t); if (i >= n || i >= 0 !== J.pagesOf(x, K, t).length > 0) bad = 'place ' + i; } if (J.nextFree(x) < n && PL.inUse(x, J.nextFree(x))) bad = 'free page is used'; } check('400 made-up notebooks', !bad, bad); }
finish();
