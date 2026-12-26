/* A figure's drawing on the page (spec tools.md FIG-01, LAB-02): engine/figlay.js says where everything stands, this makes the
   lines (SVG) and the labels. A label is built like any row of writing (.row, .pr, .c), so the writing styles and InkHand take it
   as they take a note. st: how it is being worked on, or null: { part, draft, view, fig, mark }. */
import { known, solve, workedOut, base } from './figure.js';
import { layout, frameOf, RULE } from './figlay.js';
import { write } from './describe.js';
import { drawGraph } from './graphdraw.js';
import { drawVenn } from './venndraw.js';
import { drawNline } from './nlinedraw.js';
import { drawChart } from './chartdraw.js';
import { drawSolid } from './soliddraw.js';

/* the figures that are not shapes, each with its own drawing */
const OWN = { graph: drawGraph, venn: drawVenn, nline: drawNline, chart: drawChart, solid: drawSolid };

const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
const n2 = x => (Math.round(x * 100) / 100).toString(), P = p => n2(p[0]) + ' ' + n2(p[1]), RAD = Math.PI / 180;

function row(l, id, kids) {
  const r = el('span', 'row'); r.appendChild(el('i', 'pr')); let i = 0; const own = o => (o.setAttribute('data-id', `${id}_${l.id}_${i++}`), o);
  const text = (t, to) => { for (const ch of t) { if (ch === ' ') { const s = el('span', 'fsp'); s.textContent = '\u00a0'; to.appendChild(s); } else { const c = own(el('span', 'c')); c.textContent = ch === '-' ? '−' : ch; to.appendChild(c); } } };
  if (l.nodes) { if (!l.exact) text('≈ ', r); for (const n of l.nodes) { const e = kids(n); own(e); e.querySelectorAll('[data-id]').forEach(own); r.appendChild(e); } text(l.unit || '', r); } else text(l.text, r);
  return r;
}
/* a stroke as he made it: the same line under his finger (src/js/drawing.js) and on the page */
export const strokePath = q => 'M' + q.map(P).join('L');
const keyOf = l => (l.nodes ? JSON.stringify([l.exact, l.unit, l.nodes]) : l.text) + (l.kind === 'word' ? '|w' : '');
/* the labels' sizes in this writing style, measured once: { w, h, up: how far the writing's line is below the label's top } */
const SIZES = new Map();
function measurer(fg, tools, k, style, fs) {
  let host = null; const sizes = l => {
    const key = style + '|' + keyOf(l); let m = SIZES.get(key); if (m) return m;
    if (!host) { host = el('span', 'fl fm'); host.style.fontSize = fs + 'px'; fg.appendChild(host); }
    host.classList.toggle('fw2', l.kind === 'word'); host.textContent = ''; const r = row(l, 'm', tools.node); host.appendChild(r); if (l.nodes) tools.settle(host);
    const b = host.getBoundingClientRect(), y = r.querySelector('.pr').getBoundingClientRect().top; let up = (y - b.top) / k, down = (b.bottom - y) / k;
    /* a plain label is its letters, from the top of a capital to the foot of a comma, not the whole height of the font */
    if (!l.nodes || !l.nodes.some(n => n.type !== 'char')) { up = fs * (l.kind === 'word' ? 0.62 : 0.76); down = fs * (l.kind === 'word' ? 0.14 : 0.2); }
    m = { w: Math.max(4, b.width / k), h: up + down, up }; if (SIZES.size > 2000) SIZES.clear(); if (!document.fonts || document.fonts.status !== 'loading') SIZES.set(key, m); return m;   /* a size taken before the writing's font is there is not kept */
  };
  return { sizes, done() { if (host) host.remove(); } };
}

/* fg: the figure's element; o: { k: screen px a page unit, room: the width it may have, low: the least size of a label, st, tools } */
export function drawFigure(fg, node, o) {
  if (node.fig && Object.hasOwn(OWN, node.fig.kind)) return OWN[node.fig.kind](fg, node, o, row);
  const st = o.st || null, f = (st && st.fig) || node.fig; fg.textContent = ''; fg.classList.toggle('open', !!st);
  if (!known(f)) { fg.style.cssText = `width:${Math.min(280, o.room)}px;height:58px;vertical-align:${n2(RULE - 58)}px`; fg.classList.add('fg-new'); const t = el('span', 'fnew'); t.textContent = 'Update StudyFolio to see this figure.'; fg.appendChild(t); fg.setAttribute('role', 'img'); fg.setAttribute('aria-label', t.textContent); fg._g = null; return; }
  const cs = getComputedStyle(fg), fs = Math.max(parseFloat(cs.fontSize) || 18, o.low || 18.4), fr = frameOf(f, o.room);
  fg.style.cssText = `width:${fr.w}px;height:${fr.h}px;vertical-align:${n2(RULE - fr.h)}px`; fg.setAttribute('role', 'img'); fg.setAttribute('aria-label', write(f));
  const s = solve(f, { last: st ? st.part : undefined }), rest = f.rest ? workedOut(f, s) : null, M = measurer(fg, o.tools, o.k, cs.fontFamily + '|' + n2(fs), fs);
  const g = layout(f, s, { fs, room: o.room, size: l => { const m = M.sizes(l), pad = st && l.id === st.part && (l.kind === 'val' || l.kind === 'ask' || l.kind === 'name') ? 10 : 0; return [Math.max(m.w, l.kind === 'ask' ? 14 : 0) + pad, m.h + pad * 0.6]; }, sel: st ? st.part || null : null, quad: st ? st.quad : '', draft: st ? st.draft : null, rest, view: st ? st.view : null });
  const x = [], line = (d, cls) => x.push(`<path class="${cls}" d="${d}"/>`), sel = st && st.part;
  if (sel) { const h = g.hits.find(q => q.id === sel); if (h && h.a) line(`M${P(h.a)}L${P(h.b)}`, 'f-sel'); else if (h) x.push(`<circle class="f-seld" cx="${n2(h.v[0])}" cy="${n2(h.v[1])}" r="${n2(Math.min(30, h.r + 12))}"/>`); else if (g.pts[sel]) x.push(`<circle class="f-seld" cx="${n2(g.pts[sel][0])}" cy="${n2(g.pts[sel][1])}" r="14"/>`); }
  for (const q of g.strokes || []) line(strokePath(q), 'f-ink');
  for (const l of g.lines) line(`M${P(l.a)}L${P(l.b)}`, l.gap ? 'f-gap' : l.ghost ? 'f-ghost' : l.faint ? 'f-faint' : l.north ? 'f-north' : l.pole ? 'f-pole' : l.thin ? 'f-mk' : l.dash ? 'f-ln f-dash' : 'f-ln');
  for (const c of g.cons || []) { const k = (c.end ? 'f-cl' : 'f-con') + (c.fade ? ' f-out' : ''); if (c.a) line(`M${P(c.a)}L${P(c.b)}`, k); else if (Math.abs(c.turn) >= 359.9) x.push(`<circle class="${k}" cx="${n2(c.c[0])}" cy="${n2(c.c[1])}" r="${n2(c.r)}"/>`); else { const at = t => [c.c[0] + c.r * Math.cos(t * RAD), c.c[1] + c.r * Math.sin(t * RAD)]; line(`M${P(at(c.from))}A${n2(c.r)} ${n2(c.r)} 0 ${Math.abs(c.turn) > 180 ? 1 : 0} ${c.turn > 0 ? 1 : 0} ${P(at(c.from + c.turn))}`, k); } }
  if (g.bow) { const w = g.bow, d = `${n2(w.r)} ${n2(w.r)} 0 ${w.turn > 180 ? 1 : 0} 0 ${P(w.b)}`; line(`M${P(w.c)}L${P(w.a)}A${d}Z`, 'f-fill'); line(`M${P(w.a)}A${d}`, 'f-ln' + (w.dash ? ' f-dash' : '')); }
  for (const c of g.circles) x.push(`<circle class="f-ln${c.dash ? ' f-dash' : ''}" cx="${n2(c.c[0])}" cy="${n2(c.c[1])}" r="${n2(c.r)}"/>`);
  for (const a of g.arcs) { const at = t => [a.v[0] + a.r * Math.cos(t), a.v[1] + a.r * Math.sin(t)], to = a.from + a.turn * RAD; line(`M${P(at(a.from))}A${n2(a.r)} ${n2(a.r)} 0 ${Math.abs(a.turn) > 180 ? 1 : 0} ${a.turn > 0 ? 1 : 0} ${P(at(to))}`, 'f-mk'); }
  for (const q of g.squares.concat(g.arrows)) line('M' + q.map(P).join('L'), 'f-mk');
  for (const t of g.ticks) line(`M${n2(t[0])} ${n2(t[1])}L${n2(t[2])} ${n2(t[3])}`, 'f-mk');
  for (const d of g.dots) x.push(`<circle class="f-dot${d.fade ? ' f-out' : ''}" cx="${n2(d.p[0])}" cy="${n2(d.p[1])}" r="${d.con ? 1.7 : 2.4}"/>`);
  for (const l of g.labels) if (l.leader) line(`M${n2(l.leader[0])} ${n2(l.leader[1])}L${n2(l.leader[2])} ${n2(l.leader[3])}`, 'f-lead');
  if (st && !g.apart && f.kind !== 'poly' && f.kind !== 'ink') for (const id of base(f).pts) if (g.pts[id] && !(f.eye && /^p[34]$/.test(id))) x.push(`<circle class="f-hand" cx="${n2(g.pts[id][0])}" cy="${n2(g.pts[id][1])}" r="5.8"/>`);
  fg.insertAdjacentHTML('afterbegin', `<svg class="fs" width="${n2(fr.w)}" height="${n2(fr.h)}" viewBox="0 0 ${n2(fr.w)} ${n2(fr.h)}" aria-hidden="true">${x.join('')}</svg>`);
  const bad = new Set(s.err ? s.err.ids : []);
  for (const l of g.labels) {
    const m = M.sizes(l), on = sel && l.id === sel && ['val', 'ask', 'name'].includes(l.kind), e = el('span', 'fl' + (l.kind === 'rest' ? ' ink-worked' : l.kind === 'word' ? ' fw2' : l.kind === 'gap' ? ' fgap' : l.kind === 'ask' ? ' fask' : bad.has(l.id) && l.kind === 'val' ? ' fbad' : '') + (on ? ' fon' : ''));
    if (l.kind === 'rest') e.setAttribute('data-ink', 'worked'); e.dataset.l = l.id; e.dataset.kind = l.kind; e.appendChild(row(l, node.id, o.tools.node)); if (l.nodes) { fg.appendChild(e); e.style.fontSize = fs + 'px'; o.tools.settle(e); }
    e.style.cssText = `font-size:${n2(fs)}px;left:${n2(l.x - m.w / 2)}px;top:${n2(l.y - m.h / 2)}px`; e._up = m.up; e._box = l; fg.appendChild(e);
  }
  /* each stands with its line where the layout has it, whatever the font's own height */
  const top = fg.getBoundingClientRect().top; const got = [...fg.querySelectorAll(':scope > .fl:not(.fm)')].map(e => [e, (e.querySelector('.pr').getBoundingClientRect().top - top) / o.k]);
  for (const [e, y] of got) { const l = e._box; e.style.top = n2(parseFloat(e.style.top) + l.y - l.h / 2 + (l.h - M.sizes(l).h) / 2 + e._up - y) + 'px'; }
  if (sel) { const l = g.labels.find(q => q.id === sel && ['val', 'ask', 'name'].includes(q.kind)); if (l) fg.insertAdjacentHTML('beforeend', `<i class="fbox" style="left:${n2(l.x - l.w / 2)}px;top:${n2(l.y - l.h / 2)}px;width:${n2(l.w)}px;height:${n2(l.h)}px"></i>`); g.box = l || null; }
  M.done(); fg._g = g; fg._s = s; fg._f = f;
}
