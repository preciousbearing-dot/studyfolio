/* A picture of a lesson (engine/pictures.js) as a figure of the board (engine/boards.js), every piece with a name of its own, so that her pen can
   draw it piece by piece while she talks. Used by the class maker on the phone (classplan.js) and by the kit's tools/voice/draw.mjs. Pure.
     drawn(pic) → { f: the figure, pieces: [{ id, what, kind }], tight: [words with no free place] } or { why }
   Names: tA is the letter A, t1 t2 ... the other words; AB is the line from A to B, l1 l2 ... other lines, g... the thin lines of a grid, d... dots, k... the key. */
import { picture } from './pictures.js';

/* a path as runs of points: every command the pictures use, curves in short steps */
export function runs(d) {
  const T = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [], out = []; let i = 0, c = '', x = 0, y = 0, sx = 0, sy = 0, l = null; const num = () => +T[i++], to = (a, b) => { x = a; y = b; l ? l.p.push([x, y]) : out.push((l = { p: [[x, y]] })); };
  while (i < T.length) {
    if (/[a-zA-Z]/.test(T[i])) c = T[i++]; const r = c === c.toLowerCase(), ox = r ? x : 0, oy = r ? y : 0;
    switch (c.toUpperCase()) {
      case 'M': { const a = num() + ox, b = num() + oy; l = null; to(a, b); sx = a; sy = b; c = r ? 'l' : 'L'; break; }
      case 'L': { const a = num() + ox, b = num() + oy; to(a, b); break; }
      case 'H': to(num() + ox, y); break;
      case 'V': to(x, num() + oy); break;
      case 'Q': { const a = num() + ox, b = num() + oy, e = num() + ox, f = num() + oy, x0 = x, y0 = y; for (let k = 1; k <= 6; k++) { const t = k / 6, u = 1 - t; to(u * u * x0 + 2 * u * t * a + t * t * e, u * u * y0 + 2 * u * t * b + t * t * f); } break; }
      case 'A': {
        let rx = Math.abs(num()), ry = Math.abs(num()); const ph = num() * Math.PI / 180, big = num(), sw = num(), e = num() + ox, f = num() + oy, x0 = x, y0 = y, C = Math.cos(ph), N = Math.sin(ph); if (!rx || !ry) { to(e, f); break; }
        const a = C * (x0 - e) / 2 + N * (y0 - f) / 2, b = -N * (x0 - e) / 2 + C * (y0 - f) / 2, q = a * a / rx / rx + b * b / ry / ry; if (q > 1) { rx *= Math.sqrt(q); ry *= Math.sqrt(q); }
        const k = (big === sw ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * b * b - ry * ry * a * a) / (rx * rx * b * b + ry * ry * a * a || 1))), u = k * rx * b / ry, v = -k * ry * a / rx, mx = C * u - N * v + (x0 + e) / 2, my = N * u + C * v + (y0 + f) / 2;
        const t0 = Math.atan2((b - v) / ry, (a - u) / rx); let dt = Math.atan2((-b - v) / ry, (-a - u) / rx) - t0; if (sw && dt < 0) dt += 2 * Math.PI; if (!sw && dt > 0) dt -= 2 * Math.PI;
        const n = Math.max(3, Math.ceil(Math.abs(dt) / 0.17)); for (let j = 1; j <= n; j++) { const t = t0 + dt * j / n, p = rx * Math.cos(t), z = ry * Math.sin(t); to(C * p - N * z + mx, N * p + C * z + my); } break;
      }
      case 'Z': if (l) l.close = true; x = sx; y = sy; l = null; break;
      default: return null;
    }
  }
  return out;
}
const said = t => String(t).trim().replace(/ℰ/g, 'E').replace(/[²³⁴]/g, c => '^' + ('²³⁴'.indexOf(c) + 2));
const INK = { c0: 'v', c1: 'p', c2: 'm', c3: 'p' };
/* slanted lines, one under the other, inside a closed line; the pen goes to and fro */
function hatched(l, step) {
  const out = [], v = l.map(p => p[0] + p[1]), hi = Math.max(...v); for (let c = Math.min(...v) + step / 2, k = 0; c < hi; c += step, k++) { const x = []; l.forEach((a, i) => { const b = l[(i + 1) % l.length], u = a[0] + a[1] - c, w = b[0] + b[1] - c; if ((u < 0) !== (w < 0)) { const t = u / (u - w); x.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); x.sort((a, b) => a[0] - b[0]); for (let i = 0; i + 1 < x.length; i += 2) if (Math.hypot(x[i + 1][0] - x[i][0], x[i + 1][1] - x[i][1]) > 3) out.push({ p: k % 2 ? [x[i + 1], x[i]] : [x[i], x[i + 1]], hatch: true }); } return out;
}
export function drawn(pic, { w: W = 322, h: H = 300 } = {}) {
  const r = pic && pic.data ? picture(pic.type, pic.data) : { why: 'no facts' }; if (r.why) return { why: r.why };
  const key = r.key || [], tall = t => (/\//.test(t) ? 38 : 24), kh = key.reduce((n, k) => n + tall(k[0]), 0), [bx, by, bw, bh] = r.box, z = Math.min(1, W / bw, (H - kh) / bh), X = v => +((v - bx) * z).toFixed(1), Y = v => +((v - by) * z).toFixed(1), parts = {}, pieces = [], count = {};
  const next = k => { let n; do n = k + (count[k] = (count[k] || 0) + 1); while (parts[n]); return n; }, take = (id, k) => (id && !parts[id] ? id : next(k)), four = /\bc1\b/.test(JSON.stringify([r.items.map(i => i[i[0] === 'path' ? 2 : i[0] === 'text' ? 5 : 3]), key])) , ink = look => { const m = /\bc[0-3]\b/.exec(look || ''); return m && !(four && m[0] === 'c3') ? INK[m[0]] : ''; }, add = (id, part, what, kind) => { parts[id] = part; pieces.push({ id, what, kind }); };
  /* the letters first: a line is named by the letters at its ends */
  const words = r.items.filter(i => i[0] === 'text'), names = words.filter(i => /^[A-Z]$/.test(String(i[3]).trim())).map(i => ({ t: i[3].trim(), x: i[1], y: i[2] - 4 }));
  const by2 = p => { const l = names.map(n => [Math.hypot(n.x - p[0], n.y - p[1]), n.t]).sort((a, b) => a[0] - b[0])[0]; return l && l[0] < 26 ? l[1] : ''; };
  /* what is laid on a number line is drawn after the line; an open circle keeps its middle free */
  const heavy = i => i[0] === 'path' && /thick/.test(i[2] || ''), hollow = r.items.filter(i => i[0] === 'dot' && /open/.test(i[3] || ''));
  for (const i of [...r.items.filter(i => i[0] !== 'dot' && i[0] !== 'text' && !heavy(i)), ...r.items.filter(heavy), ...r.items.filter(i => i[0] === 'dot' || i[0] === 'text')]) {
    if (i[0] === 'path') {
      const look = i[2] || '', fine = /\bthin\b|grid|dash/.test(look); let all = runs(i[1]); if (!all) return { why: 'a line that the board cannot read' };
      /* a region shaded in many flat strips (a Venn diagram) is hatched by hand: a thin line through every fourth strip */
      if (all.length > 30 && /shade/.test(look)) { const at = [...new Set(all.map(q => q.p[0][1]))].sort((a, b) => a - b), step = Math.max(1, Math.round(9 / Math.max(0.5, at[1] - at[0]))); all = all.filter(q => at.indexOf(q.p[0][1]) % step === 0).map(q => { const x = q.p.map(p => p[0]), y = q.p.map(p => p[1]), m = (Math.min(...y) + Math.max(...y)) / 2; return { p: [[Math.min(...x), m], [Math.max(...x), m]], hatch: true }; }); }
      /* any other shaded region: slanted lines inside it, no outline of its own (it would hide the edge of the graph, and whether that is broken) */
      else if (/shade/.test(look)) all = all.flatMap(q => (q.close ? hatched(q.p, 9 / z) : [q]));
      for (const q of all) {
        if (heavy(i) && q.p.length === 2) hollow.forEach(o => q.p.forEach((e, j) => { if (Math.hypot(e[0] - o[1], e[1] - o[2]) < 1) q.p[j] = [e[0] + 5 * Math.sign(q.p[1 - j][0] - e[0]), e[1]]; }));
        let l = q.p.map(p => [X(p[0]), Y(p[1])]).filter((p, j, a) => !j || Math.hypot(p[0] - a[j - 1][0], p[1] - a[j - 1][1]) > 0.3); if (l.length > 60) { const e = (l.length - 1) / 59; l = Array.from({ length: 60 }, (_, j) => l[Math.round(j * e)]); } if (l.length < 2) continue;
        const a = by2(q.p[0]), b = by2(q.p[q.p.length - 1]), two = !q.close && q.p.length === 2 && a && b && a !== b ? a + b : '', c = ink(look), id = take(two && !parts[two[1] + two[0]] ? two : '', q.hatch ? 's' : /grid/.test(look) ? 'g' : 'l'), box = [Math.min(...l.map(p => p[0])), Math.min(...l.map(p => p[1])), Math.max(...l.map(p => p[0])), Math.max(...l.map(p => p[1]))].map(Math.round);
        add(id, { l, ...(q.close ? { close: true } : {}), ...(q.close && /fill|slice|shade|block|sea/.test(look) ? { fill: true } : {}), ...(c ? { c } : {}), ...(q.hatch || /grid|\bthin\b/.test(look) && !/dash/.test(look) ? { thin: true } : {}), ...(heavy(i) ? { thick: true } : {}), ...(/dash/.test(look) && !q.close ? { dash: true } : {}) }, `${/grid/.test(look) ? 'grid line' : /axis/.test(look) ? 'axis' : q.hatch ? 'shading' : /slice/.test(look) ? 'slice' : /block/.test(look) ? 'bar' : q.close ? 'closed line' : q.p.length > 2 ? 'curve' : 'line'}${fine ? ', thin' : ''}${two ? ` ${two}` : ''}, x ${box[0]} to ${box[2]}, y ${box[1]} to ${box[3]}`, q.hatch ? 'shade' : /grid/.test(look) ? 'grid' : fine ? 'thin' : 'main');
      }
    } else if (i[0] === 'dot') { const x = X(i[1]), y = Y(i[2]), open = /open/.test(i[3] || ''), big = /big/.test(i[3] || ''), n = big ? 33 : 9; add(next('d'), { l: Array.from({ length: n }, (_, k) => { const d = open ? 4.4 : big ? 4 * (1 - k / n) + 0.6 : 1.2, t = open ? k / (n - 1) * 2 * Math.PI : k * Math.PI / 4; return [+(x + d * Math.cos(t)).toFixed(1), +(y + d * Math.sin(t)).toFixed(1)]; }), c: 'p' }, `${open ? 'open circle' : big ? 'filled circle' : 'dot'}${by2([i[1], i[2]]) ? ' at ' + by2([i[1], i[2]]) : ''}`, 'main'); }
    else if (i[0] === 'text') {
      const t = said(i[3]); if (!t) continue; if (t.length > 24) return { why: `"${t}" is too long for the board` };
      const size = Math.max(14, Math.min(20, (i[6] || 13) * z * 1.15)), w = t.length * size * 0.5, x = X(i[1]) - (i[4] === 'middle' ? w / 2 : i[4] === 'end' ? w : 0), c = ink(i[5]) || (/strong/.test(i[5] || '') ? 'm' : '');
      add(take(/^[A-Z]$/.test(t) ? 't' + t : '', 't'), { t, size: +size.toFixed(1), at: [+Math.max(0, Math.min(W - w, x)).toFixed(1), Y(i[2])], ...(c ? { c } : {}) }, `"${t}"`, 'word');
    }
  }
  let y = Math.ceil(bh * z) + 4; const g = X(bx + bw / 2) - 60;
  for (const [t, c, dash, box] of key) { if (tall(t) > 24) y += 7; const n = next('k'), q = ink(c); add(n + 'c', { l: box ? [[g, y + 3], [g + 13, y + 3], [g + 13, y + 16], [g, y + 16]] : [[g - 12, y + 10], [g + 13, y + 10]], ...(box ? { close: true, fill: true } : {}), ...(dash ? { dash: true } : {}), ...(q ? { c: q } : {}) }, `the key's colour of "${t}"`, 'key'); add(n, { t: said(t).slice(0, 24), size: 16, at: [g + 22, y + 15] }, `"${t}" in the key`, 'key'); y += tall(t) > 24 ? 31 : 24; }
  if (pieces.length > 400) return { why: 'too many lines for the board' };
  return { f: { w: Math.min(326, Math.ceil(bw * z) + 4), h: y + 2, parts }, pieces, tight: r.tight || [] };
}
