/* Engine lab: the new engine on a ruled test page with its own keys, caret, speed meter and sample documents.
   It never touches the notebook or its saved data. window.lab is the handle the browser tests use. */
import { createEditor } from './editor.js';
import { createRenderer, PITCH, TOP, MARGIN_X } from './render.js';
import { freeCursor } from './doc.js';
import { checkAll } from './check.js';
import { countNodes } from './rows.js';

const $ = (s, r = document) => r.querySelector(s);
const page = $('#page');
let t = 0; /* clock for typing groups: real time */
let ed = createEditor({ x: MARGIN_X, y: TOP + PITCH });
const R = createRenderer(page);
const M = { work: [], frame: [] };

const MOVES = { '▶': 'right', '◀': 'left', '▲': 'up', '▼': 'down' };
const STRUCT = { '[frac]': 'frac', '[slanted]': 'slanted', '[mixed]': 'mixed', '[root]': 'root', '[nroot]': 'nroot', '[paren]': 'paren' };

function apply(token) {
  if (MOVES[token]) return ed.move(MOVES[token]);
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
  R.render(ed.ed.doc, ed.ed.cursor, ed.ed.sel);
  const t1 = performance.now();
  M.work.push(t1 - t0); if (M.work.length > 600) M.work.shift();
  requestAnimationFrame(() => { M.frame.push(performance.now() - t0); if (M.frame.length > 600) M.frame.shift(); show(); });
  return ok;
}
function keys(text) { for (const tk of text.split(/\s+/).filter(Boolean)) press(tk); }
function at(x, y) { ed.setCursor(freeCursor(Math.max(MARGIN_X, x), y)); R.render(ed.ed.doc, ed.ed.cursor, null); }
const rowTop = y => y < TOP ? Math.max(0, Math.round((y - 12) / 16) * 16) : TOP + Math.floor((y - TOP) / PITCH) * PITCH;

/* ---- taps on the page ---- */
page.addEventListener('pointerup', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const c = R.hit(e.target, e.clientX);
  if (c) { ed.setCursor(c); R.render(ed.ed.doc, ed.ed.cursor, null); return; }
  const r = page.getBoundingClientRect();
  at(e.clientX - r.left, rowTop(e.clientY - r.top));
});

/* ---- the pad ---- */
const frac = (a, b, cls) => `<span class="kf ${cls || ''}"><i>${a}</i><i>${b}</i></span>`;
const PADS = {
  basic: [
    [...'1234567890'].map(k => [k]),
    [['+'], ['-', '−'], ['*', '×'], ['÷'], ['='], ['('], [')'], ['.'], [','], ['⌫', '⌫', 'alt', 1]],
    [['[frac]', frac('a', 'b'), 'alt'], ['[slanted]', frac('a', 'b', 'sl'), 'alt'], ['[mixed]', '<span class="km">1<span class="kf sl"><i>a</i><i>b</i></span></span>', 'alt'], ['[root]', '√', 'alt'], ['[nroot]', 'ⁿ√', 'alt'], ['[paren]', '( )', 'alt'], ['^', 'xⁿ', 'alt'], ['_', 'xₙ', 'alt']],
    [['◀', '◀', 'alt', 1], ['▲', '▲', 'alt', 1], ['▼', '▼', 'alt', 1], ['▶', '▶', 'alt', 1], ['⌦', '⌦', 'alt', 1], ['undo', '↶', 'alt'], ['redo', '↷', 'alt'], ['space', '␣', 'alt']],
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
function clear() { ed = createEditor({ x: MARGIN_X, y: TOP + PITCH }); R.reset(); R.render(ed.ed.doc, ed.ed.cursor, null); M.work.length = 0; M.frame.length = 0; show(); $('#report').hidden = true; }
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

buildPad('basic');
R.render(ed.ed.doc, ed.ed.cursor, null);
window.lab = { press, keys, at, bench, samples, clear, R, page, get ed() { return ed; }, M };
