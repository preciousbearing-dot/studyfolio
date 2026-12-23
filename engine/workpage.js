/* The page as pieces of working, for Check (engine/working.js): lines one under another are a piece; a side by side column, or a new
   question, is a piece of its own. Where it is not plain that a new piece begins (a number in the margin, a line left empty) the line is
   only joined to the one above when it follows from it, so a new question is never called a slip.
     pieces(doc) → [{ lines: [{ ids, row, x, y }], soft: Set of places }]      checkPiece(piece, o) → a verdict for each of its lines */
import { pageLines } from './pagesum.js';
import { check, steps } from './working.js';

const ROW = 32, TALL = new Set(['frac', 'mixed', 'matrix', 'cases', 'bigop', 'integral', 'binom']);
const tall = r => r.some(n => TALL.has(n.type) || Object.values(n).some(v => Array.isArray(v) && v.length && typeof v[0] === 'object' && tall(v)));
const ink = r => r.filter(n => n.type !== 'space'), starts = r => { const n = ink(r)[0]; return !!n && n.type === 'char' && '=≈'.includes(n.v); };
export function pieces(doc) {
  const out = [];
  for (const l of pageLines(doc)) {
    if (!ink(l.row).length || l.ids.some(id => doc.blocks[id].ask)) continue; if (l.row.some(n => n.type === 'figure' || n.type === 'table')) continue;
    const b = doc.blocks[l.ids[0]], cont = starts(l.row); let best = null, far = Infinity;
    for (const p of out) { const a = p.lines[p.lines.length - 1]; if (a.y >= l.y) continue; const d = Math.abs(l.x - a.x), side = l.x - a.x; if (d > 130 && !(cont && side > 0 && side <= 330)) continue; const w = d + (l.y - a.y) / 8; if (w < far) { far = w; best = p; } }
    if (!best) { out.push({ lines: [l], soft: new Set() }); continue; }
    const a = best.lines[best.lines.length - 1], end = doc.blocks[a.ids[a.ids.length - 1]].y, gap = (l.y - end) / ROW, room = tall(a.row) || tall(l.row) ? 3 : 2;
    if (b.num || gap >= room) best.soft.add(best.lines.length); best.lines.push(l);
  }
  return out;
}
export const stepPiece = (p, o = {}) => steps(p.lines.map(l => l.row), { ...o, soft: p.soft });
export const checkPiece = (p, o = {}) => check(p.lines.map(l => l.row), { ...o, soft: p.soft });
