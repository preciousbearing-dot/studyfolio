/* Working on a number line (spec tools.md DIA-05): ends placed by touch, open or closed, or an inequality typed and drawn.
   engine/nlinefig.js holds what it is; shapes.js hands it over to here, as it does a graph. */
import * as F from '../engine/nlinefig.js';

const IC = {
  open: '<circle cx="12" cy="12" r="5.500"/>', shut: '<circle cx="12" cy="12" r="5.500" fill="currentColor"/>', left: '<path d="M20 12H5M10 6.500 4.500 12l5.500 5.500"/>', right: '<path d="M4 12h15M14 6.500l5.500 5.500-5.500 5.500"/>', type: '<path d="M10 6 4 12l6 6M14 19h6"/>', axis: '<path d="M2.500 12h19M7 9v6M12 9v6M17 9v6"/>', read: '<path d="M4 6h16M4 11h16M4 16h9"/>', ints: '<circle cx="5" cy="12" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="19" cy="12" r="1.600"/>', add: '<path d="M4 17h16M4 10h9M17 6v8M13 10h8"/>', wipe: '<path d="M4 17h16M8 6l7 7M15 6l-7 7"/>', and: '<path d="M4 8h11M9 14h11M9 4v14M15 4v14"/>', or: '<path d="M4 8h9M12 14h8M4 19h16"/>',
};
/* Q: { block, node, part: { r, i, e }, row, start: { r, v, c }, text: { t, at }, ax: { at, t, fresh }, bar, note, bad, live } */
let Q = null, X = null;
const fig = () => Q && NB2.fig.get(Q.block, Q.node), draw = () => { NB2.fig.draw(); if (Q && Q.go) { Q.go = false; NB2.fig.see(); } }, put = (f, key) => f && NB2.fig.put(Q.block, Q.node, f, key);
const tell = (t, bad) => { Q.note = t; Q.bad = !!bad; }, no = t => { tell(t, true); X.buzz(24); draw(); return true; };
function light(p) { Object.assign(Q, { part: p, start: null, text: null, ax: null, bar: false, note: null, bad: false, go: !!p }); if (p) Q.row = p.r; }
const row = f => { if (!(Q.row < f.rows.length)) Q.row = f.rows.length - 1; return Q.row; }, idOf = p => (p ? `${p.r}_${p.i}_${p.e}` : null), here = f => f.rows[Q.part.r][Q.part.i];
/* the same end again after the row was made tidy */
function again(r, e, v) { const f = fig(), i = F.find(f, r, e, v), j = i < 0 ? F.find(f, r, e === 'a' ? 'b' : 'a', v) : i; light(j < 0 ? null : { r, i: j, e: i < 0 ? (e === 'a' ? 'b' : 'a') : e }); }
const CODE = { '*': '×', '-': '−' };
function sign(code, arg, t) { const c = code === 'tx' ? arg : code === 'ch' ? NB2.fig.text(arg) : null; if (c !== null) return CODE[c] || c; if (code !== 's') return null; const k = arg[0]; if (k === 'sqrt') return '√'; if (k === 'frac' || k === 'fracs') return '/'; if (k === 'paren') return t.split('(').length > t.split(')').length ? ')' : '('; return null; }

/* ---------- keys ---------- */
function key(code, arg) {
  const f = fig(); if (!f) return false; if (Q.text) return textKey(code, arg); if (Q.ax) return axKey(code, arg);
  if (Q.start) { const s = Q.start; if (code === 'left' || code === 'right') { s.v = F.snap(f, F.dims(f).to(s.v + (code === 'left' ? -1 : 1) * f.ax[2])); draw(); return true; } if (code === 'next') { light(null); draw(); return true; } if (code === 'del' || code === 'delword') { light(null); draw(); return true; } return no('Choose a way, or touch where it ends.'); }
  if (Q.part) { const p = here(f), v = p[Q.part.e]; if (code === 'left' || code === 'right') { const { r, i, e } = Q.part, to = v + (code === 'left' ? -1 : 1) * f.ax[2]; if (to < f.ax[0] - 1e-9 || to > f.ax[1] + 1e-9) return no('That is the end of the line. The line, under •••, makes it longer.'); const g = F.moveEnd(f, r, i, e, to); if (!g) return no('It has met the next one.'); put(g, 'e' + idOf(Q.part)); again(r, e, to); draw(); return true; }
    if (code === 'del' || code === 'delword') { put(F.dropPiece(f, Q.part.r, Q.part.i)); light(null); draw(); return true; } if (code === 'next') { light(null); draw(); return true; } if (code === 'up' || code === 'down') { light(null); return false; } return no('The arrows move it. Touch it again to open or close it.'); }
  if (code === 'del' || code === 'delword') { if (F.blank(f) && f.rows.length < 2) { drop(); return true; } const r = row(f), l = f.rows[r]; if (l.length) put(F.dropPiece(f, r, l.length - 1)); else if (f.rows.length > 1) put(F.dropRow(f, r)); draw(); return true; } Q.bar = false; return false;
}
/* ---------- an inequality typed ---------- */
function openText(t = '') { light(null); Q.text = { t, at: t.length }; if (S.tab !== 'Basic' && S.tab !== 'Algebra') { S.tab = 'Basic'; keys(); } draw(); }
function textKey(code, arg) {
  const w = Q.text, set = (t, at) => { if (t.length > 40) return no('Up to 40 signs.'); w.t = t; w.at = at; Q.note = null; Q.bad = false; draw(); return true; }; if (code === 'next') return endText(); if (code === 'left' || code === 'right') { w.at = Math.max(0, Math.min(w.t.length, w.at + (code === 'left' ? -1 : 1))); draw(); return true; } if (code === 'up' || code === 'down') return true;
  if (code === 'del') { if (!w.t) { light(null); draw(); return true; } const n = /( or | and )$/.exec(w.t.slice(0, w.at)), k = n ? n[0].length : 1; return w.at ? set(w.t.slice(0, w.at - k) + w.t.slice(w.at), w.at - k) : true; } if (code === 'delword') return set('', 0);
  const t = code === 'paste' ? String(arg).replace(/\s+/g, ' ').trim() : sign(code, arg, w.t); if (t === null || !/^[\p{Ll}\d .,+−×÷/√()²π<>≤≥=≠-]*$/u.test(t)) return no('That sign does not go in here.'); return set(w.t.slice(0, w.at) + t + w.t.slice(w.at), w.at + t.length);
}
function endText() { const f = fig(), t = Q.text.t.trim(); if (!t) { light(null); draw(); return true; } const s = F.read(t); if (s.why) return no(s.why + '.'); if (!s.set.length) return no(`No value of ${s.x} fits that.`); if (s.set.length > F.PIECES) return no(`Up to ${F.PIECES} pieces on a line.`); const r = row(f), was = J(f.ax); put(F.setRow(f, r, s.set, s.x)); light(null); if (J(fig().ax) !== was) tell('The line was changed to show it. The line, under •••, is yours to set.'); draw(); return true; }
const J = JSON.stringify;
/* ---------- the line: from, to, steps ---------- */
function openAx(f) { light(null); Q.ax = { at: 0, t: f.ax.map(F.show), fresh: true }; if (S.tab === 'ABC') { S.tab = 'Basic'; keys(); } draw(); }
function axKey(code, arg) {
  const A = Q.ax; Q.note = null; Q.bad = false; if (code === 'next') { if (A.at < 2) { A.at++; A.fresh = true; draw(); return true; } return endAx(); } if (['left', 'right', 'up', 'down'].includes(code)) { A.at = (A.at + (code === 'left' || code === 'up' ? 2 : 1)) % 3; A.fresh = true; draw(); return true; }
  if (code === 'del' || code === 'delword') { A.t[A.at] = code === 'delword' ? '' : A.t[A.at].slice(0, -1); A.fresh = false; draw(); return true; } const now = A.fresh ? '' : A.t[A.at], t = sign(code, arg, now), c = t && F.cell(now + t); if (!t || c.why && !c.unfinished) return no(c ? c.why + '.' : 'A number, such as −10 or 0.5.'); A.t[A.at] = now + t; A.fresh = false; draw(); return true;
}
function endAx() { const f = fig(), v = Q.ax.t.map(t => (t ? F.num(t) : undefined)), e = v.findIndex(q => q === undefined); if (e >= 0) { Q.ax.at = e; return no('Type a number.'); } const w = F.axisBad(...v); if (w) return no(w.replace(/One square stands for/, 'A step is') + '.'); const g = F.clean({ ...f, ax: v }), n = f.rows.flat().flatMap(p => [p.a, p.b]).filter(q => q !== null); if (n.some(q => q < g.ax[0] || q > g.ax[1])) return no(`${F.show(n.find(q => q < g.ax[0] || q > g.ax[1]))} would be off the line.`); put(g); light(null); if (J(g.ax) !== J(v)) tell('The line runs on to the next whole step.'); draw(); return true; }

/* ---------- the card ---------- */
function drop() { const b = Q.block; stop(); NB2.fig.drop(b); }
function size(f, by) { const l = ['s', 'm', 'l'], i = l.indexOf(f.size) + by; if (!l[i]) return no(by < 0 ? 'That is the shortest.' : 'That is the longest.'); put(F.clean({ ...f, size: l[i] })); draw(); }
function run(p) { const s = Q.start, f = fig(), g = F.addPiece(f, s.r, p); if (!g) return no(`Up to ${F.PIECES} pieces on a line.`); put(g); again(s.r, 'a', s.v); draw(); }
const say = t => { Q.bar = false; tell(t); draw(); };
const DO = {
  nmore: () => { Q.bar = !Q.bar; Q.note = null; draw(); }, ntype: () => openText(), ndraw: () => endText(), nput: (f, t) => textKey('tx', t.dataset.ns), naxis: f => openAx(f), naxdone: () => endAx(), ndone: () => { light(null); draw(); },
  nflip: f => { if (Q.start) { Q.start.c = !Q.start.c; return draw(); } const { r, i, e } = Q.part, v = here(f)[e]; put(F.flip(f, r, i, e)); again(r, e, v); draw(); }, ndel: () => key('del'),
  nleft: () => run({ a: null, ac: false, b: Q.start.v, bc: Q.start.c }), nright: () => run({ a: Q.start.v, ac: Q.start.c, b: null, bc: false }), nonly: () => run({ a: Q.start.v, ac: true, b: Q.start.v, bc: true }),
  nread: f => say(F.inSigns(f, row(f))), nints: f => { const w = F.wholes(f, row(f)); say(!w ? 'They go on without end.' : w === 'none' ? 'There is no whole number in it.' : `Whole numbers: ${w}`); }, nboth: f => say(`On every line: ${F.together(f, 'and')}`), neither: f => say(`On any line: ${F.together(f, 'or')}`),
  nadd: f => { const g = F.addRow(f); if (!g) return no(`Up to ${F.ROWS} lines.`); put(g); light(null); Q.row = g.rows.length - 1; tell('Touch the space above to start it, or type it.'); draw(); }, nwipe: f => { put(F.dropRow(f, row(f))); light(null); draw(); }, nsmall: f => size(f, -1), nlarge: f => size(f, 1), ngone: () => drop(),
};
function lineHtml(f) {
  const { b, svg, esc } = X, m = Q.note, msg = t => `<span class="fgm${m && Q.bad ? ' bad' : ''}">${esc(m || t)}</span>`, head = (t, s) => `<button type="button" data-fg="nmore" class="fgh" aria-label="${esc(t)}. ${Q.bar ? 'Close' : 'More'}" aria-expanded="${Q.bar}"><b>${esc(t)}</b>${msg(s)}</button>`;
  if (Q.text) { const w = Q.text, s = (c, n, t = c) => `<button type="button" class="ggb" data-fg="nput" data-ns="${esc(c)}" aria-label="${n}">${esc(t)}</button>`; return `<div class="gga vns"><div class="ggf"><div class="fgt" role="textbox" aria-label="The inequality: ${esc(w.t) || 'empty'}">${esc(w.t.slice(0, w.at))}<i class="fgc"></i>${esc(w.t.slice(w.at))}</div>${b('ndraw', 'Draw it on the line', 'Draw', 'fgp main')}</div><div class="vnk">${s(f.x, 'The letter ' + f.x)}${s('<', 'Less than')}${s('>', 'Greater than')}${s('≤', 'Less than or equal to')}${s('≥', 'Greater than or equal to')}${s(' or ', 'Or', 'or')}${s(' and ', 'And', 'and')}</div>${m ? msg('') : ''}</div>`; }
  if (Q.ax) { const A = Q.ax, box = i => `<button type="button" class="ggb${A.at === i ? ' on' : ''}" data-ax="${i}" aria-label="${['From', 'To', 'In steps of'][i]}: ${esc(A.t[i]) || 'empty'}">${esc(A.t[i])}${A.at === i && !A.fresh ? '<i class="fgc"></i>' : ''}</button>`; return `<div class="gga"><div class="ggr ggn"><span>from</span>${box(0)}<span>to</span>${box(1)}<span>in steps of</span>${box(2)}</div><div class="ggf">${msg('The numbers along the line.')}${b('naxdone', 'Use this line', 'Done', 'fgp main')}</div></div>`; }
  const dot = c => b('nflip', c ? 'Filled. Make it open' : 'Open. Fill it', svg(c ? IC.shut : IC.open, 24), 'fgi', ` aria-pressed="${!!c}"`);
  if (Q.start) return head(`Start at ${F.show(Q.start.v)}`, 'Which way? Or touch where it ends.') + dot(Q.start.c) + b('nleft', 'Everything to the left', svg(IC.left, 24), 'fgi') + b('nright', 'Everything to the right', svg(IC.right, 24), 'fgi') + b('nonly', 'Only this number', 'Only', 'fgp');
  if (Q.part) { const p = here(f), v = F.show(p[Q.part.e]), c = p[Q.part.e + 'c']; return head(p.a === p.b ? `Only ${v}` : `End at ${v}`, c ? `Filled: ${v} belongs.` : `Open: ${v} does not belong.`) + dot(c) + b('ndel', 'Take this piece off', svg(X.IC.del, 22), 'fgi') + b('ndone', 'Done', 'Done', 'fgp'); }
  const r = row(f), many = f.rows.length > 1 ? ['The line', 'First above', 'Second above', 'Third above'][r] : 'Number line'; return head(many, f.rows[r].length ? 'Touch an end to change it.' : 'Touch where it starts, or type it.') + b('ntype', 'Type an inequality', 'x < 3', 'fgp') + b('nmore', 'More', svg(Q.bar ? X.IC.shut : X.IC.more, 22), 'fgi', ` aria-expanded="${Q.bar}"`);
}
function barHtml(f) {
  if (!Q.bar || Q.text || Q.ax || Q.start) return ''; const { b, svg } = X, has = f.rows[row(f)].length, two = f.rows.filter(r => r.length).length > 1;
  const l = [['naxis', 'The line', IC.axis], ...(has ? [['nread', 'Read it', IC.read], ['nints', 'Whole numbers', IC.ints]] : []), ...(two ? [['nboth', 'On every line', IC.and], ['neither', 'On any line', IC.or]] : []), ['nadd', 'Add a line', IC.add], ...(has || f.rows.length > 1 ? [['nwipe', f.rows.length > 1 ? 'Remove line' : 'Clear', IC.wipe]] : []), ['nsmall', 'Shorter', X.IC.small], ['nlarge', 'Longer', X.IC.large], ['ngone', 'Delete', X.IC.del, 'danger']];
  return `<div class="fgbar two${l.length > 8 ? ' five' : ''}" role="toolbar" aria-label="Number line">${l.map(([a, n, d, c]) => b(a, n, svg(d) + `<span>${n}</span>`, c || '')).join('')}</div>`;
}

/* ---------- fingers ---------- */
const place = (cx, cy) => { const el = NB2.fig.el(Q.node), r = el.getBoundingClientRect(), k = NB2.fig.scale(); return [(cx - r.left) / k, (cy - r.top) / k]; };
function tap(p) {
  let f = fig(); if (!f) return; if (Q.text || Q.ax) { (Q.text ? endText : endAx)(); if (Q && (Q.text || Q.ax)) return; f = fig(); } const k = NB2.fig.scale(), h = F.hit(f, p.x, p.y, Math.max(14, 18 / k)); if (p.first) { if (h && h.e) light(h); return draw(); }
  if (Q.start) { const s = Q.start; if (!h) { light(null); return draw(); } const v = F.snap(f, p.x, k); X.buzz(); if (v === s.v) { s.c = !s.c; return draw(); } return run(v > s.v ? { a: s.v, ac: s.c, b: v, bc: s.c } : { a: v, ac: s.c, b: s.v, bc: s.c }); }
  if (!h) { const was = Q.part || Q.bar; light(null); if (!was) Q.bar = true; return draw(); } X.buzz(); if (h.e) { if (idOf(h) === idOf(Q.part)) return DO.nflip(f); light(h); return draw(); }
  light(null); Q.row = h.r; Q.start = { r: h.r, v: F.snap(f, p.x, k), c: false }; Q.go = true; draw();
}
/* the lit end follows his finger */
function grab(cx, cy) {
  const f0 = fig(), el = NB2.fig.el(Q.node), id = idOf(Q.part), q = el && el._g && id && el._g.pts[id]; if (!f0 || !q || Q.text || Q.ax) return null; const [x, y] = place(cx, cy), k = NB2.fig.scale(); if (Math.hypot(q[0] - x, q[1] - y) > 26 / k) return null; const off = q[0] - x, { r, i, e } = Q.part; let last = null, v = here(f0)[e]; const bare = F.clean({ ...f0, rows: f0.rows.map((l, n) => (n === r ? l.filter((_, j) => j !== i) : l)) });
  return X.drawn((px, py) => { const to = F.snap(bare, place(px, py)[0] + off, k), g = F.moveEnd(f0, r, i, e, to); if (g) { last = g; v = to; Q.live = g; Q.note = null; NB2.fig.frame(X.frame(state())); X.line(); X.loupe(NB2.fig.el(Q.node), id); } }, cancelled => { Q.live = null; X.loupe(null); if (!cancelled && last && put(last)) again(r, e, v); draw(); }, () => !!Q);
}
const state = () => Object.assign({ id: Q.node, part: idOf(Q.part), start: Q.start ? { ...Q.start } : null }, Q.live ? { fig: Q.live } : {});
function stop() { Q = null; }
export const NLINE = {
  lend(o) { X = o; }, get on() { return !!Q; }, get state() { return Q; }, fig, key, tap, grab, stop,
  sync(at) { if (!Q || Q.node !== at.node) Q = { block: at.block, node: at.node, part: null, row: 0, start: null, text: null, ax: null, bar: false, note: null, bad: false, live: null }; Q.block = at.block; const f = fig(), p = Q.part; if (p && !(f.rows[p.r] && f.rows[p.r][p.i] && f.rows[p.r][p.i][p.e] !== null)) Q.part = null; if (Q.start && !(Q.start.r < f.rows.length && Q.start.v >= f.ax[0] && Q.start.v <= f.ax[1])) Q.start = null; return state(); },
  begin() { light(null); Q.go = true; requestAnimationFrame(() => Q && NB2.fig.see()); }, reset() { if (Q) { Q.text = Q.ax = Q.start = null; Q.note = null; } },
  back() { if (!Q) return false; if (Q.bar) { Q.bar = false; draw(); return true; } if (Q.text || Q.ax || Q.start) { light(null); draw(); return true; } return false; },
  html: () => { const f = Q.live || fig(); return [lineHtml(f), barHtml(f), !!(Q.text || Q.ax)]; }, says: () => Q.note || '', word: () => (Q.text ? 'draw it' : Q.ax ? (Q.ax.at < 2 ? 'next box' : 'done') : Q.part || Q.start ? 'done' : 'next line'),
  act(a, t) { const f = fig(); if (t.dataset.ax) { if (!Q.ax) return true; Q.ax.at = +t.dataset.ax; Q.ax.fresh = true; Q.note = null; draw(); return true; } if (!DO[a]) return false; DO[a](f, t); return true; },
};
