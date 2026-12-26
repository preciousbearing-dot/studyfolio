/* The calculator (spec tools.md, CALC): one calculator in two designs, The Slip and The Night Dial (TD-11). DATA.calc.skin picks
   the design in Settings; it changes the order of the keys and calc.css, and nothing else: every key, mode and answer is the same
   code. The sum is typed with the notebook's own engine, so fractions, roots and powers stand as on the page. engine/calc.js
   works it out, engine/pagesum.js reads the page, and NB2.calc (nb2.js) knows where an answer belongs and puts it there.
   Loaded when it is first opened (DESK-08). S.calc: 'open' (the card), 'fold' (the small strip) or null.
   While the card is open the keys are away and a tap on the page only chooses the line; folded, the page is written on as ever. */
import { createEditor } from '../engine/editor.js';
import { createRenderer, RULE } from '../engine/render.js';
import { createDoc, freeCursor, isFree, cursorAt, locate } from '../engine/doc.js';
import { pasteNodes, cleanNodes, toText } from '../engine/clip.js';
import { calcRow, pack, unpack, unitOf } from '../engine/calc.js';
import * as FIG from '../engine/figure.js';
import { partAt } from '../engine/figlay.js';
import { valueOf, asValue, mark } from '../engine/follow.js';
import * as PSUM from '../engine/pagesum.js';

const g$ = s => document.querySelector(s);
const svg = (d, s = 20, w = 1.9) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = {
  del: '<path d="M9 5.500h11v13H9L3 12z"/><path d="m11.500 9.500 5 5M16.500 9.500l-5 5"/>', put: '<path d="M12 4v10M8 10.500l4 4 4-4M5 19h14"/>', undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.500 5.500 0 0 1 0 11h-3"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', fold: '<path d="M6 12h12"/>', close: '<path d="M7 7l10 10M17 7 7 17"/>', up: '<path d="m6 15 6-6 6 6"/>',
  modes: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8.500 7.500h7M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 16.500h.01M12 16.500h.01M15.500 16.500h.01"/>', tick: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  '÷': '<path d="M5 12h14M12 6.500h.01M12 17.500h.01"/>', '×': '<path d="M7 7l10 10M17 7 7 17"/>', '-': '<path d="M5 12h14"/>', '+': '<path d="M12 5v14M5 12h14"/>', '=': '<path d="M5.500 9h13M5.500 15h13"/>',
};
const MODES = [['basic', 'Basic', 'Quick sums'], ['sci', 'Scientific', 'Roots, trig, powers, logs'], ['smart', 'Intelligent', 'Works with your page']];
/* the keys. Both designs have the same ones in each mode (tests/test_calc.py checks it); only their places differ */
const KEYS = {
  slip: {
    basic: 'C br % ÷ 7 8 9 × 4 5 6 - 1 2 3 + 0 . frac ='.split(' '),
    sci: 'sin cos tan log ln C sq pow root π ( ) 7 8 9 ÷ ! nCr 4 5 6 × nPr Ans 1 2 3 - ten inv 0 . frac + % ='.split(' '),
  },
  dial: {
    basic: 'C br % ÷ 7 8 9 × 4 5 6 - 1 2 3 + frac 0 . ='.split(' '),
    sci: 'C ( ) % ten ÷ sin 7 8 9 root × cos 4 5 6 sq - tan 1 2 3 pow + inv frac 0 . π = log ln ! nCr nPr Ans'.split(' '),
  },
};
const FACE = { br: '( )', sq: 'x²', pow: 'xʸ', root: '√', '!': 'n!', ten: '×10ˣ', frac: '<span class="cx-ab"><i>a</i><i>b</i></span>' };
const SAY = { C: 'clear', br: 'bracket', '(': 'open bracket', ')': 'close bracket', '%': 'per cent', '÷': 'divide', '×': 'times', '-': 'minus', '+': 'plus', '=': 'equals', '.': 'point', frac: 'fraction', sq: 'squared', pow: 'to a power', root: 'square root', 'π': 'pi',
  '!': 'factorial', nCr: 'combinations, n C r', nPr: 'permutations, n P r', Ans: 'last answer', ten: 'times ten to a power', inv: 'inverse', sin: 'sine', cos: 'cosine', tan: 'tangent', log: 'log', ln: 'natural log',
  'inv sin': 'inverse sine', 'inv cos': 'inverse cosine', 'inv tan': 'inverse tangent', 'inv log': 'ten to a power', 'inv ln': 'e to a power' };
const INV = { sin: 'sin⁻¹', cos: 'cos⁻¹', tan: 'tan⁻¹', log: '10ˣ', ln: 'eˣ' };
const KEEP = 50, GAP = 10, MAXN = 160;
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ch = v => ({ type: 'char', v, mode: 'math' });
const bare = row => cleanNodes(JSON.parse(JSON.stringify(row || []))) || [];

/* sides and angles taken from a figure (CALC-06): the sum says AB, K.names what AB is. Only what the sum uses is kept */
const uses = (sum, n) => JSON.stringify(sum).includes(`"v":"${n}"`);
const some = (sum, names) => Object.fromEntries(Object.entries(names || {}).filter(([n]) => uses(sum, n)));
const packAll = names => { const l = Object.entries(names); return l.length ? { names: Object.fromEntries(l.map(([n, v]) => [n, pack(v)])) } : {}; };
const NAME = /^∠?(?:\p{Lu}[′0-9]?){1,3}$/u;
const unpackAll = o => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).slice(0, 40).map(([n, v]) => [n, NAME.test(n) && unpack(v)]).filter(x => x[1])) : {});

/* ---------- what is kept (CALC-08, CALC-10): DATA.calc, read back with every part checked ---------- */
const K = { el: null, mode: 'basic', dp: 3, deg: true, inv: false, view: null, ed: null, R: null, done: false, dec: false, ans: null, next: null, hist: [], take: null, opt: 0, off: new Set(), why: '', put: false, seen: null, names: {}, from: {}, loose: false, ansSrc: null, nextSrc: null, tell: '', at: { x: 1, y: 1 }, kb: false, sumH: 0 };
function read() {
  const d = DATA.calc && typeof DATA.calc === 'object' && !Array.isArray(DATA.calc) ? DATA.calc : {}, f = v => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1);
  K.mode = MODES.some(m => m[0] === d.mode) ? d.mode : 'basic'; K.deg = d.deg !== 0; K.dp = [2, 3, 4, 6].includes(d.dp) ? d.dp : 3; K.at = { x: f(d.x), y: f(d.y) }; K.ans = unpack(d.ans);
  K.hist = (Array.isArray(d.hist) ? d.hist : []).map(h => { const s = h && cleanNodes(h.s); return s && s.length ? { s, deg: h.deg !== 0, ans: unpack(h.ans), names: unpackAll(h.names) } : null; }).filter(Boolean).slice(0, KEEP);
  load(cleanNodes(d.sum) || []); K.names = unpackAll(d.names);
}
function keep() {
  if (!K.ed || RO) return;
  DATA.calc = { skin: skin(), mode: K.mode, deg: K.deg ? 1 : 0, dp: K.dp, x: K.at.x, y: K.at.y, sum: bare(row()), ...packAll(some(row(), K.names)), ans: pack(usesAns(row()) ? K.ans : K.next || K.ans), hist: K.hist.map(h => ({ s: h.s, deg: h.deg ? 1 : 0, ...(h.ans ? { ans: pack(h.ans) } : {}), ...packAll(h.names || {}) })) };
  save();
}
const skin = () => (DATA.calc && DATA.calc.skin === 'dial' ? 'dial' : 'slip');

/* ---------- the sum being typed: one note in a small page of its own ---------- */
const row = () => { const d = K.ed.ed.doc; return d.order.length ? d.blocks[d.order[0]].row : []; };
function load(nodes) {
  const ok = nodes && nodes.length ? pasteNodes(createDoc(), freeCursor(0, 0), null, nodes) : null;
  K.ed = createEditor({ doc: ok ? ok.doc : createDoc(), x: 0, y: 0 }); if (ok) K.ed.setCursor(ok.cursor); K.done = false; K.loose = false;
}
/* the cursor stays in the one note: emptied, it starts again at the same place */
const typeAll = s => { for (const c of s) K.ed.type(c, 'math'); };
const nested = () => { const e = K.ed.ed; return !isFree(e.cursor) && locate(e.doc, e.cursor)?.ref !== 'root'; };
/* out of the slot he is in: numerator to denominator, then on past the fraction, root, bracket or power */
function step() { const e = K.ed, l = locate(e.ed.doc, e.ed.cursor); if (!l) return; e.setCursor(cursorAt(l.block.id, l.ref, l.row, l.row.length)); e.move('right'); }
const opts = () => ({ deg: K.deg, dp: K.dp, ans: K.ans, names: K.names });
const GOES_ON = new Set(['+', '-', '×', '÷', '%', '!', 'sq', 'pow', 'frac', 'nCr', 'nPr', 'ten']);
const DO = {
  frac: () => K.ed.structure('frac'), root: () => K.ed.structure('root'), '(': () => K.ed.structure('paren'), ')': () => { if (nested()) step(); },
  br: () => { const e = K.ed.ed, l = !isFree(e.cursor) && locate(e.doc, e.cursor), o = l && l.ref !== 'root' && l.ref.slot === 'body'; if (o && l.idx === l.row.length && l.row.length) step(); else K.ed.structure('paren'); },
  sq: () => { K.ed.script('sup'); K.ed.type('2', 'math'); if (nested()) K.ed.move('right'); }, pow: () => K.ed.script('sup'), ten: () => { typeAll('×10'); K.ed.script('sup'); },
  nCr: () => typeAll('C'), nPr: () => typeAll('P'), Ans: () => K.ed.type('Ans', 'math'), ln: () => typeAll('ln '), log: () => typeAll('log '),
  'inv log': () => { typeAll('10'); K.ed.script('sup'); }, 'inv ln': () => { typeAll('e'); K.ed.script('sup'); },
};
for (const f of ['sin', 'cos', 'tan']) { DO[f] = () => typeAll(f + ' '); DO['inv ' + f] = () => { typeAll(f); K.ed.script('sup'); typeAll('-1'); K.ed.move('right'); typeAll(' '); }; }
function press(k) {
  K.put = false; K.view = null; K.tell = '';
  if (k === 'inv') { K.inv = !K.inv; pad(); return draw(); }
  if (k === '=') return equals();
  if (k === 'C') { onward(); load([]); K.dec = false; return draw(); }
  if (k === 'del') { if (K.done) K.done = false; K.ed.backspace(); if (isFree(K.ed.ed.cursor)) load([]); K.dec = false; return draw(); }
  const was = K.done && !result().error; K.done = false; K.dec = false;
  if (was) { onward(); load([]); if (GOES_ON.has(k)) K.ed.type('Ans', 'math'); }       /* after =: a sign goes on from the answer, anything else is a new sum */
  if (count(row()) < MAXN) { const name = K.inv && INV[k] ? 'inv ' + k : k; if (DO[name]) DO[name](); else K.ed.type(k, 'math'); }
  if (K.inv && INV[k]) { K.inv = false; pad(); }
  draw();
}
/* a new sum begins: Ans is now the answer last worked out */
function onward() { if (K.next) { K.ans = K.next; K.ansSrc = K.nextSrc; K.next = null; K.nextSrc = null; } }
/* how a sum was made, for an answer that is to know its sides (CALC-07): { sum, names: { AB: [node, part, n, unit, power] }, deg, key }, with
   an earlier answer written out in place of Ans; or null when any part of it is not known for certain */
function source(sum) {
  if (K.loose) return null; const s = bare(sum), names = {}; let keys = new Set();
  for (const [n, v] of Object.entries(some(s, K.names))) { const f = K.from[n]; if (!f || !same(f.value, v)) return null; names[n] = [f.node, f.id, ...mark(v)]; keys.add(f.key); }
  let out = s; if (usesAns(s)) {
    const a = K.ansSrc; if (!a || a.deg !== K.deg) return null; for (const [n, v] of Object.entries(a.names)) { if (names[n] && JSON.stringify(names[n]) !== JSON.stringify(v)) return null; names[n] = v; } if (a.key) keys.add(a.key);
    const put = row => row.map(n => { if (n.type === 'char' && n.v === 'Ans') { const p = { type: 'paren', open: '(', close: ')', body: a.sum }; if (n.sup) p.sup = put(n.sup); return p; } const m = { ...n }; for (const k of Object.keys(m)) if (Array.isArray(m[k])) m[k] = put(m[k]); return m; }); out = put(s);
  }
  return keys.size > 1 || JSON.stringify(out).length > 3000 ? null : { sum: out, names, deg: K.deg, key: [...keys][0] || null };
}
const count = r => JSON.stringify(r).split('"type"').length - 1;
const usesAns = r => JSON.stringify(r).includes('"v":"Ans"');
function equals() {
  if (!row().length) return draw();
  const r = result(); K.done = true; if (!r.error) note(row(), r, usesAns(row()) ? K.ans : null, true); draw();
}
/* into the list of earlier sums; the same sum again only moves up. asAns: it is the last answer now */
function note(sum, r, ans, asAns) {
  const s = bare(sum), names = some(s, K.names), key = JSON.stringify([s, K.deg, ans && ans.n, packAll(names)]); if (!s.length) return;
  K.hist = [{ s, deg: K.deg, ans, names }, ...K.hist.filter(h => JSON.stringify([h.s, h.deg, h.ans && h.ans.n, packAll(h.names || {})]) !== key)].slice(0, KEEP);
  /* the sum on the card must go on meaning the same: with Ans in it, the answer it used stays until a new sum begins */
  if (asAns) { K.next = r.value; K.nextSrc = source(sum); if (!usesAns(sum)) onward(); } keep();
}

/* ---------- the answer ---------- */
const smart = () => K.mode === 'smart';
let MEMO = null;
function result() {
  if (smart()) return K.take ? PSUM.work(K.take, K.opt, K.off, opts()).res : { error: '', unfinished: true };
  const r = row(), key = [r, K.deg, K.dp, K.ans, K.names]; if (MEMO && key.every((x, i) => x === MEMO.key[i])) return MEMO.res;
  const res = r.length ? calcRow(r, opts()) : { error: '', unfinished: true }; MEMO = { key, res }; return res;
}
/* the ways an answer can be written: { exact, approx (rounded: not the whole answer), two, main, sub } */
function faces(r) {
  if (!r || r.error !== undefined) return null;
  const e = r.exact, a = r.approx, rounded = !r.same, two = !!e && toText(e) !== toText(a);
  const first = e && !(two && r.decimal) ? 'exact' : 'approx', big = two && K.dec ? (first === 'exact' ? 'approx' : 'exact') : first, sub = two ? (big === 'exact' ? 'approx' : 'exact') : null;
  const face = k => ({ nodes: k === 'exact' ? e : a, rounded: k === 'approx' && rounded });
  return { exact: e ? face('exact') : null, approx: face('approx'), two, main: face(big), sub: sub && face(sub) };
}

/* ---------- drawing ---------- */
/* nodes drawn as on the page, sized to what they need: font size fs, made smaller (never under least) to fit maxW by maxH */
function show(host, nodes, fs, maxW = 1e4, maxH = 1e4, least = 0.55) {
  let R = host._R; if (!R) { host.textContent = ''; const p = document.createElement('div'); p.className = 'eng cx-eng'; host.appendChild(p); R = host._R = createRenderer(p); R.caret.removeAttribute('id'); R.caret.hidden = true; }
  const got = pasteNodes(createDoc(), freeCursor(0, 0), null, nodes), p = R.page; if (!got) { host.style.width = '0px'; return null; }
  const size = f => { p.style.fontSize = f + 'px'; p.style.transform = ''; R.invalidate(); R.render(got.doc, freeCursor(0, 0), null); return rect(R); };
  let q = size(fs); if (q.w > maxW || q.h > maxH) q = size(Math.max(fs * least, fs * Math.min(maxW / q.w, maxH / q.h) * 0.985));
  host.style.width = Math.ceil(q.w) + 'px'; host.style.height = Math.ceil(q.h) + 'px'; p.style.transform = `translate(${-q.l}px,${-q.t}px)`;
  return q;
}
/* the note in a small page: its box and its baseline, in that page's own units */
function rect(R) {
  const k = R.scale(), o = R.page.getBoundingClientRect(), b = R.page.querySelector('.blk'); if (!b) return { l: 0, t: 0, w: 0, h: 0, base: RULE };
  const r = b.getBoundingClientRect(); return { l: (r.left - o.left) / k, t: (r.top - o.top) / k, w: r.width / k, h: r.height / k, base: RULE };
}
const h = (cls, html, more = '') => `<div class="${cls}"${more}>${html}</div>`;
const b = (a, label, cls, html, more = '') => `<button type="button" data-cx="${a}" class="${cls}" aria-label="${label}"${more}>${html}</button>`;
/* the card's frame, drawn when the design, the mode or folding changes */
function frame() {
  const el = K.el, slip = skin() === 'slip', fold = S.calc === 'fold';
  el.className = `cx cx-${skin()} cx-${K.mode}${fold ? ' cx-fold' : ''}`; el.setAttribute('aria-label', fold ? 'Calculator, folded' : 'Calculator');
  K.R = null; K.box = '';
  const X = b('close', 'Close the calculator', 'cx-i cx-x', slip || fold ? svg(IC.close) : '<i></i>'), F = b('fold', 'Fold the calculator', 'cx-i cx-f', slip ? svg(IC.fold) : '<i></i>');
  if (fold) { el.innerHTML = h('cx-strip', `<span class="cx-ft"></span>${b('put', 'Put it on the page', 'cx-i cx-go', svg(IC.put, 21, 2.1))}${b('unfold', 'Open the calculator again', 'cx-i', svg(IC.up))}${X}`) + '<span class="cx-live" role="status"></span>'; return; }
  const clock = b('hist', 'Earlier sums', 'cx-i cx-clock', svg(IC.clock, slip ? 18 : 21));
  const head = slip ? h('cx-head', MODES.map(([k, n]) => b('mode ' + k, n, 'cx-tab', `<span>${n}</span>`, ` aria-pressed="${k === K.mode}"`)).join('') + `<u></u>${F}${X}`)
    : h('cx-head', `${X}${F}<u></u>${clock}${b('menu', 'Basic, Scientific or Intelligent', 'cx-i cx-modes', svg(IC.modes, 22), ' aria-haspopup="menu"')}`);
  const c2 = slip ? clock : '', low = h('cx-low', `<div class="cx-tags"></div>${b('swap', 'Exact or decimal', 'cx-ans', '<span class="cx-err"></span><span class="cx-sub"></span><span class="cx-big"></span>')}`);
  el.innerHTML = head + (smart() ? h('cx-paper', `<div class="cx-from"><span></span>${c2}</div><div class="cx-line"></div><div class="cx-opts" role="group" aria-label="What to work out"></div><div class="cx-chips"></div><div class="cx-fill"></div><div class="cx-why"></div>${low}`) + h('cx-puts', '') + h('cx-foot', `<span>Tap another line to use it</span>${b('change', 'Change the sum', 'cx-t', 'Change the sum')}`)
    : h('cx-paper', `<div class="cx-top">${c2}<div class="cx-sum" role="group" aria-label="The sum"></div>${b('del', 'delete', 'cx-i cx-del', svg(IC.del, 21))}</div>${low}`) + h('cx-puts', '') + h('cx-pad', '')) + h('cx-pop', '', ' hidden') + '<span class="cx-live" role="status"></span>';
  if (!smart()) { const p = document.createElement('div'); p.className = 'eng cx-eng'; el.querySelector('.cx-sum').appendChild(p); K.R = createRenderer(p); K.R.caret.removeAttribute('id'); el.querySelector('.cx-top').insertAdjacentHTML('beforeend', '<span class="cx-named"></span>'); pad(); }
}
function pad() {
  const p = K.el && K.el.querySelector('.cx-pad'); if (!p) return;
  p.innerHTML = KEYS[skin()][K.mode].map(k => {
    const inv = K.inv && INV[k], cls = k === '=' ? 'k-eq' : IC[k] ? 'k-op' : /^[0-9.]$/.test(k) ? 'k-n' : ['C', 'br', '(', ')', '%'].includes(k) ? 'k-g' : 'k-fn';
    return `<button type="button" class="cx-k ${cls}${k === 'inv' && K.inv ? ' k-on' : ''}" data-k="${k}" aria-label="${SAY[inv ? 'inv ' + k : k] || k}"${k === 'inv' ? ` aria-pressed="${K.inv}"` : ''}>${IC[k] ? svg(IC[k], 22, 2) : `<span>${inv || FACE[k] || k}</span>`}</button>`;
  }).join('');
}
const q$ = s => K.el.querySelector(s);
function draw() {
  if (!K.el || !K.el.isConnected || !S.calc) return;
  beside$(); if (S.calc === 'fold') { drawFold(); place(); return glow(); }
  if (smart()) drawSmart(); else drawSum();
  drawAnswer(); pop(); place(); const g = glow(), at = g ? g.style.left + g.style.top : '';
  if (at !== K.lit) { K.lit = at; if (at) clear(); }          /* an answer has just found its place: the page shows it */
}
function drawFold() {
  const f = faces(result()), t = q$('.cx-ft'); q$('.cx-go').hidden = !f;
  if (!f) { t._R = null; t.textContent = 'Calculator'; t.style.cssText = ''; return; }
  t.classList.toggle('cx-about', f.main.rounded); if (!t._in) { t.textContent = ''; t._in = t.appendChild(document.createElement('span')); }
  show(t._in, f.main.nodes, 20, 170, 40);
}
/* the sum, right-aligned, standing on its line; a tall fraction is drawn smaller, a long sum slides so the cursor shows */
function drawSum() {
  const box = q$('.cx-sum'), R = K.R, p = R.page, e = K.ed.ed, W = box.clientWidth, H = box.clientHeight, fs = skin() === 'slip' ? 21 : 19, line = H - 17;
  const at = f => { p.style.fontSize = f + 'px'; p.style.transform = ''; R.invalidate(); R.render(e.doc, e.cursor, null); return rect(R); };
  let q = at(fs); if (q.h > H || q.w > W) q = at(Math.max(fs * 0.62, fs * Math.min(1, H / q.h, Math.max(0.8, W / q.w))));
  const k = R.scale(), o = p.getBoundingClientRect(), c = R.caret.getBoundingClientRect(), cx = (c.left - o.left) / k;
  let x = W - 4 - (q.l + q.w); if (!row().length) x = W - 12;
  else if (q.w > W - 8) x = Math.max(W - 4 - (q.l + q.w), Math.min(4 - q.l, W * 0.62 - cx));
  let y = line - q.base; const top = q.t + y, foot = q.t + q.h + y;
  if (q.h && q.h > 30) y += q.h >= H ? -top : foot > H ? H - foot : top < 0 ? -top : 0;
  p.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; R.caret.hidden = K.done; box.setAttribute('aria-label', 'The sum: ' + (toText(row()) || 'empty'));
  /* what he has just taken from a figure, in the free corner beside the sum */
  const n = q$('.cx-named'), last = K.last && uses(row(), K.last.name) ? K.last : null; n.textContent = last ? `${last.name} = ${last.says}` : ''; n.hidden = !last || (q.h > 34 && q.w > W - 90);
  box.classList.toggle('more', q.w > W - 8); box.classList.toggle('cx-done', K.done);
}
const cls = (s, on) => { const e = q$(s); if (e) e.hidden = !on; };
function drawSmart() {
  const t = K.take; q$('.cx-from span').textContent = t ? t.from : 'From your page';
  for (const s of ['.cx-line', '.cx-low', '.cx-fill', '.cx-chips', '.cx-opts']) cls(s, !!t);
  const why = q$('.cx-why'); why.textContent = K.why || ''; why.hidden = !K.why; why.classList.toggle('only', !t); q$('.cx-t').disabled = !t; if (!t) return;
  const W = q$('.cx-paper').clientWidth - 28, o = q$('.cx-opts'), many = t.options.length > 1 || !!t.options[0].name; cls('.cx-opts', many); cls('.cx-line', !many);
  if (many) { o.innerHTML = t.options.map((x, i) => `<button type="button" data-cx="opt ${i}" aria-pressed="${i === K.opt}" aria-label="${x.name}">${x.short || x.name}</button>`).join('') + `<p>${t.options[K.opt].name}</p>`; }
  else show(q$('.cx-line'), t.shown, 20, W, 58);
  const w = PSUM.work(t, K.opt, K.off, opts()), c = q$('.cx-chips'); cls('.cx-chips', t.vals.length);
  c.innerHTML = t.vals.map((v, i) => { const on = !K.off.has(v.name); return `<button type="button" data-cx="val ${i}" aria-pressed="${on}" aria-label="${v.name} = ${esc(toText(v.nodes))} from line ${v.line}. ${on ? 'Take it out' : 'Put it back'}"><span class="cx-v"></span><small>line ${v.line}</small></button>`; }).join('');
  t.vals.forEach((v, i) => show(c.children[i].querySelector('.cx-v'), [...[...v.name].map((x, j) => (j ? null : { ...ch(x), ...(v.name.length > 1 ? { sub: [...v.name.slice(1)].map(ch) } : {}) })).filter(Boolean), ch('='), ...v.nodes], 15, 130, 28));
  const fill = many ? w.sum : w.sub; cls('.cx-fill', !!fill); if (fill) show(q$('.cx-fill'), many ? fill : [ch('='), ...fill], 19, W, 56);
}
function drawAnswer() {
  const r = result(), f = faces(r), slip = skin() === 'slip', live = !smart() && !K.done, box = q$('.cx-ans'), err = q$('.cx-err'), big = q$('.cx-big'), sub = q$('.cx-sub');
  const bad = K.tell || (r.error && (smart() || K.done) ? r.error : ''); err.textContent = bad; box.classList.toggle('live', live && !!f); box.classList.toggle('bad', !!bad); box.disabled = !(f && f.two);
  const tags = [];
  if (K.mode !== 'basic' || angles()) tags.push(b('deg', K.deg ? 'Angles in degrees. Change to radians' : 'Angles in radians. Change to degrees', 'cx-tag', K.deg ? 'Degrees' : 'Radians'));
  if (!smart() && nested() && !K.done) tags.push(b('step', 'Next: out of this box', 'cx-tag cx-next', 'Next ▸'));
  else if (K.mode === 'basic' && K.ans && !K.done) tags.push(b('ans', 'Put in the last answer', 'cx-tag', 'Ans'));
  q$('.cx-tags').innerHTML = (slip || smart() ? '' : go(f, 'cx-round')) + tags.join('');
  /* the buttons that put it on the page: The Slip and Intelligent name both answers; The Night Dial's round one takes the big one */
  const puts = q$('.cx-puts'); puts.hidden = !(slip || smart());
  if (!puts.hidden) {
    const w = K.put ? 'u' : f ? toText(f.main.nodes) + (f.sub ? '|' + toText(f.sub.nodes) : '') : '';
    if (puts._w !== w || !puts.children.length) { puts._w = w; puts.innerHTML = K.put ? go(f, 'cx-pb cx-main') : f ? putB('exact', f, true) + (f.two ? putB('approx', f, false) : '') : ''; puts.querySelectorAll('.cx-n').forEach(n => show(n, f[n.dataset.w].nodes, 17, 104, 34)); }
  }
  const room = box.parentElement.clientWidth - q$('.cx-tags').offsetWidth - 8, fs = slip ? 32 : 40, tall = slip ? 46 : 54;
  if (!f) { big._R = null; big.textContent = smart() || row().length || bad ? '' : '0'; big.style.cssText = ''; big.className = 'cx-big zero'; sub.hidden = true; }
  else {
    big.className = 'cx-big' + (f.main.rounded ? ' cx-about' : ''); sub.className = 'cx-sub' + (f.sub && f.sub.rounded ? ' cx-about' : ' cx-equal'); sub.hidden = !f.sub;
    if (f.sub) { sub._in = sub._in || sub.appendChild(document.createElement('span')); show(sub._in, f.sub.nodes, slip ? 16 : 15, Math.min(110, room * 0.42), 40); }
    if (!big._in) { big.textContent = ''; big._in = big.appendChild(document.createElement('span')); }
    const most = Math.max(70, room - (f.sub ? sub.offsetWidth + 10 : 0) - (f.main.rounded ? 24 : 0)), size = w => show(big._in, f.main.nodes, live ? fs * 0.72 : fs, w, tall, 0.4); size(most);
    /* never a part of a number: the big one gives way first, and with no room for both the second is left out (a tap still changes them round) */
    const cut = () => { const b1 = box.getBoundingClientRect(), s1 = sub.getBoundingClientRect(), i1 = sub._in.getBoundingClientRect(); return Math.max(i1.right - s1.right, s1.left - i1.left, b1.left - s1.left, sub.scrollWidth - sub.clientWidth); };
    if (f.sub) { const c = cut(); if (c > 1) { size(Math.max(70, most - c - 4)); if (cut() > 1) { sub.hidden = true; size(Math.max(70, room - (f.main.rounded ? 24 : 0))); } } }
  }
  if (!f) big._in = null;
  const says = K.put ? 'Put on the page.' : bad || (f && (K.done || smart()) ? `${f.main.rounded ? 'About ' : ''}${toText(f.main.nodes)}${f.sub ? `, ${f.sub.rounded ? 'about' : 'exactly'} ${toText(f.sub.nodes)}` : ''}` : ''), live$ = q$('.cx-live'); if (live$.textContent !== says) live$.textContent = says;
}
const angles = () => /sin|cos|tan|cot|sec/.test(toText(row()));
const go = (f, c) => (K.put ? b('undo', 'Take it off the page', c, svg(IC.undo, 21, 2.1) + '<span>Undo</span>') : f ? b('put', 'Put it on the page', c, svg(IC.put, 22, 2.1)) : `<span class="${c}"></span>`);
const putB = (w, f, main) => { const one = !f.two, k = one ? (f.exact ? 'exact' : 'approx') : w; return b('put ' + k, `Put ${esc(toText(f[k].nodes))} on the page`, 'cx-pb' + (main ? ' cx-main' : ''), `${svg(IC.put, 17, 2)}<span>Put</span><span class="cx-n" data-w="${k}"></span>`); };

/* the earlier sums, and The Night Dial's modes */
function pop() {
  const p = q$('.cx-pop'); if (!p) return; const want = K.view || ''; if (p.dataset.v === want && (want !== 'hist' || p._h === K.hist)) return;
  p.dataset.v = want; p._h = K.hist; p.hidden = !want; q$('.cx-clock')?.setAttribute('aria-expanded', want === 'hist'); q$('.cx-modes')?.setAttribute('aria-expanded', want === 'menu');
  if (want === 'menu') p.innerHTML = MODES.map(([k, n, d]) => b('mode ' + k, n, 'cx-m', `${svg(IC.tick, 18, 2.4)}<span>${n}<small>${d}</small></span>`, ` aria-pressed="${k === K.mode}"`)).join('');
  if (want === 'hist') {
    p.innerHTML = h('cx-ph', `<b>Earlier sums</b>${b('hist', 'Close the list', 'cx-i', svg(IC.close, 18))}`) + (K.hist.length ? K.hist.map((x, i) => `<button type="button" data-cx="back ${i}" class="cx-h" aria-label="${esc(toText(x.s))}"><span></span><span></span></button>`).join('') + b('wipe', 'Clear the list', 'cx-w', 'Clear the list') : '<p>Your last 50 sums stay here.</p>'); p.scrollTop = 0;
    const list = [...p.querySelectorAll('.cx-h')], W = p.clientWidth - 40, some = i => { for (const n = i + 10; i < n && i < list.length; i++) { const x = K.hist[i], f = faces(calcRow(x.s, { deg: x.deg, dp: K.dp, ans: x.ans, names: x.names })), [l, r] = list[i].children; show(l, x.s, 16, W * 0.58, 40); if (f) show(r, f.main.rounded ? [ch('≈'), ...f.main.nodes] : f.main.nodes, 17, W * 0.38, 40); } if (i < list.length) setTimeout(() => { if (p.dataset.v === 'hist' && list[i].isConnected) some(i); }, 16); };
    some(0);
  }
}

/* ---------- where the card is (CALC-01): moved by its heading, kept as a part of the free room, so it fits any screen ---------- */
function area() { const w = g$('#app > .work'), st = g$('.pgst'); if (!w || !st) return null; const o = w.getBoundingClientRect(), r = st.getBoundingClientRect(); return { l: r.left - o.left, t: r.top - o.top, w: r.width, h: r.height }; }
/* on its side the keys stand beside the sum: known before the sum is drawn, whose room it changes */
const beside$ = () => K.el.classList.toggle('cx-side', wide() && S.calc === 'open' && !smart());
function place() {
  const el = K.el; if (!el || !el.isConnected) return; const hide = !!(S.panel || S.pnav); el.hidden = hide; if (hide) return;
  const a = area(); if (!a || !a.w) return;
  beside$(); el.style.maxWidth = a.w - 2 * GAP + 'px';
  const W = el.offsetWidth, H = el.offsetHeight, s = S.calc === 'open' ? Math.min(1, (a.h - 12) / H) : 1, fx = Math.max(0, a.w - 2 * GAP - W * s), fy = Math.max(0, a.h - 12 - H * s);
  el.style.left = a.l + GAP + fx * K.at.x + 'px'; el.style.top = a.t + 6 + fy * K.at.y + 'px'; el.style.setProperty('--s', s.toFixed(4)); K.room = { fx, fy };
  const box = [S.calc, K.mode, Math.round(a.w), Math.round(a.h), Math.round(H)].join(); if (box !== K.box) { K.box = box; if (S.calc === 'open') clear(); }
}
/* how much of the page's foot the card covers: that much more can be scrolled (main.js fit) */
function cover() {
  const st = g$('#stage'), el = K.el; if (S.calc !== 'open' || !el || !el.isConnected || el.hidden || !st) return 0;
  const s = st.getBoundingClientRect(), r = el.getBoundingClientRect(); return r.top - s.top > s.bottom - r.bottom ? Math.max(0, s.bottom - r.top) : 0;
}
/* the place the answer will go to is never under the card: the page moves the least that shows it (CALC-13) */
let QUIET = false;
function clear() {
  if (QUIET || S.calc !== 'open') return; QUIET = true;
  try {
    fit(); const g = glow(), st = g$('#stage'), el = K.el; if (!g || !st || el.hidden) return;
    const r = g.getBoundingClientRect(), c = el.getBoundingClientRect(), s = st.getBoundingClientRect(), over = r.right > c.left && r.left < c.right;
    const up = c.top - s.top, down = s.bottom - c.bottom, lo = over && up >= down ? c.top : s.bottom, hi = over && up < down ? c.bottom : s.top;
    if (r.bottom > lo - 10) st.scrollTop += r.bottom - lo + 10; else if (r.top < hi + 10) st.scrollTop -= hi + 10 - r.top;
  } finally { QUIET = false; }
}
/* the place that waits for the answer, lit on the page */
function glow() {
  let g = g$('.cxglow'); const on = S.calc && !S.panel && !S.pnav && !K.put && !NB2.state.pick && (S.calc === 'open' || !S.kb) && faces(result()), p = on && NB2.calc.place(need()), page = NB2.calc.page();
  if (!p || p.full || !page) { if (g) g.remove(); return null; }
  if (!g || g.parentElement !== page) { if (g) g.remove(); g = document.createElement('i'); g.className = 'cxglow'; g.setAttribute('aria-hidden', 'true'); page.appendChild(g); }
  Object.assign(g.style, { left: p.box.l + 'px', top: p.box.t + 'px', width: p.box.w + 'px', height: p.box.h + 'px' }); g.dataset.kind = p.kind; return g;
}
const need = () => { const f = faces(result()); return f ? Math.max(40, Math.min(300, toText(f.main.nodes).length * DATA.fs * 0.56 + 20)) : 60; };

/* ---------- putting it on the page, reading the page ---------- */
function put(which) {
  const r = result(), f = faces(r); if (!f) return; const face = which && f[which] ? f[which] : f.main;
  const sum = smart() ? (w => w.sub || w.sum)(PSUM.work(K.take, K.opt, K.off, opts())) : row();
  const was = NB2.state.ed.ed.cursor;
  const src = smart() ? null : source(sum), how = src && src.key === NB2.calc.key() && Object.keys(src.names).length ? { sum: src.sum, names: src.names, deg: src.deg ? 1 : 0, dp: K.dp, exact: face.nodes === r.exact ? 1 : 0 } : null;
  if (!NB2.calc.put(face.nodes, face.rounded, need(), how)) return draw();
  if (smart()) note(sum, r, null, false); else if (!K.done) { K.done = true; note(sum, r, usesAns(sum) ? K.ans : null, true); }
  K.put = { was }; K.seen = NB2.calc.doc(); navigator.vibrate && navigator.vibrate(8); draw(); shown();
}
/* what was just written stays in sight, above or below the card */
function shown() {
  const c = g$('#caret'), st = g$('#stage'), el = K.el; if (S.calc !== 'open' || !c || !st || !el) return;
  const r = c.getBoundingClientRect(), k = el.getBoundingClientRect(), s = st.getBoundingClientRect(), up = k.top - s.top >= s.bottom - k.bottom;
  if (up && r.bottom > k.top - 14) st.scrollTop += r.bottom - k.top + 14; else if (!up && r.top < k.bottom + 14) st.scrollTop -= k.bottom + 14 - r.top;
}
/* the line he is on. What cannot be read is said, and the card stays as it was (CALC-12) */
function takeLine() {
  const t = NB2.calc.read(opts(), !K.take); K.seen = NB2.calc.doc(); K.why = '';
  if (!t) { K.why = K.take ? '' : 'Tap a line with a sum on it, or a box of a table.'; return; }
  if (t.why) { K.why = t.why; return; }
  K.take = t; K.opt = 0; K.off = new Set(); K.dec = false;
}
/* the page changed under the card (Undo, writing with it folded): the same line is read again */
function again() {
  const doc = NB2.calc.doc(); if (!K.take || doc === K.seen) return; K.seen = doc;
  if (!K.take.ids) return; const t = NB2.calc.again(K.take.ids, opts()); if (t && !t.why) { K.take = t; }
}
function setMode(m) {
  if (!MODES.some(x => x[0] === m)) return; K.view = null; K.put = false; K.inv = false; const was = K.mode; K.mode = m;
  if (m === 'smart' && was !== 'smart') { K.dec = false; K.take = null; takeLine(); }
  frame(); keep(); draw();
}

const ACT = {
  close: () => CALC.close(), fold: () => CALC.fold(), unfold: () => CALC.unfold(), hist: () => { K.view = K.view === 'hist' ? null : 'hist'; draw(); }, menu: () => { K.view = K.view === 'menu' ? null : 'menu'; draw(); },
  mode: setMode, del: () => press('del'), swap: () => { K.dec = !K.dec; draw(); }, deg: () => { K.deg = !K.deg; K.put = false; if (smart()) { const why = K.why; if (K.take && K.take.ids) { K.seen = null; again(); } K.why = why; } keep(); draw(); },
  step: () => { step(); draw(); }, ans: () => press('Ans'), put, undo: () => { const p = K.put; K.put = false; NB2.undo(); if (p) NB2.calc.at(p.was); draw(); },
  opt: i => { K.opt = +i; K.put = false; K.dec = false; draw(); }, val: i => { const v = K.take.vals[+i]; if (K.off.has(v.name)) K.off.delete(v.name); else K.off.add(v.name); K.put = false; draw(); },
  change: () => { const w = PSUM.work(K.take, K.opt, K.off, opts()); load(bare(w.sub || w.sum)); K.dec = false; setMode('sci'); },
  back: i => { const x = K.hist[+i]; if (!x) return; K.deg = x.deg; if (x.ans) K.ans = x.ans; K.ansSrc = null; K.from = {}; K.names = { ...(x.names || {}) }; K.last = null; load(x.s); K.view = null; K.put = false; K.dec = false; if (smart()) setMode('sci'); else draw(); },
  wipe: () => { K.hist = []; K.view = null; keep(); draw(); },
};

/* ---------- touches ---------- */
/* the touch a key has already answered: the click that ends it, however late, presses nothing. (By the clock, a slow phone or a key
   held for a second pressed twice: fixed in 0.15.0) */
let TOOK = null;
function bind(el) {
  const run = e => { const t = e.target.closest('[data-cx]'); if (!t || t.disabled) return; const [a, v] = t.dataset.cx.split(' '); ACT[a](v); };
  /* the keys answer as the finger lands, so two thumbs can type fast; ⌫ held goes on */
  let hold = 0, last = null; const stop = () => { clearTimeout(hold); hold = 0; el.querySelectorAll('.down').forEach(x => x.classList.remove('down')); };
  el.addEventListener('pointerdown', e => {
    MOVED = false; if (e.pointerType === 'mouse' && e.button !== 0) return; e.stopPropagation();
    const k = e.target.closest('[data-k]'), d = e.target.closest('.cx-del'); if (!k && !d) return;
    e.preventDefault(); stop(); (k || d).classList.add('down'); TOOK = e.pointerId; last = k ? k.dataset.k : 'del'; press(last);
    if (d) { const more = () => { press('del'); hold = setTimeout(more, 90); }; hold = setTimeout(more, 420); }
  });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, stop); el.addEventListener('pointercancel', () => { TOOK = null; });
  el.addEventListener('click', e => {
    e.stopPropagation(); if (MOVED) return; const k = e.target.closest('[data-k]'), d = e.target.closest('.cx-del');
    if (k || d) { const mine = TOOK !== null && (!(e.pointerId > 0) && e.detail > 0 || e.pointerId === TOOK); TOOK = null; if (!mine) press(k ? k.dataset.k : 'del'); return; }      /* a screen reader or a hardware key: a click with no finger before it */
    if (K.view && !e.target.closest('.cx-pop,.cx-clock,.cx-modes')) { K.view = null; if (!e.target.closest('[data-cx]')) return draw(); }
    run(e);
  });
  drag(el); slide(el);
}
/* set by a drag until the next touch: the click that ends a drag presses nothing */
let MOVED = false;
function drag(el) {
  let g = null;
  el.addEventListener('pointerdown', e => { if (e.target.closest('.cx-head,.cx-strip')) { const r = K.room || { fx: 0, fy: 0 }; g = { id: e.pointerId, x: e.clientX, y: e.clientY, l: r.fx * K.at.x, t: r.fy * K.at.y, on: false }; } });
  el.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.on) { if (Math.hypot(dx, dy) < 8) return; g.on = true; try { el.setPointerCapture(g.id); } catch (x) {} el.classList.add('cx-moving'); }
    const r = K.room, f = (v, m, was) => (m > 0 ? Math.max(0, Math.min(1, v / m)) : was); K.at = { x: f(g.l + dx, r.fx, K.at.x), y: f(g.t + dy, r.fy, K.at.y) }; place();
  });
  const end = () => { if (g && g.on) { MOVED = true; el.classList.remove('cx-moving'); K.at = { x: +K.at.x.toFixed(3), y: +K.at.y.toFixed(3) }; keep(); clear(); } g = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
/* a tap in the sum puts the cursor there; a finger drawn along it moves the cursor, as on the space key */
function slide(el) {
  let g = null;
  el.addEventListener('pointerdown', e => { const s = e.target.closest('.cx-sum'); if (s) g = { x: e.clientX, at: e.clientX, y: e.clientY, on: false }; });
  el.addEventListener('pointermove', e => { if (!g) return; const d = e.clientX - g.at; if (Math.abs(d) > 14) { g.on = true; g.at = e.clientX; K.done = false; if (row().length) K.ed.move(d < 0 ? 'left' : 'right'); draw(); } });
  el.addEventListener('pointercancel', () => { g = null; });
  el.addEventListener('pointerup', e => {
    const was = g; g = null; if (!was || was.on || !row().length || !K.R) return; K.done = false; K.put = false;
    const id = K.ed.ed.doc.order[0], t = document.elementsFromPoint(was.x, was.y).find(n => K.R.page.contains(n) && n.closest('.row[data-ref]')), c = t && K.R.hit(t, was.x, was.y), blk = K.R.page.querySelector('.blk').getBoundingClientRect();
    K.ed.setCursor(c && !isFree(c) ? c : cursorAt(id, 'root', row(), was.x < blk.left + 6 ? 0 : row().length)); draw();
  });
}

/* ---------- a side or an angle of a figure, tapped on the page (CALC-06) ---------- */
/* what it is called in a sum, its value, and how that is said; or why it cannot be used */
function partOf(p) {
  const el = NB2.fig.el(p.node), g = el && el._g, f = el && el._f, s = el && el._s; if (!g || !f || !s) return null;
  const id = partAt(g, p.x, p.y, 18), q = id && FIG.partOf(f, id); if (!q || (q.t !== 'seg' && q.t !== 'ang')) return null;
  const one = q.t === 'ang' && !FIG.isBrg(q) && FIG.parts(f).filter(x => x.t === 'ang' && x.of[1] === q.of[1]).length === 1, name = q.t === 'ang' ? '∠' + (one ? FIG.nameOf(f, q.of[1]) : FIG.wordOf(f, id)) : FIG.wordOf(f, id);
  const val = f.val[id], t = val && val.t; if (!NAME.test(name)) return null; if (s.err) return { why: 'These values do not make a shape.' };
  if (t && !FIG.exactAt(f, id)) return { why: `${name} is ${t}. It has no number yet.` };
  const v = valueOf(f, s, id, calcRow); if (!v) return { why: `${name} is not known yet.` }; const w = v.w, u = v.unit;
  return { name, id, node: p.node, value: asValue(v, unitOf), says: `${w && !w.exact ? '≈ ' : ''}${FIG.isBrg(q) ? (t ? FIG.valText(f, id) : FIG.brgText(f, w.n)) : t ? FIG.shown(t, q.t === 'ang' ? '°' : u ? ' ' + u : '') : toText(w.nodes) + (q.t === 'ang' ? '°' : u ? ' ' + u : '')}` };
}
/* does a × belong between what stands before the cursor and the part? */
function follows() { const e = K.ed.ed, l = !isFree(e.cursor) && locate(e.doc, e.cursor), n = l && l.row[l.idx - 1]; if (!n) return false; return n.type !== 'char' ? n.type !== 'space' && n.type !== 'gap' : /^[0-9.!%°π]$/.test(n.v) || [...n.v].length > 1; }
const same = (a, b) => JSON.stringify(pack(a)) === JSON.stringify(pack(b));
function side(p) {
  const x = partOf(p); K.put = false; K.view = null; K.tell = ''; if (!x) return CALC.tapped();
  if (smart()) { load([]); K.names = {}; setMode('sci'); }
  if (x.why) { K.tell = x.why; navigator.vibrate && navigator.vibrate(20); return draw(); }
  if (K.done) { K.done = false; onward(); load([]); } K.dec = false; if (!row().length) K.names = {};
  if (count(row()) >= MAXN) return draw(); if (follows()) K.ed.type('×', 'math');
  /* another figure's AB is in this sum already: this one goes in as its number, so neither is taken for the other */
  if (K.names[x.name] && uses(row(), x.name) && !same(K.names[x.name], x.value)) { const u = x.value.u, n = calcRow([ch('Ans')], { ans: { n: x.value.n, x: x.value.x }, dp: 6 }), _ = (K.loose = true), r = pasteNodes(K.ed.ed.doc, K.ed.ed.cursor, null, [{ type: 'paren', open: '(', close: ')', body: [...bare(n.exact || n.approx), ...(u ? [{ type: 'space' }, ...[...u.s].map(ch)] : [])] }]); if (r) { const d = r.doc; K.ed = createEditor({ doc: d, x: 0, y: 0 }); K.ed.setCursor(r.cursor); } }
  else { const f = K.from[x.name], key = NB2.calc.key(); if (f && uses(row(), x.name) && (f.node !== x.node || f.key !== key)) K.loose = true; K.from = { ...K.from, [x.name]: { node: x.node, id: x.id, key, value: x.value } }; K.names = { ...K.names, [x.name]: x.value }; K.ed.type(x.name, 'math'); K.last = x; }
  navigator.vibrate && navigator.vibrate(8); draw();
}

/* ---------- opening, folding, closing ---------- */
const CSS = new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/calc.css', import.meta.url).href; l.onload = ok; l.onerror = no; document.head.appendChild(l); });
function away() { stopHolds(); if (S.kb) K.kb = true; S.kb = false; S.cur = true; S.bars = false; }
const CALC = {
  ready: CSS, state: K, press, result: () => faces(result()), KEYS,
  toggle() { if (!S.calc && window.EXER && EXER.resting('calc')) return; if (S.calc === 'open') return CALC.close(); if (S.calc === 'fold') return CALC.unfold(); CALC.open(); },
  open() {
    if (!K.ed) read();
    if (!K.el) { K.el = document.createElement('div'); K.el.id = 'calc'; K.el.setAttribute('role', 'dialog'); bind(K.el); }
    K.kb = false; NB2.menusOff(); away(); S.calc = 'open'; K.view = null; K.put = false; K.inv = false; K.dec = false; K.take = null; if (smart()) takeLine();
    frame(); render(); if (!CALM) { K.el.classList.add('in'); K.el.addEventListener('animationend', () => K.el.classList.remove('in'), { once: true }); }
  },
  fold() { S.calc = 'fold'; K.view = null; keep(); frame(); render(); },
  unfold() { NB2.menusOff(); K.kb = false; away(); S.calc = 'open'; K.put = false; frame(); render(); if (smart()) { if (K.take && K.take.ids) again(); else takeLine(); draw(); } },
  /* gone: the notebook is closing too, nothing is drawn */
  close(gone) {
    if (!S.calc) return; const el = K.el, kb = K.kb && S.calc === 'open'; S.calc = null; K.view = null; keep(); g$('.cxglow')?.remove(); el.remove(); if (gone) return;
    if (kb) { S.kb = true; kbOpened(); } K.kb = false; render();
  },
  /* his keys opened (a tap with it folded, or ▴): an open card folds out of their way */
  keysOpened() { if (S.calc === 'open') { S.calc = 'fold'; K.view = null; frame(); } },
  /* Back: the list or the modes first, then the card; folded, only once the keys are closed (DESK-05) */
  back(late) { if (!S.calc) return false; if (S.calc === 'fold') { if (!late) return false; CALC.close(); return true; } if (K.view) { K.view = null; draw(); } else CALC.close(); return true; },
  /* main.js render(): the frame round the page was drawn again */
  mount() {
    const el = K.el; if (!S.calc || S.screen !== 'book2') { if (el) el.remove(); return; }
    const w = g$('#app > .work'); if (!w) return; if (el.parentElement !== w) w.appendChild(el); K.box = ''; draw();
  },
  place, cover, keep, side,
  /* the tool's settings (desk.js) were changed: DATA.calc is read again, what is being typed stays */
  changed() { const d = DATA.calc; K.dp = [2, 3, 4, 6].includes(d.dp) ? d.dp : 3; K.at = { x: d.x ?? 1, y: d.y ?? 1 }; if (K.deg !== (d.deg !== 0)) { K.deg = !K.deg; if (K.take && K.take.ids) { K.seen = null; again(); } } K.put = false; K.view = null; keep(); if (S.calc) { frame(); K.box = ''; draw(); } },
  /* nb2.js drew the page */
  drawn() { if (!K.el || !K.el.isConnected) return; if (smart() && S.calc === 'open') { const was = K.take; again(); if (K.take !== was) return draw(); } glow(); },
  /* a tap on the page with the card open (nb2.js tap) */
  tapped() { K.put = false; K.tell = ''; K.view = null; if (smart()) takeLine(); draw(); clear(); },
};
NB2.calc.use(PSUM); window.CALC = CALC;
