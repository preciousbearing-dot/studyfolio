/* The page cursor: what the arrow keys do where notes end. A note's edge steps out into free space, free space is walked in
   small steps (6 px sideways, one row up or down), and walking into a note enters it.
   Geometry comes from the renderer through `ctx`, so this module can be tested without a screen:
     ctx.box(blockId)   -> { l, r, t, b } the drawn box of a note, in page pixels
     ctx.caretX()       -> where the caret is, sideways, in page pixels
     ctx.enter(blockId, 'start' | 'end' | { x }) -> a cursor inside that note */
import { freeCursor, isFree, locate, cursorAt } from './doc.js';
import { TOP, ROW, MIN_X, MAX_X, PAGE_H } from './blocks.js';
export const STEP = 6;

export const stepY = (y, d) => d < 0 ? (y > TOP ? y - ROW : y - 16) : (y >= TOP ? y + ROW : y + 16);

/* default geometry for tests: a note is 10 px per node wide and one row high */
export const fakeCtx = doc => ({
  box: id => { const b = doc.blocks[id]; return b ? { l: b.x, r: b.x + 10 * Math.max(1, b.row.length), t: b.y, b: b.y + ROW } : null; },
  caretX: () => 0,
  enter(id, where) { const b = doc.blocks[id]; return cursorAt(id, 'root', b.row, where === 'start' ? 0 : b.row.length); },
});

export function hopTarget(doc, cursor, dir, ctx) {
  let x, y;
  if (isFree(cursor)) { x = cursor.x; y = cursor.y; }
  else {
    const loc = locate(doc, cursor); if (!loc) return null;
    const bx = ctx.box(loc.block.id); if (!bx) return null;
    y = loc.block.y;
    x = dir === 'right' ? bx.r : dir === 'left' ? bx.l : ctx.caretX();
  }
  const fromFree = isFree(cursor);
  if (dir === 'right') x += STEP; else if (dir === 'left') x -= STEP;
  else if (dir === 'up') y = stepY(y, -1); else y = stepY(y, +1);
  const minX = y < TOP ? 8 : MIN_X;
  if (dir === 'left' && x < minX) { if (fromFree ? cursor.x <= minX : x + STEP <= minX) return null; x = minX; }
  if (dir === 'right' && x > MAX_X) return null;
  if (dir === 'up' && y < 4) return null;
  if (dir === 'down' && y > PAGE_H - ROW) return null;
  x = Math.max(minX, Math.min(MAX_X, x));
  /* walking into a note enters it */
  for (const id of doc.order) {
    if (!isFree(cursor) && id === cursor.block && (dir === 'left' || dir === 'right')) continue;
    const bx = ctx.box(id); if (!bx) continue;
    const inBand = bx.t <= y + ROW - 1 && bx.b >= y + 1, inSide = x >= bx.l - 1 && x <= bx.r + 1;
    if (inBand && inSide) return ctx.enter(id, dir === 'right' ? 'start' : dir === 'left' ? 'end' : { x });
  }
  return freeCursor(x, y);
}
