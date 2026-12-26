/* The stage for what moves on her board (engine/scenes.js holds the sums, the files beside this one the things): one drawing surface, one light, one table.
   Loaded only when a class has such a scene. three.js (MIT) draws; everything on it is made here from numbers, so there is nothing to download or to wait for.
     createStage(canvas) → { set(show), draw(t, w, h, rate), end(), ok }   draw makes the picture of second t of the recording, always the same one */
import * as T from '../../vendor/three/three.module.min.js';
import { SCENES, calmTime } from '../../engine/scenes.js';
export { T };
export const TONE = { mint: 0x8fe3c0, violet: 0xb9a5f0, peach: 0xf4a988, brass: 0xd9a441, ink: 0xf1efe9, dark: 0x15161c, blue: 0x6fa8ff, red: 0xe2564b };
const MAKE = { balance: () => import('./balance.js'), chance: () => import('./chance.js'), solid: () => import('./solid.js'), ship: () => import('./ship.js') };
export const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0, ...o });
export const metal = (color = TONE.brass, o = {}) => mat(color, { metalness: 1, roughness: 0.27, ...o });
export const mesh = (g, m, up, cast = true) => { const x = new T.Mesh(g, m); x.castShadow = cast; x.receiveShadow = true; if (up) up.add(x); return x; };
/* words on a thing: a picture of them */
export function words(text, { size = 128, color = '#f1efe9', ground = null, w = 256, h = 256, weight = 700, font = "'Schibsted Grotesk',system-ui,sans-serif", paint = null, halo = '' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (ground) { g.fillStyle = ground; g.fillRect(0, 0, w, h); } if (paint) paint(g, w, h); g.fillStyle = color; g.font = `${weight} ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (halo) { g.lineJoin = 'round'; g.lineWidth = size * 0.17; g.strokeStyle = halo; g.strokeText(text, w / 2, h / 2 + size * 0.04); } g.fillText(text, w / 2, h / 2 + size * 0.04);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* a label that always faces her friend; high: how tall its letters are on the table */
export function label(text, high = 0.3, color = '#f1efe9', roman = false) {
  const n = [...text].length, w = Math.max(128, 60 * n + 60), t = words(text, { size: 96, w, h: 128, color, halo: 'rgba(16,18,26,.82)', weight: roman ? 'italic 500' : 600, ...(roman ? { size: 112, font: "'Newsreader',Georgia,serif" } : {}) }), s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set((high * 1.33 * w) / 128, high * 1.33, 1); s.renderOrder = 9; return s;
}
/* a box with soft edges, its six faces kept apart so that each may wear something of its own */
export function soften(w, h, d, r, n = 5) {
  const g = new T.BoxGeometry(w, h, d, n, n, n), p = g.attributes.position, m = g.attributes.normal, v = new T.Vector3(), k = new T.Vector3(), a = [w / 2 - r, h / 2 - r, d / 2 - r];
  /* the cuts are drawn to the edges, where the bend is */
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = [v.x, v.y, v.z].map((c, j) => { const full = [w, h, d][j] / 2, u = c / full, s = Math.sign(u), z = Math.abs(u); return s * (z < 0.999 && z > 0.59 ? full - r * 0.45 : z >= 0.999 ? full : z * full); }); k.set(...q.map((c, j) => Math.min(a[j], Math.max(-a[j], c)))); v.set(...q).sub(k); if (v.lengthSq() > 1e-12) v.normalize(); else v.fromBufferAttribute(m, i); m.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, k.x + v.x * r, k.y + v.y * r, k.z + v.z * r); }
  /* a picture on a face stays flat and is not pulled round the edge */
  const uv = g.attributes.uv, one = (n + 1) * (n + 1); for (let i = 0; i < p.count; i++) { const f = Math.floor(i / one), x = p.getX(i) / w, y = p.getY(i) / h, z = p.getZ(i) / d; uv.setXY(i, 0.5 + [-z, z, x, x, x, -x][f], 0.5 + [y, y, -z, z, y, y][f]); }
  return g;
}
/* the light that metal and glass see: a dark room with soft windows */
function room(R) {
  const s = new T.Scene(), box = (x, y, z, w, h, d, c) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c, c, c * 0.96), side: T.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(0, 0, 0, 20, 12, 20, 0.16); box(0, 5.8, 1, 7, 0.1, 5, 9); box(-9.6, 1.5, 2, 0.1, 6, 5, 4.5); box(9.6, 0.5, -2, 0.1, 4, 3, 3); box(0, 1, 9.6, 9, 1.6, 0.1, 1.8); box(3, 2.5, -9.6, 4, 5, 0.1, 1.4);
  const P = new T.PMREMGenerator(R), t = P.fromScene(s, 0.03).texture; P.dispose(); return t;
}
export async function createStage(canvas) {
  let R; try { R = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'default' }); } catch { return { ok: false }; }
  R.setClearColor(0, 0); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.06; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  let lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  const env = room(R), plays = new Map(); let size = '', sharp = Math.min(2, window.devicePixelRatio || 1), slow = 0;
  const free = o => o.traverse(x => { x.geometry?.dispose(); for (const m of [].concat(x.material || [])) { m.map?.dispose(); m.bumpMap?.dispose(); m.normalMap?.dispose(); m.alphaMap?.dispose(); m.dispose(); } });
  async function set(show) {
    const made = await (await MAKE[show.live]()).default(show.data), s = new T.Scene(), run = SCENES[show.live].run(show.data, show.acts); s.environment = env; s.environmentIntensity = 0.75; s.add(made.group);
    const key = new T.DirectionalLight(0xfff3e2, 2.6), e = made.reach || 3; key.position.set(-3.2, 6.5, 4.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 0.5, far: 18 }); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; s.add(key, key.target);
    if (made.table !== false) {
      const pool = document.createElement('canvas'); pool.width = pool.height = 256; const g = pool.getContext('2d'), q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, 'rgba(150,148,170,.42)'); q.addColorStop(0.45, 'rgba(110,108,130,.2)'); q.addColorStop(1, 'rgba(80,80,100,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
      const light = new T.Mesh(new T.PlaneGeometry(e * 3.1, e * 3.1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(pool), transparent: true, depthWrite: false })); light.rotation.x = -Math.PI / 2; light.position.y = -0.004; light.renderOrder = -2; const dark = new T.Mesh(new T.PlaneGeometry(e * 4, e * 4), new T.ShadowMaterial({ opacity: 0.55 })); dark.rotation.x = -Math.PI / 2; dark.position.y = -0.002; dark.receiveShadow = true; dark.renderOrder = -1; s.add(light, dark);
    }
    plays.set(show, { made, s, run, cam: new T.PerspectiveCamera(made.view?.fov || 26, 1, 0.1, 80) });
  }
  function draw(show, t, w, h, calm = false) {
    const p = plays.get(show); if (!p || lost) return false; const z = `${w}|${h}|${sharp}`; if (z !== size) { size = z; R.setPixelRatio(sharp); R.setSize(w, h, false); }
    const at = calm ? calmTime(show, t) : t, S = SCENES[show.live].at(p.run, at), a = performance.now(); p.made.pose(S, at, p.run, p.cam, calm); p.cam.aspect = w / h; p.cam.updateProjectionMatrix(); R.render(p.s, p.cam);
    /* a phone that cannot keep up gets a coarser picture, never a slower one */
    slow = slow * 0.9 + (performance.now() - a) * 0.1; if (slow > 14 && sharp > 1) { sharp = Math.max(1, sharp - 0.5); slow = 0; } return true;
  }
  return { ok: true, set, draw, sharp: () => sharp, lost: () => lost, end() { for (const p of plays.values()) free(p.s); plays.clear(); env.dispose(); R.dispose(); R.forceContextLoss(); } };
}
/* a camera set by where it looks, how high and how far; two such views are blended */
export const look = (cam, { to = [0, 1, 0], up = 0.3, turn = 0, far = 9 }) => { cam.position.set(to[0] + far * Math.cos(up) * Math.sin(turn), to[1] + far * Math.sin(up), to[2] + far * Math.cos(up) * Math.cos(turn)); cam.up.set(0, 1, 0); cam.lookAt(...to); };
export const mix = (a, b, p) => a + (b - a) * p;
export const between = (a, b, p) => ({ to: a.to.map((v, i) => mix(v, b.to[i], p)), up: mix(a.up, b.up, p), turn: mix(a.turn || 0, b.turn || 0, p), far: mix(a.far, b.far, p) });
