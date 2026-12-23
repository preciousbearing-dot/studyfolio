/* Drawing with a finger (spec tools.md DRAW-01 to DRAW-06). While it is open one finger draws and two move and zoom the page; Done
   or Back leaves it. engine/strokes.js reads a stroke, engine/drawn.js makes the figure and its place; nb2.js holds the paper and
   sends the touches here (window.DRAWER). Loaded the first time he draws (DESK-08).
   Every stroke is put on the page as his own drawing first, and tidied as a second step: so Undo, like Keep mine, brings back
   exactly what he drew, and a stroke is safe the moment the finger lifts. What the card says is read from the page itself. */
import * as F from '../engine/figure.js';
import { read as reads, boxOf, LEAST } from '../engine/strokes.js';
import { toFigure, toDrawing, pointsOf, choices, closed } from '../engine/drawn.js';

const g$ = s => document.querySelector(s), CSS = new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/drawing.css', import.meta.url).href; l.onload = ok; l.onerror = no; document.head.appendChild(l); });
const WORD = { tri: 'Triangle', right: 'Right-angled', iso: 'Isosceles', equi: 'Equilateral', rect: 'Rectangle', para: 'Parallelogram', circle: 'Circle', line: 'Line', angle: 'Angle', square: 'Square', rhom: 'Rhombus', trap: 'Trapezium', quad: 'Quadrilateral' };
const PEN = 2.6, STEP = 1.6;              /* the width of a stroke, and the least step kept, in page units */
/* LAST: { block, node, raw: the strokes as points of the page, of: what it could be, sure, joined } ; NOW: the stroke under the finger */
let LAST = null, NOW = null, SAY = '', BAR = null, FOOT = null, CV = null;
const TIMES = [];                         /* how long each report of the finger took to reach the glass, for the tests (DRAW-01) */

/* ---------- the stroke under the finger, straight onto a canvas over the paper ---------- */
function canvas() {
  const st = NB2.state.R.page.closest('.stg').getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1);
  if (!CV) { CV = document.createElement('canvas'); CV.id = 'drawink'; CV.setAttribute('aria-hidden', 'true'); } if (!CV.isConnected) g$('#app').appendChild(CV);
  const w = Math.round(st.width * d), h = Math.round(st.height * d); if (CV.width !== w || CV.height !== h) { CV.width = w; CV.height = h; }
  Object.assign(CV.style, { left: st.left + 'px', top: st.top + 'px', width: st.width + 'px', height: st.height + 'px' });
  const c = CV.getContext('2d'); c.setTransform(d, 0, 0, d, -st.left * d, -st.top * d); c.lineCap = c.lineJoin = 'round'; c.lineWidth = PEN * NB2.fig.scale(); c.strokeStyle = NB2.fig.inkColour(); return c;
}
const wipe = () => { if (CV) { const c = CV.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, CV.width, CV.height); } };
function down(ev, page) {
  if (NOW) { cut(); return; }                                 /* a second finger: the stroke ends there (DRAW-02) */
  if (!ev.isPrimary && ev.pointerType === 'touch') return; if (NB2.fig.readOnly()) return;
  const r = page.getBoundingClientRect(), k = NB2.fig.scale(), at = e => [(e.clientX - r.left) / k, (e.clientY - r.top) / k], p = at(ev);
  try { page.setPointerCapture(ev.pointerId); } catch (e) { /* a finger already lifted */ }
  NOW = { id: ev.pointerId, at, c: canvas(), p: [p], x: ev.clientX, y: ev.clientY };
}
function move(ev) {
  if (!NOW || ev.pointerId !== NOW.id) return; const t0 = performance.now(), l = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [], c = NOW.c; c.beginPath(); c.moveTo(NOW.x, NOW.y);
  for (const e of l.length ? l : [ev]) take(e, c); c.stroke(); if (TIMES.length < 5000) TIMES.push(performance.now() - t0);
}
function take(e, c) { const q = NOW.at(e), z = NOW.p[NOW.p.length - 1]; if (Math.hypot(q[0] - z[0], q[1] - z[1]) < STEP) return; NOW.p.push(q); NOW.x = e.clientX; NOW.y = e.clientY; if (c) c.lineTo(NOW.x, NOW.y); }
function up(ev, cancelled) {
  if (!NOW || ev.pointerId !== NOW.id) return; if (!cancelled) take(ev, null); const p = NOW.p; NOW = null;
  try { finish(p); } finally { wipe(); }
}
/* two fingers move the page: what was drawn before the second one landed is kept if it is more than a slip */
function cut() { if (!NOW) return; const p = NOW.p; NOW = null; try { finish(p, true); } finally { wipe(); } }

/* ---------- what becomes of it ---------- */
/* a stroke is read once, however often it is asked about */
const READ = new WeakMap(), read = p => { if (!READ.has(p)) READ.set(p, reads(p)); return READ.get(p); };
/* ---------- several strokes, one shape (DRAW-07) ---------- */
/* the strokes behind each line drawn since drawing was opened, by the figure's node */
const RAW = new Map();
/* lines and angles he drew that hold nothing yet: { block, node, raw, ways: [corners as drawn by his finger, as they stand now] } */
function pieces(not) {
  const k = NB2.fig.scale(), pr = NB2.state.R.page.getBoundingClientRect(), o = [];
  for (const { g, el, fig, block, node } of NB2.fig.all()) {
    if (node === not || !g || !fig.w || !['line', 'angle'].includes(fig.kind) || fig.free || fig.ink || fig.cons || fig.set || fig.more.length || Object.keys(fig.val).length || Object.keys(fig.mark).length) continue;
    const r = el.getBoundingClientRect(), now = F.base(fig).pts.map(i => [(r.left - pr.left) / k + g.pts[i][0], (r.top - pr.top) / k + g.pts[i][1]]), was = RAW.get(node);
    o.push({ block, node, raw: was ? was.raw : [now.flatMap((p, i) => (i ? Array.from({ length: 12 }, (_, j) => [now[i - 1][0] + (p[0] - now[i - 1][0]) * (j + 1) / 12, now[i - 1][1] + (p[1] - now[i - 1][1]) * (j + 1) / 12]) : [p]))], ways: [was ? was.p : now, now] });
  }
  return o;
}
/* do they close a triangle, or four lines a rectangle or parallelogram? engine/drawn.js finds the ring */
function ring(p, shape) {
  const l = pieces(LAST.node), me = { block: LAST.block, node: LAST.node, raw: [p], ways: [shape.p, shape.p] }; if (!l.length) return false;
  const got = [0, 1].map(w => closed([me, ...l].map(q => q.ways[w]))).filter(Boolean).sort((a, b) => a.gap - b.gap)[0]; if (!got) return false;
  const of = choices([got.shape]), m = toFigure(of[0], settings()), use = got.use.map(i => [me, ...l][i]); if (!m) return false;
  if (!NB2.fig.merge(LAST.block, LAST.node, m.fig, m.x, m.y, use.map(q => q.block))) return false;
  LAST = { block: LAST.block, node: LAST.node, raw: use.flatMap(q => q.raw), of, sure: true, joined: '', made: use.length }; return true;
}
const settings = () => { const d = NB2.fig.set(); return { first: d.names[0], u: d.unit, free: d.free, ...NB2.fig.paper() }; };
const FULL = 'This drawing is full. Start another beside it.', FOOTED = 'There is no room for that at the foot of this page.';
function finish(p, quiet) {
  const b = boxOf(p); if (p.length < 3 || Math.hypot(b.w, b.h) < LEAST) { if (!quiet) { SAY = 'Too small to be a drawing.'; foot(); } return; }
  SAY = ''; if (!closes(p) && join(p)) return foot(); const o = settings(), m = toDrawing([p], o); if (!m) { SAY = b.h > 740 ? 'That is too tall for one drawing.' : FULL; return foot(); }
  const at = NB2.fig.place(m.fig, m.x, m.y); if (!at) { SAY = FOOTED; return foot(); }
  const q = read(p); LAST = { ...at, raw: [p], of: q ? choices(q.of) : null, sure: !!q && q.sure, joined: '' };
  if (q && q.sure && NB2.fig.set().finger !== 'keep') { tidy(0); if (['line', 'angle'].includes(q.of[0].kind) && !ring(p, q.of[0])) RAW.set(LAST.node, { p: q.of[0].p, raw: [p] }); } navigator.vibrate && navigator.vibrate(8); foot();
}
/* a line that shuts an angle or two lines is not a stroke on them */
function closes(p) { const q = read(p); if (!q || !q.sure || NB2.fig.set().finger === 'keep' || !['line', 'angle'].includes(q.of[0].kind)) return false; const l = pieces(null); return l.length > 0 && [0, 1].some(w => closed([q.of[0].p, ...l.map(x => x.ways[w])])); }
/* the drawing as shape number i of what it could be */
function tidy(i) { const o = settings(), m = LAST && LAST.of && LAST.of[i] && toFigure(LAST.of[i], o); if (!m) return; if (!NB2.fig.swap(LAST.block, LAST.node, m.fig, m.x, m.y)) SAY = FOOTED; }
function mine() { const m = LAST && toDrawing(LAST.raw, settings()); if (m) { NB2.fig.swap(LAST.block, LAST.node, m.fig, m.x, m.y); LAST.sure = true; LAST.kept = true; } }

/* a stroke on a figure that is there belongs to it: a line from corner to corner is a real line of the shape, anything else stays
   his own stroke and moves with it. On a drawing it is one more stroke of that drawing */
function join(p) {
  for (const w of NB2.fig.all()) {
    const { g, el, fig, block, node } = w; if (!g || !F.known(fig)) continue; const k = NB2.fig.scale(), r = el.getBoundingClientRect(), pr = NB2.state.R.page.getBoundingClientRect(), o = [(r.left - pr.left) / k, (r.top - pr.top) / k];
    const ps = [...Object.values(g.pts), ...(g.strokes || []).flat(), ...g.circles.flatMap(c => [[c.c[0] - c.r, c.c[1] - c.r], [c.c[0] + c.r, c.c[1] + c.r]])]; if (!ps.length) continue; const b = boxOf(ps), q = p.map(([x, y]) => [x - o[0], y - o[1]]);
    if (q.filter(([x, y]) => x > b.l - 10 && x < b.r + 10 && y > b.t - 10 && y < b.b + 10).length < q.length * 0.6) continue;
    if (fig.kind === 'line' && ['line', 'angle'].includes((read(p) || { of: [{}] }).of[0].kind)) continue;      /* a line beside or across a line is a line of its own */
    if (fig.kind === 'ink') {
      const raw = [...pointsOf(fig, o, g.k), p], m = toDrawing(raw, settings()); if (!m) { SAY = FULL; return true; }
      NB2.fig.swap(block, node, m.fig, m.x, m.y); LAST = { block, node, raw, of: null, sure: true, joined: 'your drawing' }; return true;
    }
    const line = read(p), end = c => Object.keys(g.pts).map(i => [i, Math.hypot(g.pts[i][0] - c[0], g.pts[i][1] - c[1])]).filter(x => fig.names[x[0]] && x[1] < 20).sort((x, y) => x[1] - y[1])[0], name = F.figTitle(fig);
    if (line && line.of[0].kind === 'line') { const a = end(q[0]), c = end(q[q.length - 1]), n = a && c && F.addLine(fig, a[0], c[0]); if (n) { NB2.fig.put(block, node, n.f); LAST = { block, node, raw: null, of: null, sure: true, joined: name, line: F.wordOf(n.f, n.ids[0]) }; return true; } }
    if (!g.pts.p0 || !g.pts.p1) return false;
    const ink = [...(fig.ink || []), F.inkIn(q.flat(), g.pts.p0, g.pts.p1)], n = F.patch(fig, { ink }); if (!n.ink || n.ink.length !== ink.length) { SAY = FULL; return true; }
    NB2.fig.put(block, node, n); LAST = { block, node, raw: null, of: null, sure: true, joined: name }; return true;
  }
  return false;
}

/* ---------- the two bars ---------- */
const esc2 = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const b = (a, t, cls = '', name = t) => `<button type="button" data-dr="${a}" class="${cls}" aria-label="${esc2(name)}">${t}</button>`;
function card() {
  const fig = LAST && NB2.fig.get(LAST.block, LAST.node), say = (t, s, ...l) => `<div class="drt" role="status"><b>${esc2(t)}</b>${s ? `<span>${esc2(s)}</span>` : ''}</div><div class="drb">${l.join('')}</div>`;
  if (SAY) return say(SAY, ''); if (!fig) return say('Draw with one finger', 'A triangle, a circle, a shape with four sides, a line or an angle.');
  const of = LAST.of || [], pick = i => b('as ' + i, WORD[of[i].kind], '', 'Make it: ' + WORD[of[i].kind]);
  if (LAST.joined) return LAST.line ? say(`Line ${LAST.line}`, `Joined on ${LAST.joined}.`, b('values', 'Add values', 'main')) : say('Kept as you drew it', `It belongs to ${LAST.joined}.`);
  if (fig.kind === 'ink') {
    if (!of.length) return say('Kept as you drew it', 'Not a clear shape, so your drawing is left alone.');
    if (!LAST.sure) return say(`${WORD[of[0].kind]} or ${WORD[of[1].kind].toLowerCase()}?`, 'It could be either.', pick(0), pick(1), b('mine', 'Keep mine'));
    return say('Kept as you drew it', '', b('as 0', 'Tidy it', '', 'Tidy it: ' + WORD[of[0].kind]));
  }
  return say(F.figTitle(fig), fig.free ? 'A free sketch.' : LAST.made ? `Made of ${LAST.made} strokes. No values yet.` : 'No values yet. Drawing on keeps it.', b('mine', 'Keep mine', '', 'Keep my own drawing'), b('values', 'Add values', 'main'), ...of.map((s, i) => (s.kind === fig.kind ? '' : pick(i))));
}
function foot() { if (!FOOT) return; const h = card(); if (FOOT._h !== h) { FOOT._h = h; FOOT.innerHTML = h; } const u = BAR.querySelector('[data-dr=undo]'), can = NB2.can('undo'); if (u.disabled === can) u.disabled = !can; }
const ACT = {
  undo: () => { SAY = ''; NB2.undo(); foot(); }, done: () => close(), mine: () => { mine(); foot(); },
  values: () => { const l = LAST; close(); if (l) NB2.fig.open(l.block, l.node); },
};
function bars() {
  if (BAR) return; BAR = document.createElement('div'); BAR.id = 'drawbar'; BAR.setAttribute('role', 'toolbar'); BAR.setAttribute('aria-label', 'Drawing');
  BAR.innerHTML = `<div><b>Drawing</b><span>one finger draws, two move the page</span></div>${b('undo', '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7 4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-2"/></svg>', 'ic', 'Undo')}${b('done', 'Done', 'main', 'Finish drawing')}`;
  FOOT = document.createElement('div'); FOOT.id = 'drawfoot'; FOOT.setAttribute('role', 'group'); FOOT.setAttribute('aria-label', 'Your drawing');
  for (const e of [BAR, FOOT]) { e.addEventListener('pointerdown', x => x.stopPropagation()); e.addEventListener('click', x => { x.stopPropagation(); const t = x.target.closest('[data-dr]'); if (!t || t.disabled) return; navigator.vibrate && navigator.vibrate(8); const a = t.dataset.dr; if (a.startsWith('as ')) { SAY = ''; LAST.sure = true; tidy(+a.slice(3)); foot(); } else ACT[a](); }); }
}
/* the paper keeps its place on the glass when the bars come and go */
function still(fn) { const y = () => { const p = NB2.state.R && NB2.state.R.page; return p ? p.getBoundingClientRect().top : 0; }, a = y(); fn(); const st = g$('#stage'), d = y() - a; if (st && Math.abs(d) > 0.5) st.scrollTop += d; }
function open() { bars(); RAW.clear(); LAST = null; SAY = ''; still(() => { S.draw = true; render(); }); foot(); }
function close() { if (!S.draw) return; cut(); still(() => { S.draw = false; render(); }); wipe(); if (CV) CV.remove(); LAST = null; }

window.DRAWER = {
  ready: CSS, down, move, up, cut, open, close, times: TIMES, get last() { return LAST; },
  /* main.js, after it draws the frame */
  mount() { const w = g$('.work'); if (!S.draw || !w) { if (BAR && BAR.isConnected) { BAR.remove(); FOOT.remove(); } if (CV) CV.remove(); NOW = null; return; } if (w.firstElementChild !== BAR || w.lastElementChild !== FOOT) { w.prepend(BAR); w.append(FOOT); fit(); } foot(); },
  drawn: foot,
};
