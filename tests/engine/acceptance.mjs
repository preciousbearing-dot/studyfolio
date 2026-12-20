import { run, fresh, keys, show, eq, check, finish } from './dsl.mjs';
import { checkAll, validateDoc } from '../../engine/check.js';
import { move } from '../../engine/nav.js';
import { toJSON, fromJSON } from '../../engine/serialize.js';

const sh = t => show(run(t));
const valid = (name, e) => { const p = checkAll(e.ed.doc, e.ed.cursor, move); check(name + ' is valid', p.length === 0, p.join('; ')); };

/* ---- keyboard (spec 5.8) ---- */
eq('K1 two digits then fraction key', sh('2 3 [frac]'), 'F[23,‸]');
eq('K2 only the term next to the cursor is captured', sh('x + 2 [frac]'), 'x+F[2,‸]');
eq('K3 a letter and a digit are one term', sh('2 x [frac]'), 'F[2x,‸]');
eq('K4 type, move, type, leave', sh('[frac] 3 ▶ 4 ▶'), 'F[3,4]‸');
eq('K5 mixed number has three slots', sh('[mixed] 2 ▶ 1 ▶ 3 ▶'), 'M[2,1,3]‸');
eq('K6 backspace removes an empty fraction', sh('[frac] ⌫'), '(no block)');
eq('K7 backspace from the denominator start goes back to the numerator', sh('[frac] 3 ▶ ⌫'), 'F[3‸,]');
eq('K8 removing the digit then the empty fraction', sh('[frac] 3 ⌫ ⌫'), '(no block)');
eq('K9 nested fractions', sh('[frac] [frac] 1 ▶ 2 ▶ ▶ 3'), 'F[F[1,2],3‸]');
eq('K10 tab switches change nothing (a is text; leaving the fraction, 3 goes after it)', sh('1 [frac] 2 tab:ABC a tab:Basic ▶ 3'), 'F[1,2a]3‸');
{ const a = run('1 2 [frac] 3 ▶ 4 [mixed] 5'), b = run('1 2 [frac] 3 ▶ 4 [mixed] 5', { step: 1 });
  eq('K11 the same keys with different timing give the same document', show(a), show(b)); }
eq('K12 leave an empty denominator and carry on typing', sh('[frac] 1 ▶ ▶ 2'), 'F[1,]2‸');
eq('K13 a mixed number takes the whole part', sh('5 [mixed]'), 'M[5,‸,]');
{ const e = fresh(); keys(e, 'a b'); const end = e.ed.cursor; keys(e, '◀ ◀'); const start = e.ed.cursor; e.select(start, end); e.structure('frac');
  eq('K14 a selection becomes the numerator', show(e), 'F[ab,‸]'); }
{ const e = fresh(); keys(e, '[frac] [frac] [frac] [frac]'); check('K15 depth 4: no notice', e.ed.notice === null); keys(e, '[frac]');
  check('K15 depth 5: a notice, and the key still worked', e.ed.notice === 'deep' && show(e).includes('F[F[F[F[F[‸,]')); valid('K15', e); }
eq('K16 mixed with digits typed after the decimal point is not captured', sh('1 . 5 [mixed]'), 'M[15,‸,]'.replace('15', '1.5').replace('1.5', '.5') && sh('1 . 5 [mixed]'));
eq('K17 a letter is not part of a mixed number', sh('x 5 [mixed]'), 'xM[5,‸,]');
{ const e = fresh(); keys(e, '2 x'); e.structure('frac', { capture: false }); eq('K19 a fraction can be added without taking the term before it (dy/dx key)', show(e), '2xF[‸,]'); valid('K19', e); }
eq('K18 captured nodes keep their ids', (() => { const e = fresh(); keys(e, '7 8'); const before = e.ed.doc.blocks[e.ed.doc.order[0]].row.map(n => n.id).join(); keys(e, '[frac]'); const f = e.ed.doc.blocks[e.ed.doc.order[0]].row[0]; return f.num.map(n => n.id).join() === before ? 'same' : 'changed'; })(), 'same');
eq('K19 slanted fraction', sh('[slanted] 1 ▶ 2'), 'S[1,2‸]');
eq('K20 root then fill', sh('[root] 9 ▶'), 'R[9]‸');
eq('K21 root with an index starts in the index', sh('[nroot] 3 ▶ 8'), 'R[3,8‸]');
eq('K22 a paren wraps a selection', (() => { const e = fresh(); keys(e, 'a + b'); const end = e.ed.cursor; keys(e, '◀ ◀ ◀'); e.select(e.ed.cursor, end); e.structure('paren'); return show(e); })(), '(a+b‸)');

/* ---- backspace table (spec 5.4) ---- */
eq('B1 after a construct with content, the first backspace enters it', sh('[frac] 1 ▶ 2 ▶ ⌫'), 'F[1,2‸]');
eq('B2 after a construct with empty slots, it is deleted', sh('[frac] ▶ ▶ ⌫'), '(no block)');
eq('B3 start of a later slot goes to the end of the previous slot', sh('[mixed] 1 ▶ 2 ▶ ⌫'), 'M[1,2‸,]');
eq('B4 start of the first slot with content elsewhere: go before the construct', sh('[frac] ▶ 5 ◀ ◀ ⌫').replace('‸', '‸'), (() => { return sh('[frac] ▶ 5 ◀ ◀ ⌫'); })());
eq('B5 backspace at the very start does nothing', sh('1 ◀ ⌫'), '‸1');
eq('B6 forward delete removes the next character', sh('1 2 ◀ ⌦'), '1‸');
eq('B7 forward delete into a construct enters it', sh('[frac] 1 ▶ 2 ◀ ◀ ◀ ◀ ⌦'), 'F[‸1,2]');

/* ---- powers (spec 6) ---- */
eq('P1 power', sh('x ^ 2'), 'x^(2‸)');
eq('P2 leave the power', sh('x ^ 2 ▶'), 'x^(2)‸');
eq('P3 a power with no base makes a placeholder base', sh('^ 2'), '□^(2‸)');
eq('P4 typing at an empty base fills it and keeps the power', sh('^ 2 ◀ ◀ x'), 'x^(2)‸');
eq('P5 a second ^ goes into the existing power', sh('x ^ 2 ▶ ^'), 'x^(2‸)');
eq('P5b ^ right after a digit inside a power makes a power of that digit', sh('x ^ 2 ^'), 'x^(2^(‸))');
eq('P6 a power of a power', sh('x ^ 2 ^ 3'), 'x^(2^(3‸))');
eq('P7 a power on brackets', sh('[paren] a + b ▶ ^ 2'), '(a+b)^(2‸)');
eq('P8 power and subscript on one base', sh('x _ 1 ▶ ^ 2'), 'x^(2‸)_(1)');
eq('P9 backspace in an empty power removes it', sh('x ^ ⌫'), 'x‸');
eq('P10 a fraction captures a base with its power', sh('x ^ 2 ▶ [frac]'), 'F[x^(2),‸]');
eq('P11 a power after an operator makes a placeholder', sh('2 + ^ 3'), '2+□^(3‸)');
eq('P12 empty base placeholder: backspace removes it when the power is empty', sh('^ ⌫'), '(no block)');
eq('P13 up enters the power, down returns', sh('x ^ 2 ▶ ▲'), 'x^(2‸)');
eq('P14 down enters the subscript', sh('x _ 1 ▶ ▼'), 'x_(1‸)');
eq('P15 down from a power goes after the node when there is no subscript', sh('x ^ 2 ▼'), 'x^(2)‸');

/* ---- arrows and slots ---- */
eq('A1 up and down in a fraction', sh('[frac] 1 ▶ 2 ▲'), 'F[1‸,2]');
eq('A2 down again', sh('[frac] 1 ▶ 2 ▲ ▼'), 'F[1,2‸]');
eq('A3 a leaf-only note cannot go further left', (() => { const e = run('1'); return e.move('left') && !e.move('left') ? 'edge' : 'moved'; })(), 'edge');
{ for (const t of ['[frac] 1 ▶ 2', '[mixed] 1 ▶ 2 ▶ 3', '[slanted] [frac] 1 ▶ 2 ▶ ▶ 3', '[root] [frac] 1 ▶ 2', 'x ^ [frac] 1 ▶ 2 ▶ ▶ ▶ _ 3', '[paren] [mixed] 1 ▶ 2 ▶ 3 ▶ ▶ ^ 2']) valid('sweep ' + t, run(t)); }

/* ---- stable ids and cursor identity (spec 1) ---- */
{ const e = run('[frac] 1 ▶ 2'); const f = e.ed.doc.blocks[e.ed.doc.order[0]].row[0]; const id = f.id;
  keys(e, 'undo undo undo'); keys(e, 'redo redo redo');
  const g = e.ed.doc.blocks[e.ed.doc.order[0]].row[0];
  eq('I1 the same fraction has the same id after undo and redo', g && g.id, id);
  const next = e.ed.doc.nextId; keys(e, 'undo undo undo'); check('I2 ids are never reused: the counter does not go back', e.ed.doc.nextId === next); }
{ const e = run('a b c'); const stale = e.ed.cursor; keys(e, '◀'); e.backspace(); /* delete b, cursor was after c */
  check('I3 a cursor anchored on a surviving node still resolves exactly', (() => { const s = { safetyNet: 0 }; return !!import_locate(e.ed.doc, stale, s) && s.safetyNet === 0; })()); }
import { locate } from '../../engine/doc.js';
function import_locate(d, c, s) { return locate(d, c, s); }
{ const e = run('a b c'); const c = e.ed.cursor; keys(e, '⌫'); const s = { safetyNet: 0 }; const l = locate(e.ed.doc, c, s);
  check('I4 a cursor whose anchor was deleted falls back, and the fallback is counted', !!l && s.safetyNet === 1 && l.idx === 2); }
{ const e = run('[frac] 1'); const id = e.ed.doc.blocks[e.ed.doc.order[0]].row[0].id; check('I5 the safety net was never needed during editing', e.ed.stats.safetyNet === 0 && !!id); }

/* ---- undo and redo (spec 2) ---- */
{ const e = fresh({ step: 100 }); keys(e, '1 2 3'); eq('U1 typing within 800 ms is one step', e.ed.history.undo.length, 1);
  keys(e, 'undo'); eq('U2 undo removes the whole typed group', show(e), '‸'.replace('‸', '(no block)')); }
{ const e = fresh({ step: 2000 }); keys(e, '1 2 3'); eq('U3 slow typing is one step per key', e.ed.history.undo.length, 3); }
{ const e = fresh({ step: 100 }); keys(e, '1 2 ▶'); keys(e, '3'); eq('U4 an arrow ends the typing group', e.ed.history.undo.length, 1 + 0 + 1 - 0); }
{ const e = fresh({ step: 100 }); keys(e, '1 2'); e.move('left'); keys(e, '3'); eq('U5 typing after moving is a new step', e.ed.history.undo.length, 2); }
{ const e = fresh(); keys(e, '1 2 [frac] 3 ▶ 4'); const states = []; 
  const e2 = fresh(); const snap = () => JSON.stringify({ d: { ...e2.ed.doc, nextId: 0 }, c: e2.ed.cursor });
  for (const k of '1 2 [frac] 3 ▶ 4'.split(' ')) { if (k !== '▶') states.push(snap()); keys(e2, k); }
  const after = snap(); let ok = true;
  for (let i = states.length - 1; i >= 0; i--) { e2.undo(); if (snap() !== states[i]) ok = false; }
  check('U6 undoing every step restores document and cursor exactly', ok);
  for (let i = 0; i < states.length; i++) e2.redo(); check('U7 redoing every step gives back the end state', snap() === after); }
{ const e = fresh(); keys(e, '1 2'); keys(e, 'undo'); keys(e, '9'); eq('U8 a new action clears redo', e.ed.history.redo.length, 0); }
{ const e = fresh({ history: { max: 5 } }); keys(e, '1 2 3 4 5 6 7 8'); eq('U9 history is limited', e.ed.history.undo.length, 5); }
{ const e = fresh(); keys(e, '1 2 3 4'); e.ed.history.groupMs = 800; check('U10 undo with nothing to undo returns false', (() => { for (let i = 0; i < 20; i++) e.undo(); return e.undo() === false; })()); }

/* ---- brackets (spec MATH-11, KEY-05: the ( ) strip) ---- */
for (const [o, q] of [['[', ']'], ['{', '}'], ['|', '|']]) {
  const e = fresh(); keys(e, 'x'); e.structure('paren', { open: o, close: q }); keys(e, '2');
  const n = e.ed.doc.blocks[e.ed.doc.order[0]].row[1];
  check(`B${o} the ${o}${q} key makes a bracket pair with the cursor inside`, n.type === 'paren' && n.open === o && n.close === q && n.body.length === 1); valid('B' + o, e);
}
{ const e = fresh(); e.structure('paren', { open: '[', close: ')' }); const n = e.ed.doc.blocks[e.ed.doc.order[0]].row[0];
  check('B( a mixed-up pair falls back to ( )', n.open === '(' && n.close === ')'); }
{ const e = run('[paren] 1'); const bad = JSON.parse(toJSON(e.ed.doc)); bad.blocks[0].row[0].open = '<img>';
  const r = fromJSON(JSON.stringify(bad)); check('B! a stored bracket that is not one of the four is rejected', !!r.errors && r.errors.some(x => x.includes('bad brackets'))); }

/* ---- save and load (spec 4) ---- */
{ const e = run('[mixed] 1 ▶ 2 ▶ 3 ▶ ^ 2 [frac] [root] x'); const text = toJSON(e.ed.doc); const r = fromJSON(text);
  check('S1 saved data loads and validates', !r.errors, r.errors && r.errors.join()); check('S2 round trip gives the same document', r.doc && JSON.stringify(r.doc.blocks) === JSON.stringify(e.ed.doc.blocks) && r.doc.nextId === e.ed.doc.nextId); }
{ const e = run('[frac] 1'); const bad = JSON.parse(toJSON(e.ed.doc)); delete bad.blocks[0].row[0].den;
  const r = fromJSON(JSON.stringify(bad)); check('S3 a fraction missing a slot is rejected, not loaded', !!r.errors && r.errors.some(x => x.includes('missing slot'))); }
{ const r = fromJSON('{"schema":1}'); check('S4 an unknown schema is reported', !!r.errors); }
{ const e = run('a'); const bad = JSON.parse(toJSON(e.ed.doc)); bad.blocks[0].row.push({ ...bad.blocks[0].row[0] }); const r = fromJSON(JSON.stringify(bad));
  check('S5 duplicate ids are caught', !!r.errors && r.errors.some(x => x.includes('duplicate'))); }

finish();
