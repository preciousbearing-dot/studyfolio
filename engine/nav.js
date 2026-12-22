/* Arrow keys. Generated from the registry: the cursor goes from slot to slot and can never stop between them. */
import { slotNames } from './registry.js';
import { getRow, findNode } from './rows.js';
import { cursorAt, locate } from './doc.js';
import { boxBeside } from './table.js';

const at = (block, ref, idx) => cursorAt(block.id, ref, getRow(block.row, ref), idx);
const slotStart = (block, owner, slot) => at(block, { owner, slot }, 0);
const slotEnd = (block, owner, slot) => at(block, { owner, slot }, getRow(block.row, { owner, slot }).length);

export function moveRight(block, ref, idx, row) {
  if (idx < row.length) {
    const n = row[idx], names = slotNames(n);
    return names.length ? slotStart(block, n.id, names[0]) : at(block, ref, idx + 1);
  }
  if (ref === 'root') return null;
  const o = findNode(block.row, ref.owner), names = slotNames(o.node), k = names.indexOf(ref.slot);
  return k < names.length - 1 ? slotStart(block, o.node.id, names[k + 1]) : at(block, o.ref, o.idx + 1);
}
export function moveLeft(block, ref, idx, row) {
  if (idx > 0) {
    const n = row[idx - 1], names = slotNames(n);
    return names.length ? slotEnd(block, n.id, names[names.length - 1]) : at(block, ref, idx - 1);
  }
  if (ref === 'root') return null;
  const o = findNode(block.row, ref.owner), names = slotNames(o.node), k = names.indexOf(ref.slot);
  return k > 0 ? slotEnd(block, o.node.id, names[k - 1]) : at(block, o.ref, o.idx);
}
/* Up and down: a script above or below the node next to the cursor, or the other slot of a fraction. */
function vertical(block, ref, idx, row, dir) {
  const script = dir < 0 ? 'sup' : 'sub';
  const prev = idx > 0 ? row[idx - 1] : null, next = idx < row.length ? row[idx] : null;
  if (prev && prev[script] !== undefined) return slotEnd(block, prev.id, script);
  if (next && next[script] !== undefined) return slotStart(block, next.id, script);
  if (ref === 'root') return null;
  const o = findNode(block.row, ref.owner), t = o.node.type, s = ref.slot;
  const clamp = (slot) => { const r = getRow(block.row, { owner: o.node.id, slot }); return at(block, { owner: o.node.id, slot }, Math.min(idx, r.length)); };
  if ((t === 'frac' || t === 'mixed') && dir > 0 && s === 'num' && o.node.den !== undefined) return clamp('den');
  if ((t === 'frac' || t === 'mixed') && dir < 0 && s === 'den' && o.node.num !== undefined) return clamp('num');
  if (s === 'sup' && dir > 0) return o.node.sub !== undefined ? clamp('sub') : at(block, o.ref, o.idx + 1);
  if (s === 'sub' && dir < 0) return o.node.sup !== undefined ? clamp('sup') : at(block, o.ref, o.idx + 1);
  return null;
}
/* returns a new cursor, or null when the move leaves the note (the page cursor takes over then) */
export function move(doc, cursor, dir) {
  const loc = locate(doc, cursor);
  if (!loc) return null;
  const { block, ref, idx, row } = loc;
  if (dir === 'right') return moveRight(block, ref, idx, row);
  if (dir === 'left') return moveLeft(block, ref, idx, row);
  const d = dir === 'up' ? -1 : 1;
  return vertical(block, ref, idx, row, d) || boxBeside(doc, cursor, d);
}
/* Next line in a matrix cell (spec KEY-10): the same column of the next row, and after the last row out of the matrix.
   null when the cursor is not in a matrix cell (next line then does what it always does) */
export function matrixDown(doc, cursor) {
  const loc = locate(doc, cursor); if (!loc || loc.ref === 'root') return null;
  const o = findNode(loc.block.row, loc.ref.owner);
  if (!o || o.node.type !== 'matrix' || !/^m\d\d$/.test(loc.ref.slot)) return null;
  const r = +loc.ref.slot[1], c = +loc.ref.slot[2];
  if (r + 1 < o.node.rows) return slotStart(loc.block, o.node.id, 'm' + (r + 1) + c);
  return at(loc.block, o.ref, o.idx + 1);
}
