/* A solid's drawing on the page (spec tools.md DIA-06): engine/solidfig.js says where everything stands.
   st: how it is being worked on, or null: { part: the length lit, draft: what he is typing } */
import * as F from './solidfig.js';

const n2 = x => (Math.round(x * 100) / 100).toString(), P = p => n2(p[0]) + ' ' + n2(p[1]);
export function drawSolid(fg, node, o, row) {
  const st = o.st || null, f = node.fig, d = F.dims(f), sel = st && st.part, all = F.solved(f); fg.classList.toggle('open', !!st); fg.classList.remove('fg-new');
  fg.style.cssText = `width:${d.w}px;height:${d.h}px;vertical-align:${n2(F.RULE - d.h)}px`; fg.setAttribute('role', 'img'); fg.setAttribute('aria-label', F.write(f));
  const x = [], path = (p, c) => x.push(`<path class="${c}" d="${p}"/>`); for (const [p, s] of d.faces) path(p, 's-f' + s); for (const p of d.dash) path(p, 's-hid'); for (const p of d.thin) path(p, 'f-mk'); for (const p of d.line) path(p, 'f-ln');
  if (d.marks[sel]) path(`M${P(d.marks[sel].a)}L${P(d.marks[sel].b)}`, 'f-sel');
  const labels = []; for (const id in d.marks) { const t = st && id === sel && typeof st.draft === 'string' ? st.draft : f.v[id]; let l = null; if (t) l = { kind: 'val', text: id === sel && st && typeof st.draft === 'string' ? t : F.labelOf(f, id) }; else if (f.rest && all.v[id]) { const a = F.answer(all.v[id]), short = a.exact && JSON.stringify(a.exact).length < 420; l = { kind: 'rest', nodes: short ? a.exact : a.near, exact: !!short, unit: f.u ? ' ' + f.u : '' }; } else if (st) l = { kind: 'ask', text: F.letterOf(f.is, id) };
    if (l) { if (l.kind === 'val' && /√/.test(l.text)) { l.nodes = F.nodesOf(l.text.split(' ')[0]); l.exact = true; l.unit = l.text.includes(' ') ? ' ' + l.text.split(' ')[1] : ''; } labels.push({ id, ...l, m: d.marks[id] }); } }
  fg.textContent = ''; fg.insertAdjacentHTML('afterbegin', `<svg class="fs" width="${d.w}" height="${d.h}" viewBox="0 0 ${d.w} ${d.h}" aria-hidden="true">${x.join('')}</svg>`);
  const fs = Math.min(20, Math.max(parseFloat(getComputedStyle(fg).fontSize) || 18, o.low || 18.4)), es = labels.map(l => { const e = document.createElement('span'); e.className = 'fl s-lab' + (l.id === sel ? ' fon' : '') + (l.kind === 'rest' ? ' ink-worked' : l.kind === 'ask' ? ' fask' : ''); if (l.kind === 'rest') e.setAttribute('data-ink', 'worked'); e.dataset.l = l.id; e.dataset.kind = l.kind; e.style.cssText = `left:0;top:0;font-size:${n2(fs)}px`; e.appendChild(row(l, node.id, o.tools.node)); fg.appendChild(e); if (l.nodes && o.tools.settle) o.tools.settle(e); return e; });
  const at = fg.getBoundingClientRect(), got = es.map(e => [e.getBoundingClientRect(), e.querySelector('.pr').getBoundingClientRect().top]), boxes = {}, bars = [];
  es.forEach((e, i) => { const { m, id } = labels[i], [r, y] = got[i], w = r.width / o.k, up = Math.min(17, (y - r.top) / o.k), away = m.out && w > m.out.room ? m.out : null, p = away ? [away.x, away.y] : m.at, n = away ? away.n : m.n, px = Math.max(w / 2 + 1, Math.min(d.w - w / 2 - 1, p[0] + n[0] * (7 + w / 2))), py = p[1] + n[1] * (n[1] > .5 ? 14 : 12);
    if (away && away.bar) { const bx = Math.max(px + w / 2 + 6, away.x), [t, u] = away.bar; bars.push(`<path class="f-mk" d="M${n2(bx)} ${n2(t)}V${n2(u)}M${n2(bx - 4)} ${n2(t)}h8M${n2(bx - 4)} ${n2(u)}h8"/>`); }
    boxes[id] = { x: px, y: py, w, h: 22 }; e.style.left = n2(px - w / 2) + 'px'; e.style.top = n2(py + up * .38 - (y - at.top) / o.k) + 'px'; });
  if (bars.length) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = bars.join(''); fg.firstChild.appendChild(g); }
  const b = boxes[sel]; if (b) fg.insertAdjacentHTML('beforeend', `<i class="fbox" style="left:${n2(b.x - b.w / 2 - 5)}px;top:${n2(b.y - 14)}px;width:${n2(b.w + 10)}px;height:28px"></i>`);
  fg._g = { graph: true, w: d.w, h: d.h, pts: {}, boxes, box: b ? { x: b.x, y: b.y, w: 30, h: 30 } : null, lines: [], circles: [], labels: [] }; fg._s = null; fg._f = f;
}
