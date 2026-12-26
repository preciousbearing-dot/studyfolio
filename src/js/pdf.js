/* A notebook as a PDF, or on paper (0.41.0; from the plan of 17 December). The pages are drawn again by the notebook's own renderer, always on white paper
   with the light inks, laid on sheets of A4, and handed to Android's own print screen, where he chooses Save as PDF or a printer. A long page goes on
   on the next sheet; it is cut between two lines, never through a note. InkHand is drawn as strokes, so it is sharp at any size.
   Loaded when first asked for. DATA.pdf = { lines: 0 without the lines of the notebook } */
import { createRenderer } from '../engine/render.js';
import { freeCursor } from '../engine/doc.js';
import { markInk } from '../engine/blocks.js';
import * as NUM from '../engine/numbering.js';
import { still } from './inkpen.js';

const W = 600, FULL = 848, FOOT = 32, OVER = 12, SLIP = 10, ROOM = FULL - FOOT - 2 * OVER, K = 793.7 / W, MOST = 80, Files = nativePlugin('StudyFolioFiles');
const el = (c, h = '') => { const e = document.createElement('div'); e.className = c; e.innerHTML = h; return e; };
const written = p => !!(p && p.order && p.order.length);
let busy = false;

/* where a page is cut: boxes are [top, bottom] of its notes, in the page's own pixels; → [[from, height], ...] */
export function cuts(boxes, first = ROOM, room = ROOM) {
  const end = Math.max(1, ...boxes.map(b => b[1])) + 6, out = []; let y = 0;
  while (out.length < 40) {
    const a = out.length ? room : first; if (end <= y + a) { out.push([y, a]); break; }
    let c = 96 + Math.floor((y + a - 96) / 32) * 32; const low = y + a * 0.4;
    while (c > low && boxes.some(b => b[0] < c - SLIP && b[1] > c + SLIP)) c -= 32;
    if (c <= low) c = 96 + Math.floor((y + a - 96) / 32) * 32;      /* one note taller than a sheet has to be cut somewhere */
    out.push([y, c - y]); y = c;
  }
  return out;
}

function draw(host, b, i) {
  const at = sheetOf(b, i), doc = b.pages[i], pg = el(`pgcopy eng paper ${DATA.pdf && DATA.pdf.lines === 0 ? 'plain' : at.paper}`, `<div class="pdate">Date: ${esc((b.dates || [])[i] || '')}</div>${headMarks(at)}`);
  host.appendChild(pg); const R = createRenderer(pg); R.caret.remove(); R.render(doc, freeCursor(-50, -50), null);
  const lab = NUM.labels(doc, null), rows = new Map(); for (const id of lab.keys()) { const n = doc.blocks[id]; if (n && !rows.has(n.y)) rows.set(n.y, { y: n.y, text: lab.get(id), ink: markInk(n, 'writing'), cls: '' }); } if (rows.size) R.nums([...rows.values()]);
  const top = pg.getBoundingClientRect(), k = top.width / W || 1; still(pg, k);
  const boxes = [...pg.querySelectorAll('.blk')].map(e => { const r = e.getBoundingClientRect(); return [(r.top - top.top) / k, (r.bottom - top.top) / k]; });
  return { pg, boxes, q: at.q || '' };
}

/* o: { id, from, to } counted from 0; → what to tell him, '' when all went well */
export async function make(o) {
  const b = DATA.books.find(x => x.id === o.id); if (!b || busy) return '';
  const list = b.pages.map((p, i) => i).filter(i => i >= (o.from ?? 0) && i <= (o.to ?? 1e9) && written(b.pages[i])).slice(0, MOST + 1);
  if (!list.length) return 'There is no writing on these pages yet.'; if (list.length > MOST) return `At most ${MOST} pages at once. Choose fewer.`;
  busy = true; const root = document.documentElement, dark = root.hasAttribute('data-pdark'), say = el('printing', '<i></i><p role="status">Making the PDF…</p>'), host = el(''); host.id = 'print';
  try {
    if (!document.querySelector('link[href="css/print.css"]')) await new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/print.css'; l.onload = l.onerror = ok; document.head.appendChild(l); });
    document.body.append(host, say); root.setAttribute('data-print', '');
    for (const [n, v] of [['--hand', S.hand + ",'StudyFolio Signs',cursive"], ['--hw', S.hand + ",'KaTeX_Math','KaTeX_Main',cursive"], ['--fs', DATA.fs + 'px']]) host.style.setProperty(n, v);
    root.removeAttribute('data-pdark');       /* the light inks; he sees only the card that says what is going on */
    const lab = el('prw'); host.appendChild(lab); draw(lab, b, list[0]); await document.fonts.ready; lab.innerHTML = '';     /* the first drawing only asks for its letters */
    for (let n = 0; n < list.length; n++) {
      const i = list[n], { pg, boxes, q } = draw(lab, b, i); let used = 0, qc = null;
      if (q) { qc = el('prq', window.QCARD ? QCARD.words(q) : esc(q)); lab.appendChild(qc); used = Math.min(ROOM * 0.6, qc.offsetHeight); qc.remove(); }
      const all = cuts(boxes, ROOM - used);
      all.forEach(([y, h], j) => {
        const s = el('prs'), w = el('prw'), c = el('prc'), copy = j < all.length - 1 ? pg.cloneNode(true) : pg, up = j ? OVER : 0; copy.style.top = up - y + 'px'; copy.style.height = y + h + 40 + 'px';
        /* a sheet shows a little past its cuts, for the tail of a g; what belongs to the other sheet is not on it */
        const mine = (a, z) => a < y + h - SLIP && z > y + SLIP; [...copy.querySelectorAll('.blk')].forEach((e, n) => { if (!mine(...boxes[n])) e.remove(); }); copy.querySelectorAll('.mnum').forEach(e => { const a = +e.dataset.y; if (!mine(a, a + 32)) e.remove(); });
        copy.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); c.style.height = up + h + (j < all.length - 1 ? OVER : 0) + 'px'; c.appendChild(copy); if (qc && !j) w.appendChild(qc); w.append(c, el('prf', `<span>${esc(b.title)}</span><span>Page ${i + 1}${all.length > 1 ? `, ${j + 1} of ${all.length}` : ''}</span>`)); s.appendChild(w); host.appendChild(s);
      });
      if (n % 3 === 2) { say.lastChild.textContent = `Making the PDF: ${n + 1} of ${list.length} pages`; await new Promise(r => setTimeout(r)); }
    }
    lab.remove(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const name = `${b.title} (StudyFolio)`.replace(/[\\/:*?"<>|]+/g, ' ');
    if (window.__pdf) await window.__pdf(); else if (Files && Files.print) await Files.print({ name }); else { const t = document.title; document.title = name; window.print(); document.title = t; }
    return '';
  } catch (e) { console.warn('pdf', e); return 'The PDF could not be made. Close the app, open it and try again.'; }
  finally { host.remove(); say.remove(); root.removeAttribute('data-print'); if (window.SHELL) SHELL.applyTheme(); if (dark) root.setAttribute('data-pdark', ''); busy = false; }
}
window.PDFS = { make, cuts, K };
