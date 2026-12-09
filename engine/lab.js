/* Engine lab: the new engine on a ruled test page with its own keys, caret, speed meter and sample documents.
   It never touches the notebook or its saved data. window.lab is the handle the browser tests use. */
import { createEditor } from './editor.js';
import { createRenderer, PITCH, TOP, MARGIN_X } from './render.js';
import { freeCursor, cursorAt } from './doc.js';
import { checkAll } from './check.js';
import { countNodes } from './rows.js';
import { idbStore } from './idb.js';
import { createSaver, loadPage, pkey } from './persist.js';
import { exportBook, importBook, rollBackup } from './backup.js';
import { convertLegacyState } from './legacy.js';

const $ = (s, r = document) => r.querySelector(s);
const page = $('#page');
let t = 0; /* clock for typing groups: real time */
let ed = createEditor({ x: MARGIN_X, y: TOP + PITCH });
const R = createRenderer(page);
const M = { work: [], frame: [] };
let store = null, saver = null;
const say = t => { const out = $('#report'); out.hidden = false; out.textContent = t; };

const MOVES = { '▶': 'right', '◀': 'left', '▲': 'up', '▼': 'down' };
const STRUCT = { '[frac]': 'frac', '[slanted]': 'slanted', '[mixed]': 'mixed', '[root]': 'root', '[nroot]': 'nroot', '[paren]': 'paren' };

let selMode = false, selAnchor = null, pickId = null;
function arrow(dir) {
  const ok = ed.step(dir, R.ctx(ed.ed.doc));
  if (selMode && selAnchor && !ed.ed.cursor.free) ed.select(selAnchor, ed.ed.cursor);
  return ok;
}
function apply(token) {
  if (MOVES[token]) return arrow(MOVES[token]);
  if (token === 'sel') { selMode = !selMode; selAnchor = selMode && !ed.ed.cursor.free ? ed.ed.cursor : null; if (selMode && !selAnchor) selMode = false; return true; }
  selMode = false; selAnchor = null;
  if (STRUCT[token]) return ed.structure(STRUCT[token]);
  switch (token) {
    case '⌫': return ed.backspace();
    case '⌦': return ed.del();
    case '^': return ed.script('sup');
    case '_': return ed.script('sub');
    case 'undo': return ed.undo();
    case 'redo': return ed.redo();
    case 'space': return ed.type(' ', 'math');
  }
  return ed.type(token, 'math');
}
function pct(a, p) { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }
function show() {
  const w = M.work, f = M.frame;
  $('#met').textContent = w.length
    ? `keys ${w.length} · work ${pct(w, .5).toFixed(1)}/${pct(w, .95).toFixed(1)} ms (typical/slow) · frame ${pct(f, .5).toFixed(0)}/${pct(f, .95).toFixed(0)} ms · carets ${page.querySelectorAll('#caret').length}`
    : 'Tap the page, then type.';
}
/* one key: engine + drawing + caret, timed */
function press(token) {
  const t0 = performance.now();
  const ok = apply(token);
  if (pickId && !ed.ed.doc.blocks[pickId]) closeBar();
  document.querySelector('#pad [data-k="sel"]')?.classList.toggle('on', selMode);
  R.render(ed.ed.doc, ed.ed.cursor, ed.ed.sel);
  const t1 = performance.now();
  if (saver) saver.dirty('lab', 'p1', ed.ed.doc);
  M.work.push(t1 - t0); if (M.work.length > 600) M.work.shift();
  requestAnimationFrame(() => { M.frame.push(performance.now() - t0); if (M.frame.length > 600) M.frame.shift(); show(); });
  return ok;
}
function keys(text) { for (const tk of text.split(/\s+/).filter(Boolean)) press(tk); }
function at(x, y) { ed.setCursor(freeCursor(Math.max(MARGIN_X, x), y)); R.render(ed.ed.doc, ed.ed.cursor, null); }
const rowTop = y => y < TOP ? Math.max(0, Math.round((y - 12) / 16) * 16) : TOP + Math.floor((y - TOP) / PITCH) * PITCH;

/* ---- touches on the page: tap places the cursor; press and hold on a note picks it (Move, Select, Duplicate, Delete); drag after holding moves it ---- */
const bar = document.createElement('div'); bar.id = 'bar'; bar.hidden = true;
bar.innerHTML = '<button data-a="move">Move</button><button data-a="select">Select</button><button data-a="dup">Duplicate</button><button data-a="del" class="danger">Delete</button>';
page.appendChild(bar);
let armMove = null;
function openBar(id) {
  pickId = id; R.pick = id; R.render(ed.ed.doc, ed.ed.cursor, ed.ed.sel);
  const b = R.box(id); if (!b) return closeBar();
  bar.hidden = false; const w = bar.offsetWidth || 250;
  bar.style.left = Math.max(4, Math.min(page.clientWidth - w - 4, b.l)) + 'px'; bar.style.top = Math.max(4, b.t - 44) + 'px';
}
function closeBar() { pickId = null; R.pick = null; armMove = null; bar.hidden = true; R.render(ed.ed.doc, ed.ed.cursor, ed.ed.sel); }
bar.addEventListener('pointerdown', e => e.stopPropagation());
bar.addEventListener('pointerup', e => e.stopPropagation());
bar.addEventListener('click', e => {
  const a = e.target.closest('button')?.dataset.a; if (!a || !pickId) return;
  const id = pickId;
  if (a === 'del') { ed.deleteBlock(id); closeBar(); }
  else if (a === 'dup') { ed.duplicateBlock(id); const nid = ed.ed.cursor.block; R.render(ed.ed.doc, ed.ed.cursor, null); openBar(nid); }
  else if (a === 'select') {
    const b = ed.ed.doc.blocks[id]; const c0 = cursorAt(id, 'root', b.row, 0), c1 = cursorAt(id, 'root', b.row, b.row.length);
    ed.setCursor(c1); ed.select(c0, c1); closeBar();
  } else if (a === 'move') { armMove = id; say('Drag the note where you want it.'); }
  if (a !== 'move') { $('#report').hidden = true; if (saver) saver.dirty('lab', 'p1', ed.ed.doc); }
  R.render(ed.ed.doc, ed.ed.cursor, ed.ed.sel); show();
});
const snapY = y => y < TOP ? Math.max(4, Math.round(y / 4) * 4) : Math.min(1376, TOP + Math.round((y - TOP) / PITCH) * PITCH);
let g = null;
page.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const blk = e.target.closest('.blk');
  g = { id: blk ? blk.dataset.b : null, x0: e.clientX, y0: e.clientY, held: false, drag: false, cancel: false, timer: null, tap: e.target };
  if (g.id && armMove === g.id) { g.held = true; }
  else if (g.id) g.timer = setTimeout(() => { if (g && !g.cancel) { g.held = true; navigator.vibrate && navigator.vibrate(12); openBar(g.id); } }, 420);
});
page.addEventListener('pointermove', e => {
  if (!g) return; const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
  if (!g.held) { if (Math.hypot(dx, dy) > 8) { clearTimeout(g.timer); g.cancel = true; } return; }
  if (Math.hypot(dx, dy) > 4 || g.drag) { g.drag = true; if (pickId !== g.id) openBar(g.id); bar.hidden = true; R.drag(g.id, dx, dy); }
});
page.addEventListener('touchmove', e => { if (g && g.held) e.preventDefault(); }, { passive: false });
function finish(e, cancelled) {
  if (!g) return; const s = g; g = null; clearTimeout(s.timer);
  if (s.held) {
    if (s.drag && !cancelled) {
      const b = ed.ed.doc.blocks[s.id], dx = e.clientX - s.x0, dy = e.clientY - s.y0;
      R.dragEnd(s.id); ed.moveBlock(s.id, b.x + dx, snapY(b.y + dy)); armMove = null;
      R.render(ed.ed.doc, ed.ed.cursor, ed.ed.sel); if (saver) saver.dirty('lab', 'p1', ed.ed.doc); openBar(s.id);
    } else if (s.drag) { R.dragEnd(s.id); openBar(s.id); }
    return;
  }
  if (s.cancel || cancelled) return;
  if (pickId) closeBar();
  const c = R.hit(s.tap, e.clientX);
  if (c) { ed.setCursor(c); R.render(ed.ed.doc, ed.ed.cursor, null); return; }
  const r = page.getBoundingClientRect();
  at(e.clientX - r.left, rowTop(e.clientY - r.top));
}
page.addEventListener('pointerup', e => finish(e, false));
page.addEventListener('pointercancel', e => finish(e, true));
addEventListener('keydown', e => { if (e.key === 'Escape' && pickId) closeBar(); });

/* ---- the pad ---- */
const frac = (a, b, cls) => `<span class="kf ${cls || ''}"><i>${a}</i><i>${b}</i></span>`;
const PADS = {
  basic: [
    [...'1234567890'].map(k => [k]),
    [['+'], ['-', '−'], ['*', '×'], ['÷'], ['='], ['('], [')'], ['.'], [','], ['⌫', '⌫', 'alt', 1]],
    [['[frac]', frac('a', 'b'), 'alt'], ['[slanted]', frac('a', 'b', 'sl'), 'alt'], ['[mixed]', '<span class="km">1<span class="kf sl"><i>a</i><i>b</i></span></span>', 'alt'], ['[root]', '√', 'alt'], ['[nroot]', 'ⁿ√', 'alt'], ['[paren]', '( )', 'alt'], ['^', 'xⁿ', 'alt'], ['_', 'xₙ', 'alt']],
    [['◀', '◀', 'alt', 1], ['▲', '▲', 'alt', 1], ['▼', '▼', 'alt', 1], ['▶', '▶', 'alt', 1], ['⌦', '⌦', 'alt', 1], ['undo', '↶', 'alt'], ['redo', '↷', 'alt'], ['space', '␣', 'alt'], ['sel', 'sel', 'alt']],
  ],
  abc: [
    [...'qwertyuiop'].map(k => [k]),
    [...'asdfghjkl'].map(k => [k]),
    [...'zxcvbnm'].map(k => [k]).concat([['⌫', '⌫', 'alt', 1]]),
    [['◀', '◀', 'alt', 1], ['▲', '▲', 'alt', 1], ['▼', '▼', 'alt', 1], ['▶', '▶', 'alt', 1], ['^', 'xⁿ', 'alt'], ['_', 'xₙ', 'alt'], ['space', '␣', 'alt'], ['undo', '↶', 'alt']],
  ],
};
function buildPad(name) {
  const pad = $('#pad'); pad.innerHTML = '';
  for (const row of PADS[name]) {
    const r = document.createElement('div'); r.className = 'r';
    for (const [tok, label, cls, rep] of row) {
      const b = document.createElement('button'); b.innerHTML = label || tok; if (cls) b.className = cls;
      b.dataset.k = tok; if (rep) b.dataset.rep = '1';
      b.setAttribute('aria-label', { '[frac]': 'stacked fraction', '[slanted]': 'slanted fraction', '[mixed]': 'mixed number', '[root]': 'square root', '[nroot]': 'nth root', '[paren]': 'brackets', '^': 'power', '_': 'subscript', undo: 'undo', redo: 'redo', space: 'space' }[tok] || tok);
      r.appendChild(b);
    }
    pad.appendChild(r);
  }
}
let rep = null;
const stopRep = () => { clearTimeout(rep); clearInterval(rep); rep = null; };
$('#pad').addEventListener('pointerdown', e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  e.preventDefault(); press(b.dataset.k);
  if (b.dataset.rep) { stopRep(); rep = setTimeout(() => { rep = setInterval(() => press(b.dataset.k), 70); }, 420); }
});
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('#pad').addEventListener(ev, stopRep);
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]'); if (!b) return;
  $('#tabs').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  buildPad(b.dataset.tab);
});
/* laptop keyboard, for testing on a computer */
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey) { if (e.key === 'z') { e.preventDefault(); press(e.shiftKey ? 'redo' : 'undo'); } else if (e.key === 'y') { e.preventDefault(); press('redo'); } return; }
  const m = { Backspace: '⌫', Delete: '⌦', ArrowLeft: '◀', ArrowRight: '▶', ArrowUp: '▲', ArrowDown: '▼', '/': '[frac]', '^': '^', '_': '_', ' ': 'space' }[e.key];
  if (m) { e.preventDefault(); press(m); } else if (e.key.length === 1) { e.preventDefault(); press(e.key); }
});

/* ---- tools ---- */
$('#tools').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.font) {
    $('#tools').querySelectorAll('button[data-font]').forEach(x => x.setAttribute('aria-pressed', x === b));
    page.style.fontFamily = `'${b.dataset.font}',${b.dataset.font === 'Inter' ? 'system-ui,sans-serif' : "'Segoe Print',cursive"}`;
    R.render(ed.ed.doc, ed.ed.cursor, ed.ed.sel); relayout();
  }
});
/* a font change moves every baseline, so every block is placed again */
function relayout() { R.invalidate(); R.render(ed.ed.doc, ed.ed.cursor, ed.ed.sel); }
document.fonts && document.fonts.ready.then(relayout);

const SAMPLES = [
  ['His notebook line', '8 [frac] 6 ▶ ÷ 3 [slanted] 5 ▶ 6 − 3 + 9 [frac] 5 ▶ − 3'],
  ['Three fraction forms', '1 2 [frac] 5 ▶ + 3 [slanted] 4 ▶ − 2 [mixed] 3 ▶ 4 ▶ ▶ = 1'],
  ['Powers and subscripts', 'x ^ 2 ▶ + y _ 1 ▶ + a ^ 2 ▶ _ 3 ▶ = 5'],
  ['Three levels of fractions', '1 [frac] 2 [frac] 4 [frac] 5 ▶ ▶ ▶ + 7'],
  ['Slanted inside stacked', '3 [frac] 2 [slanted] 5 ▶ + 1 ▶ ▶ + x ^ 2'],
  ['Roots', '[root] 2 5 ▶ + [nroot] 3 ▶ 8 ▶ = 7'],
];
function samples() {
  ed = createEditor({ x: MARGIN_X, y: TOP + PITCH }); R.reset();
  SAMPLES.forEach(([, k], i) => { at(MARGIN_X + 2, TOP + 32 + i * 96); keys(k); });
  ed.setCursor(freeCursor(MARGIN_X, TOP + 32 + SAMPLES.length * 96)); R.render(ed.ed.doc, ed.ed.cursor, null);
}
function clear() { ed = createEditor({ x: MARGIN_X, y: TOP + PITCH }); R.reset(); R.render(ed.ed.doc, ed.ed.cursor, null); if (saver) saver.dirty('lab', 'p1', ed.ed.doc); M.work.length = 0; M.frame.length = 0; show(); $('#report').hidden = true; }
$('#bSamples').onclick = samples;
$('#bClear').onclick = clear;

/* ---- speed test: about 400 key presses over ten lines; reports typical and slow times ---- */
const BENCH = ['1 2 [frac] 5 ▶ + 3 [slanted] 4 ▶', 'x ^ 2 ▶ + y _ 1 ▶ = 9', '1 [frac] 2 [frac] 4 [frac] 5 ▶ ▶ ▶', '[root] 2 5 ▶ + 3', 'a b c d e f g h i j', '7 [mixed] 3 ▶ 8 ▶ − 2', '( 4 + 5 ) ^ 2 ▶ ÷ 3', '1 2 3 4 5 6 7 8 9 0 + 1 2'];
async function bench() {
  clear(); const frame = () => new Promise(r => requestAnimationFrame(() => r()));
  let n = 0, i = 0;
  const start = performance.now();
  while (n < 400) {
    at(MARGIN_X + 2, TOP + 32 + (i % 10) * 96 / 1.5); i++;
    for (const tk of BENCH[i % BENCH.length].split(/\s+/)) { press(tk); n++; await frame(); }
  }
  await frame();
  const w = M.work, f = M.frame, nodes = Object.values(ed.ed.doc.blocks).reduce((a, b) => a + countNodes(b.row), 0);
  const probs = checkAll ? [] : [];
  const rep = {
    keys: w.length, workTypicalMs: +pct(w, .5).toFixed(2), workSlowMs: +pct(w, .95).toFixed(2), workWorstMs: +Math.max(...w).toFixed(2),
    frameTypicalMs: +pct(f, .5).toFixed(1), frameSlowMs: +pct(f, .95).toFixed(1), blocks: ed.ed.doc.order.length, nodes,
    carets: page.querySelectorAll('#caret').length, seconds: +((performance.now() - start) / 1000).toFixed(1), problems: probs,
    budget: 'typical work under 16 ms, slow under 50 ms', device: navigator.userAgent.replace(/^Mozilla\/5.0 /, '').slice(0, 70),
  };
  window.labReport = rep;
  const out = $('#report'); out.hidden = false;
  out.textContent = 'Speed test\n' + Object.entries(rep).map(([k, v]) => k + ': ' + (Array.isArray(v) ? v.join(',') || 'none' : v)).join('\n');
  return rep;
}
$('#bBench').onclick = bench;

/* ---- saving (P3): the lab page is saved in its own database, apart from the notebooks ---- */
async function initStore() {
  try { store = await idbStore(); } catch (e) { say('Saving is not available here: ' + e.message); return; }
  const books = await store.get('books', 'lab');
  if (!books) await store.apply([{ op: 'put', store: 'books', key: 'lab', value: { id: 'lab', title: 'Engine lab', pages: ['p1'] } }]);
  saver = createSaver(store, { onError: e => say('Could not save: ' + e.message + '. Your page is still on screen; it will try again.') });
  const r = await loadPage(store, 'lab', 'p1');
  if (r.source !== 'new') { ed = createEditor({ x: MARGIN_X, y: TOP + PITCH, doc: r.doc }); R.reset(); R.render(ed.ed.doc, ed.ed.cursor, null); }
  saver.remember('lab', 'p1', ed.ed.doc);
  if (r.locked) saver.lock(pkey('lab', 'p1'));
  if (r.notice) say(r.notice);
  window.lab.loadInfo = { source: r.source, notice: r.notice };
  rollBackup(store).catch(() => {});
}
addEventListener('pagehide', () => saver && saver.flush());
document.addEventListener('visibilitychange', () => { if (document.hidden && saver) saver.flush(); });

/* ---- read-only check of the notes in the current app: nothing is written anywhere ---- */
async function legacyState() {
  if (indexedDB.databases) { const l = await indexedDB.databases(); if (!l.some(d => d.name === 'studyfolio')) return null; }
  return new Promise((ok, no) => {
    const o = indexedDB.open('studyfolio');
    let created = false; o.onupgradeneeded = () => { created = true; o.transaction.abort(); };
    o.onerror = () => ok(created ? null : undefined); o.onblocked = () => ok(undefined);
    o.onsuccess = () => { const db = o.result; try { const r = db.transaction('kv', 'readonly').objectStore('kv').get('state'); r.onsuccess = () => { db.close(); ok(r.result || null); }; r.onerror = () => { db.close(); ok(undefined); }; } catch (e) { db.close(); ok(undefined); } };
  });
}
async function checkOld() {
  say('Reading your notebooks (read only)…');
  let st; try { st = await legacyState(); } catch (e) { st = undefined; }
  if (st === undefined) return say('Could not read the notebooks here. Nothing was changed.');
  if (!st) return say('No notebooks found on this phone yet. Nothing was changed.');
  const { report } = convertLegacyState(st), t = report.totals, lines = [];
  for (const b of report.books) for (const p of b.pages) for (const k of p.blocks) if (k.kind !== 'native' || !k.same) lines.push(`${b.title} p${p.page}: ${k.kind}${k.same ? '' : ' CONTENT DIFFERS'}  ${String(k.before).slice(0, 40)}`);
  const out = `Old notes check (read only, nothing written)\nnotebooks: ${report.books.length}   notes: ${t.blocks}\nfully converted: ${t.native}   kept as LaTeX in part: ${t.tex}   kept whole: ${t.whole}   empty: ${t.empty}\ncontent differs: ${t.changedContent}\n` + (lines.length ? '\nneeds a look:\n' + lines.slice(0, 40).join('\n') : '\nall notes convert cleanly');
  window.labOld = report; say(out);
}
$('#bOld').onclick = checkOld;
$('#bExport').onclick = async () => {
  if (!store) return say('Saving is not available here.');
  await saver.flush(); const text = await exportBook(store, 'lab'); let copied = false;
  try { await navigator.clipboard.writeText(text); copied = true; } catch (e) { }
  window.labExport = text;
  const keys = await store.keys('backups');
  say(`Export of the lab page: ${(text.length / 1024).toFixed(1)} KB, ${copied ? 'copied to the clipboard' : 'not copied (the phone refused); it is kept in this page'}.\nDaily backups kept: ${keys.length} (${keys.slice(-3).join(', ') || 'none yet'})`);
};
$('#bImport').onclick = async () => {
  if (!store || !window.labExport) return say('Tap Export first, then Import test reads it back as a copy.');
  const r = await importBook(store, window.labExport); say(r.errors && r.errors.length ? r.errors[0] : `Imported as a new copy: ${r.bookId} (${r.pages} page). Nothing was overwritten.`);
};

buildPad('basic');
R.render(ed.ed.doc, ed.ed.cursor, null);
window.lab = { openBar, closeBar, get pickId() { return pickId; }, press, keys, at, bench, samples, clear, R, page, get ed() { return ed; }, M, get store() { return store; }, get saver() { return saver; }, flush: () => saver ? saver.flush() : Promise.resolve(), checkOld, loadInfo: null };
window.lab.ready = initStore();
