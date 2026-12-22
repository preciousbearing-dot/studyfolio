/* The page curl: a page of the exercise book is turned by its corner, the way reading apps turn a page.
   The corner C (bottom or top of the outer edge) is held at the point P. The paper folds along the line that is equally far
   from C and P: the part of the page on C's side of that line is lifted and laid over, mirrored across the line, so its back
   shows (with the writing faintly through it). What lies under the lifted part is the next page.
   Everything is in the coordinates of a box over the page area (w x h); the pages are copies of the drawn page, so the
   real page is never moved. */
import { copyInk } from './inkways.js';

/* keep the part of a polygon on one side of a line: points X with (X - m) . d >= 0 */
function clipPoly(poly, m, d, keepPositive) {
  const s = q => ((q[0] - m[0]) * d[0] + (q[1] - m[1]) * d[1]) * (keepPositive ? 1 : -1);
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], sa = s(a), sb = s(b);
    if (sa >= 0) out.push(a);
    if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
const css = poly => poly.length < 3 ? 'polygon(0 0,0 0,0 0)' : 'polygon(' + poly.map(p => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join(',') + ')';

/* box: the element over the page area. top: the page that turns (a copy). under: what shows under it, or null when the
   real page underneath shows through. corner: 'bottom' or 'top'. */
export function makeCurl(box, top, under, corner) {
  const w = box.clientWidth, h = box.clientHeight, C = [w, corner === 'top' ? 0 : h];
  box.classList.add('curl');
  if (under) { under.classList.add('cl-under'); box.appendChild(under); }
  const ushade = document.createElement('i'); ushade.className = 'cl-ushade'; box.appendChild(ushade);
  top.classList.add('cl-top'); box.appendChild(top);
  /* the lifted part: a second copy, mirrored across the fold, with the paper's back over it and a soft shade */
  const flap = document.createElement('div'); flap.className = 'cl-flap';
  const inner = document.createElement('div'); inner.className = 'cl-inner';
  inner.appendChild(copyInk(top, top.cloneNode(true))); inner.firstChild.className = 'cl-copy';
  const back = document.createElement('i'); back.className = 'cl-back'; inner.appendChild(back);
  const fshade = document.createElement('i'); fshade.className = 'cl-fshade'; inner.appendChild(fshade);
  flap.appendChild(inner); box.appendChild(flap);
  const rect = [[0, 0], [w, 0], [w, h], [0, h]];
  let P = C.slice();
  function set(px, py) {
    P = [px, py];
    const d = [P[0] - C[0], P[1] - C[1]], L = Math.hypot(d[0], d[1]);
    if (L < 0.5) { top.style.clipPath = ''; flap.style.display = 'none'; ushade.style.display = 'none'; return; }
    flap.style.display = ''; ushade.style.display = '';
    const m = [(P[0] + C[0]) / 2, (P[1] + C[1]) / 2], n = [d[0] / L, d[1] / L];
    top.style.clipPath = css(clipPoly(rect, m, d, true));          /* the part still lying flat */
    inner.style.clipPath = css(clipPoly(rect, m, d, false));       /* the part that is lifted */
    /* reflection across the fold line: X' = X - 2((X - m) . n) n */
    const k = m[0] * n[0] + m[1] * n[1];
    flap.style.transform = `matrix(${1 - 2 * n[0] * n[0]},${-2 * n[0] * n[1]},${-2 * n[0] * n[1]},${1 - 2 * n[1] * n[1]},${2 * k * n[0]},${2 * k * n[1]})`;
    /* shades lie along the fold: on the lifted back (toward its edge) and on the page beneath (a shadow near the fold) */
    const ang = Math.atan2(-n[1], -n[0]) * 180 / Math.PI, len = Math.hypot(w, h) * 2;
    const band = `translate(${m[0]}px,${m[1]}px) rotate(${ang}deg) translate(0,${-len / 2}px)`;
    fshade.style.transform = band; fshade.style.height = len + 'px';
    ushade.style.transform = band; ushade.style.height = len + 'px';
    /* the deeper the turn, the darker the shadow; it softens as the page lies down on the other side */
    const t = Math.min(1, L / (2 * w));
    ushade.style.opacity = String(Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.9 + 0.1);
  }
  set(P[0], P[1]);
  /* animate the corner to (x, y) along a slight arc; then call done */
  function to(x, y, ms, done) {
    const a = P.slice(), t0 = performance.now(), lift = (corner === 'top' ? 1 : -1) * h * 0.06;
    const step = now => {
      const u = Math.min(1, (now - t0) / ms), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      set(a[0] + (x - a[0]) * e, a[1] + (y - a[1]) * e + Math.sin(Math.PI * e) * lift * (Math.abs(x - a[0]) / (2 * w)));
      if (u < 1) requestAnimationFrame(step); else done && done();
    };
    requestAnimationFrame(step);
  }
  return { w, h, C, set, to, get P() { return P; } };
}
