/* A drawing of bearings for a class, every angle worked out, never guessed:
     node tools/voice/compass.mjs P Q:125:"10 km" R:215:"6 km"
   the first place, then each next place with its bearing from the one before (0 to 360, clockwise from north) and what is written on the way (or nothing).
   It prints a figure for ['f', ...] and names its parts, for ['d', '#...'], ['s', '#...'], ['p', '#...'].
   For a place called P:  Ppt its dot   Pt its name   Pn Pe Ps Pw the four poles   Pnt Pet Pst Pwt their letters N E S W
   For the way from P to Q:  PQ the way   PQt what is written on it   PQa the turn from north, clockwise, with its arrow   PQat its angle, "125°"
     PQb, PQbt the turn at Q back to P, for the bearing back ("305°"): only with --back
   --close joins the last place to the first (the part "home")   --size=50 the poles' length and --long=150 the longest way, when you want your own
   It tries many sizes, and gives every word a place of its own; LOOK says when one could not be found. */
const args = process.argv.slice(2), opt = n => args.find(a => a.startsWith('--' + n))?.split('=')[1], has = n => args.includes('--' + n), names = args.filter(a => !a.startsWith('--'));
const stop = t => { console.error(t); process.exit(1); };
if (names.length < 2) stop('compass.mjs P Q:125:"10 km" ...');
const rad = b => b * Math.PI / 180, go = (p, b, d) => [p[0] + d * Math.sin(rad(b)), p[1] - d * Math.cos(rad(b))];
const legs = names.slice(1).map(a => { const [to, b, say = ''] = a.split(':'); if (!/^[A-Z]$/.test(to) || !(+b >= 0 && +b < 360) || b === '') stop(`${a}: a capital letter, a bearing from 0 to 359, and the words`); return { to, b: +b, say }; });
if (!/^[A-Z]$/.test(names[0]) || new Set([names[0], ...legs.map(l => l.to)]).size !== names.length) stop('each place is one capital letter of its own');
const size = l => parseFloat(l.say) || 0, most = Math.max(...legs.map(size)), three = b => String(Math.round(b)).padStart(3, '0') + '°', W = (t, z) => t.length * z * 0.56, r1 = v => Math.round(v * 10) / 10;
const cross = (a, b, c) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1; for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; if (x > c[0] - 1.5 && x < c[2] + 1.5 && y > c[1] && y < c[3]) return true; } return false; };

function build(pole, long) {
  const parts = {}, put = [], bad = [], at = { [names[0]]: [0, 0] }; let here = names[0], short = 0, far = 0; const R = pole * 0.42;
  const line = (n, l, c) => { parts[n] = { l, ...(c ? { c } : {}) }; };
  for (const l of legs) { l.from = here; const d = legs.every(size) ? long * size(l) / most : long; if (d < pole + 12) short++; at[l.to] = go(at[here], l.b, d); here = l.to; }
  const turn = (n, p, b, c) => { const k = Math.max(3, Math.ceil(b / 9)), l = Array.from({ length: k + 1 }, (_, i) => go(p, b * i / k, R)), e = l[k]; if (b > 20) l.push(go(e, b - 90 - 30, 7), e, go(e, b - 90 + 40, 7)); line(n, l, c); };
  const P = Object.entries(at); for (const [n, p] of P) { [['n', 0], ['e', 90], ['s', 180], ['w', 270]].forEach(([k, b]) => line(n + k, [p, go(p, b, pole)])); const d = 1.6; line(n + 'pt', [[p[0] - d, p[1] - d], [p[0] + d, p[1] - d], [p[0] + d, p[1] + d], [p[0] - d, p[1] + d], [p[0] - d, p[1] - d]], 'v'); }
  for (const l of legs) { const n = l.from + l.to; line(n, [at[l.from], at[l.to]], 'v'); if (l.b) turn(n + 'a', at[l.from], l.b, 'm'); if (has('back') && (l.b + 180) % 360) turn(n + 'b', at[l.to], (l.b + 180) % 360, 'p'); }
  if (has('close')) line('home', [at[here], at[names[0]]], 'p');
  const lines = Object.entries(parts).flatMap(([n, q]) => q.l.slice(1).map((b, i) => [n, q.l[i], b]));
  /* the first place that is free, the best liked first */
  const word = (n, t, z, c, tries) => {
    let best = null; for (const mid of tries) { const b = [mid[0] - W(t, z) / 2, mid[1] - z * 0.46, mid[0] + W(t, z) / 2, mid[1] + z * 0.46], on = [...new Set([...put.filter(w => b[0] < w.b[2] + 2 && w.b[0] < b[2] + 2 && b[1] < w.b[3] + 1 && w.b[1] < b[3] + 1).map(w => w.n), ...lines.filter(l => cross(l[1], l[2], b)).map(l => l[0])])]; if (!best || on.length < best.on.length) best = { b, mid, on }; if (!on.length) break; }
    if (n.endsWith('at') || n.endsWith('bt')) { const p = at[n[n.endsWith('at') ? 0 : 1]]; far += Math.max(0, Math.hypot(best.mid[0] - p[0], best.mid[1] - p[1]) - R - 26) * 4; }
    if (best.on.length) bad.push(`#${n} stands on ${best.on.map(x => '#' + x).join(' and ')}`); put.push({ n, b: best.b }); parts[n] = { t, at: [best.mid[0] - W(t, z) / 2, best.mid[1] + z * 0.33], size: z, ...(c ? { c } : {}) };
  };
  for (const [n, p] of P) [['n', 0], ['e', 90], ['s', 180], ['w', 270]].forEach(([k, b]) => word(n + k + 't', k.toUpperCase(), 16, '', [go(p, b, pole + 10), ...[pole - 4, pole - 12].flatMap(d => [90, -90].map(s => go(go(p, b, d), b + s, 11)))]));
  const angle = (n, p, b, c) => { const l = []; for (const r of [R + 17, R + 24, R + 31, R - 14, R + 40, R + 50]) for (let k = 0; k <= 12; k++) { const x = b / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * b / 14; l.push(go(p, x, r)); } /* a narrow turn: beside the north pole */ if (b < 60) for (const y of [R, R + 8, R - 6, R + 16]) for (const x of [22, 27]) l.splice(b < 45 ? 0 : l.length, 0, [p[0] - x, p[1] - y]); else for (const r of [R + 14, R + 20, R + 28]) for (let x = 8; x < b; x += 6) l.push(go(p, x, r)); word(n, three(b), 17, c, l); };
  for (const l of legs) { const n = l.from + l.to; if (l.b) angle(n + 'at', at[l.from], l.b, 'm'); if (has('back') && (l.b + 180) % 360) angle(n + 'bt', at[l.to], (l.b + 180) % 360, 'p'); }
  for (const l of legs) if (l.say) { const p = at[l.from], q = at[l.to], c = []; for (const o of [14, 20, 26, 34]) for (const f of [0.5, 0.56, 0.44, 0.62, 0.38, 0.7, 0.3, 0.78, 0.22]) for (const s of [90, -90]) c.push(go([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], l.b + s, o + Math.abs(Math.cos(rad(l.b))) * W(l.say, 18) / 2 - 4)); word(l.from + l.to + 't', l.say, 18, 'v', c); }
  for (const [n, p] of P) word(n + 't', n, 21, 'v', [15, 19, 24, 30].flatMap(r => [225, 315, 135, 45, 250, 200, 290, 340, 110, 160, 20, 70].map(b => go(p, b, r))));
  const xs = [...Object.values(parts).flatMap(q => (q.l || []).map(p => p[0])), ...put.flatMap(w => [w.b[0], w.b[2]])], ys = [...Object.values(parts).flatMap(q => (q.l || []).map(p => p[1])), ...put.flatMap(w => [w.b[1], w.b[3]])];
  const x0 = Math.min(...xs) - 4, y0 = Math.min(...ys) - 4, w = Math.ceil(Math.max(...xs) - x0 + 4), h = Math.ceil(Math.max(...ys) - y0 + 4);
  for (const q of Object.values(parts)) if (q.l) q.l = q.l.map(p => [r1(p[0] - x0), r1(p[1] - y0)]); else q.at = [r1(q.at[0] - x0), r1(q.at[1] - y0)];
  return { fig: { w, h, parts }, bad, cost: bad.length * 100 + short * 60 + far + Math.max(0, h - 250) * 2 - pole * 0.5 - long * 0.15 };
}
let best = null; const sizes = opt('size') ? [+opt('size')] : [66, 60, 54, 48, 42, 36], longs = opt('long') ? [+opt('long')] : Array.from({ length: 15 }, (_, i) => 220 - i * 10);
for (const a of sizes) for (const b of longs) { const r = build(a, b); if (r.fig.w <= 322 && r.fig.h <= 330 && (!best || r.cost < best.cost)) best = r; }
if (!best) stop('it does not fit a page (322 by 330): a smaller --size or --long, or fewer places');
best.bad.forEach(t => console.error('LOOK  ' + t + ': move it, or leave one of them out'));
console.log(JSON.stringify(best.fig));
