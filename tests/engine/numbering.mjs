/* S3: numbering in the margin (spec 5.8, NUM-01..12, EDGE-26, D-12, D-13, R-05), in the engine, without a screen.
   The page half (the margin tap, the pad, the loop as drawn) is tests/test_num.py and AT-06 in tests/test_at.py. */
import { fresh, keys, check, eq, finish } from './dsl.mjs';
import { freeCursor } from '../../engine/doc.js';
import * as N from '../../engine/numbering.js';
import { validateDoc } from '../../engine/check.js';
import { repairRecord } from '../../engine/persist.js';

/* ---- writing a number ---- */
eq('W1 roman', [1, 2, 3, 4, 5, 9, 10, 14, 40].map(N.roman).join(' '), 'i ii iii iv v ix x xiv xl');
eq('W2 roman read back, only well-formed', ['i', 'iv', 'ix', 'xii', 'iiii', 'vx', 'iix'].map(N.fromRoman).join(' '), '1 4 9 12   ');
eq('W3 letters', [1, 2, 26, 27, 28].map(N.letters).join(' '), 'a b z aa ab');
const L = (k, f) => ({ list: 'L1', k, f, at: 1, lv: 0 });
eq('W4 the five sequences of NUM-04', [L('n', '.'), L('n', ')'), L('a', '()'), L('i', '()'), L('b', '')].map(n => [1, 2, 3].map(v => N.label(n, v)).join(' ')).join(' | '),
  '1. 2. 3. | 1) 2) 3) | (a) (b) (c) | (i) (ii) (iii) | • • •');
eq('W5 capitals (Q-02)', [1, 2].map(v => N.label(L('A', '.'), v)).join(' '), 'A. B.');

/* ---- reading a mark (NUM-02, NUM-03, R-05, EDGE-26) ---- */
const pm = t => { const m = N.parseMark(t); return m ? m.k + m.f + m.at : '-'; };
eq('M1 marks read', ['1.', '12)', '(3)', 'a.', '(b)', 'C.', '(i)', 'iv.', '(x)', 'v)', '•', '0.'].map(pm).join(' '), 'n.1 n)12 n()3 a.1 a()2 A.3 i()1 i.4 i()10 i)5 b1 n.0');
eq('M2 not marks', ['1', 'ab.', '(1.', '1(.', '1234.', '(iiii)', 'x1.', '', '..'].map(pm).join(' '), '- - - - - - - - -');
const keysTo = s => { let t = '', out = null; for (const ch of s) { const r = N.markKey(t, ch); if (!r) return 'refused at ' + ch; if (r.done) { out = r.done; break; } t = r.text; } return out ? 'done ' + out : 'typing ' + t; };
eq('M3 a point finishes', keysTo('12.'), 'done 12.');
eq('M4 a closing bracket finishes', keysTo('(iv)'), 'done (iv)');
eq('M5 1) finishes', keysTo('1)'), 'done 1)');
eq('M6 a bullet finishes at once', keysTo('•'), 'done •');
eq('M7 a fourth digit is refused (EDGE-26)', keysTo('1234'), 'refused at 4');
eq('M8 (iii) fits: three characters and its brackets', keysTo('(iii)'), 'done (iii)');
eq('M9 a bracket inside is refused', keysTo('1('), 'refused at (');
eq('M10 a point after an open bracket is refused', keysTo('(1.'), 'refused at .');
eq('M11 digits then letters are refused', keysTo('1a'), 'refused at a');
eq('M12 two letters are refused (except Roman)', keysTo('ab'), 'refused at b');
eq('M13 → Write finishes a half mark', [N.finishMark('3'), N.finishMark('(a'), N.finishMark('ii'), N.finishMark('')].join(' '), '3. (a) ii. ');

/* ---- stored numbers are only known names (NUM-12: the level is always stored) ---- */
eq('C1 a good num is kept, with its level', JSON.stringify(N.cleanNum({ list: 'Labc1', k: 'n', f: ')', at: 5 })), '{"list":"Labc1","k":"n","f":")","at":5,"lv":0}');
eq('C2 unknown kind, bad list id, script in a name', [N.cleanNum({ list: 'L1', k: 'z' }), N.cleanNum({ list: '<b>', k: 'n' }), N.cleanNum({ list: 'L1"><img', k: 'n' }), N.cleanNum('1.')].map(String).join(' '), 'null null null null');
eq('C3 a bad form or start falls back', JSON.stringify(N.cleanNum({ list: 'L1', k: 'a', f: ']', at: -4 })), '{"list":"L1","k":"a","f":".","at":1,"lv":0}');

/* ---- lists on a page (NUM-07, NUM-09, NUM-06) ---- */
const page = steps => {
  const doc = { nextId: 100, blocks: {}, order: [] };
  steps.forEach(([id, y, num, extra], i) => {
    doc.blocks[id] = { id, x: 68, y, row: [{ id: 'n' + (50 + i), type: 'char', v: 'a', mode: 'math' }], ...(num ? { num } : {}), ...(extra || {}) };
    doc.order.push(id);
  });
  return doc;
};
const A = { list: 'LA', k: 'n', f: '.', at: 1, lv: 0 }, B = { list: 'LB', k: 'a', f: '()', at: 1, lv: 0 };
const labs = (doc, extra) => [...N.labels(doc, extra).entries()].map(([id, t]) => id + ' ' + t).join(', ');
{
  const d = page([['b1', 96, A], ['b2', 128, A], ['b3', 160, A], ['b4', 192, A]]);
  eq('L1 numbers come from the order on the page', labs(d), 'b1 1., b2 2., b3 3., b4 4.');
  const del = page([['b1', 96, A], ['b3', 160, A], ['b4', 192, A]]);
  eq('L2 deleting 2. renumbers the rest (NUM-07)', labs(del), 'b1 1., b3 2., b4 3.');
  const mv = page([['b1', 96, A], ['b2', 128, A], ['b3', 64 + 0, A], ['b4', 192, A]]);
  mv.blocks.b3.y = 80;
  eq('L3 moving step 3 above step 1 renumbers them all (NUM-09)', labs(mv), 'b3 1., b1 2., b2 3., b4 4.');
  const two = page([['b1', 96, A], ['b2', 128, A], ['b5', 160, B], ['b6', 192, B]]);
  eq('L4 two lists on a page count apart', labs(two), 'b1 1., b2 2., b5 (a), b6 (b)');
  const at5 = page([['b1', 96, { ...A, at: 5 }], ['b2', 128, A]]);
  eq('L5 a list started at 5 goes on 6 (NUM-10)', labs(at5), 'b1 5., b2 6.');
  const wrapped = page([['b1', 96, A], ['w1', 128, null, { cont: true }], ['w2', 160, null, { cont: true }], ['b2', 192, A]]);
  eq('L6 a wrapped step shows one number, and the next is 2. (NUM-06)', labs(wrapped), 'b1 1., b2 2.');
  eq('L7 the step waiting for its first character is counted', labs(page([['b1', 96, A]]), { id: '@pend', x: 68, y: 128, num: A }), 'b1 1., @pend 2.');
  eq('L8 the wrapped lines of a step', N.wrapsOf(wrapped, 'b1').join(' '), 'w1 w2');
  eq('L9 a wrapped line belongs to its step', [N.stepOf(wrapped, 'w2'), N.stepOf(wrapped, 'b2'), N.stepOf(page([['p', 96]]), 'p')].join(' '), 'b1 b2 ');
}

/* ---- a typed mark: joins the list above when it is its next number, else starts its own (NUM-10) ---- */
{
  const d = page([['b1', 96, A], ['b2', 128, A], ['p', 160]]);
  eq('J1 3. under 1. 2. joins that list', (N.joinable(d, { k: 'n', f: '.', at: 3 }, 224) || {}).list, 'LA');
  eq('J2 5. under 1. 2. starts its own', String(N.joinable(d, { k: 'n', f: '.', at: 5 }, 224)), 'null');
  eq('J3 3) under 1. 2. starts its own (another style)', String(N.joinable(d, { k: 'n', f: ')', at: 3 }, 224)), 'null');
  eq('J4 3. above the list does not join it', String(N.joinable(d, { k: 'n', f: '.', at: 3 }, 64)), 'null');
  const p = N.remark(page([['b1', 96, A], ['b2', 128, A], ['b3', 160, A]]), 'b2', { list: 'LN', k: 'n', f: '.', at: 5, lv: 0 });
  eq('J5 5. over 2. of 1. 2. 3.: that step and the ones after it move to the new list', Object.keys(p).join(' '), 'b2 b3');
  eq('J6 the note on a line nearest the margin', [N.stepOnLine(d, 96), N.stepOnLine(d, 160), N.stepOnLine(d, 192)].map(String).join(' '), 'b1 p null');
}

/* ---- the loop's next line (NUM-04, NUM-08) ---- */
{
  const d = page([['b1', 96, A], ['b2', 128, A]]);
  const freeAt = y => y;                                     /* nothing in the way */
  eq('P1 under the last step: the next line', JSON.stringify(N.loopLine(d, 'b2', 160, freeAt)), '{"y":160,"insert":false}');
  const busy = y => (y === 128 ? 160 : y);                   /* step 2 is in the way under step 1 */
  eq('P2 under step 1 with step 2 below: a line is inserted (NUM-08)', JSON.stringify(N.loopLine(d, 'b1', 128, busy)), '{"y":128,"insert":true}');
  const d2 = page([['b1', 96, A], ['x', 128]]);
  const rough = y => (y === 128 ? 160 : y);
  eq('P3 other writing under the last step: the next free line', JSON.stringify(N.loopLine(d2, 'b1', 128, rough)), '{"y":160,"insert":false}');
}

/* ---- the editor: the waiting number goes onto the note written, in the same undo step (NUM-03) ---- */
{
  const e = fresh();
  e.setNum({ list: 'L9', k: 'n', f: '.', at: 1 });
  e.setCursor(freeCursor(68, 96)); keys(e, '2 x');
  const b = e.ed.doc.blocks[e.ed.doc.order[0]];
  eq('E1 the note written takes the waiting number', JSON.stringify(b.num), '{"list":"L9","k":"n","f":".","at":1,"lv":0}');
  e.setNum(null);
  e.setCursor(freeCursor(68, 160)); keys(e, 'y');
  const c = e.ed.doc.blocks[e.ed.doc.order[1]];
  check('E2 with no number waiting, a new note has none', c.num === undefined);
  e.undo(); e.undo();
  check('E3a the first character made the note with its number', e.ed.doc.order.length === 1 && !!e.ed.doc.blocks[e.ed.doc.order[0]].num);
  e.undo();
  eq('E3 one undo takes back that note and its number together', e.ed.doc.order.length, 0);
  e.setCursor(freeCursor(68, 96)); keys(e, 'z');
  const id = e.ed.doc.order[0];
  check('E4 setNums numbers a note, one undo step', e.setNums({ [id]: { list: 'L2', k: 'i', f: '()', at: 1 } }) && e.ed.doc.blocks[id].num.k === 'i');
  check('E5 setNums with nothing new is no step', !e.setNums({ [id]: { list: 'L2', k: 'i', f: '()', at: 1 } }));
  check('E6 setNums null takes the number off', e.setNums({ [id]: null }) && e.ed.doc.blocks[id].num === undefined);
  e.undo();
  check('E7 undo puts it back', e.ed.doc.blocks[id].num && e.ed.doc.blocks[id].num.list === 'L2');
  check('E8 a bad num is not set', !e.setNums({ [id]: { list: 'x', k: 'n' } }));
  check('E9 a numbered page is a valid document', validateDoc(e.ed.doc).length === 0);
}
/* ---- a wrapped line never takes a number; loading keeps num (NUM-06, NUM-12) ---- */
{
  const e = fresh();
  e.setCursor(freeCursor(68, 96)); keys(e, 'a b c space d e f');
  const id = e.ed.doc.order[0];
  e.setNums({ [id]: { list: 'L3', k: 'n', f: '.', at: 1 } });
  e.splitBlock(id, 4, 68, 128, null);
  const w = e.ed.doc.blocks[e.ed.doc.order[1]];
  check('N1 the wrapped line has no number of its own', w.cont === true && w.num === undefined);
  const r = repairRecord({ nextId: 'bad', blocks: e.ed.doc.blocks, order: e.ed.doc.order });
  check('N2 a repaired page keeps its numbers', r && r.doc.blocks[id].num && r.doc.blocks[id].num.list === 'L3');
}
finish();
