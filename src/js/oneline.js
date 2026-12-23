/* One line of maths drawn as the notebook writes it, for the formula sheet and the lessons */
import { createRenderer } from '../engine/render.js';
import { createDoc, freeCursor } from '../engine/doc.js';
import { pasteNodes } from '../engine/clip.js';
import { nodes } from '../engine/formulas.js';

/* one line of maths, drawn into its place at size fs, smaller only when it is wider than the sheet */
export function show(host, t, fs, maxW) {
  host.textContent = ''; const p = document.createElement('div'); p.className = 'eng cx-eng'; host.appendChild(p); const R = createRenderer(p); R.caret.remove(); const got = pasteNodes(createDoc(), freeCursor(0, 0), null, nodes(t)); if (!got) { host.textContent = t; return; }
  const size = f => { p.style.fontSize = f + 'px'; p.style.transform = ''; R.invalidate(); R.render(got.doc, freeCursor(0, 0), null); R.caret.remove(); const b = p.querySelector('.blk'), k = R.scale(), o = p.getBoundingClientRect(), r = b.getBoundingClientRect(); return { l: (r.left - o.left) / k, t: (r.top - o.top) / k, w: r.width / k, h: r.height / k }; };
  let q = size(fs); if (q.w > maxW) q = size(fs * maxW / q.w * .985);
  const z = Math.min(1, maxW / q.w);   /* the engine writes no smaller than 17: what is still too wide is shrunk as drawn */
  host.style.width = Math.ceil(q.w * z) + 'px'; host.style.height = Math.ceil(q.h * z) + 'px'; p.style.transform = `scale(${z}) translate(${-q.l}px,${-q.t}px)`; host.dataset.drawn = '1';
}
