/* 0.8.0 part 1: colours (spec D-21, D-22, NOTE-14..18), in the engine, without a screen.
   NOTE-15 a box and an underline keep their own colour, NOTE-16 recolour one part (writing, box, underline) from the hold menu,
   NOTE-18 one note can hold more than one ink (the borrowed colour writes into a note without recolouring it), and loading
   keeps only known ink names. The borrow itself (NOTE-14) is screen state, tested in tests/test_colours.py. */
import { fresh, keys, check, eq, finish } from './dsl.mjs';
import { freeCursor, cursorAt } from '../../engine/doc.js';
import { cleanLook, inkAt, markInk, INKS } from '../../engine/blocks.js';
import { INK_NAMES } from '../../engine/registry.js';
import { validateDoc } from '../../engine/check.js';
import { repairRecord } from '../../engine/persist.js';
import { allNodes } from '../../engine/rows.js';

const first = e => e.ed.doc.blocks[e.ed.doc.order[0]];
const inks = e => allNodes(first(e).row).map(n => (n.type === 'char' ? n.v : n.type) + (n.ink ? ':' + n.ink : '')).join(' ');
function note(text, pen) {
  const e = fresh(); if (pen) e.setPen({ ink: pen });
  e.setCursor(freeCursor(100, 160)); keys(e, text); return e;
}

/* ---- the look keeps a colour for the box and the underline (NOTE-15) ---- */
eq('L0 the four inks, blue first (the page\'s own)', JSON.stringify(INKS), JSON.stringify(['blue', 'black', 'red', 'green']));
check('L1 the registry and the look use the same ink names', JSON.stringify(INK_NAMES) === JSON.stringify(INKS));
eq('L2 a box and an underline keep their colours, blue included', JSON.stringify(cleanLook({ box: true, boxInk: 'blue', under: true, underInk: 'red', ink: 'green' })), JSON.stringify({ box: true, under: true, ink: 'green', boxInk: 'blue', underInk: 'red' }));
eq('L3 a colour for a box that is not there is dropped', JSON.stringify(cleanLook({ boxInk: 'red', under: true, underInk: 'purple' })), JSON.stringify({ under: true }));
eq('L4 an unknown colour name is dropped', JSON.stringify(cleanLook({ box: true, boxInk: '#f00' })), JSON.stringify({ box: true }));

/* ---- writing in another ink inside a note (NOTE-18) ---- */
{
  const e = note('2 space x');
  eq('W1 with no ink chosen, typing follows what is there (no colour stored)', inks(e), '2 space x');
  e.setInk('red'); keys(e, '+ 1');
  eq('W2 an ink chosen for the moment colours only what is written now', inks(e), '2 space x +:red 1:red');
  check('W3 the note keeps its own ink (it is not recoloured)', !(first(e).look && first(e).look.ink));
  e.setInk('blue'); keys(e, '=');
  eq('W4 going back to the note\'s own ink stores no colour', inks(e), '2 space x +:red 1:red =');
  keys(e, 'undo');
  eq('W5 Undo takes the typing back as usual', inks(e), '2 space x +:red 1:red');
  eq('W6 the ink at the cursor is the ink of what stands before it', inkAt(e.ed.doc, e.ed.cursor), 'red');
  e.setCursor(cursorAt(first(e).id, 'root', first(e).row, 1));
  eq('W7 after the 2 the ink is the note\'s own', inkAt(e.ed.doc, e.ed.cursor), 'blue');
}
{
  const e = note('1');
  e.setInk('red'); keys(e, '+ [frac]'); e.setInk('blue'); keys(e, '3');
  const f = first(e).row[2];
  eq('W8 a fraction written in red keeps red', f.ink, 'red');
  eq('W9 blue written inside it is stored as blue, or it would show red', f.num[0].ink, 'blue');
  eq('W10 a new note written with a chosen ink takes it as its own (nothing stored per character)', JSON.stringify(first(note('5', 'green')).look), JSON.stringify({ ink: 'green' }));
  const g = note('5', 'green'); g.setInk('green'); keys(g, '6');
  eq('W11 the same ink as the note stores nothing', inks(g), '5 6');
}

/* ---- a box or underline in its own colour, and recolouring one part (NOTE-15, NOTE-16) ---- */
{
  const e = note('x = 3', 'red'), id = first(e).id;
  e.styleBlock(id, { box: true, boxInk: 'blue' });
  eq('B1 a red note can be boxed in blue', markInk(first(e), 'box'), 'blue');
  eq('B2 the writing stays red', markInk(first(e), 'writing'), 'red');
  e.styleBlock(id, { under: true });
  eq('B3 an underline with no colour of its own follows the writing', markInk(first(e), 'under'), 'red');
  e.recolour(id, 'under', 'black');
  eq('B4 recolouring the underline changes only it', [markInk(first(e), 'writing'), markInk(first(e), 'box'), markInk(first(e), 'under')].join(), 'red,blue,black');
  e.recolour(id, 'box', 'green');
  eq('B5 recolouring the box changes only it', [markInk(first(e), 'writing'), markInk(first(e), 'box'), markInk(first(e), 'under')].join(), 'red,green,black');
  keys(e, 'undo');
  eq('B6 each recolour is one undo step', markInk(first(e), 'box'), 'blue');
  keys(e, 'redo');
  check('B7 a recolour to the colour it has already changes nothing', !e.recolour(id, 'box', 'green'));
}
{
  const e = note('a'), id = first(e).id;
  e.setInk('red'); keys(e, 'b'); e.setInk(null);
  e.styleBlock(id, { box: true });
  e.recolour(id, 'writing', 'black');
  eq('R1 recolouring the writing makes all of it one ink', inks(e), 'a b');
  eq('R2 ... the note\'s ink', markInk(first(e), 'writing'), 'black');
  eq('R3 a box that followed the writing keeps the colour it had (blue), so changing one part never changes another', markInk(first(e), 'box'), 'blue');
  check('R4 a part the note does not have cannot be recoloured', !e.recolour(id, 'under', 'red'));
  keys(e, 'undo');
  eq('R5 Undo brings the two inks back', inks(e), 'a b:red');
  const f = note('z'), fid = first(f).id;
  f.recolour(fid, 'writing', 'blue');
  check('R6 blue writing recoloured blue is no step', f.ed.history.undo.length === 1);
}

/* ---- wrapping and duplicating keep every colour ---- */
{
  const e = note('1 space 2', 'black'), id = first(e).id;
  e.setInk('red'); keys(e, '3'); e.styleBlock(id, { box: true, boxInk: 'green' });
  e.duplicateBlock(id);
  const copy = e.ed.doc.blocks[e.ed.doc.order[1]];
  eq('D1 a copy keeps the box colour and the inks', JSON.stringify([copy.look, allNodes(copy.row).map(n => n.ink || '')]), JSON.stringify([{ box: true, ink: 'black', boxInk: 'green' }, ['', '', '', 'red']]));
  const g = note('a space b space c', 'black'), gid = first(g).id;
  g.setInk('green'); keys(g, 'd'); g.styleBlock(gid, { under: true, underInk: 'red' });
  g.splitBlock(gid, 4, 100, 192);
  const nb = g.ed.doc.blocks[g.ed.doc.order[1]];
  eq('D2 a wrapped line keeps its look and its inks', JSON.stringify([nb.look, nb.row.map(n => n.ink || '')]), JSON.stringify([{ under: true, ink: 'black', underInk: 'red' }, ['', 'green']]));
}

/* ---- loading: only known ink names come in (a file cannot bring a colour or anything else) ---- */
{
  const good = { nextId: 5, order: ['b1'], blocks: { b1: { id: 'b1', x: 100, y: 96, row: [{ id: 'n2', type: 'char', v: '1', mode: 'math', ink: 'red' }] } } };
  eq('S1 a page with a known ink is valid', validateDoc(good).length, 0);
  const bad = JSON.parse(JSON.stringify(good)); bad.blocks.b1.row[0].ink = 'url(x)';
  check('S2 an unknown ink makes the page invalid', validateDoc(bad).length > 0);
  const r = repairRecord(bad);
  check('S3 repair drops the unknown ink and keeps the character', r && r.doc.blocks.b1.row[0].v === '1' && r.doc.blocks.b1.row[0].ink === undefined);
  const both = JSON.parse(JSON.stringify(good)); both.blocks.b1.row.push({ id: 'n3', type: 'char', v: '2', mode: 'math', ink: 'url(x)' });
  const r2 = repairRecord(both);
  check('S4 repair keeps a known ink', r2 && r2.doc.blocks.b1.row[0].ink === 'red' && r2.doc.blocks.b1.row[1].ink === undefined);
}
finish();
