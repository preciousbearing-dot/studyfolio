/* Validation and invariants. Used on load, in the tests, and after every step of the random tests. */
import { CONSTRUCTS, SCRIPTS, LEAVES, INK_NAMES, BRACKET_PAIRS, slotNames, needSlots, maySlots, fieldsOk } from './registry.js';
import { getRow, slotRefs, allNodes } from './rows.js';
import { locate } from './doc.js';

export function validateDoc(doc) {
  const p = [], seen = new Set();
  if (!doc || typeof doc !== 'object') return ['not a document'];
  if (!Number.isInteger(doc.nextId)) p.push('nextId');
  if (!Array.isArray(doc.order)) p.push('order');
  const ids = Object.keys(doc.blocks || {});
  if (JSON.stringify(ids.slice().sort()) !== JSON.stringify((doc.order || []).slice().sort())) p.push('order does not match blocks');
  const num = id => +String(id).slice(1);
  const note = id => { if (seen.has(id)) p.push('duplicate id ' + id); seen.add(id); if (!(num(id) < doc.nextId)) p.push('id ahead of counter ' + id); };
  const walk = (row, where) => {
    if (!Array.isArray(row)) { p.push('row is not a list at ' + where); return; }
    for (const n of row) {
      note(n.id);
      const c = CONSTRUCTS[n.type];
      if (!c && !LEAVES.includes(n.type)) { p.push('unknown type ' + n.type); continue; }
      if (n.type === 'char' && (typeof n.v !== 'string' || !['math', 'text'].includes(n.mode))) p.push('bad char ' + n.id);
      if (n.type === 'frac' && !['stacked', 'slanted'].includes(n.form)) p.push('bad form ' + n.id);
      if (c) {
        if (!fieldsOk(n)) { p.push('bad fields ' + n.id); continue; }
        for (const s of needSlots(n)) if (n[s] === undefined) p.push(n.type + ' ' + n.id + ' is missing slot ' + s);
        const may = new Set(maySlots(n));
        for (const s of c.slots) if (n[s] !== undefined && !may.has(s)) p.push(n.type + ' ' + n.id + ' has a slot it cannot have: ' + s);
      }
      if (n.ink !== undefined && !INK_NAMES.includes(n.ink)) p.push('bad ink ' + n.id);
      if (n.type === 'paren' && (n.open !== undefined || n.close !== undefined) && BRACKET_PAIRS[n.open ?? '('] !== (n.close ?? ')')) p.push('bad brackets ' + n.id);
      const allowed = new Set(['id', 'type', 'v', 'mode', 'form', 'open', 'close', 'src', 'ink', ...SCRIPTS, ...(c ? c.slots : []), ...(c && c.fields ? Object.keys(c.fields) : [])]);
      for (const k of Object.keys(n)) if (!allowed.has(k)) p.push('unknown field ' + k + ' on ' + n.id);
      for (const s of slotNames(n)) walk(n[s], n.id + '.' + s);
    }
  };
  for (const id of ids) { const b = doc.blocks[id]; note(id); if (b.id !== id) p.push('block id mismatch ' + id); walk(b.row, id); }
  return p;
}

/* The cursor must resolve exactly (no fallback), into a row that exists. */
export function checkCursor(doc, cursor) {
  if (!cursor || cursor.free) return [];
  const stats = { safetyNet: 0 };
  const loc = locate(doc, cursor, stats);
  return loc && !loc.fell && stats.safetyNet === 0 ? [] : ['cursor does not resolve: ' + JSON.stringify(cursor)];
}

/* Sweep the whole block with the arrow keys.
   1. Every slot is visited. 2. Each step goes only to a neighbour in the tree: into a child slot, to the next or previous slot
   of the same construct, or out to the parent row. So the cursor never stops "between" slots.
   3. Left undoes right: the left sweep is exactly the right sweep backwards. */
export function checkSweep(doc, blockId, move) {
  const b = doc.blocks[blockId]; if (!b) return [];
  const key = c => (c.row === 'root' ? 'root' : c.row.owner + ':' + c.row.slot) + '#' + c.hint;
  const rowKey = c => c.row === 'root' ? 'root' : c.row.owner + ':' + c.row.slot;
  const walk = (dir, start) => {
    let c = start; const seq = [c]; let guard = 0;
    for (;;) {
      const n = move(doc, c, dir); if (!n) break;
      c = n; seq.push(c);
      if (++guard > 20000) return null;
    }
    return seq;
  };
  const first = { block: blockId, row: 'root', after: null, hint: 0 };
  const R = walk('right', first);
  const p = [];
  if (!R) return ['right sweep did not end'];
  const last = R[R.length - 1];
  const L = walk('left', last);
  if (!L) return ['left sweep did not end'];
  const rk = R.map(key), lk = L.map(key).reverse();
  if (JSON.stringify(rk) !== JSON.stringify(lk)) p.push('left is not right backwards: ' + rk.join(' ') + ' vs ' + lk.join(' '));
  const seen = new Set(R.map(rowKey));
  for (const r of slotRefs(b.row)) if (!seen.has(r.owner + ':' + r.slot)) p.push('slot never visited ' + r.owner + ':' + r.slot);
  /* adjacency of consecutive rows */
  const owners = new Map(); /* node id -> row key of the row that holds it */
  const index = (row, k) => { for (const n of row) { owners.set(n.id, k); for (const s of slotNames(n)) index(n[s], n.id + ':' + s); } };
  index(b.row, 'root');
  let prevK = 'root';
  for (const c of R) {
    const k = rowKey(c); if (k === prevK) continue;
    const [po, ps] = prevK === 'root' ? [null, null] : prevK.split(':'), [no, ns] = k === 'root' ? [null, null] : k.split(':');
    const enter = no !== null && owners.get(no) === prevK;
    const sibling = no !== null && po !== null && no === po;
    const exit = po !== null && owners.get(po) === k;
    if (!(enter || sibling || exit)) p.push('jumped from ' + prevK + ' to ' + k);
    prevK = k;
  }
  return p;
}
export function checkAll(doc, cursor, move) {
  const p = validateDoc(doc).concat(checkCursor(doc, cursor));
  if (!p.length) for (const id of doc.order) p.push(...checkSweep(doc, id, move));
  return p;
}
