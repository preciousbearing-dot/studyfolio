/* Random-sequence tests. Every run is described by its seed and number of steps, so any failure can be replayed exactly:
     node tests/engine/fuzz.mjs 50 2000          fixed seeds 1..50
     node tests/engine/fuzz.mjs --seed 17 2000   one seed
     node tests/engine/fuzz.mjs --replay 17 2000 [stopAtStep]   print every step
     node tests/engine/fuzz.mjs --random 20 2000 new seeds (printed), for nightly runs
   A failure prints the seed, the step, the operations, the document before and after, and a shortened sequence that still fails. */
import { createEditor } from '../../engine/editor.js';
import { checkAll, validateDoc, checkCursor, checkSweep } from '../../engine/check.js';
import { move } from '../../engine/nav.js';
import { freeCursor } from '../../engine/doc.js';
import { fmtRow } from './dsl.mjs';
import * as F from '../../engine/figure.js';

export function rng(seed) { /* mulberry32: fixed algorithm, so seeds mean the same thing everywhere */
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const CH = '0123456789abxyz+-=.,()'.split('');
/* figs: with figures among the notes (FIG-01, TT-09). Off by default, so an old seed still means the same sequence */
export function genOps(seed, n, figs = false) {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)], ops = [];
  for (let i = 0; i < n; i++) {
    if (figs && r() < 0.25) { ops.push(r() < 0.12 ? ['fig', pick(Object.keys(F.KINDS))] : ['figset', Math.floor(r() * 99), Math.floor(r() * 99), pick(['5', '60', 'x', '', 'name', 'unit', 'eq', 'mid', 'height', 'gone', 'size', 'drag']), r(), r()]); continue; }
    if (r() < 0.16) {   /* page-level operations */
      const y = r();
      if (y < 0.55) ops.push(['step', pick(['left', 'right', 'up', 'down'])]);
      else if (y < 0.7) ops.push(['bmove', Math.floor(r() * 99), Math.floor(r() * 300), Math.floor(r() * 1400)]);
      else if (y < 0.85) ops.push(['bdup', Math.floor(r() * 99)]);
      else ops.push(['bdel', Math.floor(r() * 99)]);
      continue;
    }
    const x = r();
    if (x < 0.34) ops.push(['type', pick(CH), r() < 0.1 ? 'text' : 'math']);
    else if (x < 0.36) ops.push(['type', ' ', r() < 0.5 ? 'text' : 'math']);
    else if (x < 0.46) ops.push(['struct', pick(['frac', 'frac', 'slanted', 'mixed', 'root', 'nroot', 'paren'])]);
    else if (x < 0.54) ops.push(['script', pick(['sup', 'sub'])]);
    else if (x < 0.66) ops.push(['bksp']);
    else if (x < 0.69) ops.push(['del']);
    else if (x < 0.89) ops.push(['move', pick(['left', 'right', 'right', 'up', 'down'])]);
    else if (x < 0.94) ops.push(['undo']);
    else if (x < 0.97) ops.push(['redo']);
    else if (x < 0.99) ops.push(['sel', 1 + Math.floor(r() * 3)]);
    else ops.push(['free', Math.floor(r() * 300), 96 + 32 * Math.floor(r() * 8)]);
  }
  return ops;
}
const snap = ed => JSON.stringify({ d: { blocks: ed.ed.doc.order.map(id => ed.ed.doc.blocks[id]), order: ed.ed.doc.order }, c: ed.ed.cursor });
export function applyOp(ed, op) {
  switch (op[0]) {
    case 'type': return ed.type(op[1], op[2]);
    case 'struct': return ed.structure(op[1]);
    case 'script': return ed.script(op[1]);
    case 'bksp': return ed.backspace();
    case 'del': return ed.del();
    case 'move': return ed.move(op[1]);
    case 'step': return ed.step(op[1]);
    case 'bmove': { const o = ed.ed.doc.order; return o.length ? ed.moveBlock(o[op[1] % o.length], op[2], op[3]) : false; }
    case 'bdup': { const o = ed.ed.doc.order; return o.length && o.length < 40 ? ed.duplicateBlock(o[op[1] % o.length]) : false; }
    case 'bdel': { const o = ed.ed.doc.order; return o.length ? ed.deleteBlock(o[op[1] % o.length]) : false; }
    case 'fig': return ed.ed.doc.order.length < 40 && ed.structure('figure', { fig: F.make(op[1]) });
    case 'figset': {
      const all = ed.ed.doc.order.flatMap(id => ed.ed.doc.blocks[id].row.filter(n => n.type === 'figure').map(n => [id, n])); if (!all.length) return false; const [id, n] = all[op[1] % all.length], f = n.fig, ps = F.parts(f), p = ps[op[2] % ps.length]; let g = f;
      switch (op[3]) {
        case 'name': g = F.rename(f, p.id, 'ABKLXYZ'[Math.floor(op[4] * 7)]); break; case 'unit': g = F.setUnit(f, p.id, F.UNITS[Math.floor(op[4] * 5)]); break; case 'eq': g = F.setMark(f, p.id, 'eq', Math.floor(op[4] * 4)); break;
        case 'mid': g = F.addMid(f, p.id); g = g && g.f; break; case 'height': g = F.addHeight(f, p.id); g = g && g.f; break; case 'gone': g = F.remove(f, p.id); break; case 'size': g = F.patch(f, { lines: 4 + Math.floor(op[4] * 20) }); break;
        case 'drag': { const s = F.solve(f); g = p.t === 'pt' && s.pts[p.id] && F.canDrag(f, s, p.id) ? F.drag(f, s, p.id, [s.pts[p.id][0] + op[4] * 4 - 2, s.pts[p.id][1] + op[5] * 4 - 2]) : null; break; }
        default: g = F.setVal(f, p.id, op[3]);
      }
      return !!g && ed.figure(id, n.id, g, op[3] === '5' ? p.id : null);
    }
    case 'undo': return ed.undo();
    case 'redo': return ed.redo();
    case 'sel': { const a = ed.ed.cursor; if (a.free) return false; for (let i = 0; i < op[1]; i++) ed.move('left'); const b = ed.ed.cursor; if (b.free) return false; return ed.select(b, a) ? (ed.ed.cursor = a, true) : false; }
    case 'free': ed.setCursor(freeCursor(op[1], op[2])); return true;
  }
  throw new Error('bad op ' + op);
}
const CHANGING = new Set(['fig', 'type', 'struct', 'script', 'bksp', 'del', 'bmove', 'bdup', 'bdel']);
/* Run a list of operations; return null if all is well, or a description of the first failure. */
export function runOps(ops, { sweepEvery = 10, stopAt = Infinity, onStep } = {}) {
  let t = 0;
  const ed = createEditor({ now: () => (t += 10000), history: { max: 1e9 } });
  const start = snap(ed);
  for (let i = 0; i < ops.length && i < stopAt; i++) {
    const op = ops[i], before = snap(ed), histBefore = ed.ed.history.undo.length;
    let problem = null;
    try { applyOp(ed, op); } catch (e) { return fail(i, ops, op, before, snap(ed), ['exception: ' + e.stack.split('\n').slice(0, 3).join(' | ')]); }
    const probs = validateDoc(ed.ed.doc).concat(checkCursor(ed.ed.doc, ed.ed.cursor));
    if (ed.ed.stats.safetyNet) probs.push('the cursor safety net was needed (' + ed.ed.stats.safetyNet + ')');
    if (!probs.length && (i % sweepEvery === 0)) for (const id of ed.ed.doc.order) probs.push(...checkSweep(ed.ed.doc, id, move));
    if (probs.length) return fail(i, ops, op, before, snap(ed), probs);
    if (onStep) onStep(i, op, ed);
    /* do then undo gives the original; redo gives the result again */
    if (CHANGING.has(op[0]) && ed.ed.history.undo.length > histBefore) {
      const after = snap(ed);
      ed.undo();
      if (snap(ed) !== before) return fail(i, ops, op, before, snap(ed), ['undo did not restore the state before ' + op[0]]);
      ed.redo();
      if (snap(ed) !== after) return fail(i, ops, op, after, snap(ed), ['redo did not restore the state after ' + op[0]]);
    }
  }
  /* unwind everything */
  let guard = 0; while (ed.undo() && guard++ < 1e6);
  const end = JSON.parse(snap(ed)); const s0 = JSON.parse(start);
  if (JSON.stringify(end.d) !== JSON.stringify(s0.d)) return fail(ops.length - 1, ops, ['unwind'], start, snap(ed), ['undoing everything did not return to the empty document']);
  return null;
}
function fail(step, ops, op, before, after, problems) { return { step, op, before, after, problems, category: problems[0].split(' ').slice(0, 3).join(' ') }; }

/* shorten a failing sequence while it keeps failing the same way (delta debugging) */
export function shrink(ops, category, opts) {
  const still = o => { const f = runOps(o, opts); return f && f.category === category; };
  let cur = ops;
  for (let size = Math.floor(cur.length / 2); size >= 1; size = Math.floor(size / 2)) {
    let i = 0;
    while (i < cur.length) {
      const cand = cur.slice(0, i).concat(cur.slice(i + size));
      if (cand.length && still(cand)) cur = cand; else i += size;
    }
    if (size === 1) break;
  }
  return cur;
}
const show = f => { try { const o = JSON.parse(f); return JSON.stringify(o.c) + ' ' + o.d.blocks.map(b => fmtRow(b.row, null, 'root')).join(' | '); } catch (e) { return f; } };
export function report(seed, steps, ops, f) {
  console.log(`FAIL seed=${seed} steps=${steps} at step ${f.step} op=${JSON.stringify(f.op)}`);
  console.log('  problems:', f.problems.join('; '));
  console.log('  before:', show(f.before)); console.log('  after: ', show(f.after));
  const short = shrink(ops.slice(0, f.step + 1), f.category);
  console.log('  shortest failing sequence (' + short.length + ' ops):', JSON.stringify(short));
  console.log(`  replay: node tests/engine/fuzz.mjs --replay ${seed} ${steps} ${f.step + 1}`);
}

const isMain = process.argv[1] && process.argv[1].endsWith('fuzz.mjs');
if (isMain) {
  const a = process.argv.slice(2);
  if (a[0] === '--replay') {
    const seed = +a[1], steps = +a[2], stop = a[3] ? +a[3] : Infinity;
    const ops = genOps(Math.abs(seed), steps, seed < 0);
    const f = runOps(ops, { stopAt: stop, sweepEvery: 1, onStep: (i, op, ed) => { if (i >= stop - 20) console.log(i, JSON.stringify(op), ed.ed.doc.order.map(id => fmtRow(ed.ed.doc.blocks[id].row, null, 'root')).join(' | '), JSON.stringify(ed.ed.cursor)); } });
    if (f) report(seed, steps, ops, f); else console.log('no failure');
  } else {
    let seeds, steps = +(a[1] ?? 2000), list = [];
    if (a[0] === '--seed') { list = [+a[1]]; steps = +(a[2] ?? 2000); }
    else if (a[0] === '--random') { const n = +(a[1] ?? 10); steps = +(a[2] ?? 2000); const base = Date.now() % 1e9; list = Array.from({ length: n }, (_, i) => base + i); console.log('random seeds from', base); }
    else { const n = +(a[0] ?? 50); list = Array.from({ length: n }, (_, i) => i + 1); }
    let bad = 0; const t0 = Date.now();
    for (const s0 of list.concat(list.map(s => -s))) {      /* each seed once without figures and once with them (shown as −seed) */
      const seed = s0, ops = genOps(Math.abs(s0), steps, s0 < 0), f = runOps(ops);
      if (f) { bad++; report(seed, steps, ops, f); } else if (list.length <= 10) console.log(`ok   seed ${seed} (${steps} steps)`);
    }
    console.log(bad ? `FAILED ${bad} of ${list.length} seeds` : `ALL PASSED ${list.length} seeds, with and without figures, x ${steps} steps (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    process.exit(bad ? 1 : 0);
  }
}
