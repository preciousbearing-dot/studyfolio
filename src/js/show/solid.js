/* A solid of card that opens flat. Nothing is faked on the way: the side of a cone stays a piece of a cone, that of a cylinder a piece of a cylinder, so no
   length on them ever changes, and what lies flat at the end is the true net. */
import { T, TONE, between, label, look, mat, mesh, mix } from './stage.js';
import { clamp, soft } from '../../engine/scenes.js';
const CARD = { base: 0xd9713f, side: 0x3fae83, top: 0x7a5fd0, front: 0x3fae83, back: 0x3fae83, left: 0xd29a2e, right: 0xd29a2e }, rim = () => new T.LineBasicMaterial({ color: 0x2a2c36, transparent: true, opacity: 0.75 });
const card = part => mat(CARD[part], { side: T.DoubleSide, roughness: 0.78, envMapIntensity: 0.55, emissive: CARD[part], emissiveIntensity: 0 });
/* a sheet of a×b little squares whose corners are put in place each time */
function sheet(a, b, m, up) { const g = new T.PlaneGeometry(1, 1, a, b), o = mesh(g, m, up), line = new T.LineLoop(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(3 * 2 * (a + b)), 3)), rim()); line.frustumCulled = o.frustumCulled = false; up.add(line);
  return { o, line, put(f) { const p = g.attributes.position; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) p.setXYZ(j * (a + 1) + i, ...f(i / a, j / b)); p.needsUpdate = true; g.computeVertexNormals(); const l = line.geometry.attributes.position; let k = 0; for (let i = 0; i < a; i++) l.setXYZ(k++, ...f(i / a, 0)); for (let j = 0; j < b; j++) l.setXYZ(k++, ...f(1, j / b)); for (let i = a; i > 0; i--) l.setXYZ(k++, ...f(i / a, 1)); for (let j = b; j > 0; j--) l.setXYZ(k++, ...f(0, j / b)); l.needsUpdate = true; } }; }
function disc(r, m, up) { const h = new T.Group(); up.add(h); const o = mesh(new T.CircleGeometry(r, 96), m, h), l = new T.LineLoop(new T.BufferGeometry().setFromPoints([...Array(96)].map((_, i) => new T.Vector3(Math.cos((i / 96) * 2 * Math.PI) * r, Math.sin((i / 96) * 2 * Math.PI) * r, 0))), rim()); h.add(l); h.userData.o = o; return h; }
const put = (s, p, v) => { s.position.set(...p); s.material.opacity = v; s.visible = v > 0.01; };

function cone(d) {
  const k = 1.15 / Math.max(d.r, d.h * 0.62), r = d.r * k, h = d.h * k, l = Math.hypot(r, h), th = (2 * Math.PI * r) / l, group = new T.Group(), body = new T.Group(); group.add(body);
  const M = { side: card('side'), base: card('base') }, side = sheet(96, 10, M.side, body), base = disc(r, M.base, body), L = { l: label('l', 0.34, '#f1efe9', true), r: label('r', 0.34, '#f1efe9', true), a: label('2πr', 0.34, '#f1efe9', true) }; group.add(L.l, L.r, L.a);
  /* flat, it reaches from the point at the back to the end of the circle in front */
  const back = Math.max(0, -l * Math.cos(th / 2)), long = l + 2 * r + back, wide = 2 * (th >= Math.PI ? l : l * Math.sin(th / 2)), A = { to: [0, h * 0.44, 0], up: 0.3, far: Math.max(h * 2.9, r * 5.4) + 1.6 }, Z = { to: [0, 0, 0], up: 1.25, far: Math.max(long * 1.28 / 0.46, wide * 1.3 / 0.62) + 0.4 };
  return { group, M, reach: Math.max(long, wide) * 0.62 + 0.4, view: { fov: 26 }, pose(S, t, run, cam) {
    const o = S.open, q = soft((o - 0.12) / 0.88), sin = mix(r / l, 1, q), cos = Math.sqrt(Math.max(0, 1 - sin * sin)), swing = soft(o / 0.5), up = Math.sin(clamp(o / 0.62) * Math.PI) * r * 2.1 * (o < 0.62 ? 1 : 0), shift = (back - long / 2) * q;
    /* the point at (0, l·cos), the side round it; its middle always looks at her friend */
    side.put((u, v) => { const f = (u - 0.5) * th, s = Math.max(1e-4, v) * l, w = f / sin; return [s * sin * Math.sin(w), (l - s) * cos + 0.006, s * sin * Math.cos(w) + shift]; });
    base.position.set(0, 0.004, l * sin + shift); base.rotation.x = -Math.PI / 2; const a = Math.PI * swing; base.quaternion.setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2 - a); base.translateY(r); if (swing >= 1) base.position.y = 0.004;
    body.position.y = up; group.rotation.y = S.turn * 2 * Math.PI; const v3 = between(A, Z, q); v3.to[1] += up * 0.42; v3.far += up * 1.5; look(cam, v3);
    const m = S.mark, tip = [0, l * cos + up, shift]; if (o < 0.5) { const v = m * clamp(1 - o * 6); put(L.l, [r * 0.5 + 0.2, h * 0.55, 0.1], v); put(L.r, [r * 0.5, -0.02, r + 0.3], v); put(L.a, [0, 0, 0], 0); } else { const v = m * clamp((o - 0.85) * 7), e = th / 2 - 0.3; put(L.l, [Math.sin(e) * l * 0.56, 0.1, Math.cos(e) * l * 0.56 + tip[2]], v); put(L.r, [r * 0.5, 0.1, l + r + shift], v); put(L.a, [0, 0.1, l * 0.86 + shift], v); }
  } };
}
function cylinder(d) {
  const k = 1.05 / Math.max(d.r, d.h * 0.55), r = d.r * k, h = d.h * k, group = new T.Group(), M = { side: card('side'), base: card('base'), top: card('top') }, side = sheet(120, 2, M.side, group), base = disc(r, M.base, group), top = disc(r, M.top, group), W = Math.PI * r; const L = { h: label('h', 0.34, '#f1efe9', true), r: label('r', 0.34, '#f1efe9', true), a: label('2πr', 0.34, '#f1efe9', true) }; group.add(L.h, L.r, L.a);
  const A = { to: [0, h * 0.5, 0], up: 0.36, far: Math.max(h * 2.7, r * 5.4) + 1.8 }, Z = { to: [0, 2 * r + h / 2, 0], up: 0.1, far: Math.max((h + 4 * r) * 1.2 / 0.46, 2 * W * 1.2 / 0.62) + 0.4 };
  return { group, M, reach: Math.max(W, h + r) + 0.6, view: { fov: 26 }, pose(S, t, run, cam) {
    const o = S.open, q = soft(o / 0.92), kap = (1 - q) / r, fold = soft((o - 0.25) / 0.75), lift = 2 * r * fold;
    side.put((u, v) => { const w = (u - 0.5) * 2 * W, x = kap > 1e-4 ? Math.sin(w * kap) / kap : w, z = kap > 1e-4 ? (Math.cos(w * kap) - 1) / kap : 0; return [x, lift + (1 - v) * h + 0.004, z + r]; });
    const a = (Math.PI / 2) * fold; for (const [g, y, s] of [[top, lift + h + 0.004, 1], [base, lift + 0.004, -1]]) { g.position.set(0, y + s * r * Math.sin(a), r - r * Math.cos(a)); g.rotation.x = -s * (Math.PI / 2 - a); }
    group.rotation.y = S.turn * 2 * Math.PI; look(cam, between(A, Z, q)); const m = S.mark, v0 = m * clamp(1 - o * 6), v1 = m * clamp((o - 0.85) * 7), z = r + 0.06;
    if (o < 0.5) { put(L.h, [r + 0.26, h / 2, 0], v0); put(L.r, [r * 0.5, h + 0.12, 0.1], v0); put(L.a, [0, 0, 0], 0); } else { put(L.h, [W - 0.24, lift + h / 2, z], v1); put(L.r, [r * 0.5, lift + h + r, z], v1); put(L.a, [0, lift + h - 0.24, z], v1); }
  } };
}
function cuboid(d) {
  const k = 1.7 / Math.max(d.l, d.b, d.h), l = d.l * k, b = d.b * k, h = d.h * k, group = new T.Group(), M = Object.fromEntries(['base', 'top', 'front', 'back', 'left', 'right'].map(n => [n, card(n)])), face = (n, w, e, up) => { const g = new T.Group(); up.add(g); const s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(w / 2, e), new T.Vector2(-w / 2, e)]); mesh(new T.ShapeGeometry(s), M[n], g); g.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(s.getPoints().slice(0, 4).map(p => new T.Vector3(p.x, p.y, 0))), rim())); return g; };
  /* the bottom lies; the four sides are hinged to its edges, the lid to the back */
  const base = face('base', l, b, group); base.rotation.x = -Math.PI / 2; base.position.set(0, 0.004, b / 2); const H = { front: face('front', l, h, group), back: face('back', l, h, group), left: face('left', b, h, group), right: face('right', b, h, group) }; H.front.position.set(0, 0.006, b / 2); H.back.position.set(0, 0.006, -b / 2); H.left.position.set(-l / 2, 0.006, 0); H.right.position.set(l / 2, 0.006, 0); const lid = face('top', l, b, H.back); lid.position.y = h;
  const L = { l: label('l', 0.32, '#f1efe9', true), b: label('b', 0.32, '#f1efe9', true), h: label('h', 0.32, '#f1efe9', true) }; group.add(L.l, L.b, L.h);
  const deep = 2 * b + 2 * h, wide = l + 2 * h, A = { to: [0, h * 0.44, 0], up: 0.42, turn: 0.5, far: Math.hypot(l, b, h) * 2.35 + 1.6 }, Z = { to: [0, 0, -b / 2], up: 1.3, turn: 0, far: Math.max(deep * 1.22 / 0.46, wide * 1.2 / 0.62) + 0.3 };
  return { group, M, reach: Math.max(deep, wide) * 0.62 + 0.5, view: { fov: 26 }, pose(S, t, run, cam) {
    const o = S.open, f = u => (Math.PI / 2) * soft(u), s = f(o / 0.8), e = f((o - 0.3) / 0.7); H.front.rotation.set(s, 0, 0); H.back.rotation.set(-s, 0, 0); H.left.quaternion.setFromAxisAngle(new T.Vector3(0, 0, 1), s).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2)); H.right.quaternion.setFromAxisAngle(new T.Vector3(0, 0, 1), -s).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2)); lid.rotation.x = Math.PI / 2 - e;
    group.rotation.y = S.turn * 2 * Math.PI; look(cam, between(A, Z, soft(o))); const m = S.mark, v0 = m * clamp(1 - o * 6), v1 = m * clamp((o - 0.85) * 7), v = Math.max(v0, v1); if (o < 0.5) { put(L.l, [0, 0, b / 2 + 0.24], v0); put(L.b, [l / 2 + 0.2, 0, 0], v0); put(L.h, [-l / 2 - 0.14, h / 2, b / 2], v0); } else { put(L.l, [0, 0.1, b / 2 - 0.2], v); put(L.b, [l / 2 - 0.2, 0.1, 0], v); put(L.h, [l / 2 + h / 2, 0.1, b / 2 - 0.2], v); }
  } };
}
export default d => { const s = { cone, cylinder, cuboid }[d.kind](d), pose = s.pose; return { ...s, pose(S, t, run, cam) { pose(S, t, run, cam); const any = Object.values(S.lit).some(v => v > 0); for (const [n, m] of Object.entries(s.M)) { const v = Math.max(S.lit[n] || 0, S.lit.all || 0), dim = any ? Math.max(...Object.values(S.lit)) * (1 - v) : 0; m.emissiveIntensity = v * 0.38; m.color.setHex(CARD[n]).multiplyScalar(1 - dim * 0.55); } } }; };
