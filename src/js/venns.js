/* Working on a Venn diagram (spec tools.md DIA-05): the numbers of its parts and totals, names, shading by touch or by signs.
   engine/vennfig.js holds what it is; shapes.js hands it over to here, as it does a graph. */
import * as F from '../engine/vennfig.js';
import { readSet, count } from '../engine/venn.js';

const IC = {
  shade: '<circle cx="12" cy="12" r="8"/><path d="M6.500 15.500l9-9M9 18.500 18.500 9M5 11l6-6M13.500 19.500l6-6"/>', set: '<path d="M6 17V11a6 6 0 0 1 12 0v6"/>', clear: '<circle cx="12" cy="12" r="8"/>', more: '<path d="M4 7h10M4 12h16M4 17h7"/>', two: '<circle cx="9" cy="12" r="5.500"/><circle cx="15" cy="12" r="5.500"/>', three: '<circle cx="9" cy="9.500" r="5"/><circle cx="15" cy="9.500" r="5"/><circle cx="12" cy="14.500" r="5"/>', name: '<path d="M6 19 12 5l6 14M8.200 14h7.600"/>',
};
/* Q: { block, node, part, draft, fresh, bar, list: the other totals, note, bad, shade: touches shade, name: { i, t, at }, set: { t: signs typed, one after the other } } */
let Q = null, X = null;
const fig = () => Q && NB2.fig.get(Q.block, Q.node), draw = () => { NB2.fig.draw(); if (Q && Q.go) { Q.go = false; NB2.fig.see(); } }, put = (f, key) => f && NB2.fig.put(Q.block, Q.node, f, key);
const tell = (t, bad) => { Q.note = t; Q.bad = !!bad; }, no = t => { tell(t, true); X.buzz(24); draw(); return true; };
function light(id) { if (Q.draft) { const w = count(Q.draft).why; Q.draft = null; if (w && id !== Q.part) Q.left = `${w}. It was not kept.`; } Object.assign(Q, { part: id, draft: null, fresh: true, bar: false, list: false, note: null, bad: false, shade: false, name: null, set: null, go: !!id }); }
const CODE = { '*': '×', '-': '−' };
function sign(code, arg, t) { const c = code === 'tx' ? arg : code === 'ch' ? NB2.fig.text(arg) : null; if (c !== null) return CODE[c] || c; if (code === 's' && arg[0] === 'paren') return t.split('(').length > t.split(')').length && !/[(+−∩∪]$/.test(t) ? ')' : '('; return null; }

/* ---------- keys ---------- */
function key(code, arg) {
  const f = fig(); if (!f) return false; Q.left = null; if (Q.set) return setKey(code, arg); if (Q.name) return nameKey(code, arg);
  if (!Q.part) { if (code === 'del' || code === 'delword') { if (F.blank(f)) { drop(); return true; } light(lastOf(f)); draw(); return true; } if (code === 'left' || code === 'right') { light(code === 'right' ? F.ids(f)[0] : lastOf(f)); draw(); return true; } Q.bar = Q.list = false; if (Q.shade) { Q.shade = false; } return false; }
  if (code === 'next') { if (Q.draft) return no(count(Q.draft).why + '.'); light(F.next(f, Q.part)); draw(); return true; }
  if (code === 'left' || code === 'right' || code === 'up' || code === 'down') { light(F.beside(f, Q.part, code === 'left' || code === 'up' ? -1 : 1)); draw(); return true; }
  const now = Q.fresh ? '' : textOf(f); if (code === 'del' || code === 'delword') { const t = textOf(f); if (!t) { light(null); draw(); return true; } return keep(f, code === 'delword' ? '' : t.slice(0, -1)); }
  if (code === 'paste') { const t = String(arg).trim().replace(/-/g, '−').replace(/\s*([+−])\s*/g, '$1'); return count(t).why || t.length > F.VAL_MAX ? no('A number, or a sum such as 30−x.') : keep(f, t); }
  const t = sign(code, arg, now); if (t === null || !t.trim()) { if (t === null) no('A number, x, or a sum such as 30−x.'); return true; }
  const c = count(now + t); if (c.why && !c.unfinished) return no(c.why + '.'); if ((now + t).length > F.VAL_MAX) return no(`Up to ${F.VAL_MAX} signs.`); return keep(f, now + t);
}
const lastOf = f => { const l = F.ids(f).filter(id => f.v[id]); return l[l.length - 1] || '0'; }, textOf = f => (Q.draft !== null ? Q.draft : f.v[Q.part] || '');
/* what can stand is kept at once; what is half typed waits in the box */
function keep(f, t) { Q.fresh = false; Q.note = null; Q.bad = false; if (!t || !count(t).why) { Q.draft = null; if ((f.v[Q.part] || '') === t || !put(F.setText(f, Q.part, t), 'v' + Q.part)) draw(); } else { Q.draft = t; if (f.v[Q.part]) put(F.setText(f, Q.part, ''), 'v' + Q.part); else draw(); } return true; }

/* ---------- a set's name, and a set in signs to shade ---------- */
function nameKey(code, arg) {
  const w = Q.name, set = (t, at) => { if ([...t].length > F.NAME_MAX) return no(`Up to ${F.NAME_MAX} letters.`); w.t = t; w.at = at; w.fresh = false; Q.note = null; Q.bad = false; draw(); return true; };
  if (code === 'next') return endName(); if (code === 'left' || code === 'right') { w.fresh = false; w.at = Math.max(0, Math.min(w.t.length, w.at + (code === 'left' ? -1 : 1))); draw(); return true; } if (code === 'up' || code === 'down') return true;
  if (code === 'del') return w.t ? (w.at ? set(w.t.slice(0, w.at - 1) + w.t.slice(w.at), w.at - 1) : true) : (light(null), draw(), true); if (code === 'delword') return set('', 0);
  const t = code === 'paste' ? String(arg).trim() : sign(code, arg, ''); if (!t || !/^[\p{L}\d]+$/u.test(t)) return no('Letters only, such as M or Maths.'); const a = w.fresh ? '' : w.t.slice(0, w.at), b = w.fresh ? '' : w.t.slice(w.at); return set(a + t + b, a.length + t.length);
}
function endName() { const f = fig(), w = Q.name, y = F.nameWhy(f, w.i, w.t); if (y) return no(y + '.'); if (w.t !== f.names[w.i]) put(F.rename(f, w.i, w.t)); light(null); draw(); return true; }
const setText = () => Q.set.t.join('');
function setKey(code, arg) {
  const f = fig(), l = Q.set.t; Q.note = null; Q.bad = false; if (code === 'next') return endSet(); if (code === 'del') { l.pop(); draw(); return true; } if (code === 'delword') { l.length = 0; draw(); return true; } if (['left', 'right', 'up', 'down', 'paste'].includes(code)) return true;
  let t = sign(code, arg, setText()); if (t === "'") t = '′'; if (t && /^\p{Ll}$/u.test(t) && f.names.includes(t.toUpperCase())) t = t.toUpperCase(); if (t && (f.names.slice(0, f.n).includes(t) || /^[∩∪′()ξ∅]$/.test(t))) return add(t); return no('Use the buttons: a set, ∩, ∪, ′ or a bracket.');
}
function add(t) { if (Q.set.t.length >= 24) return no('Up to 24 signs.'); const f = fig(), s = readSet(f.n, f.names, setText() + t); if (s.why && !s.unfinished) return no(s.why + '.'); Q.set.t.push(t); Q.note = null; Q.bad = false; draw(); return true; }
function endSet() { const f = fig(), open = setText().split('(').length - setText().split(')').length, t = setText() + ')'.repeat(Math.max(0, open)), s = t ? readSet(f.n, f.names, t) : { r: 0 }; if (s.why) return no(s.why + '.'); if (s.r !== f.sh) put(F.shade(f, s.r)); light(null); tell(!t ? 'Nothing is shaded.' : s.r ? `Shaded: ${t}` : `${t} has nothing in it.`); draw(); return true; }
const live = f => { if (!Q.set) return undefined; const t = setText(), s = readSet(f.n, f.names, t + ')'.repeat(Math.max(0, t.split('(').length - t.split(')').length))); return s.why ? (Q.set.r === undefined ? f.sh : Q.set.r) : (Q.set.r = s.r); };

/* ---------- the card ---------- */
function drop() { const b = Q.block; stop(); NB2.fig.drop(b); }
function size(f, by) { const l = ['s', 'm', 'l'], i = l.indexOf(f.size) + by; if (!l[i]) return no(by < 0 ? 'That is the smallest.' : 'That is the largest.'); put(F.clean({ ...f, size: l[i] })); draw(); }
const DO = {
  vmore: () => { Q.bar = !Q.bar; Q.list = false; draw(); }, vprev: () => key('left'), vnext: () => key('next'), vdone: () => { light(null); draw(); }, vrest: f => { put(F.clean({ ...f, rest: !f.rest })); Q.note = null; Q.bad = false; draw(); },
  vshade: () => { light(null); Q.shade = true; draw(); }, vset: () => { light(null); Q.set = { t: [] }; draw(); }, vclear: f => { put(F.shade(f, 0)); Q.bar = false; draw(); }, vlist: () => { Q.list = true; Q.bar = false; draw(); }, vtot: (f, t) => { light(t.dataset.vt); draw(); },
  vsign: (f, t) => add(t.dataset.vs), vback: () => setKey('del'), vsetdone: () => endSet(), vname: f => { const i = 'abc'.indexOf(Q.part); light(null); Q.name = { i, t: f.names[i], at: f.names[i].length, fresh: true }; if (S.tab !== 'ABC') { S.tab = 'ABC'; keys(); } draw(); }, vnamed: () => endName(),
  vtwo: f => turn(f, 2), vthree: f => turn(f, 3), vsmall: f => size(f, -1), vlarge: f => size(f, 1), vgone: () => drop(),
};
function turn(f, n) { const had = Object.keys(f.v).length, g = F.sets(f, n); light(null); put(g); if (Object.keys(g.v).length < had) tell('Numbers that mean something else now were taken off. Undo brings them back.'); draw(); }
function lineHtml(f) {
  const { b, svg, esc } = X, m = Q.left || Q.note ? { text: Q.note || Q.left, bad: Q.bad || !!Q.left } : null, msg = (t, bad) => `<span class="fgm${(m ? m.bad : bad) ? ' bad' : ''}">${esc(m ? m.text : t)}</span>`;
  if (Q.name) { const w = Q.name; return `<div class="fgw"><div class="fgt" role="textbox" aria-label="The set’s name: ${esc(w.t) || 'empty'}">${esc(w.t.slice(0, w.at))}<i class="fgc"></i>${esc(w.t.slice(w.at))}</div><div class="fgm${m && m.bad ? ' bad' : ''}">${esc(m ? m.text : 'One letter, or a word such as Maths.')}</div></div>${b('vnamed', 'Done', 'Done', 'fgp main')}`; }
  if (Q.set) { const t = setText(), s = (c, say) => `<button type="button" class="ggb" data-fg="vsign" data-vs="${esc(c)}" aria-label="${say}">${esc(c)}</button>`; return `<div class="gga vns"><div class="ggf"><div class="fgt" role="textbox" aria-label="The set to shade: ${esc(t) || 'empty'}">${esc(t)}<i class="fgc"></i></div>${b('vback', 'Take the last sign off', svg('<path d="M9 6h11v12H9l-6-6zM12 9.500l5 5M17 9.500l-5 5"/>', 22), 'fgi')}${b('vsetdone', 'Shade it', 'Shade', 'fgp main')}</div><div class="vnk">${f.names.slice(0, f.n).map(n => s(n, 'Set ' + esc(n))).join('')}${s('∩', 'And')}${s('∪', 'Or')}${s('′', 'Not')}${s('(', 'Open a bracket')}${s(')', 'Close the bracket')}</div>${m ? msg('') : ''}</div>`; }
  const more = b('vmore', 'More', svg(Q.bar ? X.IC.shut : X.IC.more, 22), 'fgi', ` aria-expanded="${Q.bar}"`), head = (t, s) => `<button type="button" data-fg="vmore" class="fgh" aria-label="${esc(t)}. ${Q.bar ? 'Close' : 'More'}" aria-expanded="${Q.bar}"><b>${esc(t)}</b>${msg(s.text, s.bad)}</button>`;
  if (Q.shade) return head('Shade', { text: f.sh ? (F.shadeName(f) ? `Shaded: ${F.shadeName(f)}` : 'Touch a part to shade it or to clear it.') : 'Touch the parts to shade.' }) + b('vset', 'Shade a set written in signs', 'A∩B', 'fgp') + b('vdone', 'Done', 'Done', 'fgp main');
  const s = F.say(f, Q.part), rest = s.more || f.rest ? b('vrest', f.rest ? 'Hide what the app worked out' : 'Show what the app can work out', f.rest ? 'Hide' : 'Show the rest', 'fgp') : ''; if (!Q.part) return head('Venn diagram', s) + rest + more;
  return head(F.titleOf(f, Q.part), s) + (/^[abc]$/.test(Q.part) ? b('vname', 'Change the set’s name', svg(IC.name, 22), 'fgi') : '') + (s.more && !f.rest && !Q.draft && !f.v[Q.part] ? rest : '') + b('vprev', 'The one before', svg(X.IC.prev), 'fgi') + b('vnext', 'The next one', svg(X.IC.next), 'fgi');
}
function barHtml(f) {
  if (Q.name || Q.set || Q.shade) return ''; const { b, svg, esc } = X;
  if (Q.list) { const l = F.under(f); return `<div class="fgbar vnl" role="toolbar" aria-label="Other totals">${l.map(id => `<button type="button" data-fg="vtot" data-vt="${id}">${esc(F.titleOf(f, id))}${f.v[id] ? ` = ${esc(f.v[id])}` : ''}</button>`).join('')}</div>`; }
  if (!Q.bar) return ''; const l = [['vshade', 'Shade', IC.shade], ['vset', 'Shade a set', IC.set], ...(f.sh ? [['vclear', 'Clear shading', IC.clear]] : []), ['vlist', 'Other totals', IC.more], f.n === 2 ? ['vthree', 'Three sets', IC.three] : ['vtwo', 'Two sets', IC.two], ['vsmall', 'Smaller', X.IC.small], ['vlarge', 'Larger', X.IC.large], ['vgone', 'Delete', X.IC.del, 'danger']];
  return `<div class="fgbar two" role="toolbar" aria-label="Venn diagram">${l.map(([a, n, d, c]) => b(a, n, svg(d) + `<span>${n}</span>`, c || '')).join('')}</div>`;
}

/* ---------- fingers ---------- */
function tap(p) {
  let f = fig(); if (!f) return; if (Q.name) { endName(); if (Q && Q.name) return; f = fig(); } const id = F.hit(f, p.x, p.y);
  if (Q.set) { if (id && F.isPart(id)) return no('Finish the signs first, or touch Shade.'); return; } if (p.first) { if (id) light(id); X.buzz(); return draw(); }
  if (Q.shade) { if (!id || !F.isPart(id)) { light(null); return draw(); } X.buzz(); Q.note = null; put(F.flip(f, +id)); return draw(); }
  if (!id) { const was = Q.part || Q.bar || Q.list; light(null); if (!was) Q.bar = true; return draw(); } X.buzz(); if (id === Q.part) { Q.bar = !Q.bar; Q.note = null; } else light(id); draw();
}
const state = () => { const f = fig(); return { id: Q.node, part: Q.name ? 'abc'[Q.name.i] : Q.part, draft: Q.draft, name: Q.name ? { i: Q.name.i, t: Q.name.t } : null, sh: live(f) }; };
function stop() { Q = null; }
export const VENN = {
  lend(o) { X = o; }, get on() { return !!Q; }, get state() { return Q; }, fig, key, tap, grab: () => null, stop,
  sync(at) { if (!Q || Q.node !== at.node) Q = { block: at.block, node: at.node, part: null, draft: null, fresh: true, bar: false, list: false, note: null, bad: false, shade: false, name: null, set: null, left: null }; Q.block = at.block; const f = fig(); if (Q.part && !F.has(f, Q.part)) { Q.part = null; Q.draft = null; } if (Q.name && Q.name.i >= f.n) Q.name = null; return state(); },
  begin() { light('u'); }, reset() { if (Q) { Q.draft = null; Q.fresh = true; Q.note = null; Q.name = Q.set = null; } },
  back() { if (!Q) return false; if (Q.bar || Q.list) { Q.bar = Q.list = false; draw(); return true; } if (Q.name || Q.set || Q.shade) { light(null); draw(); return true; } return false; },
  html: () => { const f = fig(); return [lineHtml(f), barHtml(f), !!Q.set]; }, says: () => { const f = fig(); return Q.note || Q.left || (Q.name || Q.set ? '' : (Q.part ? F.titleOf(f, Q.part) + '. ' : '') + F.say(f, Q.part).text); },
  word: () => (Q.name || Q.set ? 'done' : Q.part ? 'next part' : 'next line'),
  act(a, t) { if (!DO[a]) return false; Q.left = null; DO[a](fig(), t); return true; },
};
