/* Working on a graph (spec tools.md DIA-04): typing in its table, the axes, plotting with a finger, joining, reading off, and the
   separate Plot an equation. engine/graphfig.js holds what a graph is; shapes.js hands a graph over to here, so the page knows one
   thing to talk to (window.SHAPER). The graph under the cursor is the one being worked on. */
import * as F from '../engine/graphfig.js';

await F.needEq();

const g$ = s => document.querySelector(s);
const IC = {
  read: '<path d="M4 4v16h16M4 11h9v9" stroke-dasharray="3 2.500"/><circle cx="13" cy="11" r="2.200"/>',  axes: '<path d="M6 3v16h15M3.500 5.500 6 3l2.500 2.500M18.500 16.500 21 19l-2.500 2.500M10 17.500v3M14 17.500v3M4.500 14h3M4.500 10h3"/>', line: '<path d="M4 19 20 5"/><circle cx="8" cy="15.500" r="1.400"/><circle cx="16" cy="8.500" r="1.400"/>', curve: '<path d="M4 5c2 18 9 18 16 0"/>', dots: '<path d="m4 17 5-9 5 6 6-9"/><circle cx="9" cy="8" r="1.500"/><circle cx="14" cy="14" r="1.500"/>',
  open: '<path d="M4 5c2 18 9 18 16 0" stroke-dasharray="1 4"/>', eq: '<path d="M4 9h6M4 14h6M13 7l7 10M20 7l-7 10"/>', row: '<path d="M4 6h16v5H4zM12 14v7M8.500 17.500h7"/>', gone: '<path d="M4 6h16v5H4zM8.500 17.500h7"/>', col: '<path d="M4 5h5v14H4zM13 12h7M16.500 8.500v7"/>', nocol: '<path d="M4 5h5v14H4zM13 12h7"/>', name: '<path d="M6 19 12 5l6 14M8.200 14h7.600"/>',
};
/* Q: { block, node, part, draft, fresh, bar, note, bad, ax: the axes' card { at, t: six texts }, text: what is typed for a name or an equation { id, t, at }, read: { id, x } } */
let Q = null, X = null;          /* X: what shapes.js lends: { svg, IC, b, esc, drawn, loupe, buzz, frame } */
const fig = () => Q && NB2.fig.get(Q.block, Q.node), draw = () => { NB2.fig.draw(); if (Q && Q.go) { Q.go = false; NB2.fig.see(); } }, put = (f, key) => f && NB2.fig.put(Q.block, Q.node, f, key);
const tell = (t, bad) => { Q.note = t; Q.bad = !!bad; }, no = t => { tell(t, true); X.buzz(24); draw(); return true; };
function light(id) { if (Q.part && Q.part !== id) settleCell(); Q.part = id; Q.draft = null; Q.fresh = true; Q.bar = false; Q.note = null; Q.bad = false; Q.ax = null; Q.read = null; Q.text = null; const a = id && F.at(id); Q.go = !!a && a.t !== 'p'; if (a && a.r >= 0) Q.row = a.r; if (a && (a.t === 'name' || a.t === 'e')) Q.text = { id, t: F.textAt(fig(), id), at: 99 }; if (Q.text) Q.text.at = Q.text.t.length; }
/* a value he left half typed is not kept, and he is told */
function settleCell() { if (Q.draft) { const w = F.cell(Q.draft).why; Q.draft = null; if (w) Q.left = `${w}. It was not kept.`; } }
const row = f => { if (!(Q.row < f.rows.length)) Q.row = f.rows.length - 1; return Q.row; };
const textOf = f => (Q.draft !== null ? Q.draft : F.textAt(f, Q.part));

/* ---------- keys ---------- */
const CODE = { '*': '×', '·': '×', '-': '−', '÷': '÷' };
function sign(code, arg, t) {
  if (code === 'tx') return CODE[arg] || arg; if (code === 'ch') { const c = NB2.fig.text(arg); return CODE[c] || c; }
  if (code === 'sq') return arg === '2' ? '²' : arg === '3' ? '³' : `^(${arg})`; if (code !== 's') return null; const k = arg[0];
  if (k === 'sqrt') return '√'; if (k === 'frac' || k === 'fracs') return '/'; if (k === 'sup') return '^('; if (k !== 'paren') return null; return t.split('(').length > t.split(')').length && /[\d.π²³x)]$/.test(t) ? ')' : '(';
}
function key(code, arg) {
  const f = fig(); if (!f) return false; if (Q.left) Q.left = null; if (Q.ax) return axKey(code, arg); if (Q.text) return textKey(code, arg);
  if (Q.read) return readKey(code); const a = Q.part && F.at(Q.part);
  if (!a) { if (code === 'del' || code === 'delword') { if (F.blank(f)) { drop(); return true; } light(last(f)); draw(); return true; } if (code === 'left' || code === 'right') { light(code === 'right' ? 'x0' : last(f)); draw(); return true; } Q.bar = false; return false; }
  if (a.t === 'p') return pointKey(f, a, code);
  if (code === 'paste') { for (const c of [...String(arg).trim()].slice(0, 9)) if (c !== ' ' && !type(f, CODE[c] || c)) break; return true; }
  if (code === 'next') return next(f, a); if (code === 'left' || code === 'right') { const i = a.i + (code === 'left' ? -1 : 1), id = a.t === 'x' ? 'x' + i : `v${a.r}_${i}`; light(F.has(f, id) ? id : i < 0 ? (a.t === 'x' ? 'nx' : 'n' + a.r) : null); draw(); return true; }
  if (code === 'up' || code === 'down') { const r = (a.t === 'x' ? -1 : a.r) + (code === 'up' ? -1 : 1); light(r < -1 || r >= f.rows.length ? null : r < 0 ? 'x' + a.i : `v${r}_${a.i}`); draw(); return true; }
  if (code === 'del' || code === 'delword') return rub(f, code === 'delword');
  const t = sign(code, arg, Q.fresh ? '' : textOf(f)); if (t === null || !t.trim()) { if (t === null) no('A number, such as −3, 0.5 or 1/2.'); return true; } type(fig(), t); return true;
}
const last = f => `v${row(f)}_${Math.max(0, f.xs.length - 1)}`;
function type(f, ch) {
  const now = (Q.fresh ? '' : textOf(f)) + ch, c = F.cell(now); if (c.why && !c.unfinished) { no(c.why + '.'); return false; }
  Q.fresh = false; Q.note = null; Q.bad = false; if (c.why) { Q.draft = now; draw(); } else { Q.draft = null; if (F.textAt(f, Q.part) === now) draw(); else put(F.setText(f, Q.part, now), Q.part); } return true;
}
function rub(f, all) {
  const t = textOf(f), a = F.at(Q.part); if (!t) { const i = a.i - 1; light(i >= 0 ? (a.t === 'x' ? 'x' : `v${a.r}_`) + i : null); draw(); return true; }
  const now = all ? '' : t.slice(0, -1); Q.fresh = false; Q.note = null; Q.bad = false; if (!now || !F.cell(now).why) { Q.draft = null; if (!put(F.setText(f, Q.part, now), Q.part)) draw(); } else { Q.draft = now; if (F.textAt(f, Q.part)) put(F.setText(f, Q.part, ''), Q.part); draw(); } return true;
}
/* along the row, then to the row below. The values of x bring a new column as he needs it, and an empty one ends them */
function next(f, a) {
  if (Q.draft) return no(F.cell(Q.draft).why + '.');
  if (a.t === 'x') {
    if (a.i < f.xs.length - 1 && (f.xs[a.i] || !a.i)) { light('x' + (a.i + 1)); draw(); return true; }
    if (f.xs[a.i] && f.xs.every(Boolean) && f.xs.length < F.COLS && f.rows.every(r => !r.v[a.i])) { put(F.addCol(f)); light('x' + (a.i + 1)); draw(); return true; }
    const g = F.trimmed(f); if (g !== f) { Q.part = null; put(g); } light('v0_0'); draw(); return true;
  }
  const i = a.i + 1, g = fig(); if (i < g.xs.length) light(`v${a.r}_${i}`); else if (a.r < g.rows.length - 1) light(`v${a.r + 1}_0`); else light(null); draw(); return true;
}

/* ---------- names and equations: text with a cursor of its own ---------- */
function openText(id, t) { light(null); Q.text = { id, t, at: t.length }; if (!['Basic', 'Algebra', 'ABC'].includes(S.tab)) { S.tab = 'Basic'; keys(); } draw(); }
function textKey(code, arg) {
  const w = Q.text, max = w.id[0] === 'e' ? F.EQ_MAX : F.NAME_MAX, set = (t, at) => { if (t.length > max) return no(`Up to ${max} signs.`); w.t = t; w.at = at; Q.note = null; Q.bad = false; draw(); return true; };
  if (code === 'next') return endText(); if (code === 'left' || code === 'right') { w.at = Math.max(0, Math.min(w.t.length, w.at + (code === 'left' ? -1 : 1))); draw(); return true; } if (code === 'up' || code === 'down') { w.at = code === 'up' ? 0 : w.t.length; draw(); return true; }
  if (code === 'del') { if (!w.t) { light(null); draw(); return true; } return w.at ? set(w.t.slice(0, w.at - 1) + w.t.slice(w.at), w.at - 1) : true; } if (code === 'delword') return set(w.t.slice(w.at), 0);
  let t = code === 'paste' ? String(arg).replace(/\*/g, '×').replace(/-/g, '−').replace(/\s+/g, ' ').trim() : code === 's' && arg[0] === 'frac' ? '/' : sign(code, arg, w.t.slice(0, w.at)); if (t === null) return no('That key does not go in here.');
  if (/^(sin|cos|tan|log|ln)$/.test(t.trim())) t = t.trim() + '('; if (!F.TEXT.test(t)) return no('That sign does not go in here.'); return set(w.t.slice(0, w.at) + t + w.t.slice(w.at), w.at + t.length);
}
function endText() {
  const f = fig(), w = Q.text, t = w.t.trim(); if (w.id[0] !== 'e') { put(F.setText(f, w.id, t || (w.id === 'nx' ? 'x' : ''))); light(null); draw(); return true; }
  if (!t) { light(null); draw(); return true; } let e = F.eqn(t), u = t; const open = t.split('(').length - t.split(')').length; if (e.error && open > 0 && !F.eqn(t + ')'.repeat(open)).error) { u = t + ')'.repeat(open); e = F.eqn(u); } if (e.error) return no(e.error.replace(/\.?$/, '.'));
  const g = w.id === 'enew' ? F.addEq(f, u) : F.setText(f, w.id, u); if (!g) return no(`A graph holds up to ${F.EQS} equations.`); put(g); light(null); const c = F.curves(g).find(q => q.name === u); if (c && !F.strokes(g, c).length) tell('It does not come onto this paper. Touch Axes to see more.'); draw(); return true;
}

/* ---------- the axes: from, to, and what one square of 2 cm stands for ---------- */
function openAxes(f, a = f.ax) { light(null); Q.ax = { at: 0, t: a.flat().map(v => F.show(v)), fresh: true }; if (S.tab === 'ABC') { S.tab = 'Basic'; keys(); } draw(); }
function axKey(code, arg) {
  const A = Q.ax; Q.note = null; Q.bad = false; if (code === 'next') { if (A.at < 5) { A.at++; A.fresh = true; draw(); return true; } return endAxes(); }
  if (code === 'left' || code === 'right') { A.at = (A.at + (code === 'left' ? 5 : 1)) % 6; A.fresh = true; draw(); return true; } if (code === 'up' || code === 'down') { A.at = (A.at + 3) % 6; A.fresh = true; draw(); return true; }
  const now = A.fresh ? '' : A.t[A.at]; if (code === 'del' || code === 'delword') { A.t[A.at] = code === 'delword' ? '' : A.t[A.at].slice(0, -1); A.fresh = false; draw(); return true; }
  const t = sign(code, arg, now), c = t && F.cell(now + t); if (!t || c.why && !c.unfinished) return no(c ? c.why + '.' : 'A number, such as −10 or 0.5.'); A.t[A.at] = now + t; A.fresh = false; draw(); return true;
}
function endAxes() {
  const f = fig(), v = Q.ax.t.map(F.num); for (const k of [0, 1]) { const w = F.axisWhy(...v.slice(k * 3, k * 3 + 3)); if (w) { const at = [0, 1, 2].find(i => v[k * 3 + i] === undefined); if (at !== undefined) Q.ax.at = k * 3 + at; return no(`${k ? 'y' : f.xn || 'x'}: ${w}.`); } }
  const ax = [F.whole(...v.slice(0, 3)), F.whole(...v.slice(3))], more = ax.flat().some((n, i) => n !== v[i]); put(F.clean({ ...f, ax })); light(null); if (more) tell('The axes run on to the next whole square.'); draw(); return true;
}

/* ---------- points and reading ---------- */
const at2 = (f, p) => `(${F.show(p[0])}, ${F.show(p[1])})`;
function pointKey(f, a, code) {
  const p = f.rows[a.r].p[a.i], D = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] }[code]; if (D) { const q = F.nudge(f, a.r, p, ...D); Q.note = null; if (!put(F.movePoint(f, a.r, a.i, q), Q.part)) draw(); return true; }
  if (code === 'del' || code === 'delword') { Q.part = null; put(F.dropPoint(f, a.r, a.i)); light(null); draw(); return true; } if (code === 'next') { light(null); draw(); return true; } return no('Move it with the arrows, or touch the table to type.');
}
function readAt(id, x) { const f = fig(), c = F.curveOf(f, id), e = c && F.ends(c); if (!e) return; const [a, b] = [Math.max(e[0], f.ax[0][0]), Math.min(e[1], f.ax[0][1])]; Q.read = { id, x: Math.max(a, Math.min(b, x)) }; }
function readKey(code) {
  const f = fig(), s = f.ax[0][2] / 10, r = Q.read; if (code === 'left' || code === 'right') { Q.seen = null; const n = r.x / s; readAt(r.id, (code === 'right' ? Math.floor(n + 1e-6) + 1 : Math.ceil(n - 1e-6) - 1) * s); draw(); return true; }
  if (code === 'up' || code === 'down') { const l = F.curves(f).filter(c => c.runs && c.runs.length), i = l.findIndex(c => c.id === r.id); Q.seen = null; readAt(l[(i + (code === 'up' ? l.length - 1 : 1)) % l.length].id, r.x); draw(); return true; }
  light(null); draw(); return code !== 'tx' && code !== 'ch';
}
const WHAT = { roots: ['Crosses x-axis', 'meets the x-axis'], cut: ['Crosses y-axis', 'meets the y-axis'], turns: ['Turning point', 'turns'], meets: ['Where they meet', 'meets the other graph'] };
function visit(k) { const f = fig(), id = Q.read.id, l = F.places(f, id)[k]; Q.bar = false; if (!l.length) return no(`It nowhere ${WHAT[k][1]} on this paper.`); const i = Q.seen && Q.seen.k === k && Q.seen.id === id ? (Q.seen.i + 1) % l.length : 0; Q.seen = { k, i, id, n: l.length, p: l[i] }; Q.read = { id, x: l[i][0] }; Q.note = null; draw(); }
function readText(f) {
  const r = Q.read, y = F.valueAt(F.curveOf(f, r.id), r.x), s = (v, k) => F.read(v, f.ax[k][2]); if (y === null) return 'No value here.'; const xy = `${f.xn || 'x'} ≈ ${s(r.x, 0)}, y ≈ ${s(y, 1)}`;
  if (Q.seen) { const w = Q.seen.k === 'turns' ? (Q.seen.p[2] ? 'Highest point here' : 'Lowest point here') : 'It ' + WHAT[Q.seen.k][1]; return `${w}: ${xy}${Q.seen.n > 1 ? ` (${Q.seen.i + 1} of ${Q.seen.n})` : ''}`; } return xy;
}
function drop() { const b = Q.block; stop(); NB2.fig.drop(b); }
function joinAs(j) { const f = fig(), r = row(f), w = F.joinWhy(f, r, j); Q.bar = false; if (w) return no(w + '.'); put(F.join(f, r, j)); light(null); if (j === 'line' && !F.straight(fig(), r)) tell('The nearest straight line: your points are not all on it.'); draw(); }

/* ---------- the card ---------- */
const DO = {
  gfit: f => { put(F.clean({ ...f, ax: F.fitted(f) })); light(null); draw(); }, gaxes: f => openAxes(f), gaxfit: f => { Q.ax = { at: Q.ax.at, t: F.fitted(f).flat().map(v => F.show(v)), fresh: true }; Q.note = null; Q.bad = false; draw(); }, gaxdone: () => endAxes(),
  gline: () => joinAs('line'), gcurve: () => joinAs('curve'), gdots: () => joinAs('dots'), gopen: f => { put(F.join(f, row(f), '')); light(null); draw(); },
  geq: f => (f.eq.length >= F.EQS ? no(`A graph holds up to ${F.EQS} equations.`) : openText('enew', 'y=')), gtext: () => endText(), geqdel: f => { const i = F.at(Q.text.id).i; Q.text = null; put(F.dropEq(f, i)); light(null); draw(); },
  gname: f => { const a = F.at(Q.part), id = a && a.t === 'x' ? 'nx' : 'n' + row(f); openText(id, F.textAt(f, id)); }, geqed: f => openText(Q.read.id, F.textAt(f, Q.read.id)),
  grow: f => { const g = F.addRow(f); if (!g) return no(`A table holds up to ${F.ROWS} rows under ${f.xn || 'x'}.`); put(g); const r = g.rows.length - 1; light(`n${r}`); draw(); }, gnorow: f => { const r = row(f), g = F.dropRow(f, r); if (!g) return no('A graph needs one row.'); Q.part = null; put(g); light(null); draw(); },
  gcol: f => { const g = F.addCol(f); if (!g) return no(`A table holds up to ${F.COLS} values of ${f.xn || 'x'}.`); put(g); light('x' + (g.xs.length - 1)); draw(); }, gnocol: f => { const g = F.dropCol(f, F.at(Q.part).i); if (!g) return no('A table needs one column.'); Q.part = null; put(g); light(null); draw(); },
  gcarry: f => { const a = F.at(Q.part), t = F.carryOn(f, a.i); if (!t) return; put(F.setText(f, Q.part, t), Q.part); next(fig(), a); }, gdrop: () => key('del'), gsmall: f => size(f, -1), glarge: f => size(f, 1), gone: () => drop(),
  gprev: () => { if (Q.read) return readKey('left'); key('left'); }, gnext: () => { if (Q.read) return readKey('right'); key(F.at(Q.part)?.t === 'p' ? 'right' : 'next'); }, gmore: () => { Q.bar = !Q.bar; draw(); },
  gread: f => { const c = F.curves(f).find(F.ends), [a, b] = F.ends(c); light(null); Q.seen = null; readAt(c.id, F.snap(f, row(f), [(Math.max(a, f.ax[0][0]) + Math.min(b, f.ax[0][1])) / 2, 0], true)[0]); draw(); NB2.fig.see(); },
  gdone: () => { light(null); draw(); }, groots: () => visit('roots'), gcut: () => visit('cut'), gturns: () => visit('turns'), gmeets: () => visit('meets'),
};
function size(f, d) { const l = ['s', 'm', 'l'], i = l.indexOf(f.size) + d; if (!l[i]) return no(d < 0 ? 'That is the smallest.' : 'That is the largest.'); const g = F.clean({ ...f, size: l[i] }); put(g); if (F.dims(g).u === F.dims(f).u) tell('The page is not wide enough to make it bigger. Fewer squares give bigger ones.'); draw(); }
function tools(f) {
  const a = Q.part && F.at(Q.part), del = ['gone', 'Delete', X.IC.del, 0, 'danger']; if (Q.read) { const c = Q.read.id; return [...Object.keys(WHAT).filter(k => k !== 'meets' || F.curves(f).length > 1).map(k => ['g' + k, WHAT[k][0], { roots: '<path d="M3 12h18M5 5c3 14 11 14 14 0"/>', cut: '<path d="M12 3v18M4 17 20 7"/>', turns: '<path d="M4 5c3 17 13 17 16 0M8 18h8"/>', meets: '<path d="M4 18 20 6M4 6l16 12"/>' }[k]]), ...(c[0] === 'e' ? [['geqed', 'Equation', IC.eq]] : [])]; }
  if (a && a.t === 'p') return []; const j = f.rows[row(f)].j;
  return [...(a && (a.t === 'x' || a.t === 'v') ? [['gname', 'Name row', IC.name], ['gnocol', 'Remove column', IC.nocol]] : [['gline', 'Straight line', IC.line, j === 'line'], ['gcurve', 'Curve', IC.curve, j === 'curve'], ['gdots', 'Dot to dot', IC.dots, j === 'dots'], ...(j ? [['gopen', 'Take line off', IC.open]] : [])]),
    ['grow', 'Add a row', IC.row], ...(f.rows.length > 1 ? [['gnorow', 'Remove row', IC.gone]] : []), ...(a ? [['gcol', 'Add column', IC.col]] : [['geq', 'Plot equation', IC.eq], ...(F.curves(f).some(F.ends) ? [['gread', 'Read off', IC.read]] : []), ['gsmall', 'Smaller', X.IC.small], ['glarge', 'Larger', X.IC.large], del])];
}
function lineHtml(f) {
  const { b, svg, esc } = X, m = Q.left || Q.note ? { text: Q.note || Q.left, bad: Q.bad || !!Q.left } : null, msg = t => `<span class="fgm${m && m.bad ? ' bad' : ''}">${esc(m ? m.text : t)}</span>`;
  if (Q.ax) { const A = Q.ax, box = i => `<button type="button" class="ggb${A.at === i ? ' on' : ''}" data-ax="${i}" aria-label="${['From', 'To', 'One square stands for'][i % 3]}, ${i < 3 ? esc(f.xn || 'x') : 'y'}: ${esc(A.t[i]) || 'empty'}">${esc(A.t[i])}${A.at === i && !A.fresh ? '<i class="fgc"></i>' : ''}</button>`, line = k => `<b>${k ? 'y' : esc(f.xn || 'x')}</b><span>from</span>${box(k * 3)}<span>to</span>${box(k * 3 + 1)}<span>2 cm =</span>${box(k * 3 + 2)}`; return `<div class="gga"><div class="ggr">${line(0)}${line(1)}</div><div class="ggf">${msg('One square is 2 cm of graph paper.')}${b('gaxfit', 'Fit the axes to the table', 'Fit', 'fgp')}${b('gaxdone', 'Use these axes', 'Done', 'fgp main')}</div></div>`; }
  if (Q.text) { const w = Q.text, eq = w.id[0] === 'e', h = [...w.t.slice(0, w.at)].map(esc).join('') + '<i class="fgc"></i>' + esc(w.t.slice(w.at)); return `<div class="fgw"><div class="fgt" role="textbox" aria-label="${eq ? 'The equation' : 'The name'}: ${esc(w.t) || 'empty'}">${h}</div><div class="fgm${m && m.bad ? ' bad' : ''}">${esc(m ? m.text : eq ? 'The app plots this one for you, like y = x² − 2x.' : 'What this row is, such as y or x².')}</div></div>${eq && w.id !== 'enew' ? b('geqdel', 'Take this equation off', svg(X.IC.del, 22), 'fgi') : ''}${b('gtext', eq ? 'Plot it' : 'Done', eq ? 'Plot' : 'Done', 'fgp main')}`; }
  const a = Q.part && F.at(Q.part), head = (t, s) => `<button type="button" data-fg="gmore" class="fgh" aria-label="${esc(t)}. ${Q.bar ? 'Close' : 'More'}" aria-expanded="${Q.bar}"><b>${esc(t)}</b>${msg(s)}</button>`, two = b('gprev', Q.read || a && a.t === 'p' ? 'A small square to the left' : 'The box before', svg(X.IC.prev), 'fgi') + b('gnext', Q.read || a && a.t === 'p' ? 'A small square to the right' : 'The next box', svg(X.IC.next), 'fgi'), more = b('gmore', 'More', svg(Q.bar ? X.IC.shut : X.IC.more, 22), 'fgi', ` aria-expanded="${Q.bar}"`);
  if (Q.read) return head(Q.read.id[0] === 'e' ? f.eq[+Q.read.id[1]] : f.rows[+Q.read.id[1]].n || 'Your graph', readText(f)) + two + more;
  if (!a) { const s = F.say(f, row(f)); return head('Graph', s.text) + (s.fit ? b('gfit', 'Fit the axes to the table', 'Fit axes', 'fgp main') : s.join ? b('gcurve', 'Join with a smooth curve', svg(IC.curve, 24), 'fgi') + b('gline', 'Join with a straight line', svg(IC.line, 24), 'fgi') : '') + b('gaxes', 'The axes and their scale', 'Axes', 'fgp') + more; }
  if (a.t === 'p') { const p = f.rows[a.r].p[a.i], q = F.pairOf(f, a.r, p), all = F.pairs(f, a.r).length; return head('Point ' + at2(f, p), q ? 'In your table.' : all ? 'Not in your table. The arrows move it.' : 'The arrows move it a small square.') + b('gdrop', 'Take this point off', svg(X.IC.del, 22), 'fgi') + b('gdone', 'Done with this point', 'Done', 'fgp'); }
  const n = a.t === 'x' ? f.xn || 'x' : f.rows[a.r].n || 'This row', c = a.t === 'x' ? F.carryOn(f, a.i) : null, xv = a.t === 'v' && f.xs[a.i];
  return head(a.t === 'x' ? `Value of ${n}` : xv ? `${n} when ${f.xn || 'x'} = ${xv}` : n, a.t === 'x' ? 'Next goes along. An empty box ends the row.' : 'Work it out and type it.') + (c ? b('gcarry', `Carry on with ${c}`, c, 'fgp main') : '') + two + more;
}
const barHtml = f => { const l = Q.bar && !Q.ax && !Q.text ? tools(f) : []; return l.length ? `<div class="fgbar ${l.length > 8 ? 'two five' : l.length > 5 ? 'two' : ''}" role="toolbar" aria-label="Graph">${l.map(([a, n, d, on, cls]) => X.b(a, n, X.svg(d) + `<span>${n}</span>`, cls || '', typeof on === 'boolean' ? ` aria-pressed="${on}"` : '')).join('')}</div>` : ''; };

/* ---------- fingers ---------- */
const place = (cx, cy) => { const el = NB2.fig.el(Q.node), r = el.getBoundingClientRect(), k = NB2.fig.scale(); return [(cx - r.left) / k, (cy - r.top) / k]; };
function tap(p) {
  const f = fig(); if (!f) return; if (Q.text || Q.ax) { const done = Q.text ? endText : endAxes; done(); if (Q && (Q.text || Q.ax)) return; } const g = fig(), id = F.hit(g, p.x, p.y, Math.max(12, 16 / NB2.fig.scale()));
  if (id) { const a = F.at(id); X.buzz(); if (a.t === 'name') return openText(id, F.textAt(g, id)); if (id === Q.part) { Q.bar = a.t !== 'p' && !Q.bar; Q.note = null; } else light(id); draw(); return; }
  if (p.first) return draw();
  if (!F.onPaper(g, p.x, p.y, 6)) { const was = Q.part || Q.read; light(null); if (!was) Q.bar = !Q.bar; draw(); return; }
  /* on the paper: a graph that is drawn is read, else a point is plotted for the row he is on */
  const r = row(g), c = F.near(g, p.x, p.y, Math.max(16, 22 / NB2.fig.scale())), busy = !g.rows[r].j && F.left(g, r).length > 0; if (c && !busy) { light(null); Q.seen = null; readAt(c.id, c.x); X.buzz(); draw(); return; }
  if (g.rows[r].j) { light(null); tell('These points are joined. Take the line off to plot more.'); draw(); return; } if (F.outside(g) && F.pairs(g, r).length && !g.rows[r].p.length) { light(null); draw(); return; }
  light(null); const s = F.addPoint(g, r, F.snap(g, r, F.dims(g).from([p.x, p.y]))); if (!s) return no(`Up to ${F.POINTS} points.`); X.buzz(); put(s.f); light(`p${r}_${s.i}`); draw();
}
/* the lit point, or the place being read, moves with his finger */
function grab(cx, cy) {
  const f0 = fig(), a = Q.part && F.at(Q.part), el = NB2.fig.el(Q.node), g = el && el._g; if (!f0 || !g || !g.pts || Q.text || Q.ax) return null; const id = Q.read ? 'r' : a && a.t === 'p' ? Q.part : null, q = id && g.pts[id], [x, y] = place(cx, cy); if (!q || Math.hypot(q[0] - x, q[1] - y) > 24 / NB2.fig.scale()) return null; const off = [q[0] - x, q[1] - y]; let last = f0;
  return X.drawn((px, py) => { const u = place(px, py), at = F.dims(f0).from([u[0] + off[0], u[1] + off[1]]); Q.note = null; if (id === 'r') { Q.seen = null; readAt(Q.read.id, at[0]); } else { last = F.movePoint(f0, a.r, a.i, F.snap(f0, a.r, at, true)); Q.live = last; } NB2.fig.frame(X.frame(state())); X.line(); X.loupe(NB2.fig.el(Q.node), id); },
    cancelled => { Q.live = null; X.loupe(null); if (!cancelled && id !== 'r' && last !== f0) { const p = last.rows[a.r].p[a.i], s = F.snap(last, a.r, p), m = F.movePoint(last, a.r, a.i, s); if (put(m)) return; } draw(); }, () => !!Q);
}
const state = () => Object.assign({ id: Q.node, part: Q.read ? Q.read.id : Q.text ? (Q.text.id === 'enew' ? null : Q.text.id) : Q.part, draft: Q.text && Q.text.id !== 'enew' ? Q.text.t : Q.draft, read: Q.read ? { ...Q.read } : null }, Q.live ? { fig: Q.live } : {});
function stop() { Q = null; }
export const GRAPH = {
  lend(o) { X = o; }, get on() { return !!Q; }, get state() { return Q; }, fig, key, tap, grab, stop,
  sync(at) { if (!Q || Q.node !== at.node) Q = { block: at.block, node: at.node, part: null, draft: null, fresh: true, bar: false, note: null, bad: false, ax: null, text: null, read: null, row: at.fig.rows.length - 1, left: null }; Q.block = at.block; const f = fig(); if (Q.part && !F.has(f, Q.part)) { Q.part = null; Q.draft = null; } if (Q.read && !F.curveOf(f, Q.read.id)) Q.read = null; if (Q.text && Q.text.id !== 'enew' && !F.has(f, Q.text.id)) Q.text = null; return state(); },
  begin() { light('x0'); requestAnimationFrame(() => Q && Q.part === 'x0' && NB2.fig.see()); }, reset() { if (Q) { Q.draft = null; Q.fresh = true; Q.note = null; Q.text = null; Q.ax = null; } },
  back() { if (!Q) return false; if (Q.bar) { Q.bar = false; draw(); return true; } if (Q.ax || Q.text || Q.read) { light(null); draw(); return true; } return false; },
  html: () => { const f = Q.live || fig(); return [lineHtml(f), barHtml(f), !!(Q.ax || Q.text)]; }, says: () => { const f = fig(); return Q.text || Q.ax ? Q.note || '' : Q.read ? readText(f) : Q.note || (Q.part ? '' : F.say(f, row(f)).text); },
  word: () => (Q.text ? (Q.text.id[0] === 'e' ? 'plot it' : 'done') : Q.ax ? (Q.ax.at < 5 ? 'next box' : 'done') : Q.read ? 'done' : Q.part ? (F.at(Q.part).t === 'p' ? 'done' : 'next box') : 'next line'),
  act(a, t) { const f = fig(); if (t.dataset.ax) { Q.ax.at = +t.dataset.ax; Q.ax.fresh = true; Q.note = null; draw(); return true; } if (!DO[a]) return false; Q.left = null; DO[a](f); return true; },
};
