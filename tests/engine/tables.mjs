/* Working tables (spec tools.md TAB-01..05) and rough sheets in the page list (RGH-07), in the engine. Drawing and taps are
   tested in tests/test_tables.py. */
import { fresh, keys as K, check, eq, finish } from './dsl.mjs';
import { freeCursor, locate, createDoc, isFree } from '../../engine/doc.js';
import { toText, cleanNodes, pasteNodes } from '../../engine/clip.js';
import { validateDoc, checkAll } from '../../engine/check.js';
import { repairRecord } from '../../engine/persist.js';
import { toJSON, fromJSON } from '../../engine/serialize.js';
import { longPlaces } from '../../engine/table.js';
import { move } from '../../engine/nav.js';
import * as PL from '../../engine/pagelist.js';

const keys = (e, s) => { if ('▲▼◀▶'.includes(s)) K(e, s); else for (const ch of s) e.type(ch); };
const first = e => e.ed.doc.blocks[e.ed.doc.order[0]];
const tab = e => first(e).row[0];
const where = e => { const l = locate(e.ed.doc, e.ed.cursor); return !l ? 'free' : l.ref === 'root' ? 'root:' + l.idx : l.ref.slot + ':' + l.idx; };
function start(kind, o) { const e = fresh(); e.setCursor(freeCursor(68, 160)); e.structure(kind, o); return e; }
const fill = (e, list) => list.map(v => { keys(e, v); return e.tableNext(); }).join();

{ /* the ladder: LCM of 12 and 18 */
  const e = start('ladder', { cols: 2 });
  eq('T1 a ladder starts with one empty row, the cursor on its first number', where(e) + '|' + toText(first(e).row), 't001:0|\t\t');
  eq('T2 next box: along the numbers, then what they are divided by, then down', [keys(e, '12') , e.tableNext(), where(e), keys(e, '18'), e.tableNext(), where(e), keys(e, '2'), e.tableNext(), where(e)].filter(x => typeof x === 'string').join(), 'moved,t002:0,moved,t000:0,moved,t011:0');
  fill(e, ['6', '9', '2', '3', '9', '3', '1', '3', '3', '1', '1']);
  eq('T3 it grew a row at a time, nothing in it but what he typed', toText(first(e).row), '2\t12\t18\n2\t6\t9\n3\t3\t9\n3\t1\t3\n\t1\t1');
  eq('T4 on the last row with nothing to divide by, next box is done', e.tableNext(), 'out');
  check('T5 the document is valid and every box can be reached', checkAll(e.ed.doc, e.ed.cursor, move).length === 0, checkAll(e.ed.doc, e.ed.cursor, move));
  const r = fromJSON(toJSON(e.ed.doc)); check('T6 saved and reopened, the same', !r.errors && JSON.stringify(r.doc.blocks) === JSON.stringify(e.ed.doc.blocks));
}
{ /* growing and giving up the empty row (TAB-04) */
  const e = start('ladder', { cols: 1 }); fill(e, ['8', '2']);
  const n = e.ed.history.undo.length, id = first(e).id;
  eq('T7 a second row is there', tab(e).rows, 2);
  check('T8 leaving takes the empty row away, and it leaves no step in Undo', e.trimTables(id) && tab(e).rows === 1 && e.ed.history.undo.length === n - 1);
  check('T9 the cursor still stands somewhere real', validateDoc(e.ed.doc).length === 0 && !!locate(e.ed.doc, e.ed.cursor));
  e.undo(); eq('T10 Undo then takes back what he typed last', toText(first(e).row), '\t8');
  const g = start('grid', { rows: 3, cols: 2 }); check('T11 a plain table keeps the empty rows he asked for', !g.trimTables(first(g).id) && tab(g).rows === 3);
  const h = start('ladder', { cols: 1 }); fill(h, ['8', '2']); keys(h, '4'); h.backspace(); const m = h.ed.history.undo.length;
  h.trimTables(first(h).id); h.undo();
  check('T12 otherwise one Undo brings back the row and what came before it', tab(h).rows === 2 && toText(first(h).row) === '2\t8\n\t4' && h.ed.history.undo.length === m - 1, toText(first(h).row));
}
{ /* a plain table */
  const e = start('grid', { rows: 2, cols: 3 });
  fill(e, ['a', 'b', 'c', 'd', 'e']); eq('T13 along the row, then down', where(e), 't012:0');
  keys(e, 'f'); e.tableNext(); eq('T14 after the last box, a new row', where(e) + ' ' + tab(e).rows, 't020:0 3');
  eq('T15 on the empty new row, done', e.tableNext(), 'out');
  const big = start('grid', { rows: 12, cols: 6 }); eq('T16 twelve by six is the most', tab(big).rows + 'x' + tab(big).cols + ' ' + Object.keys(tab(big)).filter(k => /^t\d/.test(k)).length, '12x6 72');
  for (let i = 0; i < 72; i++) { keys(big, '1'); if (i < 71) big.tableNext(); }
  eq('T17 it does not grow past that', big.tableNext(), 'out');
  const odd = start('grid', { rows: 99, cols: -1 }); eq('T18 a size that cannot be is not made', tab(odd).rows + 'x' + tab(odd).cols, '3x3');
}
{ /* up and down */
  const e = start('grid', { rows: 3, cols: 2 }); fill(e, ['12', '34', '56']); keys(e, '78');
  keys(e, '▲'); eq('T19 ▲ goes to the box above, at the same place along it', where(e), 't001:2');
  keys(e, '▼'); keys(e, '▼'); eq('T20 ▼ goes down', where(e), 't021:0');
  check('T21 ▼ at the foot leaves the table', e.move('down') === false);
  const f = start('longdiv'); keys(f, '7'); f.tableNext(); keys(f, '8'); keys(f, '▲'); eq('T22 long division: ▲ from the dividend is the answer', where(f), 't001:0');
}
{ /* 847 ÷ 7 = 121 */
  const e = start('longdiv');
  eq('T23 a long division starts at the divisor', where(e), 't010:0');
  const seq = [['7', 't011:0'], ['847', 't001:0'], ['1', 't021:0'], ['7', 't031:0'], ['14', 't001:1'], ['2', 't041:0'], ['14', 't051:0'], ['07', 't001:2'], ['1', 't061:0'], ['7', 't071:0'], ['0', 't001:3']];
  const got = seq.map(([v]) => { keys(e, v); e.tableNext(); return where(e); });
  eq('T24 next box: divisor, dividend, answer, product, difference, and back to the answer for its next digit', got.join(), seq.map(s => s[1]).join());
  eq('T25 with no new digit in the answer, it is finished', e.tableNext(), 'out');
  eq('T26 each number under the digits it belongs to', JSON.stringify(longPlaces(tab(e))), '{"at":{"t001":0,"t011":0,"t021":0,"t031":0,"t041":0,"t051":1,"t061":2,"t071":2},"cols":3}');
}
const places = (d, n, q, steps) => { const e = start('longdiv'); keys(e, d); e.tableNext(); keys(e, n); e.tableNext(); keys(e, q); for (const s of steps) { e.tableNext(); keys(e, s); } const p = longPlaces(tab(e)); return p && Object.values(p.at).join(); };
{
  /* 1288 ÷ 56 = 23: 112 under 128, 168 under 288's place, 168, 0 */
  const e = start('longdiv'); keys(e, '56'); e.tableNext(); keys(e, '1288'); e.tableNext();
  for (const v of ['2', '112', '168', '3', '168', '0']) { keys(e, v); e.tableNext(); }
  eq('T27 two digits below: 1288 ÷ 56', Object.values(longPlaces(tab(e)).at).join(), '2,0,0,1,1,3');
  eq('T28 the answer moves along before anything else is written: 5 into 32', places('5', '32', '6', []), '1,0');
  eq('T29 a zero he writes first keeps its own place', places('5', '32', '06', []), '0,0');
  const z = start('longdiv'); keys(z, '12'); z.tableNext(); keys(z, '1236'); z.tableNext();
  for (const v of ['1', '12', '036', '03', '36', '0']) { keys(z, v); z.tableNext(); }
  eq('T30 a zero in the answer with no working of its own: 1236 ÷ 12', Object.values(longPlaces(tab(z)).at).join(), '1,0,0,1,2,3');
  check('T31 algebra has no digit columns; he spaces it himself', places('x', 'xy', 'y', []) === null);
  const s = start('longdiv'); keys(s, '7'); s.tableNext(); keys(s, ' '); keys(s, ' '); eq('T32 spaces in a long division do not collapse', tab(s).t011.length, 2);
  eq('T33 a decimal point takes no column', places('4', '9.2', '2.3', []), '0,0');
}
{ /* read back from a file, pasted, broken */
  const e = start('ladder', { cols: 3 }); fill(e, ['12', '18', '30', '2']);
  const row = first(e).row, c = cleanNodes(JSON.parse(JSON.stringify(row)));
  const p = pasteNodes(createDoc(), freeCursor(68, 160), null, c); check('T34 a copied table is pasted as a table', validateDoc(p.doc).length === 0 && toText(p.doc.blocks[p.doc.order[0]].row) === toText(row));
  const bad = JSON.parse(JSON.stringify(row)); bad[0].kind = 'constructor'; check('T35 a kind that is not ours is refused', cleanNodes(bad) === null);
  const more = JSON.parse(JSON.stringify(row)); more[0].rows = 400; check('T36 so is a size that cannot be', cleanNodes(more) === null);
  const rec = JSON.parse(JSON.stringify(e.ed.doc)); const t = rec.blocks[rec.order[0]].row[0]; delete t.t001; t.t095 = [];
  const r = repairRecord({ v: 1, doc: rec, ...rec }); check('T37 a damaged table is mended or let go, never kept broken', r === null || validateDoc(r.doc).length === 0);
}
{ /* random keys in all three: never broken, and Undo takes everything back */
  let seed = 7; const rnd = n => { seed = Number((BigInt(seed) * 1103515245n + 12345n) % 2147483648n); return Math.floor(seed / 4096) % n; }; let bad = '';
  for (let run = 0; run < 90 && !bad; run++) {
    const e = start(['ladder', 'longdiv', 'grid'][run % 3], { rows: 1 + rnd(4), cols: 1 + rnd(4) });
    for (let i = 0; i < 90 && !bad; i++) {
      const x = rnd(14);
      if (x < 5) e.type('0123456789x.- '[rnd(14)]); else if (x < 9) { if (e.tableNext() === 'out') e.trimTables(e.ed.cursor.block); }
      else if (x === 9) e.structure('frac'); else if (x === 10) e.backspace(); else if (x === 11) e.move(['left', 'right', 'up', 'down'][rnd(4)]); else if (x === 12) e.undo(); else e.redo();
      const p = checkAll(e.ed.doc, e.ed.cursor, move); if (p.length) bad = run + '/' + i + ' ' + p[0];
      for (const id of e.ed.doc.order) for (const n of e.ed.doc.blocks[id].row) if (n.type === 'table' && n.kind === 'longdiv') longPlaces(n);
    }
    while (e.undo()); if (e.ed.doc.order.length) bad = bad || 'undo left something in run ' + run;
  }
  eq('T38 thousands of random keys in tables break nothing', bad, '');
}
{ /* rough sheets go with their page (RGH-07) */
  const doc = t => { const e = fresh(); e.setCursor(freeCursor(68, 160)); keys(e, t); return e.ed.doc; };
  const bk = { pages: [doc('1'), createDoc(), doc('3')], pids: ['0', '1', '2'], dates: ['', '', ''], sheets: { 1: [{ sid: 'r1', paper: 'grid', page: doc('9') }, { sid: 'r2', paper: 'ruled', page: createDoc() }] } };
  check('P1 a page with writing only on its rough paper is a used page', PL.inUse(bk, 1) && PL.roughUsed(bk, '1') && !PL.roughUsed(bk, '0'));
  const at = PL.duplicatePage(bk, 1, 'today'), pid = bk.pids[typeof at === 'number' ? at : 2];
  check('P2 a copy has its own sheets, under names of their own', bk.sheets[pid]?.length === 2 && bk.sheets[pid][0].sid === 'r3' && bk.sheets[pid][0].page !== bk.sheets['1'][0].page && bk.sheets['1'].length === 2, JSON.stringify(Object.keys(bk.sheets)));
  PL.removePage(bk, 1, Date.now()); check('P3 a page in Recently deleted keeps its sheets', bk.sheets['1'].length === 2 && !bk.pids.includes('1'));
  PL.restorePage(bk, '1'); check('P4 restored, both are back', bk.pids.includes('1') && bk.sheets['1'].length === 2);
}
void isFree;
finish();
