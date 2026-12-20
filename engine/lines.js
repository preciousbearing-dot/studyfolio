/* Lines and the page's length (spec LINE-02..06, PAGE-08, PAGE-09). Pure rules over the document and drawn boxes
   (page units, { l, r, t, b } per note id, from the renderer), so they can be tested without a screen.

   The page's length is not stored: it follows from the writing. It is 1408 (41 lines) until writing, a push or inserted
   lines reach past its foot; then it is as many whole lines longer as that writing needs, and it shrinks back when the
   writing moves up again, never below 1408. A page can be no longer than PAGE_MAX. */
import { TOP, ROW, PAGE_H, PAGE_MAX } from './blocks.js';
import { withBlock, freeCursor, isFree } from './doc.js';

/* a note's drawn box reaches about 6 units below its line (the padding under the text, seen in CI on 0.7.8), and a
   descender or a slanted fraction dips a little further: up to 12 units into the next line is not writing on it (the
   page cursor's DIP, engine/page.js) */
const DIP = 12;
export const lastLine = len => len - ROW;

/* how long the page is drawn: the writing's lowest ink and a free cursor's line fit on it, in whole lines */
export function pageLength(doc, boxes = {}, cursor = null) {
  let low = PAGE_H;
  for (const id of doc.order) {
    const b = doc.blocks[id]; if (!b) continue;
    low = Math.max(low, b.y + ROW);
    const bx = boxes[id]; if (bx) low = Math.max(low, bx.b - DIP);
  }
  if (cursor && isFree(cursor) && Number.isFinite(cursor.y)) low = Math.max(low, cursor.y + ROW);
  const len = TOP + Math.ceil((low - TOP) / ROW) * ROW;
  return Math.min(PAGE_MAX, Math.max(PAGE_H, len));
}

/* is there writing anywhere on the line that starts at `top`: a note standing on it, or ink of a taller note reaching
   into it (LINE-02: Remove line is greyed then) */
export function lineHasWriting(doc, boxes, top) {
  for (const id of doc.order) {
    const b = doc.blocks[id]; if (!b) continue;
    if (b.y === top) return true;
    const bx = boxes[id];
    if (bx && Math.min(bx.b, top + ROW) - Math.max(bx.t, top) > DIP) return true;
  }
  return false;
}

/* LINE-03: every note on or below the line moves down n lines, and a free cursor there with them. null: nothing to move,
   or the page would pass its ceiling */
export function insertLines(doc, cursor, top, n) {
  if (!(n >= 1) || !Number.isFinite(top) || top < TOP) return null;
  const d = n * ROW, moving = doc.order.filter(id => doc.blocks[id].y >= top);
  const c = isFree(cursor) && cursor && cursor.y >= top ? freeCursor(cursor.x, cursor.y + d) : cursor;
  if (!moving.length) return c === cursor ? null : { doc, cursor: c };
  if (moving.some(id => doc.blocks[id].y + d > PAGE_MAX - ROW)) return null;
  let out = doc;
  for (const id of moving) out = withBlock(out, { ...out.blocks[id], y: out.blocks[id].y + d });
  return { doc: out, cursor: c };
}

/* LINE-04: an empty line is taken out; every note below it moves up one line. null: the line has writing, or nothing is
   below it (an empty line at the end is just paper) */
export function removeLine(doc, cursor, top, boxes) {
  if (!Number.isFinite(top) || top < TOP || lineHasWriting(doc, boxes || {}, top)) return null;
  const moving = doc.order.filter(id => doc.blocks[id].y > top);
  if (!moving.length) return null;
  let out = doc;
  for (const id of moving) out = withBlock(out, { ...out.blocks[id], y: out.blocks[id].y - ROW });
  const c = isFree(cursor) && cursor && cursor.y > top ? freeCursor(cursor.x, cursor.y - ROW) : cursor;
  return { doc: out, cursor: c };
}
