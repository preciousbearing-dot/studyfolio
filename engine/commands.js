/* Edits. Each command takes (doc, cursor, selection, ...) and returns { doc, cursor } or null when nothing happens.
   A command always returns the new cursor itself; nothing is patched up afterwards. */
import { slotNames, SCRIPTS, LEAVES, canScript, capturable, OPERATORS, isStructure, BRACKET_PAIRS, MATRIX_OPEN, MATRIX_MAX, ACCENTS, BIGOPS, needSlots, isLetter, TABLE_ROWS, TABLE_COLS } from './registry.js';
import { figOk } from './figure.js';
import { getRow, findNode, editRow } from './rows.js';
import { idMaker, withBlock, withRow, withoutBlock, cursorAt, locate, isFree } from './doc.js';

const empty = n => slotNames(n).every(s => n[s].length === 0);
const scriptsOnly = n => LEAVES.includes(n.type);
const strip = n => { const c = { ...n }; for (const s of SCRIPTS) delete c[s]; return c; };

function newBlock(doc, ids, x, y, row) {
  const id = ids.b();
  return { id, x, y, row };
}
/* put `row` into the cursor's row of its block */
function setRow(doc, loc, fn) {
  const row = editRow(loc.block.row, loc.ref, fn);
  return withRow(doc, loc.block.id, row);
}
const fin = (doc, ids) => ({ ...doc, nextId: ids.next() });

/* ---- selection: a range inside one row, kept as ids so it survives edits ---- */
export function makeSelection(doc, a, b) {
  const la = locate(doc, a), lb = locate(doc, b);
  if (!la || !lb || la.block.id !== lb.block.id || JSON.stringify(la.ref) !== JSON.stringify(lb.ref)) return null;
  if (la.idx === lb.idx) return null;
  return { block: la.block.id, row: la.ref, a: la.idx > 0 ? la.row[la.idx - 1].id : null, b: lb.idx > 0 ? lb.row[lb.idx - 1].id : null };
}
export function selRange(doc, sel) {
  if (!sel) return null;
  const block = doc.blocks[sel.block]; if (!block) return null;
  const row = getRow(block.row, sel.row); if (!row) return null;
  const at = id => id === null ? 0 : row.findIndex(n => n.id === id) + 1;
  const i = at(sel.a), j = at(sel.b);
  if ((sel.a !== null && i === 0) || (sel.b !== null && j === 0)) return null;
  return { block, row, ref: sel.row, from: Math.min(i, j), to: Math.max(i, j) };
}
export function deleteSelection(doc, sel) {
  const r = selRange(doc, sel); if (!r) return null;
  const row = editRow(r.block.row, r.ref, x => x.slice(0, r.from).concat(x.slice(r.to)));
  const d = withRow(doc, r.block.id, row);
  return { doc: d, cursor: cursorAt(r.block.id, r.ref, getRow(row, r.ref), r.from) };
}

/* in a long division a space moves a number on by one place, so there may be more than one together */
const spaced = loc => { if (loc.ref === 'root') return false; const o = findNode(loc.block.row, loc.ref.owner); return o.node.type === 'table' && o.node.kind === 'longdiv'; };
/* ---- typing ---- */
export function insertChar(doc, cursor, sel, v, mode = 'math') {
  const ids = idMaker(doc);
  if (sel) { const d = deleteSelection(doc, sel); if (d) { doc = d.doc; cursor = d.cursor; } }
  const mk = () => (v === ' ' && mode === 'math') ? { id: ids.n(), type: 'space' } : { id: ids.n(), type: 'char', v, mode };
  if (isFree(cursor)) {
    const node = mk(), b = newBlock(doc, ids, cursor.x, cursor.y, [node]);
    const d = fin(withBlock(doc, b), ids);
    return { doc: d, cursor: cursorAt(b.id, 'root', b.row, 1) };
  }
  const loc = locate(doc, cursor); if (!loc) return null;
  const { row, idx } = loc;
  if (v === ' ' && mode === 'math' && idx > 0 && row[idx - 1].type === 'space' && !spaced(loc)) return null; /* spaces collapse */
  const node = mk();
  let newIdx = idx + 1;
  const next = row[idx];
  const d = setRow(doc, loc, r => {
    if (next && next.type === 'gap') { /* typing at an empty base fills it and keeps its scripts */
      const rep = { ...node }; for (const s of SCRIPTS) if (next[s] !== undefined) rep[s] = next[s];
      return r.slice(0, idx).concat([rep], r.slice(idx + 1));
    }
    return r.slice(0, idx).concat([node], r.slice(idx));
  });
  const nr = getRow(d.blocks[loc.block.id].row, loc.ref);
  return { doc: fin(d, ids), cursor: cursorAt(loc.block.id, loc.ref, nr, newIdx) };
}

/* ---- structures ---- */
export function insertStructure(doc, cursor, sel, kind, opts = {}) {
  const ids = idMaker(doc);
  const mixed = kind === 'mixed';
  const build = (cap) => {
    const id = ids.n();
    switch (kind) {
      case 'frac': return { node: { id, type: 'frac', form: 'stacked', num: cap, den: [] }, into: cap.length ? 'den' : 'num', end: false };
      case 'slanted': return { node: { id, type: 'frac', form: 'slanted', num: cap, den: [] }, into: cap.length ? 'den' : 'num', end: false };
      case 'mixed': return { node: { id, type: 'mixed', whole: cap, num: [], den: [] }, into: cap.length ? 'num' : 'whole', end: false };
      case 'root': return { node: { id, type: 'root', rad: cap }, into: 'rad', end: cap.length > 0 };
      case 'nroot': return { node: { id, type: 'root', index: [], rad: cap }, into: cap.length ? 'rad' : 'index', end: cap.length > 0 };
      case 'paren': { const [open, close] = opts.open && BRACKET_PAIRS[opts.open] === opts.close ? [opts.open, opts.close] : ['(', ')']; return { node: { id, type: 'paren', open, close, body: cap }, into: 'body', end: cap.length > 0 }; }
      /* a matrix (MATH-16): rows x cols empty cells, the cursor in the first; a selection goes into the first cell */
      case 'matrix': {
        const rows = Number.isInteger(opts.rows) && opts.rows >= 1 && opts.rows <= MATRIX_MAX ? opts.rows : 2;
        const cols = Number.isInteger(opts.cols) && opts.cols >= 1 && opts.cols <= MATRIX_MAX ? opts.cols : 2;
        const node = { id, type: 'matrix', rows, cols, open: MATRIX_OPEN[opts.open] ? opts.open : '(' };
        needSlots(node).forEach((c, i) => { node[c] = i === 0 ? cap : []; });
        return { node, into: 'm00', end: cap.length > 0 };
      }
      /* a mark over letters: the letters just before it go under it (AB, then the vector key: →AB) */
      case 'vec': case 'seg': case 'arc': return { node: { id, type: 'accent', mark: kind, body: cap }, into: 'body', end: cap.length > 0 };
      /* lim with its approaches slot under it; Σ and Π with a limit under and over (MATH-17) */
      case 'lim': case 'sum': case 'prod': {
        const node = { id, type: 'bigop', op: kind }; for (const x of BIGOPS[kind]) node[x] = [];
        return { node, into: 'under', end: false };
      }
      /* a working table (TAB-01): empty boxes, the cursor in the one the working starts with */
      case 'ladder': case 'longdiv': case 'grid': {
        const num = (v, d, most) => Number.isInteger(v) && v >= 1 && v <= most ? v : d;
        const rows = kind === 'ladder' ? 1 : kind === 'longdiv' ? 2 : num(opts.rows, 3, TABLE_ROWS.grid);
        const cols = kind === 'ladder' ? num(opts.cols, 2, TABLE_COLS - 1) + 1 : kind === 'longdiv' ? 2 : num(opts.cols, 3, TABLE_COLS);
        const node = { id, type: 'table', kind, rows, cols, least: rows };
        for (const s of needSlots(node)) node[s] = [];
        return { node, into: kind === 'ladder' ? 't001' : kind === 'longdiv' ? 't010' : 't000', end: false };
      }
      /* a figure (FIG-01): the cursor stands after it; what is typed goes to its lit part (nb2.js), not into the row */
      case 'figure': return { node: { id, type: 'figure', fig: opts.fig }, into: null, end: false };
      default: throw new Error('unknown structure ' + kind);
    }
  };
  if (kind === 'figure' && !figOk(opts.fig)) return null;
  if (isFree(cursor)) {
    const { node, into } = build([]);
    const b = newBlock(doc, ids, cursor.x, cursor.y, [node]);
    const d = fin(withBlock(doc, b), ids);
    return { doc: d, cursor: into ? cursorAt(b.id, { owner: node.id, slot: into }, [], 0) : cursorAt(b.id, 'root', b.row, 1) };
  }
  const loc = locate(doc, cursor); if (!loc) return null;
  let from = loc.idx, to = loc.idx, cap = [];
  const r = selRange(doc, sel);
  if (r && r.block.id === loc.block.id && JSON.stringify(r.ref) === JSON.stringify(loc.ref)) {
    from = r.from; to = r.to; cap = loc.row.slice(from, to);
  } else if ((kind === 'frac' || kind === 'slanted' || kind === 'mixed') && opts.capture !== false) {
    while (from > 0 && capturable(loc.row[from - 1], mixed)) from--;
    cap = loc.row.slice(from, to);
  } else if (ACCENTS.includes(kind) && opts.capture !== false) {
    const letter = n => n.type === 'char' && isLetter(n.v) && n.sup === undefined && n.sub === undefined;
    while (from > 0 && letter(loc.row[from - 1])) from--;
    cap = loc.row.slice(from, to);
  }
  const { node, into, end } = build(cap);
  const d = setRow(doc, loc, row => row.slice(0, from).concat([node], row.slice(to)));
  const block = d.blocks[loc.block.id];
  if (!into) return { doc: fin(d, ids), cursor: cursorAt(block.id, loc.ref, getRow(block.row, loc.ref), from + 1) };
  const slotRow = getRow(block.row, { owner: node.id, slot: into });
  return { doc: fin(d, ids), cursor: cursorAt(block.id, { owner: node.id, slot: into }, slotRow, end ? slotRow.length : 0) };
}

/* a figure changed (engine/figure.js gives a new one each time): the node keeps its id */
export function setFigure(doc, cursor, id, nodeId, fig) {
  const b = doc.blocks[id], i = b ? b.row.findIndex(n => n.id === nodeId && n.type === 'figure') : -1; if (i < 0 || !figOk(fig) || JSON.stringify(b.row[i].fig) === JSON.stringify(fig)) return null;
  const row = b.row.slice(); row[i] = { ...row[i], fig }; return { doc: withRow(doc, id, row), cursor };
}

/* ---- powers and subscripts ---- */
export function script(doc, cursor, sel, kind) {
  const ids = idMaker(doc);
  if (isFree(cursor)) {
    const gap = { id: ids.n(), type: 'gap', [kind]: [] };
    const b = newBlock(doc, ids, cursor.x, cursor.y, [gap]);
    return { doc: fin(withBlock(doc, b), ids), cursor: cursorAt(b.id, { owner: gap.id, slot: kind }, [], 0) };
  }
  const loc = locate(doc, cursor); if (!loc) return null;
  const { row, idx } = loc, prev = idx > 0 ? row[idx - 1] : null;
  if (canScript(prev)) {
    if (prev[kind] !== undefined) {
      const sr = prev[kind];
      return { doc, cursor: cursorAt(loc.block.id, { owner: prev.id, slot: kind }, sr, sr.length) };
    }
    const d = setRow(doc, loc, r => { const o = r.slice(); o[idx - 1] = { ...prev, [kind]: [] }; return o; });
    return { doc: d, cursor: cursorAt(loc.block.id, { owner: prev.id, slot: kind }, [], 0) };
  }
  const gap = { id: ids.n(), type: 'gap', [kind]: [] };
  const d = setRow(doc, loc, r => r.slice(0, idx).concat([gap], r.slice(idx)));
  return { doc: fin(d, ids), cursor: cursorAt(loc.block.id, { owner: gap.id, slot: kind }, [], 0) };
}

/* ---- backspace and delete ---- */
export function backspace(doc, cursor, sel) {
  if (sel) { const d = deleteSelection(doc, sel); if (d) return d; }
  const loc = locate(doc, cursor); if (!loc) return null;
  const { block, ref, row, idx } = loc;
  const bid = block.id;
  const deleteAt = (i, fn) => {
    const d = setRow(doc, loc, r => r.slice(0, i).concat(r.slice(i + 1)));
    return { doc: d, cursor: cursorAt(bid, ref, getRow(d.blocks[bid].row, ref), i) };
  };
  if (idx > 0) {
    const prev = row[idx - 1], names = slotNames(prev);
    if (names.length === 0) return deleteAt(idx - 1);
    if (empty(prev)) {
      if (scriptsOnly(prev) && prev.type !== 'gap') {
        const d = setRow(doc, loc, r => { const o = r.slice(); o[idx - 1] = strip(prev); return o; });
        return { doc: d, cursor: cursorAt(bid, ref, getRow(d.blocks[bid].row, ref), idx) };
      }
      return deleteAt(idx - 1);
    }
    const last = names[names.length - 1], lr = prev[last];
    return { doc, cursor: cursorAt(bid, { owner: prev.id, slot: last }, lr, lr.length) };
  }
  if (ref === 'root') return null;
  const o = findNode(block.row, ref.owner), names = slotNames(o.node), k = names.indexOf(ref.slot);
  const cur = o.node[ref.slot];
  /* an empty power or subscript is simply removed */
  if (SCRIPTS.includes(ref.slot) && cur.length === 0) {
    if (o.node.type === 'gap' && names.length === 1) {
      const d = withRow(doc, bid, editRow(block.row, o.ref, r => r.slice(0, o.idx).concat(r.slice(o.idx + 1))));
      return { doc: d, cursor: cursorAt(bid, o.ref, getRow(d.blocks[bid].row, o.ref), o.idx) };
    }
    const d = withRow(doc, bid, editRow(block.row, o.ref, r => { const x = r.slice(); const n = { ...o.node }; delete n[ref.slot]; x[o.idx] = n; return x; }));
    return { doc: d, cursor: cursorAt(bid, o.ref, getRow(d.blocks[bid].row, o.ref), o.idx + 1) };
  }
  if (k > 0) { const pn = names[k - 1], pr = o.node[pn]; return { doc, cursor: cursorAt(bid, { owner: o.node.id, slot: pn }, pr, pr.length) }; }
  if (!scriptsOnly(o.node) && empty(o.node)) {
    const d = withRow(doc, bid, editRow(block.row, o.ref, r => r.slice(0, o.idx).concat(r.slice(o.idx + 1))));
    return { doc: d, cursor: cursorAt(bid, o.ref, getRow(d.blocks[bid].row, o.ref), o.idx) };
  }
  return { doc, cursor: cursorAt(bid, o.ref, getRow(block.row, o.ref), o.idx) };
}

export function deleteForward(doc, cursor, sel) {
  if (sel) { const d = deleteSelection(doc, sel); if (d) return d; }
  const loc = locate(doc, cursor); if (!loc) return null;
  const { block, ref, row, idx } = loc, bid = block.id;
  if (idx < row.length) {
    const n = row[idx], names = slotNames(n);
    const remove = () => { const d = setRow(doc, loc, r => r.slice(0, idx).concat(r.slice(idx + 1))); return { doc: d, cursor: cursorAt(bid, ref, getRow(d.blocks[bid].row, ref), idx) }; };
    if (names.length === 0) return remove();
    if (empty(n)) {
      if (scriptsOnly(n) && n.type !== 'gap') {
        const d = setRow(doc, loc, r => { const o = r.slice(); o[idx] = strip(n); return o; });
        return { doc: d, cursor: cursorAt(bid, ref, getRow(d.blocks[bid].row, ref), idx) };
      }
      return remove();
    }
    return { doc, cursor: cursorAt(bid, { owner: n.id, slot: names[0] }, n[names[0]], 0) };
  }
  if (ref === 'root') return null;
  const o = findNode(block.row, ref.owner), names = slotNames(o.node), k = names.indexOf(ref.slot);
  if (k < names.length - 1) { const ns = names[k + 1]; return { doc, cursor: cursorAt(bid, { owner: o.node.id, slot: ns }, o.node[ns], 0) }; }
  return null;
}
