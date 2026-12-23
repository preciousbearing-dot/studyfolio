/* Whole-note commands: move, delete, duplicate, style. Each is one undo step. */
import { idMaker, withBlock, withoutBlock, freeCursor, cursorAt } from './doc.js';
import { slotNames, INK_NAMES } from './registry.js';
import { locate, ownerOf } from './doc.js';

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
  const nb = { ...b, x: nx, y: ny }; delete nb.cont; delete nb.sp;   /* a wrapped line moved by hand is a note of its own now */
  return { doc: withBlock(doc, nb), cursor };
}
export function deleteBlock(doc, cursor, id) {
  const b = doc.blocks[id]; if (!b) return null;
  const c = cursor && cursor.block === id ? freeCursor(b.x, b.y) : cursor;
  return { doc: withoutBlock(doc, id), cursor: c };
}
export function duplicateBlock(doc, cursor, id, down = 2 * ROW) {
  const b = doc.blocks[id]; if (!b) return null;
  const ids = idMaker(doc);
  const cl = n => { const o = { ...n, id: ids.n() }; for (const s of slotNames(n)) o[s] = n[s].map(cl); return o; };
  const row = b.row.map(cl), nb = { ...b, id: ids.b(), row, y: clamp(b.y + down, 4, LAST_Y) };
  delete nb.legacy;
  const order = []; for (const x of doc.order) { order.push(x); if (x === id) order.push(nb.id); }
  const d = { nextId: ids.next(), blocks: { ...doc.blocks, [nb.id]: nb }, order };
  return { doc: d, cursor: cursorAt(nb.id, 'root', row, row.length) };
}

/* A note's look: a box round it, a line under it, a highlighter colour behind it, and the colour of its ink. The box and
   the underline may have a colour of their own (boxInk, underInk; spec NOTE-15); without one they follow the writing.
   Only these names are ever stored (they become CSS classes, never raw colours), so a file cannot bring anything else in. */
export const HIGHLIGHTS = ['yellow', 'green', 'pink', 'blue'];
export const INKS = INK_NAMES;   /* blue is the page's own ink and is stored as no colour (but a box or underline may be blue) */
export function cleanLook(l) {
  if (!l || typeof l !== 'object') return null;
  const o = {};
  if (l.box === true) o.box = true;
  if (l.under === true) o.under = true;
  if (HIGHLIGHTS.includes(l.hl)) o.hl = l.hl;
  if (INKS.includes(l.ink) && l.ink !== 'blue') o.ink = l.ink;
  if (o.box && INKS.includes(l.boxInk)) o.boxInk = l.boxInk;
  if (o.under && INKS.includes(l.underInk)) o.underInk = l.underInk;
  return Object.keys(o).length ? o : null;
}
/* patch: { box?: bool, under?: bool, hl?: colour | null, ink?: colour | null, boxInk?: colour, underInk?: colour } */
export function styleBlock(doc, cursor, id, patch) {
  const b = doc.blocks[id]; if (!b) return null;
  const look = cleanLook({ ...(b.look || {}), ...patch });
  if (JSON.stringify(look) === JSON.stringify(b.look || null)) return null;
  const nb = { ...b }; if (look) nb.look = look; else delete nb.look;
  return { doc: withBlock(doc, nb), cursor };
}
/* the colour a part of a note shows: 'writing' (its own ink), 'box' or 'under' (null when it has none) */
export function markInk(b, part) {
  const l = (b && b.look) || {}, w = l.ink || 'blue';
  if (part === 'writing') return w;
  if (part === 'box') return l.box ? l.boxInk || w : null;
  if (part === 'under') return l.under ? l.underInk || w : null;
  return null;
}
/* the ink written at a cursor: what the thing before it shows (a character, or a structure it stands in), else the note's */
export function inkAt(doc, cursor) {
  const loc = locate(doc, cursor); if (!loc) return null;
  let ink = markInk(loc.block, 'writing');
  const chain = []; let ref = loc.ref;
  while (ref !== 'root') { const f = ownerOf(loc.block, ref); if (!f) break; chain.unshift(f.node); ref = f.ref; }
  for (const n of chain) if (n.ink) ink = n.ink;
  const before = loc.idx > 0 ? loc.row[loc.idx - 1] : null;
  return before && before.ink ? before.ink : ink;
}
/* every node of a row without an ink of its own (shared where nothing changes) */
function plain(row) {
  let out = null;
  row.forEach((n, i) => {
    let m = n;
    if (n.ink !== undefined) { m = { ...n }; delete m.ink; }
    for (const s of slotNames(n)) { const r = plain(n[s]); if (r !== n[s]) { if (m === n) m = { ...n }; m[s] = r; } }
    if (m !== n) { out = out || row.slice(); out[i] = m; }
  });
  return out || row;
}
/* Recolour one part of a note (spec NOTE-16): 'writing' makes all its writing one ink; 'box' or 'under' changes only that
   line. Changing one part never changes another: a box or underline that followed the writing keeps the colour it showed.
   One undo step; null when the part is missing or already that colour. */
export function recolourBlock(doc, cursor, id, part, colour) {
  const b = doc.blocks[id]; if (!b || !INKS.includes(colour)) return null;
  const l = b.look || {};
  if (part === 'writing') {
    const row = plain(b.row);
    if (row === b.row && markInk(b, 'writing') === colour) return null;
    const patch = { ink: colour };
    if (l.box && !l.boxInk) patch.boxInk = markInk(b, 'box');
    if (l.under && !l.underInk) patch.underInk = markInk(b, 'under');
    const look = cleanLook({ ...l, ...patch }), nb = { ...b, row };
    if (look) nb.look = look; else delete nb.look;
    return { doc: withBlock(doc, nb), cursor };
  }
  if (part !== 'box' && part !== 'under') return null;
  const now = markInk(b, part);
  if (!now || now === colour) return null;
  return styleBlock(doc, cursor, id, { [part === 'box' ? 'boxInk' : 'underInk']: colour });
}

/* Wrapping a long line: the nodes of the note's top row from `at` on go to a new note at (x, y), or to the front of the
   note `into` (the line that already continues it). Spaces at the break are dropped; the moved nodes keep their ids, so a
   cursor among them follows them. The new note takes the first one's look. */
const isSpace = n => (n.type === 'char' && n.v === ' ') || n.type === 'space';
/* A wrapped line remembers whether its break dropped a space (sp: true) or fell inside a word or number (sp: false), so
   when the pieces meet again (more is pushed onto it, or it is joined back) a space comes back only where one was taken
   (B-23: a space used to be put between any two text characters, so a number typed with the ABC keys came apart as
   "9 9 9"). A wrapped line from before 0.8.2 has no sp: then words get their space back and digits do not. */
const word = n => n && n.type === 'char' && n.mode === 'text' && !isSpace(n);
const digit = n => n && n.type === 'char' && /^[0-9]$/.test(n.v);
const spaceBack = (cont, last, first) => cont.sp === true || (cont.sp === undefined && word(last) && word(first) && !(digit(last) && digit(first)));
const SPACE = id => ({ id, type: 'char', v: ' ', mode: 'text' });
const holds = (n, id) => n.id === id || slotNames(n).some(s => n[s].some(m => holds(m, id)));
export function splitBlock(doc, cursor, id, at, x, y, into) {
  const b = doc.blocks[id]; if (!b || !(at > 0 && at < b.row.length)) return null;
  const head = b.row.slice(0, at), tail = b.row.slice(at), n0 = head.length + tail.length;
  while (head.length && isSpace(head[head.length - 1])) head.pop();
  while (tail.length && isSpace(tail[0])) tail.shift();
  const dropped = head.length + tail.length < n0;          /* the break took a space */
  if (!head.length || !tail.length) return null;
  const ids = idMaker(doc);
  let d = withBlock(doc, { ...b, row: head }), nid;
  const t = into && into !== id ? doc.blocks[into] : null;
  if (t) {
    nid = t.id;
    /* the tail goes in front of the wrapped line: where they meet was the old break, and the new break is now its start */
    const gap = t.row.length && spaceBack(t, tail[tail.length - 1], t.row[0]) && !isSpace(t.row[0]) ? [SPACE(ids.n())] : [];
    d = withBlock(d, { ...t, row: [...tail, ...gap, ...t.row], sp: dropped }, ids.next());
  } else {
    nid = ids.b();
    const nb = { id: nid, x: clamp(Math.round(x), MIN_X, MAX_X), y: clamp(Math.round(y), TOP, LAST_Y), row: tail };
    if (b.look) nb.look = { ...b.look };
    if (b.ask) nb.ask = true;                        /* a question's own line stays the question's (exercise.js) */
    nb.cont = true; nb.sp = dropped;                 /* made by wrapping: a later wrap may join it */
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

/* The opposite of a split: the note `from` (a wrapped line) is taken back onto the end of note `id`. Words get their space
   back (the break dropped it); maths joins as it was. The nodes keep their ids, so a cursor among them follows them. */
export function joinBlock(doc, cursor, id, from) {
  const b = doc.blocks[id], f = doc.blocks[from];
  if (!b || !f || id === from) return null;
  const last = b.row[b.row.length - 1], first = f.row[0];
  const ids = idMaker(doc);
  const gap = last && first && !isSpace(last) && !isSpace(first) && spaceBack(f, last, first) ? [SPACE(ids.n())] : [];
  const row = [...b.row, ...gap, ...f.row];
  let d = withBlock(doc, { ...b, row, ...(f.from ? { from: [...(b.from || []), ...f.from] } : {}) }, ids.next());
  d = withoutBlock(d, from);
  let c = cursor;
  if (cursor && cursor.block === from) {
    if (cursor.row === 'root') {
      const i = cursor.after === null ? b.row.length + gap.length : row.findIndex(n => n.id === cursor.after) + 1;
      c = cursorAt(id, 'root', row, i);
    } else c = { ...cursor, block: id };
  }
  return { doc: d, cursor: c };
}
