/* Whole-note commands: move, delete, duplicate. Each is one undo step. */
import { idMaker, withBlock, withoutBlock, freeCursor, cursorAt } from './doc.js';
import { slotNames } from './registry.js';

export const TOP = 96, ROW = 32, MIN_X = 34, MAX_X = 330, PAGE_H = 1408;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function moveBlock(doc, cursor, id, x, y) {
  const b = doc.blocks[id]; if (!b) return null;
  const ny = clamp(Math.round(y), 4, PAGE_H - ROW), nx = clamp(Math.round(x), ny < TOP ? 8 : MIN_X, MAX_X);
  if (nx === b.x && ny === b.y) return null;
  return { doc: withBlock(doc, { ...b, x: nx, y: ny }), cursor };
}
export function deleteBlock(doc, cursor, id) {
  const b = doc.blocks[id]; if (!b) return null;
  const c = cursor && cursor.block === id ? freeCursor(b.x, b.y) : cursor;
  return { doc: withoutBlock(doc, id), cursor: c };
}
export function duplicateBlock(doc, cursor, id) {
  const b = doc.blocks[id]; if (!b) return null;
  const ids = idMaker(doc);
  const cl = n => { const o = { ...n, id: ids.n() }; for (const s of slotNames(n)) o[s] = n[s].map(cl); return o; };
  const row = b.row.map(cl), nb = { ...b, id: ids.b(), row, y: clamp(b.y + 2 * ROW, 4, PAGE_H - ROW) };
  delete nb.legacy;
  const order = []; for (const x of doc.order) { order.push(x); if (x === id) order.push(nb.id); }
  const d = { nextId: ids.next(), blocks: { ...doc.blocks, [nb.id]: nb }, order };
  return { doc: d, cursor: cursorAt(nb.id, 'root', row, row.length) };
}
