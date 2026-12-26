/* Coins thrown, dice rolled, balls drawn. What comes up is given (engine/scenes.js); how it gets there: gravity, a spin that dies away, and nothing ever sinks into the table. */
import { T, TONE, look, mat, mesh, metal, soften, words } from './stage.js';
import { clamp, soft } from '../../engine/scenes.js';
const Y = new T.Vector3(0, 1, 0), rnd = (i, k) => { const v = Math.sin(i * 91.7 + k * 47.3) * 9631.7; return v - Math.floor(v); };
/* heights of a thing thrown: up and down in `air`, then two small hops */
const hop = (s, air, high) => { const h = [[air, high], [air * 0.3, high * 0.07], [air * 0.15, high * 0.014]]; for (const [d, y] of h) { if (s < d) { const p = s / d; return 4 * y * p * (1 - p); } s -= d; } return 0; };
function coins(n) {
  const group = new T.Group(), R = n > 3 ? 0.42 : n > 1 ? 0.56 : 0.8, H = R * 0.13, all = [], edge = metal(0xd8a23c, { roughness: 0.32 });
  const side = new T.CylinderGeometry(R, R, H, 160, 1, true), p = side.attributes.position; for (let i = 0; i < p.count; i++) { const k = i % 161 % 2 ? 1 : 0.985; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } side.computeVertexNormals();
  const face = c => {
    const draw = (bump) => (g, w) => { const r = w / 2, ring = (a, lw, col) => { g.beginPath(); g.arc(r, r, a, 0, 7); g.lineWidth = lw; g.strokeStyle = col; g.stroke(); }; g.fillStyle = bump ? '#666' : '#e3b04b'; g.fillRect(0, 0, w, w); ring(r - 16, 30, bump ? '#fff' : '#f0c766'); ring(r - 46, 5, bump ? '#bbb' : '#b98524'); for (let i = 0; i < 60; i++) { const a = (i / 60) * 2 * Math.PI; g.beginPath(); g.arc(r + Math.cos(a) * (r - 62), r + Math.sin(a) * (r - 62), 4.5, 0, 7); g.fillStyle = bump ? '#ddd' : '#c89232'; g.fill(); } g.fillStyle = bump ? '#fff' : '#8a5c10'; g.font = `600 ${w * 0.075}px 'Schibsted Grotesk',sans-serif`; g.textAlign = 'center'; g.fillText(c === 'H' ? 'HEADS' : 'TAILS', r, r * 1.62); };
    const o = { w: 512, h: 512, size: 280, weight: 700, font: "'Newsreader',Georgia,serif" }; return metal(0xffffff, { map: words(c, { ...o, color: '#7d520c', paint: draw(false) }), bumpMap: words(c, { ...o, color: '#fff', paint: draw(true) }), bumpScale: 5, roughness: 0.34 });
  };
  const F = { H: face('H'), T: face('T') }, disc = new T.CircleGeometry(R * 0.995, 96);
  for (let i = 0; i < n; i++) { const c = new T.Group(); mesh(side, edge, c); const a = mesh(disc, F.H, c), b = mesh(disc, F.T, c); a.rotation.x = -Math.PI / 2; a.position.y = H / 2; b.rotation.x = Math.PI / 2; b.rotation.z = 0; b.position.y = -H / 2; group.add(c); all.push(c); }
  const row = n > 3 ? Math.ceil(n / 2) : n, home = i => [((i % row) - (row - 1) / 2) * R * 2.45, (n > 3 ? Math.floor(i / row) * 2 - 1 : 0) * R * 1.15], ax = new T.Vector3(), q = new T.Quaternion();
  return { group, reach: 3, pose(S, t, run, cam) {
    all.forEach((c, i) => {
      const f = S.n >= 0 ? run.falls[S.n] : null, was = S.n > 0 ? run.falls[S.n - 1].v[i] : 'H', v = f ? f.v[i] : 'H', s = Math.max(0, S.p - i * 0.05), air = 1.12, [x, z] = home(i), turns = 5 + Math.floor(rnd(i, S.n) * 2), flip = v === was ? 0 : 1, go = clamp(s / air), a = (was === 'T' ? Math.PI : 0) + (f ? (turns * 2 + flip) * Math.PI * go : 0);
      /* after the landing it rocks on its edge and lies down */
      const r = s > air ? s - air : 0, rock = f && r > 0 && r < 0.75 ? 0.2 * Math.exp(-r * 6) * Math.abs(Math.cos(r * 17)) : 0, w = (rnd(i, 7) - 0.5) * 0.8; ax.set(Math.cos(w), 0, Math.sin(w)); q.setFromAxisAngle(ax, -a); c.quaternion.copy(q); if (rock) c.quaternion.premultiply(q.setFromAxisAngle(new T.Vector3(Math.cos(r * 24), 0, Math.sin(r * 24)), rock));
      const up = new T.Vector3(0, 1, 0).applyQuaternion(c.quaternion), low = (H / 2) * Math.abs(up.y) + R * Math.sqrt(Math.max(0, 1 - up.y * up.y)), touch = f && s < air ? Math.min(1, Math.min(s, air - s) / 0.09) : 1, h = f ? hop(s, air, 1.7) : 0; c.position.set(x + (rnd(i, 3 + S.n) - 0.5) * 0.12 * soft(s), Math.max(h, 0) + (s < air && f ? low * touch + (H / 2) * (1 - touch) : low), z);
    }); look(cam, { to: [0, 1.02, 0], up: 0.5, far: n > 3 ? 8.6 : 7.9 });
  } };
}
function dice(n) {
  const A = 0.92, group = new T.Group(), P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  const face = v => mat(0xffffff, { roughness: 0.28, map: words('', { ground: '#f4efe4', paint: (g, w) => { for (const [x, y] of P[v]) { const cx = w / 2 + x * w * 0.25, cy = w / 2 + y * w * 0.25, r = w * (v === 1 ? 0.12 : 0.088), q = g.createRadialGradient(cx, cy - r * 0.3, r * 0.2, cx, cy, r); q.addColorStop(0, v === 1 ? '#7d1d1d' : '#0c0d12'); q.addColorStop(1, v === 1 ? '#c23a34' : '#2b2d38'); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); } } }) });
  /* the faces of a box are +x −x +y −y +z −z; opposite faces make seven */
  const M = [3, 4, 1, 6, 2, 5].map(face), N = { 3: [1, 0, 0], 4: [-1, 0, 0], 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1] }, G = soften(A, A, A, 0.13), all = []; for (let i = 0; i < n; i++) { const m = mesh(G, M, group); all.push(m); }
  const q = new T.Quaternion(), e = new T.Matrix4(), lie = (v, i, k) => new T.Quaternion().setFromAxisAngle(Y, (rnd(i, k + 5) - 0.5) * 0.9 + 0.35).multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(...N[v]), Y));
  return { group, reach: 3.2, pose(S, t, run, cam) {
    all.forEach((c, i) => {
      const f = S.n >= 0 ? run.falls[S.n] : null, s = Math.max(0, S.p - i * 0.07), v = f ? f.v[i] : [1, 2, 3][i], x = (i - (n - 1) / 2) * 1.45, p = clamp(s / 1.36), rest = 1 - (1 - p) ** 2; c.quaternion.copy(lie(v, i, S.n)); let h = 0, dx = 0, dz = 0;
      if (f) { dx = -(1 - rest) * 4.6; dz = (1 - rest) * (0.9 - i * 0.7); q.setFromAxisAngle(new T.Vector3(0.35 - i * 0.4, 0.25, -1).normalize(), -(1 - rest) * (9.5 + i * 1.7)); c.quaternion.premultiply(q); const b = [0, 0.4, 0.72, 0.93, 1.06], hi = [1.5, 0.62, 0.2, 0.05]; for (let k = 0; k < 4; k++) if (s >= b[k] && s < b[k + 1]) { const u = (s - b[k]) / (b[k + 1] - b[k]); h = k ? 4 * hi[k] * u * (1 - u) : hi[0] * (1 - u * u); } }
      e.makeRotationFromQuaternion(c.quaternion); const m = e.elements, inner = A / 2 - 0.13, low = 0.13 + inner * (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9])); c.position.set(x + dx, low + h, 0.1 * (i % 2 ? 1 : -1) + dz); c.visible = !f || p > 0.001 || S.n > 0;
    }); look(cam, { to: [0, 0.62, 0], up: 0.62, far: n > 2 ? 9.4 : 8 });
  } };
}
function bag(b) {
  const group = new T.Group(), r = 0.27, hue = { red: 0xd9443a, blue: 0x3f7fe8, green: 0x35a86b, yellow: 0xf0c23b, white: 0xf4f1ea, black: 0x23242b }, list = [], names = Object.entries(b).flatMap(([c, n]) => Array(n).fill(c));
  /* the colours are spread through the bowl, the same way every time */
  const mixd = names.map((c, i) => [rnd(i, 2), c]).sort((x, y) => x[0] - y[0]).map(x => x[1]); const seat = i => { const k = Math.floor(i / 7), j = i % 7, a = (j / 6) * 2 * Math.PI + k * 0.52; return j === 6 ? [0, 0.34 + k * 0.5, 0] : [Math.cos(a) * 0.565, 0.4 + k * 0.5, Math.sin(a) * 0.565]; };
  const G = new T.SphereGeometry(r, 40, 28); mixd.forEach((c, i) => { const m = mesh(G, mat(hue[c], { roughness: 0.2 }), group); list.push({ c, m, seat: seat(i) }); });
  const glass = mesh(new T.LatheGeometry([[0, 0.05], [0.6, 0.05], [0.84, 0.14], [0.93, 0.4], [0.94, 0.95], [0.86, 1.32], [0.84, 1.42], [0.9, 1.5]].map(p => new T.Vector2(...p)), 72), new T.MeshPhysicalMaterial({ color: 0xdfeaf5, transparent: true, opacity: 0.17, roughness: 0.05, metalness: 0.1, side: T.DoubleSide, depthWrite: false, clearcoat: 1 }), group, false); glass.renderOrder = 3; const lip = mesh(new T.TorusGeometry(0.9, 0.022, 12, 80), new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.08 }), group, false); lip.rotation.x = Math.PI / 2; lip.position.y = 1.5;
  const way = (a, z, p) => { const top = 2.15; if (p < 0.42) { const u = soft(p / 0.42); return [a[0] * (1 - u), a[1] + (top - a[1]) * u, a[2] * (1 - u)]; } const u = soft((p - 0.42) / 0.58); return [z[0] * u, top + (r - top) * u * u + Math.sin(u * Math.PI) * 0.12, z[2] * u]; };
  return { group, reach: 3, pose(S, t, run, cam) {
    for (const l of list) { l.m.position.set(...l.seat); l.used = false; } const lies = [];
    for (const o of run.out) { if (t < o.in) continue; const p = clamp((t - o.in) / 1.5), g = o.back === null ? 0 : clamp((t - o.back) / 0.9); if (g >= 1) continue; const l = [...list].reverse().find(x => x.c === o.c && !x.used); l.used = true; const z = [1.7, r, 0.75 - lies.length * 0.66]; lies.push(1); l.m.position.set(...way(l.seat, z, p * (1 - g))); }
    look(cam, { to: [0.42, 0.86, 0], up: 0.42, far: 8 });
  } };
}
export default d => (d.coins ? coins(d.coins) : d.dice ? dice(d.dice) : bag(d.bag));
