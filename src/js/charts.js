/* Working on a frequency table and its chart (spec tools.md DIA-05): typing in the table, which chart is drawn, the row the app can work
   out, the averages. engine/chartfig.js holds what it is; shapes.js hands it over to here, as it does a graph. */
import * as F from '../engine/chartfig.js';

const IC = {
  bar: '<path d="M4 20h17M6 20v-7h3v7M11 20V6h3v14M16 20v-10h3v10"/>', pie: '<circle cx="12" cy="12" r="8.500"/><path d="M12 12V3.500M12 12l7.300 4.300M12 12l-6 6"/>', hist: '<path d="M3 20h18M4.500 20v-6h4.500v6M9 20V6h5v14M14 20v-9h5v9"/>', cum: '<path d="M4 4v16h16M4 20c9 0 6-13 15-13"/>',
  rest: '<path d="M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14"/>', mark: '<path d="M4 4v16h16M4 11h8v9" stroke-dasharray="3 2.500"/><circle cx="12" cy="11" r="1.800"/>', avg: '<path d="M7 9l10 10M17 9 7 19M7 5h10"/>', col: '<path d="M4 5h5v14H4zM13 12h7M16.500 8.500v7"/>', nocol: '<path d="M4 5h5v14H4zM13 12h7"/>',
};
/* Q: { block, node, part, draft, fresh, bar, note, bad, left } */
let Q = null, X = null;
const fig = () => Q && NB2.fig.get(Q.block, Q.node), draw = () => { NB2.fig.draw(); if (Q && Q.go) { Q.go = false; NB2.fig.see(); } }, put = (f, key) => f && NB2.fig.put(Q.block, Q.node, f, key);
const tell = (t, bad) => { Q.note = t; Q.bad = !!bad; }, no = t => { tell(t, true); X.buzz(24); draw(); return true; };
/* leaving a box: 10-14 is set as 10–14, and a number half typed is not kept, and he is told */
function leave() { if (!Q.part) return; if (Q.draft) { Q.draft = null; Q.left = 'That number was not finished, so it was not kept.'; } const f = fig(), g = f && F.has(f, Q.part) ? F.settle(f, Q.part) : f; if (g !== f) { const p = Q.part; Q.part = null; put(g, p); } }
function light(id) { if (Q.part !== id) leave(); Object.assign(Q, { part: id, draft: null, fresh: true, bar: false, note: null, bad: false, go: !!id }); }
const show = id => { light(id); draw(); return true; }, textOf = f => (Q.draft !== null ? Q.draft : F.textAt(f, Q.part)), words = a => a && a.t !== 'f';

/* ---------- keys ---------- */
const CODE = { '*': '×', '-': '−' };
function sign(code, arg) { const c = code === 'tx' ? arg : code === 'ch' ? NB2.fig.text(arg) : null; if (c !== null) return CODE[c] || c; return code === 's' && (arg[0] === 'frac' || arg[0] === 'fracs') ? '/' : code === 's' && arg[0] === 'paren' ? '(' : null; }
function key(code, arg) {
  const f = fig(); if (!f) return false; Q.left = null; const a = Q.part && F.at(Q.part), n = f.xs.length;
  if (!a) { if (code === 'del' || code === 'delword') { if (F.blank(f)) { drop(); return true; } return show('f' + (n - 1)); } if (code === 'left' || code === 'right') return show(code === 'right' ? 'x0' : 'f' + (n - 1)); Q.bar = false; return false; }
  if (code === 'next') return next(f, a); if (code === 'left' || code === 'right') { const i = (a.t === 'n' ? -1 : a.i) + (code === 'left' ? -1 : 1), r = a.t === 'n' ? (a.k === 'xn' ? 'x' : 'f') : a.t; return show(i >= n || i < -1 ? null : i < 0 ? 'n' + r : r + i); }
  if (code === 'up' || code === 'down') { const top = a.t === 'x' || a.k === 'xn'; return show(top === (code === 'up') ? null : a.t === 'n' ? (top ? 'nf' : 'nx') : (top ? 'f' : 'x') + a.i); }
  if (code === 'del' || code === 'delword') { const t = textOf(f); if (!t) return show(a.t === 'n' ? null : a.i ? a.t + (a.i - 1) : null); return keep(f, code === 'delword' ? '' : [...t].slice(0, -1).join('')); }
  const now = Q.fresh ? '' : textOf(f); if (code === 'paste') return keep(f, now + String(arg).replace(/\s+/g, ' ').replace(/-/g, words(a) ? '–' : '−').trim(), true); const t = sign(code, arg); if (t === null) return no('That key does not go in here.'); if (t === ' ' && (!now || !words(a))) return true; return keep(f, now + t, true);
}
function keep(f, t, typed) {
  const a = F.at(Q.part); if (words(a)) { const max = a.t === 'n' ? F.NAME_MAX : F.X_MAX; if (typed && [...t].length > max) return no(`Up to ${max} letters or signs.`); if (!F.TEXT.test(t)) return no('That sign does not go in here.'); Q.draft = null; }
  else { const w = t && F.freqWhy(t); if (w && !F.half(t)) return no(w + '.'); if (w) { Q.fresh = false; tell(null); if (F.textAt(f, Q.part)) put(F.setText(f, Q.part, ''), Q.part); Q.draft = t; draw(); return true; } Q.draft = null; }
  Q.fresh = false; tell(null); if (F.textAt(f, Q.part) === t || !put(F.setText(f, Q.part, t), Q.part)) draw(); return true;
}
/* along the values or classes, a new column as he needs it, an empty one ends them; then along the frequencies */
function next(f, a) {
  if (Q.draft) return no('Finish the number, or rub it out.'); if (a.t === 'n') return show(a.k === 'xn' ? 'x0' : 'f0');
  if (a.t === 'x') { if (a.i < f.xs.length - 1 && (f.xs[a.i] || !a.i)) return show('x' + (a.i + 1)); if (f.xs[a.i] && a.i === f.xs.length - 1 && f.xs.length < F.COLS && !f.f[a.i]) { leave(); put(F.addCol(fig())); return show('x' + (a.i + 1)); } leave(); Q.part = null; const g = F.trimmed(fig()); if (g !== fig()) put(g); return show('f0'); }
  return show(a.i < f.xs.length - 1 ? 'f' + (a.i + 1) : null);
}

/* ---------- the card ---------- */
function drop() { const b = Q.block; stop(); NB2.fig.drop(b); }
const set = (o, note) => { light(null); put(F.clean({ ...fig(), ...o })); if (note) tell(note); draw(); }, size = (f, by) => { const l = ['s', 'm', 'l'], z = l[l.indexOf(f.size) + by]; if (!z) return no(by < 0 ? 'That is the smallest.' : 'That is the largest.'); set({ size: z }); Q.bar = true; draw(); };
const DO = {
  cmore: () => { Q.bar = !Q.bar; Q.note = null; draw(); }, cdone: () => show(null), cprev: () => key('left'), cnext: () => key('next'), cbar: () => set({ type: 'bar' }), cpie: () => set({ type: 'pie' }), chist: () => set({ type: 'hist' }), ccum: () => set({ type: 'cum' }),
  crest: f => { if (!f.rest && !F.worked(f)) return no(F.data(f).why ? F.data(f).why + '.' : F.data(f).r.length ? 'The classes are all as wide, so the frequency is the height.' : 'Fill in the table first.'); set({ rest: !f.rest }); },
  cmark: f => { const m = F.marks(f); if (!f.mark && !m.length) return no(F.data(f).why ? F.data(f).why + '.' : F.data(f).r.length ? 'Two classes are equally high, so there is no one mode.' : 'Fill in the table first.'); set({ mark: !f.mark }, f.mark ? null : f.type === 'cum' ? 'Read off the curve: ' + m.map(q => `${q.name} ≈ ${q.t}`).join(', ') : `Mode ≈ ${m[0].t}, by the crossed lines`); },
  cavg: f => { const t = F.averages(f); Q.bar = false; if (!t) return no(F.data(f).why ? F.data(f).why + '.' : 'Fill in the table first.'); tell(t); draw(); },
  ccol: () => { const f = fig(), g = F.addCol(f); if (!g) return no(`A table holds up to ${F.COLS} columns.`); put(g); show('x' + (g.xs.length - 1)); }, cnocol: f => { const g = F.dropCol(f, F.at(Q.part).i); if (!g) return no('A table needs one column.'); Q.part = null; Q.draft = null; put(g); show(null); },
  ccarry: f => { const a = F.at(Q.part), t = F.carryOn(f, a.i); if (t) { put(F.setText(f, Q.part, t), Q.part); next(fig(), a); } }, csmall: f => size(f, -1), clarge: f => size(f, 1), cgone: () => drop(),
};
function lineHtml(f) {
  const { b, svg, esc } = X, m = Q.note || Q.left, bad = Q.bad || !Q.note && Q.left, head = (t, s, w) => `<button type="button" data-fg="cmore" class="fgh" aria-label="${esc(t)}. ${Q.bar ? 'Close' : 'More'}" aria-expanded="${Q.bar}"><b>${esc(t)}</b><span class="fgm${m ? (bad ? ' bad' : '') : w ? ' bad' : ''}">${esc(m || s)}</span></button>`, more = b('cmore', 'More', svg(Q.bar ? X.IC.shut : X.IC.more, 22), 'fgi', ` aria-expanded="${Q.bar}"`), two = b('cprev', 'The box before', svg(X.IC.prev), 'fgi') + b('cnext', 'The next box', svg(X.IC.next), 'fgi'), a = Q.part && F.at(Q.part);
  if (!a) { const s = F.say(f); return head(F.TITLE[f.type], s.text, s.bad) + more; } if (a.t === 'n') return head(a.k === 'xn' ? 'Name of this row' : 'Name of the frequencies', a.k === 'xn' ? 'Such as Marks or Day.' : 'Such as f or Students.') + two + b('cdone', 'Done', 'Done', 'fgp');
  const cls = f.type === 'hist' || f.type === 'cum', c = a.t === 'x' ? F.carryOn(f, a.i) : null; return head(a.t === 'x' ? (cls ? 'Class' : 'Value or name') : f.xs[a.i] ? `How many: ${f.xs[a.i]}` : 'Frequency', a.t === 'x' ? (cls ? 'Such as 10–14 or 0≤x<5.' : 'Next goes along. An empty box ends the row.') : 'Next goes along.') + (c ? b('ccarry', `Carry on with ${c}`, c, 'fgp main') : '') + two + more;
}
function barHtml(f) {
  if (!Q.bar) return ''; const a = Q.part && F.at(Q.part), t = (k, n) => ['c' + k, n, IC[k], f.type === k], rest = { pie: 'Angles', cum: 'Totals', hist: 'Density' }[f.type], mark = { cum: 'Quartiles', hist: 'Mode' }[f.type];
  const l = a && a.t !== 'n' ? [['ccol', 'Add column', IC.col], ['cnocol', 'Remove column', IC.nocol]] : [t('bar', 'Bar'), t('pie', 'Pie'), t('hist', 'Histogram'), t('cum', 'Cumulative'), ['cavg', 'Averages', IC.avg], ...(rest && (f.rest || f.type !== 'hist' || !F.data(f).even) ? [['crest', rest, IC.rest, !!f.rest]] : []), ...(mark ? [['cmark', mark, IC.mark, !!f.mark]] : []), ['csmall', 'Smaller', X.IC.small], ['clarge', 'Larger', X.IC.large], ['cgone', 'Delete', X.IC.del, undefined, 'danger']];
  return `<div class="fgbar${l.length > 5 ? ' two' : ''}${l.length > 8 ? ' five' : ''}" role="toolbar" aria-label="Chart">${l.map(([k, n, d, on, c]) => X.b(k, n, X.svg(d) + `<span>${n}</span>`, c || '', typeof on === 'boolean' ? ` aria-pressed="${on}"` : '')).join('')}</div>`;
}
function tap(p) { const f = fig(); if (!f) return; let id = F.hit(f, p.x, p.y); if (p.first && (!id || !F.at(id))) return draw(); if (id === 'w') { X.buzz(); light(null); tell('The app works this row out from your table.'); return draw(); } if (id && F.at(id)) { X.buzz(); if (id === Q.part) { Q.bar = !Q.bar && F.at(id).t !== 'n'; Q.note = null; return draw(); } leave(); if (!F.has(fig(), id)) id = null; return show(id); } const was = Q.part || Q.bar; light(null); if (!was) Q.bar = true; draw(); }
const state = () => ({ id: Q.node, part: Q.part, draft: Q.draft });
function stop() { Q = null; }
export const CHART = {
  lend(o) { X = o; }, get on() { return !!Q; }, get state() { return Q; }, fig, key, tap, grab: () => null, stop,
  sync(at) { if (!Q || Q.node !== at.node) Q = { block: at.block, node: at.node, part: null, draft: null, fresh: true, bar: false, note: null, bad: false, left: null }; Q.block = at.block; const f = fig(); if (Q.part && !F.has(f, Q.part)) { Q.part = null; Q.draft = null; } return state(); },
  begin() { light('x0'); requestAnimationFrame(() => Q && Q.part === 'x0' && NB2.fig.see()); }, reset() { if (Q) { Q.draft = null; Q.fresh = true; Q.note = null; } },
  back() { if (!Q) return false; if (Q.bar) { Q.bar = false; draw(); return true; } if (Q.part) return show(null); return false; },
  html: () => { const f = fig(); return [lineHtml(f), barHtml(f), false]; }, says: () => Q.note || Q.left || (Q.part ? '' : F.say(fig()).text), word: () => (Q.part ? 'next box' : 'next line'),
  act(a) { if (!DO[a]) return false; Q.left = null; DO[a](fig()); return true; },
};
