/* InkHand on the new-engine page.
   The engine lays the note out in the chosen font, exactly as without InkHand. InkHand then reads where each character
   landed, hides the printed glyph and draws the same character as pen strokes in a see-through layer inside the note.
   Nothing it does can move anything: the note's size, the cursor and taps all come from the printed layout.
   A character typed just now is written stroke by stroke, with a virtual hand, unless reduced motion is on.
   The strokes can be drawn in three ways (inkways.js, spec INK-08), chosen in Aa and Settings.
   Needs the classic scripts inkdata.js (STROKES, glyph) and inkskins.js (SKINS). */
import { WAYS, canvas, copyInk, drawCanvas, fontLayer, fontReady, free, needFont, place, pointAt, shows, trace } from './inkways.js';
export { copyInk };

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
    /* how the strokes are drawn (INK-08): strokes (as before 0.9.4), picture or font */
    way: WAYS.includes(p.way) ? p.way : 'picture',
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
const strokes = c => PATHS[c] || (PATHS[c] = glyph(c).items[0].sk.map(k => k.pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('')));

/* the characters of one note: element, node id, character, box and baseline, in page pixels */
export function read(blk, k) {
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
let armedUntil = 0, last = null;
/* the keyboard calls this just before it changes the note: what appears next is written by the hand */
export function arm() { armedUntil = performance.now() + 600; }
/* the way in use now: the font once it is there, the picture until then */
function wayNow() {
  const w = prefs().way; if (w !== 'font') return w;
  if (!fontReady()) needFont(() => { if (last && last.page.isConnected && on()) paint(last.page, last.page.getBoundingClientRect().width / last.page.offsetWidth || 1, last.key); });
  return fontReady() ? 'font' : 'picture';
}

/* after each render: draw every note that has no ink layer yet; with InkHand off, take any layer away */
export function paint(page, k, pageKey) {
  if (!page) return;
  page.classList.toggle('inked', on());
  if (!on()) { clear(page); return; }
  const way = wayNow(); last = { page, key: pageKey };
  if (page._way !== way) { clear(page); page._way = way; }
  const was = seen.get(pageKey), now = new Set(), fresh = [], todo = [];
  for (const blk of page.querySelectorAll('.blk')) {
    /* drawn already: the renderer makes a new element for a note that changed */
    const old = blk.querySelector(':scope > .ih');
    if (old) { for (const n of drawn.get(old) || []) now.add(n); continue; }   /* its ids, kept when it was drawn (PERF-02) */
    const chars = read(blk, k);
    for (const c of chars) { c.id = esc(c.id); now.add(c.id); if (was && !was.has(c.id)) fresh.push(c); }
    todo.push([blk, chars]);
  }
  /* one or two new characters straight after a key: the last one is written live */
  const next = performance.now() < armedUntil && fresh.length && fresh.length <= 2 ? fresh[fresh.length - 1] : null;
  const skip = next && way !== 'strokes' && moves() ? next.id : null;       /* drawn by the hand first, then by its note */
  const tone = way === 'picture' ? tones(page) : null, seat = tone && todo.length ? spots(page, todo.map(t => t[0])) : null;
  todo.forEach(([blk, chars], i) => {
    let lay;
    if (way === 'strokes') { lay = document.createElementNS(NS, 'svg'); lay.innerHTML = chars.map(groupFor).join(''); }
    else if (way === 'font') { lay = fontLayer(chars); if (skip) { const g = lay.querySelector(`[data-n="${skip}"]`); if (g) g.style.visibility = 'hidden'; } }
    else lay = canvas(chars);
    lay.classList.add('ih'); lay.setAttribute('aria-hidden', 'true'); blk.appendChild(lay);
    if (seat && seat[i].near) drawCanvas(lay, seat[i], k, tone.of(blk), tone.sig, skip);
    drawn.set(lay, chars.map(c => c.id)); page._ink = true;
    for (const c of chars) c.e.classList.add('ih-g');
  });
  seen.set(pageKey, now);
  if (tone) { watch(page, todo.map(t => t[0])); if (page._tone !== tone.sig) { page._tone = tone.sig; sharpen(); } }
  if (next) write(page, next, k);
  else if (job && !job.alive()) stop();
}
function groupFor(c) {
  const p = place(c);
  return `<g data-n="${c.id}"${c.ink ? ` class="ink-${c.ink}"` : ''} transform="translate(${p.x.toFixed(2)} ${(p.y - 100 * p.s).toFixed(2)}) rotate(${p.rot.toFixed(1)} ${p.hw.toFixed(2)} ${(100 * p.s).toFixed(2)}) scale(${(p.sx * p.s).toFixed(4)} ${p.s.toFixed(4)})" fill="none" stroke="currentColor" stroke-width="${p.pw.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round">${strokes(c.key).map(d => `<path d="${d}"/>`).join('')}</g>`;
}

/* a page for paper (pdf.js): drawn once, as strokes whatever the way on the screen is, and never written live */
export function still(page, k) {
  if (!on()) return; page.classList.add('inked');
  for (const blk of page.querySelectorAll('.blk')) { const chars = read(blk, k); for (const c of chars) { c.id = esc(c.id); c.e.classList.add('ih-g'); } const lay = document.createElementNS(NS, 'svg'); lay.innerHTML = chars.map(groupFor).join(''); lay.classList.add('ih'); blk.appendChild(lay); }
}

/* ---------- the picture way: colours, notes near the view, sharpness ---------- */

/* the page's inks as they are now (a dark page has lighter ones). sig changes when any of them does */
function tones(page) {
  const cs = getComputedStyle(page), inks = { '': cs.color }; let sig = cs.color;
  for (const n of ['blue', 'black', 'red', 'green', 'worked']) sig += '|' + (inks[n] = cs.getPropertyValue('--c-' + n).trim() || cs.color);
  const own = {};      /* a note's own ink is a class on it, so one look at each is enough */
  return { sig, of(blk) { const m = /(?:^| )ink-([a-z]+)/.exec(blk.className), n = m ? m[1] : ''; return own[n] || (own[n] = { ...inks, '': getComputedStyle(blk).color }); } };
}
/* where notes stand on the screen; near: within a screen's height of the view, so scrolling never meets a missing one */
function spots(page, blks) {
  const st = page.closest('#stage,.stg'), v = st ? st.getBoundingClientRect() : { top: 0, left: 0, right: innerWidth, bottom: innerHeight }, m = innerHeight;
  return blks.map(b => { const r = b.getBoundingClientRect(); return { left: r.left, top: r.top, near: r.bottom > v.top - m && r.top < v.bottom + m && r.right > v.left - m && r.left < v.right + m }; });
}
/* only notes near the view keep a picture, so memory stays flat on a long or zoomed page (PERF-04) */
let IO = null, ioPage = null, ioRoot = null;
function watch(page, added) {
  if (typeof IntersectionObserver !== 'function') return;
  const root = page.closest('#stage,.stg');
  if (!IO || ioPage !== page || ioRoot !== root) {
    if (IO) IO.disconnect(); ioPage = page; ioRoot = root; added = page.querySelectorAll('.blk');
    IO = new IntersectionObserver(es => {
      const come = [];
      for (const e of es) { const cv = e.target.querySelector(':scope > canvas.ih'); if (!cv) { if (!e.target.isConnected) IO.unobserve(e.target); } else if (e.isIntersecting) come.push(e.target); else free(cv); }
      if (come.length) redraw(page, come);
    }, { root, rootMargin: '100% 100%' });
  }
  added.forEach(b => IO.observe(b));
}
/* draw again the pictures that no longer fit: drawn at another zoom, in other colours, or not drawn yet */
function redraw(page, blks) {
  if (!page.isConnected || page._way !== 'picture' || !on()) return;
  const k = page.getBoundingClientRect().width / page.offsetWidth || 1, z = k * (window.devicePixelRatio || 1), tone = tones(page); page._tone = tone.sig;
  const list = blks.filter(b => { const I = shows(b.querySelector(':scope > canvas.ih')); return I && (Math.abs(I.k - z) > z * 0.002 || I.sig !== tone.sig); });
  const seat = spots(page, list), inks = list.map(b => tone.of(b));
  list.forEach((b, i) => { const cv = b.querySelector(':scope > canvas.ih'); if (seat[i].near) drawCanvas(cv, seat[i], k, inks[i], tone.sig, job && job.lay === cv ? job.id : null); else free(cv); });
}
/* the page's scale or colours changed (fit() in main.js, the theme): while fingers pinch, the pictures stretch with the page;
   a moment after they rest, they are drawn again, sharp */
let calm = 0;
export function sharpen() {
  clearTimeout(calm); if (!last || last.page._way !== 'picture') return;
  calm = setTimeout(() => { if (last && last.page.isConnected) redraw(last.page, [...last.page.querySelectorAll('.blk')]); }, 120);
}
/* the other paper on the screen (rough paper beside the page, nb2.js): its pictures are kept sharp and in the right colours too */
let extra = null;
export function second(page) { extra = page; }
export function refresh(page) { if (page) redraw(page, [...page.querySelectorAll('.blk')]); }
new MutationObserver(() => { sharpen(); if (extra) setTimeout(() => refresh(extra), 130); }).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-pdark'] });
const esc = s => String(s).replace(/[^a-zA-Z0-9_)-]/g, '');
export function clear(page) {
  if (!page._ink) return stop();          /* nothing was ever inked on this page: no search through it (PERF-02) */
  page._ink = false;
  page.querySelectorAll('.ih, .ihlive').forEach(e => e.remove());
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
/* whether a new character is written before his eyes, or simply there */
const moves = () => { const p = prefs(); return !CALM && !!p.hand && p.speed !== 'off'; };
function write(page, c, k) {
  const blk = c.e.closest('.blk'), lay = blk && blk.querySelector(':scope > .ih'); if (!lay) return;
  stop(true);
  if (!moves()) return;
  const p = prefs(), j = page._way === 'strokes' ? svgJob(lay, c) : penJob(page, blk, lay, c, k); if (!j) return;
  const t0 = performance.now(), gap = t0 - typedAt; typedAt = t0;
  /* never slower than the typing, so the page never falls behind the keys */
  let dur = Math.max(110, Math.min(280, j.total * 1.3)) / p.rate / (p.speed === 'fast' ? 2 : 1);
  if (gap < dur * 1.2) dur = Math.max(70, gap * 0.85);
  job = Object.assign(j, { t0, dur }); job.show(0);
  dress();
  const h = hand(); clearTimeout(rest); h.style.visibility = 'visible'; h.style.transition = 'opacity .12s'; h.style.opacity = '1'; pen = null;
  if (!raf) raf = requestAnimationFrame(frame);
}
/* one character being written. show(t): drawn up to the part t of its length; tip(): the pen's place on the screen; end():
   the whole character stands in its note */
function svgJob(lay, c) {
  const g = lay.querySelector(`g[data-n="${c.id}"]`), paths = g ? [...g.querySelectorAll('path')] : []; if (!paths.length) return null;
  const lens = paths.map(x => x.getTotalLength()), total = lens.reduce((a, b) => a + b, 0) || 1; let cur = null;
  return {
    lay, id: c.id, total, alive: () => g.isConnected,
    show(t) {
      let left = t * total;
      paths.forEach((p, i) => {
        const L = lens[i], d = Math.max(0, Math.min(L, left)); left -= L;
        p.style.strokeDasharray = L + ' ' + (L + 2); p.style.strokeDashoffset = String(L - d);
        if (d > 0) cur = [p, d];
      });
    },
    tip() {
      const [p, d] = cur || [paths[0], 0], pt = p.getPointAtLength(d), m = p.getScreenCTM();
      return m && [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f];
    },
    end() { paths.forEach(p => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }); },
  };
}
function penJob(page, blk, lay, c, k) {
  const p = place(c), sk = p.g.items[0].sk; if (!sk.length) return null;
  const total = sk.reduce((a, s) => a + s.len, 0) || 1, live = canvas([c]), tone = tones(page), inks = tone.of(blk);
  live.className = 'ihlive'; live.setAttribute('aria-hidden', 'true'); blk.appendChild(live);
  let at = sk[0].pts[0];
  const scale = () => page.getBoundingClientRect().width / page.offsetWidth || k;
  return {
    lay, id: c.id, total, alive: () => live.isConnected,
    show(t) { const d = Math.max(0.01, t * total); at = trace(sk, d).at || at; drawCanvas(live, blk.getBoundingClientRect(), scale(), inks, tone.sig, null, d); },
    tip() { const r = blk.getBoundingClientRect(), q = pointAt(p, at[0], at[1]), z = scale(); return [r.left + q[0] * z, r.top + q[1] * z]; },
    end() {
      if (page._way === 'font') { const g = lay.querySelector(`[data-n="${c.id}"]`); if (g) g.style.visibility = ''; }
      else if (lay.isConnected && shows(lay)?.skip) drawCanvas(lay, blk.getBoundingClientRect(), scale(), tones(page).of(blk), tones(page).sig);
      live.remove();
    },
  };
}
function frame(now) {
  raf = 0; const j = job; if (!j) return;
  if (!j.alive()) return stop();
  const t = Math.min(1, (now - j.t0) / j.dur); j.show(Math.max(0, t));
  try {
    const at = j.tip();
    if (at) {
      pen = pen ? [pen[0] + (at[0] - pen[0]) * 0.55, pen[1] + (at[1] - pen[1]) * 0.55] : at;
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
  if (j) j.end();
  if (!keepHand && handEl) { clearTimeout(rest); handEl.style.transition = 'none'; handEl.style.opacity = '0'; handEl.style.visibility = 'hidden'; }
}
export const busy = () => !!job;
