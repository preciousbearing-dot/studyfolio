/* S2 part 1: push-down (spec NOTE-04, EDGE-25) and where a tap starts or enters writing (NOTE-02, NOTE-03), on drawn
   boxes given in page units, so the rules are checked without a screen. */
import { fresh, keys, check, eq, finish } from './dsl.mjs';
import { pushPlan, applyPush, tapPlace, GAP } from '../../engine/settle.js';
import { freeCursor } from '../../engine/doc.js';

const at = (e, x, y) => e.setCursor(freeCursor(x, y));
/* a page: notes of one character each at (x, line); boxes are 30 wide and one line (28) high unless given */
function page(spec) {
  const e = fresh();
  for (const [x, line] of spec) { at(e, x, 96 + 32 * (line - 1)); keys(e, '1'); }
  return e;
}
const boxesOf = (doc, over = {}) => Object.fromEntries(doc.order.map(id => {
  const b = doc.blocks[id], o = over[id] || {};
  return [id, { l: b.x, r: b.x + (o.w ?? 30), t: b.y + (o.up ? -o.up : 2), b: b.y + 2 + (o.h ?? 28) }];
}));
const overlapping = (doc, boxes) => {
  const out = [];
  for (const a of doc.order) for (const b of doc.order) if (a < b) {
    const p = boxes[a], q = boxes[b];
    if (Math.min(p.r, q.r) - Math.max(p.l, q.l) > 2 && Math.min(p.b, q.b) - Math.max(p.t, q.t) > 2) out.push(a + '/' + b);
  }
  return out;
};
const shifted = (boxes, dy) => Object.fromEntries(Object.entries(boxes).map(([id, b]) => [id, { ...b, t: b.t + (dy[id] || 0), b: b.b + (dy[id] || 0) }]));

/* ---- a note growing down into the line below ---- */
{
  const e = page([[100, 5], [100, 6], [420, 6], [420, 9], [100, 2]]);
  const [A, B, C, D, U] = e.ed.doc.order;
  const bx = boxesOf(e.ed.doc, { [A]: { h: 58 } });          /* A is a stacked fraction now: two lines tall */
  const plan = pushPlan(e.ed.doc, bx, [A]);
  eq('P1 the note under it goes down one line', plan.dy[B], 32);
  eq('P2 everything below moves with it', plan.dy[D], 32);
  check('P3 the note beside it on its line, the note above, and the growing note stay', !plan.dy[C] && !plan.dy[U] && !plan.dy[A]);
  check('P4 nothing overlaps afterwards', overlapping(e.ed.doc, shifted(bx, plan.dy)).length === 0);
  const before = JSON.stringify(e.ed.doc);
  check('P5 the push is one step folded into the last one', applyPush(e, plan));
  eq('P6 the note under it is on line 7', e.ed.doc.blocks[B].y, 96 + 32 * 6);
  e.undo();
  eq('P7 one undo puts the growing note and the pushed ones back', JSON.stringify(e.ed.doc.blocks[B]) + JSON.stringify(e.ed.doc.blocks[D]), JSON.stringify(JSON.parse(before).blocks[B]) + JSON.stringify(JSON.parse(before).blocks[D]));
}
/* exact number of lines: a note three lines tall pushes the next line's note down two lines, not more */
{
  const e = page([[100, 5], [120, 6]]); const [A, B] = e.ed.doc.order;
  const plan = pushPlan(e.ed.doc, boxesOf(e.ed.doc, { [A]: { h: 90 } }), [A]);
  eq('P8 a note three lines tall pushes the next line by two lines', plan.dy[B], 64);
}
/* side by side: notes that only touch, or sit on neighbouring lines without sharing ink, do not move */
{
  const e = page([[100, 5], [130, 5], [100, 6]]); const [A, B, C] = e.ed.doc.order;
  const plan = pushPlan(e.ed.doc, boxesOf(e.ed.doc), [A]);
  check('P9 touching boxes and the next line do not count as overlap', Object.keys(plan.dy).length === 0 && !plan.blocked);
}
/* growing upwards into the note above: the growing note goes down (with what is below it), never the one above */
{
  const e = page([[100, 4], [100, 5], [100, 7]]); const [U, A, L] = e.ed.doc.order;
  const plan = pushPlan(e.ed.doc, boxesOf(e.ed.doc, { [A]: { up: 20 } }), [A]);
  check('P10 a note growing up into the one above moves down itself, with what is below it', !plan.dy[U] && plan.dy[A] === 32 && plan.dy[L] === 32, JSON.stringify(plan.dy));
}
/* a note dropped onto another on the same line: the one under it goes down */
{
  const e = page([[200, 6], [200, 8], [205, 12]]); const [B, E, M] = e.ed.doc.order;
  e.moveBlock(M, 205, 96 + 32 * 5);
  const plan = pushPlan(e.ed.doc, boxesOf(e.ed.doc), [M]);
  check('P11 a dropped note pushes the writing it lands on down, with what is below it', plan.dy[B] === 32 && plan.dy[E] === 32 && !plan.dy[M], JSON.stringify(plan.dy));
}
/* EDGE-25: a chain of 20 notes, one per line, under a growing note: one push, each moves once, by the same amount */
{
  const spec = [[100, 5]]; for (let i = 0; i < 20; i++) spec.push([100, 6 + i]);
  const e = page(spec); const [A, ...chain] = e.ed.doc.order;
  const bx = boxesOf(e.ed.doc, { [A]: { h: 58 } });
  const plan = pushPlan(e.ed.doc, bx, [A]);
  const amounts = new Set(chain.map(id => plan.dy[id]));
  check('EDGE-25 a chain of 20 moves together by one line', amounts.size === 1 && amounts.has(32), JSON.stringify([...amounts]));
  check('EDGE-25 ... each note moves once (one round)', plan.rounds === 1, plan.rounds);
  check('EDGE-25 ... and nothing overlaps', overlapping(e.ed.doc, shifted(bx, plan.dy)).length === 0);
}
/* the foot of the page: a push that goes past the last line makes room, the page grows (PAGE-08, 0.7.8) */
{
  const e = page([[100, 40], [100, 41]]); const [A, B] = e.ed.doc.order;
  const plan = pushPlan(e.ed.doc, boxesOf(e.ed.doc, { [A]: { h: 58 } }), [A]);
  check('P12 a push past the last line is done: the page grows by a line', !plan.blocked && plan.dy[B] === 32);
}

/* ---- where a tap goes (NOTE-02, NOTE-03) ---- */
{
  const e = page([[200, 5]]); const [A] = e.ed.doc.order; const bx = boxesOf(e.ed.doc); const b = bx[A], mid = (b.t + b.b) / 2;
  const y5 = 96 + 32 * 4;
  eq('T1 6 units above a note enters it', tapPlace(e.ed.doc, bx, (b.l + b.r) / 2, b.t - 5).enter, A);
  eq('T2 6 units left of a note enters it', tapPlace(e.ed.doc, bx, b.l - 5, mid).enter, A);
  const g = tapPlace(e.ed.doc, bx, b.r + 12, mid);
  check('T3 the gap right after a note, on its line, continues it at its end', g.enter === A && g.end === true, JSON.stringify(g));
  const n = tapPlace(e.ed.doc, bx, b.r + 19, mid);
  check('T4 further right, a new note starts at least 16 after it', !n.enter && n.x >= b.r + GAP && n.y === y5, JSON.stringify(n));
  const f = tapPlace(e.ed.doc, bx, b.r + 120, mid);
  check('T5 far away, the new note starts under the finger', !f.enter && Math.abs(f.x - (b.r + 116)) < 1, JSON.stringify(f));
  const o = tapPlace(e.ed.doc, bx, 300, 96 + 32 * 9 + 10);
  check('T6 empty paper elsewhere starts a note there', !o.enter && o.y === 96 + 32 * 9, JSON.stringify(o));
  const l = tapPlace(e.ed.doc, bx, b.l - 14, mid);
  check('T7 just left of a note (no room for a character) enters it at its start', l.enter === A && l.start === true, JSON.stringify(l));
}
/* ---- spreadPlan: a whole page laid out again after its size changed (TYPE-07) ---- */
{
  const { spreadPlan } = await import('../../engine/settle.js');
  /* 10 lines of 4 notes, each box 39 tall (size 28): every line overlaps the one below by 7 */
  const blocks = {}, order = [], bx = {};
  for (let line = 0; line < 10; line++) for (let col = 0; col < 4; col++) {
    const id = `s${line}_${col}`, y = 128 + 32 * line, x = 68 + 74 * col;
    blocks[id] = { id, x, y, row: [] }; order.push(id); bx[id] = { l: x, r: x + 70, t: y + 2, b: y + 41 };
  }
  const doc = { nextId: 1, blocks, order }, plan = spreadPlan(doc, bx);
  const mv = id => ({ ...bx[id], t: bx[id].t + (plan.dy[id] || 0), b: bx[id].b + (plan.dy[id] || 0) });
  const clash = order.some((a, i) => order.slice(i + 1).some(b => Math.min(mv(a).r, mv(b).r) - Math.max(mv(a).l, mv(b).l) > 3 && Math.min(mv(a).b, mv(b).b) - Math.max(mv(a).t, mv(b).t) > 3));
  check('S1 a page whose every line overlaps the next is spread with no overlap', !plan.blocked && !clash);
  check('S2 each line keeps its notes together and moves by whole lines', [...Array(10).keys()].every(l => new Set([0, 1, 2, 3].map(c => plan.dy[`s${l}_${c}`] || 0)).size === 1 && (plan.dy[`s${l}_0`] || 0) % 32 === 0));
  eq('S3 one line apart becomes two: the last line moves down 9 lines', plan.dy.s9_0, 9 * 32);
  check('S4 the first line stays', !plan.dy.s0_0);
  const loose = spreadPlan(doc, Object.fromEntries(order.map(id => [id, { ...bx[id], b: bx[id].t + 26 }])));
  check('S5 lines that do not touch do not move', !Object.keys(loose.dy).length);
  /* a wrapped line put on a line that already has writing at its x: that writing goes down a line, and so does the rest */
  const b2 = { ...bx, w1: { l: 68, r: 120, t: 130, b: 169 } }, d2 = { nextId: 1, blocks: { ...blocks, w1: { id: 'w1', x: 68, y: 128, row: [] } }, order: [...order, 'w1'] };
  const p2 = spreadPlan(d2, Object.fromEntries(Object.entries(b2).map(([k, v]) => [k, { ...v, b: v.t + 26 }])), { first: new Set(['w1']) });
  check('S6 a wrapped line keeps its place; the note there before goes down a line', !p2.dy.w1 && p2.dy.s0_0 === 32);
  check('S7 ... the notes beside it on its line stay, the lines below go down with it', !p2.dy.s0_1 && p2.dy.s1_0 === 32 && p2.dy.s1_3 === 32);
}
finish();
