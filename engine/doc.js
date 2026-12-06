/* The document and the cursor. Everything here is immutable: a command builds a new document and shares what did not change. */
import { getRow, findNode } from './rows.js';

export const createDoc = () => ({ nextId: 1, blocks: {}, order: [] });
/* ids come from one counter that is saved with the document and never goes back, not even on undo */
export function idMaker(doc) {
  let n = doc.nextId;
  return { b: () => 'b' + n++, n: () => 'n' + n++, next: () => n };
}
export const withBlock = (doc, block, nextId) => ({
  nextId: nextId ?? doc.nextId,
  blocks: { ...doc.blocks, [block.id]: block },
  order: doc.blocks[block.id] ? doc.order : doc.order.concat(block.id),
});
export const withoutBlock = (doc, id) => {
  const blocks = { ...doc.blocks }; delete blocks[id];
  return { nextId: doc.nextId, blocks, order: doc.order.filter(x => x !== id) };
};
export const withRow = (doc, blockId, row) => ({ ...doc, blocks: { ...doc.blocks, [blockId]: { ...doc.blocks[blockId], row } } });

/* Cursor = { block, row: 'root' | {owner, slot}, after: nodeId | null, hint }   or   Free = { free: true, x, y } */
export const freeCursor = (x, y) => ({ free: true, x, y });
export const isFree = c => !c || c.free === true;
export const cursorAt = (blockId, ref, row, idx) => ({ block: blockId, row: ref, after: idx > 0 ? row[idx - 1].id : null, hint: idx });

/* Find where a cursor is. If its anchor has gone, fall back and say so (the tests count every fallback). */
export function locate(doc, c, stats) {
  if (isFree(c)) return null;
  const block = doc.blocks[c.block];
  if (!block) { if (stats) stats.safetyNet++; return null; }
  let fell = false, ref = c.row, row = getRow(block.row, ref);
  if (!row) { fell = true; ref = 'root'; row = block.row; }
  let idx;
  if (c.after === null) idx = 0;
  else {
    const k = row.findIndex(n => n.id === c.after);
    if (k < 0) { fell = true; idx = Math.min(c.hint ?? row.length, row.length); } else idx = k + 1;
  }
  if (fell && stats) stats.safetyNet++;
  return { block, ref, row, idx, fell };
}
export const ownerOf = (block, ref) => ref === 'root' ? null : findNode(block.row, ref.owner);
export const sameCursor = (a, b) => JSON.stringify(a) === JSON.stringify(b);
