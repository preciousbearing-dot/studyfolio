/* The pages of a notebook as a list (spec BOOK-07, BOOK-08, UNDO-09, stage S5 part 2): add, duplicate, move, delete and
   bring back pages, the three lists (pages, ids, dates) always in step and no id ever used twice. */
import { check, eq, finish } from './dsl.mjs';
import * as PL from '../../engine/pagelist.js';

const doc = t => t ? { nextId: 3, order: ['b1'], blocks: { b1: { id: 'b1', x: 68, y: 96, row: [{ id: 'n2', type: 'char', v: t, mode: 'text' }] } } } : { nextId: 1, order: [], blocks: {} };
const text = p => p.order.length ? p.blocks[p.order[0]].row[0].v : '';
/* pages a, b, c; the first two stored by 0.7.3 ('0', '1'), the third later ('p2') */
const book = () => ({ pages: [doc('a'), doc('b'), doc('c')], pids: ['0', '1', 'p2'], dates: ['1/12/2026', '2/12/2026', '3/12/2026'] });
const show = b => b.pages.map(text).join('') + '|' + b.pids.join(',') + '|' + b.dates.map(d => d.split('/')[0]).join(',');
const inStep = b => b.pages.length === b.pids.length && b.pids.length === b.dates.length && new Set(b.pids.concat(PL.binOf(b).map(e => e.pid))).size === b.pids.length + PL.binOf(b).length;

{ /* adding */
  const b = book();
  const pid = PL.insertPage(b, 1, doc(), '9/12/2026');
  eq('A1 a new (empty) page goes where it is asked, with a new id and its date', show(b), 'abc|0,p3,1,p2|1,9,2,3');
  check('A2 its id is new', pid === 'p3' && inStep(b));
  PL.insertPage(b, 99, doc(), '9/12/2026');
  eq('A3 past the end, it goes last', b.pids[b.pids.length - 1], 'p4');
}
{ /* duplicating */
  const b = book();
  const pid = PL.duplicatePage(b, 0, '9/12/2026');
  eq('D1 the copy sits right after its page, with the same writing', show(b), 'aabc|0,p3,1,p2|1,9,2,3');
  check('D2 the copy is its own: no shared document', b.pages[1] !== b.pages[0] && b.pages[1].blocks.b1 !== b.pages[0].blocks.b1 && pid === 'p3');
}
{ /* moving */
  const b = book();
  check('M1 a move takes the page, its id and its date together', PL.movePage(b, 0, 2) && show(b) === 'bca|1,p2,0|2,3,1');
  check('M2 and back again', PL.movePage(b, 2, 0) && show(b) === 'abc|0,1,p2|1,2,3');
  check('M3 a move to its own place, or from nowhere, changes nothing', !PL.movePage(b, 1, 1) && !PL.movePage(b, 7, 0) && show(b) === 'abc|0,1,p2|1,2,3');
  check('M4 a place past the end means the last', PL.movePage(b, 0, 50) && show(b) === 'bca|1,p2,0|2,3,1' && inStep(b));
}
{ /* deleting and bringing back */
  const b = book();
  const e = PL.removePage(b, 1, 1000);
  check('X1 a page with writing goes to Recently deleted with its id, writing, date and place', show(b) === 'ac|0,p2|1,3' && e.binned
    && PL.binOf(b).length === 1 && PL.binOf(b)[0].pid === '1' && text(PL.binOf(b)[0].page) === 'b' && PL.binOf(b)[0].pos === 1 && PL.binOf(b)[0].at === 1000);
  check('X2 a new page never takes the id of a page in use or in Recently deleted (here p2 is used, 1 waits)', PL.newPid(b) === 'p3');
  PL.binOf(b).push({ pid: 'p3', page: doc('w'), pos: 0, at: 1 });
  check('X3 ... nor p3 once it waits there too', PL.newPid(b) === 'p4'); PL.binOf(b).pop();
  const i = PL.restorePage(b, '1');
  check('X4 brought back, it is where it was, as it was', i === 1 && show(b) === 'abc|0,1,p2|1,2,3' && PL.binOf(b).length === 0 && inStep(b));
  check('X5 a page that is not there is not brought back', PL.restorePage(b, 'p9') === -1 && show(b) === 'abc|0,1,p2|1,2,3');
}
{ /* empty pages and the only page */
  const b = book(); PL.insertPage(b, 3, doc(), '9/12/2026');
  const e = PL.removePage(b, 3, 5);
  check('E1 an empty page is simply taken out, not kept in Recently deleted', !e.binned && PL.binOf(b).length === 0 && show(b) === 'abc|0,1,p2|1,2,3');
  check('E2 ... and can be put back by Undo', PL.putBack(b, e) === 3 && b.pids[3] === 'p3' && inStep(b));
  const one = { pages: [doc('z')], pids: ['0'], dates: ['1/1/2027'] };
  check('E3 the only page cannot be deleted', PL.removePage(one, 0, 1) === null && one.pages.length === 1);
}
{ /* a notebook shorter than when the page went: it comes back at the end; its id taken meanwhile: it gets a new one */
  const b = book(); PL.removePage(b, 2, 1); PL.removePage(b, 1, 2);
  check('S1 two pages deleted', show(b) === 'a|0|1' && PL.binOf(b).map(e => e.pid).join() === '1,p2');
  check('S2 the later one comes back at the end of the shorter notebook', PL.restorePage(b, 'p2') === 1 && show(b) === 'ac|0,p2|1,3');
  const e = { pid: '0', page: doc('q'), date: 'x', pos: 0 };
  PL.putBack(b, e);
  check('S3 an id already in use is never given twice', inStep(b) && b.pids[0] !== '0' && b.pids.filter(p => p === '0').length === 1);
}
{ /* a notebook from an older copy without dates still works */
  const b = { pages: [doc('a'), doc('b')], pids: ['0', '1'] };
  PL.movePage(b, 0, 1);
  check('O1 missing dates are filled, the lists stay in step', inStep(b) && b.pids.join() === '1,0');
}
const eqs = (a, b) => JSON.stringify(a) === JSON.stringify(b);
{ /* a page's own look (0.9.1, PAGE-13..15): its paper, rough-work line and title go with it */
  const b = book(); b.looks = { 0: { title: 'Indices' }, 1: { paper: 'graph', rough: 1 } };
  const pid = PL.duplicatePage(b, 1, 'x');
  check('L1 a copy has the look of its page, as its own', eqs(b.looks[pid], { paper: 'graph', rough: 1 }) && b.looks[pid] !== b.looks['1']);
  PL.movePage(b, 1, 0);
  check('L2 a move changes no look (kept by the page\'s id)', b.pids[0] === '1' && b.looks['1'].paper === 'graph');
  const n = PL.insertPage(b, 1, doc(), 'x');
  check('L3 a new page starts with no look of its own', !b.looks[n]);
  PL.removePage(b, 0, 7);
  check('L4 a page in Recently deleted keeps its look', b.looks['1'].rough === 1);
  PL.restorePage(b, '1');
  check('L5 ... and has it when it comes back', b.pids[0] === '1' && b.looks['1'].paper === 'graph');
}
{ const b = book(); b.looks = {}; const t = PL.insertPage(b, 3, doc(), 'x'); b.looks = { [t]: { title: 'Vectors' } };
  check('L6 a page with only a title is in use: deleted, it waits in Recently deleted', PL.inUse(b, 3) && PL.removePage(b, 3, 1).binned && PL.binOf(b)[0].pid === t && b.looks[t].title === 'Vectors');
  const c = PL.insertPage(b, 3, doc(), 'x'); b.looks = { ...b.looks, [c]: { paper: 'graph' } };
  const e = PL.removePage(b, 3, 2);
  check('L7 an empty page taken out leaves no look behind for the next new page', !e.binned && !b.looks[c]);
  const again = PL.insertPage(b, 3, doc(), 'x');
  check('L8 ... and Undo gives it its look back', !b.looks[again] && PL.removePage(b, 3, 3) && PL.putBack(b, e) === 3 && b.looks[c].paper === 'graph');
}
finish();
