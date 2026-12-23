/* A live board: one clock, her voice. Every stroke, tap and circle is an act with a start and an end on the recording (seconds),
   so the page is only ever "the picture at time t": pausing, going back and starting anywhere all come free.
   The pen's whole journey is worked out beforehand; the wrist is that journey, smoothed, so it trails the nib as a real one does. */
export const WIDE = 360, ROW = 36, HIGH = 14.4 * ROW;
const UNIT = 0.0066, HZ = 60, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = p => p * p * (3 - 2 * p), hyp = Math.hypot;

/* ---------- what can be on a page: each thing is strokes, lists of points in page units ---------- */
const seed = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v) - 0.5; };
function text(x, base, t, size = 25) {
  const out = []; let at = x, n = 0, l = x + (t[0] === ' ' ? size * 0.32 : 0); const boxes = [];
  for (let i = 0; i < t.length; i++) {
    let c = t[i], z = size, y = base; if (c === ' ') { at += size * 0.32; continue; } if (c === '^') { c = t[++i]; z = size * 0.66; y = base - size * 0.42; at += size * (t[i - 2] === ')' ? 0.1 : 0.02); }
    const g = glyph(c), s = z * UNIT, turn = seed(x + i, base) * 0.05, dy = seed(i, x) * z * 0.04, op = '+−=×÷'.includes(c), pad = op ? size * 0.12 : 0; at += pad;
    for (const k of g.items[0].sk) out.push(k.pts.map(p => { const u = p[0] * s, v = (p[1] - 100) * s; return [at + u - v * turn, y + dy + v + u * turn]; }));
    boxes.push([at, y + (g.top - 100) * s, at + g.w * s, y + (Math.min(g.bot, 136) - 100) * s]); at += g.w * s + pad + size * (/[0-9]/.test(c) && /[a-z]/.test(t[i + 1] || '') ? 0.09 : 0.03); n++;
  }
  return { strokes: out, w: size * 0.082, chars: boxes, box: [l, Math.min(...boxes.map(b => b[1])), at, Math.max(...boxes.map(b => b[3]), base)], end: at };
}
/* a line by hand is never quite straight */
function path(pts, close) { const out = [], P = close ? [...pts, pts[0]] : pts; P.slice(1).forEach((q, i) => { const p = P[i], L = hyp(q[0] - p[0], q[1] - p[1]), n = Math.max(2, Math.ceil(L / 3)), b = seed(i + p[0], p[1]) * 1.6; for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, o = Math.sin(t * Math.PI) * b; out.push([p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) / L * o, p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) / L * o]); } }); return { strokes: [out], w: 2.2, box: [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))] }; }
const join = (...b) => [Math.min(...b.map(q => q[0])), Math.min(...b.map(q => q[1])), Math.max(...b.map(q => q[2])), Math.max(...b.map(q => q[3]))];
function ring([l, t, r, b]) { const x = (l + r) / 2, y = (t + b) / 2, a = (r - l) / 2 + 6, c = (b - t) / 2 + 6, out = []; for (let i = 0; i <= 44; i++) { const k = -1.1 - i / 44 * 6.75, g = 1 + i * 0.0022; out.push([x + Math.cos(k) * a * g, y + Math.sin(k) * c * g]); } return { strokes: [out], w: 2.1 }; }
function under([l, , r, b]) { const y = b + 5, out = []; for (let i = 0; i <= 20; i++) { const t = i / 20; out.push([l - 2 + (r - l + 6) * t, y + Math.sin(t * 5) * 1.1 - t]); } return { strokes: [out], w: 2.3 }; }
function tick([, t, r, b]) { const y = (t + b) / 2; return { strokes: [[[r + 10, y + 2], [r + 15, y + 9], [r + 20, y], [r + 27, y - 12]].flatMap((p, i, a) => i ? [0.25, 0.5, 0.75, 1].map(k => [a[i - 1][0] + (p[0] - a[i - 1][0]) * k, a[i - 1][1] + (p[1] - a[i - 1][1]) * k]) : [p])], w: 2.8 }; }

/* the two pages. A line is its pieces one after another, so she can say "plus one" and point at it alone */
function pages() {
  const L = 24, R = 250, y = n => n * ROW - 3, all = {}, put = (pg, id, thing, c = 'ink', more) => { all[id] = { pg, c, ...thing, ...more }; };
  const row = (pg, x, n, c, size, ...ps) => { let at = x; for (const [id, t] of ps) { const q = text(at, y(n), t, size); put(pg, id, q, c); at = q.end + size * 0.24;  } };
  row(0, L, 1, 'v', 23, ['T1', 'Warm up']);
  row(0, L, 3, 'ink', 29, ['a', '2x'], ['b', '+ 1'], ['c', '− 3'], ['d', '= 0']);
  row(0, 226, 4.35, 'side', 20, ['r1', '1 − 3'], ['r2', '= −2']);
  row(0, L, 5, 'ink', 29, ['e', '2x'], ['f', '− 2'], ['g', '= 0']); row(0, L, 7, 'ink', 29, ['h', '2x'], ['i', '= 2']); row(0, L, 9, 'm', 29, ['j', 'x'], ['k', '= 1']);
  row(0, 190, 10.6, 'side', 20, ['r3', '2 + 1'], ['r4', '− 3'], ['r5', '= 0']);
  all.ax = { ...all.a, box: all.a.chars[1] }; all.jk = { ...all.j, box: join(all.j.box, all.k.box) };
  row(1, L, 1, 'v', 23, ['T2', 'Sweet part']); row(1, L, 2.15, 'ink', 27, ['A', 'x^2'], ['B', '+ 6x'], ['C', '= 16']);
  const X = 52, Y = 100, a = 84, s = 42;
  put(1, 'sq', path([[X, Y], [X + a, Y], [X + a, Y + a], [X, Y + a]], true)); put(1, 'st1', path([[X + a, Y], [X + a + s, Y], [X + a + s, Y + a], [X + a, Y + a]]), 'v'); put(1, 'st2', path([[X, Y + a], [X, Y + a + s], [X + a, Y + a + s], [X + a, Y + a]]), 'v'); put(1, 'co', path([[X + a + s, Y + a], [X + a + s, Y + a + s], [X + a, Y + a + s]]), 'p');
  put(1, 's1', text(X + a / 2 - 7, Y - 6, 'x', 21)); put(1, 's2', text(X - 19, Y + a / 2 + 7, 'x', 21)); put(1, 's3', text(X + a / 2 - 14, Y + a / 2 + 9, 'x^2', 25), 'm'); put(1, 'n1', text(X + a + 10, Y + a / 2 + 8, '3x', 21), 'v'); put(1, 'n2', text(X + a / 2 - 12, Y + a + 29, '3x', 21), 'v');
  put(1, 't1', text(X + a + 15, Y - 6, '3', 21), 'v'); put(1, 't2', text(X - 19, Y + a + 29, '3', 21), 'v'); put(1, 'n3', text(X + a + 14, Y + a + 30, '9', 23), 'p');
  put(1, 'bot', { strokes: [], line: [[X, Y + a + s + 7], [X + a + s, Y + a + s + 7]], box: [X, Y + a + s, X + a + s, Y + a + s] }); put(1, 'rig', { strokes: [], line: [[X + a + s + 7, Y], [X + a + s + 7, Y + a + s]], box: [X + a + s, Y, X + a + s, Y + a + s] });
  row(1, 232, 4, 'side', 20, ['q1', '6 ÷ 2'], ['q2', '= 3']); row(1, 232, 6, 'side', 20, ['q3', '3 × 3'], ['q4', '= 9']);
  row(1, L, 7.95, 'ink', 25, ['E', 'x^2 + 6x'], ['F', '+ 9'], ['G', '= 16'], ['H', '+ 9']); row(1, L, 9.6, 'ink', 25, ['I', '(x + 3)^2'], ['J', '= 25']); row(1, L, 11.15, 'ink', 25, ['K', 'x + 3'], ['L', '= 5'], ['M', ' or −5']); row(1, L, 12.8, 'm', 28, ['N', 'x = 2'], ['O', ' or −8']);
  all.co.box = [X + a, Y + a, X + a + s, Y + a + s]; all.AB = { ...all.A, box: join(all.A.box, all.B.box) }; all.NO = { ...all.N, box: join(all.N.box, all.O.box) };
  all.t1.line = [[X + a, Y - 2], [X + a + s, Y - 2]]; all.t2.line = [[X - 3, Y + a], [X - 3, Y + a + s]];
  return all;
}
export const THINGS = pages();

/* ---------- an act: where the nib is, and how much is drawn, at p from 0 to 1 ---------- */
const HOP = 0.55;      /* a move in the air costs this much of its length: the pen is quicker off the paper */
function make(a) {
  const [kind, id, t0, t1] = a, th = THINGS[id], act = { kind, id, t0, t1, pg: th.pg, c: th.c, th }, [l, t, r, b] = th.box;
  if (kind === 'p') { const x = id === 'co' ? (l + r) / 2 : (l + r) / 2 + 1, y = id === 'co' ? (t + b) / 2 : b + 3; act.at = p => [x, y, p < 0.12 || p > 0.62 ? 1 : 0.5 + 0.5 * Math.cos((p - 0.12) / 0.5 * Math.PI * 4 + 0)]; act.glow = th.box; return act; }
  if (kind === 's') { const [p0, p1] = th.line; act.at = p => { const e = soft(clamp((p - 0.08) / 0.84)); return [p0[0] + (p1[0] - p0[0]) * e, p0[1] + (p1[1] - p0[1]) * e, p < 0.08 || p > 0.92 ? 0.5 : 0.12]; }; act.slide = [p0, p1]; return act; }
  const src = kind === 'o' ? ring(th.box) : kind === 'u' ? under(th.box) : kind === 'v' ? tick(th.box) : th; act.w = src.w; if ('ouv'.includes(kind)) act.c = kind === 'v' ? 'm' : kind === 'o' ? 'p' : 'm';
  const seg = []; let len = 0, last = null; src.strokes.forEach((s, i) => { if (last) { const h = hyp(s[0][0] - last[0], s[0][1] - last[1]) * HOP; seg.push({ air: true, a: last, b: s[0], f: len, len: h }); len += h; } let L = 0; const at = s.map((p, k) => (k ? (L += hyp(p[0] - s[k - 1][0], p[1] - s[k - 1][1])) : 0)); seg.push({ pts: s, at, f: len, len: L || 0.1 }); len += L || 0.1; last = s[s.length - 1]; });
  act.len = len; act.seg = seg;
  /* a pen slows at the turns between strokes, not in the middle of one */
  act.at = p => { const d = clamp(p) * len; let g = seg[0]; for (const q of seg) if (q.f <= d + 1e-6) g = q; const e = clamp((d - g.f) / g.len); if (g.air) return [g.a[0] + (g.b[0] - g.a[0]) * soft(e), g.a[1] + (g.b[1] - g.a[1]) * soft(e), Math.sin(e * Math.PI) * 0.35]; const v = e * g.at[g.at.length - 1]; let i = 1; while (i < g.at.length - 1 && g.at[i] < v) i++; const x = g.pts[i - 1], y = g.pts[i] || x, k = clamp((v - g.at[i - 1]) / ((g.at[i] - g.at[i - 1]) || 1)); return [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, 0]; };
  return act;
}

/* take: { acts: [[kind, id, from, to]], turn: when the second page comes, env: loudness 30 a second, laughs, end } */
export function createLive(host, take) {
  const cv = document.createElement('canvas'), hand = document.createElement('div'), shade = document.createElement('i'), img = document.createElement('img'); hand.className = 'lv-hand'; shade.className = 'lv-shade'; hand.append(img); host.append(cv, shade, hand); img.alt = ''; img.src = 'img/hand.webp';
  const g = cv.getContext('2d'), acts = take.acts.map(make), N = Math.ceil(take.end * HZ) + 2, X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), S = new Float32Array(N); let scale = 1, ox = 0, now = 0;
  const voice = t => { const i = clamp(t, 0, take.end) * 30, k = Math.floor(i), e = take.env; return (e[k] || 0) + ((e[k + 1] || 0) - (e[k] || 0)) * (i - k); };
  /* ---- the journey ---- */
  { let i = 0; const off = [WIDE + 90, HIGH * 0.8, 1], home = (a, s = 1) => { const q = a.at(1), b = a.th.box; return [clamp(Math.max(q[0], b[2]) + 16, 0, WIDE - 40), q[1] + 15, s]; };
    const go = (A, B, e) => { const k = soft(e), lift = Math.sin(e * Math.PI) * 0.6; return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k - lift * 5, Math.min(1.2, Math.max(A[2] + (B[2] - A[2]) * k, lift + 0.15))]; };
    for (let n = 0; n < N; n++) {
      const t = n / HZ; while (i < acts.length && t >= acts[i].t1) i++; const b = acts[i], a = acts[i - 1]; let q, still = 0;
      if (b && t >= b.t0) q = b.at((t - b.t0) / (b.t1 - b.t0));
      else {
        const from = a ? a.at(1) : off, rest = a ? home(a) : off, to = b ? b.at(0) : null, flip = b && a && b.pg !== a.pg, A = a ? a.t1 : 0, far = to ? hyp(to[0] - from[0], to[1] - from[1]) : 0, gap = (b ? b.t0 : take.end) - A, trip = Math.min(gap, a ? clamp(0.16 + far * 0.0021, 0.18, 0.62) : 1.5);
        if (to && gap < trip + 0.7) q = go(from, to, clamp((t - (b.t0 - Math.min(gap, trip * 1.25))) / Math.min(gap, trip * 1.25)));
        else { const back = 0.5, left = b ? b.t0 - trip - t : 9; q = t - A < back && a ? go(from, rest, (t - A) / back) : [...rest]; if (to && left < 0) q = go(rest, to, clamp((t - b.t0 + trip) / trip)); else still = clamp((t - A) / back) * clamp(left / 0.3); if (flip) { const m = take.turn, o = clamp(1 - Math.abs(t - m) / 0.45); q = [q[0] + soft(o) * 150, q[1] + soft(o) * 30, Math.max(q[2], o)]; } if (!b) { const o = clamp((t - (take.end - 1.2)) / 0.9); q = [q[0] + soft(o) * (WIDE + 90 - q[0]), q[1], q[2]]; } }
      }
      X[n] = q[0]; Y[n] = q[1]; Z[n] = q[2]; S[n] = still;
    } }
  /* the wrist: the nib's journey, a third of a second wide */
  const wide = 11, WX = smooth(X), WY = smooth(Y); function smooth(A) { const out = new Float32Array(N); for (let n = 0; n < N; n++) { let s = 0, w = 0; for (let k = -wide; k <= wide; k++) { const m = clamp(n + k, 0, N - 1), u = 1 - (k / (wide + 1)) ** 2; s += A[m] * u; w += u; } out[n] = s / w; } return out; }
  const pick = (A, t) => { const i = clamp(t * HZ, 0, N - 1.001), k = Math.floor(i); return A[k] + (A[k + 1] - A[k]) * (i - k); };
  const IW = 1606, NX = 362, NY = 644, ARM = [560, 210];      /* the picture's own size, its nib, and the wrist from the nib */

  function pen(t) {
    const still = pick(S, t), v = voice(t); let x = pick(X, t), y = pick(Y, t), z = pick(Z, t), wx = pick(WX, t), wy = pick(WY, t);
    /* resting, she talks with her hand: it sways with her voice and is never quite still */
    x += still * (Math.sin(t * 1.7) * 2.2 + Math.sin(t * 4.1) * v * 4); y += still * (Math.sin(t * 1.3 + 1) * 1.6 - v * 8); wx += still * Math.sin(t * 1.1) * 2; wy += still * (Math.sin(t * 0.9) * 2 - v * 3);
    for (const [a, b] of take.laughs) if (t > a && t < b) { const k = Math.sin((t - a) / (b - a) * Math.PI); y -= Math.abs(Math.sin((t - a) * 15)) * 4 * k * Math.max(still, 0.3); wy -= Math.abs(Math.sin((t - a) * 15 - 0.6)) * 3 * k; }
    return [x, y, z, wx, wy];
  }
  function place(t) {
    const [x, y, z, wx, wy] = pen(t), size = 0.108 * scale, u = size / scale, ax = ARM[0] * u, ay = ARM[1] * u, dx = wx + ax - x, dy = wy + ay - y, rest = Math.atan2(ay, ax), turn = clamp(Math.atan2(dy, dx) - rest, -0.3, 0.3), grow = clamp(hyp(dx, dy) / hyp(ax, ay), 0.95, 1.05) * (1 + z * 0.025), px = ox + x * scale, py = y * scale - z * 7 * scale;
    img.style.cssText = `width:${IW * size}px;left:${-NX * size}px;top:${-NY * size}px`; hand.style.transform = `translate(${px.toFixed(2)}px,${py.toFixed(2)}px) rotate(${(turn * 57.3).toFixed(2)}deg) scale(${grow.toFixed(4)})`;
    shade.style.transform = `translate(${(ox + (x + z * 7) * scale).toFixed(1)}px,${((y + z * 4) * scale).toFixed(1)}px) scale(${(0.7 + z * 0.7).toFixed(2)})`; shade.style.opacity = x > WIDE + 20 ? 0 : (0.34 - z * 0.16).toFixed(2);
  }

  /* ---- the ink ---- */
  function ink(act, p, col) {
    if (!act.seg) return; const d = p * act.len; g.strokeStyle = col(act.c); g.lineWidth = act.w; g.beginPath();
    for (const s of act.seg) { if (s.f >= d && p < 1) break; if (s.air) continue; const v = p >= 1 ? Infinity : (d - s.f) / s.len * s.at[s.at.length - 1]; s.pts.forEach((q, i) => { if (!i) g.moveTo(q[0], q[1]); else if (s.at[i] <= v) g.lineTo(q[0], q[1]); else if (s.at[i - 1] < v) { const k = (v - s.at[i - 1]) / (s.at[i] - s.at[i - 1]), o = s.pts[i - 1]; g.lineTo(o[0] + (q[0] - o[0]) * k, o[1] + (q[1] - o[1]) * k); } }); }
    g.stroke();
  }
  let css = {}; const col = c => css[c] || (css[c] = getComputedStyle(host).getPropertyValue('--bd-' + c).trim());
  function draw(t) {
    now = t; const dpr = Math.min(3, devicePixelRatio || 1), k = scale * dpr, pg = t >= take.turn ? 1 : 0, away = pg ? 1 : clamp((t - take.turn + 0.45) / 0.45); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, ox * dpr - (pg ? 0 : soft(away) * cv.width), 0); g.lineCap = g.lineJoin = 'round';
    /* the last square is filled when she comes to it */
    const fill = acts.find(a => a.kind === 'd' && a.id === 'co'); if (pg && fill && t > fill.t0) { const [l, u, r, b] = fill.th.box; g.globalAlpha = clamp((t - fill.t0) / (fill.t1 - fill.t0)) * 0.16; g.fillStyle = col('p'); g.fillRect(l, u, r - l, b - u); g.globalAlpha = 1; }
    for (const a of acts) { if (t < a.t0 || a.pg !== pg) continue; const p = (t - a.t0) / (a.t1 - a.t0), fade = clamp(1.4 - (t - a.t1) / 0.5) * clamp(p / 0.15);
      if (a.glow && fade > 0) { const [l, u, r, b] = a.glow; g.globalAlpha = Math.min(1, fade) * 0.34; g.fillStyle = col('glow'); g.beginPath(); g.roundRect(l - 4, u - 4, r - l + 8, b - u + 8, 7); g.fill(); g.globalAlpha = 1; }
      if (a.slide && fade > 0) { const q = a.at(p), o = a.slide[0]; g.globalAlpha = Math.min(1, fade) * 0.55; g.strokeStyle = col('glow'); g.lineWidth = 7; g.beginPath(); g.moveTo(...o); g.lineTo(p >= 1 ? a.slide[1][0] : q[0], p >= 1 ? a.slide[1][1] : q[1]); g.stroke(); g.globalAlpha = 1; } }
    for (const a of acts) if (t >= a.t0 && a.pg === pg) ink(a, clamp((t - a.t0) / (a.t1 - a.t0)), col); place(t);
  }
  function fit() { const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(3, devicePixelRatio || 1); if (!w || !h) return; scale = Math.min(w / WIDE, h / HIGH); ox = (w - WIDE * scale) / 2; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; host.style.setProperty('--row', ROW * scale + 'px'); host.style.setProperty('--x', ox + 15 * scale + 'px'); draw(now); }
  const eye = new ResizeObserver(fit); eye.observe(host); fit();
  return { draw, pen, acts, recolour() { css = {}; draw(now); }, end() { eye.disconnect(); cv.remove(); hand.remove(); shade.remove(); } };
}
