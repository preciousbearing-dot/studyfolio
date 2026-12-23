/* The ruler, the protractor and the compass over the page (spec tools.md SET-01, SET-02). The sums are in engine/setkit.js.
   One instrument at a time lies on the paper. Its body moves it, its round knob turns or opens it, and its edge draws: three
   places, never the same one. It holds on to points, crossings and lines, says its value while the finger is down, and leaves
   nothing behind unless its edge was used. It sits on the shape under it, so it stays there when the page moves or the shape
   changes size. What it draws belongs to that shape (figure.js addSet); on clear paper it becomes a line, an angle or a circle.
   Loaded the first time it is opened (DESK-08): window.SETKIT, S.kit = 'ruler' | 'prot' | 'comp' */
import * as F from '../engine/figure.js';
import * as K from '../engine/setkit.js';
import { toFigure, toDrawing } from '../engine/drawn.js';

const g$ = s => document.querySelector(s), CSS = new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/setkit.css', import.meta.url).href; l.onload = ok; l.onerror = no; document.head.appendChild(l); });
const NAME = { ruler: 'Ruler', prot: 'Protractor', comp: 'Compass' }, HINT = { ruler: 'Draw along its edge.', prot: 'Draw round its rim for an angle.', comp: 'Draw round the dotted circle.' };
/* p: the zero mark, the centre or the needle, on the page; a: its turn; r: the compass's width; f: where its pencil is. on: the shape it sits on */
const I = { p: null, a: 0, r: 96, f: 0, on: null };
let BOX = null, FOOT = null, G = null, SAY = null, RAF = 0, SEEN = '';
const buzz = n => navigator.vibrate && navigator.vibrate(n || 8), n1 = v => Math.round(v * 10) / 10, RAD = Math.PI / 180;

/* ---------- where things are ---------- */
function view() { const page = NB2.state.R.page, st = page.closest('.stg').getBoundingClientRect(), r = page.getBoundingClientRect(), k = NB2.fig.scale(); return { st, k, x: r.left - st.left, y: r.top - st.top, w: st.width, h: st.height, out: p => [p[0] * k + r.left - st.left, p[1] * k + r.top - st.top], in: (cx, cy) => [(cx - r.left) / k, (cy - r.top) / k] }; }
const HELD = new WeakMap();
function figs() {
  const pr = NB2.state.R.page.getBoundingClientRect(), k = NB2.fig.scale();
  return NB2.fig.all().filter(w => w.g && F.known(w.fig)).map(w => { const r = w.el.getBoundingClientRect(), o = [(r.left - pr.left) / k, (r.top - pr.top) / k], c = HELD.get(w.g); if (c && K.dist(c.o, o) < 0.05) return Object.assign(c.w, { el: w.el, block: w.block }); const q = { ...w, o, H: K.holds(w.fig, w.g, o) }; HELD.set(w.g, { o, w: q }); return q; });
}
const snap = (p, d) => { let b = null; for (const w of figs()) { const q = K.snap(w.H, p, d); if (!q) continue; const e = K.dist(q.p, p) + (q.on ? 1e3 : 0); if (!b || e < b.e) b = { ...q, w, e }; } return b; };
/* the shape a place belongs to: one it holds on to, else one it lies inside of */
function shapeAt(...ps) {
  const l = figs(); for (const p of ps) { const q = snap(p, 2.5); if (q) return q.w; }
  for (const p of ps) for (const w of l) { const P = [...w.H.pts.map(q => q.p), ...w.H.arcs.flatMap(a => [[a.c[0] - a.r, a.c[1] - a.r], [a.c[0] + a.r, a.c[1] + a.r]])]; if (P.length > 1 && p[0] >= Math.min(...P.map(q => q[0])) - 8 && p[0] <= Math.max(...P.map(q => q[0])) + 8 && p[1] >= Math.min(...P.map(q => q[1])) - 8 && p[1] <= Math.max(...P.map(q => q[1])) + 8) return w; }
  return null;
}
const long = v => Math.min(v.w * 0.84, 470), rad = v => Math.min(v.w * 0.4, 158);
const near = () => { const v = view(), l = long(v) / v.k; return S.kit === 'ruler' ? shapeAt(I.p, K.go(I.p, I.a, l * 0.3), K.go(I.p, I.a, l * 0.6)) : shapeAt(I.p); };
const scale = w => K.scaleOf(w ? w.fig : null, w ? w.g : null);
/* it sits on a shape: where, against the shape's first side */
const side = w => { const a = w.g.pts.p0, b = w.g.pts.p1; return a && b && K.dist(a, b) > 1 ? { a: [a[0] + w.o[0], a[1] + w.o[1]], l: K.dist(a, b), t: K.dirOf(a, b) } : null; };
function glue() { const w = near(), s = w && side(w); I.on = s ? { node: w.node, t: s.t, l: s.l, d: K.dist(s.a, I.p) / s.l, g: K.dirOf(s.a, I.p) - s.t } : null; }
function follow() {
  if (!I.on || G) return; const w = figs().find(q => q.node === I.on.node), s = w && side(w); if (!s) { I.on = null; return; }
  const o = I.on; I.p = K.go(s.a, s.t + o.g, o.d * s.l); I.a = K.half(I.a + s.t - o.t); I.r *= s.l / o.l; o.t = s.t; o.l = s.l;
}

/* ---------- the instruments, in the glass's own units so a finger always fits ---------- */
const T = (x, y, s, up, cls = '') => `<text class="${cls}" x="${n1(x)}" y="${n1(y)}"${up ? ` transform="rotate(${n1(up)} ${n1(x)} ${n1(y - 3.5)})"` : ''}>${s}</text>`;
const ICON = { turn: 'M-6 -1a6.500 6.500 0 1 1 2.500 6M-6.500 -6v5h5', move: 'M0 -7V7M-7 0H7M-2.500 -4.500 0 -7l2.500 2.500M-2.500 4.500 0 7l2.500-2.500', width: 'M-7 0H7M-4.500 -2.500-7 0l2.500 2.500M4.500 -2.500 7 0 4.500 2.500' };
const knob = (g, x, y, name, icon, turn = 0) => `<g class="kn" data-g="${g}" role="img" aria-label="${name}" transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(turn)})"><circle r="25" style="fill-opacity:0;stroke:none"/><circle r="16"/><path d="${ICON[icon]}"/></g>`;
/* the first of these places along the instrument that shows on the glass: its knob is never out of reach */
const reachable = (v, l, y) => { const [x0, y0] = v.out(I.p), c = Math.cos(I.a * RAD), s = Math.sin(I.a * RAD); return l.find(x => { const X = x0 + x * c - y * s, Y = y0 + x * s + y * c; return X > 20 && X < v.w - 20 && Y > 20 && Y < v.h - 20; }) ?? l[0]; };
function ruler(v) {
  const L = long(v), sc = scale(near()), px = sc.k * v.k, t = K.ticks(px), up = Math.abs(I.a) > 90 ? 180 : 0; let m = '';
  for (let i = 0; i * t.minor * px <= L - 14; i++) { const x = i * t.minor * px, big = i % t.n === 0; m += `<path class="kt${big ? '' : ' s'}" d="M${n1(x)} 0V${big ? 13 : i * 2 % t.n === 0 && t.n > 5 ? 9.5 : 6.5}"/>`; if (big) m += T(x, 25, +(i * t.minor).toPrecision(6), up); }
  return `<rect class="ke" data-g="draw" x="-16" y="-36" width="${n1(L + 16)}" height="36"/><rect class="kb" data-g="move" x="-16" y="0" width="${n1(L + 16)}" height="52" rx="4"/><g pointer-events="none">${m}${T(16, 44, sc.u || 'units', up, 'in')}${sc.about ? T(L / 2, 44, 'about', up, 'in') : ''}</g>${knob('turn', reachable(v, Array.from({ length: 12 }, (_, i) => L - 18 - i * (L - 60) / 11), 54), 54, 'Turn the ruler', 'turn')}`;
}
function prot(v) {
  const R = rad(v), up = -I.a, at = (d, r) => [r * Math.cos(d * RAD), -r * Math.sin(d * RAD)]; let m = '';
  for (let d = 0; d <= 180; d++) { if (R < 130 && d % 2 && d % 5) continue; const [a, b] = at(d, R), [c, e] = at(d, R - (d % 10 ? d % 5 ? 4 : 7 : 11)); m += `<path class="kt${d % 10 ? ' s' : ''}" d="M${n1(a)} ${n1(b)}L${n1(c)} ${n1(e)}"/>`; if (d % 10 === 0 && d > 0 && d < 180) { const [x, y] = at(d, R - 19); m += T(x, y + 3.5, d, 90 - d); } if (d % 30 === 0 && d > 0 && d < 180 && d !== 90) { const [x, y] = at(d, R - 34); m += T(x, y + 3, 180 - d, 90 - d, 'in'); } }
  void up; return `<path class="ke" data-g="draw" d="M${R - 2} 0A${R - 2} ${R - 2} 0 0 0 ${2 - R} 0L${-R - 34} 0A${R + 34} ${R + 34} 0 0 1 ${R + 34} 0Z"/><path class="kb" data-g="move" d="M${-R} 0A${R} ${R} 0 0 1 ${R} 0V22a4 4 0 0 1 -4 4H${4 - R}a4 4 0 0 1 -4 -4Z"/><g pointer-events="none">${m}<path class="kt" d="M${-R} 0H${R}M0 -9V9"/>${T(R - 13, -4, '0', 0)}${T(13 - R, -4, '180', 0)}</g>${knob('turn', reachable(v, [R - 24, 24 - R, 0], 28), 28, 'Turn the protractor', 'turn')}`;
}
function comp(v) {
  const r = I.r * v.k, [x, y] = v.out(I.p), t = I.f * RAD, q = [x + r * Math.cos(t), y + r * Math.sin(t)], leg = Math.max(112, r * 0.62), h = Math.sqrt(leg * leg - r * r / 4); let nx = Math.sin(t), ny = -Math.cos(t); if (ny > 0.01) { nx = -nx; ny = -ny; }
  let top = [(x + q[0]) / 2 + nx * h, (y + q[1]) / 2 + ny * h]; if (top[1] < 26 && (y + q[1]) / 2 - ny * h < v.h - 26) top = [(x + q[0]) / 2 - nx * h, (y + q[1]) / 2 - ny * h];
  const w = [q[0] + 34 * Math.cos(t), q[1] + 34 * Math.sin(t)], ring = Math.min(22, r * 0.45); I.top = top;
  return `<path data-g="move" class="kz" style="stroke:transparent;stroke-width:34" d="M${n1(x)} ${n1(y)}L${n1(top[0])} ${n1(top[1])}L${n1(q[0])} ${n1(q[1])}"/><circle class="kr" cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}"/><circle data-g="draw" cx="${n1(x)}" cy="${n1(y)}" r="${n1(r + (18 - ring) / 2)}" style="fill:none;stroke:transparent;stroke-width:${n1(ring + 18)};pointer-events:stroke"/><g pointer-events="none"><path class="kl" d="M${n1(x + (top[0] - x) * 0.09)} ${n1(y + (top[1] - y) * 0.09)}L${n1(top[0])} ${n1(top[1])}L${n1(q[0] + (top[0] - q[0]) * 0.13)} ${n1(q[1] + (top[1] - q[1]) * 0.13)}"/><path class="kt" d="M${n1(x)} ${n1(y)}L${n1(x + (top[0] - x) * 0.1)} ${n1(y + (top[1] - y) * 0.1)}M${n1(q[0])} ${n1(q[1])}L${n1(q[0] + (top[0] - q[0]) * 0.14)} ${n1(q[1] + (top[1] - q[1]) * 0.14)}"/></g>${knob('move', ...top, 'Move the compass', 'move')}${knob('width', ...w, 'Open or close the compass', 'width', I.f)}`;
}
/* what the edge is drawing now, and the value above the finger */
function live(v) {
  let h = ''; const col = G && G.col, P = p => v.out(p).map(n1).join(' ');
  if (G && G.arc && Math.abs(G.arc.sum) > 0.5) { const r = I.r * v.k, a = K.go([0, 0], G.arc.from, r), full = Math.abs(G.arc.sum) >= 359.9, b = K.go([0, 0], G.arc.from + G.arc.sum, r), [x, y] = v.out(I.p); h += full ? `<circle class="kp" stroke="${col}" cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}"/>` : `<path class="kp" stroke="${col}" d="M${n1(x + a[0])} ${n1(y + a[1])}A${n1(r)} ${n1(r)} 0 ${Math.abs(G.arc.sum) > 180 ? 1 : 0} ${G.arc.sum > 0 ? 1 : 0} ${n1(x + b[0])} ${n1(y + b[1])}"/>`; }
  if (G && G.a && G.b) h += `<path class="kp" stroke="${col}" d="M${P(G.a)}L${P(G.b)}"/>`;
  if (I.held && (!G || G.g !== 'draw')) { const [x, y] = v.out(I.held.p); h += `<circle class="kh" cx="${n1(x)}" cy="${n1(y)}" r="9"/>`; } if (G && G.to) { const [x, y] = v.out(G.to.p); h += `<circle class="kh" cx="${n1(x)}" cy="${n1(y)}" r="9"/>`; }
  if (G && G.v) { const w = G.v.length * 8.6 + 18, x = Math.max(w / 2 + 4, Math.min(v.w - w / 2 - 4, G.x)), y = G.y - 62 < 6 ? G.y + 52 : G.y - 62; h += `<g class="kv" transform="translate(${n1(x)} ${n1(y)})"><rect x="${n1(-w / 2)}" y="0" width="${n1(w)}" height="28" rx="9"/><text y="19.500">${G.v}</text></g>`; } return h;
}
function draw() {
  if (!BOX || !S.kit || !NB2.state.R) return; const v = view(); if (!I.p) bring(v); Object.assign(BOX.style, { left: v.st.left + 'px', top: v.st.top + 'px', width: v.w + 'px', height: v.h + 'px' });
  const [x, y] = v.out(I.p), h = `<svg>${S.kit === 'comp' ? comp(v) : `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${Math.round(I.a * 100) / 100})">${S.kit === 'ruler' ? ruler(v) : prot(v)}</g>`}<g pointer-events="none">${live(v)}</g></svg>`; if (BOX._h !== h) { BOX._h = h; BOX.innerHTML = h; } foot();
}
/* it goes with the paper, however the paper moves */
function watch() { RAF = 0; if (!S.kit) return; if (NB2.state.R && BOX) { const v = view(), s = [v.x, v.y, v.w, v.h, v.k, v.st.left, v.st.top].map(n1).join(); if (s !== SEEN) { SEEN = s; draw(); } } RAF = requestAnimationFrame(watch); }
/* into the middle of what shows, level */
function bring(v = view()) { I.a = 0; I.f = 0; I.held = null; I.p = v.in(v.st.left + (S.kit === 'ruler' ? v.w * 0.1 : S.kit === 'prot' ? v.w / 2 : v.w * 0.36), v.st.top + v.h * (S.kit === 'prot' ? 0.6 : 0.5)); if (I.r * v.k > v.w * 0.45) I.r = v.w * 0.25 / v.k; glue(); }
/* the protractor taken up on a corner lies along one of its lines, on the side the others are */
function lie() { const w = shapeAt(I.p), l = w ? K.ways(w.H, I.p).filter(q => q.name).map(q => q.t) : []; let b = null; for (const t of l) for (const a of [t, t + 180]) { const n = l.filter(q => K.read(a, q) !== null).length, e = n * 1000 - Math.abs(K.half(a)); if (!b || e > b.e) b = { e, a: K.half(a) }; } I.a = b ? b.a : 0; }
const shows = () => { const v = view(), [x, y] = v.out(I.p); return x > 8 && x < v.w - 8 && y > 8 && y < v.h - 8; };

/* ---------- fingers ---------- */
function down(e) {
  const t = e.target.closest('[data-g]'); if (!t || G || e.button) return; e.preventDefault(); e.stopPropagation(); if (t.dataset.g === 'draw' && NB2.fig.readOnly()) return; const v = view(), p = v.in(e.clientX, e.clientY), g = t.dataset.g; try { BOX.setPointerCapture(e.pointerId); } catch (x) { /* a finger already lifted */ }
  SAY = null; G = { g, id: e.pointerId, off: [I.p[0] - p[0], I.p[1] - p[1]], was: K.half(K.dirOf(I.p, p) - I.a), grip: K.dist(I.p, p) - I.r, ways: g === 'turn' ? figs().flatMap(w => K.ways(w.H, I.p)) : null, sc: scale(near()) };
  if (g === 'draw') { G.col = NB2.fig.inkColour(); if (S.kit === 'comp') { const d = K.dirOf(I.p, p); G.arc = { from: d, now: d, sum: 0 }; I.f = d; } else if (S.kit === 'ruler') { G.edge = figs().flatMap(w => K.along(w.H, I.p, I.a, long(v) / v.k)); G.tk = K.ticks(G.sc.k * v.k); G.step = G.tk.fine; G.t0 = onEdge(p, v); } else G.ways = figs().flatMap(w => K.ways(w.H, I.p)); }
  buzz(); move(e);
}
/* how far along the ruler: a point on its edge, else its own small marks */
function onEdge(p, v) { const c = Math.cos(I.a * RAD), s = Math.sin(I.a * RAD), t = (p[0] - I.p[0]) * c + (p[1] - I.p[1]) * s; let b = null, w = 11 / v.k; for (const q of G.edge) if (Math.abs(q.d - t) < w) { w = Math.abs(q.d - t); b = q; } G.to = b; return b ? b.d : Math.max(0, Math.min((long(v) - 14) / v.k, K.byHand(t / G.sc.k, G.tk, G.sc.k * v.k) * G.sc.k)); }
const hold = q => { if (q && (!I.held || K.dist(I.held.p, q.p) > 0.5)) buzz(6); I.held = q; };
function move(e) {
  if (!G || e.pointerId !== G.id) return; const v = view(), p = v.in(e.clientX, e.clientY); G.x = e.clientX - v.st.left; G.y = e.clientY - v.st.top; G.v = '';
  if (G.g === 'move') { const at = [p[0] + G.off[0], p[1] + G.off[1]], q = snap(at, 15 / v.k); hold(q); I.p = q ? q.p : at; const s = scale(near()); if (S.kit === 'comp') G.v = K.say(I.r, s, K.ticks(s.k * v.k).fine); else if (S.kit === 'ruler') G.v = ''; }
  if (G.g === 'turn') { const q = K.snapTurn(K.dirOf(I.p, p) - G.was, G.ways); if (q.to && (!G.to || G.to.t !== q.to.t)) buzz(6); G.to = q.to || null; I.a = q.t; G.v = S.kit === 'ruler' && q.to ? K.say(K.dist(I.p, q.to.p), G.sc, K.ticks(G.sc.k * v.k).fine) : `${n1(Math.abs(K.half(-I.a)) > 90 ? 180 - Math.abs(I.a) : Math.abs(I.a))}°`; }
  if (G.g === 'width') {
    const d = K.dirOf(I.p, p), far = Math.max(10 / v.k, K.dist(I.p, p) - G.grip), q = snap(K.go(I.p, d, far), 13 / v.k), s = G.sc, st = K.ticks(s.k * v.k).fine; if (q && !q.on && K.dist(q.p, I.p) > 8 / v.k) { if (!G.to) buzz(6); G.to = q; I.r = K.dist(q.p, I.p); I.f = K.dirOf(I.p, q.p); } else { G.to = null; I.f = d; I.r = Math.max(st, K.byHand(far / s.k, K.ticks(s.k * v.k), s.k * v.k)) * s.k; } G.v = K.say(I.r, s, st);
  }
  if (G.g === 'draw') {
    if (S.kit === 'comp') { G.arc = K.wind(G.arc, K.dirOf(I.p, p)); I.f = G.arc.now; G.v = K.say(I.r, G.sc, K.ticks(G.sc.k * v.k).fine); }
    else if (S.kit === 'ruler') { const t = onEdge(p, v); G.a = K.go(I.p, I.a, G.t0); G.b = K.go(I.p, I.a, t); G.v = K.say(Math.abs(t - G.t0), G.sc, G.step); }
    else { const d = K.dirOf(I.p, p), raw = K.read(I.a, d); if (raw !== null) { let b = null, w = 2.5; for (const q of G.ways) { const z = K.read(I.a, q.t); if (z !== null && Math.abs(z - raw) < w) { w = Math.abs(z - raw); b = { ...q, z }; } } G.to = b; G.deg = b ? b.z : Math.round(raw); } if (G.deg !== undefined) { G.a = I.p; G.b = K.go(I.p, I.a - G.deg, (rad(v) + 16) / v.k); const l = left(); G.v = (G.sc.about && G.to ? 'about ' : '') + `${Math.round(l ? 180 - G.deg : G.deg)}°`; } }
  }
  draw();
}
function up(e, cut) {
  if (!G || e.pointerId !== G.id) return; const q = G; G = null; if (!cut && q.g === 'draw') { try { put(q); } catch (x) { SAY = 'That could not be drawn there.'; console.error(x); } } glue(); draw();
}

/* ---------- what it leaves ---------- */
const settings = () => { const d = NB2.fig.set(); return { first: d.names[0], u: 'cm', free: false, exact: true, ...NB2.fig.paper() }; };
const FULL = 'That shape holds no more lines and arcs.', FOOTED = 'There is no room for that at the foot of this page.';
/* on the shape: a line from point to point is a line of the shape, anything else a mark that belongs to it */
function onto(w, m, ends) {
  const f = w.fig; if (ends && ends.every(q => q && q.id)) { const r = F.addLine(f, ends[0].id, ends[1].id); if (r) { NB2.fig.put(w.block, w.node, r.f); return `Line ${F.wordOf(r.f, r.ids[0])}`; } if (F.parts(f).some(p => p.t === 'seg' && p.of && ends.every(q => p.of.includes(q.id)))) return `${ends[0].name}${ends[1].name} is a line already.`; }
  const P = Object.fromEntries(['p0', 'p1'].map(i => [i, K.inFig(w.g, w.o, [w.g.pts[i][0] + w.o[0], w.g.pts[i][1] + w.o[1]])])), g = F.addSet(f, P, m.arc ? K.arcIn(w.g, w.o, m.arc) : { a: K.inFig(w.g, w.o, m.a), b: K.inFig(w.g, w.o, m.b) }); if (!g) return FULL; NB2.fig.put(w.block, w.node, g); return m.arc ? 'Arc drawn' : 'Line drawn';
}
/* on clear paper: a figure of its own, and the instrument goes to where the paper's lines put it */
function anew(m, vals, sit) {
  if (!m) return FULL; let f = m.fig; for (const [id, t, u] of vals) f = F.setVal(f, id, t, u) || f; const at = NB2.fig.place(f, m.x, m.y); if (!at) return FOOTED; const w = figs().find(q => q.node === at.node); if (w && sit) { const p = sit(w); if (p) I.p = p; } return '';
}
const spot = (w, id) => w.g.pts[id] && [w.g.pts[id][0] + w.o[0], w.g.pts[id][1] + w.o[1]], text = (l, v) => { const s = K.scaleOf(null).k; return String(K.toStep(l / s, K.ticks(s * v.k).fine)); };
function put(q) {
  const v = view(), usable = (...l) => { const w = shapeAt(...l); return w && w.fig.kind !== 'ink' && side(w) ? w : null; };
  if (q.arc) {
    if (Math.abs(q.arc.sum) < 4) return; const w = usable(I.p), arc = { c: I.p, r: I.r, from: q.arc.from, sum: q.arc.sum }; if (w) { SAY = onto(w, { arc }); return; }
    if (Math.abs(q.arc.sum) >= 359) SAY = anew(toFigure({ kind: 'circle', c: I.p, R: I.r }, settings()), [['s0', text(I.r, v), 'cm']], z => { I.r = K.dist(spot(z, 'p0'), spot(z, 'p1')); return spot(z, 'p0'); }) || 'Circle drawn'; else { const n = Math.max(8, Math.ceil(Math.abs(q.arc.sum) / 5)), l = Array.from({ length: n + 1 }, (_, i) => K.go(I.p, q.arc.from + q.arc.sum * i / n, I.r)), m = toDrawing([l], settings()), y = m && l[0][1]; SAY = anew(m, [], z => { const s = z.g.strokes[0][0]; return s && y ? [I.p[0] + s[0] + z.o[0] - l[0][0], I.p[1] + s[1] + z.o[1] - l[0][1]] : null; }) || 'Arc drawn'; } return;
  }
  if (!q.a || !q.b) return; const len = K.dist(q.a, q.b); if (len * v.k < 9) return;
  const ends = [snap(q.a, 1.5), snap(q.b, 1.5)], w = usable(q.a, q.b) || S.kit === 'ruler' && usable([(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2]); if (w) { SAY = onto(w, q, ends.map(e => (e && e.w === w ? e : null))) + (S.kit === 'ruler' ? ', ' + K.say(len, q.sc, q.step) : `, ${q.v}`); if (/already/.test(SAY)) SAY = SAY.replace(/, .*/, ''); return; }
  if (S.kit === 'ruler') { SAY = anew(toFigure({ kind: 'line', p: [q.a, q.b] }, settings()), [['s0', text(len, v), 'cm']], z => { const [a, b] = [spot(z, 'p0'), spot(z, 'p1')], one = Math.abs(K.half(K.dirOf(a, b) - K.dirOf(q.a, q.b))) < 90 ? a : b, t = K.dirOf(q.a, q.b), back = K.dist(I.p, q.a) * (Math.cos((K.dirOf(I.p, q.a) - t) * RAD) < 0 ? -1 : 1); return K.go(one, t + 180, back); }) || `Line drawn, ${text(len, v)} cm`; return; }
  const deg = q.deg; if (deg < 4 || deg > 176) { SAY = 'Draw round the rim, between 4° and 176°.'; return; } const l = left(), base = K.go(I.p, l ? I.a + 180 : I.a, len); SAY = anew(toFigure({ kind: 'angle', p: [q.b, I.p, base] }, settings()), [['a0', String(l ? 180 - deg : deg)]], z => spot(z, 'p1')) || `Angle of ${q.v} drawn`;
}

/* ---------- the card under the page ---------- */
/* the protractor reads from its left end when the shape's line lies along that side only */
function left() { const w = near(), l = w ? K.ways(w.H, I.p).map(q => K.read(I.a, q.t)).filter(z => z !== null) : []; return l.some(z => z > 179) && !l.some(z => z < 1); }
function words() {
  const w = near(), s = scale(w), v = view(), st = K.ticks(s.k * v.k).fine, of = s.own ? (s.about ? 'A rough drawing, so it can only say "about".' : `Reads ${F.figTitle(w.fig)}, drawn to scale.`) : w ? 'No lengths on this shape yet, so it can only say "about".' : 'One line space is 1 cm.';
  if (S.kit === 'comp') return [`Open to ${K.say(I.r, s, st)}`, I.held && I.held.name ? `Needle on ${I.held.name}. ${HINT.comp}` : HINT.comp];
  if (S.kit === 'ruler') { const l = w ? K.along(w.H, I.p, I.a, long(v) / v.k) : [], a = l.find(q => Math.abs(q.d) < 2 && q.name), b = a && l.filter(q => q.name && q.d > 6)[0]; return b ? [`${a.name} to ${b.name} is ${K.say(b.d - a.d, s, st)}`, s.about ? of : HINT.ruler] : ['Ruler', of]; }
  const c = w && w.H.pts.find(q => q.name && K.dist(q.p, I.p) < 2); if (c) { const l = K.ways(w.H, I.p).filter(q => q.name).map(q => ({ ...q, z: K.read(I.a, q.t) })).filter(q => q.z !== null), L = left(), base = l.find(q => (L ? q.z > 179 : q.z < 1)), o = base && l.filter(q => q !== base && Math.abs(q.z - base.z) > 2).sort((x, y) => Math.abs(x.z - base.z) - Math.abs(y.z - base.z))[0]; if (o) { const z = Math.abs(o.z - base.z), r = Math.round(z); return [`Angle ${o.name}${c.name}${base.name} is ${s.about || Math.abs(z - r) > 0.05 ? 'about ' : ''}${r}°`, HINT.prot]; } return [`Centre on ${c.name}`, 'Turn it until 0 lies along a line.']; }
  return ['Protractor', 'Put its centre on a corner, or draw round its rim.'];
}
const b = (a, t, name, cls = '', more = '') => `<button type="button" data-kt="${a}" class="${cls}" aria-label="${name}"${more}>${t}</button>`, svg = d => `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
function foot() {
  if (!FOOT || G) return; const [t, s] = SAY ? [SAY, HINT[S.kit]] : words(), can = NB2.can('undo'), turn = S.kit !== 'comp';
  const h = `<div class="ktt" role="group" aria-label="Instrument">${Object.keys(NAME).map(k => b('is ' + k, NAME[k], NAME[k], '', ` aria-pressed="${S.kit === k}"`)).join('')}<em></em>${b('undo', svg('M9 7 4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-2'), 'Undo', 'ic', can ? '' : ' disabled')}${b('done', 'Done', 'Put it away', 'main')}</div><div class="kts" role="status"><b>${t}</b><span>${s}</span></div><div class="ktn" role="group" aria-label="Move it a little">${b('l', svg('M19 12H5M11 6l-6 6 6 6'), 'A little left')}${b('u', svg('M12 19V5M6 11l6-6 6 6'), 'A little up')}${b('d', svg('M12 5v14M6 13l6 6 6-6'), 'A little down')}${b('r', svg('M5 12h14M13 6l6 6-6 6'), 'A little right')}${b('minus', turn ? svg('M5 12a7.500 7.500 0 1 1 3 6M4.500 6.500V12H10') : svg('M5 12h14'), turn ? 'Turn it back 1 degree' : 'A little closer')}${b('plus', turn ? svg('M19 12a7.500 7.500 0 1 0-3 6M19.500 6.500V12H14') : svg('M5 12h14M12 5v14'), turn ? 'Turn it on 1 degree' : 'A little wider')}</div>`;
  if (FOOT._h !== h) { const a = document.activeElement, was = FOOT.contains(a) ? a.dataset.kt : null; FOOT._h = h; FOOT.innerHTML = h; if (was) FOOT.querySelector(`[data-kt="${was}"]`)?.focus({ preventScroll: true }); }
}
function act(a) {
  SAY = null; if (a === 'done') return close(); if (a === 'undo') { NB2.undo(); return draw(); }
  if (a.startsWith('is ')) { const k = a.slice(3), same = k === S.kit; S.kit = k; DATA.kit = k; if (same || !shows() || !I.held) bring(); else if (k === 'prot') lie(); glue(); return draw(); }
  const go = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] }[a], v = view(); if (go) { I.p = [I.p[0] + go[0] / v.k, I.p[1] + go[1] / v.k]; I.held = null; }
  else if (S.kit === 'comp') { const s = scale(near()), st = K.ticks(s.k * v.k).fine; I.r = Math.max(st, K.toStep(I.r / s.k + (a === 'plus' ? st : -st), st)) * s.k; } else I.a = K.half(Math.round(I.a + (a === 'plus' ? 1 : -1)));
  glue(); draw();
}
function make() {
  if (BOX) return; BOX = document.createElement('div'); BOX.id = 'kit'; BOX.addEventListener('pointerdown', down); BOX.addEventListener('pointermove', move); BOX.addEventListener('pointerup', e => up(e)); BOX.addEventListener('pointercancel', e => up(e, true)); BOX.addEventListener('contextmenu', e => e.preventDefault());
  FOOT = document.createElement('div'); FOOT.id = 'kitfoot'; FOOT.setAttribute('role', 'group'); FOOT.setAttribute('aria-label', 'Ruler, protractor and compass'); 
  /* a button works as the finger lifts: the browser drops the click of a tap that follows a quick pull. A click without a finger is a screen reader's or a key's */
  let on = null; const btn = x => { const t = x.target.closest('[data-kt]'); return t && !t.disabled ? t.dataset.kt : null; }, press = a => { buzz(); act(a); };
  FOOT.addEventListener('pointerdown', x => { x.stopPropagation(); on = { k: btn(x), x: x.clientX, y: x.clientY }; }); FOOT.addEventListener('pointerup', x => { const o = on; on = null; if (o && o.k && btn(x) === o.k && Math.hypot(x.clientX - o.x, x.clientY - o.y) < 24) press(o.k); });
  FOOT.addEventListener('click', x => { x.stopPropagation(); if (x.detail === 0 && btn(x)) press(btn(x)); });
}
function open(k) { make(); G = null; SAY = null; I.p = null; I.on = null; I.held = null; S.kit = NAME[k] ? k : NAME[DATA.kit] ? DATA.kit : 'ruler'; render(); draw(); if (!RAF) RAF = requestAnimationFrame(watch); }
function close() { if (!S.kit) return; G = null; S.kit = null; if (BOX) { BOX.remove(); BOX._h = ''; } render(); }

window.SETKIT = {
  ready: CSS, open, close, get at() { return I; }, view,
  mount() { const w = g$('.work'); if (!S.kit || !w) { if (BOX) BOX.remove(); if (FOOT) FOOT.remove(); return; } make(); if (w.lastElementChild !== FOOT) { w.append(FOOT); fit(); } if (!BOX.isConnected) g$('#app').appendChild(BOX); },
  drawn() { follow(); draw(); },
};
