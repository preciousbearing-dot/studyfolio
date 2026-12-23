/* The editor: state plus history, and one entry point for every key. */
import { createDoc, cursorAt, freeCursor, isFree, locate, sameCursor } from './doc.js';
import * as C from './commands.js';
import * as CL from './clip.js';
import { move as navMove, matrixDown } from './nav.js';
import * as TB from './table.js';
import * as B from './blocks.js';
import * as LN from './lines.js';
import { setNums, cleanNum } from './numbering.js';
import { hopTarget, fakeCtx } from './page.js';
import { withoutBlock } from './doc.js';
import { createHistory, record, breakGroup, amend as hAmend, squash, undo as hUndo, redo as hRedo } from './history.js';

import { ownerOf } from './doc.js';
import { allNodes } from './rows.js';
import { slotNames } from './registry.js';
function depthOf(ed) {
  const loc = locate(ed.doc, ed.cursor); if (!loc) return 0;
  let d = 0, ref = loc.ref;
  while (ref !== 'root') { d++; const o = ownerOf(loc.block, ref); ref = o.ref; }
  return d;
}
export function createEditor(opts = {}) {
  const now = opts.now || (() => Date.now());
  const ed = {
    doc: opts.doc || createDoc(), cursor: freeCursor(opts.x ?? 34, opts.y ?? 96), sel: null,
    history: createHistory(opts.history), stats: { safetyNet: 0, edges: 0 }, notice: null,
    pen: B.cleanLook(opts.pen),   /* the look a new note starts with (its ink colour) */
    ink: null,                    /* an ink chosen for what is written next (the borrowed colour, spec NOTE-14, NOTE-18); null: follow what is there */
    num: null,                    /* a number waiting for its step (spec NUM-03, NUM-04): the next note written gets it */
  };
  let batchFrom = null;           /* inside batch(): where its steps start (a push-down then never folds into an older step) */
  /* a note that has become empty is removed in the same step (the cursor then stands free where it was) */
  function dropEmpty(prevDoc, res) {
    let { doc, cursor } = res;
    for (const id of Object.keys(doc.blocks)) {
      const b = doc.blocks[id];
      if (b.row.length === 0 && prevDoc.blocks[id] !== b) { doc = withoutBlock(doc, id); if (cursor && cursor.block === id) cursor = freeCursor(b.x, b.y); }
    }
    return doc === res.doc ? res : { doc, cursor };
  }
  /* a note written just now takes the pen's look (in the same undo step), and the chosen ink if there is one */
  function withPen(prevDoc, res) {
    let blocks = null;
    for (const id of res.doc.order) {
      const b = res.doc.blocks[id];
      if (!prevDoc.blocks[id] && !b.look) {
        const look = B.cleanLook({ ...(ed.pen || {}), ...(ed.ink ? { ink: ed.ink } : {}) });
        if (look) { blocks = blocks || { ...res.doc.blocks }; blocks[id] = { ...b, look }; }
      }
    }
    return blocks ? { doc: { ...res.doc, blocks }, cursor: res.cursor } : res;
  }
  /* the step waiting for its first character (its number already in the margin) is the note written now, in the same step */
  function withNum(prevDoc, res) {
    let blocks = null;
    for (const id of res.doc.order) {
      const b = res.doc.blocks[id];
      if (!prevDoc.blocks[id] && !b.num && !b.cont) { blocks = blocks || { ...res.doc.blocks }; blocks[id] = { ...b, num: { ...ed.num } }; }
    }
    return blocks ? { doc: { ...res.doc, blocks }, cursor: res.cursor } : res;
  }
  /* what was just written into a note that was already there takes the chosen ink, where it would otherwise show another
     (spec NOTE-18): only the new nodes, so nothing written before changes colour */
  function withInk(prevDoc, res) {
    let blocks = null;
    for (const id of res.doc.order) {
      const was = prevDoc.blocks[id], b = res.doc.blocks[id];
      if (!was || was === b) continue;
      const old = new Set(allNodes(was.row).map(n => n.id));
      const paint = (row, inherited) => {
        let out = null;
        row.forEach((n, i) => {
          let m = n;
          if (!old.has(n.id) && n.ink === undefined && inherited !== ed.ink) m = { ...n, ink: ed.ink };
          const own = m.ink || inherited;
          for (const s of slotNames(n)) { const r = paint(m[s], own); if (r !== m[s]) { if (m === n) m = { ...n }; m[s] = r; } }
          if (m !== n) { out = out || row.slice(); out[i] = m; }
        });
        return out || row;
      };
      const row = paint(b.row, B.markInk(b, 'writing'));
      if (row !== b.row) { blocks = blocks || { ...res.doc.blocks }; blocks[id] = { ...b, row }; }
    }
    return blocks ? { doc: { ...res.doc, blocks }, cursor: res.cursor } : res;
  }
  /* run a command; if it changed anything, record one history entry */
  function run(kind, fn) {
    const before = { doc: ed.doc, cursor: ed.cursor };
    let res = fn(ed.doc, ed.cursor, ed.sel);
    if (!res) return false;
    res = dropEmpty(before.doc, res);
    if (ed.pen || ed.ink) res = withPen(before.doc, res);
    if (ed.ink && (kind === 'type' || kind === 'struct')) res = withInk(before.doc, res);
    if (ed.num && (kind === 'type' || kind === 'struct')) res = withNum(before.doc, res);
    const blocks = {};
    for (const id of new Set([...Object.keys(before.doc.blocks), ...Object.keys(res.doc.blocks)])) {
      const a = before.doc.blocks[id] || null, b = res.doc.blocks[id] || null;
      if (a !== b) blocks[id] = [a, b];
    }
    const orderChanged = before.doc.order !== res.doc.order && JSON.stringify(before.doc.order) !== JSON.stringify(res.doc.order);
    if (Object.keys(blocks).length || orderChanged) {
      record(ed.history, { blocks, order: orderChanged ? [before.doc.order, res.doc.order] : null,
        cursorBefore: before.cursor, cursorAfter: res.cursor, kind, t: now() });
    } else breakGroup(ed.history);
    ed.doc = res.doc; ed.cursor = res.cursor; ed.sel = null;
    return true;
  }
  const api = {
    ed,
    type: (v, mode) => run('type', (d, c, s) => C.insertChar(d, c, s, v, mode)),
    structure(kind, opts) {
      const ok = run('struct', (d, c, s) => C.insertStructure(d, c, s, kind, opts));
      ed.notice = ok && depthOf(ed) > 4 ? 'deep' : null; /* soft limit: a notice, the key still works */
      return ok;
    },
    /* a figure's new shape. key: what is being typed or dragged; a run of the same (5, then 52) is one undo step (FIG-01) */
    figure(id, nodeId, fig, key) {
      const h = ed.history, last = h.undo[h.undo.length - 1], same = key && !h.broken && last && last.kind === 'fig' && last.key === key && last.blocks[id] && last.blocks[id][1] === ed.doc.blocks[id], from = h.undo.length;
      if (!run('fig', (d, c) => C.setFigure(d, c, id, nodeId, fig))) return false;
      if (same) squash(h, from - 1, 'fig'); const now2 = h.undo[h.undo.length - 1]; if (now2) now2.key = key || null; h.broken = false; return true;
    },
    script: kind => run('struct', (d, c, s) => C.script(d, c, s, kind)),
    backspace: () => run('bksp', C.backspace),
    del: () => run('del', C.deleteForward),
    /* arrows: no history entry, but they end a typing group */
    move(dir) {
      breakGroup(ed.history);
      const n = navMove(ed.doc, ed.cursor, dir);
      ed.sel = null;
      if (!n) { ed.stats.edges++; return false; } /* the page cursor takes over (a later phase) */
      ed.cursor = n; return true;
    },
    /* whole-note commands (one undo step each) */
    moveBlock: (id, x, y) => run('block', (d, c) => B.moveBlock(d, c, id, x, y)),
    deleteBlock: id => run('block', (d, c) => B.deleteBlock(d, c, id)),
    duplicateBlock: (id, down) => run('block', (d, c) => B.duplicateBlock(d, c, id, down)),
    styleBlock: (id, patch) => run('block', (d, c) => B.styleBlock(d, c, id, patch)),
    recolour: (id, part, colour) => run('block', (d, c) => B.recolourBlock(d, c, id, part, colour)),
    /* lines (spec LINE-03, LINE-04): one undo step each; false when nothing moves (or the line has writing) */
    insertLines: (top, n) => run('line', (d, c) => LN.insertLines(d, c, top, n)) && true,
    removeLine: (top, boxes) => run('line', (d, c) => LN.removeLine(d, c, top, boxes)) && true,
    splitBlock: (id, at, x, y, into) => run('wrap', (d, c) => B.splitBlock(d, c, id, at, x, y, into)),
    /* a wrapped line taken back into the line before it (re-wrapping, spec TYPE-07) */
    joinBlock: (id, from) => run('wrap', (d, c) => B.joinBlock(d, c, id, from)),
    /* everything fn does is one undo step (the history keeps every part until then, however many) */
    batch(kind, fn) {
      const h = ed.history, max = h.max, from = h.undo.length, outer = batchFrom; h.max = Infinity; batchFrom = from;
      try { fn(); } finally { batchFrom = outer; h.max = max; squash(h, from, kind); while (h.undo.length > max) h.undo.shift(); }
    },
    /* any other change of the page as one step (CALC-07): fn(doc, cursor) -> { doc, cursor } */
    change: fn => run('block', fn),
    setPen(look) { ed.pen = B.cleanLook(look); },
    /* numbering (spec NUM-03..10): the number the next note written takes, and numbers set or taken off as one step */
    setNum(n) { ed.num = n ? cleanNum(n) : null; },
    setNums: patch => run('num', (d, c) => setNums(d, c, patch)),
    setInk(c) { ed.ink = B.INKS.includes(c) ? c : null; },
    /* a change that follows from the last step (push-down): no step of its own, one Undo takes back both.
       fn(doc) returns the new document; only notes' places may change, the cursor stays. */
    amend(fn) {
      const nd = fn(ed.doc); if (!nd || nd === ed.doc) return false;
      const blocks = {};
      for (const id of Object.keys(nd.blocks)) if (nd.blocks[id] !== ed.doc.blocks[id]) blocks[id] = [ed.doc.blocks[id] || null, nd.blocks[id]];
      if (!Object.keys(blocks).length) return false;
      if (batchFrom !== null && ed.history.undo.length <= batchFrom || !hAmend(ed.history, blocks)) record(ed.history, { blocks, order: null, cursorBefore: ed.cursor, cursorAfter: ed.cursor, kind: 'block', t: now() });
      ed.doc = nd; return true;
    },
    /* an arrow key: inside the note first; at its edge (or on free space) the page cursor takes over */
    step(dir, ctx) {
      if (!isFree(ed.cursor) && api.move(dir)) return true;
      breakGroup(ed.history);
      const t = hopTarget(ed.doc, ed.cursor, dir, ctx || fakeCtx(ed.doc));
      ed.sel = null; if (!t) return false;
      ed.cursor = t; return true;
    },
    /* next line inside a matrix cell: the cell below, or out after the last row (KEY-10). false when not in a matrix */
    matrixDown() { const n = matrixDown(ed.doc, ed.cursor); if (!n) return false; breakGroup(ed.history); ed.cursor = n; ed.sel = null; return true; },
    /* next line inside a working table: the next box, growing the table when it has to (TAB-03, TAB-04). 'moved', 'out' when he
       is done with it (the cursor stays), or null when the cursor is not in a table */
    tableNext() {
      const n = TB.nextBox(ed.doc, ed.cursor); if (!n || n === 'out') return n;
      if (n.doc === ed.doc) { breakGroup(ed.history); ed.cursor = n.cursor; ed.sel = null; } else run('grow', () => n);
      return 'moved';
    },
    /* he left the note: a table in it gives up the empty rows it grew. No step of its own (a row that only came and went leaves
       no trace in Undo). The cursor, if it stood in one of them, goes to the end of the note */
    trimTables(id) {
      const d = TB.trimmed(ed.doc, id); if (!d) return false;
      const h = ed.history, last = h.undo[h.undo.length - 1], was = last && last.kind === 'grow' && !last.order && Object.keys(last.blocks).length === 1 && last.blocks[id] && last.blocks[id][0];
      if (was && JSON.stringify(was) === JSON.stringify(d.blocks[id])) { h.undo.pop(); breakGroup(h); ed.doc = { ...d, blocks: { ...d.blocks, [id]: was } }; }
      else api.amend(() => d);
      if (!isFree(ed.cursor) && ed.cursor.block === id) { const s = {}; s.safetyNet = 0; const loc = locate(ed.doc, ed.cursor, s); if (!loc || loc.fell || s.safetyNet) { const b = ed.doc.blocks[id]; ed.cursor = cursorAt(id, 'root', b.row, b.row.length); } }
      return true;
    },
    select(a, b) { ed.sel = C.makeSelection(ed.doc, a, b); return !!ed.sel; },
    /* selection and the clipboard (spec CUR-12..14, TYPE-10, TYPE-11) */
    selectSpan(a, b) { const s = CL.spanSelection(ed.doc, a, b); if (!s) return false; breakGroup(ed.history); ed.sel = s; return true; },
    selectWord(c) { const s = CL.wordAt(ed.doc, c || ed.cursor); if (!s) return false; breakGroup(ed.history); ed.sel = s; ed.cursor = CL.selEnds(ed.doc, s).end; return true; },
    selectNote(id) { const s = CL.selectAllOf(ed.doc, id); if (!s) return false; breakGroup(ed.history); ed.sel = s; ed.cursor = CL.selEnds(ed.doc, s).end; return true; },
    setSel(s) { ed.sel = s || null; },
    /* nodes in place of the selection, or at the cursor: one undo step */
    paste: nodes => run('paste', (d, c, s) => CL.pasteNodes(d, c, s, nodes)),
    /* the selection in one ink; the selection stays on the same nodes (CUR-14) */
    inkSel(ink) {
      const s = ed.sel; if (!s) return false;
      const b = ed.doc.blocks[s.block], ok = run('ink', (d, c) => CL.inkSelection(d, c, s, ink, B.markInk(b, 'writing')));
      ed.sel = s; return ok;
    },
    setCursor(c) { breakGroup(ed.history); ed.cursor = c; ed.sel = null; },
    undo() { const r = hUndo(ed.history, ed.doc); if (!r) return false; apply(r); return true; },
    redo() { const r = hRedo(ed.history, ed.doc); if (!r) return false; apply(r); return true; },
  };
  function apply(r) {
    ed.doc = r.doc; ed.cursor = r.cursor; ed.sel = null;
    if (!isFree(r.cursor)) { const loc = locate(ed.doc, r.cursor, ed.stats); void loc; }
  }
  return api;
}
