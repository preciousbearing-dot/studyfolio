/* A number line's drawing on the page (spec tools.md DIA-05): engine/nlinefig.js says where everything stands.
   st: how it is being worked on, or null: { part: 'r_i_e', start: { r, v, c }, fig } */
import * as F from './nlinefig.js';

const n2 = x => (Math.round(x * 100) / 100).toString();
export function drawNline(fg, node, o, row) {
  const st = o.st || null, f = (st && st.fig) || node.fig, d = F.dims(f), sel = st && st.part; fg.classList.toggle('open', !!st); fg.classList.remove('fg-new');
  fg.style.cssText = `width:${F.W}px;height:${d.h}px;vertical-align:${n2(F.RULE - d.h)}px`; fg.setAttribute('role', 'img'); fg.setAttribute('aria-label', F.write(f));
  const x = [], pts = {}, labels = [], path = (p, c) => p && x.push(`<path class="${c}" d="${p}"/>`), put = (t, px, y, id = '') => labels.push({ id, kind: 'num', text: t, exact: true, x: px, y });
  const L = d.x0 - 20, R = d.x1 + 20; path(`M${n2(L)} ${d.y}H${n2(R)}M${n2(L + 7)} ${d.y - 4}l-7 4 7 4M${n2(R - 7)} ${d.y - 4}l7 4-7 4`, 'g-axis'); path(d.ticks.map(t => `M${n2(t.x)} ${d.y - (t.named ? 6 : 4)}v${t.named ? 12 : 8}`).join(''), 'g-axis');
  for (const t of d.ticks) if (t.named) put(F.show(t.v), t.x - (t.v < 0 ? 4 : 0), d.y + 25); put(f.x, R - 2, d.y - 12);
  const dot = (px, y, c, cls = '') => x.push(`<circle class="${c ? 'n-shut' : 'n-open'}${cls}" cx="${n2(px)}" cy="${n2(y)}" r="5.500"/>`);
  f.rows.forEach((l, r) => { const y = d.rowY(r), bar = [], drop = []; for (const p of l) { const a = p.a === null ? L + 2 : d.to(p.a), b = p.b === null ? R - 2 : d.to(p.b); if (a !== b) bar.push(`M${n2(a + (p.a === null ? 0 : 5))} ${y}H${n2(b - (p.b === null ? 0 : 5))}`); if (p.a === null) bar.push(`M${n2(a + 9)} ${y - 6}l-9 6 9 6`); if (p.b === null) bar.push(`M${n2(b - 9)} ${y - 6}l9 6-9 6`); if (r) for (const e of [p.a, p.b]) if (e !== null) drop.push(`M${n2(d.to(e))} ${y + 7}V${d.y}`); } path(drop.join(''), 'f-faint'); path(bar.join(''), 'n-bar'); });
  f.rows.forEach((l, r) => l.forEach((p, i) => { for (const e of p.a === p.b ? ['a'] : ['a', 'b']) if (p[e] !== null) { const q = [d.to(p[e]), d.rowY(r)], id = `${r}_${i}_${e}`; pts[id] = q; if (id === sel) x.push(`<circle class="f-seld" cx="${n2(q[0])}" cy="${q[1]}" r="14"/>`); dot(q[0], q[1], p[e + 'c']); } }));
  if (st && st.start) { const q = [d.to(st.start.v), d.rowY(st.start.r)]; pts.start = q; x.push(`<circle class="f-seld" cx="${n2(q[0])}" cy="${q[1]}" r="14"/>`); dot(q[0], q[1], st.start.c); }
  const on = st && (st.start ? 'start' : sel), at0 = on && pts[on]; labels.push({ id: on || '', kind: 'num', text: '', exact: true, x: at0 ? at0[0] : d.x0, y: at0 ? at0[1] + 6 : d.y, cur: !!on });
  fg.textContent = ''; fg.insertAdjacentHTML('afterbegin', `<svg class="fs" width="${F.W}" height="${d.h}" viewBox="0 0 ${F.W} ${d.h}" aria-hidden="true">${x.join('')}</svg>`);
  const fs = Math.min(20, Math.max(parseFloat(getComputedStyle(fg).fontSize) || 18, o.low || 18.4)), es = labels.map(l => { const e = document.createElement('span'); e.className = 'fl' + (l.cur ? ' fon' : ''); e.dataset.l = l.id; e.dataset.kind = l.kind; e.style.cssText = `left:0;top:0;font-size:${n2(fs)}px`; e.appendChild(row(l, node.id, o.tools.node)); fg.appendChild(e); return e; });
  const at = fg.getBoundingClientRect(), got = es.map(e => [e.getBoundingClientRect(), e.querySelector('.pr').getBoundingClientRect().top]); es.forEach((e, i) => { const l = labels[i], [r, y] = got[i]; e.style.left = n2(l.x - r.width / o.k / 2) + 'px'; e.style.top = n2(l.y - (y - at.top) / o.k) + 'px'; });
  fg._g = { graph: true, w: F.W, h: d.h, pts, box: at0 ? { x: at0[0], y: at0[1], w: 30, h: 30 } : null, lines: [], circles: [], labels: [] }; fg._s = null; fg._f = f;
}
