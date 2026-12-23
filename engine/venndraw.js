/* A Venn diagram's drawing on the page (spec tools.md DIA-05): engine/vennfig.js says where everything stands. Writing is made of the
   same rows as a note, so the writing styles and InkHand take it. st: how it is being worked on, or null: { part, draft, name, sh } */
import * as F from './vennfig.js';

const n2 = x => (Math.round(x * 100) / 100).toString();
export function drawVenn(fg, node, o, row) {
  const st = o.st || null, f = node.fig, d = F.dims(f), sel = st && st.part, bad = new Set(st ? (F.trouble(f) || { ids: [] }).ids : []), w = f.rest ? F.worked(f) : {}; fg.classList.toggle('open', !!st); fg.classList.remove('fg-new');
  fg.style.cssText = `width:${F.W}px;height:${d.h}px;vertical-align:${n2(F.RULE - d.h)}px`; fg.setAttribute('role', 'img'); fg.setAttribute('aria-label', F.write(f));
  const x = [], path = (p, c) => p && x.push(`<path class="${c}" d="${p}"/>`), labels = [], put = (id, kind, t, px, y, a, fit) => (t !== '' || id === sel) && labels.push({ id, kind, text: t, exact: true, x: px, y, a, fit });
  const circle = c => `M${n2(c[0] - d.r)} ${n2(c[1])}a${n2(d.r)} ${n2(d.r)} 0 1 0 ${n2(2 * d.r)} 0a${n2(d.r)} ${n2(d.r)} 0 1 0 ${n2(-2 * d.r)} 0`;
  const lit = sel && F.isPart(sel) ? F.hatch(f, 1 << +sel, 1.5) : []; path(lit.map(([a, b]) => `M${a.map(n2).join(' ')}L${b.map(n2).join(' ')}`).join(''), 'v-lit');
  path(`M${d.bx} ${d.by}h${d.bw}v${n2(d.bh)}h${-d.bw}z`, 'f-ln'); path(d.c.map(circle).join(''), 'f-ln');
  /* a value: his, or the app's in its own colour, or while he types */
  const text = id => (id === sel && st.draft !== null && st.draft !== undefined ? st.draft : f.v[id] || ''), kind = id => (!text(id) && w[id] && id !== sel ? 'rest' : bad.has(id) ? 'bad' : 'val');
  for (const m in d.at) { const [a, b, r] = d.at[m]; put(m, kind(m), text(m) || (m === sel ? '' : w[m] || ''), a, b + 6, 'c', r - 4); }
  for (let i = 0; i < f.n; i++) { const id = 'abc'[i], v = text(id), [a, b, r] = d.name[i], t = st && st.name && st.name.i === i ? st.name.t : f.names[i]; put(id, kind(id) === 'rest' ? 'name' : bad.has(id) ? 'bad' : 'name', v || id === sel && !st.name ? `${t} (${v})` : w[id] && id !== sel ? `${t} (${w[id]})` : t, a, b, 'c', r); }
  { const v = text('u'); put('u', bad.has('u') ? 'bad' : 'name', v || sel === 'u' ? `ξ = ${v}` : w.u ? `ξ = ${w.u}` : 'ξ', d.all[0], d.all[1], 'l', d.all[2]); }
  for (const c of d.chips) put(c.id, kind(c.id), `${F.titleOf(f, c.id)} = ${text(c.id)}`, c.x + 4, c.y, 'l', c.w - 4);
  /* the shading goes round the writing, as a careful hand would */
  const holes = labels.map(l => { const wd = Math.min(l.fit || 999, 9.6 * [...l.text].length + 8); return [l.a === 'c' ? l.x - wd / 2 : l.x - 3, l.y - 18, wd, 25]; });
  x.unshift(`<path class="v-sh" d="${F.hatch(f, st && Number.isInteger(st.sh) ? st.sh : f.sh, 8, holes).map(([a, b]) => `M${a.map(n2).join(' ')}L${b.map(n2).join(' ')}`).join('')}"/>`);
  /* a total that is lit and has no number yet stands nowhere in the drawing, but the page's cursor needs a place */
  if (sel && !labels.some(l => l.id === sel)) put(sel, 'val', '', d.bx + 6, d.h - 8, 'l');
  fg.textContent = ''; fg.insertAdjacentHTML('afterbegin', `<svg class="fs" width="${F.W}" height="${d.h}" viewBox="0 0 ${F.W} ${d.h}" aria-hidden="true">${x.join('')}</svg>`);
  const fs = Math.min(22, Math.max(parseFloat(getComputedStyle(fg).fontSize) || 18, o.low || 18.4)), es = labels.map(l => { const e = document.createElement('span'); e.className = 'fl v-' + l.kind + (l.kind === 'rest' ? ' ink-worked' : l.kind === 'bad' ? ' fbad' : '') + (l.id === sel ? ' fon' : ''); if (l.kind === 'rest') e.setAttribute('data-ink', 'worked'); e.dataset.l = l.id; e.dataset.kind = l.kind; e.style.cssText = `left:0;top:0;font-size:${n2(fs)}px`; e.appendChild(row(l, node.id, o.tools.node)); fg.appendChild(e); return e; });
  const at = fg.getBoundingClientRect(), got = es.map(e => [e.getBoundingClientRect(), e.querySelector('.pr').getBoundingClientRect().top]); let box = null;
  es.forEach((e, i) => { const l = labels[i], [r, y] = got[i], wd = r.width / o.k, z = l.fit && wd > l.fit ? l.fit / wd : 1, base = (y - at.top) / o.k, left = l.x - (l.a === 'c' ? wd * z / 2 : 0); if (z < 1) { e.style.transform = `scale(${n2(z)})`; e.style.transformOrigin = '0 100%'; } e.style.left = n2(left) + 'px'; e.style.top = n2(l.y - base) + 'px'; l.box = [left, l.y - 17, wd * z, 22]; if (l.id === sel) { box = { x: l.x, y: l.y - 8, w: Math.max(34, wd * z + 12), h: 26 }; if (!F.isPart(sel)) { const b = document.createElement('span'); b.className = 'fbox'; b.style.cssText = `left:${n2(left - 6)}px;top:${n2(l.y - 22)}px;width:${n2(Math.max(26, wd * z + 12))}px;height:30px`; fg.appendChild(b); } } });
  fg._g = { graph: true, w: F.W, h: d.h, pts: {}, box, lines: [], circles: [], labels: [], says: labels }; fg._s = null; fg._f = f;
}
