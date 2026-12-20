/* 0.8.0 part 2: re-wrapping in the engine, without a screen (spec TYPE-07, EDGE-28, CUR-06).
   A wrapped line can be taken back into the line before it (joinBlock), so a page can be re-wrapped from scratch when its
   look changes; and a whole re-wrap (many splits and joins) is one undo step (batch). Where the breaks fall is measured on
   the screen, so that part is tested in tests/test_wrap.py. */
import { fresh, keys, check, eq, finish } from './dsl.mjs';
import { freeCursor, cursorAt } from '../../engine/doc.js';
import { validateDoc } from '../../engine/check.js';

const text = (e, id) => e.ed.doc.blocks[id].row.map(n => n.type === 'space' ? '_' : n.v ?? n.type).join('');
const ids = e => e.ed.doc.order;
const valid = e => validateDoc(e.ed.doc).length === 0;

/* ---- words: a split drops the space at the break, a join gives it back ---- */
{
  const e = fresh(); e.setCursor(freeCursor(100, 160)); keys(e, 'tab:ABC h e l l o space w o r l d');
  const [a] = ids(e);
  e.splitBlock(a, 6, 100, 192, null);
  const [, b] = ids(e);
  eq('J1 the split leaves "hello" and moves "world" to the next line', text(e, a) + '|' + text(e, b), 'hello|world');
  check('J2 the moved line is marked as a continuation', e.ed.doc.blocks[b].cont === true);
  const cur = e.ed.cursor;
  check('J3 the cursor went with "world" (it stood at its end)', cur.block === b);
  e.joinBlock(a, b);
  eq('J4 joining gives the words their space back', text(e, a), 'hello world');
  eq('J5 the joined line is gone', ids(e).length, 1);
  check('J6 the cursor follows the nodes it stood after (end of "world")', e.ed.cursor.block === a && e.ed.cursor.after === e.ed.doc.blocks[a].row.at(-1).id);
  check('J7 the page is still valid', valid(e));
}
/* ---- maths: no space is added ---- */
{
  const e = fresh(); e.setCursor(freeCursor(100, 160)); keys(e, '2 x + 3 = 1 1');
  const [a] = ids(e);
  e.splitBlock(a, 2, 100, 192, null);
  const [, b] = ids(e);
  eq('M1 maths breaks before the sign', text(e, a) + '|' + text(e, b), '2x|+3=11');
  e.joinBlock(a, b);
  eq('M2 maths joins back as it was', text(e, a), '2x+3=11');
  e.undo();
  eq('M3 Undo takes the join back', text(e, a) + '|' + text(e, ids(e)[1]), '2x|+3=11');
}
/* ---- a cursor inside a structure on the joined line follows it ---- */
{
  const e = fresh(); e.setCursor(freeCursor(100, 160)); keys(e, '1 + [frac] 2');
  const [a] = ids(e);
  e.splitBlock(a, 1, 100, 192, null);
  const [, b] = ids(e);
  check('C1 the cursor is in the fraction on the second line', e.ed.cursor.block === b && e.ed.cursor.row !== 'root');
  e.joinBlock(a, b);
  check('C2 after the join it is in the same fraction, now on the first line', e.ed.cursor.block === a && e.ed.cursor.row !== 'root');
  keys(e, '3');
  eq('C3 typing goes on where it was', JSON.stringify(e.ed.doc.blocks[a].row[2].num.map(n => n.v)), JSON.stringify(['2', '3']));
}
/* ---- a whole re-wrap is one undo step (EDGE-28), however many parts it has ---- */
{
  const e = fresh(); e.setCursor(freeCursor(100, 160)); keys(e, '1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0');
  const page = () => JSON.stringify({ blocks: e.ed.doc.blocks, order: e.ed.doc.order });
  const before = page(), steps = e.ed.history.undo.length;
  e.batch('wrap', () => {
    let id = ids(e)[0];
    for (let i = 0; i < 6; i++) { e.splitBlock(id, 3, 100, 192 + 32 * i, null); id = ids(e)[ids(e).indexOf(id) + 1]; }
  });
  eq('B1 six splits made seven lines', ids(e).length, 7);
  eq('B2 ... as one more undo step', e.ed.history.undo.length, steps + 1);
  e.undo();
  eq('B3 one Undo puts the page back exactly', page(), before);
  e.redo();
  eq('B4 Redo makes the seven lines again', ids(e).length, 7);
  const n = e.ed.history.undo.length;
  e.batch('wrap', () => {});
  eq('B5 a re-wrap that changes nothing adds no step', e.ed.history.undo.length, n);
}
/* ---- a re-wrap bigger than the history (a 500-digit note) still undoes whole, and the history keeps its size ---- */
{
  const e = fresh({ history: { max: 20 } }); e.setCursor(freeCursor(100, 160));
  for (let i = 0; i < 200; i++) e.type(String(i % 10), 'math');
  const before = JSON.stringify(e.ed.doc.blocks[ids(e)[0]].row);
  e.batch('wrap', () => {
    let id = ids(e)[0];
    for (let i = 0; i < 40; i++) { if (!e.splitBlock(id, 5, 100, 192 + 32 * i, null)) break; id = ids(e)[ids(e).indexOf(id) + 1]; }
  });
  check('H1 the history is no longer than its limit', e.ed.history.undo.length <= 20);
  e.undo();
  eq('H2 one Undo takes back all 40 splits', ids(e).length, 1);
  eq('H3 ... with every digit back in its note', JSON.stringify(e.ed.doc.blocks[ids(e)[0]].row), before);
}
/* ---- joining keeps ids unique and the page valid; joining a note to itself does nothing ---- */
{
  const e = fresh(); e.setCursor(freeCursor(100, 160)); keys(e, 'tab:ABC a b space c d');
  const [a] = ids(e); e.splitBlock(a, 3, 100, 192, null); const [, b] = ids(e);
  check('V1 a note cannot join itself', !e.joinBlock(a, a));
  e.joinBlock(a, b);
  const all = []; const walk = r => r.forEach(n => { all.push(n.id); });
  walk(e.ed.doc.blocks[a].row);
  eq('V2 every node id is different', new Set(all).size, all.length);
  check('V3 the page is valid', valid(e));
  e.setCursor(cursorAt(a, 'root', e.ed.doc.blocks[a].row, 0));
}
/* ---- a push-down inside a re-wrap that made no other change is a step of its own, never folded into the typing before it ---- */
{
  const e = fresh(); e.setCursor(freeCursor(100, 160)); keys(e, '1 2');
  const n = e.ed.history.undo.length, id = ids(e)[0];
  e.batch('wrap', () => { e.amend(d => ({ ...d, blocks: { ...d.blocks, [id]: { ...d.blocks[id], y: 192 } } })); });
  eq('P1 the push is one new step', e.ed.history.undo.length, n + 1);
  e.undo();
  check('P2 Undo takes back only the push: the typing is still there', e.ed.doc.blocks[id].y === 160 && e.ed.doc.blocks[id].row.length === 2);
}
/* ---- B-23 (his phone, 20 Dec): a space comes back only where a break took one ---- */
{
  const lines = e => e.ed.doc.order.map(i => e.ed.doc.blocks[i].row.map(n => n.v).join('')).join(' / ');
  const e = fresh(); e.setCursor(freeCursor(68, 96)); keys(e, 'tab:ABC 9 9 9 9 9 9 9 9');
  const id = e.ed.doc.order[0];
  e.splitBlock(id, 5, 68, 128, null);
  check('B23a a break inside a number takes no space and says so', e.ed.doc.blocks[e.ed.doc.order[1]].sp === false);
  for (const d of '567') {
    const b = e.ed.doc.blocks[id]; e.setCursor(cursorAt(id, 'root', b.row, 0)); keys(e, 'tab:ABC ' + d);
    e.splitBlock(id, 5, 68, 128, e.ed.doc.order[1]);
  }
  eq('B23b digits typed at the start and pushed onto the wrapped line stay together (ABC keys)', lines(e), '76599 / 999999');
  e.joinBlock(id, e.ed.doc.order[1]);
  eq('B23c joined back (a size change): one number again', lines(e), '76599999999');
  const w = fresh(); w.setCursor(freeCursor(68, 96)); keys(w, 'tab:ABC h e space w o r l d');
  const wid = w.ed.doc.order[0];
  w.splitBlock(wid, 3, 68, 128, null);
  check('B23d a break at a space drops it and says so', w.ed.doc.blocks[w.ed.doc.order[1]].sp === true && lines(w) === 'he / world');
  w.joinBlock(wid, w.ed.doc.order[1]);
  eq('B23e joined back: the words get their space again', lines(w), 'he world');
  const o = fresh(); o.setCursor(freeCursor(68, 96)); keys(o, 'tab:ABC 1 2 3 4 a b c d');
  const oid = o.ed.doc.order[0];
  o.splitBlock(oid, 2, 68, 128, null);
  const cont = o.ed.doc.order[1], old = { ...o.ed.doc, blocks: { ...o.ed.doc.blocks, [cont]: { ...o.ed.doc.blocks[cont] } } };
  delete old.blocks[cont].sp; o.ed.doc = old;           /* a wrapped line from before 0.8.2 */
  o.joinBlock(oid, cont);
  eq('B23f a wrapped line from before the fix: digits join without a space', lines(o), '1234abcd');
  check('B23g a moved wrapped line loses its break mark', (() => { const m = fresh(); m.setCursor(freeCursor(68, 96)); keys(m, 'tab:ABC 1 2 3'); const i = m.ed.doc.order[0]; m.splitBlock(i, 1, 68, 128, null); const c = m.ed.doc.order[1]; m.moveBlock(c, 200, 300); const b = m.ed.doc.blocks[c]; return b.cont === undefined && b.sp === undefined; })());
}
finish();
