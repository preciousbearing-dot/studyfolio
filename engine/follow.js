/* Answers that know their sides (spec tools.md CALC-07). An answer the calculator put on the page is never changed by the app. The
   note it stands in keeps how it was made, in note.from, a list of
     { ids: the answer's nodes, sum: the sum, names: { AB: [figure's node, part, number, unit, power] }, deg, dp, exact, lead, sign }
   lead: 0 the answer stands alone; 1 with its own = or ≈ before it; 2 with ≈ only when it is rounded. sign: that sign's node.
   offer(doc, rec, calcRow, unitOf) says what the answer would be now, or null when there is nothing to offer: no side changed, the
   side or the answer is gone, he changed the answer himself, or the sum cannot be worked out. Nothing here draws or writes. */
import * as F from './figure.js';
import { cleanNodes } from './clip.js';
import { idMaker, cursorAt } from './doc.js';
import { slotNames } from './registry.js';

export const FROM_MAX = 12;
const NAME = /^∠?(?:\p{Lu}[′0-9]?){1,3}$/u, ID = /^n\d{1,9}$/, SUM_CHARS = 4000;
const str = x => JSON.stringify(x);
/* a stored list with every part checked; null when nothing in it can be used */
export function cleanFrom(l) {
  if (!Array.isArray(l)) return null; const out = [];
  for (const r of l.slice(0, FROM_MAX)) {
    if (!r || typeof r !== 'object' || !Array.isArray(r.ids) || !r.ids.length || r.ids.length > 200 || !r.ids.every(i => ID.test(i)) || !r.names || typeof r.names !== 'object' || Array.isArray(r.names)) continue;
    const names = {}; let ok = true; for (const [k, v] of Object.entries(r.names)) if (NAME.test(k) && Array.isArray(v) && ID.test(v[0]) && /^[a-z]\d{1,3}$/.test(v[1]) && Number.isFinite(v[2]) && (v.length === 3 || v.length === 5 && typeof v[3] === 'string' && v[3].length <= 8 && Number.isInteger(v[4]))) names[k] = v.slice(); else ok = false;
    const sum = str(r.sum || 0).length <= SUM_CHARS ? cleanNodes(r.sum) : null; if (!ok || !sum || !sum.length || !Object.keys(names).length) continue;
    out.push({ ids: r.ids.slice(), sum, names, deg: r.deg === 0 ? 0 : 1, dp: [2, 3, 4, 6].includes(r.dp) ? r.dp : 3, exact: r.exact === 1 ? 1 : 0, lead: [0, 1, 2].includes(r.lead) ? r.lead : 0, text: typeof r.text === 'string' && r.text.length <= SUM_CHARS ? r.text : '', ...(ID.test(r.sign) ? { sign: r.sign } : {}) });
  }
  return out.length ? out : null;
}
/* a side or an angle of a figure as a value: { n, x, w: worked out by the app, unit }, or null. calcRow reads what the app wrote */
export function valueOf(f, s, id, calcRow) {
  const p = F.partOf(f, id); if (!p || (p.t !== 'seg' && p.t !== 'ang') || s.err) return null;
  const val = f.val[id], t = val && val.t; if (t && !F.exactAt(f, id)) return null;
  const w = t ? null : F.workedOut(f, s)[id]; if (!t && !w) return null;
  /* what the app worked out is used in full, exact where it is, never the rounded figure on the label */
  const v = t ? F.exactAt(f, id) : w.exact ? calcRow(w.nodes).value : { n: w.n, x: null }; if (!v) return null;
  return { n: v.n, x: v.x, w, t, unit: p.t === 'seg' ? (t ? val.u : s.unit) || '' : '', ang: p.t === 'ang' };
}
export const asValue = (v, unitOf) => ({ n: v.n, x: v.x, ...(v.unit ? { u: unitOf(v.unit) } : {}), ...(v.ang ? { a: 1 } : {}) });
/* the short form kept in a record */
export const mark = v => (v.u ? [v.n, v.u.s, v.u.p] : [v.n]);
const sameMark = (a, b) => a.length === b.length && Math.abs(a[0] - b[0]) <= 1e-9 * Math.max(1, Math.abs(a[0])) && a[1] === b[1] && a[2] === b[2];
/* the figure with this node */
export function figureOf(doc, node) { for (const id of doc.order) for (const n of doc.blocks[id].row) if (n.type === 'figure') { if (n.id === node) return n.fig; } return null; }
const textOf = row => str(cleanNodes(row));
/* the ink an answer is written in is his to change */
const bare = row => row.map(n => { const m = { ...n }; delete m.ink; for (const s of slotNames(n)) m[s] = bare(n[s]); return m; });
export const wordsOf = row => textOf(bare(row));
/* where the answer stands now: { block, ref, row, i, n } with its nodes side by side as they were put, or null */
export function place(doc, rec, own) {
  const seek = (row, ref) => {
    const i = row.findIndex(n => n.id === rec.ids[0]);
    if (i >= 0) return rec.ids.every((id, k) => row[i + k] && row[i + k].id === id) ? { ref, row, i, n: rec.ids.length } : null;
    for (const n of row) for (const s of slotNames(n)) { const g = seek(n[s], { owner: n.id, slot: s }); if (g) return g; } return null;
  };
  for (const id of [own, ...doc.order.filter(o => o !== own)]) { const b = doc.blocks[id], g = b && seek(b.row, 'root'); if (!g) continue;
    /* a digit written against it makes another number of it */
    const near = n => !!n && n.type === 'char' && /^[\d.]$/.test(n.v), a = g.row[g.i], z = g.row[g.i + g.n - 1];
    if (near(g.row[g.i - 1]) && near(a) || near(g.row[g.i + g.n]) && near(z) || wordsOf(g.row.slice(g.i, g.i + g.n)) !== rec.text) return null;
    return { block: id, ...g }; }
  return null;
}
export function offer(doc, rec, own, calcRow, unitOf) {
  const at = place(doc, rec, own); if (!at) return null; const names = {}, now = {}, changed = [];
  for (const [k, [node, id, ...was]] of Object.entries(rec.names)) {
    const f = figureOf(doc, node); if (!f || !F.known(f)) return null; const v = valueOf(f, F.solve(f), id, calcRow); if (!v) return null;
    names[k] = asValue(v, unitOf); now[k] = [node, id, ...mark(names[k])]; if (sameMark(was, now[k].slice(2))) continue;
    const p = F.partOf(f, id), one = p.t === 'ang' && F.parts(f).filter(x => x.t === 'ang' && x.of[1] === p.of[1]).length === 1;
    changed.push({ name: p.t === 'ang' ? '∠' + (one ? F.nameOf(f, p.of[1]) : F.wordOf(f, id)) : F.wordOf(f, id), v, end: v.ang ? '°' : v.unit ? ' ' + v.unit : '' });
  }
  if (!changed.length) return null;
  const r = calcRow(rec.sum, { deg: rec.deg === 1, dp: rec.dp, ans: null, names }); if (r.error !== undefined) return null;
  const exact = rec.exact && r.exact, nodes = cleanNodes(exact ? r.exact : r.approx); if (!nodes || !nodes.length) return null;
  if (textOf(nodes) === rec.text) return null;
  return { at, nodes, rounded: !exact && !r.same, changed, names: now };
}
/* the answer as offered, written in its place: { doc, cursor }. One step; whatever stands round it stays */
export function update(doc, cursor, own, rec, o) {
  const ids = idMaker(doc), at = o.at, ink = at.row[at.i].ink, fresh = row => row.map(n => { const m = { ...n, id: ids.n() }; for (const s of slotNames(n)) m[s] = fresh(n[s]); return m; });
  const add = fresh(o.nodes).map(n => (ink ? { ...n, ink } : n)), sign = o.rounded ? '≈' : '='; let row = at.row.slice(), next = { ...rec, ids: add.map(n => n.id), names: o.names, text: textOf(o.nodes) }, si = rec.sign ? row.findIndex(n => n.id === rec.sign && n.type === 'char' && '=≈'.includes(n.v)) : -1;
  const old = cursor && cursor.block === at.block && str(cursor.row) === str(at.ref) ? (cursor.after === null ? 0 : row.findIndex(n => n.id === cursor.after) + 1) : -1, gone = new Set(at.row.slice(at.i, at.i + at.n).map(n => n.id)); let i = at.i, c = cursor;
  row.splice(i, at.n, ...add); let shift = 0;
  if (si >= 0) { if (rec.lead === 2 && !o.rounded) { row.splice(si, 1); shift = -1; delete next.sign; } else row[si] = { ...row[si], v: sign }; }
  else if (rec.lead === 2 && o.rounded && !rec.sign) { const s = { type: 'char', v: '≈', mode: 'math', id: ids.n(), ...(ink ? { ink } : {}) }; row.splice(i, 0, s); shift = 1; next.sign = s.id; }
  const put = (r, ref) => { if (ref === 'root') return row; return r.map(n => { let m = n; for (const s of slotNames(n)) { const q = n.id === ref.owner && s === ref.slot ? row : put(n[s], ref); if (q !== n[s] && str(q) !== str(n[s])) { if (m === n) m = { ...n }; m[s] = q; } } return m; }); };
  const b = doc.blocks[at.block], blocks = { ...doc.blocks, [at.block]: { ...b, row: put(b.row, at.ref) } };
  blocks[own] = { ...blocks[own], from: (blocks[own].from || []).map(r => (r === rec ? next : r)) };
  /* a wrapped sign may stand at the end of the line before */
  if (rec.sign && si < 0) for (const id of doc.order) { const q = blocks[id].row, k = q.findIndex(n => n.id === rec.sign); if (k >= 0 && '=≈'.includes(q[k].v)) { const r = q.slice(); r[k] = { ...r[k], v: sign }; blocks[id] = { ...blocks[id], row: r }; } }
  const inside = r => r.some(n => n.id === (cursor.row || {}).owner || slotNames(n).some(s => inside(n[s])));
  const end = i + add.length + shift;
  if (old >= 0) c = cursorAt(at.block, at.ref, row, old <= i ? Math.max(0, Math.min(old, row.length)) + (old === i && shift < 0 ? -1 : 0) : old <= i + at.n ? end : old - at.n + add.length + shift);
  else if (cursor && cursor.block === at.block && cursor.row !== 'root' && inside(at.row.filter(n => gone.has(n.id)))) c = cursorAt(at.block, at.ref, row, end);
  return { doc: { ...doc, blocks, nextId: ids.next() }, cursor: c };
}
/* he keeps the answer as it is: how it was made is forgotten, so it is not offered again */
export function forget(doc, cursor, own, rec) { const b = { ...doc.blocks[own] }, l = (b.from || []).filter(r => r !== rec); if (l.length) b.from = l; else delete b.from; return { doc: { ...doc, blocks: { ...doc.blocks, [own]: b } }, cursor }; }
/* a new record on a note; the oldest goes when there are too many */
export function remember(doc, id, rec) { const b = doc.blocks[id]; return b ? { ...doc, blocks: { ...doc.blocks, [id]: { ...b, from: [...(b.from || []), rec].slice(-FROM_MAX) } } } : doc; }
