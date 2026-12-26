/* A brass balance with boxes (x) and ones on it. How it hangs is worked out in engine/scenes.js from what really lies on it. */
import { T, TONE, look, mat, mesh, metal, mix, soften, words } from './stage.js';
import { clamp, soft } from '../../engine/scenes.js';
const ARM = 1.62, TOP = 2.62, HANG = 1.5, PAN = 0.86, BOX = 0.44, ONE = 0.235;
/* where the i-th box and the i-th one lie on a pan that also has the other kind */
const boxAt = (i, both, n) => [((i % 3) - (Math.min(3, n) - 1) / 2) * 0.49, BOX / 2 + Math.floor(i / 3) * BOX, both ? -0.27 : 0.02], oneAt = (i, both, n) => { const wide = Math.min(5, n), r = Math.floor(i / 5) % 2; return [((i % 5) - (wide - 1) / 2) * 0.262, ONE / 2 + Math.floor(i / 10) * ONE, (both ? 0.17 : -0.12) + r * 0.262]; };
export default function make(d) {
  const group = new T.Group(), brass = metal(), deep = metal(0xa87426, { roughness: 0.38 }), wood = mat(0x4a2f24, { roughness: 0.5 });
  const foot = mesh(new T.CylinderGeometry(0.78, 0.86, 0.13, 64), wood, group); foot.position.y = 0.065; const ring = mesh(new T.CylinderGeometry(0.56, 0.7, 0.1, 64), brass, group); ring.position.y = 0.18;
  const pole = [[0.2, 0.2], [0.13, 0.32], [0.085, 0.5], [0.07, 1.2], [0.1, 1.28], [0.07, 1.36], [0.06, 2.2], [0.1, 2.32], [0.055, 2.42], [0.05, TOP - 0.02]]; mesh(new T.LatheGeometry(pole.map(p => new T.Vector2(...p)), 48), brass, group);
  /* the scale behind the pointer: level is the longer mark */
  const dial = new T.Group(); dial.position.set(0, TOP, 0.1); group.add(dial); for (let i = -3; i <= 3; i++) { const m = mesh(new T.BoxGeometry(0.014, i ? 0.06 : 0.11, 0.01), mat(i ? 0xb9b6c2 : TONE.mint, { emissive: i ? 0 : TONE.mint, emissiveIntensity: 0.4 }), dial, false), a = -Math.PI / 2 + i * 0.14; m.position.set(Math.cos(a) * 0.86, Math.sin(a) * 0.86, -0.02); m.rotation.z = a + Math.PI / 2; }
  const beam = new T.Group(); beam.position.y = TOP; group.add(beam); const half = new T.Shape(); half.moveTo(-ARM, 0.035); half.quadraticCurveTo(-0.7, 0.05, 0, 0.16); half.quadraticCurveTo(0.7, 0.05, ARM, 0.035); half.lineTo(ARM, -0.035); half.quadraticCurveTo(0.7, -0.07, 0, -0.1); half.quadraticCurveTo(-0.7, -0.07, -ARM, -0.035);
  const bar = mesh(new T.ExtrudeGeometry(half, { depth: 0.07, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3, curveSegments: 24 }), brass, beam); bar.position.z = -0.035; const hub = mesh(new T.CylinderGeometry(0.105, 0.105, 0.17, 40), deep, beam); hub.rotation.x = Math.PI / 2; const knob = mesh(new T.SphereGeometry(0.075, 32, 20), brass, beam); knob.position.y = 0.2;
  const needle = mesh(new T.ConeGeometry(0.026, 0.72, 16), deep, beam); needle.rotation.z = Math.PI; needle.position.set(0, -0.4, 0.09); for (const s of [-1, 1]) { const b = mesh(new T.SphereGeometry(0.062, 28, 18), deep, beam); b.position.x = s * ARM; }
  const pans = {}; for (const [s, x] of [['l', -1], ['r', 1]]) {
    const p = new T.Group(); group.add(p); p.userData.x = x; const dish = mesh(new T.LatheGeometry([[0, -0.05], [0.5, -0.045], [0.78, -0.015], [PAN, 0.055], [PAN + 0.025, 0.06], [PAN, 0.03], [0.8, -0.05], [0.5, -0.085], [0, -0.09]].map(q => new T.Vector2(...q)), 72), metal(TONE.brass, { side: T.DoubleSide, roughness: 0.3 }), p); dish.position.y = 0.05;
    for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i * 2 * Math.PI) / 3 + Math.PI, r = PAN - 0.02, from = new T.Vector3(Math.cos(a) * r, 0.1, Math.sin(a) * r), to = new T.Vector3(0, HANG, 0), n = from.distanceTo(to), c = mesh(new T.CylinderGeometry(0.0085, 0.0085, n, 8), deep, p); c.position.copy(from).add(to).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.clone().sub(from).normalize()); }
    const hook = mesh(new T.TorusGeometry(0.05, 0.011, 12, 28), deep, p); hook.position.y = HANG + 0.03; pans[s] = p;
  }
  const face = (t, ground, color, italic) => words(t, { ground, color, size: 150, weight: italic ? 'italic 500' : 700, font: italic ? "'Newsreader',Georgia,serif" : undefined });
  const xs = face('x', '#8fe3c0', '#0f3b2b', true), told = face(String(d.x), '#f0d79a', '#4a3208'), one = face('1', '#e3b04b', '#5a3a06'); const boxG = soften(BOX, BOX, BOX, 0.05), oneG = soften(ONE - 0.012, ONE - 0.012, ONE - 0.012, 0.03, 4), parts = new Map();
  const make1 = i => { const x = i.k === 'x', m = x ? mat(0xffffff, { map: xs, roughness: 0.5 }) : mat(0xffffff, { map: one, metalness: 0.55, roughness: 0.34 }); m.transparent = true; const o = mesh(x ? boxG : oneG, m); pans[i.s].add(o); return o; };
  return { group, reach: 2.9, view: { fov: 24 }, pose(S, t, run, cam) {
    beam.rotation.z = S.lean; for (const p of Object.values(pans)) p.position.set(Math.cos(S.lean) * ARM * p.userData.x, TOP + Math.sin(S.lean) * ARM * p.userData.x - HANG - 0.03, 0);
    const has = (s, k) => run.items.filter(i => i.s === s && i.k === k && (i.in === null || t >= i.in) && (i.out === null || t < i.out + 0.4)).length, both = { l: d.l[0] > 0 || has('l', 'x') > 0, r: d.r[0] > 0 || has('r', 'x') > 0 }, many = Object.fromEntries(['l', 'r'].map(s => [s, Math.max(...run.items.filter(i => i.s === s && i.k === 'x').map(i => i.n + 1), 1)])), most = { l: Math.max(...run.items.filter(i => i.s === 'l' && i.k === '1').map(i => i.n + 1), 0), r: Math.max(...run.items.filter(i => i.s === 'r' && i.k === '1').map(i => i.n + 1), 0) };
    for (const i of run.items) {
      let o = parts.get(i.id); if (!o) parts.set(i.id, (o = make1(i))); const side = i.s === 'l' ? -1 : 1, c = i.in === null ? 1 : soft((t - i.in) / 0.7), g = i.out === null ? 0 : soft((t - i.out) / (i.how === 'share' ? 1.1 : 0.75)); o.visible = c > 0.001 && g < 0.999; if (!o.visible) continue;
      const p = i.k === 'x' ? boxAt(i.n, both[i.s], many[i.s]) : oneAt(i.n, both[i.s], most[i.s]); o.position.set(p[0] + side * (g * 1.0 + (1 - c) * 0.4), 0.02 + p[1] + (1 - c) * 1.1 + Math.sin(g * Math.PI * 0.62) * 1.05, p[2] + g * 0.35); o.rotation.set(g * 0.5, side * g * 0.9, -side * g * 0.35); o.material.opacity = clamp(Math.min(c * 3, (1 - g) * 2.4));
      if (i.k === 'x') { const v = S.shown, m = v > 0.5 ? told : xs; if (o.material.map !== m) { o.material.map = m; o.material.needsUpdate = true; } o.rotation.y += v * Math.PI * 2; o.position.y += Math.sin(v * Math.PI) * 0.16; }
    }
    look(cam, { to: [0, 1.56, 0], up: 0.19, turn: mix(-0.05, 0.05, 0.5 + 0.5 * Math.sin(t * 0.22)), far: 9.7 });
  } };
}
