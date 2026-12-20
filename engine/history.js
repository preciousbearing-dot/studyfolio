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
/* several steps taken as one (the page's re-wrap when it opens or its look changes, spec EDGE-28, TYPE-07): every entry
   from index `from` on becomes one entry, so one Undo takes all of it back. A note changed and changed back drops out. */
export function squash(h, from, kind) {
  if (from < 0 || h.undo.length <= from) return false;
  const parts = h.undo.splice(from), first = parts[0], last = parts[parts.length - 1];
  const tx = { blocks: {}, order: null, cursorBefore: first.cursorBefore, cursorAfter: last.cursorAfter, kind: kind || first.kind, t: last.t };
  for (const p of parts) {
    for (const id of Object.keys(p.blocks)) tx.blocks[id] = tx.blocks[id] ? [tx.blocks[id][0], p.blocks[id][1]] : p.blocks[id];
    if (p.order) tx.order = tx.order ? [tx.order[0], p.order[1]] : p.order;
  }
  for (const id of Object.keys(tx.blocks)) if (tx.blocks[id][0] === tx.blocks[id][1]) delete tx.blocks[id];
  if (tx.order && JSON.stringify(tx.order[0]) === JSON.stringify(tx.order[1])) tx.order = null;
  if (Object.keys(tx.blocks).length || tx.order) h.undo.push(tx);
  h.redo.length = 0; h.broken = true;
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
