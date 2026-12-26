/* Working on a solid (spec tools.md DIA-06): its lengths typed into boxes, or touched on the drawing; what is missing, the volume and the
   surfaces found, and the working written under it when he asks. engine/solid.js has the sums, engine/solidfig.js what is kept. */
import * as F from '../engine/solidfig.js';
import { mathify } from '../engine/mathify.js';

const IC = {
  find: '<path d="M5 19h14M7 15l3-9 3 9M8 12h4M16 9v6"/>', pi: '<path d="M5 8c2-2 4-1 7-1s5 .5 7-1M9 7.500 7.500 18M15 7l.5 9c.1 1.500 1 2 2.500 1.500"/>', unit: '<path d="M3 9h18v6H3zM7 9v3M11 9v3M15 9v3M19 9v3"/>', rest: '<path d="M12 5l8 14H4zM12 5v14"/>', pen: '<path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3"/>',
};
/* Q: { block, node, part: the length lit, draft, fresh, bar, list, note, bad } */
let Q = null, X = null;
const fig = () => Q && NB2.fig.get(Q.block, Q.node), draw = () => { NB2.fig.draw(); if (Q && Q.go) { Q.go = false; NB2.fig.see(); } }, put = (f, key) => f && NB2.fig.put(Q.block, Q.node, f, key);
const tell = (t, bad) => { Q.note = t; Q.bad = !!bad; }, no = t => { tell(t, true); X.buzz(24); draw(); return true; }, textOf = f => (Q.draft !== null ? Q.draft : f.v[Q.part] || '');
function light(id) { Object.assign(Q, { part: id, draft: null, fresh: true, bar: false, list: false, note: null, bad: false, go: !!id }); }
function sign(code, arg, t) { const c = code === 'tx' ? arg : code === 'ch' ? NB2.fig.text(arg) : null; if (c !== null) return { '*': '×', '-': '−' }[c] || c; if (code !== 's') return null; const k = arg[0]; return k === 'sqrt' ? '√' : k === 'frac' || k === 'fracs' ? '/' : k === 'paren' ? (t.split('(').length > t.split(')').length ? ')' : '(') : null; }

/* ---------- keys ---------- */
/* the next length that is still missing; none left, or round again: to rest */
function next(f) { const l = F.idsOf(f), at = l.indexOf(Q.part), K = F.solved(f).v, r = l.slice(at + 1).concat(l.slice(0, at)).find(id => id !== 'V' && !f.v[id] && !K[id]); light(r || null); draw(); return true; }
function key(code, arg) {
  const f = fig(); if (!f) return false; if (Q.list || Q.bar) { Q.list = Q.bar = false; if (!Q.part) draw(); }
  if (!Q.part) { if (code === 'del' || code === 'delword') { if (Object.keys(f.v).length) return no('Touch a box to change it. Delete, under •••, takes the solid away.'); drop(); return true; } if (sign(code, arg, '') !== null) { const id = F.idsOf(f).find(i => !f.v[i]); if (!id) return no('Touch the length to change.'); light(id); } else return false; }
  if (code === 'next') { if (Q.draft) return no(F.judge(Q.draft).why + '.'); return next(f); } if (code === 'up' || code === 'down') { light(null); return false; }
  if (code === 'left' || code === 'right') { const l = F.idsOf(f), i = l.indexOf(Q.part) + (code === 'left' ? -1 : 1); light(l[i] || null); draw(); return true; }
  if (code === 'del' || code === 'delword') { const t = code === 'delword' || Q.fresh && !Q.draft ? '' : textOf(f).slice(0, -1); return set(f, t, true); }
  const was = Q.fresh ? '' : textOf(f), t = code === 'paste' ? String(arg).trim() : sign(code, arg, was); if (t === null) return no('A number, a sum such as 5√3, or one letter.'); return set(f, was + t);
}
function set(f, t, less) {
  const j = t ? F.judge(t) : {}; if (j.why && !j.unfinished && !less) return no(j.why + '.'); Q.fresh = false; Q.note = null; Q.bad = false;
  if (j.why) { Q.draft = t; draw(); return true; } Q.draft = null; const g = F.setVal(f, Q.part, t); if (g.v[Q.part] !== f.v[Q.part]) put(g, 's' + Q.part); draw(); return true;
}

/* ---------- the working, written under the solid ---------- */
const chars = t => [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'math' })), maths = t => mathify(t) || chars(t), SP = { type: 'space' };
/* cm³: the unit upright, its power on its last letter */
function unit(f, up) { if (!f.u) return []; const l = [...f.u].map(v => ({ type: 'char', v, mode: 'text' })); if (up > 1) l[l.length - 1].sup = chars(String(up)); return [SP, ...l]; }
function lineOf(f, l) { if (l.t) return maths(l.t); const a = F.answer(l.v, l.dp || 2); return [...chars(l.a), ...(a.exact ? [...chars('='), ...a.exact] : []), ...(a.near ? [...chars('≈'), ...a.near] : []), ...unit(f, l.up)]; }
const rests = () => !!(window.EXER && EXER.exam());
function write(id) { const f = fig(), r = F.solved(f).list.find(q => q.id === id); if (rests()) return no('Finding rests until you hand in your test.'); if (!r || !r.v) return no(r ? `It ${F.needs(f, r)}.` : 'It cannot be found from these.'); Q.list = false; NB2.putLines(r.lines.map(l => lineOf(f, l))); }

/* ---------- the card ---------- */
function drop() { const b = Q.block; stop(); NB2.fig.drop(b); }
const turn = (l, v) => l[(l.indexOf(v) + 1) % l.length];
function size(f, by) { const l = Object.keys(F.SIZES), i = l.indexOf(f.size) + by; if (!l[i]) return no(by < 0 ? 'That is the smallest.' : 'That is the largest.'); put(F.clean({ ...f, size: l[i] })); draw(); }
const DO = {
  smore: () => { Q.bar = !Q.bar; Q.list = false; Q.note = null; draw(); }, sfind: f => { if (rests()) return no('Finding rests until you hand in your test.'); if (Q.draft) return no(F.judge(Q.draft).why + '.'); const w = F.solved(f).why; if (w) return no(w + '.'); Q.bar = false; Q.list = !Q.list; Q.part = Q.list ? null : Q.part; Q.note = null; draw(); },
  swork: (f, t) => write(t.dataset.r), sunit: f => { put(F.clean({ ...f, u: turn(F.UNITS, f.u) })); draw(); }, spi: f => { const p = turn(F.PIS, f.pi); put(F.clean({ ...f, pi: p })); tell(p ? `π is taken as ${p}.` : 'π is kept as π.'); draw(); },
  srest: f => { if (!f.rest && rests()) return no('Finding rests until you hand in your test.'); put(F.clean({ ...f, rest: !f.rest })); draw(); }, ssmall: f => size(f, -1), slarge: f => size(f, 1), sgone: () => drop(),
};
const round = f => !['cube', 'cuboid', 'pyr', 'prism'].includes(f.is);
/* what stands under the boxes when nothing has to be said */
function msg(f) { if (Q.note) return [Q.note, Q.bad]; if (Q.part && Q.draft) return [F.judge(Q.draft).why + '.', false]; const d = F.solved(f); if (d.why) return [d.why + '.', true]; const can = d.list.filter(r => r.v).length; return [Q.part ? F.nameOf(f, Q.part) : can && !rests() ? `${can} thing${can > 1 ? 's' : ''} can be found.` : 'Type the lengths you know.', false]; }
function lineHtml(f) {
  const { b, svg, esc } = X, [t, bad] = msg(f), l = F.idsOf(f), box = id => { const on = Q.part === id, v = on ? textOf(f) : f.v[id] || ''; return `<span aria-hidden="true">${F.letterOf(f.is, id)}</span><button type="button" class="ggb${on ? ' on' : ''}" data-ax="${id}" aria-label="${esc(F.nameOf(f, id))}: ${esc(v) || 'empty'}">${esc(v)}${on ? '<i class="fgc"></i>' : ''}</button>`; };
  return `<div class="gga"><div class="ggr sgr" style="--n:${l.length}">${l.map(box).join('')}</div><div class="ggf"><span class="fgm${bad ? ' bad' : ''}">${esc(t)}</span>${b('sunit', `Unit: ${f.u || 'none'}. Change it`, f.u || 'unit', 'fgu' + (f.u ? '' : ' none'))}${b('sfind', 'Find what is missing, the volume and the surfaces', 'Find', 'fgp main', ` aria-expanded="${!!Q.list}"`)}${b('smore', 'More', svg(Q.bar ? X.IC.shut : X.IC.more, 22), 'fgi', ` aria-expanded="${!!Q.bar}"`)}</div></div>`;
}
function barHtml(f) {
  const { b, svg, esc } = X, name = F.SOLIDS[f.is].name;
  if (Q.list) return `<div class="fgbar pick sfl" role="group" aria-label="${name}: what can be found">${F.solved(f).list.map(r => b('swork', `${r.name}${r.v ? `: ${esc(F.sayValue(f, r))}. Write the working on the page` : `: it ${F.needs(f, r)}`}`, `<b>${r.name}</b><span>${r.v ? esc(F.sayValue(f, r)) : F.needs(f, r)}</span>${r.v ? svg(IC.pen) : ''}`, r.v ? '' : 'none', ` data-r="${r.id}"`)).join('')}</div>`;
  if (!Q.bar) return ''; const l = [...(round(f) ? [['spi', `π: ${f.pi || 'π'}`, IC.pi]] : []), ['srest', 'Show found', IC.rest, f.rest], ['ssmall', 'Smaller', X.IC.small], ['slarge', 'Larger', X.IC.large], ['sgone', 'Delete', X.IC.del, undefined, 'danger']];
  return `<div class="fgbar" role="toolbar" aria-label="${name}">${l.map(([a, n, d, on, c]) => b(a, n, svg(d) + `<span>${n}</span>`, c || '', on === undefined && a !== 'srest' ? '' : ` aria-pressed="${!!on}"`)).join('')}</div>`;
}

/* ---------- fingers ---------- */
function tap(p) {
  const f = fig(); if (!f) return; const g = NB2.fig.el(Q.node)?._g, h = F.hit(f, p.x, p.y, Math.max(14, 18 / NB2.fig.scale()), g ? g.boxes : {});
  if (h) { X.buzz(); if (h !== Q.part) light(h); } else { const was = Q.part || Q.bar || Q.list; light(null); if (!was && !p.first) Q.bar = true; } draw();
}
const state = () => ({ id: Q.node, part: Q.part, draft: Q.draft });
function stop() { Q = null; }
export const SOLID = {
  lend(o) { X = o; }, get on() { return !!Q; }, get state() { return Q; }, fig, key, tap, grab: () => null, stop,
  sync(at) { if (!Q || Q.node !== at.node) Q = { block: at.block, node: at.node, part: null, draft: null, fresh: true, bar: false, list: false, note: null, bad: false }; Q.block = at.block; const f = fig(); if (Q.part && f && !F.idsOf(f).includes(Q.part)) Q.part = null; return state(); },
  begin() { light(F.idsOf(fig())[0]); requestAnimationFrame(() => Q && NB2.fig.see()); }, reset() { if (Q) { Q.draft = null; Q.fresh = true; Q.note = null; } },
  back() { if (!Q) return false; if (Q.bar || Q.list) { Q.bar = Q.list = false; draw(); return true; } if (Q.part) { light(null); draw(); return true; } return false; },
  html: () => { const f = fig(); return [lineHtml(f), barHtml(f), true]; }, says: () => Q.note || '', word: () => (Q.part ? 'next length' : 'next line'),
  act(a, t) { const f = fig(); if (t.dataset.ax) { light(t.dataset.ax); draw(); return true; } if (!DO[a]) return false; DO[a](f, t); return true; },
};
