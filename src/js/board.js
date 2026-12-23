/* The board of the Classroom: plays a lesson of engine/boards.js. Lines are laid out by the notebook's own engine and written in InkHand, stroke by
   stroke, while the voice (voice.js) says the step. Everything a board will hold is placed when the board begins, unseen, so nothing on it moves later
   and any step can be shown at once: an act is only a picture at p, from 0 (not there) to 1 (there).
   createBoard(host, boards, { say(state) }) → play, pause, go(board, step), next, prev, rate, mute, redraw, end
   Needs the classic scripts inkdata.js (STROKES, glyph) and inkskins.js (SKINS). */
import { createRenderer } from '../engine/render.js';
import { createDoc, freeCursor } from '../engine/doc.js';
import { pasteNodes } from '../engine/clip.js';
import { flat, isNew, lineNodes, piece, spoken } from '../engine/boards.js';
import { read, prefs } from './inkpen.js';
import { drawChar, place, pointAt, trace } from './inkways.js';
import { VOICE } from './voice.js';

const WIDE = 360, ROW = 36, LEFT = 22, SIZE = 25, ROOM = WIDE - LEFT - 14, NS = 'http://www.w3.org/2000/svg';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, up) => { const e = document.createElement(tag); if (cls) e.className = cls; if (up) up.appendChild(e); return e; };
const svg = (tag, at, up) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (up) up.appendChild(e); return e; };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/* a hand starts and stops softly */
const soft = p => p * p * (3 - 2 * p);
const ink = c => `var(--bd-${c || 'ink'})`;

export function createBoard(host, boards, { say = () => {} } = {}) {
  host.textContent = '';
  const page = el('div', 'bd-page', host), hand = el('div', 'bd-hand', host);
  hand.setAttribute('aria-hidden', 'true');
  let b = 0, s = 0, items = [], steps = [], scale = 1, playing = false, over = false, rate = 1, mute = false, dead = false, run = null, raf = 0, lift = 0;
  const state = () => ({ board: b, step: s, boards: boards.length, steps: boards[b].s.length, playing, over, text: boards[b].s[s][0], title: boards[b].t });
  const tell = () => { if (!dead) say(state()); };

  /* ---------- one line, written by hand ---------- */
  function line(nodes, colour, y) {
    const box = el('div', 'eng cx-eng inked bd-line', page), R = createRenderer(box), got = pasteNodes(createDoc(), freeCursor(0, 0), null, nodes);
    const draw = f => { box.style.fontSize = f + 'px'; R.invalidate(); R.render(got.doc, freeCursor(0, 0), null); R.caret.remove(); return box.querySelector('.blk'); };
    const size = e => { const r = e.getBoundingClientRect(), k = r.width / e.offsetWidth || 1; return { k, w: r.width / scale, h: r.height / scale }; };
    let blk = draw(SIZE), z = 1, q = size(blk);
    if (q.w > ROOM) { z = ROOM / q.w; }
    box.style.color = ink(colour); box.style.transform = `scale(${z})`;
    /* the writing stands on the blue line: the baseline of its row, not the foot of its box */
    const top = page.getBoundingClientRect().top, base = blk.querySelector('.row > .pr').getBoundingClientRect().top, r = blk.getBoundingClientRect(), o = box.getBoundingClientRect();
    const up = (base - r.top) / scale, down = (r.bottom - base) / scale, rows = Math.max(1, Math.ceil((up - 6) / ROW)), below = down > 15 ? 1 : 0, foot = y + rows * ROW;
    box.style.left = LEFT - (r.left - o.left) / scale + 'px'; box.style.top = foot - (base - o.top) / scale + 'px';
    const row = blk.querySelector('.row'), chars = read(blk, size(blk).k), total = chars.map(c => place(c).g.items[0].sk.reduce((a, k) => a + k.len, 0) || 1), all = total.reduce((a, v) => a + v, 0) || 1;
    for (const c of chars) c.e.classList.add('ih-g');
    const own = chars.map(() => null), paper = blk.getBoundingClientRect(), K = size(blk).k;
    const cv = el('canvas', 'bd-ink', blk), wide = paper.width / K + 24, high = paper.height / K + 28; cv.style.cssText = `left:-12px;top:-14px;width:${wide}px;height:${high}px`;
    const spots = [...blk.querySelectorAll('.c,.pl,.pq')].map(e => ({ e, t: e.classList.contains('pl') ? '(' : e.classList.contains('pq') ? ')' : e.textContent }));
    let p = 0, right = chars.map(c => c.x + c.w), reach = 0;
    const paint = () => {
      const d = scale * K / scale * (devicePixelRatio || 1), W = Math.max(1, Math.round(wide * d)), H = Math.max(1, Math.round(high * d));
      if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
      const g = cv.getContext('2d', { willReadFrequently: true }), main = getComputedStyle(box).color; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(d, 0, 0, d, 12 * d, 14 * d);
      let left = p * all, tip = null; reach = p >= 1 ? 1e4 : 0;
      chars.forEach((c, i) => {
        if (left <= 0) return; g.strokeStyle = own[i] ? getComputedStyle(page).getPropertyValue('--bd-' + own[i]) : main; drawChar(g, c, left >= total[i] ? undefined : left);
        if (left < total[i]) { const at = trace(place(c).g.items[0].sk, left).at; if (at) tip = pointAt(place(c), at[0], at[1]); reach = Math.max(reach, c.x + (tip ? tip[0] - c.x : 0)); } else reach = Math.max(reach, right[i]);
        left -= total[i];
      });
      row.style.clipPath = p >= 1 ? 'none' : `inset(-30px calc(100% - ${reach.toFixed(1)}px) -30px -30px)`; box.style.visibility = p > 0 ? '' : 'hidden';
      return tip && [paper.left, 0] && [blk.getBoundingClientRect().left + tip[0] * K, blk.getBoundingClientRect().top + tip[1] * K];
    };
    const it = { set(v) { p = v; return paint(); }, paint, secs: clamp(all * 0.0042, 0.45, 3.4), end: foot + below * ROW, flat: spots.map(x => (x.t === '-' ? '−' : x.t)).join('').replace(/\s/g, ''), want: flat(nodes).replace(/\s/g, ''),
      /* where a piece of the line is, on the page */
      find(t) { const i = this.flat.lastIndexOf(t); if (i < 0) return null; let n = 0; const es = spots.filter(x => { const m = x.t.replace(/\s/g, '').length, at = n; n += m; return m && at >= i && at < i + t.length; }).map(x => x.e), P = page.getBoundingClientRect(), rs = es.map(e => e.getBoundingClientRect()); const l = Math.min(...rs.map(r => r.left)), rr = Math.max(...rs.map(r => r.right)), tt = Math.min(...rs.map(r => r.top)), bb = Math.max(...rs.map(r => r.bottom)); return { x: (l - P.left) / scale, y: (tt - P.top) / scale, w: (rr - l) / scale, h: (bb - tt) / scale, es }; },
      colour(es, c, on) { chars.forEach((q, i) => { if (es.includes(q.e)) own[i] = on ? c : null; }); paint(); } };
    it.set(0); return it;
  }

  /* ---------- pictures ---------- */
  /* a path drawn along its length */
  const drawn = (up, d, c, w = 2.2) => svg('path', { d, pathLength: 1, class: 'bd-draw', style: `stroke:${ink(c)};stroke-width:${w}` }, up);
  const along = (e, p) => { e.style.strokeDasharray = `${p} 2`; e.style.visibility = p > 0 ? '' : 'hidden'; };
  const nib = (e, p) => { const m = e.getScreenCTM(), q = e.getPointAtLength(e.getTotalLength() * p); return m && [m.a * q.x + m.e, m.d * q.y + m.f]; };
  function layer(y, h) { const g = svg('svg', { viewBox: `0 0 ${WIDE} ${h}`, width: WIDE, height: h, class: 'bd-pic' }, page); g.style.top = y + 'px'; return g; }
  const words = (g, x, y, t, c, at = {}) => { const e = svg('text', { x, y, style: `fill:${ink(c)}`, ...at }, g); e.textContent = t.replace(/-/g, '−'); return e; };

  function graph(q, y) {
    const [X, Y] = q.ax, nx = (X[1] - X[0]) / X[2], ny = (Y[1] - Y[0]) / Y[2], u = Math.min((WIDE - 60) / nx, 28, 236 / ny), W = u * nx, H = u * ny, l = (WIDE - W) / 2, t = 16, rows = Math.ceil((H + 16) / ROW), g = layer(y, rows * ROW);
    const px = v => l + (v - X[0]) / X[2] * u, py = v => t + H - (v - Y[0]) / Y[2] * u, grid = svg('g', { class: 'bd-fade' }, g), f = (c, v) => (c[0] * v + c[1]) * v + c[2]; let net = '';
    for (let i = 0; i <= nx + 1e-9; i++) net += `M${px(X[0] + i * X[2])} ${t}v${H}`; for (let i = 0; i <= ny + 1e-9; i++) net += `M${l} ${py(Y[0] + i * Y[2])}h${W}`;
    svg('path', { d: net, class: 'bd-net' }, grid); svg('path', { d: `M${l} ${py(0)}h${W}M${px(0)} ${t}v${H}`, class: 'bd-axis' }, grid);
    for (let i = 1; i < nx; i++) { const v = +(X[0] + i * X[2]).toFixed(6); if (v) words(grid, px(v), py(0) + 12, String(v), '', { class: 'bd-num', 'text-anchor': 'middle' }); }
    for (let i = 1; i < ny; i++) { const v = +(Y[0] + i * Y[2]).toFixed(6); if (v) words(grid, px(0) - 4, py(v) + 3.5, String(v), '', { class: 'bd-num', 'text-anchor': 'end' }); }
    words(grid, l + W + 4, py(0) + 4, 'x', '', { class: 'bd-name' }); words(grid, px(0) - 3, t - 2, 'y', '', { class: 'bd-name' });
    const curves = q.c.map((c, i) => { let d = '', pen = false; const n = c[0] ? 96 : 24; for (let k = 0; k <= n; k++) { const v = q.x[0] + (q.x[1] - q.x[0]) * k / n, w = f(c, v); if (w > Y[1] + 1e-6 || w < Y[0] - 1e-6) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${px(v).toFixed(2)} ${py(w).toFixed(2)}`; pen = true; } return drawn(g, d, 'mvp'[i], 2.6); });
    const dots = (q.dots || []).map(v => svg('circle', { cx: px(v), cy: py(f(q.c[0], v)), r: 3.6, class: 'bd-dot' }, g)), n = curves.length + 0.5;
    /* with dots, the points are plotted first and the curve goes through them */
    return { secs: 0.6 + 1.5 * curves.length + dots.length * 0.22, end: y + rows * ROW, paint() {}, set(p) {
      const full = this.secs, now = p * full, a = clamp(now / 0.6), m = dots.length * 0.22; grid.style.opacity = a; let tip = null;
      dots.forEach((e, i) => { e.style.opacity = clamp((now - 0.6 - i * 0.22) / 0.15); }); curves.forEach((e, i) => { const v = p >= 1 ? 1 : clamp((now - 0.6 - m - i * 1.5) / 1.4); along(e, soft(v)); if (v > 0 && v < 1) tip = nib(e, soft(v)); }); return n && tip;
    }, say: q.say };
  }
  function rect(across, up, inside, y) {
    const w = 176, h = 92, l = (WIDE - w) / 2, t = 14, g = layer(y, ROW * 4), e = drawn(g, `M${l} ${t}h${w}v${h}h${-w}z`, '', 2.4), names = svg('g', { class: 'bd-fade bd-word' }, g);
    words(names, l + w / 2, t + h + 22, across, 'v', { 'text-anchor': 'middle' }); words(names, l - 10, t + h / 2 + 7, up, 'v', { 'text-anchor': 'end' }); if (inside) words(names, l + w / 2, t + h / 2 + 7, inside, 'm', { 'text-anchor': 'middle' });
    return { secs: 1.6, end: y + ROW * 4, paint() {}, set(p) { along(e, soft(clamp(p / 0.7))); names.style.opacity = clamp((p - 0.7) / 0.3); return p > 0 && p < 0.7 ? nib(e, soft(p / 0.7)) : null; } };
  }
  /* marks on what is written: they stand over the page, and are placed when they are first shown */
  function mark(a, seen) {
    const kind = a[0], c = kind === 'a' ? a[3] : a[2]; let it = null, at = null;
    const find = t => { const k = piece(t); for (let i = seen.length - 1; i >= 0; i--) { const f = seen[i].find && seen[i].find(k); if (f) return { ...f, of: seen[i] }; } return null; };
    const make = () => {
      const r = find(a[1]); if (!r) return; at = r; if (kind === 'c') return;
      const g = layer(0, ROW * 40); g.classList.add('bd-over'); const { x, y, w, h } = r, m = y + h / 2; let d;
      if (kind === 'u') d = `M${x - 2} ${y + h + 1}q${w * 0.3} 3 ${w * 0.55} 1t${w * 0.45 + 4} 0`;
      else if (kind === 'x') d = `M${x - 3} ${m + 5}L${x + w + 4} ${m - 5}`;
      else if (kind === 'v') { const e = x + w + 12; d = `M${e} ${m + 1}l5 7l11 -17`; }
      else if (kind === 'o') { const rx = w / 2 + 5, ry = Math.min(h / 2 + 2, 24), X = x + w / 2; d = `M${X + rx * 0.5} ${m - ry * 0.92}C${X - rx * 0.6} ${m - ry * 1.35} ${X - rx * 1.25} ${m - ry * 0.2} ${X - rx * 0.86} ${m + ry * 0.62}C${X - rx * 0.4} ${m + ry * 1.3} ${X + rx * 0.9} ${m + ry * 1.15} ${X + rx * 1.02} ${m + ry * 0.05}C${X + rx * 1.06} ${m - ry * 0.75} ${X + rx * 0.2} ${m - ry * 1.12} ${X - rx * 0.15} ${m - ry * 0.98}`; }
      else { const q = find(a[2]); if (!q) return; const x1 = x + w / 2, y1 = y + h, x2 = q.x + q.w / 2, y2 = q.y, k = Math.abs(y2 - y1) < 20 ? 26 : 0; d = `M${x1} ${y1}C${x1 + 10} ${(y1 + y2) / 2 + k} ${x2 + 10} ${(y1 + y2) / 2 + k} ${x2} ${y2}m-6 -8l6 8l7 -7`; }
      it = drawn(g, d, c, kind === 'v' ? 3 : 2.4);
    };
    return { secs: kind === 'c' ? 0.4 : 0.6, set(p) { if (p > 0 && !at) make(); if (kind === 'c') { if (at) at.of.colour(at.es, c, p > 0); if (p <= 0) at = null; return null; } if (!it) return null; along(it, soft(p)); return p > 0 && p < 1 ? nib(it, soft(p)) : null; }, paint() {} };
  }

  /* ---------- a board is laid out ---------- */
  function lay(n) {
    b = n; page.textContent = ''; items = []; steps = []; const B = boards[b], seen = []; let y = 0;
    page.style.transform = ''; scale = page.getBoundingClientRect().width / WIDE || 1;
    const title = line(lineNodes(['t', B.t]), '', y); y = title.end; seen.push(title); const bar = drawn(layer(0, title.end + 10), `M${LEFT} ${title.end + 5}q80 -4 ${Math.min(ROOM, 200)} 0`, '', 1.8); title.secs = Math.min(1.5, title.secs); const name = title.set.bind(title); title.set = p => { along(bar, clamp(p * 6 - 5)); return name(Math.min(1, p * 1.2)); }; title.set(0);
    for (const st of B.s) {
      const acts = []; for (const a of st.slice(1)) { if (a[0] === '-') { acts.push({ rest: a[1], secs: a[1], set() { return null; }, paint() {} }); continue; } const it = isNew(a) ? (a[0] === 'g' ? graph(a[1], y) : a[0] === 'r' ? rect(a[1], a[2], a[3], y) : line(lineNodes(a), a[2], y)) : mark(a, seen.slice()); if (it.end) y = it.end; if (isNew(a)) seen.push(it); it.set(0); acts.push(it); }
      steps.push(acts);
    }
    steps[0].unshift(title); items = steps.flat(); page.style.height = (page.dataset.h = y + 14) + 'px'; fit();
  }
  /* the whole board is on the screen: smaller when it must be */
  function fit() {
    const w = host.clientWidth, h = host.clientHeight, y = +page.dataset.h || 1; if (!w || !h) return; const z = Math.min(w / WIDE, h / y, 1.6); scale = z;
    page.style.transform = `translate(${((w - WIDE * z) / 2).toFixed(2)}px,0) scale(${z.toFixed(4)})`; host.style.setProperty('--bd-row', ROW * z + 'px'); host.style.setProperty('--bd-x', Math.max(0, (w - WIDE * z) / 2) + (LEFT - 9) * z + 'px'); items.forEach(i => i.paint());
  }

  /* ---------- the pen in the hand ---------- */
  function follow(at) {
    const p = prefs(); if (!at || !p.hand || calm() || typeof SKINS === 'undefined') { if (hand.style.opacity !== '0' && !lift) lift = setTimeout(() => { lift = 0; hand.style.opacity = '0'; }, 500); return; }
    clearTimeout(lift); lift = 0; const sk = SKINS[p.skin], z = p.size * sk.k, r = host.getBoundingClientRect(); let im = hand.firstChild;
    if (!im || im.dataset.skin !== p.skin) { hand.textContent = ''; im = el('img', '', hand); im.alt = ''; im.src = sk.src; im.dataset.skin = p.skin; if (sk.line) im.dataset.line = ''; }
    im.style.cssText = `width:${sk.w * z}px;left:${-sk.x * z}px;top:${-sk.y * z}px`; hand.style.opacity = '1'; hand.style.transform = `translate(${(at[0] - r.left).toFixed(1)}px,${(at[1] - r.top).toFixed(1)}px) scale(${p.left ? -1 : 1},1)`;
  }

  /* ---------- the clock ---------- */
  function begin() {
    const acts = steps[s], text = boards[b].s[s][0], est = spoken(text) / rate, me = run = { acts, t: 0, last: performance.now(), at: acts.map(() => null), done: acts.map(a => a.full === true), heard: false, since: 0, est };
    if (!mute && VOICE.can()) { const guard = est * 2.5 + 6; VOICE.speak(text, rate).then(how => { if (run === me && how !== 'stopped') { me.heard = how === 'end'; me.none = how !== 'end'; } }); me.guard = guard; } else me.none = true;
    tell(); if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    raf = 0; const r = run; if (!r || dead) return; const dt = Math.min(0.1, (now - r.last) / 1000); r.last = now; r.t += dt;
    if (!r.heard && ((r.none && r.t >= r.est) || (r.guard && r.t > r.guard))) r.heard = true;
    let tip = null, free = 0.3; const n = r.acts.filter(a => !a.rest).length; let i = 0;
    for (let k = 0; k < r.acts.length; k++) {
      const a = r.acts[k]; if (!a.rest) i++; if (r.done[k]) { continue; }
      if (k && !r.done[k - 1]) break;
      if (r.at[k] === null) { if (a.rest ? !r.heard : r.t < Math.max(free, 0.3 + (i - 1) * r.est * 0.75 / Math.max(1, n))) break; r.at[k] = r.t; }
      const p = calm() && !a.rest ? 1 : clamp((r.t - r.at[k]) * rate / a.secs); tip = a.set(p) || tip; if (p >= 1) { r.done[k] = true; a.full = true; } break;
    }
    follow(tip); if (r.heard && r.done.every(Boolean)) { r.since += dt; if (r.since > (s === steps.length - 1 ? 1.5 : 0.4) / rate) return step(); }
    raf = requestAnimationFrame(tick);
  }
  function step() {
    if (s < steps.length - 1) { s++; begin(); }
    else if (b < boards.length - 1) { page.classList.add('bd-gone'); run = { acts: [], t: 0 }; tell(); const me = run; setTimeout(() => { if (run !== me || dead) return; page.classList.remove('bd-gone'); lay(b + 1); s = 0; begin(); }, 420); }
    else { run = null; playing = false; over = true; follow(null); VOICE.awake(false); tell(); }
  }
  const quiet = () => { run = null; cancelAnimationFrame(raf); raf = 0; VOICE.stop(); follow(null); };
  /* the board as it stands when step k of board n is about to be said */
  function show(n, k) {
    quiet(); page.classList.remove('bd-gone'); over = false; if (n !== b || !steps.length) lay(n); s = k;
    steps.forEach((acts, i) => acts.forEach(a => { a.full = false; if (i >= k) a.set(0); })); steps.forEach((acts, i) => i < k && acts.forEach(a => { a.set(1); a.full = true; }));
  }
  const api = {
    state,
    play() { if (over) show(0, 0); if (playing && run) return; playing = true; VOICE.awake(true); begin(); },
    pause() { if (!playing) return; playing = false; quiet(); VOICE.awake(false); tell(); },
    go(n, k = 0) { const on = playing || over; n = clamp(n, 0, boards.length - 1); show(n, clamp(k, 0, boards[n].s.length - 1)); if (on) { playing = true; VOICE.awake(true); begin(); } else tell(); },
    next() { if (s < steps.length - 1) api.go(b, s + 1); else if (b < boards.length - 1) api.go(b + 1, 0); else { show(b, s); steps.flat().forEach(a => { a.set(1); a.full = true; }); step(); } },
    prev() { if (over) api.go(b, s); else if (s > 0) api.go(b, s - 1); else if (b > 0) api.go(b - 1, boards[b - 1].s.length - 1); else api.go(0, 0); },
    rate(v) { rate = clamp(+v || 1, 0.5, 2); if (playing) { quiet(); begin(); } },
    mute(v) { mute = !!v; if (playing) { quiet(); begin(); } },
    /* the board as it stands at its end */
    whole(n) { playing = false; show(n, 0); steps.flat().forEach(a => { a.set(1); a.full = true; }); tell(); },
    redraw() { items.forEach(i => i.paint()); }, fit,
    lines: () => items.filter(i => i.want !== undefined).map(i => [i.flat, i.want]),
    end() { dead = true; quiet(); clearTimeout(lift); VOICE.awake(false); eye.disconnect(); host.textContent = ''; },
  };
  const eye = new ResizeObserver(fit); lay(0); eye.observe(host); return api;
}
