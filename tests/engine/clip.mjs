/* 0.9.0: selection and the clipboard in the engine (spec CUR-12, CUR-13, CUR-14, TYPE-10, TYPE-11, EDGE-12, EDGE-14).
   The screen side (double tap, handles, the bar, the phone's clipboard) is tested in tests/test_select.py. */
import { fresh, keys, show, check, eq, finish } from './dsl.mjs';
import { freeCursor, cursorAt, locate } from '../../engine/doc.js';
import { spanSelection, wordAt, selectAllOf, selEnds, selNodes, toText, fromText, cleanNodes, pasteNodes, PASTE_MAX } from '../../engine/clip.js';
import { validateDoc } from '../../engine/check.js';
import { allNodes, getRow } from '../../engine/rows.js';

const first = e => e.ed.doc.blocks[e.ed.doc.order[0]];
function note(text) { const e = fresh(); e.setCursor(freeCursor(100, 160)); keys(e, text); return e; }
const at = (e, ref, i) => { const b = first(e); return cursorAt(b.id, ref, getRow(b.row, ref), i); };
const selText = e => toText(selNodes(e.ed.doc, e.ed.sel));

/* ---- a word or number (CUR-12) ---- */
{
  const e = note('9 6 5 8 5 5 space + space 3');
  check('W1 a word is selected from a cursor inside it', e.selectWord(at(e, 'root', 3)));
  eq('W2 ... the whole number 965855', selText(e), '965855');
  keys(e, '7');
  eq('W3 typing replaces exactly it', show(e), '7‸·+·3');
  e.undo();
  eq('W4 one Undo brings it back', toText(first(e).row), '965855 + 3');
  const f = note('9 6 5');
  check('W5 a cursor at the end of a word selects that word', f.selectWord(at(f, 'root', 3)) && selText(f) === '965');
  const g = note('2 space space');
  check('W6 nothing to select between spaces', !wordAt(g.ed.doc, at(g, 'root', 2)));
}
/* ---- across maths: a structure is taken whole (CUR-13) ---- */
{
  const e = note('2 [frac] 3 ▶ + x');   /* F[2,3]+x */
  const b = first(e), fr = b.row[0];
  const inTop = cursorAt(b.id, { owner: fr.id, slot: 'num' }, fr.num, 1), end = at(e, 'root', 3);
  check('C1 from inside a fraction\'s top to the text after it', e.selectSpan(inTop, end));
  eq('C2 ... selects the whole fraction and the text', selText(e), '2/3+x');
  eq('C3 ... in the note\'s own row', JSON.stringify(e.ed.sel.row), '"root"');
  const inBot = cursorAt(b.id, { owner: fr.id, slot: 'den' }, fr.den, 1);
  check('C4 from the top to the bottom of one fraction: the fraction', e.selectSpan(inTop, inBot) && selText(e) === '2/3');
  const st = cursorAt(b.id, { owner: fr.id, slot: 'num' }, fr.num, 0), mid = cursorAt(b.id, { owner: fr.id, slot: 'num' }, fr.num, 1);
  check('C5 inside one slot it stays inside', e.selectSpan(st, mid) && JSON.stringify(e.ed.sel.row) !== '"root"' && selText(e) === '2');
  check('C6 the ends come back as cursors in order', (() => { e.selectSpan(end, inTop); const x = selEnds(e.ed.doc, e.ed.sel); return x.start.after === null && x.end.after === b.row[2].id; })());
  check('C7 two ends at one place select nothing', !spanSelection(e.ed.doc, end, end));
  const o = note('1'); o.setCursor(freeCursor(100, 224)); keys(o, '2');
  const [n1, n2] = o.ed.doc.order;
  check('C8 two different notes: no selection', !spanSelection(o.ed.doc, cursorAt(n1, 'root', o.ed.doc.blocks[n1].row, 0), cursorAt(n2, 'root', o.ed.doc.blocks[n2].row, 1)));
}
/* ---- the whole note, and colours that keep the selection (CUR-14) ---- */
{
  const e = note('a + 2 x');
  check('A1 select all of a note', e.selectNote(first(e).id) && selText(e) === 'a+2x');
  const s = JSON.stringify(e.ed.sel);
  check('A2 the selection in red', e.inkSel('red'));
  eq('A3 ... the selection is still on the same range', JSON.stringify(e.ed.sel), s);
  eq('A4 ... every selected node is red', allNodes(first(e).row).map(n => n.ink || '-').join(''), 'rrrr'.replace(/r/g, 'red'));
  e.inkSel('blue');
  eq('A5 back to the note\'s own blue: no ink stored', allNodes(first(e).row).filter(n => n.ink).length, 0);
  e.undo();
  eq('A6 Undo takes back one colour step', allNodes(first(e).row).map(n => n.ink || '-').join(','), 'red,red,red,red');
  check('A7 the same colour twice changes nothing', (() => { e.selectNote(first(e).id); e.inkSel('red'); return !e.inkSel('red'); })());
}
/* ---- plain text for other apps (TYPE-11) ---- */
{
  const e = note('x ^ 2 ▶ + 1');
  eq('T1 a square as ²', toText(first(e).row), 'x²+1');
  const f = note('[frac] x + 1 ▶ 2');
  eq('T2 a fraction with a sum on top', toText(first(f).row), '(x+1)/2');
  const g = note('[root] 1 6');
  eq('T3 a square root', toText(first(g).row), '√16');
  const h = note('[paren] a + b ▶ ^ n ▶');
  eq('T4 brackets with a power', toText(first(h).row), '(a+b)ⁿ');
  const k = note('x _ 1 0 ▶');
  eq('T5 a subscript', toText(first(k).row), 'x₁₀');
  const m = note('x ^ a + b ▶');
  eq('T6 a power that has no small form', toText(first(m).row), 'x^(a+b)');
}
/* ---- text from outside, cleaned (TYPE-10, EDGE-12, EDGE-14) ---- */
{
  const r = fromText('<script>alert(1)</script> \\href{x}');
  eq('P1 markup comes in as the characters themselves', r.lines[0].map(n => n.v).join(''), '<script>alert(1)</script> \\href{x}');
  check('P2 ... as plain text characters', r.lines[0].every(n => n.type === 'char' && n.mode === 'text'));
  const em = fromText('a👍🏽b👨‍👩‍👧');
  eq('P3 an emoji with its skin tone or joiners is one character', em.lines[0].length, 4);
  eq('P4 control characters and invisible marks are dropped', fromText('a\u0007b\u200Bc\u202Ed').lines[0].map(n => n.v).join(''), 'abcd');
  const ln = fromText('one\r\ntwo\n\nthree\n');
  eq('P5 lines come apart (and a last empty line goes)', ln.lines.map(l => l.map(n => n.v).join('')).join('|'), 'one|two||three');
  eq('P6 tabs and runs of spaces become one space', fromText('a\t\t b    c').lines[0].map(n => n.v).join(''), 'a b c');
  const big = fromText('9'.repeat(PASTE_MAX + 50));
  check('P7 a paste longer than the limit is cut there, and says so', big.cut && big.chars === PASTE_MAX && big.lines[0].length === PASTE_MAX);
  const e = note('1 2');
  e.paste(fromText('ab').lines[0]);
  eq('P8 pasted at the cursor', show(e), '12ab‸');
  e.undo();
  eq('P9 one Undo takes the whole paste back', show(e), '12‸');
  e.selectNote(first(e).id); e.paste(fromText('xyz').lines[0]);
  eq('P10 a paste over a selection replaces it', toText(first(e).row), 'xyz');
  const f = fresh(); f.setCursor(freeCursor(120, 192)); f.paste(fromText('hi').lines[0]);
  check('P11 on empty paper a paste starts a note there', first(f) && first(f).x === 120 && first(f).y === 192 && toText(first(f).row) === 'hi');
  check('P12 the document stays valid', !validateDoc(e.ed.doc).length && !validateDoc(f.ed.doc).length, validateDoc(e.ed.doc).join(';'));
  const t0 = Date.now(); const g = fresh(); g.setCursor(freeCursor(100, 160)); g.paste(fromText('7'.repeat(PASTE_MAX)).lines[0]);
  check('P13 a paste of the largest size takes under 200 ms in the engine', Date.now() - t0 < 200, Date.now() - t0);
}
/* ---- copying a structure and pasting it back keeps the structure ---- */
{
  const e = note('[frac] 1 ▶ 2 ▶ + 3');
  e.selectNote(first(e).id);
  const kept = cleanNodes(JSON.parse(JSON.stringify(selNodes(e.ed.doc, e.ed.sel))));
  check('S1 copied nodes pass the check', !!kept && kept.length === 3);
  e.setCursor(at(e, 'root', 3)); e.paste(kept);
  eq('S2 pasted back as a fraction', show(e), 'F[1,2]+3F[1,2]+3‸');
  check('S3 with new ids (none twice)', !validateDoc(e.ed.doc).length, validateDoc(e.ed.doc).join(';'));
  check('S4 an unknown type is refused', cleanNodes([{ type: 'script', v: 'x' }]) === null);
  check('S5 a bracket with an odd mark is made a plain bracket', cleanNodes([{ type: 'paren', open: '<', close: '>', body: [] }])[0].open === '(');
  check('S6 a fraction missing its bottom is refused', cleanNodes([{ type: 'frac', form: 'stacked', num: [] }]) === null);
  check('S7 a character of 17 letters is refused', cleanNodes([{ type: 'char', v: 'x'.repeat(17), mode: 'math' }]) === null);
}
finish();
