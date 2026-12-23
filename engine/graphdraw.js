/* A graph's drawing on the page (spec tools.md DIA-04): engine/graphfig.js says where everything stands. Writing is made of the same
   rows as a note, so the writing styles and InkHand take it. st: how it is being worked on, or null: { part, draft, fig, read, at } */
import * as F from './graphfig.js';
import { ticks } from './graph.js';
import { nodesOf } from './value.js';

const n2 = x => (Math.round(x * 100) / 100).toString(), P = p => n2(p[0]) + ' ' + n2(p[1]);
const MARKS = [([x, y]) => `M${n2(x - 5)} ${n2(y - 5)}l10 10M${n2(x + 5)} ${n2(y - 5)}l-10 10`, ([x, y]) => `M${n2(x)} ${n2(y - 6)}v12M${n2(x - 6)} ${n2(y)}h12`, ([x, y]) => `M${n2(x - 5)} ${n2(y)}a5 5 0 1 0 10 0a5 5 0 1 0-10 0M${n2(x)} ${n2(y)}h.01`, ([x, y]) => `M${n2(x)} ${n2(y - 6)}l5.500 10h-11zM${n2(x)} ${n2(y)}h.01`];
let WAIT = false;
export function drawGraph(fg, node, o, row) {
  const st = o.st || null, f = (st && st.fig) || node.fig, d = F.dims(f), sel = st && st.part; fg.classList.toggle('open', !!st); fg.classList.remove('fg-new');
  fg.style.cssText = `width:${F.W}px;height:${d.h}px;vertical-align:${n2(F.RULE - d.h)}px`; fg.setAttribute('role', 'img'); fg.setAttribute('aria-label', F.write(f));
  const x = [], line = (p, c, more = '') => x.push(`<path class="${c}" d="${p}"${more}/>`), labels = [], put = (id, kind, t, px, y, a, nodes) => (t !== '' || id && id === sel) && labels.push({ id, kind, text: t, nodes, exact: true, x: px, y, a });
  /* the paper */
  const parts = d.u * o.k >= 58 ? 10 : 5, thin = [], fat = [], step = d.u / parts; for (let i = 0; i <= d.nx * parts; i++) (i % parts ? thin : fat).push(`M${n2(d.x0 + i * step)} ${n2(d.y1)}V${n2(d.y0)}`); for (let i = 0; i <= d.ny * parts; i++) (i % parts ? thin : fat).push(`M${n2(d.x0)} ${n2(d.y0 - i * step)}H${n2(d.x1)}`);
  x.push(`<rect class="g-paper" x="0" y="${n2(d.top)}" width="${F.W}" height="${n2(d.h - d.top)}"/>`); line(thin.join(''), 'g-thin'); line(fat.join(''), 'g-fat');
  line(`M${n2(d.x0 - 4)} ${n2(d.ay)}H${n2(d.x1 + 14)}m-6-4l6 4-6 4M${n2(d.ax)} ${n2(d.y0 + 4)}V${n2(d.y1 - 14)}m-4 6l4-6 4 6`, 'g-axis');
  const [X, Y] = f.ax, one = F.graphs(f).length === 1 && f.rows[F.graphs(f)[0]].n, yn = one && one.length <= 6 ? one : 'y', every = w => [1, 2, 5, 10].find(k => k * d.u >= w + 6) || 10;
  const xt = ticks({ min: X[0], max: X[1], step: X[2] }), yt = ticks({ min: Y[0], max: Y[1], step: Y[2] }), ex = every(Math.max(...xt.map(v => 9.5 * F.show(v).length)));
  for (const v of xt) if (v !== 0 && Math.round(v / X[2]) % ex === 0) { const q = d.to([v, Y[0]])[0]; put('', 'num', F.show(v), q, d.ay + 20, v < 0 && ex === 1 ? 'm' : 'c'); }
  for (const v of yt) if (v !== 0) put('', 'num', F.show(v), d.ax - 6, d.to([X[0], v])[1] + 6, 'r');
  if (X[0] <= 0 && Y[0] <= 0 && X[1] >= 0 && Y[1] >= 0) put('', 'num', '0', d.ax - 6, d.ay + 20, 'r'); put('', 'num', f.xn || 'x', d.x1 + 16, d.ay - 9, 'r', F.rowOf(f.xn || 'x')); put('', 'num', yn, d.ax + 9, d.y1 - 8, 'l', F.rowOf(yn));
  /* the table */
  for (let b = 0; b < d.bands; b++) { const y = F.RULE + b * (d.n + 1) * F.PITCH, c = Math.min(d.per, f.xs.length - b * d.per), w = 1 + d.nameW + c * d.cw, end = y + d.n * F.PITCH; let p = ''; for (let r = 0; r <= d.n; r++) p += `M1 ${n2(y + r * F.PITCH)}H${n2(w)}`; for (let i = 0; i <= c; i++) p += `M${n2(1 + d.nameW + i * d.cw)} ${n2(y)}V${n2(end)}`; line(p + `M1 ${n2(y)}V${n2(end)}`, 'g-tab'); }
  let box = null;
  for (const [id, cx, y, w] of d.cells) {
    const a = F.at(id), lit = id === sel, t = lit && st.draft !== null && st.draft !== undefined ? st.draft : F.textAt(f, id); if (lit) { x.push(`<rect class="g-lit" x="${n2(cx)}" y="${n2(y - F.PITCH)}" width="${n2(w)}" height="${F.PITCH}"/>`); box = { x: cx + w / 2, y: y - F.PITCH / 2, w, h: F.PITCH }; }
    put(id, 'cell', t, cx + w / 2, y - 7, 'c', a.t === 'name' ? F.rowOf(t) : /√/.test(t) ? nodesOf(t) : undefined); if (t !== '' || lit) labels[labels.length - 1].fit = w - 5;
  }
  /* the graphs */
  const cs = F.curves(f), many = cs.length > 1, used = labels.filter(l => l.kind === 'num').map(l => { const w = 9.5 * l.text.length, a = l.a === 'r' ? l.x - w : l.a === 'l' ? l.x : l.x - w / 2; return [a, l.y - 15, a + w, l.y + 3]; }), over = r => used.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
  /* a graph's name stands clear of the numbers, of every graph and of the points */
  const lay = cs.map(c => F.strokes(f, c).map(s => s.map(d.to))), ink = lay.flat().flatMap(s => s.slice(1).flatMap((b, i) => { const a = s[i], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)); return Array.from({ length: m }, (_, j) => [a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]); })).concat(f.rows.flatMap(R => R.p.map(d.to)));
  cs.forEach((c, k) => {
    const S = lay[k]; if (!S.length) return; line(S.map(s => 'M' + s.map(P).join('L')).join(''), 'f-ln' + (sel === c.id ? ' g-on' : ''), c.id[0] === 'e' ? ' data-eq="1"' : '');
    if (!many && c.id[0] === 'r') return; const t = c.name, w = 9.5 * t.replace(/[\^()]/g, '').length + 8, all = S.flat(), [hi, lo] = /\//.test(t) ? [29, 15] : [17, 5]; if (!t) return; let best = null;
    for (const z of [0.97, 0.03, 0.9, 0.1, 0.8, 0.2, 0.7, 0.3, 0.6, 0.4, 0.5]) for (const [dx, dy] of [[-w - 4, 4], [6, 4], [-w - 4, -8], [6, -8], [-w / 2, -14], [-w / 2, 24], [10, 30], [-w - 8, 30], [10, -24], [-w - 8, -24]]) { if (best) break; const p = all[Math.floor(z * (all.length - 1))], r = [p[0] + dx, p[1] + dy - hi, p[0] + dx + w, p[1] + dy + lo]; if (r[0] < d.x0 + 2 || r[2] > d.x1 - 2 || r[1] < d.y1 + 2 || r[3] > d.y0 - 2 || over(r) || ink.some(q => q[0] > r[0] - 1 && q[0] < r[2] + 1 && q[1] > r[1] - 1 && q[1] < r[3] + 1)) continue; best = r; }
    if (best) { used.push(best); put('', 'tag', t, (best[0] + best[2]) / 2, best[3] - lo, 'c', F.rowOf(t)); }
  });
  const pts = {}; let n = -1;
  f.rows.forEach((R, r) => { if (!R.p.length) return; n++; const m = []; R.p.forEach((p, i) => { const q = d.to(p); if (!F.onPaper(f, ...q, 1)) return; const id = `p${r}_${i}`; pts[id] = q; if (id === sel) x.push(`<circle class="f-seld" cx="${n2(q[0])}" cy="${n2(q[1])}" r="13"/>`); m.push(MARKS[n % 4](q)); }); line(m.join(''), 'g-pt'); });
  if (st && st.read) { const c = F.curveOf(f, st.read.id), y = c && F.valueAt(c, st.read.x), q = y !== null && y !== undefined && d.to([st.read.x, y]); if (q && F.onPaper(f, ...q, 1)) { line(`M${P(q)}V${n2(d.ay)}M${P(q)}H${n2(d.ax)}`, 'g-read'); x.push(`<circle class="f-hand" cx="${n2(q[0])}" cy="${n2(q[1])}" r="6"/>`); pts.r = q; } }
  fg.textContent = ''; fg.insertAdjacentHTML('afterbegin', `<svg class="fs" width="${F.W}" height="${d.h}" viewBox="0 0 ${F.W} ${d.h}" aria-hidden="true">${x.join('')}</svg>`);
  /* the writing: all put in, then measured once, then set in its place */
  const fs = Math.max(parseFloat(getComputedStyle(fg).fontSize) || 18, o.low || 18.4), es = labels.map(l => { const e = document.createElement('span'); e.className = 'fl g-' + l.kind + (l.id && l.id === sel ? ' fon' : '');      /* the page's cursor stands after the lit one (render.js) */ e.dataset.l = l.id; e.dataset.kind = l.kind; e.style.cssText = `left:0;top:0;font-size:${n2(l.kind === 'cell' ? Math.min(fs, 23) : Math.min(fs, 19))}px`; e.appendChild(row(l, node.id, o.tools.node)); fg.appendChild(e); if (l.nodes) o.tools.settle(e); return e; });
  const at = fg.getBoundingClientRect(), got = es.map(e => [e.getBoundingClientRect(), e.querySelector('.pr').getBoundingClientRect().top]);
  es.forEach((e, i) => { const l = labels[i], [r, y] = got[i], w = r.width / o.k, z = l.fit && w > l.fit ? l.fit / w : 1, base = (y - at.top) / o.k; if (z < 1) { e.style.transform = `scale(${n2(z)})`; e.style.transformOrigin = '0 100%'; } e.style.left = n2(l.x - (l.a === 'c' ? w * z / 2 : l.a === 'm' ? w / 2 + 4 : l.a === 'r' ? w : 0)) + 'px'; e.style.top = n2(l.y - base) + 'px'; });
  /* an equation waits for its reader: the page is drawn once more when it is here (nb2.js) */
  if (f.eq.length && !F.eqReady()) { fg._st = 'wait'; if (!WAIT) { WAIT = true; F.needEq().then(() => document.dispatchEvent(new Event('graphready')), () => { WAIT = false; }); } }
  fg._g = { graph: true, w: F.W, h: d.h, pts, box, lines: [{ a: [d.x0, d.y1], b: [d.x1, d.y1] }], circles: [], labels: [] }; fg._s = null; fg._f = f;
}
