/* InkHand's ways of drawing (spec INK-08). The strokes, their places and their small wobble are the same in all of them; only
   what the phone is given to draw differs:
   strokes  SVG paths, as InkHand has always drawn (inkpen.js). On his phone the graphics chip leaves dark blocks (0.9.3).
   picture  each note's strokes are drawn by the processor into a small canvas; the graphics chip only shows the finished picture.
   font     the strokes made into a real font (tools/make_inkfont.py), drawn by the phone the way it draws Kalam.
   In picture and font, the character being written just now is drawn by the processor too, on a small canvas of its own.
   Needs the classic script inkdata.js (STROKES, glyph). */

export const WAYS = ['strokes', 'picture', 'font'];
const FAMILY = "'StudyFolio InkHand'", UNIT = 0.0066, PEN = 0.078, TURNS = 5;

/* the same small wobble for a character every time it is drawn (seeded by its node id) */
function rnd(str, salt) { let h = 2166136261 ^ salt; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }

/* where a character's strokes stand in its note: g the library's glyph; x, y the left end of its baseline; s and sx the size of
   a stroke unit; rot its turn in degrees about the middle of its baseline; pw the pen's width in stroke units */
export function place(c) {
  const g = glyph(c.key), s = c.fs * UNIT;
  const sx = Math.max(0.85, Math.min(1.2, (c.w * 0.96) / (g.w * s)));
  const r1 = rnd(c.id, 7), r2 = rnd(c.id, 13);
  const cx = c.x + c.w / 2 + (r1 - 0.5) * c.fs * 0.03, y = c.base + (r2 - 0.5) * c.fs * 0.035, hw = (g.w * sx * s) / 2;
  return { g, s, sx, cx, x: cx - hw, y, hw, rot: (r2 - 0.5) * 3, turn: Math.min(TURNS - 1, Math.floor(r2 * TURNS)), pw: Math.max(1, c.fs * PEN) / s };
}
/* a point of the glyph, in the note's units */
export function pointAt(p, gx, gy) {
  const a = p.rot * Math.PI / 180, u = gx * p.sx * p.s - p.hw, v = (gy - 100) * p.s;
  return [p.cx + u * Math.cos(a) - v * Math.sin(a), p.y + u * Math.sin(a) + v * Math.cos(a)];
}
/* the strokes' points up to the length d along them (all of them without d) */
export function trace(sk, d = Infinity) {
  const out = []; let at = null;
  for (const k of sk) {
    const left = d; d -= k.len; if (left <= 0) break;
    const pts = [];
    for (let i = 0; i < k.pts.length; i++) {
      const q = k.pts[i]; if (q[2] <= left || !i) { pts.push(q); continue; }
      const b = k.pts[i - 1], t = (left - b[2]) / ((q[2] - b[2]) || 1); pts.push([b[0] + (q[0] - b[0]) * t, b[1] + (q[1] - b[1]) * t]); break;
    }
    out.push(pts); at = pts[pts.length - 1];
  }
  return { lines: out, at };
}

/* ---------- picture: a canvas drawn by the processor ---------- */

const SIDE = 4096, AREA = 6e6;      /* the largest canvas for one note, in dots; past it the picture is drawn a little coarser */
const info = new WeakMap();         /* a canvas -> what it shows */
const pen2d = cv => cv.getContext('2d', { willReadFrequently: true });   /* this is what keeps it off the graphics chip */

export function drawChar(ctx, c, d) {
  const p = place(c);
  ctx.save(); ctx.translate(p.cx, p.y); ctx.rotate(p.rot * Math.PI / 180); ctx.translate(-p.hw, -100 * p.s); ctx.scale(p.sx * p.s, p.s);
  ctx.lineWidth = p.pw; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
  for (const pts of trace(p.g.items[0].sk, d).lines) { pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); if (pts.length === 1) ctx.lineTo(pts[0][0] + 0.01, pts[0][1]); }
  ctx.stroke(); ctx.restore();
}
/* the room the characters' ink takes, in the note's units */
function room(chars) {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const c of chars) {
    const p = place(c), e = p.pw * p.s + 1.5, w = p.g.w * p.sx * p.s;
    l = Math.min(l, p.x - e); r = Math.max(r, p.x + w + e); t = Math.min(t, p.y + (p.g.top - 100) * p.s - e); b = Math.max(b, p.y + (p.g.bot - 100) * p.s + e);
  }
  return { l, t, r, b };
}
export function canvas(chars) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 0;
  info.set(cv, { chars, box: chars.length ? room(chars) : null, k: 0, sig: '', skip: null });
  return cv;
}
/* draws a canvas for a note standing at r on the screen, at k screen pixels to a page unit. Its dots fall on the screen's own
   dots, so the picture is as sharp as print. inks: colour name -> colour ('' the note's own). d: the last character only up to
   this length (while it is being written) */
export function drawCanvas(cv, r, k, inks, sig, skip, d) {
  const I = info.get(cv); if (!I || !I.box || !(k > 0)) return;
  const dpr = window.devicePixelRatio || 1, z = k * dpr, x0 = Math.floor(r.left * dpr + I.box.l * z), y0 = Math.floor(r.top * dpr + I.box.t * z);
  const w = Math.ceil(r.left * dpr + I.box.r * z) - x0, h = Math.ceil(r.top * dpr + I.box.b * z) - y0;
  const q = Math.min(1, SIDE / w, SIDE / h, Math.sqrt(AREA / (w * h))), W = Math.max(1, Math.round(w * q)), H = Math.max(1, Math.round(h * q));
  if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
  /* the browser rounds a picture's own box, and the place of a turned or scaled element, to whole page units. So the box is a
     whole number of dots, the scale makes it fit, and the note's own fraction of a unit is put back in the shift */
  const n = cv.parentNode, fx = (n && parseFloat(n.style.left)) || 0, fy = (n && parseFloat(n.style.top)) || 0;
  const sx = (x0 / dpr - r.left) / k + fx - Math.round(fx), sy = (y0 / dpr - r.top) / k + fy - Math.round(fy);
  Object.assign(cv.style, { left: 0, top: 0, width: W + 'px', height: H + 'px', transformOrigin: '0 0', transform: `translate(${sx.toFixed(4)}px,${sy.toFixed(4)}px) scale(${w / W / z},${h / H / z})` });
  const ctx = pen2d(cv); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  ctx.setTransform((z * W) / w, 0, 0, (z * H) / h, ((r.left * dpr - x0) * W) / w, ((r.top * dpr - y0) * H) / h);
  for (const c of I.chars) if (c.id !== skip) { ctx.strokeStyle = inks[c.ink] || inks['']; drawChar(ctx, c, d); }
  I.k = z; I.sig = sig; I.skip = skip || null;
}
export const shows = cv => info.get(cv);
export function free(cv) { const I = info.get(cv); if (I && I.k) { cv.width = cv.height = 0; I.k = 0; } }

/* a copied element (cloneNode) has empty canvases: their pictures are copied over */
export function copyInk(from, to) {
  const a = from.querySelectorAll('canvas'), b = to.querySelectorAll('canvas');
  a.forEach((c, i) => { if (b[i] && c.width && c.height) { b[i].width = c.width; b[i].height = c.height; pen2d(b[i]).drawImage(c, 0, 0); } });
  return to;
}

/* ---------- font ---------- */

/* the font is only fetched when it is chosen; until it is there (or if it cannot be read) the picture way is used */
let font = 'none';
export const fontReady = () => font === 'ready';
export function needFont(then) {
  if (font !== 'none') return; font = 'loading';
  const get = w => document.fonts.load(`${w} 20px ${FAMILY}`, '\ue000');
  Promise.all([get(400), get(700)]).then(f => { font = f.every(x => x.length) ? 'ready' : 'failed'; if (font === 'ready') then(); }, () => { font = 'failed'; });
}
let PLACE = null;
function code(key, turn) { if (!PLACE) PLACE = new Map(Object.keys(STROKES).map((c, i) => [c, i])); return String.fromCharCode(0xE000 + PLACE.get(key) * TURNS + turn); }
/* the widths go in steps of a twentieth, so the phone keeps a handful of glyph sizes, not one for every character */
export function fontLayer(chars) {
  const d = document.createElement('div'); d.className = 'ihf';
  d.innerHTML = chars.map(c => {
    const p = place(c), q = Math.round(p.sx * 20) / 20, x = p.cx - (p.g.w * q * p.s) / 2;
    return `<i data-n="${c.id}" data-g="${code(c.key, p.turn)}" class="${c.ink ? 'ink-' + c.ink : ''}${c.fs < 12.2 ? ' sm' : ''}" style="left:${x.toFixed(2)}px;top:${p.y.toFixed(2)}px;font-size:${c.fs}px${q === 1 ? '' : `;transform:scaleX(${q})`}"></i>`;
  }).join('');
  return d;
}
