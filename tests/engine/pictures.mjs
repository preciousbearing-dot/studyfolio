/* The lessons' pictures (engine/pictures.js): every type is drawn, inside its sheet, its words free of each other; the numbers on a picture
   agree with the drawing; and facts that cannot be true, or are nonsense, are refused in words. node tests/engine/pictures.mjs */
import { readFileSync } from 'node:fs';
import { check, eq as eq0, finish } from './dsl.mjs';
import { picture, TYPES } from '../../engine/pictures.js';
import { wide } from '../../engine/picpen.js';
import { GOOD } from '../fixtures/pictures.mjs';

const eq = (n, a, b) => eq0(n, JSON.stringify(a), JSON.stringify(b));
const texts = r => r.items.filter(i => i[0] === 'text'), boxOf = ([, x, y, t, a, , s]) => { const w = wide(t, s) * .88; return [a === 'middle' ? x - w / 2 : a === 'end' ? x - w : x, y - s * .75, w, s * .8]; };
const over = (a, b) => Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > 1;
const seen = new Set(), bad = [], out = [], clash = [], tight = [];
for (const [t, d, n] of GOOD) { const r = picture(t, d), w = `${t} ${n || ''}`.trim(); if (r.why) { bad.push([w, r.why]); continue; } seen.add(t); if (r.tight.length) tight.push([w, r.tight]); const b = texts(r).map(boxOf);
  b.forEach((q, i) => { if (q[0] < 0 || q[0] + q[2] > 320 || q[1] < r.box[1] || q[1] + q[3] > r.box[1] + r.box[3]) out.push([w, texts(r)[i][3]]); b.slice(i + 1).forEach((z, j) => { if (over(q, z)) clash.push([w, texts(r)[i][3], texts(r)[i + 1 + j][3]]); }); });
  for (const i of r.items.filter(i => i[0] === 'path')) for (const m of i[1].matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) if (+m[1] < -1 || +m[1] > 321 || +m[2] < r.box[1] - 1 || +m[2] > r.box[1] + r.box[3] + 1) { out.push([w, m[0]]); break; } }
eq('every picture is drawn', bad, []); eq('of every type', TYPES.filter(t => !seen.has(t)), []); eq('inside its sheet', out, []); eq('no word on another', clash, []); eq('nearly none lies on a line', tight.length <= 1, true);

/* the drawing itself, worked out again here from its lines */
const dots = r => r.items.filter(i => i[0] === 'dot').map(i => [i[1], i[2]]), at = (r, t) => { const q = texts(r).find(i => i[3] === t); return q && [q[1], q[2]]; }, D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
{ const r = picture('bearing', { start: 'A', legs: [{ to: 'B', bearing: '050°', length: '8 km' }, { to: 'C', bearing: '140°', length: '6 km' }] }), [A, B, C] = dots(r); check('8 km and 6 km at a right angle make 10', Math.abs(D(A, C) / D(A, B) - 10 / 8) < .01); check('050° from north', Math.abs(Math.atan2(B[0] - A[0], A[1] - B[1]) * 180 / Math.PI - 50) < .5); }
{ const r = picture('pie', { names: ['a b', 'c d', 'e f'], values: [30, 45, 105], show: 'degrees' }); eq('a pie\'s angles', texts(r).map(i => i[3]), ['60°', '90°', '210°']); }
{ const r = picture('tree', { branches: [['R', '3/5', [['R', '2/4'], ['B', '2/4']]], ['B', '2/5', [['R', '3/4'], ['B', '1/4']]]] }), t = texts(r).map(i => i[3]); eq('a tree multiplies along its branches', ['RR', 'RB', 'BR', 'BB'].map(q => t[t.indexOf(q) + 1] + '/' + t[t.indexOf(q) + 2]), ['6/20', '6/20', '6/20', '2/20']); }
{ const r = picture('cumulative', { bounds: [0, 10, 20, 30, 40], values: [10, 10, 10, 10], read: ['median'] }); check('the median of an even spread', texts(r).some(i => i[3] === 'median ≈ 20')); }
{ const r = picture('histogram', { bounds: [0, 10, 20, 40], values: [5, 12, 12] }); check('unequal classes are drawn by density', texts(r).some(i => i[3] === 'Frequency density') && !texts(r).some(i => i[3] === '12')); }
{ const r = picture('curve', { x: [0, 360], y: [-1, 1], step: [90, 1], curves: [{ eq: 'y = sin x' }], mark: [[90, 1, 'H']] }), c = r.items.find(i => i[0] === 'path' && i[2] === 'c0')[1].match(/-?[\d.]+ -?[\d.]+/g).map(q => q.split(' ').map(Number)), top = c.reduce((a, b) => (b[1] < a[1] ? b : a)); check('sin x is highest at 90°', D(top, dots(r)[0]) < 4); }
{ const f = (t, d) => { const r = picture('venn', { sets: ['A', 'B'], shade: [t] }), q = r.items.find(i => i[2] === 'shade')[1].match(/M(-?[\d.]+)/g).map(s => +s.slice(1)); return Math.min(...q); }; check('A only lies left of B only', f('A only') < f('A and B') && f('A and B') < f('B only')); }

/* what is wrong is refused, and told so that the writer can put it right */
const no = [
  ['triangle', { names: 'ABC', sides: { AB: '2 cm', BC: '4 cm', AC: '9 cm' } }, /cannot reach/], ['triangle', { names: 'ABC', angles: { A: '80°', B: '70°', C: '50°' } }, /./], ['triangle', { names: 'ABC', sides: { AB: '3 cm', BC: '4 cm', AD: '9 cm' }, angles: { B: '90°' }, points: { D: ['mid', 'BC'] }, lines: ['AD'] }, /does not fit/],
  ['circle', { on: { A: 210, B: 330, C: 80 }, lines: ['OA', 'OB', 'CA', 'CB'], angles: { AOB: '120°', ACB: '50°' } }, /60° in this drawing, not 50/], ['circle', { on: { A: 220, B: 320 }, sides: { OA: '10 cm', AB: '12 cm' } }, /does not fit/], ['angles', { rays: { A: 0, B: 50, C: 180 }, angles: { AOB: '50°', BOC: '120°' } }, /130°/],
  ['angles', { parallel: ['AB', 'CD'], cut: [{ line: 'EF', slant: 62, meet: 'PQ' }], angles: { EPB: '62°', PQD: '72°' } }, /62°/], ['polygon', { names: 'ABCD', angles: { A: '100°', B: '90°', C: '80°', D: '80°' } }, /350°, not 360/], ['polygon', { names: 'ABCDE', regular: true, angles: { A: '110°' } }, /108°/],
  ['tree', { branches: [['R', '3/5'], ['B', '1/5']] }, /add up to 0.8, not 1/], ['line', { x: [0, 5], y: [0, 5], lines: [{ eq: 'y = 5 − x', points: [[0, 5], [2, 2]] }] }, /\(2,2\) is not on/], ['curve', { x: [0, 5], y: [0, 5], curves: [{ eq: 'y = x²' }], mark: [[9, 9]] }, /outside/],  ['curve', { x: [0, 90], y: [-1, 1], step: [45, .5], curves: [{ eq: 'y = cos x' }], mark: [[45, .9]] }, /\(45, 0.9\) is not on y = cos x/], ['line', { x: [0, 5], y: [0, 5], region: ['x + y ≤ 2', 'x + y ≥ 4'] }, /nothing/],
  ['height', { angle: '45°', ground: '20 m', height: '30 m' }, /56.3°, not 45/], ['venn', { sets: ['A', 'B'], regions: { 'C only': '3' } }, /no region/], ['pie', { names: ['a', 'b'], values: [1] }, /as many/], ['four-sided', { shape: 'box', names: 'ABCD' }, /shape is one of/], ['bearing', { start: 'A', legs: [{ to: 'B', bearing: 'x' }] }, /true/], ['solid', { shape: 'cone', radius: '5 cm', height: '12 cm', slant: '15 cm' }, /height 13, not 15/], ['poster', {}, /there is no picture/], ['mapping', { from: { name: 'x', items: ['1'] }, to: { name: 'y', items: ['2'] }, arrows: [['1', '3']] }, /arrow/],
]; const kept = no.filter(([t, d, w]) => { const r = picture(t, d); return !r.why || !w.test(r.why); }).map(([t, d]) => [t, picture(t, d).why]); eq('facts that disagree are refused, and it says where', kept, []);

/* fault 30: the height of a solid always has a free place; fault 31: a sector of more than half the circle */
{ const bad = []; for (const r of [3, 5, 7, 10, 21]) for (const h of [4, 12, 24, 40]) for (const shape of ['cone', 'cylinder', 'frustum', 'pyramid']) { const p = picture('solid', { shape, true: { radius: `${r} cm`, length: `${r} cm`, width: `${r} cm` }, ...(shape === 'pyramid' ? { length: `${r} cm` } : { radius: `${r} cm` }), height: `${h} cm` }); if (p.why || p.tight.length) bad.push([shape, r, h, p.why || p.tight]); } eq('the height of a solid never lies on a line', bad, []);
  const C = (b, a, q = {}) => picture('circle', { on: { A: 0, B: b }, sector: ['A', 'B'], angles: { AOB: a }, ...q }).why; eq('a sector of more than 180° has its own angle', [C(216, '216°'), C(216, 'θ'), C(216, '144°'), C(120, '120°')], [undefined, undefined, undefined, undefined]); eq('... and a false one is still refused', /216°.*not 200/.test(C(216, '200°')), true); }

/* anything at all may come in with a pack: it never throws, never hangs, never gives code */
{ let n = 0; const junk = [null, 1, 'x', [], {}, { names: 7 }, { names: 'AAA' }, { x: [0, 1e300], y: [0, 1] }, { x: [0, 1], y: [0, 1e-300], curves: [{ eq: 'y = 1/0' }] }, { on: { A: NaN } }, { values: [1e308, 1e308], names: ['a', 'b'] }, { branches: [[[]]] }, { from: 0, to: 1e9, step: 1e-9 }, { sets: ['<script>', 'B'], regions: { 'B only': '<img src=x onerror=1>' } }, JSON.parse('{"__proto__":{"x":1}}'), { shape: 'constructor', names: 'ABCD' }];
  const t0 = Date.now(); for (const t of [...TYPES, '__proto__', 'constructor']) for (const j of junk) { const r = picture(t, j); if (!r || !(r.why || r.items)) n++; }
  /* every good one with a part of it broken */
  for (const [t, d] of GOOD) for (const k of Object.keys(d)) for (const v of [null, -1, 'zz', [], {}, [[1]], { A: 1 }]) { const r = picture(t, { ...d, [k]: v }); if (!r || !(r.why || r.items && r.items.flat().every(q => typeof q !== 'number' || Number.isFinite(q)))) n++; } eq('nonsense is refused or drawn, never a crash', n, 0); check('and quickly', Date.now() - t0 < 20000, Date.now() - t0); }

/* what the guide for writers shows is what the app draws */
{ const l = [...readFileSync(new URL('../../docs/topics/kit/FORM.md', import.meta.url), 'utf8').matchAll(/^\["pic", .*\]$/gm)].map(m => JSON.parse(m[0])[1]); eq('every example of the guide is drawn', l.map(q => [q.type, picture(q.type, q.data).why]).filter(q => q[1]), []); eq('and it shows every type', TYPES.filter(t => !l.some(q => q.type === t)), []); }
finish();
