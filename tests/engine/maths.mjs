/* 0.9.0 (part 2): matrices, marks over letters, and lim, Σ, Π with their limits, in the engine (spec MATH-16, MATH-17, KEY-10's
   matrix case). Drawing is tested in tests/test_maths.py. */
import { fresh, keys, check, eq, finish } from './dsl.mjs';
import { freeCursor, locate } from '../../engine/doc.js';
import { toText, cleanNodes, selNodes } from '../../engine/clip.js';
import { validateDoc } from '../../engine/check.js';
import { repairRecord, } from '../../engine/persist.js';
import { toJSON, fromJSON } from '../../engine/serialize.js';
import { slotNames } from '../../engine/registry.js';
import { mathify, looksLikeMaths } from '../../engine/mathify.js';

const first = e => e.ed.doc.blocks[e.ed.doc.order[0]];
const txt = e => toText(first(e).row);
const where = e => { const l = locate(e.ed.doc, e.ed.cursor); return l.ref === 'root' ? 'root:' + l.idx : l.ref.slot + ':' + l.idx; };
function start() { const e = fresh(); e.setCursor(freeCursor(100, 160)); return e; }
const reopen = e => fromJSON(toJSON(e.ed.doc));

/* ---- a 3 x 3 matrix: filled cell by cell with ▶, reopened (MATH-16) ---- */
{
  const e = start();
  check('M1 a 3 x 3 matrix goes in', e.structure('matrix', { rows: 3, cols: 3 }));
  const m = first(e).row[0];
  eq('M2 it has nine cells, in reading order', slotNames(m).join(','), 'm00,m01,m02,m10,m11,m12,m20,m21,m22');
  eq('M3 the cursor starts in the first cell', where(e), 'm00:0');
  for (let i = 1; i <= 9; i++) { keys(e, String(i)); keys(e, '▶'); }
  eq('M4 ▶ goes cell by cell and leaves after the last', where(e), 'root:1');
  eq('M5 as text: rows split by ;', txt(e), '(1 2 3; 4 5 6; 7 8 9)');
  const r = reopen(e);
  check('M6 saved and reopened, it is the same matrix', !r.errors && JSON.stringify(r.doc.blocks) === JSON.stringify(e.ed.doc.blocks), r.errors);
  keys(e, '◀');
  eq('M7 ◀ from after it goes into the last cell', where(e), 'm22:1');
  check('M8 the document is valid', !validateDoc(e.ed.doc).length, validateDoc(e.ed.doc).join(';'));
}
/* ---- next line in a cell: the cell below, then out (KEY-10) ---- */
{
  const e = start(); e.structure('matrix', { rows: 2, cols: 2 });
  keys(e, '▶ a');                                   /* top right */
  check('N1 next line in a cell goes to the cell below', e.matrixDown() && where(e) === 'm11:0', where(e));
  check('N2 next line in the last row leaves the matrix', e.matrixDown() && where(e) === 'root:1', where(e));
  check('N3 outside a matrix it does nothing', !e.matrixDown());
}
/* ---- columns, determinants, backspace ---- */
{
  const e = start(); e.structure('matrix', { rows: 2, cols: 1 }); keys(e, 'x ▶ y ▶');
  eq('C1 a column of two', txt(e), '(x; y)');
  const d = start(); d.structure('matrix', { rows: 2, cols: 2, open: '|' }); keys(d, 'a ▶ b ▶ c ▶ d ▶');
  eq('C2 a determinant has bars', txt(d), '|a b; c d|');
  const k = start(); k.structure('matrix', { rows: 5, cols: 0, open: '<' });
  const n = first(k).row[0];
  check('C3 sizes and brackets outside the list are made safe (2 x 2, round)', n.rows === 2 && n.cols === 2 && n.open === '(');
  keys(k, '⌫');
  check('C4 ⌫ in an empty matrix takes it away', k.ed.doc.order.length === 0 || first(k).row.length === 0);
  const f = start(); keys(f, '2'); f.structure('matrix', { rows: 2, cols: 2 }); keys(f, '1');
  check('C5 a matrix does not take the number before it', first(f).row[0].type === 'char' && first(f).row[1].type === 'matrix');
}
/* ---- marks over letters ---- */
{
  const e = start(); keys(e, 'A B'); e.structure('vec');
  const n = first(e).row[0];
  check('V1 AB then the vector key: AB under the arrow', n.type === 'accent' && n.mark === 'vec' && n.body.map(x => x.v).join('') === 'AB');
  eq('V2 the cursor is after AB, inside', where(e), 'body:2');
  keys(e, '▶ = 2');
  eq('V3 as text', txt(e), '→AB=2');
  const s = start(); keys(s, '3 P Q'); s.structure('seg');
  check('V4 a segment takes only the letters before it', first(s).row[0].v === '3' && first(s).row[1].type === 'accent' && first(s).row[1].body.length === 2);
  const a = start(); a.structure('arc'); keys(a, 'X Y');
  eq('V5 the arc key first, then the letters', txt(a), 'arc XY');
  check('V6 valid and reopened', !validateDoc(a.ed.doc).length && !reopen(a).errors);
}
/* ---- lim, Σ, Π (MATH-17) ---- */
{
  const e = start(); e.structure('lim');
  eq('L1 lim: the cursor is in the approaches slot under it', where(e), 'under:0');
  keys(e, 'x → 0 ▶ f');
  eq('L2 ▶ leaves it; the function follows', txt(e), 'lim(x→0) f');
  check('L3 lim has no top limit', first(e).row[0].over === undefined);
  const s = start(); s.structure('sum'); keys(s, 'i = 1 ▶ n ▶ i');
  eq('L4 Σ: under first, then over, then out', txt(s), 'Σ(i=1 to n) i');
  const r = reopen(s);
  check('L5 Σ saved and reopened', !r.errors && JSON.stringify(r.doc.blocks) === JSON.stringify(s.ed.doc.blocks));
  check('L6 an unknown op is refused when a page is read', validateDoc({ nextId: 3, order: ['b1'], blocks: { b1: { id: 'b1', x: 68, y: 160, row: [{ id: 'n2', type: 'bigop', op: 'evil', under: [] }] } } }).length > 0);
}
/* ---- reading damaged or foreign maths: repaired, never dropped (MATH-18) ---- */
{
  const raw = { nextId: 9, order: ['b1'], blocks: { b1: { id: 'b1', x: 68, y: 160, row: [
    { id: 'n2', type: 'matrix', rows: 9, cols: 2, open: '<', m00: [{ id: 'n3', type: 'char', v: '1', mode: 'math' }] },
    { id: 'n4', type: 'accent', mark: 'weird', body: [{ id: 'n5', type: 'char', v: 'A', mode: 'math' }] },
  ] } } };
  check('R1 a damaged matrix and mark do not pass the check', validateDoc(raw).length > 0);
  const r = repairRecord(raw);
  const row = r && r.doc.blocks[r.doc.order[0]].row;
  check('R2 repaired: a 2 x 2 round matrix keeping its 1, and a vector over A', !!row && row[0].rows === 2 && row[0].cols === 2 && row[0].open === '(' && row[0].m00[0].v === '1' && row[0].m11 && row[1].mark === 'vec' && row[1].body[0].v === 'A');
  check('R3 the repaired page is valid', r && !validateDoc(r.doc).length);
  check('R4 a matrix with a cell outside its size is refused', validateDoc({ nextId: 9, order: ['b1'], blocks: { b1: { id: 'b1', x: 68, y: 160, row: [{ id: 'n2', type: 'matrix', rows: 1, cols: 1, open: '(', m00: [], m22: [] }] } } }).length > 0);
}
/* ---- copy and paste keep them (CUR-13: a structure is copied whole) ---- */
{
  const e = start(); e.structure('matrix', { rows: 2, cols: 2 }); keys(e, '1 ▶ 2 ▶ 3 ▶ 4 ▶');
  e.selectNote(first(e).id);
  const kept = cleanNodes(JSON.parse(JSON.stringify(selNodes(e.ed.doc, e.ed.sel))));
  check('P1 a copied matrix passes the paste check', !!kept && kept[0].type === 'matrix' && kept[0].m11[0].v === '4');
  e.paste(kept);
  check('P2 pasted, still a matrix, with new ids', first(e).row[0].type === 'matrix' && !validateDoc(e.ed.doc).length);
  check('P3 a pasted matrix with a cell too many is refused', cleanNodes([{ type: 'matrix', rows: 1, cols: 1, open: '(', m00: [], m01: [] }]) === null || cleanNodes([{ type: 'matrix', rows: 1, cols: 1, open: '(', m00: [], m01: [] }])[0].m01 === undefined);
}
/* ---- maths typed with the phone keyboard, made into structures (TYPE-12) ---- */
{
  const T = t => { const r = mathify(t); return r ? toText(r) : null; };
  const types = t => mathify(t).map(n => n.type + (n.sup ? '^' : '') + (n.sub ? '_' : '')).join(',');
  eq('G1 x^2 becomes x with a power', types('x^2'), 'char^');
  eq('G2 sqrt(16) becomes a root of 16', types('sqrt(16)'), 'root');
  eq('G3 1/2 becomes a stacked fraction', types('1/2'), 'frac');
  eq('G4 log(10) becomes log and brackets', types('log(10)'), 'char,char,char,paren');
  eq('G5 (x+1)/2: the brackets become the top', T('(x+1)/2'), '(x+1)/2');
  { const d = t => mathify(t).find(n => n.type === 'frac').den, k = n => n.type + (n.sup ? '^' : ''); eq('G5c a bracket under the line that carries a power stays: 1/(-3)^2', d('1/(-3)^2').map(k).join(), 'paren^'); eq('G5d the same after a power on top', d('(x^2)^3/(3y)^3').map(k).join(), 'paren^'); eq('G5e 1/2^3 is as before', d('1/2^3').map(k).join(), 'char^'); eq('G5f a second bracket still works', d('1/((-2)^3)').map(k).join(), 'paren^'); }
  eq('G5g a^nb^n: each power is one letter', mathify('a^nb^n').map(n => n.v + n.sup.map(x => x.v).join('')).join(), 'an,bn'); eq('G5h x^pi keeps the name', mathify('x^pi')[0].sup.map(x => x.v).join(''), 'π');
  check('G5b ... with no brackets left inside', mathify('(x+1)/2')[0].num.every(n => n.type === 'char'));
  eq('G6 2x/3 takes 2x as the top', mathify('2x/3')[0].num.map(n => n.v).join(''), '2x');
  eq('G7 x^(n+1): a power of several characters', T('x^(n+1)'), 'xⁿ⁺¹');
  eq('G8 log_2(8)', T('log_2(8)'), 'log₂(8)');
  eq('G9 cbrt(27) has 3 in its index', T('cbrt(27)'), '∛27');
  eq('G10 pi*r^2: words and signs', T('pi*r^2'), 'π×r²');
  eq('G11 1/2^3 puts the power on the 2', T('1/2^3'), '1/2³');
  for (const [t, w] of [['log(8)/log(2)', 'log(8)|log(2)'], ['log_2(x)/2', 'log(x)|2'], ['sin(30)/2', 'sin(30)|2'], ['1/log(2)', '1|log(2)'], ['log 8/log 2', 'log 8|log 2'], ['log(8)^2/3', 'log(8)|3']]) {
    const s = r => r.map(n => (n.type === 'paren' ? `(${s(n.body)})` : n.type === 'space' ? ' ' : n.v)).join(''), r = mathify(t); eq('G11a ' + t + ': a log keeps what it is of', r.length === 1 && r[0].type === 'frac' && s(r[0].num) + '|' + s(r[0].den), w); }
  eq('G11c 6/√3 and √6/√2: a root under the line', ['6/√3', '√6/√2', '1/√(x+1)'].map(t => { const [f, ...r] = mathify(t); return f.type + ' ' + f.num[0].type + ' ' + f.den[0].type + r.length; }).join(), 'frac char root0,frac root root0,frac char root0');
  eq('G11b x(x+1)/2 stays as it was', mathify('x(x+1)/2').map(n => n.type).join(), 'char,frac');
  eq('G12 x<=3 gets its sign', T('x<=3'), 'x≤3');
  for (const t of ['hello', '3+4', 'x^', '(1+2', '1/', ')', '']) check(`G13 "${t}" stays as it was`, mathify(t) === null);
  check('G14 every made row is plain maths (no text mode, no markup)', mathify('x^2+sqrt(y)/2').every(function ok(n) { return (n.type !== 'char' || n.mode === 'math') && ['num', 'den', 'rad', 'body', 'sup', 'sub', 'index'].every(k => !n[k] || n[k].every(ok)); }));
  check('G15 the chip shows only for text that could be maths', looksLikeMaths('x^2') && looksLikeMaths('1/2') && looksLikeMaths('sqrt4') && !looksLikeMaths('hello') && !looksLikeMaths('3+4'));
  const e = start(); for (const ch of 'x^2') e.type(ch, 'text');
  const b = first(e);
  e.select({ block: b.id, row: 'root', after: null, hint: 0 }, e.ed.cursor);
  e.paste(mathify('x^2'));
  check('G16 put in place of the typed text, one step back with Undo', txt(e) === 'x²' && e.undo() && txt(e) === 'x^2');
}
/* a matrix as it is copied goes back into its boxes; brackets that are something else stay brackets */
{ const { mathify } = await import('../../engine/mathify.js'), kinds = t => (mathify(t) || []).map(n => (n.type === 'matrix' ? `${n.rows}x${n.cols}${n.open}` : '')).filter(Boolean).join(' ');
  eq('M30 typed matrices', ['(2 5; 1 3)', '(4; 1)', '|3 1; 2 4|', '(3 1)(2; 5)', '(1 -4 2)', '(5; -3; 8; 1)', '(1/2 0; 0 2x+1)', '(p+3 2)=(8 2)'].map(kinds).join(' | '), '2x2( | 2x1( | 2x2| | 1x2( 2x1( | 1x3( | 4x1( | 2x2( | 1x2( 1x2(');
  eq('M31 what is no matrix', ['(10 000)', '(1 1/2)', '(1 1/2+1 1/4)', '(3 s.f.)', '(3 m)', '(sin x)', '(1, 2)', '(x -3)(x+2)', '(6 -4)', '(2x + 3)(x - 1)', '|x|=3', '(a b; c)', '(;)'].map(kinds).join(''), '');
  eq('M33 a full stop stays out of a power', ['x^2.', 'A=24.1cm^2.', 'x^2.5', 'x_1.'].map(t => toText(mathify(t))).join(' '), 'x². A=24.1cm². x^2.5 x₁.');
  for (const t of ['(2 5; 1 3)', '|3 1; 2 4|', '(4; 1)', '(1/4 0; 0 1/2)']) eq('M32 copied and typed again: ' + t, toText(mathify(t)), t); }

finish();
