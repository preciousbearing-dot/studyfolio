/* The board of the Classroom: plays a part of a lesson (engine/boards.js) in time with her recorded voice. One clock, the recording: every stroke, tap
   and ring is an act with a start and an end on it, so the page is only ever "the picture at time t", and pausing, going back and starting anywhere come
   free. Lines are laid out by the notebook's own engine, read as InkHand strokes, and drawn on one canvas; the wrist is the pen's whole journey,
   smoothed, so it trails the nib as a real one does.
   createBoard(host, boards, { say(state), take, src, ask(id), named(id) }) → play, pause, go(board, step), next, prev, rate, mute, redraw, seek, end
     take   the times of this part's recording (engine/tie.js, made by tools/voice); without one the board keeps its own time, silent
            take.skip: the recording begins this many seconds before it (one board out of a part, room.js)
     shows  things that move on the board while she talks (showsOf in engine/boards.js), each with the src of its film
     ask    a small question mark beside a line was touched (engine/basics.js); named(id) is what it explains, for a screen reader
   Needs the classic scripts inkdata.js (STROKES, glyph) and inkskins.js (SKINS). */
import { createRenderer } from '../engine/render.js';
import { createDoc, freeCursor } from '../engine/doc.js';
import { pasteNodes } from '../engine/clip.js';
import { bind, flat, isAsk, isLine, lineNodes, parse, target, wordNodes } from '../engine/boards.js';
import { guess, tie } from '../engine/tie.js';
import { read } from './inkpen.js';
import { place, pointAt } from './inkways.js';
import { VOICE } from './voice.js';

const WIDE = 360, ROW = 36, LEFT = 24, RIGHT = 348, SIZE = 26, SIDE = 20, HZ = 60, ENV = 15;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = p => p * p * (3 - 2 * p), hyp = Math.hypot;
const el = (tag, cls, up) => { const e = document.createElement(tag); if (cls) e.className = cls; if (up) up.append(e); return e; };

/* ---------- strokes: { pts, w, c } ---------- */
const seed = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v) - 0.5; };
/* a broken line: 7 on, 5 off, the pen lifted between */
function dashes(l) { const out = []; let on = true, left = 7, cur = [l[0]]; for (let i = 1; i < l.length; i++) { let a = l[i - 1], d = Math.hypot(l[i][0] - a[0], l[i][1] - a[1]); while (d > left) { const t = left / d; a = [a[0] + (l[i][0] - a[0]) * t, a[1] + (l[i][1] - a[1]) * t]; if (on) { cur.push(a); out.push(cur); } cur = [a]; d -= left; on = !on; left = on ? 7 : 5; } left -= d; if (on) cur.push(l[i]); } if (on && cur.length > 1) out.push(cur); return out.length ? out : [l]; }
/* a line by hand is never quite straight */
function straight(pts, close, wob = 1.5) {
  const out = [], P = close ? [...pts, pts[0]] : pts;
  P.slice(1).forEach((q, i) => { const p = P[i], L = hyp(q[0] - p[0], q[1] - p[1]) || 1e-6, n = Math.max(2, Math.ceil(L / 3)), b = seed(i + p[0], p[1]) * Math.min(wob, L * 0.03); for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, o = Math.sin(t * Math.PI) * b; out.push([p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) / L * o, p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) / L * o]); } });
  return out;
}
const around = ps => [Math.min(...ps.map(p => p[0])), Math.min(...ps.map(p => p[1])), Math.max(...ps.map(p => p[0])), Math.max(...ps.map(p => p[1]))];
const join = bs => [Math.min(...bs.map(b => b[0])), Math.min(...bs.map(b => b[1])), Math.max(...bs.map(b => b[2])), Math.max(...bs.map(b => b[3]))];
const MARK = {
  o([l, t, r, b]) { const x = (l + r) / 2, y = (t + b) / 2, a = (r - l) / 2 + 6, c = (b - t) / 2 + 5, out = []; for (let i = 0; i <= 44; i++) { const k = -1.1 - i / 44 * 6.75, g = 1 + i * 0.0022; out.push([x + Math.cos(k) * a * g, y + Math.sin(k) * c * g]); } return [{ pts: out, w: 2.1 }]; },
  u([l, , r, b]) { const y = b + 4, out = []; for (let i = 0; i <= 20; i++) { const t = i / 20; out.push([l - 2 + (r - l + 6) * t, y + Math.sin(t * 5) * 1.1 - t]); } return [{ pts: out, w: 2.3 }]; },
  v([l, t, r, b]) { const y = (t + b) / 2, x = r + 30 > WIDE - 4 ? l - 40 : r; return [{ pts: straight([[x + 10, y + 2], [x + 16, y + 9], [x + 27, y - 11]]), w: 2.8 }]; },
  x([l, t, r, b]) { const y = (t + b) / 2; return [{ pts: straight([[l - 3, y + 5], [r + 4, y - 5]]), w: 2.6 }]; },
};

/* what stands over letters is drawn last: the bar of a bar number or a segment, the arrow of a vector, the arc */
function over(kind, [l, t, r], w) {
  const y = t - 3.5, out = [{ pts: kind.includes('ac-arc') ? [...Array(13)].map((_, i) => [l + (r - l) * i / 12, y + 1 - 4 * Math.sin(Math.PI * i / 12)]) : straight([[l - 0.5, y], [r + 0.5, y]]), w }];
  if (kind.includes('ac-vec')) out.push({ pts: straight([[r - 4, y - 3], [r + 0.5, y], [r - 4, y + 3]]), w });
  return out;
}

/* ---------- a line of writing, laid out by the engine, as strokes ---------- */
function writing(lab, nodes, size, x, foot, room) {
  const box = el('div', 'eng cx-eng bd-line', lab), R = createRenderer(box), got = pasteNodes(createDoc(), freeCursor(0, 0), null, nodes); box.style.fontSize = size + 'px'; R.invalidate(); R.render(got.doc, freeCursor(0, 0), null); R.caret.remove();
  const blk = box.querySelector('.blk'), O = blk.getBoundingClientRect(), k = O.width / blk.offsetWidth || 1, base = blk.querySelector('.row > .pr').getBoundingClientRect().top, chars = new Map(read(blk, k).map(c => [c.e, c]));
  const es = [...blk.querySelectorAll('.c,.pl,.pq,.bar,.rs')].filter(e => (e.classList.contains('bar') || e.classList.contains('rs') ? true : e.textContent.trim() || e.dataset.m)), rs = es.map(e => e.getBoundingClientRect()), l0 = Math.min(...rs.map(r => r.left)), wide = (Math.max(...rs.map(r => r.right)) - l0) / k, z = Math.min(1, room / wide);
  const P = (u, v) => [x + (u - (l0 - O.left) / k) * z, foot + (v - (base - O.top) / k) * z], B = r => { const [a, b] = P((r.left - O.left) / k, (r.top - O.top) / k), [c, d] = P((r.right - O.left) / k, (r.bottom - O.top) / k); return [a, b, c, d]; };
  const out = [], w = Math.max(1.5, size * 0.078 * z); let wait = [], text = '', lost = '';
  es.forEach((e, i) => {
    const q = B(rs[i]);
    if (e.classList.contains('bar')) { wait.push({ pts: straight([[q[0], q[1] + 0.7], [q[2], q[1] + 0.7]]), w: w * 0.92 }); return; }
    if (e.classList.contains('rs')) { const t = B(e.parentElement.getBoundingClientRect()), h = (q[3] - q[1]) / 20, u = (q[2] - q[0]) / 10, top = q[1] + 1.2 * h; wait.push({ pts: straight([[q[0] + 0.6 * u, q[1] + 12 * h], [q[0] + 3 * u, q[1] + 10.6 * h], [q[0] + 6 * u, q[1] + 19 * h], [q[0] + 9.4 * u, top], [t[2], top]], false, 0.8), w: w * 0.92 }); return; }
    const c = chars.get(e), sign = e.dataset.m || e.textContent, t = sign === '-' ? '−' : sign; let st;
    if (c) { const p = place(c), g = p.g; st = g.items[0].sk.map(s => ({ pts: s.pts.map(a => P(...pointAt(p, a[0], a[1]))), w: Math.max(1.4, p.pw * p.s * z) })); const a = P(...pointAt(p, 0, g.top)), b = P(...pointAt(p, g.w, Math.min(g.bot, 136))); q[0] = Math.min(a[0], b[0]); q[1] = a[1]; q[2] = Math.max(a[0], b[0]); q[3] = b[1]; }
    else if (e.classList.contains('pl') || e.classList.contains('pq')) { const L = e.classList.contains('pl'), a = L ? q[2] - 1.5 : q[0] + 1.5, m = L ? q[0] + 0.5 : q[2] - 0.5, pts = []; for (let n = 0; n <= 16; n++) { const v = n / 16; pts.push([a + (m - a) * Math.sin(v * Math.PI) ** 0.7, q[1] + (q[3] - q[1]) * (0.04 + v * 0.92)]); } st = [{ pts, w }]; }
    else { st = []; lost += t; }
    out.push({ t, box: q, strokes: [...wait, ...st] }); wait = []; text += t;
    const ac = e.closest('.ac'); if (ac) { ac._n = (ac._n || 0) + 1; if (!es.slice(i + 1).some(d => ac.contains(d))) out[out.length - 1].strokes.push(...over(ac.className, join(out.slice(-ac._n).map(d => d.box)), w * 0.92)); }
  });
  if (wait.length && out.length) out[out.length - 1].strokes.push(...wait);
  const full = join(out.map(c => c.box)); box.remove();
  return { chars: out, text, lost, box: full, right: x + wide * z, up: foot - Math.min(full[1], foot - size * 0.5), down: Math.max(0, full[3] - foot) };
}

/* ---------- a board is laid out: everything that will ever be on it, and where each mark's pen goes ---------- */
function lay(lab, board) {
  const things = [], rough = [], acts = []; let y = 0, last = null, parts = {};
  const hits = (a, b) => a[0] < b[2] + 8 && b[0] < a[2] + 8 && a[1] < b[3] && b[1] < a[3];
  const line = (nodes, kind, c, src) => {
    const small = kind === 'k', size = small ? SIDE : kind === 'title' ? 24 : SIZE; let foot, it;
    if (small) {
      it = writing(lab, nodes, size, 0, 0, 150); const w = it.right, from = last ? last.rows[0] : y, x = RIGHT - 6 - w; const tall = Math.max(1, Math.ceil((it.up - 8) / ROW)), low = it.down > 9 ? 1 : 0; let r = from;
      for (; r < 60; r++) { const q = [x, r * ROW + 6, RIGHT, (r + tall + low) * ROW - 6]; if (!things.some(t => hits(q, t.room)) && !rough.some(t => hits(q, t.room))) break; }
      foot = (r + tall) * ROW - 4; it = writing(lab, nodes, size, x, foot, 150); it.room = [x, r * ROW + 6, RIGHT, (r + tall + low) * ROW - 6]; it.rows = [r, r + tall + low]; rough.push(it);
    } else {
      it = writing(lab, nodes, size, LEFT, 0, RIGHT - LEFT); const tall = Math.max(1, Math.ceil((it.up - 3) / ROW)), low = it.down > 11 ? 1 : 0; let r = y; while (rough.some(t => hits([LEFT, r * ROW + 6, it.right, (r + tall + low) * ROW - 6], t.room))) r++;
      foot = (r + tall) * ROW - 4; it = writing(lab, nodes, size, LEFT, foot, RIGHT - LEFT); it.room = [LEFT, r * ROW + 6, it.right, (r + tall + low) * ROW - 6]; it.rows = [r, r + tall + low]; y = r + tall + low; things.push(it); last = it;
    }
    it.src = src; it.words = kind === 't' || kind === 'title'; it.c = kind === 'title' ? 'v' : c || (small ? 'side' : 'ink'); it.all = kind; return it;
  };
  const block = (w, h) => { let r = y; const q = () => [LEFT, r * ROW + 6, LEFT + w, r * ROW + h]; while (rough.some(t => hits(q(), t.room))) r++; const n = Math.ceil(h / ROW), it = { room: q(), rows: [r, r + n], chars: [], box: q() }; y = r + n; things.push(it); last = it; return [LEFT, r * ROW]; };
  const strokesOf = t => t.chars.flatMap(c => c.strokes);
  /* a title may hold a power: "When x² has a number in front" */
  const said = board.t.replace(/[⁰¹²³⁴-⁹]+/g, m => '^' + [...m].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')), heading = () => (said === board.t ? wordNodes(said) : lineNodes(['w', said]));
  const title = line(heading(), 'title', '', board.t), seen = [title]; let none = '';
  const find = (what, src) => {
    if (what[0] === '#') return parts[what.slice(1)];
    for (let i = seen.length - 1; i >= 0; i--) { const L = seen[i]; if (src !== undefined && L.src !== src) continue; const q = target(what, L.words), at = L.text.lastIndexOf(q.t); if (at < 0) continue; const cs = L.chars.slice(at + q.at, at + q.at + q.n), b = join(cs.map(c => c.box)); return { box: b, way: [[b[0], b[3] + 4], [b[2], b[3] + 4]] }; }
    return null;
  };
  const marks = bind(board).marks, made = {};
  const start = a => { const i = a.step + ':' + a.act; if (made[i]) return made[i]; const A = board.s[a.step][a.act + 1]; let it; if (isLine(A)) { it = line(lineNodes(A), A[0], A[2], A[1]); seen.push(it); } else if (A[0] === 'g') it = graph(A[1]); return (made[i] = it || { kind: A[0] }); };
  function graph(g) {
    const [X, Y] = g.ax, nx = (X[1] - X[0]) / X[2], ny = (Y[1] - Y[0]) / Y[2], u = Math.min(204 / nx, 28, 236 / ny), W = u * nx, H = u * ny, [l, t0] = block(W + 14, H + 26), t = t0 + 14, px = v => l + (v - X[0]) / X[2] * u, py = v => t + H - (v - Y[0]) / Y[2] * u, f = (c, v) => (c[0] * v + c[1]) * v + c[2];
    parts = {}; const paper = { l, t, W, H, u, nx, ny, px, py, X, Y, x0: px(0), y0: py(0) }, xs = straight([[l, py(0)], [l + W, py(0)]]), ys = straight([[px(0), t + H], [px(0), t]]);
    parts.axes = { paper, strokes: [{ pts: xs, w: 1.6, c: 'num' }, { pts: ys, w: 1.6, c: 'num' }], box: [l, t, l + W, t + H], way: [[l, py(0)], [l + W, py(0)]] }; parts.xaxis = { strokes: [], box: [l, py(0) - 4, l + W, py(0) + 4], way: parts.axes.way };
    g.c.forEach((c, i) => { const runs = []; let pts = null; const n = c[0] ? 110 : 40; for (let j = 0; j <= n; j++) { const v = g.x[0] + (g.x[1] - g.x[0]) * j / n, w = f(c, v); if (w > Y[1] + 1e-6 || w < Y[0] - 1e-6) { pts = null; continue; } if (!pts) runs.push((pts = [])); pts.push([px(v), py(w)]); } const all = runs.flat(), mid = all[Math.floor(all.length * 0.8)]; parts['c' + (i + 1)] = { strokes: runs.filter(r => r.length > 1).map(p => ({ pts: p, w: 2.6, c: 'mvp'[i] })), box: [mid[0] - 5, mid[1] - 5, mid[0] + 5, mid[1] + 5], way: [all[0], all[all.length - 1]], along: all }; });
    (g.dots || []).forEach((v, i) => { const p = [px(v), py(f(g.c[0], v))]; parts['dot' + (i + 1)] = { strokes: [{ pts: [p, [p[0] + 0.6, p[1] + 0.3], [p[0], p[1] + 0.6], p], w: 7, c: 'p' }], box: [p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5] }; }); if (g.dots) { const ds = g.dots.map((_, i) => parts['dot' + (i + 1)]); parts.dots = { strokes: ds.flatMap(d => d.strokes), box: join(ds.map(d => d.box)) }; }
    return { kind: 'g' };
  }
  let place = null;
  function figure(f) {
    const [x, y0] = block(f.w, f.h + 12), t0 = y0 + 10; parts = {}; if (f.parts.scene) place = { x: 0, y: t0 - 2, h: f.h };
    for (const [n, q] of Object.entries(f.parts)) {
      const c = q.c || 'ink', at = p => [x + p[0], t0 + p[1]];
      if (q.t) { const p = at(q.at), w = writing(lab, /[\^√/]/.test(q.t) ? lineNodes(['w', q.t]) : wordNodes(q.t), q.size || 21, p[0], p[1], 200); parts[n] = { strokes: strokesOf(w).map(s => ({ ...s, c })), box: w.box }; none += w.lost; }
      else if (q.way) { const w = q.way.map(at); parts[n] = { strokes: [], box: around(w), way: w }; }
      else { const l = q.l.map(at); const w = q.thin ? 1 : q.thick ? 4.4 : 2.2; parts[n] = { strokes: (q.dash ? dashes(l) : [straight(l, q.close)]).map(pts => ({ pts, w, c: q.thin && !q.c ? 'num' : c })), box: around(l), way: [l[0], l[1]], fill: q.fill && l, c }; }
    }
  }
  /* the acts in order: lines, figures and graphs take their places as they come */
  const pens = marks.map(m => {
    const A = m.act < 0 ? null : board.s[m.step][m.act + 1];
    /* a figure stands before the first mark that comes after it */
    if (A) board.s[m.step].slice(1, m.act + 1).forEach((q, i) => { const id = m.step + ':' + i; if (q[0] === 'f' && !made[id]) { made[id] = { kind: 'f' }; figure(q[1]); } });
    /* the place of what moves is kept from the beginning, right under the title */
    if (!A) board.s.forEach((q, k) => q.slice(1).forEach((x, i) => { if (x[0] === 'f' && x[1].parts.scene) { made[k + ':' + i] = { kind: 'f' }; figure(x[1]); } }));
    if (!A) return pen('title', { strokes: strokesOf(title), c: 'v', box: title.box });
    if (isLine(A)) { const it = start(m), cs = it.chars.slice(m.from, m.to === Infinity ? undefined : m.to); return pen(A[0], { strokes: cs.flatMap(c => c.strokes), c: it.c, box: join(cs.map(c => c.box)) }); }
    if (A[0] === 'g') { start(m); return pen('g', { ...parts.axes, c: 'num' }); }
    if (A[0] === 'd') { const ps = A[1].split(' ').map(n => parts[n.slice(1)]), fills = ps.filter(p => p.fill).map(p => [p.fill, p.c]); return pen('d', { strokes: ps.flatMap(p => p.strokes), box: join(ps.map(p => p.box)), c: 'ink', fills }); }
    const at = find(A[1], A[3]) || { box: [LEFT, 0, LEFT + 10, 10], way: [[LEFT, 5], [LEFT + 10, 5]], none: true }, c = A[2] || (A[0] === 'o' || A[0] === 'x' ? 'p' : 'm'); if (at.none) none += ' ' + A[1];
    if (A[0] === 'p' || A[0] === 's') return pen(A[0], { ...at, strokes: null, c });
    return pen(A[0], { strokes: MARK[A[0]](at.box), box: at.box, c });
  });
  /* the small question marks: at the right end of the line that is meant, before it when that place is taken, or in the margin */
  const taken = [...things, ...rough].map(t => t.box), asks = [];
  board.s.forEach((s, k) => s.slice(1).filter(isAsk).forEach(a => {
    const L = a[2] === undefined ? [...seen].reverse().find(l => l !== title && s.some(q => q[1] === l.src)) || seen[seen.length - 1] : [...seen].reverse().find(l => (a[3] === undefined || l.src === a[3]) && l.text.includes(target(a[2], l.words).t)); if (!L) { none += ' ?' + a[2]; return; }
    const cy = (L.box[1] + L.box[3]) / 2, free = x => x > 28 && x < RIGHT && !taken.some(b => b[0] < x + 13 && b[2] > x - 13 && b[1] < cy + 12 && b[3] > cy - 12) && !asks.some(q => hyp(q.x - x, q.y - cy) < 26); const x = [L.box[2] + 17, L.box[0] - 17].find(free) ?? 13; asks.push({ step: k, aloud: a[0] === '?', id: a[1], x, y: cy });
  }));
  const bottom = Math.max(y, ...rough.map(r => r.rows[1])) * ROW + 12;
  return { pens, asks, place, h: bottom, lines: seen.map(l => [l.text, l.all === 'title' ? flat(heading()) : flat(l.words ? wordNodes(l.src) : lineNodes(['w', l.src]))]), lost: seen.map(l => l.lost).join('') + none, boxes: [...things, ...rough].map(t => ({ box: t.box, room: t.room, t: t.text || '' })) };
}

/* ---------- a mark of the pen: where the nib is at p from 0 to 1, and how much is drawn ---------- */
const HOP = 0.55;      /* a move in the air costs this much of its length: the pen is quicker off the paper */
function pen(kind, th) {
  const [l, t, r, b] = th.box, a = { kind, c: th.c, box: th.box, fills: th.fills, paper: th.paper };
  if (kind === 'p') { const x = (l + r) / 2 + 1, y = b - t > 60 ? (t + b) / 2 : b + 3; a.at = p => [x, y, p < 0.12 || p > 0.62 ? 1 : 0.5 + 0.5 * Math.cos((p - 0.12) / 0.5 * Math.PI * 4)]; a.glow = [l, t, r, b]; a.len = 0; return a; }
  if (kind === 's') {
    const w = th.along || straight(th.way, false, 0), at = [0]; for (let i = 1; i < w.length; i++) at.push(at[i - 1] + hyp(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1])); const L = at[at.length - 1] || 1;
    a.upto = p => { const d = soft(clamp((p - 0.08) / 0.84)) * L; let i = 1; while (i < w.length - 1 && at[i] < d) i++; const k = clamp((d - at[i - 1]) / ((at[i] - at[i - 1]) || 1)); return [...w.slice(0, i), [w[i - 1][0] + (w[i][0] - w[i - 1][0]) * k, w[i - 1][1] + (w[i][1] - w[i - 1][1]) * k]]; };
    a.at = p => { const u = a.upto(p), q = u[u.length - 1]; return [q[0], q[1], p < 0.08 || p > 0.92 ? 0.5 : 0.12]; }; a.slide = true; a.len = L; return a;
  }
  const seg = []; let len = 0, last = null;
  for (const s of th.strokes) { const P = s.pts; if (last) { const h = hyp(P[0][0] - last[0], P[0][1] - last[1]) * HOP; seg.push({ air: true, a: last, b: P[0], f: len, len: h || 0.01 }); len += h || 0.01; } let L = 0; const at = P.map((p, k) => (k ? (L += hyp(p[0] - P[k - 1][0], p[1] - P[k - 1][1])) : 0)); seg.push({ pts: P, at, f: len, len: L || 0.1, w: s.w, c: s.c }); len += L || 0.1; last = P[P.length - 1]; }
  if (!seg.length) seg.push({ pts: [[l, b], [l + 0.1, b]], at: [0, 0.1], f: 0, len: 0.1, w: 0.01 });
  a.len = len || 0.1; a.seg = seg;
  a.at = p => { const d = clamp(p) * a.len; let g = seg[0]; for (const q of seg) { if (q.f > d + 1e-6) break; g = q; } const e = clamp((d - g.f) / g.len); if (g.air) return [g.a[0] + (g.b[0] - g.a[0]) * soft(e), g.a[1] + (g.b[1] - g.a[1]) * soft(e), Math.sin(e * Math.PI) * 0.35]; const v = e * g.at[g.at.length - 1]; let i = 1; while (i < g.at.length - 1 && g.at[i] < v) i++; const x = g.pts[i - 1], y = g.pts[i] || x, k = clamp((v - g.at[i - 1]) / ((g.at[i] - g.at[i - 1]) || 1)); return [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, 0]; };
  return a;
}

export function createBoard(host, boards, { say = () => {}, take = null, src = '', ask = null, named = String, shows = [] } = {}) {
  host.textContent = '';
  const cv = el('canvas', 'bd-cv', host), shade = el('i', 'bd-shade', host), hand = el('div', 'bd-hand', host), img = el('img', '', hand), lab = el('div', 'bd-lab', host), g = cv.getContext('2d');
  for (const e of [cv, hand, shade, lab]) e.setAttribute('aria-hidden', 'true');
  const SK = SKINS.elegant; img.alt = ''; img.src = SK.src; img.width = SK.w; img.height = SK.h;      /* her own hand, whatever his is in the notebook */
  const B = boards.map(b => lay(lab, b)), needs = B.map(b => b.pens.map(p => ({ kind: p.kind, len: p.len, from: p.at(0).slice(0, 2), to: p.at(1).slice(0, 2) }))); lab.remove();
  const own = !take; if (own) { const q = guess(boards); take = tie(boards, needs, q); }
  const T = take.boards, SKIP = take.skip || 0, END = take.end, env = take.env || '', acts = []; B.forEach((b, n) => b.pens.forEach((p, m) => acts.push(Object.assign(p, { b: n, t0: T[n].a[m][0], t1: T[n].a[m][1] }))));
  const bindOf = boards.map(b => bind(b).marks), until = n => (n + 1 < T.length ? T[n + 1].t : END), doneAt = n => { const l = acts.filter(a => a.b === n); return Math.min(until(n) - 0.46, (l.length ? l[l.length - 1].t1 : T[n].t) + 0.7); };
  let z = [], ox = [], now = 0, playing = false, over = false, rate = 1, mute = false, dead = false, raf = 0, was = 0, told = '', css = {};
  const boardAt = t => { let n = 0; while (n + 1 < T.length && t >= T[n + 1].t) n++; return n; }, stepAt = (n, t) => { let k = 0; while (k + 1 < T[n].s.length && t >= T[n].s[k + 1] - 0.01) k++; return k; };
  const state = () => { const b = boardAt(now), step = stepAt(b, now); return { board: b, step, boards: boards.length, steps: boards[b].s.length, playing, over, text: parse(boards[b].s[step][0]).say, title: boards[b].t, ask: asked(b) }; };
  /* what she has just asked "you understand this, right?" about: for as long as she is on that sentence, and never shorter than six seconds */
  const asked = b => { let id = ''; for (const q of B[b].asks) if (q.aloud) { const s = T[b].s[q.step], e = T[b].s[q.step + 1] ?? until(b) - 0.5; if (now >= s && now < Math.max(e, s + 6)) id = q.id; } return id; };
  const marks = ask ? B.map((b, n) => b.asks.map(q => { const e = el('button', 'bd-ask', host); e.type = 'button'; e.setAttribute('aria-label', 'Explain: ' + named(q.id)); e.hidden = true; e.onclick = v => { v.stopPropagation(); ask(q.id); }; const l = B[n].pens.reduce((t, p, m) => (bindOf[n][m].step <= q.step ? T[n].a[m][1] : t), T[n].s[q.step]); return { e, q, t: Math.min(l, until(n) - 0.6) }; })) : [];
  const putMarks = n => marks.forEach((l, i) => l.forEach(({ e, q, t }) => { const on = i === n && now >= t && (n + 1 >= T.length || now < T[n + 1].t - 0.45); if (e.hidden === on) e.hidden = !on; if (on) e.style.transform = `translate(${(Math.max(12, ox[n] + q.x * z[n]) - 22).toFixed(1)}px,${(q.y * z[n] - 22).toFixed(1)}px)`; }));
  const tell = force => { if (dead) return; const s = state(), k = JSON.stringify(s); if (force || k !== told) { told = k; say(s); } };

  /* ---------- the demonstration table: under the ink, held to her voice like the pen ---------- */
  const films = shows.filter(s => T[s.b] && s.src).map(s => { const v = el('video', 'bd-film', host); host.insertBefore(v, cv); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('role', 'img'); v.setAttribute('aria-label', s.say); v.hidden = true; v.disableRemotePlayback = true; v.src = s.src; v.onerror = () => { f.lost = true; v.hidden = true; }; const f = { s, v }; v.onloadeddata = () => { if (!playing) draw(); }; return f; });
  /* scenes worked out live share one drawing surface; three.js comes only when a class has one */
  const lives = shows.filter(s => T[s.b] && s.live), glass = lives.length ? el('canvas', 'bd-film bd-live', host) : null; let stage = null, shown = '';
  if (glass) { host.insertBefore(glass, cv); glass.hidden = true; glass.setAttribute('role', 'img'); import('./show/stage.js').then(async m => { const s = await m.createStage(glass); if (dead) { s.end?.(); return; } if (!s.ok) return; for (const l of lives) await s.set(l); stage = s; draw(); }).catch(e => { console.warn('the scene cannot be shown', e); }); }
  function act(t, still, away) {
    const n = boardAt(t), s = stage && lives.find(l => l.b === n && t >= l.from && t < l.to + 0.7), at = s && B[s.b].place; if (glass.hidden === !!at) glass.hidden = !at; if (!at) return;
    const w = WIDE * z[s.b], h = s.h * z[s.b], come = still ? 1 : soft(clamp((t - s.from) / 0.7)), go = still ? 0 : soft(clamp((t - s.to) / 0.7)); if (shown !== s.live + s.b) { shown = s.live + s.b; glass.setAttribute('aria-label', s.say); }
    glass.style.opacity = (come * (1 - go)).toFixed(3); glass.style.width = w + 'px'; glass.style.height = h + 'px'; glass.style.transform = `translate(${(ox[s.b] - away).toFixed(1)}px,${(at.y * z[s.b] + (1 - come) * 14).toFixed(1)}px)`; if (!stage.draw(s, t, Math.round(w), Math.round(h), still)) glass.hidden = true;
  }
  function table(t, still, away) {
    if (glass) act(t, still, away);      /* the page is turned with everything on it */
    for (const f of films) {
      const { s, v } = f, on = !f.lost && t >= s.from && t < s.to + 0.8; if (v.hidden === on) v.hidden = !on; if (!on) { if (!v.paused) v.pause(); continue; }
      const come = soft(clamp((t - s.from) / 0.8)), go = still ? 0 : soft(clamp((t - s.to) / 0.8)), at = still ? s.still : clamp(t - s.at, 0, s.len - 0.04);
      v.style.opacity = (still ? 1 : come * (1 - go)).toFixed(3); v.style.width = WIDE * z[s.b] + 'px'; v.style.height = s.h * z[s.b] + 'px'; v.style.transform = `translate(${ox[s.b].toFixed(1)}px,${((s.y + (still ? 0 : (1 - come) * 22 + go * 16)) * z[s.b]).toFixed(1)}px)`;
      if (v.readyState < 1) continue; const runs = playing && !still && t > s.at && t < s.at + s.len - 0.08, off = at - v.currentTime;
      if (runs) { if (v.playbackRate !== rate) v.playbackRate = rate; if (Math.abs(off) > 0.25 && !v.seeking) v.currentTime = at; if (v.paused) v.play().catch(() => { /* it is set frame by frame then */ }); else if (Math.abs(off) > 0.05) v.playbackRate = clamp(rate * (1 + off), 0.25, 4); }
      else { if (!v.paused) v.pause(); if (Math.abs(off) > 0.03 && !v.seeking) v.currentTime = at; }
    }
  }

  /* ---------- the voice ---------- */
  const au = own || !src ? null : new Audio(); let broken = !au, from = -1, still = 0; if (au) { au.preload = 'auto'; au.preservesPitch = true; au.src = src; au.onerror = () => { broken = true; was = 0; }; au.onpause = () => { if (playing && !au.ended && !broken && !dead) api.pause(); }; }
  const sound = () => { if (broken) return; au.playbackRate = rate; au.muted = mute; from = now; still = 0; try { if (Math.abs(au.currentTime - SKIP - now) > 0.03) au.currentTime = now + SKIP; } catch (e) { /* not loaded yet: it is set again when it plays */ } const p = au.play(); if (p) p.catch(e => { if (e.name !== 'AbortError') broken = true; }); };
  /* the picture's clock runs by itself and is held to the recording: what a phone says of its sound comes in steps */
  function clock(stamp) {
    const dt = was ? Math.min(0.25, (stamp - was) / 1000) : 0; was = stamp; if (broken) { now += dt * rate; return; } if (au.ended) { now = END; return; }
    /* a phone that never gives the sound: after a while the board goes on without it */
    still += dt; if (still > 6) { broken = true; au.pause(); return; } if (au.readyState < 3 || au.seeking) return;
    const heard = au.currentTime - SKIP; if (from >= 0) { if (heard <= from + 0.001 && Math.abs(heard - from) < 0.2) return; if (Math.abs(heard - from) > 0.6) { au.currentTime = from + SKIP; return; } from = -1; }
    still = 0; now += dt * rate; const off = heard - now; if (Math.abs(off) > 0.2) now = heard; else now += off * 0.12;
  }

  /* ---------- the pen's journey, sixty times a second, in units of the page ---------- */
  const N = Math.ceil(END * HZ) + 2, X = new Float32Array(N), Y = new Float32Array(N), L = new Float32Array(N), S = new Float32Array(N), H = n => B[n].h;
  /* she comes in from the side; when the first word is written at once, her hand is by its place already */
  { let i = 0; const far = [WIDE + 90, 400, 1], b0 = acts[0], soon = b0 ? clamp(b0.t0 / 0.9) : 1, p0 = b0 ? b0.at(0) : far, near = [Math.min(p0[0] + 60, WIDE), p0[1] + 30, 1], off = far.map((v, k) => near[k] + (v - near[k]) * soon), rest = (a, c) => { const q = a.at(1), b = a.box, l = B[a.b].place; if (l && b[1] < l.y) { const w = c && c.b === a.b ? c.at(0) : null; return w ? [w[0] + 18, w[1] + 16, 1] : [WIDE + 130, q[1], 1]; } /* what moves is never under her hand: she waits below it, where she writes next, or goes off the board and watches */ const x = Math.max(q[0], b[2]) + 16; /* no room beside it: she waits under it, so that its end can be read */ return x > WIDE - 40 ? [WIDE - 70, b[3] + 24, 1] : [Math.max(0, x), q[1] + 15, 1]; };
    const go = (A, C, e) => { const k = soft(e), up = Math.sin(e * Math.PI) * 0.6; return [A[0] + (C[0] - A[0]) * k, A[1] + (C[1] - A[1]) * k - up * 5, Math.min(1.2, Math.max(A[2] + (C[2] - A[2]) * k, up + 0.15))]; };
    for (let n = 0; n < N; n++) {
      const t = n / HZ; while (i < acts.length && t >= acts[i].t1) i++; const b = acts[i], a = acts[i - 1]; let q, still = 0;
      if (b && t >= b.t0) q = b.at((t - b.t0) / (b.t1 - b.t0));
      else {
        const A0 = a ? a.at(1) : off, R = a ? rest(a, b) : off, to = b ? b.at(0) : null, flip = b && a && b.b !== a.b, A = a ? a.t1 : 0, dist = to ? hyp(to[0] - A0[0], to[1] - A0[1]) : 0, gap = (b ? b.t0 : END) - A, trip = Math.min(gap, a ? clamp(0.16 + dist * 0.0021, 0.18, 0.62) : 1.5) || 0.01;
        if (to && gap < trip + 0.7) q = go(A0, to, clamp((t - (b.t0 - Math.min(gap, trip * 1.25))) / (Math.min(gap, trip * 1.25) || 0.01)));
        else { const back = 0.5, left = b ? b.t0 - trip - t : 9; q = t - A < back && a ? go(A0, R, (t - A) / back) : [...R]; if (to && left < 0) q = go(R, to, clamp((t - b.t0 + trip) / trip)); else still = clamp((t - A) / back) * clamp(left / 0.3); if (!b) { const o = clamp((t - (END - 1.2)) / 0.9); q = [q[0] + soft(o) * (WIDE + 90 - q[0]), q[1], q[2]]; } }
        if (flip) { const o = soft(clamp(1 - Math.abs(t - T[b.b].t) / 0.45)); q = [q[0] + o * 150, q[1] + o * 30, Math.max(q[2], o)]; }
      }
      X[n] = q[0]; Y[n] = q[1]; L[n] = q[2]; S[n] = still;
    } }
  const smooth = A => { const w = 11, out = new Float32Array(N); for (let n = 0; n < N; n++) { let s = 0, m = 0; for (let k = -w; k <= w; k++) { const u = 1 - (k / (w + 1)) ** 2; s += A[clamp(n + k, 0, N - 1)] * u; m += u; } out[n] = s / m; } return out; }, WX = smooth(X), WY = smooth(Y);
  const pick = (A, t) => { const i = clamp(t * HZ, 0, N - 1.001), k = Math.floor(i); return A[k] + (A[k + 1] - A[k]) * (i - k); }, loud = t => { const i = clamp(t, 0, END) * ENV, k = Math.floor(i), e = j => (parseInt(env[j] || '0', 36) || 0) / 30; return e(k) + (e(k + 1) - e(k)) * (i - k); };
  const ARM = [560, 210];      /* the wrist from the nib, in dots of the picture */
  function place(t, n) {
    if (calm()) { hand.style.opacity = shade.style.opacity = 0; return; }
    const still = pick(S, t), v = loud(t), l = pick(L, t); let x = pick(X, t), y = pick(Y, t), wx = pick(WX, t), wy = pick(WY, t);
    /* resting, she talks with her hand: it sways with her voice and is never quite still */
    x += still * (Math.sin(t * 1.7) * 2.2 + Math.sin(t * 4.1) * v * 4); y += still * (Math.sin(t * 1.3 + 1) * 1.6 - v * 8); wx += still * Math.sin(t * 1.1) * 2; wy += still * (Math.sin(t * 0.9) * 2 - v * 3);
    for (const [a, b] of take.laughs || []) if (t > a && t < b) { const k = Math.sin((t - a) / (b - a) * Math.PI); y -= Math.abs(Math.sin((t - a) * 15)) * 4 * k * Math.max(still, 0.3); wy -= Math.abs(Math.sin((t - a) * 15 - 0.6)) * 3 * k; }
    /* pages of different height are drawn at different sizes: the hand passes from one to the other while the page turns */
    const m = [n - 1, n + 1].find(q => T[q] && Math.abs(t - T[Math.max(q, n)].t) < 0.45), mix = m === undefined ? 0 : 0.5 - Math.abs(t - T[Math.max(m, n)].t) / 0.9, sc = z[n] + ((z[m] ?? z[n]) - z[n]) * mix, x0 = ox[n] + ((ox[m] ?? ox[n]) - ox[n]) * mix;
    const u = 0.108, ax = ARM[0] * u, ay = ARM[1] * u, dx = wx + ax - x, dy = wy + ay - y, turn = clamp(Math.atan2(dy, dx) - Math.atan2(ay, ax), -0.3, 0.3), grow = clamp(hyp(dx, dy) / hyp(ax, ay), 0.95, 1.05) * (1 + l * 0.025) * u * sc;
    hand.style.opacity = 1; hand.style.transform = `translate(${(x0 + x * sc).toFixed(2)}px,${((y - l * 7) * sc).toFixed(2)}px) rotate(${(turn * 57.3).toFixed(2)}deg) scale(${grow.toFixed(4)}) translate(${-SK.x}px,${-SK.y}px)`;
    shade.style.transform = `translate(${(x0 + (x + l * 7) * sc).toFixed(1)}px,${((y + l * 4) * sc).toFixed(1)}px) scale(${(0.7 + l * 0.7).toFixed(2)})`; shade.style.opacity = x > WIDE + 20 ? 0 : (0.34 - l * 0.16).toFixed(2);
  }

  /* ---------- the page ---------- */
  const col = c => css[c] || (css[c] = getComputedStyle(host).getPropertyValue('--bd-' + c).trim() || '#000'), neat = v => String(v).replace('-', '−');
  function paper(p, a) {
    g.globalAlpha = a; g.strokeStyle = col('net'); g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= p.nx + 1e-9; i++) { g.moveTo(p.l + i * p.u, p.t); g.lineTo(p.l + i * p.u, p.t + p.H); } for (let i = 0; i <= p.ny + 1e-9; i++) { g.moveTo(p.l, p.t + i * p.u); g.lineTo(p.l + p.W, p.t + i * p.u); } g.stroke();
    g.fillStyle = col('num'); g.font = '500 9.5px Inter, sans-serif'; g.textAlign = 'center'; for (let i = 1; i < p.nx; i++) { const v = +(p.X[0] + i * p.X[2]).toFixed(6); if (v) g.fillText(neat(v), p.px(v), p.y0 + 12); } g.textAlign = 'right'; for (let i = 1; i < p.ny; i++) { const v = +(p.Y[0] + i * p.Y[2]).toFixed(6); if (v) g.fillText(neat(v), p.x0 - 4, p.py(v) + 3.5); }
    g.font = 'italic 500 13px Fraunces, Georgia, serif'; g.textAlign = 'left'; g.fillText('x', p.l + p.W + 4, p.y0 + 4); g.fillText('y', p.x0 + 5, p.t + 3); g.globalAlpha = 1;
  }
  function ink(a, p) {
    const d = p * a.len; for (const s of a.seg) { if (s.f >= d && p < 1) break; if (s.air) continue; g.strokeStyle = col(s.c || a.c); g.lineWidth = s.w; g.beginPath(); const v = p >= 1 ? Infinity : (d - s.f) / s.len * s.at[s.at.length - 1], P = s.pts; g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) { if (s.at[i] <= v) g.lineTo(P[i][0], P[i][1]); else { const k = (v - s.at[i - 1]) / ((s.at[i] - s.at[i - 1]) || 1); if (k > 0) g.lineTo(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k); break; } } g.stroke(); }
  }
  function draw() {
    if (!z.length) return; const t = now, n = boardAt(t), dpr = cv.width / (host.clientWidth || 1), k = z[n] * dpr, gone = n + 1 < T.length ? soft(clamp((t - T[n + 1].t + 0.45) / 0.45)) : 0, still = calm();
    host.style.setProperty('--bd-row', ROW * z[n] + 'px'); host.style.setProperty('--bd-x', ox[n] + 15 * z[n] + 'px'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, ox[n] * dpr - (still ? 0 : gone * cv.width), 0); g.lineCap = g.lineJoin = 'round';
    const mine = acts.filter(a => a.b === n && t >= a.t0), pOf = a => (still ? 1 : clamp((t - a.t0) / (a.t1 - a.t0)));
    for (const a of mine) { const p = pOf(a), fade = clamp(1.4 - (t - a.t1) / 0.5) * clamp(p / 0.15); if (a.paper) paper(a.paper, clamp(p * 2));
      for (const [f, c] of a.fills || []) { g.globalAlpha = p * 0.16; g.fillStyle = col(c); g.beginPath(); f.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.fill(); g.globalAlpha = 1; }
      if (a.glow && fade > 0) { const [l, u, r, b] = a.glow; g.globalAlpha = Math.min(1, fade) * 0.34; g.fillStyle = col('glow'); g.beginPath(); g.roundRect(l - 4, u - 4, r - l + 8, b - u + 8, 7); g.fill(); g.globalAlpha = 1; }
      if (a.slide && fade > 0) { g.globalAlpha = Math.min(1, fade) * 0.55; g.strokeStyle = col('glow'); g.lineWidth = 7; g.beginPath(); a.upto(p).forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); g.globalAlpha = 1; } }
    for (const a of mine) if (a.seg) ink(a, pOf(a)); place(t, n); putMarks(n); if (films.length || glass) table(t, still, still ? 0 : gone * host.clientWidth);
  }
  function fit() {
    const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(2.5, devicePixelRatio || 1); if (!w || !h) return; z = B.map(b => Math.min(w / WIDE, h / b.h, 1.6)); ox = z.map(s => (w - WIDE * s) / 2);
    const W = Math.round(w * dpr), Q = Math.round(h * dpr); if (cv.width !== W) cv.width = W; if (cv.height !== Q) cv.height = Q; draw();
  }

  /* ---------- the player ---------- */
  function tick(stamp) { raf = 0; if (dead || !playing) return; clock(stamp); if (now >= END - 0.02) return finish(); draw(); tell(); raf = requestAnimationFrame(tick); }
  function finish() { now = END; playing = false; over = true; films.forEach(f => f.v.pause()); if (!broken) au.pause(); VOICE.awake(false); draw(); tell(); }
  const run = () => { playing = true; was = 0; VOICE.awake(true); sound(); tell(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
  const api = {
    state,
    play() { if (playing) return; if (over) { over = false; now = 0; } run(); },
    pause() { if (!playing) return; playing = false; cancelAnimationFrame(raf); raf = 0; if (!broken) au.pause(); VOICE.awake(false); draw(); tell(); }, scene: () => (glass ? { ready: !!stage, on: !glass.hidden, lost: !!stage?.lost(), sharp: stage?.sharp() } : null), films: () => films.map(f => ({ at: f.v.currentTime, on: !f.v.hidden, lost: !!f.lost, ready: f.v.readyState })),
    seek(t) { const on = playing || over; over = false; now = clamp(t, 0, END - 0.03); if (on) run(); else { draw(); tell(); } },
    go(n, k = 0) { n = clamp(n, 0, T.length - 1); api.seek(T[n].s[clamp(k, 0, T[n].s.length - 1)] || T[n].t); },
    next() { const { board: n, step: k, steps } = state(); if (over) return; if (k < steps - 1) api.go(n, k + 1); else if (n < T.length - 1) api.go(n + 1, 0); else finish(); },
    /* the first touch goes to the start of what she is saying, the next one to what she said before it */
    prev() { const { board: n, step: k } = state(); if (over) return api.go(n, k); if (now - T[n].s[k] > 1.6) api.go(n, k); else if (k) api.go(n, k - 1); else if (n) api.go(n - 1, T[n - 1].s.length - 1); else api.go(0, 0); },
    rate(v) { rate = clamp(+v || 1, 0.5, 2); if (!broken) au.playbackRate = rate; },
    mute(v) { mute = !!v; if (!broken) au.muted = mute; },
    /* a board as it stands at its end */
    whole(n) { api.pause(); over = false; now = doneAt(n); draw(); tell(); },
    redraw() { css = {}; draw(); }, fit,
    now: () => now, length: END, take, needs: () => needs, lost: () => B.map(b => b.lost).join(''), lines: () => B.flatMap(b => b.lines), pages: () => B.map(b => ({ h: b.h, boxes: b.boxes })), asks: () => B.map(b => b.asks), heard: () => (au ? au.currentTime - SKIP : 0), voice: () => (broken ? 'none' : au.error ? 'error' : 'here'),
    end() { dead = true; playing = false; cancelAnimationFrame(raf); stage?.end(); stage = null; for (const { v } of films) { v.onerror = v.onloadeddata = null; v.pause(); v.removeAttribute('src'); v.load(); } if (au) { au.onpause = au.onerror = null; au.pause(); au.removeAttribute('src'); au.load(); } VOICE.awake(false); eye.disconnect(); host.textContent = ''; },
  };
  const eye = new ResizeObserver(fit); fit(); eye.observe(host); return api;
}
