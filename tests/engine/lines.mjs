/* S2 part 2 (0.7.8): lines and the page, on drawn boxes given in page units, so the rules are checked without a screen.
   LINE-02 which lines have writing (Remove line greyed), LINE-03 insert lines, LINE-04 remove a line, LINE-06 one undo
   step each, PAGE-08 the page grows by whole lines, PAGE-09 it shrinks back (never below 1408), EDGE-24 inserting with
   writing on the last line, and the push-down that now makes room at the foot instead of refusing. */
import { fresh, keys, check, eq, finish } from './dsl.mjs';
import { freeCursor } from '../../engine/doc.js';
import { PAGE_H, PAGE_MAX, ROW, TOP } from '../../engine/blocks.js';
import { lineHasWriting, pageLength, insertLines, removeLine, lastLine } from '../../engine/lines.js';
import { pushPlan } from '../../engine/settle.js';

const L = n => TOP + ROW * (n - 1);                  /* the top of line n */
const at = (e, x, y) => e.setCursor(freeCursor(x, y));
function page(spec) {
  const e = fresh();
  for (const [x, line, t] of spec) { at(e, x, L(line)); keys(e, [...(t || '1')].map(ch => ch === ' ' ? 'space' : ch).join(' ')); }
  return e;
}
/* drawn boxes: 30 wide, from 2 below the line's top to 30 (inside its band) unless given */
const boxesOf = (doc, over = {}) => Object.fromEntries(doc.order.map(id => {
  const b = doc.blocks[id], o = over[id] || {};
  return [id, { l: b.x, r: b.x + (o.w ?? 30), t: b.y + (o.up ? -o.up : 2), b: b.y + 2 + (o.h ?? 28) }];
}));
const ys = e => Object.fromEntries(e.ed.doc.order.map(id => [id, e.ed.doc.blocks[id].y]));

/* ---- the page length (PAGE-08, PAGE-09) ---- */
check('G0 the page starts at 1408, whole lines from line 1, and has a ceiling', PAGE_H === 1408 && (PAGE_H - TOP) % ROW === 0 && PAGE_MAX > PAGE_H && (PAGE_MAX - TOP) % ROW === 0);
{
  const e = page([[100, 3]]);
  eq('G1 a page with writing well above the foot is 1408 long', pageLength(e.ed.doc, boxesOf(e.ed.doc)), PAGE_H);
  eq('G2 the last line of a 1408 page starts at 1376', lastLine(PAGE_H), 1376);
}
{
  const e = page([[100, 41]]);                         /* line 41 is the last line of a 1408 page */
  eq('G3 writing on the last line keeps the page at 1408', pageLength(e.ed.doc, boxesOf(e.ed.doc)), PAGE_H);
  const id = e.ed.doc.order[0];
  eq('G4 a fraction on the last line hanging into the next makes the page one line longer', pageLength(e.ed.doc, boxesOf(e.ed.doc, { [id]: { h: 58 } })), PAGE_H + ROW);
  eq('G5 a free cursor one line below the foot (next line) makes room for its line', pageLength(e.ed.doc, boxesOf(e.ed.doc), freeCursor(100, L(42))), PAGE_H + ROW);
  eq('G6 a hairline (3 units) past the foot does not add a line', pageLength(e.ed.doc, { [id]: { l: 100, r: 130, t: L(41) + 2, b: PAGE_H + 3 } }), PAGE_H);
  eq('G7 a plain note\'s drawn box, 6.3 below its line (as drawn in CI), does not add a line', pageLength(e.ed.doc, { [id]: { l: 100, r: 130, t: L(41) + 15.8, b: PAGE_H + 6.3 } }), PAGE_H);
}

/* ---- which lines have writing (LINE-02: Remove line is greyed on them) ---- */
{
  const e = page([[100, 5], [420, 8]]); const [A, B] = e.ed.doc.order;
  const bx = boxesOf(e.ed.doc, { [A]: { h: 58 } });   /* A is two lines tall: it reaches down into line 6 */
  check('W1 a line with a note on it has writing', lineHasWriting(e.ed.doc, bx, L(5)));
  check('W2 a line a tall note reaches into has writing', lineHasWriting(e.ed.doc, bx, L(6)));
  check('W3 rough work far along a line counts as writing on that line', lineHasWriting(e.ed.doc, bx, L(8)));
  check('W4 an empty line has none, nor does a line a note only touches', !lineHasWriting(e.ed.doc, bx, L(7)) && !lineHasWriting(e.ed.doc, boxesOf(e.ed.doc), L(6)));
  check('W5 the padding under a plain note (6.3 into the next line) is not writing on that line', !lineHasWriting(e.ed.doc, { [A]: { l: 100, r: 130, t: L(5) + 15.8, b: L(6) + 6.3 } }, L(6)));
}

/* ---- insert lines (LINE-03, LINE-06) ---- */
{
  const e = page([[100, 3], [100, 10, '2x+4=10'], [300, 10], [100, 14]]); const [U, A, R, D] = e.ed.doc.order;
  const y0 = ys(e), d0 = JSON.stringify(e.ed.doc);
  check('I1 Insert 3 lines on line 10 is done', e.insertLines(L(10), 3));
  const y1 = ys(e);
  eq('I2 the equation on line 10 moves to line 13', y1[A], L(13));
  check('I3 everything on or below line 10 moves 3 lines, the note above stays', y1[R] === L(13) && y1[D] === L(17) && y1[U] === y0[U]);
  check('I4 the notes keep their x and their writing', e.ed.doc.order.every(id => JSON.stringify({ ...e.ed.doc.blocks[id], y: 0 }) === JSON.stringify({ ...JSON.parse(d0).blocks[id], y: 0 })));
  e.undo();
  eq('I5 one Undo puts it all back', JSON.stringify(e.ed.doc), d0);
  e.redo();
  check('I6 Redo puts the lines back in', JSON.stringify(ys(e)) === JSON.stringify(y1));
  check('I7 Insert 1 line moves by one line', e.insertLines(L(3), 1) && ys(e)[U] === L(4) && ys(e)[A] === L(14));
}
{
  /* the cursor goes with the writing it is in, or with the free spot it stands on */
  const e = page([[100, 10]]); const [A] = e.ed.doc.order;
  at(e, 200, L(12));
  e.insertLines(L(10), 1);
  check('I8 a free cursor below the inserted line moves down with the page', e.ed.cursor.free && e.ed.cursor.y === L(13));
  e.setCursor({ block: A, row: 'root', after: e.ed.doc.blocks[A].row[0].id, hint: 1 });
  e.insertLines(L(2), 3);
  check('I9 a cursor in a note stays in it', e.ed.cursor.block === A && e.ed.doc.blocks[A].y === L(14));
}

/* ---- the page grows (PAGE-08, EDGE-24) and shrinks back (PAGE-09) ---- */
{
  const e = page([[100, 30], [100, 41, 'x=5']]); const [A, B] = e.ed.doc.order; const t0 = JSON.stringify(e.ed.doc.blocks[B].row);
  check('E1 Insert 5 lines above writing on the last line is done', e.insertLines(L(35), 5));
  eq('E2 the writing from the last line is 5 lines lower, whole', e.ed.doc.blocks[B].y, L(46));
  check('E3 ... its writing is unchanged', JSON.stringify(e.ed.doc.blocks[B].row) === t0 && e.ed.doc.blocks[A].y === L(30));
  eq('E4 the page is 5 lines longer', pageLength(e.ed.doc, boxesOf(e.ed.doc)), PAGE_H + 5 * ROW);
  for (let i = 0; i < 5; i++) e.removeLine(L(35), boxesOf(e.ed.doc));
  eq('E5 removing the 5 empty lines brings the writing back to the last line', e.ed.doc.blocks[B].y, L(41));
  eq('E6 ... and the page back to 1408', pageLength(e.ed.doc, boxesOf(e.ed.doc)), PAGE_H);
}
{
  const e = page([[100, 41]]); const [B] = e.ed.doc.order;
  for (let i = 0; i < 10; i++) e.insertLines(L(20), 1);
  eq('E7 grown by 10 lines', pageLength(e.ed.doc, boxesOf(e.ed.doc)), PAGE_H + 10 * ROW);
  for (let i = 0; i < 10; i++) e.removeLine(L(20), boxesOf(e.ed.doc));
  eq('E8 (PAGE-09) 10 empty lines removed: 1408 again, never less', pageLength(e.ed.doc, boxesOf(e.ed.doc)), PAGE_H);
  check('E9 removing an empty line below all writing moves nothing, and the page stays 1408', !e.removeLine(L(43), boxesOf(e.ed.doc)) && pageLength(e.ed.doc, boxesOf(e.ed.doc)) === PAGE_H);
}
{
  /* the ceiling: a page cannot grow without end; at the ceiling an insert is refused and nothing moves */
  const e = page([[100, (PAGE_MAX - TOP) / ROW]]); const d0 = JSON.stringify(e.ed.doc);
  check('E10 an insert that would pass the page ceiling is refused, nothing moves', !e.insertLines(L(10), 3) && JSON.stringify(e.ed.doc) === d0);
}

/* ---- remove a line (LINE-04, LINE-06) ---- */
{
  const e = page([[100, 5], [100, 7], [300, 9], [100, 12]]); const [A, B, C, D] = e.ed.doc.order;
  const d0 = JSON.stringify(e.ed.doc);
  check('R1 Remove line on the empty line 6 is done', e.removeLine(L(6), boxesOf(e.ed.doc)));
  const y1 = ys(e);
  check('R2 the step below moves up one line, and everything under it', y1[B] === L(6) && y1[C] === L(8) && y1[D] === L(11) && y1[A] === L(5));
  e.undo(); eq('R3 one Undo puts it back', JSON.stringify(e.ed.doc), d0);
  e.redo(); check('R4 Redo removes it again', JSON.stringify(ys(e)) === JSON.stringify(y1));
  const d1 = JSON.stringify(e.ed.doc);
  check('R5 a line with writing on it (here rough work far along it) is never removed', !e.removeLine(L(8), boxesOf(e.ed.doc)) && JSON.stringify(e.ed.doc) === d1);
  const bx = boxesOf(e.ed.doc, { [A]: { h: 58 } });
  check('R6 the line under a two-line fraction is not empty', !e.removeLine(L(6), bx) && JSON.stringify(e.ed.doc) === d1);
}

/* ---- the push at the foot now makes room (PAGE-08 lifts 0.7.7's refusal) ---- */
{
  const e = page([[100, 40], [100, 41]]); const [A, B] = e.ed.doc.order;
  const plan = pushPlan(e.ed.doc, boxesOf(e.ed.doc, { [A]: { h: 58 } }), [A]);
  check('F1 a push past the last line is no longer refused: the note goes onto a new line', !plan.blocked && plan.dy[B] === ROW);
  const deep = page([[100, (PAGE_MAX - TOP) / ROW - 1], [100, (PAGE_MAX - TOP) / ROW]]); const [P, Q] = deep.ed.doc.order;
  const p2 = pushPlan(deep.ed.doc, boxesOf(deep.ed.doc, { [P]: { h: 58 } }), [P]);
  check('F2 only at the page ceiling is a push refused', p2.blocked && Object.keys(p2.dy).length === 0);
}
finish();
