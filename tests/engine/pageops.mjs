/* P2b: whole-note commands and the page cursor (stepping out of notes into free space and into the next note). */
import { run, fresh, keys, show, eq, check, finish } from './dsl.mjs';
import { checkAll } from '../../engine/check.js';
import { move } from '../../engine/nav.js';
import { fakeCtx, STEP } from '../../engine/page.js';
import { freeCursor } from '../../engine/doc.js';

const ok = (name, e) => { const p = checkAll(e.ed.doc, e.ed.cursor, move); check(name + ' is valid', p.length === 0, p.join('; ')); };
const at = (e, x, y) => e.setCursor(freeCursor(x, y));
const J = d => JSON.stringify({ o: d.order, b: d.order.map(i => d.blocks[i]) });
const step = (e, dir, n = 1) => { let r = true; for (let i = 0; i < n; i++) r = e.step(dir, fakeCtx(e.ed.doc)); return r; };
const two = () => { const e = fresh(); at(e, 40, 128); keys(e, '1 2 3'); at(e, 200, 128); keys(e, '4 5'); return e; };

/* ---- block commands ---- */
{
  const e = two(); const [a, b] = e.ed.doc.order; const before = J(e.ed.doc);
  check('M1 move changes position', e.moveBlock(a, 80, 192) && e.ed.doc.blocks[a].x === 80 && e.ed.doc.blocks[a].y === 192);
  e.undo(); eq('M2 undo puts it back exactly', J(e.ed.doc), before);
  e.redo(); check('M3 redo moves it again', e.ed.doc.blocks[a].x === 80);
  e.moveBlock(a, -50, 99999); check('M4 position is kept on the page (it can grow to 5632, PAGE-08)', e.ed.doc.blocks[a].x === 68 && e.ed.doc.blocks[a].y <= 5600, JSON.stringify([e.ed.doc.blocks[a].x, e.ed.doc.blocks[a].y]));
  check('M5 moving to the same place is not a step', !e.moveBlock(a, e.ed.doc.blocks[a].x, e.ed.doc.blocks[a].y));
  ok('M6 after moves', e);
}
{
  const e = two(); const [a, b] = e.ed.doc.order; const before = J(e.ed.doc), cur = JSON.stringify(e.ed.cursor);
  check('D1 delete removes the note', e.deleteBlock(a) && !e.ed.doc.blocks[a] && e.ed.doc.order.length === 1);
  e.undo(); check('D2 undo brings it back with the same order, content and cursor', J(e.ed.doc) === before && JSON.stringify(e.ed.cursor) === cur);
  e.deleteBlock(b); check('D3 deleting the note that holds the cursor leaves a free cursor where it was', e.ed.cursor.free === true && e.ed.cursor.x === 200);
  ok('D4 after deletes', e);
}
{
  const e = fresh(); at(e, 40, 128); keys(e, '1 2 [frac] 5 ▶ + x ^ 2'); const id = e.ed.doc.order[0], before = J(e.ed.doc), n0 = e.ed.doc.nextId;
  check('C1 duplicate adds a second note', e.duplicateBlock(id) && e.ed.doc.order.length === 2 && e.ed.doc.order[0] === id);
  const [, c] = e.ed.doc.order, A = e.ed.doc.blocks[id], B = e.ed.doc.blocks[c];
  const strip = r => JSON.stringify(r, (k, v) => k === 'id' ? undefined : v);
  eq('C2 the copy has the same content', strip(B.row), strip(A.row));
  const ids = []; const walk = r => r.forEach(n => { ids.push(n.id); for (const k of ['num', 'den', 'sup', 'sub', 'rad', 'body', 'whole', 'index']) if (n[k]) walk(n[k]); }); walk(A.row); walk(B.row);
  eq('C3 every id is new and unique', new Set(ids).size, ids.length);
  check('C4 the copy sits two rows lower and the cursor is at its end', B.y === A.y + 64 && e.ed.cursor.block === c && e.ed.cursor.row === 'root');
  ok('C5 after duplicate', e);
  e.undo(); eq('C6 undo removes the copy exactly', J(e.ed.doc), before);
  check('C7 the id counter never goes back', e.ed.doc.nextId > n0 - 1 && e.ed.doc.nextId >= n0);
  e.redo(); check('C8 redo brings the same copy back', e.ed.doc.order.length === 2 && e.ed.doc.order[1] === c);
}
/* ---- empty notes disappear ---- */
{
  const e = fresh(); at(e, 40, 128); keys(e, '7 ⌫');
  check('E1 a note emptied by backspace is gone and the cursor stands free there', e.ed.doc.order.length === 0 && e.ed.cursor.free && e.ed.cursor.x === 40 && e.ed.cursor.y === 128);
  keys(e, 'undo'); eq('E2 undo brings the digit back', show(e), '7‸');
  keys(e, 'redo'); check('E3 redo removes it again', e.ed.doc.order.length === 0);
  const f = fresh(); at(f, 40, 128); keys(f, '7 8'); f.select({ block: f.ed.doc.order[0], row: 'root', after: null, hint: 0 }, f.ed.cursor); f.backspace();
  check('E4 deleting a whole selection removes the note too', f.ed.doc.order.length === 0 && f.ed.cursor.free);
}
/* ---- the page cursor ---- */
{
  let e = fresh(); at(e, 70, 128); keys(e, '1 2');
  check('H1 right at the end of a note steps out into free space', step(e, 'right') && e.ed.cursor.free && e.ed.cursor.x === 70 + 20 + STEP && e.ed.cursor.y === 128, JSON.stringify(e.ed.cursor));
  step(e, 'right', 3); eq('H2 free space is walked in 6 px steps', e.ed.cursor.x, 70 + 20 + 4 * STEP);
  keys(e, '9'); check('H3 typing there starts a new note at that spot', e.ed.doc.order.length === 2 && e.ed.doc.blocks[e.ed.doc.order[1]].x === 70 + 20 + 4 * STEP);
  e = fresh(); at(e, 70, 128); keys(e, '1 2');
  check('H4 left at the start of a note steps out the other way', (keys(e, '◀ ◀'), step(e, 'left')) && e.ed.cursor.free && e.ed.cursor.x === 68 && true, JSON.stringify(e.ed.cursor));
  check('H5 and stops at the red line', step(e, 'left') === false);
}
{
  const e = two();   // note 1 at x=40..70, note 2 at x=200..220
  at(e, 160, 128);
  step(e, 'right', 7); check('H6 walking right into a note enters it at its start', !e.ed.cursor.free && e.ed.cursor.block === e.ed.doc.order[1] && e.ed.cursor.after === null, JSON.stringify(e.ed.cursor));
  keys(e, '▶ ▶'); step(e, 'right'); step(e, 'left'); check('H7 a step out and back in lands at its end', !e.ed.cursor.free && e.ed.cursor.after === e.ed.doc.blocks[e.ed.doc.order[1]].row[1].id);
  at(e, 100, 128); step(e, 'left', 5); check('H8 walking left into a note enters at its end', !e.ed.cursor.free && e.ed.cursor.block === e.ed.doc.order[0] && e.ed.cursor.hint === 3, JSON.stringify(e.ed.cursor));
  ok('H9 after walking', e);
}
{
  const e = fresh(); at(e, 100, 128);
  step(e, 'down'); eq('V1 down is one row', e.ed.cursor.y, 160);
  step(e, 'up', 2); eq('V2 up is one row', e.ed.cursor.y, 96);
  step(e, 'up'); eq('V3 in the topic area a row is 16 px', e.ed.cursor.y, 80);
  step(e, 'down'); eq('V4 and back down to the first line', e.ed.cursor.y, 96);
  at(e, 100, 4); check('V5 the top of the page is an edge', step(e, 'up') === false);
  at(e, 100, 1376); check('V6 the bottom of the page is an edge', step(e, 'down') === false);
  at(e, 558, 200); check('V7 the right side of the page is an edge', step(e, 'right') === false);
  const f = two(); at(f, 40, 160); step(f, 'up'); check('V8 up into a note enters it', !f.ed.cursor.free && f.ed.cursor.block === f.ed.doc.order[0], JSON.stringify(f.ed.cursor));
  // from inside a note: up/down at the edge of the note step into free space
  const g = fresh(); at(g, 40, 128); keys(g, '1 2'); step(g, 'down'); check('V9 down from a one-row note goes to the row below, free', g.ed.cursor.free && g.ed.cursor.y === 160, JSON.stringify(g.ed.cursor));
}
{
  // fraction: arrows stay inside until the real edge
  const e = fresh(); at(e, 40, 128); keys(e, '1 [frac] 2'); step(e, 'right');
  check('H10 inside a fraction, right goes to the end of the note, not out', !e.ed.cursor.free);
  step(e, 'right'); check('H11 then out', e.ed.cursor.free === true);
}
finish();
