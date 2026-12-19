/* Whole-note commands: move, delete, duplicate, style. Each is one undo step. */
import { idMaker, withBlock, withoutBlock, freeCursor, cursorAt } from './doc.js';
import { slotNames } from './registry.js';

export const TOP = 96, ROW = 32, MIN_X = 68, MAX_X = 560, PAGE_H = 1408;   /* the 600-wide page (render.js) */
/* a page starts 1408 long and grows by whole lines when writing reaches its foot (spec PAGE-08, D-10), up to this ceiling
   (about four pages): a runaway push or insert stops here instead of growing without end */
export const PAGE_MAX = PAGE_H * 4;
const LAST_Y = PAGE_MAX - ROW;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function moveBlock(doc, cursor, id, x, y) {
  const b = doc.blocks[id]; if (!b) return null;
  const ny = clamp(Math.round(y), 4, LAST_Y), nx = clamp(Math.round(x), ny < TOP ? 8 : MIN_X, MAX_X);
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
  const row = b.row.map(cl), nb = { ...b, id: ids.b(), row, y: clamp(b.y + 2 * ROW, 4, LAST_Y) };
  delete nb.legacy;
  const order = []; for (const x of doc.order) { order.push(x); if (x === id) order.push(nb.id); }
  const d = { nextId: ids.next(), blocks: { ...doc.blocks, [nb.id]: nb }, order };
  return { doc: d, cursor: cursorAt(nb.id, 'root', row, row.length) };
}

/* A note's look: a box round it, a line under it, a highlighter colour behind it, and the colour of its ink.
   Only these names are ever stored (they become CSS classes, never raw colours), so a file cannot bring anything else in. */
export const HIGHLIGHTS = ['yellow', 'green', 'pink', 'blue'];
export const INKS = ['blue', 'black', 'red', 'green'];   /* blue is the page's own ink and is stored as no colour */
export function cleanLook(l) {
  if (!l || typeof l !== 'object') return null;
  const o = {};
  if (l.box === true) o.box = true;
  if (l.under === true) o.under = true;
  if (HIGHLIGHTS.includes(l.hl)) o.hl = l.hl;
  if (INKS.includes(l.ink) && l.ink !== 'blue') o.ink = l.ink;
  return Object.keys(o).length ? o : null;
}
/* patch: { box?: bool, under?: bool, hl?: colour | null, ink?: colour | null } */
export function styleBlock(doc, cursor, id, patch) {
  const b = doc.blocks[id]; if (!b) return null;
  const look = cleanLook({ ...(b.look || {}), ...patch });
  if (JSON.stringify(look) === JSON.stringify(b.look || null)) return null;
  const nb = { ...b }; if (look) nb.look = look; else delete nb.look;
  return { doc: withBlock(doc, nb), cursor };
}

/* Wrapping a long line: the nodes of the note's top row from `at` on go to a new note at (x, y), or to the front of the
   note `into` (the line that already continues it). Spaces at the break are dropped; the moved nodes keep their ids, so a
   cursor among them follows them. The new note takes the first one's look. */
const isSpace = n => (n.type === 'char' && n.v === ' ') || n.type === 'space';
const holds = (n, id) => n.id === id || slotNames(n).some(s => n[s].some(m => holds(m, id)));
export function splitBlock(doc, cursor, id, at, x, y, into) {
  const b = doc.blocks[id]; if (!b || !(at > 0 && at < b.row.length)) return null;
  const head = b.row.slice(0, at), tail = b.row.slice(at);
  while (head.length && isSpace(head[head.length - 1])) head.pop();
  while (tail.length && isSpace(tail[0])) tail.shift();
  if (!head.length || !tail.length) return null;
  const ids = idMaker(doc);
  let d = withBlock(doc, { ...b, row: head }), nid;
  const t = into && into !== id ? doc.blocks[into] : null;
  if (t) {
    nid = t.id;
    const last = tail[tail.length - 1], first = t.row[0];
    const gap = first && last.type === 'char' && last.mode === 'text' && first.type === 'char' && first.mode === 'text' && !isSpace(first)
      ? [{ id: ids.n(), type: 'char', v: ' ', mode: 'text' }] : [];
    d = withBlock(d, { ...t, row: [...tail, ...gap, ...t.row] }, ids.next());
  } else {
    nid = ids.b();
    const nb = { id: nid, x: clamp(Math.round(x), MIN_X, MAX_X), y: clamp(Math.round(y), TOP, LAST_Y), row: tail };
    if (b.look) nb.look = { ...b.look };
    nb.cont = true;                                  /* made by wrapping: a later wrap may join it */
    const order = []; for (const o of d.order) { order.push(o); if (o === id) order.push(nid); }
    d = { nextId: ids.next(), blocks: { ...d.blocks, [nid]: nb }, order };
  }
  /* the cursor: still in the first line, or among the moved nodes */
  let c = cursor;
  if (cursor && cursor.block === id) {
    const moved = cursor.row === 'root' ? cursor.after !== null && b.row.findIndex(n => n.id === cursor.after) >= at
      : tail.some(n => holds(n, cursor.row.owner));
    if (moved) {
      const row = d.blocks[nid].row;
      if (cursor.row === 'root') {
        const after = row.some(n => n.id === cursor.after) ? cursor.after : null;
        c = cursorAt(nid, 'root', row, after === null ? 0 : row.findIndex(n => n.id === after) + 1);
      } else c = { ...cursor, block: nid };
    } else if (cursor.row === 'root' && cursor.after !== null && !head.some(n => n.id === cursor.after)) {
      c = cursorAt(id, 'root', head, head.length);          /* it stood after a space that was dropped */
    }
  }
  return { doc: d, cursor: c };
}
