/* Undo and redo. One entry per user action; typing is grouped. Entries hold blocks, which are immutable and shared, so they are cheap. */
import { sameCursor } from './doc.js';

export const createHistory = (opts = {}) => ({ undo: [], redo: [], max: opts.max ?? 100, groupMs: opts.groupMs ?? 800, broken: false });
export const breakGroup = h => { h.broken = true; };

export function record(h, tx) {
  const last = h.undo[h.undo.length - 1];
  if (last && !h.broken && (tx.kind === 'type' || tx.kind === 'bksp') && last.kind === tx.kind
      && tx.t - last.t <= h.groupMs && sameCursor(last.cursorAfter, tx.cursorBefore)) {
    for (const id of Object.keys(tx.blocks)) {
      last.blocks[id] = last.blocks[id] ? [last.blocks[id][0], tx.blocks[id][1]] : tx.blocks[id];
    }
    if (tx.order) last.order = last.order ? [last.order[0], tx.order[1]] : tx.order;
    last.cursorAfter = tx.cursorAfter; last.t = tx.t;
  } else {
    h.undo.push(tx);
    if (h.undo.length > h.max) h.undo.shift();
  }
  h.redo.length = 0; h.broken = false;
}
/* fold a follow-on change (a push-down) into the last entry, so one Undo takes back the change and what it caused */
export function amend(h, blocks, cursorAfter) {
  const last = h.undo[h.undo.length - 1];
  if (!last) return false;
  for (const id of Object.keys(blocks)) last.blocks[id] = last.blocks[id] ? [last.blocks[id][0], blocks[id][1]] : blocks[id];
  if (cursorAfter) last.cursorAfter = cursorAfter;
  h.redo.length = 0;
  return true;
}
function applyTx(doc, tx, side) { /* side 0 = before (undo), 1 = after (redo) */
  const blocks = { ...doc.blocks };
  for (const [id, pair] of Object.entries(tx.blocks)) { if (pair[side] === null) delete blocks[id]; else blocks[id] = pair[side]; }
  return { nextId: doc.nextId, blocks, order: tx.order ? tx.order[side] : doc.order };
}
export function undo(h, doc) {
  const tx = h.undo.pop(); if (!tx) return null;
  h.redo.push(tx); h.broken = true;
  return { doc: applyTx(doc, tx, 0), cursor: tx.cursorBefore };
}
export function redo(h, doc) {
  const tx = h.redo.pop(); if (!tx) return null;
  h.undo.push(tx); h.broken = true;
  return { doc: applyTx(doc, tx, 1), cursor: tx.cursorAfter };
}
