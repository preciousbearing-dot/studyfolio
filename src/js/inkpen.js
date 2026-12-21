/* InkHand on the new-engine page.
   The engine lays the note out in the chosen font, exactly as without InkHand. InkHand then reads where each character
   landed, hides the printed glyph and draws the same character as pen strokes in a see-through layer inside the note.
   Nothing it does can move anything: the note's size, the cursor and taps all come from the printed layout.
   A character typed just now is written stroke by stroke, with a virtual hand, unless reduced motion is on.
   Needs the classic scripts inkdata.js (STROKES, glyph) and inkskins.js (SKINS). */

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg';

/* ---------- the settings: DATA.ink (backed up with the rest); a record from the 0.3 to 0.6 app is read once ---------- */
const DEF = { on: 0, skin: 'elegant', hand: 1, size: 0.095, left: 0, rate: 1 };
export const SIZES = [0.075, 0.095, 0.115];
export function prefs() {
  if (!DATA.ink || typeof DATA.ink !== 'object') {
    let o = {};
    try { const v = JSON.parse(localStorage.getItem('inkhand')); if (v && typeof v === 'object') o = { on: v.style === 'ink' ? 1 : 0, skin: v.skin, hand: v.hand, size: v.size, left: v.left, rate: v.rate }; } catch (e) { /* no old record */ }
    DATA.ink = o;
  }
  const p = DATA.ink;
  return {
    on: p.on ? 1 : 0,
    skin: typeof SKINS !== 'undefined' && Object.prototype.hasOwnProperty.call(SKINS, p.skin) ? p.skin : DEF.skin,
    hand: p.hand === 0 || p.hand === false ? 0 : 1,
    size: SIZES.includes(+p.size) ? +p.size : DEF.size,
    left: p.left ? 1 : 0,
    rate: +p.rate === 0.5 ? 0.5 : 1,
    /* Aa Style, InkHand speed (spec INK-05): off writes each character at once, with no hand; fast takes half the time */
    speed: ['off', 'fast'].includes(p.speed) ? p.speed : 'normal',
  };
}
/* inkdata.js and inkskins.js declare STROKES and SKINS with const: global, but not properties of window */
const HAVE = () => typeof STROKES !== 'undefined' && typeof glyph === 'function' && typeof SKINS !== 'undefined';
export const on = () => HAVE() && prefs().on === 1;

/* characters the page spells differently from the stroke library */
const MAP = { '⋅': '·', '∣': '|', 'ϕ': 'φ', 'ϵ': 'ε', '∗': '*', '‐': '-', '–': '−', '⁄': '/', '∶': ':' };
const keyOf = c => { c = MAP[c] || c; return Object.prototype.hasOwnProperty.call(STROKES, c) ? c : null; };

/* a character's strokes as SVG paths in the library's units (cap 0, baseline 100) */
const PATHS = {};
function strokes(c) {
  if (PATHS[c]) return PATHS[c];
  const g = glyph(c), sk = g.items[0].sk;
  return PATHS[c] = { w: g.w, d: sk.map(k => k.pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('')) };
}
/* the same small wobble for a character every time it is drawn (seeded by its node id) */
function rnd(str, salt) { let h = 2166136261 ^ salt; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }

/* the characters of one note: element, node id, character, box and baseline, in page pixels */
function read(blk, k) {
  const out = [], br = blk.getBoundingClientRect();
  for (const e of blk.querySelectorAll('.c, .pl, .pq')) {
    const ch = e.classList.contains('pl') ? '(' : e.classList.contains('pq') ? ')' : e.textContent;
    if (ch.length !== 1 || /\s/.test(ch)) continue;
    const key = keyOf(ch); if (!key) continue;
    const row = e.closest('.row'), probe = row && row.querySelector(':scope > .pr'); if (!probe) continue;
    const r = e.getBoundingClientRect(); if (r.width < 0.5 || r.height < 0.5) continue;
    const fs = parseFloat(getComputedStyle(e).fontSize) || 18;
    if ((ch === '(' || ch === ')') && r.height / k > fs * 1.7) continue;      /* tall brackets stay printed: they must reach round what they hold */
    const id = (e.closest('[data-id]') || e).getAttribute('data-id') || '';
    const inked = e.closest('[data-ink]'), ink = inked && blk.contains(inked) ? inked.getAttribute('data-ink') : '';   /* written in another ink (NOTE-18) */
    out.push({ e, id: id + (ch === ')' ? ')' : ''), key, fs, ink: /^[a-z]{1,12}$/.test(ink) ? ink : '', x: (r.left - br.left) / k, w: r.width / k, base: (probe.getBoundingClientRect().top - br.top) / k });
  }
  return out;
}

/* ---------- drawing the page ---------- */

const seen = new Map();   /* page key -> node ids already on the page, so only new ones are written live */
const drawn = new WeakMap();   /* a note's ink layer -> the node ids it holds */
let armedUntil = 0;
/* the keyboard calls this just before it changes the note: what appears next is written by the hand */
export function arm() { armedUntil = performance.now() + 600; }

/* after each render: draw every note that has no ink layer yet; with InkHand off, take any layer away */
export function paint(page, k, pageKey) {
  if (!page) return;
  page.classList.toggle('inked', on());
  if (!on()) { clear(page); return; }
  const was = seen.get(pageKey), now = new Set(), fresh = [];
  for (const blk of page.querySelectorAll('.blk')) {
    /* drawn already: the renderer makes a new element for a note that changed */
    const old = blk.querySelector(':scope > svg.ih');
    if (old) { for (const n of drawn.get(old) || []) now.add(n); continue; }   /* its ids, kept when it was drawn (PERF-02) */
    const chars = read(blk, k);
    for (const c of chars) { c.id = esc(c.id); now.add(c.id); if (was && !was.has(c.id)) fresh.push(c); }
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'ih'); svg.setAttribute('aria-hidden', 'true'); blk.appendChild(svg);
    drawn.set(svg, chars.map(c => c.id)); page._ink = true;
    svg.innerHTML = chars.map(groupFor).join('');
    for (const c of chars) c.e.classList.add('ih-g');
  }
  seen.set(pageKey, now);
  /* one or two new characters straight after a key: the last one is written live */
  if (performance.now() < armedUntil && fresh.length && fresh.length <= 2) write(page, fresh[fresh.length - 1]);
  else if (job && !job.g.isConnected) stop();
}
function groupFor(c) {
  const g = strokes(c.key), s = c.fs * 0.0066;
  const sx = Math.max(0.85, Math.min(1.2, (c.w * 0.96) / (g.w * s)));
  const r1 = rnd(c.id, 7), r2 = rnd(c.id, 13);
  const cx = c.x + c.w / 2 + (r1 - 0.5) * c.fs * 0.03, by = c.base + (r2 - 0.5) * c.fs * 0.035, rot = (r2 - 0.5) * 3;
  const pw = Math.max(1, c.fs * 0.078) / s, hw = (g.w * sx * s) / 2;
  return `<g data-n="${c.id}"${c.ink ? ` class="ink-${c.ink}"` : ''} transform="translate(${(cx - hw).toFixed(2)} ${(by - 100 * s).toFixed(2)}) rotate(${rot.toFixed(1)} ${hw.toFixed(2)} ${(100 * s).toFixed(2)}) scale(${(sx * s).toFixed(4)} ${s.toFixed(4)})" fill="none" stroke="currentColor" stroke-width="${pw.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round">${g.d.map(d => `<path d="${d}"/>`).join('')}</g>`;
}
const esc = s => String(s).replace(/[^a-zA-Z0-9_)-]/g, '');
export function clear(page) {
  if (!page._ink) return stop();          /* nothing was ever inked on this page: no search through it (PERF-02) */
  page._ink = false;
  page.querySelectorAll('svg.ih').forEach(e => e.remove());
  page.querySelectorAll('.ih-g').forEach(e => e.classList.remove('ih-g'));
  stop();
}
/* a page that is opened is drawn whole: nothing on it is new */
export function forget(pageKey) { seen.delete(pageKey); }

/* ---------- the pen and the hand ---------- */

let job = null, raf = 0, rest = 0, handEl = null, pen = null, typedAt = 0;
function hand() {
  if (handEl && handEl.isConnected) return handEl;
  handEl = document.createElement('div'); handEl.id = 'inkhand'; handEl.setAttribute('aria-hidden', 'true');
  handEl.innerHTML = '<img alt="" draggable="false">';
  /* after the fade the hand is taken off the screen completely (a faded layer left a pale smear on some phones) */
  handEl.addEventListener('transitionend', () => { if (handEl.style.opacity === '0') handEl.style.visibility = 'hidden'; });
  document.body.appendChild(handEl); return handEl;
}
function dress() {
  const p = prefs(), sk = SKINS[p.skin], z = p.size * sk.k, h = hand(), im = h.firstChild;
  if (im.dataset.skin !== p.skin) { im.src = sk.src; im.dataset.skin = p.skin; }
  im.toggleAttribute('data-line', !!sk.line);
  im.style.width = sk.w * z + 'px'; im.style.left = -sk.x * z + 'px'; im.style.top = -sk.y * z + 'px';
  return p;
}
function write(page, c) {
  const p = prefs();
  const svg = c.e.closest('.blk')?.querySelector(':scope > svg.ih');
  const g = svg && svg.querySelector(`g[data-n="${c.id}"]`); if (!g) return;
  stop(true);
  const paths = [...g.querySelectorAll('path')]; if (!paths.length) return;
  const lens = paths.map(x => x.getTotalLength()), total = lens.reduce((a, b) => a + b, 0) || 1, t0 = performance.now(), gap = t0 - typedAt; typedAt = t0;
  /* never slower than the typing, so the page never falls behind the keys */
  let dur = Math.max(110, Math.min(280, total * 1.3)) / p.rate / (p.speed === 'fast' ? 2 : 1);
  if (gap < dur * 1.2) dur = Math.max(70, gap * 0.85);
  job = { g, paths, lens, total, t0, dur, cur: null };
  apply(0);
  if (CALM || !p.hand || p.speed === 'off') { apply(1); job = null; return; }
  dress();
  const h = hand(); clearTimeout(rest); h.style.visibility = 'visible'; h.style.transition = 'opacity .12s'; h.style.opacity = '1'; pen = null;
  if (!raf) raf = requestAnimationFrame(frame);
}
function apply(t) {
  const j = job; if (!j) return; let left = t * j.total;
  j.paths.forEach((p, i) => {
    const L = j.lens[i], d = Math.max(0, Math.min(L, left)); left -= L;
    p.style.strokeDasharray = L + ' ' + (L + 2); p.style.strokeDashoffset = String(L - d);
    if (d > 0) j.cur = [p, d];
  });
}
function frame(now) {
  raf = 0; const j = job; if (!j) return;
  if (!j.g.isConnected) return stop();
  const t = Math.min(1, (now - j.t0) / j.dur); apply(t);
  const [p, d] = j.cur || [j.paths[0], 0];
  try {
    const pt = p.getPointAtLength(d), m = p.getScreenCTM();
    if (m) {
      const x = m.a * pt.x + m.c * pt.y + m.e, y = m.b * pt.x + m.d * pt.y + m.f;
      pen = pen ? [pen[0] + (x - pen[0]) * 0.55, pen[1] + (y - pen[1]) * 0.55] : [x, y];
      handEl.style.transform = `translate3d(${pen[0].toFixed(1)}px,${pen[1].toFixed(1)}px,0) scale(${prefs().left ? -1 : 1},1)`;
    }
  } catch (e) { /* a path that has just left the page */ }
  if (t >= 1) { stop(true); restHand(); return; }
  raf = requestAnimationFrame(frame);
}
/* the hand stays a moment after the last stroke, then fades away */
function restHand() { clearTimeout(rest); rest = setTimeout(() => { if (handEl) { handEl.style.transition = 'opacity .38s'; handEl.style.opacity = '0'; } }, 850); }
export function stop(keepHand) {
  const j = job; job = null; cancelAnimationFrame(raf); raf = 0;
  if (j) j.paths.forEach(p => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; });
  if (!keepHand && handEl) { clearTimeout(rest); handEl.style.transition = 'none'; handEl.style.opacity = '0'; handEl.style.visibility = 'hidden'; }
}
export const busy = () => !!job;
