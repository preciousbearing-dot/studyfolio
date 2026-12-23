/* Answers that know their sides (spec tools.md CALC-07): engine/follow.js. Second way: the new answer is worked out here from the
   figure's plain numbers (the cosine rule in ordinary arithmetic), never through the sum that was kept. */
import { check, eq, finish } from './dsl.mjs';
import * as W from '../../engine/follow.js';
import * as F from '../../engine/figure.js';
import { calcRow, unitOf } from '../../engine/calc.js';
import { createEditor } from '../../engine/editor.js';
import { freeCursor, cursorAt, isFree, locate } from '../../engine/doc.js';
import { validateDoc, checkCursor } from '../../engine/check.js';
import { rng } from './fuzz.mjs';
const ch = v => ({ type: 'char', v, mode: 'math' }), chars = s => [...s].map(ch), r = rng(5), int = (a, b) => a + Math.floor(r() * (b - a + 1)), P = (d, fn) => JSON.parse(JSON.stringify(d), fn);
const tri = (a, B, c) => { let f = F.make('tri', { u: 'cm' }); f = F.setVal(f, 's0', String(a)); f = F.setVal(f, 'a1', String(B)); return F.setVal(f, 's1', String(c)); };
/* a page: the triangle, and an answer under it as calcPut writes it */
function page(f, sum, names, o = {}) {
  const e = createEditor({ now: () => 0 }); e.setCursor(freeCursor(68, 96)); e.structure('figure', { fig: f }); const fb = e.ed.cursor.block, fn = e.ed.doc.blocks[fb].row[0].id, s = F.solve(f), vals = {}, rec = {};
  for (const [k, id] of Object.entries(names)) { vals[k] = W.asValue(W.valueOf(f, s, id, calcRow), unitOf); rec[k] = [fn, id, ...W.mark(vals[k])]; }
  const a = calcRow(sum, { deg: true, dp: 3, names: vals }), exact = !!(o.exact && a.exact), nodes = exact ? a.exact : a.approx, rounded = !exact && !a.same, lead = o.lead ?? 1, signed = lead === 1 || lead === 2 && rounded;
  e.setCursor(freeCursor(68, 480)); if (o.before) for (const c of o.before) e.type(c, 'math'); e.paste([...(signed ? [ch(rounded ? '≈' : '=')] : []), ...nodes]); const l = locate(e.ed.doc, e.ed.cursor), mine = l.row.slice(l.idx - nodes.length, l.idx);
  const list = W.cleanFrom([{ ids: mine.map(n => n.id), sum, names: rec, deg: 1, dp: 3, exact: exact ? 1 : 0, lead, text: W.wordsOf(mine), ...(signed ? { sign: l.row[l.idx - nodes.length - 1].id } : {}) }]); e.amend(d => W.remember(d, l.block.id, list[0]));
  return { e, fb, fn, ab: l.block.id, rec: () => (e.ed.doc.blocks[l.block.id].from || [])[0], of() { return W.offer(e.ed.doc, this.rec(), l.block.id, calcRow, unitOf); }, set(id, t) { const n = e.ed.doc.blocks[fb].row[0]; e.figure(fb, fn, F.setVal(n.fig, id, t)); } };
}
const txt = row => row.map(n => (n.type === 'char' ? n.v + (n.sup ? '^' + txt(n.sup) : '') : n.type === 'space' ? ' ' : n.type === 'root' ? `√(${txt(n.rad)})` : n.type === 'frac' ? `[${txt(n.num)}/${txt(n.den)}]` : '?')).join('');
const line = q => txt(q.e.ed.doc.blocks[q.ab].row), sound = q => !validateDoc(q.e.ed.doc).length && !checkCursor(q.e.ed.doc, q.e.ed.cursor).length;
const AC = { type: 'char', v: 'CA', mode: 'math' };
{ /* AB + BC */
  const q = page(tri(5, 60, 7), [ch('AB'), ch('+'), ch('BC')], { AB: 's0', BC: 's1' }); eq('W1 the answer as put', line(q), '=12 cm'); check('W1 nothing changed, nothing offered', q.of() === null);
  q.set('a1', '70'); check('W1 an angle the sum does not use changes: nothing offered', q.of() === null); q.set('s0', '6'); let o = q.of(); check('W2 AB is 6 now: 13 cm offered, the page untouched', o && txt(o.nodes) === '13 cm' && line(q) === '=12 cm' && o.changed.map(c => c.name).join() === 'AB', JSON.stringify(o && o.changed));
  q.set('s0', '10/2'); check('W2 back to the same length, typed another way: the mark goes', q.of() === null); q.set('s0', 'x'); check('W2 a letter has no number: nothing offered', q.of() === null); q.set('s0', '6'); q.e.ed.doc = { ...q.e.ed.doc }; const h = q.e.ed.history.undo.length, was = JSON.stringify(q.e.ed.doc.blocks[q.ab]);
  o = q.of(); q.e.change((d, c) => W.update(d, c, q.ab, q.rec(), o)); eq('W3 updated', line(q), '=13 cm'); check('W3 one step, a sound page, and no mark left', q.e.ed.history.undo.length === h + 1 && sound(q) && q.of() === null, [q.e.ed.history.undo.length, h]);
  q.e.undo(); check('W3 Undo: as it was, and the mark is back', JSON.stringify(q.e.ed.doc.blocks[q.ab]) === was && !!q.of()); q.e.redo(); q.set('s1', '7.5'); eq('W3 it goes on knowing its sides', txt(q.of().nodes), '13.5 cm');
  q.e.change((d, c) => W.forget(d, c, q.ab, q.rec())); check('W4 kept as it is: never offered again', !q.e.ed.doc.blocks[q.ab].from && line(q) === '=13 cm');
}
{ /* the sign follows the answer */
  const sq = v => ({ ...ch(v), sup: [ch('2')] }), root = [{ type: 'root', rad: [sq('AB'), ch('+'), sq('BC')] }], N = { AB: 's0', BC: 's1' };
  const q = page(tri(3, 90, 4), root, N); eq('W5 3, 4', line(q), '=5 cm'); q.set('s0', '5'); q.e.change((d, c) => W.update(d, c, q.ab, q.rec(), q.of())); eq('W5 5, 4: rounded, so ≈', line(q), '≈6.403 cm'); q.set('s0', '3'); q.e.change((d, c) => W.update(d, c, q.ab, q.rec(), q.of())); eq('W5 and = again', line(q), '=5 cm');
  const p = page(tri(3, 90, 4), root, N, { lead: 2 }); eq('W5 alone on a line', line(p), '5 cm'); p.set('s0', '5'); p.e.change((d, c) => W.update(d, c, p.ab, p.rec(), p.of())); eq('W5 rounded: ≈ comes', line(p), '≈6.403 cm'); p.set('s0', '3'); p.e.change((d, c) => W.update(d, c, p.ab, p.rec(), p.of())); check('W5 and goes', line(p) === '5 cm' && sound(p), line(p));
  const x = page(tri(3, 90, 4), root, N, { exact: true }); x.set('s0', '5'); eq('W5 put as a surd: a surd offered', txt(x.of().nodes), '√(41) cm');
}
{ /* his own changes end it */
  const mk = () => page(tri(5, 60, 7), [ch('AB'), ch('+'), ch('BC')], { AB: 's0', BC: 's1' }), end = q => { const b = q.e.ed.doc.blocks[q.ab]; q.e.setCursor(cursorAt(b.id, 'root', b.row, b.row.length)); };
  let q = mk(); q.set('s0', '6'); end(q); q.e.type('+', 'math'); check('W6 more written after it: still offered', !!q.of()); end(q); q = mk(); end(q); q.e.backspace(); q.set('s0', '6'); check('W6 he rubbed a letter of it out: not offered', q.of() === null);
  q = mk(); { const b = q.e.ed.doc.blocks[q.ab]; q.e.setCursor(cursorAt(b.id, 'root', b.row, 1)); } q.e.type('3', 'math'); q.set('s0', '6'); check('W6 a digit against it (312): not offered', q.of() === null, line(q));
  q = mk(); q.set('s0', '6'); q.e.deleteBlock(q.fb); check('W6 the triangle is gone: not offered', q.of() === null); q = mk(); q.set('s0', '6'); q.e.change(d => { const n = d.blocks[q.fb].row[0], f = F.rename(n.fig, 'p0', 'P'); return f && { doc: { ...d, blocks: { ...d.blocks, [q.fb]: { ...d.blocks[q.fb], row: [{ ...n, fig: f }] } } }, cursor: q.e.ed.cursor }; }); eq('W6 A renamed P: the same side, by its new name', q.of() && q.of().changed[0].name + txt(q.of().nodes), 'PB13 cm');
}
{ /* random triangles: the third side, by the cosine rule done here */
  let bad = [], n = 0, exact = 0; for (let i = 0; i < 1500; i++) {
    const ang = () => (i % 4 < 2 ? [60, 90, 120][int(0, 2)] : int(25, 150)), v = [int(2, 12), ang(), int(2, 12)], q = page(tri(...v), [AC], { CA: 's2' }, { exact: i % 2 === 0, lead: int(0, 2), before: i % 5 === 0 ? 'y=' : '' }); const to = [int(2, 12), ang(), int(2, 12)]; q.set('s0', String(to[0])); q.set('a1', String(to[1])); q.set('s1', String(to[2]));
    const b = q.e.ed.doc.blocks[q.ab], at = int(0, b.row.length); q.e.setCursor(cursorAt(b.id, 'root', b.row, at)); const side = (a, B, c) => Math.sqrt(a * a + c * c - 2 * a * c * Math.cos(B * Math.PI / 180)), want = side(...to), o = q.of(); if (!o) { if (Math.abs(want - side(...v)) > 1e-3) bad.push(['none', v, to]); continue; } n++;
    q.e.change((d, c) => W.update(d, c, q.ab, q.rec(), o)); const s = line(q).replace(/^y=/, '').replace(/^[=≈]/, ''), m = /^(-?[\d.]+)?(?:√\(([\d.]+)\))? cm$/.exec(s), got = m ? (m[1] ? +m[1] : 1) * (m[2] ? Math.sqrt(+m[2]) : 1) : NaN; if (m && m[2]) exact++;
    if (m && Math.abs(got - want) > 6e-4) bad.push([v, to, s, want]); if (!sound(q) || q.of()) bad.push(['state', v, to, line(q)]); q.e.undo(); if (!q.of()) bad.push(['undo', v]);
  }
  check(`W7 ${n} triangles changed and answers worked out again agree with the cosine rule, ${exact} as surds`, !bad.length && n > 1200 && exact > 50, bad.length + JSON.stringify(bad.slice(0, 5)));
}
{ /* whatever a file holds */
  const good = { ids: ['n5'], sum: chars('AB'), names: { AB: ['n1', 's0', 5, 'cm', 1] }, deg: 1, dp: 3, exact: 0, lead: 1, text: 'x', sign: 'n4' }, clean = l => W.cleanFrom(l); check('W8 a good one is kept whole', JSON.stringify(clean([good])) === JSON.stringify(clean(clean([good]))) && clean([good]).length === 1);
  for (const [k, v] of [['ids', 'n5'], ['ids', []], ['ids', ['<b>']], ['sum', [{ type: 'evil' }]], ['sum', null], ['names', {}], ['names', { '<b>': good.names.AB }], ['names', { AB: ['n1', 's0', 'x'] }], ['names', { AB: ['n1', 's0', 5, 'cm'] }], ['names', []]]) check(`W8 ${k} = ${JSON.stringify(v)} is dropped`, clean([{ ...good, [k]: v }]) === null);
  check('W8 not a list, or a crowd', clean('x') === null && clean({}) === null && clean(Array(50).fill(good)).length === W.FROM_MAX);
}
finish();
