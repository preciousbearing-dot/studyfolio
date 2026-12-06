/* Finding things in a block and rebuilding it without changing the old version (copy on write along one path). */
import { slotNames } from './registry.js';
export const refKey = r => r === 'root' ? 'root' : r.owner + ':' + r.slot;
export const sameRef = (a, b) => refKey(a) === refKey(b);

export function getRow(root, ref) {
  if (ref === 'root') return root;
  const f = findNode(root, ref.owner);
  return f ? f.node[ref.slot] : undefined;
}
export function findNode(row, id, ref = 'root') {
  for (let i = 0; i < row.length; i++) {
    const n = row[i];
    if (n.id === id) return { node: n, ref, idx: i };
    for (const s of slotNames(n)) {
      const r = findNode(n[s], id, { owner: n.id, slot: s });
      if (r) return r;
    }
  }
  return null;
}
function chainTo(row, ref) {
  if (ref === 'root') return [];
  const go = (r, acc) => {
    for (const n of r) for (const s of slotNames(n)) {
      const next = acc.concat([{ id: n.id, slot: s }]);
      if (n.id === ref.owner && s === ref.slot) return next;
      const f = go(n[s], next);
      if (f) return f;
    }
    return null;
  };
  return go(row, []);
}
/* returns a new root row where the row at `ref` is replaced by fn(oldRow); everything off the path is shared */
export function editRow(root, ref, fn) {
  const chain = chainTo(root, ref);
  if (!chain) throw new Error('row not found: ' + refKey(ref));
  const go = (row, i) => {
    if (i === chain.length) return fn(row);
    const { id, slot } = chain[i];
    const k = row.findIndex(n => n.id === id);
    const n = row[k];
    const out = row.slice();
    out[k] = { ...n, [slot]: go(n[slot], i + 1) };
    return out;
  };
  return go(root, 0);
}
/* all slot rows in reading order (depth first, slots in cursor order) */
export function slotRefs(row, out = []) {
  for (const n of row) for (const s of slotNames(n)) {
    out.push({ owner: n.id, slot: s });
    slotRefs(n[s], out);
  }
  return out;
}
export function allNodes(row, out = []) {
  for (const n of row) { out.push(n); for (const s of slotNames(n)) allNodes(n[s], out); }
  return out;
}
export const countNodes = row => allNodes(row).length;
