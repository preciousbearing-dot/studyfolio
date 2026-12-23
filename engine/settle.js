/* Keeping writing apart (spec NOTE-02..04, EDGE-25). Pure rules over drawn boxes, so they can be tested without a screen.
   Boxes come from the renderer in page units: { l, r, t, b } per note id.

   Push-down: when a note grows (typing, a taller structure, wrapping) or is dropped onto writing, any note it now shares ink
   with is moved down by the exact number of whole lines needed, and everything below that note's line moves with it, so the
   page below keeps its layout. Notes beside the pushed one on its own line, and notes above it, stay where they are.
   A push past the page's foot is made: the page grows by the lines it needs (0.7.8). Only past PAGE_MAX is it refused. */
import { TOP, ROW, PAGE_MAX } from './blocks.js';
import { freeCursor } from './doc.js';

export const TOL = 3;          /* boxes may touch or share a hairline (a descender, a highlight's edge) without counting */
export const GAP = 16;         /* a new note starts at least this far after the note before it on its line (NOTE-03) */
export const PAD = 6;          /* a tap this close to a note's box is a tap on the note (NOTE-02) */
/* the lowest line a note can be pushed to: the page grows to make room (PAGE-08, D-10), up to its ceiling */
export const LAST = PAGE_MAX - ROW;

const shares = (p, q) => Math.min(p.r, q.r) - Math.max(p.l, q.l) > TOL && Math.min(p.b, q.b) - Math.max(p.t, q.t) > TOL;

/* doc, boxes (id -> box), sources (ids that grew or were placed) -> { dy: { id: pixels down }, blocked, rounds } */
export function pushPlan(doc, boxes, sources, opts = {}) {
  const last = opts.last ?? LAST, over = opts.over || (() => false);      /* over(a, b): these two may lie across each other (drawn by finger, DRAW-07) */
  const dy = {}, live = new Set(sources.filter(id => doc.blocks[id] && boxes[id]));
  const y = id => doc.blocks[id].y + (dy[id] || 0);
  const bx = id => { const b = boxes[id], d = dy[id] || 0; return { l: b.l, r: b.r, t: b.t + d, b: b.b + d }; };
  const ids = doc.order.filter(id => boxes[id]);
  const src = new Set(live);
  const order = new Map(ids.map((id, i) => [id, i]));
  let tall = 0; for (const id of ids) tall = Math.max(tall, boxes[id].b - boxes[id].t);
  let rounds = 0;
  for (; rounds < 200; rounds++) {
    let pair = null;
    /* the notes by where their tops are now, so each note is checked only against the few near it in height, not the whole
       page (a page of 500 notes, spec PERF-03); among those, the first in the page's order is taken, as a plain scan would */
    const tops = ids.map(id => [boxes[id].t + (dy[id] || 0), id]).sort((p, q) => p[0] - q[0]);
    for (const a of live) {
      const A = boxes[a], da = dy[a] || 0, sa = src.has(a), at = A.t + da, ab = A.b + da;
      let lo = 0, hi = tops.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (tops[m][0] < at - tall) lo = m + 1; else hi = m; }
      let best = null;
      for (let i = lo; i < tops.length && tops[i][0] < ab; i++) {
        const q = tops[i][1]; if (q === a || (best !== null && order.get(q) > order.get(best))) continue;
        /* writing that already overlapped before (an old page) is left for the page check (EDGE-28), not pushed here. Two
           notes moved by the same amount, neither of them new, share ink now only if they did before */
        const dq = dy[q] || 0, sq = src.has(q);
        if (dq === da && !sa && !sq) continue;
        const Q = boxes[q];
        if (Math.min(A.r, Q.r) - Math.max(A.l, Q.l) > TOL && Math.min(ab, Q.b + dq) - Math.max(at, Q.t + dq) > TOL && (sa || sq || !shares(A, Q)) && !over(a, q)) best = q;
      }
      if (best !== null) { pair = [a, best]; break; }
    }
    if (!pair) break;
    const [a, q] = pair;
    /* the upper note stays, the lower goes down; on the same line, the note that was there before goes down */
    let up, low;
    if (y(a) < y(q)) { up = a; low = q; }
    else if (y(q) < y(a)) { up = q; low = a; }
    else if (src.has(a) && !src.has(q)) { up = a; low = q; }
    else if (src.has(q) && !src.has(a)) { up = q; low = a; }
    else { up = bx(a).l <= bx(q).l ? a : q; low = up === a ? q : a; }
    const need = bx(up).b - bx(low).t - TOL;
    const n = Math.max(1, Math.ceil(need / ROW)) * ROW;
    const ly = y(low);
    for (const id of ids) if (id === low || (id !== up && y(id) > ly)) { dy[id] = (dy[id] || 0) + n; live.add(id); }
  }
  for (const id of Object.keys(dy)) if (y(id) > last) return { dy: {}, blocked: true, rounds };
  return { dy, blocked: false, rounds };
}
/* A whole page laid out again (its size or font changed, spec TYPE-07): notes keep their lines and their order down the page,
   and each line moves down, by whole lines, just as far as it must to clear the lines above it (as moved). Lines never move
   up, and no line moves past one that was below it. Line by line, so a page of 40 notes is spread once, not pushed note by
   note (a push moves everything below the note it moves, so pushing a full page pair by pair runs away).
   doc, boxes (id -> box) -> { dy: { id: pixels down }, blocked } */
export function spreadPlan(doc, boxes, opts = {}) {
  const last = opts.last ?? LAST, first = opts.first || new Set(), over = opts.over || (() => false);
  const ids = doc.order.filter(id => boxes[id] && doc.blocks[id]);
  const lines = [...new Set(ids.map(id => doc.blocks[id].y))].sort((a, b) => a - b);
  const dy = {}, placed = [];
  const at = (id, d) => { const a = boxes[id]; return { l: a.l, r: a.r, t: a.t + d, b: a.b + d }; };
  let base = 0;
  for (const y of lines) {
    /* on a line, what was just written there (a wrapped line, opts.first) keeps its place and the note that was there
       before goes down, as with a push (NOTE-04); then left to right */
    const here = ids.filter(id => doc.blocks[id].y === y)
      .sort((a, b) => (first.has(b) - first.has(a)) || doc.blocks[a].x - doc.blocks[b].x);
    let low = base;
    for (const id of here) {
      let d = base;
      for (let guard = 0; guard < 400; guard++) {
        let need = 0; const ab = at(id, d);
        for (const p of placed) { const qb = at(p, dy[p] || 0); if (shares(ab, qb) && !over(id, p)) need = Math.max(need, qb.b - ab.t - TOL); }
        if (!need) break;
        d += Math.max(1, Math.ceil(need / ROW)) * ROW;
      }
      if (d) dy[id] = d;
      placed.push(id); low = Math.max(low, d);
    }
    base = low;                       /* a line that had to go further takes the lines below with it */
  }
  for (const id of Object.keys(dy)) if (doc.blocks[id].y + dy[id] > last) return { dy: {}, blocked: true };
  return { dy, blocked: false };
}
/* the push, folded into the step that caused it (one Undo puts the growth and the push back together) */
export function applyPush(ed, plan) {
  if (!plan || plan.blocked || !Object.keys(plan.dy).length) return false;
  return ed.amend(doc => {
    const blocks = { ...doc.blocks };
    for (const [id, d] of Object.entries(plan.dy)) if (blocks[id] && d) blocks[id] = { ...blocks[id], y: blocks[id].y + d };
    return { ...doc, blocks };
  });
}

/* ---- a tap on the page (NOTE-02, NOTE-03) ----
   x, y in page units. Returns { enter: id, end?, start?, x? } to put the cursor in a note (at its end, its start, or
   nearest x), or { x, y } for a new note on empty paper (x is the note's left edge; its text starts 4 further in). */
export const MIN_X = 68, WRITE_R = 586;
export const rowTop = y => y < TOP ? Math.max(4, Math.min(TOP - 32, Math.round((y - 12) / 16) * 16)) : Math.min(LAST, TOP + Math.floor((y - TOP) / ROW) * ROW);
const freeX = x => Math.max(MIN_X, Math.min(WRITE_R - 24, Math.round(x - 4)));
export function tapPlace(doc, boxes, x, y) {
  const ids = doc.order.filter(id => boxes[id]);
  /* on a note, or within PAD of its box: into it */
  let best = null, bd = Infinity;
  for (const id of ids) {
    const b = boxes[id];
    if (x >= b.l - PAD && x <= b.r + PAD && y >= b.t - PAD && y <= b.b + PAD) {
      const d = Math.max(0, b.l - x, x - b.r) + Math.max(0, b.t - y, y - b.b);
      if (d < bd) { bd = d; best = id; }
    }
  }
  if (best) return { enter: best, x };
  const top = rowTop(y), band = [top, top + ROW];
  const onLine = id => { const b = boxes[id]; return Math.min(b.b, band[1]) - Math.max(b.t, band[0]) > ROW / 3; };
  const line = ids.filter(onLine);
  /* the gap right after a note on this line: it continues that note */
  for (const id of line) { const b = boxes[id]; if (x > b.r && x < b.r + GAP) return { enter: id, end: true }; }
  let nx = freeX(x);
  /* never on or just after a note: at least GAP after its end */
  for (const id of line) { const b = boxes[id]; if (nx < b.r + GAP && nx + 4 > b.l - PAD) nx = Math.round(b.r + GAP); }
  /* too close before a note to write a character: into that note, at its start */
  for (const id of line) { const b = boxes[id]; if (b.l >= nx && b.l - nx < 24) return { enter: id, start: true }; }
  if (nx > WRITE_R - 24) {           /* no room left on the line: the nearest note before it continues */
    const prev = line.filter(id => boxes[id].r <= x).sort((a, b) => boxes[b].r - boxes[a].r)[0];
    if (prev) return { enter: prev, end: true };
    nx = WRITE_R - 24;
  }
  return { x: nx, y: top };
}
export const freeAt = p => freeCursor(p.x, p.y);
