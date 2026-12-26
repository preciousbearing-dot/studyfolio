/* Solids (spec tools.md DIA-06): engine/solid.js and solidfig.js. Every answer is found a second way: the volume by adding thin slices,
   the surfaces from the drawing's own faces, a missing length by putting the volume back.   node tests/engine/solid.mjs */
import * as S from '../../engine/solid.js';
import * as F from '../../engine/solidfig.js';
import { worth } from '../../engine/value.js';
import { mathify } from '../../engine/mathify.js';
import { check as follows } from '../../engine/working.js';

let n = 0, bad = 0; const ok = (what, t, more) => { n++; if (!t) { bad++; console.log('FAIL', what, more === undefined ? '' : JSON.stringify(more)); } };
const near = (a, b, e = 2e-4) => Math.abs(a - b) <= e * Math.max(1e-9, Math.abs(b)), g = o => Object.fromEntries(Object.entries(o).map(([k, t]) => [k, { t: String(t), v: worth(String(t)).v }]));
const PI = { '': Math.PI, '22/7': 22 / 7, '3.142': 3.142 }, get = (k, o, p = '') => Object.fromEntries(S.results(k, g(o), p).map(r => [r.id, r]));
/* thin slices: the area at height y */
const slice = (k, v, pi) => ({ cube: () => v.a ** 2, cuboid: () => v.l * v.b, cyl: () => pi * v.r ** 2, cone: y => pi * (v.r * (1 - y / v.h)) ** 2, pyr: y => v.l * v.b * (1 - y / v.h) ** 2, prism: y => v.b * (1 - y / v.h) * v.l, sph: y => pi * (v.r ** 2 - (y - v.r) ** 2), hemi: y => pi * (v.r ** 2 - y ** 2), frus: y => pi * (v.R + (v.r - v.R) * y / v.h) ** 2 }[k]);
const high = (k, v) => ({ cube: v.a, sph: 2 * v.r, hemi: v.r }[k] ?? v.h), vol = (k, v, pi) => { const f = slice(k, v, pi), H = high(k, v), N = 4000; let s = 0; for (let i = 0; i < N; i++) s += f((i + .5) * H / N) * H / N; return s; };
/* the surface of something round: rings along its edge */
const ring = (r, H, pi) => { const N = 4000; let s = 0; for (let i = 0; i < N; i++) { const a = r(i / N * H), b = r((i + 1) / N * H); s += pi * (a + b) * Math.hypot(a - b, H / N); } return s; };
const tri = (a, b, c) => { const u = b.map((q, i) => q - a[i]), v = c.map((q, i) => q - a[i]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
function face(k, v, pi) {
  if (k === 'cube') return { S: 6 * v.a ** 2, d: Math.hypot(v.a, v.a, v.a) }; if (k === 'cuboid') return { S: 2 * v.l * v.b + 2 * (v.l + v.b) * v.h, d: Math.hypot(v.l, v.b, v.h) };
  if (k === 'cyl') { const C = ring(() => v.r, v.h, pi); return { C, S: C + 2 * pi * v.r ** 2, O: C + pi * v.r ** 2 }; } if (k === 'cone') { const C = ring(y => v.r * (1 - y / v.h), v.h, pi); return { C, S: C + pi * v.r ** 2 }; }
  if (k === 'sph') return { S: 2 * ring(y => Math.sqrt(Math.max(0, v.r ** 2 - y ** 2)), v.r, pi) }; if (k === 'hemi') { const C = ring(y => Math.sqrt(Math.max(0, v.r ** 2 - y ** 2)), v.r, pi); return { C, S: C + pi * v.r ** 2 }; }
  if (k === 'frus') return { C: ring(y => v.R + (v.r - v.R) * y / v.h, v.h, pi), s: Math.hypot(v.h, v.R - v.r) }; if (k === 'prism') return { A: v.b * v.h / 2 };
  const top = [v.l / 2, v.b / 2, v.h], q = [[0, 0, 0], [v.l, 0, 0], [v.l, v.b, 0], [0, v.b, 0]]; return { S: v.l * v.b + q.reduce((s, a, i) => s + tri(a, q[(i + 1) % 4], top), 0), e: Math.hypot(...top) };
}
const TRY = { cube: [{ a: 4 }, { a: 2.5 }], cuboid: [{ l: 3, b: 4, h: 12 }, { l: 7.5, b: 2, h: 6 }], cyl: [{ r: 7, h: 10 }, { r: 3.5, h: 0.8 }], cone: [{ r: 7, h: 24 }, { r: 3, h: 4 }, { r: 2, h: 9 }], pyr: [{ l: 6, b: 6, h: 4 }, { l: 5, b: 8, h: 7 }], prism: [{ b: 6, h: 4, l: 10 }], sph: [{ r: 21 }, { r: 1.5 }], hemi: [{ r: 7 }, { r: 4.2 }], frus: [{ R: 6, r: 3, h: 4 }, { R: 9, r: 8, h: 2 }] };
for (const k of F.KINDS) for (const v of TRY[k]) for (const p of S.PIS) {
  const r = get(k, v, p), pi = PI[p], V = vol(k, v, pi), w = face(k, v, pi); ok(`${k} volume`, near(r.V.v.n, V), [v, p, r.V.v.n, V]); for (const id in w) ok(`${k} ${id}`, r[id] && near(r[id].v.n, w[id], 2e-3), [v, p, r[id] && r[id].v.n, w[id]]);
  ok(`${k}: everything it can find is checked here`, Object.keys(r).every(id => id === 'V' || id in w || id === 's'), Object.keys(r));
  /* each length taken away and found again from the volume */
  for (const id in v) { const o = { ...v, V: +V.toFixed(4) }; delete o[id]; const b = get(k, o, p)[id]; if (k === 'frus' && id !== 'h') { ok('frustum: a radius is not found from the volume', !b); continue; } ok(`${k}: ${id} from the volume`, b && near(b.v.n, v[id], 1e-3), [v, id, b && b.v.n]); }
  /* and the working is one our own marker follows: never called wrong */
  for (const q of Object.values(r)) { const L = q.lines.map(l => mathify(l.t || `${l.a}=${S.plain(l.v, l.dp || 2)}`) || [...(l.t || `${l.a}=${S.plain(l.v, l.dp || 2)}`)].map(c => ({ type: 'char', v: c, mode: 'math' }))), c = follows(L); ok(`${k} ${q.id}: its working holds`, !c.some(x => x.is === 'wrong'), c.map(x => x.is)); }
}
{ const r = get('cone', { r: 7, s: 25 }); ok('cone: the height from the slant height', r.h.v.n === 24 && r.V.lines.length === 6 && r.V.lines[0].t === 'h=√(l^2-r^2)', r.V.lines); }
{ const r = get('cyl', { r: 7, V: 490 }); ok('a length found on the way goes on with four places', r.S.lines.some(l => l.t === 'A=2×π×7×(7+3.1831)'), r.S.lines.map(l => l.t)); ok('... and is still taken whole for the answer', near(r.S.v.n, 2 * Math.PI * 7 * (7 + 10 / Math.PI), 1e-9)); }
{ const r = get('cube', { a: '√3' }); ok('exact: ∛ and √ stay as they are', S.plain(r.V.v) === '3√3' && S.plain(r.d.v) === '3', [S.plain(r.V.v), S.plain(r.d.v)]); }
ok('π kept', (a => a.exact.map(c => c.v).join('') === '392π' && a.near.map(c => c.v).join('') === '1231.5')(S.answer(get('cone', { r: 7, h: 24 }).V.v)));
for (const [k, o, w] of [['cone', { r: 5, h: 12, s: 14 }, /do not fit/], ['cone', { r: 9, s: 7 }, /longer than the radius/], ['cone', { h: 7, s: 7 }, /longer than the height/], ['frus', { R: 3, r: 3, h: 1 }, /smaller than the base/], ['cuboid', { l: 2, b: 3, h: 4, V: 25 }, /does not fit/]]) { ok('it says what cannot be: ' + JSON.stringify(o), w.test(S.complete(k, g(o)).why) && !S.results(k, g(o)).length, S.complete(k, g(o)).why); }
ok('5, 12, 13 fits', !S.complete('cone', g({ r: 5, h: 12, s: 13 })).why); ok('a slant height given to 2 places fits', !S.complete('cone', g({ r: 7, h: 9.55, s: 11.84 })).why);
ok('with nothing given it says what is needed', get('cyl', { r: 7 }).V.v === null && get('cyl', { r: 7 }).V.need.join() === 'h');

/* ---- the figure ---- */
for (const is of F.KINDS) for (const size of Object.keys(F.SIZES)) for (const v of [{}, ...TRY[is], Object.fromEntries(F.SOLIDS[is].q.map(([id], i) => [id, i ? '900' : '1']))]) {
  const f = F.clean({ kind: 'solid', is, size, u: 'cm', v: Object.fromEntries(Object.entries(v).map(([a, b]) => [a, String(b)])) }), d = F.dims(f); ok('clean leaves it as it is', JSON.stringify(F.clean(f)) === JSON.stringify(f));
  const nums = [...d.faces.map(q => q[0]), ...d.line, ...d.thin, ...d.dash].join(' '); ok(`${is} ${size}: drawn with numbers only`, !/NaN|undefined|Infinity/.test(nums), nums.slice(0, 200));
  for (const [id, m] of Object.entries(d.marks)) { ok(`${is} ${size} ${id}: on its paper`, [m.a, m.b].every(q => q[0] >= 0 && q[0] <= d.w && q[1] >= 0 && q[1] <= d.h), [v, m]); ok(`${is} ${size} ${id}: touched on its line`, F.hit(f, (m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2, 14) !== null); ok(`${is} ${id}: long enough to touch`, Math.hypot(m.a[0] - m.b[0], m.a[1] - m.b[1]) > 14, [v, m]); }
  ok(`${is}: every length has its place`, F.SOLIDS[is].q.every(q => d.marks[q[0]])); ok(`${is}: every volume is found or asked for`, F.solved(f).why || F.solved(f).list.every(r => r.v || r.need.length));
}
for (const x of [null, 7, { kind: 'solid' }, { kind: 'solid', is: 'constructor', v: { l: '<b>', b: 7, h: '1e9', V: '5√3', q: '3' }, u: 'constructor', size: 'toString', pi: 4 }]) { const f = F.clean(x); if (x && x.kind) { ok('damaged data is mended', f.is === 'cuboid' && f.size === 'm' && f.u === '' && f.pi === '' && !f.v.l && !f.v.b && !f.v.h && !f.v.q, f); } else ok('not a solid', f === null); }
ok('one letter may stand for a length', F.solved(F.clean({ kind: 'solid', is: 'cyl', v: { r: 'x', h: '3' } })).list.every(r => !r.v)); ok('refused: 0', !!F.judge('0').why); ok('refused: a word', !!F.judge('ab').why);
ok('in words', F.write(F.clean({ kind: 'solid', is: 'cone', u: 'cm', v: { r: '7', V: '392π' } })) === 'Cone. Radius 7 cm, Volume 392π cm³.', F.write(F.clean({ kind: 'solid', is: 'cone', u: 'cm', v: { r: '7', V: '392π' } })));
console.log(bad ? `${bad} FAILED of ${n}` : `ALL PASSED ${n}`); process.exit(bad ? 1 : 0);
