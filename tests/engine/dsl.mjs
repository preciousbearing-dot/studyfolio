/* Test helpers: type keys as text, and show a document as a short string so expectations are easy to read.
   F[num,den] stacked fraction, S[..] slanted, M[whole,num,den] mixed, R[rad] or R[index,rad] root, (..) brackets,
   x^(..) power, x_(..) subscript, □ empty base, · space, ‸ the cursor. */
import { createEditor } from '../../engine/editor.js';
import { slotNames } from '../../engine/registry.js';
import { locate } from '../../engine/doc.js';

export function fmtRow(row, cur, ref) {
  let out = '';
  const mark = (i) => (cur && cur.ref === ref && cur.idx === i) ? '‸' : '';
  const sameRef = (a, b) => a === b || (a !== 'root' && b !== 'root' && a.owner === b.owner && a.slot === b.slot);
  const m = i => (cur && sameRef(cur.ref, ref) && cur.idx === i) ? '‸' : '';
  row.forEach((n, i) => { out += m(i) + fmtNode(n, cur); });
  return out + m(row.length);
}
export function fmtNode(n, cur) {
  const sub = s => fmtRow(n[s], cur, { owner: n.id, slot: s });
  let s;
  switch (n.type) {
    case 'char': s = n.v; break;
    case 'space': s = '·'; break;
    case 'gap': s = '□'; break;
    case 'tex': s = '<' + n.src + '>'; break;
    case 'frac': s = (n.form === 'slanted' ? 'S[' : 'F[') + sub('num') + ',' + sub('den') + ']'; break;
    case 'mixed': s = 'M[' + sub('whole') + ',' + sub('num') + ',' + sub('den') + ']'; break;
    case 'root': s = 'R[' + (n.index ? sub('index') + ',' : '') + sub('rad') + ']'; break;
    case 'paren': s = '(' + sub('body') + ')'; break;
    default: s = '?';
  }
  if (n.sup !== undefined) s += '^(' + sub('sup') + ')';
  if (n.sub !== undefined) s += '_(' + sub('sub') + ')';
  return s;
}
export function show(ed, blockId) {
  const d = ed.ed.doc, id = blockId || d.order[0];
  if (!id) return '(no block)';
  const loc = locate(d, ed.ed.cursor);
  const cur = loc && loc.block.id === id ? { ref: loc.ref, idx: loc.idx } : null;
  return fmtRow(d.blocks[id].row, cur, 'root');
}
const MOVES = { '▶': 'right', '◀': 'left', '▲': 'up', '▼': 'down' };
const STRUCT = { '[frac]': 'frac', '[slanted]': 'slanted', '[mixed]': 'mixed', '[root]': 'root', '[nroot]': 'nroot', '[paren]': 'paren' };
export function keys(ed, text, o = {}) {
  let mode = 'math';
  for (const t of text.split(/\s+/).filter(Boolean)) {
    if (MOVES[t]) ed.move(MOVES[t]);
    else if (STRUCT[t]) ed.structure(STRUCT[t]);
    else if (t === '⌫') ed.backspace();
    else if (t === '⌦') ed.del();
    else if (t === '^') ed.script('sup');
    else if (t === '_') ed.script('sub');
    else if (t === 'undo') ed.undo();
    else if (t === 'redo') ed.redo();
    else if (t === 'tab:ABC') mode = 'text';
    else if (t === 'tab:Basic') mode = 'math';
    else if (t === 'space') ed.type(' ', mode);
    else if (t.length === 1) ed.type(t, mode);
    else throw new Error('unknown key ' + t);
    if (o.tick) o.tick();
  }
  return ed;
}
let clock = 0;
/* now() moves on 10 seconds per call so typing groups never merge unless a test wants them to */
export const fresh = (opts = {}) => createEditor({ now: () => (clock += opts.step ?? 10000), ...opts });
export const run = (text, opts) => { const e = fresh(opts); keys(e, text); return e; };

let failed = 0, passed = 0;
export const check = (name, cond, extra) => { if (cond) { passed++; console.log('ok  ', name); } else { failed++; console.log('FAIL', name, extra === undefined ? '' : '-> ' + extra); } };
export const eq = (name, got, want) => check(name, got === want, `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
export const finish = () => { console.log(failed ? `FAILED ${failed} (passed ${passed})` : `ALL PASSED ${passed}`); process.exit(failed ? 1 : 0); };
