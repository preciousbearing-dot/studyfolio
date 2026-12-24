/* One line of maths drawn as the notebook writes it, for the formula sheet and the lessons */
import { createRenderer } from '../engine/render.js';
import { createDoc, freeCursor } from '../engine/doc.js';
import { pasteNodes } from '../engine/clip.js';
import { nodes } from '../engine/formulas.js';

/* a long line cut in two before a +, − or = outside every bracket, as near the middle as can be */
function halves(t) { let d = 0, best = -1; for (let i = 1; i < t.length - 1; i++) { if ('({['.includes(t[i])) d++; else if (')}]'.includes(t[i])) d--; else if (!d && /[+=≈−-]/.test(t[i]) && !/[\^_/×÷=≈+−(-]/.test(t.slice(0, i).trimEnd().slice(-1)) && Math.abs(i - t.length / 2) < Math.abs(best - t.length / 2)) best = i; } return best > 0 && Math.abs(best - t.length / 2) < t.length / 3 ? [t.slice(0, best).trimEnd(), t.slice(best)] : null; }

/* one line of maths, drawn into its place at size fs, smaller only when it is wider than the sheet */
export function show(host, t, fs, maxW) {
  host.textContent = ''; const p = document.createElement('div'); p.className = 'eng cx-eng'; host.appendChild(p); const R = createRenderer(p); R.caret.remove(); const got = pasteNodes(createDoc(), freeCursor(0, 0), null, nodes(t)); if (!got) { host.textContent = t; return; }
  const size = f => { p.style.fontSize = f + 'px'; p.style.transform = ''; R.invalidate(); R.render(got.doc, freeCursor(0, 0), null); R.caret.remove(); const b = p.querySelector('.blk'), k = R.scale(), o = p.getBoundingClientRect(), r = b.getBoundingClientRect(); return { l: (r.left - o.left) / k, t: (r.top - o.top) / k, w: r.width / k, h: r.height / k }; };
  let q = size(fs); const two = fs * maxW / q.w < 14 && halves(t);   /* it would be too small to read: it goes on under itself */
  if (two) { host.textContent = ''; let w = 0, h = 0; two.forEach((s, i) => { const e = document.createElement('span'), in_ = i ? 18 : 0; e.style.cssText = `display:block;position:relative;margin-left:${in_}px`; host.appendChild(e); show(e, s, fs, maxW - in_); w = Math.max(w, in_ + parseFloat(e.style.width)); h += parseFloat(e.style.height); }); host.style.width = Math.ceil(w) + 'px'; host.style.height = Math.ceil(h) + 'px'; host.dataset.drawn = '1'; return; }
  if (q.w > maxW) q = size(fs * maxW / q.w * .985);
  const z = Math.min(1, maxW / q.w);   /* the engine writes no smaller than 17: what is still too wide is shrunk as drawn */
  host.style.width = Math.ceil(q.w * z) + 'px'; host.style.height = Math.ceil(q.h * z) + 'px'; p.style.transform = `scale(${z}) translate(${-q.l}px,${-q.t}px)`; host.dataset.drawn = '1';
}
