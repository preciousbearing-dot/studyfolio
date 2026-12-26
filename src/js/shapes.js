/* Working on a shape (spec tools.md KEYF, LAB-04, FIG-08..10; design docs/design/shapes): the lit part, what a key does to it, the
   one line above the keys, a part's marks, Describe it, and dragging a corner or a label. engine/figure.js holds what a shape is;
   nb2.js holds the paper and calls in here (NB2.fig, window.SHAPER). Loaded the first time a shape is worked on (DESK-08).
   The figure under the cursor is the one being worked on: there is no mode to open or close. Every change is a new figure put in
   the document at once, so Undo, saving and the page see an ordinary note. */
import * as F from '../engine/figure.js';
import { toQuad, QUADS } from '../engine/bearing.js';
import { MAKES, STEPS } from '../engine/construct.js';
import { partAt } from '../engine/figlay.js';
import { read, write } from '../engine/describe.js';
import { GRAPH } from './graphs.js';
import { VENN } from './venns.js';
import { NLINE } from './nlines.js';
import { CHART } from './charts.js';
import { SOLID } from './solids.js';

/* figures that are not shapes, each with its own keys and card (OWN by kind); IT is the one being worked on */
const OWN = { graph: GRAPH, venn: VENN, nline: NLINE, chart: CHART, solid: SOLID }, IT = () => Object.values(OWN).find(o => o.on) || GRAPH, ownStop = () => { for (const k in OWN) OWN[k].stop(); };

const g$ = s => document.querySelector(s), CSS = new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/shapes.css', import.meta.url).href; l.onload = ok; l.onerror = no; document.head.appendChild(l); });
const svg = (d, s = 20) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = {
  rub: '<path d="M8.500 19 3.500 14 13 4.500l7 7L12.500 19zM8.500 9l7 7M8.500 19h12"/>', cons: '<circle cx="12" cy="4.500" r="1.700"/><path d="M11 6 6 20M13 6l5 14M8.200 14.500c2.400 1.400 5.200 1.400 7.600 0"/>', side: '<path d="M4 12h16M12 8V3M12 21v-5M9.500 5.500 12 3l2.500 2.500M9.500 18.500 12 21l2.500-2.500"/>', fade: '<path d="M4 18a11 11 0 0 1 16 0" stroke-dasharray="2.500 3.500"/><path d="M5 9l14 0"/>',
  prev: '<path d="m14.500 6-6 6 6 6"/>', next: '<path d="m9.500 6 6 6-6 6"/>', more: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3"/>', shut: '<path d="M7 7l10 10M17 7 7 17"/>',
  value: '<path d="M5 8h14M5 14h9"/>', letter: '<path d="m7 7 10 10M17 7 7 17"/>', eq: '<path d="M4 17 20 7M10.500 9.500l3 5"/>', par: '<path d="M4 9h16M4 16h16M11 6.500 13.500 9 11 11.500M11 13.500 13.500 16 11 18.500"/>', mid: '<path d="M4 16 20 8"/><circle cx="12" cy="12" r="2.200"/>',
  del: '<path d="M5 7h14M7 7l1 13h8l1-13M10 7V4h4v3"/>', square: '<path d="M5 4v15h15M5 13h6v6"/>', name: '<path d="M6 19 12 5l6 14M8.200 14h7.600"/>', join: '<circle cx="5.500" cy="17.500" r="1.800"/><circle cx="18.500" cy="6.500" r="1.800"/><path d="m7 16.200 10-8.400"/>',
  height: '<path d="M4 19 10 5l10 14zM10 5v14M10 15.500h3.500V19"/>', bis: '<path d="M4 19 10 5l10 14zM10 5l1.800 14M8.500 8.500q1.800 1.300 3.700.2"/>', med: '<path d="M4 19 10 5l10 14zM10 5l2 14M7.500 17.500v3M16.500 17.500v3"/>', small: '<path d="M4 18.500 12 8l8 10.500z" transform="matrix(.7 0 0 .7 3.600 5.500)"/><path d="M4 4h4"/>', large: '<path d="M4 20 12 7l8 13zM4 5h5M6.500 2.500v5"/>',
  words: '<path d="M4 6h16M4 11h16M4 16h9"/>', legs: '<path d="M8 6h8l5 12.500H3zM4.200 11.500l3 1.300M19.800 11.500l-3 1.300"/>', leg: '<path d="M4 19 10 8M15.500 12h6M18.500 9v6"/><circle cx="4" cy="19" r="1.600"/><circle cx="10" cy="8" r="1.600"/>', less: '<path d="M4 19 10 8M15.500 12h6"/><circle cx="4" cy="19" r="1.600"/><circle cx="10" cy="8" r="1.600"/>', poles: '<path d="M12 21V3M9.500 5.500 12 3l2.500 2.500M3 12h18"/>', north: '<path d="M7 20V4M4 7.500 7 4l3 3.500M7 20 18 9M7 11a9 9 0 0 1 6.300 2.700"/>', eye: '<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/>', free: '<path d="M4 18.500 9.500 6.500q2 .8 4 4.200T20 18q-4 1.300-8 .3t-8 .2z"/>', point: '<circle cx="11" cy="13" r="7"/><circle cx="16" cy="8" r="1.800"/>', one: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
};
/* Q: what is being worked on. { block, node, part, draft, fresh, bar, note, bad, join, tab, words: { t, at, bad, made } } ; view, live: while a finger drags */
let Q = null, SENT = null, EL = null;
const fig = () => Q && NB2.fig.get(Q.block, Q.node);
let MEMO = null;
const solved = f => { if (!MEMO || MEMO.f !== f || MEMO.p !== Q.part) MEMO = { f, p: Q.part, s: F.solve(f, { last: Q.part || undefined }) }; return MEMO.s; };
const put = (f, key) => NB2.fig.put(Q.block, Q.node, f, key);
const buzz = n => navigator.vibrate && navigator.vibrate(n || 8);
/* what may be written on a part: a value, or in a free sketch his own label */
const good = (f, t) => F.goodAt(f, Q.part, t, Q.quad), going = (f, t) => (f.free ? F.freeText(t.trimEnd()) && t.length <= 12 : good(f, t) || F.typing(t) && !F.sumAt(f, Q.part, t, Q.quad).v && !F.isNum(t));
/* a bearing (DIA-01): its value is typed as it is written on this figure, three figures or from north and south (Q.quad: N E, S E, S W, N W) */
const onBrg = f => !f.free && F.isBrg(F.partOf(f, Q.part)), tidy = n => String(+n.toFixed(4));
function quadOf(f, id) { if (f.free || f.brg !== 'c' || !F.isBrg(F.partOf(f, id))) return ''; const v = f.val[id], n = v && F.exactAt(f, id); return v && v.q || (n ? toQuad(n.n)[1] : 'NE'); }
function brgText(f) { const v = f.val[Q.part]; if (!v) return ''; const n = F.exactAt(f, Q.part); return !n || !!v.q === (f.brg === 'c') ? v.t : tidy(v.q ? n.n : toQuad(n.n)[0]); }
const typeOf = (f, id) => { const p = id && F.partOf(f, id); return p ? p.t : ''; };
/* what stands in the lit part now */
const textOf = f => (Q.draft !== null ? Q.draft : Q.part === 'n' ? (f.n ? String(f.n) : '') : onBrg(f) ? brgText(f) : (f.val[Q.part] || { t: '' }).t);
function light(id) { Q.part = id; Q.con = null; Q.pick = null; Q.list = false; { const f = fig(); Q.quad = id && f ? quadOf(f, id) : ''; } Q.draft = null; Q.fresh = true; Q.bar = false; Q.note = null; Q.bad = false; Q.join = null; }
const tell = (t, bad) => { Q.note = t; Q.bad = !!bad; };
const no = t => { tell(t, true); buzz(24); NB2.fig.draw(); };
function start(block, node) { Q = { block, node, part: null, draft: null, fresh: true, bar: false, note: null, bad: false, join: null, tab: null, words: null, quad: '', con: null, pick: null, list: false }; if (S.tab === 'Phone' || S.tab === 'Num') { Q.tab = S.tab; S.tab = 'Geometry & trig'; keys(); } }
function stop() { if (!Q) return; const t = Q.tab; if (Q.words) endWords(true); Q = null; MEMO = null; if (t === 'Phone' && S.kb && S.tab === 'Geometry & trig') { S.tab = t; keys(); } }

/* ---------- keys (KEYF-02) ---------- */
const LETTERS = { seg: ['x', 'y', 'z', 'a', 'b', 'c', 'h', 'r'], ang: ['θ', 'x', 'y', 'α', 'β', 'z'] };
function go(d) {
  const f = fig(), r = F.roundOf(f).slice(), i = r.indexOf(Q.part); if (Q.part && i < 0) { const all = F.parts(f).filter(p => p.t === 'seg' || p.t === 'ang').map(p => p.id), j = all.indexOf(Q.part) + d; return light(all[j] || null); }
  light(Q.part === null ? (d > 0 ? r[0] : r[r.length - 1]) : r[i + d] || null);
}
/* next part: round the shape, and to rest once it is complete or he has been round */
function next() {
  const f = fig(), s = solved(f);
  /* a sum he has not finished is not thrown away without a word: a second press moves on */
  if (Q.draft && !Q.bad && !f.free && Q.part !== 'n' && F.sum(Q.draft).unfinished) return no(F.sum(Q.draft).why + '.');
  if (Q.part && s.done && !s.err && Q.part !== 'n' && textOf(f)) light(null); else go(1); NB2.fig.draw(); }
function type(ch) {
  const f = fig(), t = typeOf(f, Q.part);
  if (t === 'pt') return rename(ch);
  if (t === 'circ') return no('Choose the radius or a line to write on.');
  const was = Q.fresh ? '' : textOf(f), now = was + (ch === '-' ? '−' : ch);
  if (Q.part === 'n') { if (!/^\d{1,2}$/.test(now)) return no('Type the number of sides, 3 to 12.'); Q.fresh = false; Q.bad = false; Q.note = null; if (+now >= F.SIDES_MIN && +now <= F.SIDES_MAX) { Q.draft = null; return put(F.setVal(f, 'n', now), 'n'); } Q.draft = now; if (+now > F.SIDES_MAX || +now === 0) tell('Between 3 and 12 sides.', true); return NB2.fig.draw(); }
  if (onBrg(f) && /^[NSEW]$/.test(ch)) return point(f, ch);
  if (t === 'ang' && ch === '°') return NB2.fig.draw();                     /* it has its own ° */
  if (!going(f, now)) return no(f.free ? 'Up to 12 letters, numbers and signs.' : F.isLetterValue(was) ? 'A number, or one letter such as x.' : F.sumAt(f, Q.part, now, Q.quad).why + '.');
  Q.fresh = false; Q.note = null; Q.bad = false;
  if (whole(f, now)) { Q.draft = null; const v = f.val[Q.part]; if (v && v.t === now && (v.q || '') === (onBrg(f) ? Q.quad : '')) return NB2.fig.draw(); return put(set(f, now), Q.part); }
  Q.draft = now; if (!f.free && /^That comes to/.test(F.sum(now).why || '')) tell(F.sum(now).why + '.'); NB2.fig.draw();
}
const whole = (f, t) => good(f, t) && (onBrg(f) || F.isNum(t) || !/^[\d.]+$/.test(t)), set = (f, t) => F.setVal(f, Q.part, t, undefined, onBrg(f) ? Q.quad : undefined);
/* N, S, E and W are typed as they are read: N 60 E. With nothing else, E or W is due east or west */
function point(f, ch) {
  const old = f.brg === 'c' ? '' : textOf(f), n = old && F.exactAt(f, Q.part), [a, q] = n ? toQuad(n.n) : [0, 'NE'], t = Q.fresh && /[NS]/.test(ch) ? '' : n ? tidy(a) : textOf(f); let g = F.setStyle(f, true);
  if (!Q.quad) Q.quad = q; Q.quad = /[NS]/.test(ch) ? ch + Q.quad[1] : Q.quad[0] + ch; styleNow(true); Q.note = null; Q.bad = false; Q.draft = null;
  if (!t && /[EW]/.test(ch) && Q.fresh) { Q.fresh = true; return put(F.setVal(g, Q.part, '90', undefined, Q.quad), Q.part); }
  g = F.setVal(g, Q.part, t, undefined, Q.quad); Q.fresh = Q.fresh && !t; tell(t ? 'Clockwise from north when written in three figures.' : `From ${Q.quad[0] === 'N' ? 'north' : 'south'}: type the angle, then E or W.`); if (!put(g, Q.part)) NB2.fig.draw();
}
const styleNow = c => { DATA.shapes = { ...(DATA.shapes || {}), brg: c ? 'c' : '' }; };
function rub(all) {
  const f = fig(), t = textOf(f); if (typeOf(f, Q.part) === 'pt') { light(null); return NB2.fig.draw(); }
  if (!t) { if (blank(f)) return drop(); go(-1); return NB2.fig.draw(); }
  const now = all ? '' : t.slice(0, -1); Q.fresh = false; Q.note = null; Q.bad = false;
  if (!now || (Q.part === 'n' ? +now >= F.SIDES_MIN : whole(f, now))) { Q.draft = null; return put(set(f, now), Q.part) || NB2.fig.draw(); }
  /* on its way to something else ("2." or "1" of 12 sides): what stood there goes, what he is typing is shown */
  Q.draft = now; put(F.setVal(f, Q.part, ''), Q.part); NB2.fig.draw();
}
/* nothing given yet: rubbing out takes it away. What he drew is not nothing, but his own strokes go like one letter */
const blank = f => f.kind === 'ink' || !f.w && !f.ink && (!f.n || f.kind === 'bear' && f.n === 2) && !Object.keys(f.val).length && !Object.keys(f.mark).length && !f.more.length && !f.cons && !f.set;
function drop() { const b = Q.block; stop(); NB2.fig.drop(b); }
function rename(ch) {
  const f = fig(), c = ch.toUpperCase(); if (!/^[A-Z]$/.test(c) && !(/^[0-9′]$/.test(ch) && !Q.fresh)) return no('A corner’s name is one capital letter.');
  const to = /^[A-Z]$/.test(c) ? c : F.nameOf(f, Q.part)[0] + ch, g = F.rename(f, Q.part, to);
  if (!g) return no(`There is another ${to} already.`);
  Q.fresh = false; Q.note = null; Q.bad = false; if (!put(g, Q.part + 'name')) NB2.fig.draw();
}
/* the structure keys as the signs of a sum (KEYF-06); one bracket key opens, and closes what is open */
const SIGN = { '*': '×', '·': '×', '-': '−', '÷': '÷' };
function sign(k) {
  if (k === 'sqrt') return '√'; if (k === 'frac' || k === 'fracs') return '/'; if (k === 'sq2') return '²'; if (k !== 'paren') return null;
  const t = Q.fresh ? '' : textOf(fig()), open = t.split('(').length - t.split(')').length; return open > 0 && /[\d.π²)]$/.test(t) ? ')' : '(';
}
function key(code, arg) {
  if (Q.words) return wordKey(code, arg);
  if (Q.con && fig()) return conKey(code, arg);
  if (code === 'paste') return Q.part ? (([...String(arg).trim()].slice(0, F.SUM_MAX).forEach(c => c !== ' ' && type(c))), true) : false;
  if (Q.part === null && !F.roundOf(fig()).length && (code === 'left' || code === 'right')) return false;
  if (Q.part === null) { if (code === 'left') { go(-1); NB2.fig.draw(); return true; } if (code === 'right') { go(1); NB2.fig.draw(); return true; } if (code === 'del' || code === 'delword') { if (blank(fig())) { drop(); return true; } go(-1); NB2.fig.draw(); return true; } Q.bar = false; return false; }
  if (code === 'next') { next(); return true; }
  if (code === 'left' || code === 'right') { go(code === 'left' ? -1 : 1); NB2.fig.draw(); return true; }
  if (code === 'up' || code === 'down') { light(null); return false; }
  if (code === 'del' || code === 'delword') { rub(code === 'delword'); return true; }
  const t = code === 'tx' ? SIGN[arg] || arg : code === 'ch' ? NB2.fig.text(arg) : code === 's' || code === 'sq' ? sign(code === 'sq' ? 'sq' + arg : arg[0]) : null;
  if (t === null || [...t].length !== 1) { no('A number, or one letter such as x.'); return true; }
  if (t !== ' ' || (fig().free && Q.part !== 'n' && textOf(fig()) && !Q.fresh)) type(t); return true;
}

/* ---------- Describe it (KEYF-04, KEYF-05): the words are typed with our keys or the phone's, the shape follows ---------- */
function words(made) {
  const f = fig(); light(null); const t = made ? '' : write(f);
  Q.words = { t, at: t.length, bad: [], made: !!made, shown: false, tab: Q.tab || S.tab }; Q.tab = null; S.tab = 'ABC'; S.shift = false; keys();
  NB2.fig.draw();
}
function endWords(quiet) { const w = Q.words; Q.words = null; if (!w) return; if (S.tab === 'ABC' || S.tab === 'Phone') { S.tab = w.tab === 'Num' ? 'Geometry & trig' : w.tab; if (!quiet) keys(); else if (S.kb) keys(); } }
function follow() {
  const w = Q.words, r = read(w.t), f = fig(); w.bad = r.bad; w.shown = false;
  if (r.f) {
    /* what the words do not say is kept: its size, and on the same kind of shape the marks and the parts he added */
    const same = r.f.kind === f.kind && r.f.n === f.n, g = F.clean({ ...r.f, lines: f.lines, ...(f.rest ? { rest: true } : {}), ...(f.free ? { free: true } : {}), ...(f.w ? { w: f.w } : {}), ...(same && (f.free || f.turn) ? { g: f.g, turn: f.turn } : {}), ...(r.f.kind === 'bear' && (f.kind === 'bear' ? f.pole : NB2.fig.set().pole) ? { pole: true } : {}), ...(same && f.ink ? { ink: f.ink } : {}), ...(same && f.cons ? { cons: f.cons } : {}), ...(same && f.set ? { set: f.set, dim: f.dim } : {}), ...(same ? { more: f.more, mark: f.mark, k: f.k, names: { ...f.names, ...r.f.names }, ...(f.lab ? { lab: f.lab } : {}), val: { ...Object.fromEntries(Object.entries(f.val).filter(([k]) => k[0] === 'x')), ...r.f.val } } : { more: r.f.more, mark: r.f.mark }) });
    if (g && put(g, 'words')) return;
  }
  NB2.fig.draw();
}
/* the piece he is still writing is not called wrong yet */
const wrong = w => w.bad.filter(([a, b]) => w.shown || !(w.at >= a && w.at <= b + 1 && !/[,;.\n]/.test(w.t.slice(b, w.at))));
function wordKey(code, arg) {
  const w = Q.words, ins = t => { const s = [...t.replace(/\s+/g, ' ')].join('').slice(0, 300 - w.t.length); w.t = w.t.slice(0, w.at) + s + w.t.slice(w.at); w.at += s.length; follow(); };
  if (code === 'left' || code === 'right') { w.at = Math.max(0, Math.min(w.t.length, w.at + (code === 'left' ? -1 : 1))); NB2.fig.draw(); return true; }
  if (code === 'up' || code === 'down') { w.at = code === 'up' ? 0 : w.t.length; NB2.fig.draw(); return true; }
  if (code === 'del' || code === 'delword') { if (!w.at) return true; const n = code === 'del' ? 1 : Math.max(1, w.at - (w.t.slice(0, w.at).replace(/\s+$/, '').search(/\S+$/))); w.t = w.t.slice(0, w.at - n) + w.t.slice(w.at); w.at -= n; follow(); return true; }
  if (code === 'next') { if (w.bad.length && !w.shown) { w.shown = true; buzz(24); NB2.fig.draw(); return true; } done(); return true; }
  const t = code === 'paste' ? String(arg) : code === 'tx' ? arg : code === 'ch' ? NB2.fig.text(arg) : null; if (t !== null) ins(t); return true;
}
function done() { const w = Q.words; if (w && w.made && !w.t.trim() && blank(fig())) return drop(); endWords(); NB2.fig.draw(); }

/* ---------- constructions (SET-03): chosen on a part, then step by step; Q.con: the one on the card, Q.pick: what it still needs, Q.list ---------- */
const conNow = f => Q.con && F.consOf(f, Q.con), unitNow = f => solved(f).unit || f.u || '';
/* what can be made from the lit part: from a point its angles and what runs through it, from a line what cuts or follows it */
const LISTS = { seg: ['bisect', 'drop', 'para', 'same', 'along'], ang: ['half', 'arms'], pt: ['a90', 'a60', 'a45', 'a30', 'drop', 'para', 'round'] };
const canMake = f => F.canCons(f) && !f.free && LISTS[typeOf(f, Q.part)];
function choose(f, c) {
  const p = F.partOf(f, Q.part), t = p.t, need = MAKES[c].of; Q.list = false; Q.bar = false;
  if (need === 'S' && t === 'seg' || need === 'A') return make(f, c, p.of); if (need === 'P') return make(f, c, [p.id]);
  Q.pick = { c, from: p.id, want: t === 'pt' ? 'seg' : 'pt' }; tell(t === 'pt' ? (need === 'S' ? `Tap a line that starts at ${F.nameOf(f, p.id)}.` : 'Tap the line.') : 'Tap the point.'); NB2.fig.draw();
}
function picked(f, one) {
  const k = Q.pick, need = MAKES[k.c].of, a = F.partOf(f, k.from); if (!one || one.t !== k.want) return no(k.want === 'seg' ? 'Tap a line of the shape.' : 'Tap a point of the shape.');
  const [pt, sg] = a.t === 'pt' ? [a, one] : [one, a]; if (need === 'S' && !sg.of.includes(pt.id)) return no(`That line does not start at ${F.nameOf(f, pt.id)}.`);
  if (need === 'PS' && sg.of.includes(pt.id)) return no(`${F.nameOf(f, pt.id)} is an end of that line. Choose another.`);
  make(f, k.c, need === 'S' ? [pt.id, sg.of.find(x => x !== pt.id)] : [pt.id, ...sg.of]);
}
function make(f, c, of) {
  const r = F.addCons(f, c, of); if (!r) return no(`A shape holds up to ${F.CONS_MAX} constructions.`); const q = F.consSteps(r.f, solved(f), F.consOf(r.f, r.id)); if (!q.steps.length && !MAKES[c].v) return no(q.why);
  light(null); let g = r.f; if (/^a\d/.test(c)) { const [A, B] = of.map(i => solved(f).pts[i]), m = F.base(f).pts.map(i => solved(f).pts[i]), z = m.reduce((s, p) => s + (B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0]), 0); if (z < 0) g = F.setCons(g, r.id, { up: -1 }); }
  put(g.lines < 10 ? F.patch(g, { lines: 10 }) : g); Q.con = r.id; Q.fresh = true; Q.draft = null; NB2.fig.draw();
}
const unitCon = v => (v && v.u) || unitNow(fig());
function conStep(d) { const f = fig(), c = conNow(f), n = STEPS[c.c], at = c.at + d; Q.note = null; if (at < 1) return conDrop(); if (at > n) { light(null); return NB2.fig.draw(); } put(F.setCons(f, c.id, { at })); }
function conDrop() { const f = fig(), id = Q.con; light(null); put(F.dropCons(f, id)); }
/* the distance of a locus is typed here; next part is the next step */
function conKey(code, arg) {
  const f = fig(), c = conNow(f); if (!c) { light(null); return false; } if (code === 'next' || code === 'right') { conStep(1); return true; } if (code === 'left') { if (c.at > 1) conStep(-1); return true; }
  if (code === 'up' || code === 'down') { light(null); return false; } if (!MAKES[c.c].v) { if (code === 'del' || code === 'delword') { conStep(-1); return true; } light(null); return false; }
  const was = Q.draft !== null ? Q.draft : (c.v || { t: '' }).t, del = code === 'del' || code === 'delword', t = del ? null : code === 'tx' ? SIGN[arg] || arg : code === 'ch' ? NB2.fig.text(arg) : code === 's' || code === 'sq' ? sign(code === 'sq' ? 'sq' + arg : arg[0]) : null;
  if (!del && (t === null || [...t].length !== 1)) { no('Type a distance.'); return true; } const now = del ? was.slice(0, -1) : (Q.fresh ? '' : was) + (t === '-' ? '−' : t); Q.fresh = false; Q.note = null; Q.bad = false;
  if (del && !was) { conStep(-1); return true; } if (now && !F.isNum(now) && !F.typing(now) || F.isLetterValue(now)) { no('Type a distance, such as 3.'); return true; }
  if (F.isNum(now)) { Q.draft = null; const u = unitCon(c.v); put(F.setCons(f, c.id, { v: u ? { t: now, u } : { t: now } }), c.id); } else { Q.draft = now; if (!put(F.setCons(f, c.id, { v: undefined }), c.id)) NB2.fig.draw(); } return true;
}
function conHtml(f, c) {
  const M = MAKES[c.c], n = STEPS[c.c], q = F.consSteps(f, solved(f), c), at = Math.min(c.at, n), names = c.of.map(i => F.nameOf(f, i)), on = M.of === 'S' && /^a\d/.test(c.c) ? ' at ' + names[0] : M.of === 'P' ? ' ' + names[0] : M.of === 'PS' ? ` ${names[0]} to ${names[1]}${names[2]}` : ' ' + names.join('');
  const say = Q.bad ? Q.note : Q.draft !== null ? Q.draft : q.steps.length ? q.steps[at - 1].say : q.why, v = M.v ? b('cunit', `Unit: ${unitCon(c.v) || 'none'}. Change it`, `${esc(Q.draft !== null ? Q.draft : (c.v || { t: '?' }).t)} ${unitCon(c.v)}`, 'fgu') : '';
  return `<div class="fgw con"><div class="fgcn"><b>${esc(M.word)}</b><span>${esc(on.trim())}</span><i>${q.steps.length ? `${at} of ${n}` : ''}</i></div><div class="fgcs${Q.bad ? ' bad' : ''}" role="status">${esc(say)}</div><div class="fgcb">${/^a\d/.test(c.c) ? b('cside', 'Make it on the other side', svg(IC.side, 20), 'fgi') : ''}${b('cfade', c.fade ? 'Show the arcs darker' : 'Fade the arcs', svg(IC.fade, 20), 'fgi', ` aria-pressed="${!!c.fade}"`)}${b('cdel', 'Delete this construction', svg(IC.del, 20), 'fgi')}${v}<em></em>${at > 1 ? b('cback', 'Back one step', 'Back', 'fgp') : ''}${b('cnext', at < n ? 'The next step' : 'Finish', at < n ? 'Next step' : 'Done', 'fgp main', q.steps.length ? '' : ' disabled')}</div></div>`;
}

/* ---------- a part's marks (LAB-04), and the whole figure's ---------- */
function tools(f) {
  if (Q.list) return (LISTS[typeOf(f, Q.part)] || []).map(c => ['make ' + c, SHORT[c], PIC[c]]);
  const l = partTools(f); if (canMake(f)) l.splice(l.length && l[l.length - 1][4] ? -1 : l.length, 0, ['cons', 'Construct', IC.cons]);
  if (Q.part === null && f.cons) l.splice(-1, 0, ...f.cons.slice(-1).map(() => ['conlast', 'Steps', IC.cons])); if (Q.part === null && f.set) l.splice(-1, 0, ['dim', 'Fade arcs', IC.fade, f.dim ? 1 : 0], ['rubset', 'Rub out arc', IC.rub]); return l;
}
const arcs2 = '<path d="M9 4.500q3 1 5 4M15 4.500q-3 1-5 4" stroke-width="1.300"/>', PIC = {
  bisect: arcs2 + '<path d="M3 16h18M12 7v14"/>', same: arcs2 + '<path d="M12 7v14"/><path d="M5 16h.01M19 16h.01" stroke-width="3"/>', drop: '<path d="M3 17h18M12 5v12M12 13.500h3.500V17"/><path d="M12 5h.01" stroke-width="3.500"/>', para: '<path d="M4 17h16M4 8h16"/><path d="M8 8h.01" stroke-width="3.500"/>',
  along: '<path d="M7 12h10"/><path d="M7 7h10a5 5 0 0 1 0 10H7A5 5 0 0 1 7 7Z" stroke-width="1.300"/>', round: '<circle cx="12" cy="12" r="8" stroke-width="1.300"/><path d="M12 12h.01" stroke-width="3.500"/><path d="M12 12h8"/>', half: '<path d="M20 19H4L14 4M4 19l15-8"/>', arms: '<path d="M20 19H4L14 4"/><path d="M4 19l15-8" stroke-dasharray="2.500 3"/>',
  a90: '<path d="M5 4v15h15M5 15h4v4"/>', a60: '<path d="M20 19H4L12.500 4.300M10 19a6 6 0 0 0-3-5.200"/>', a45: '<path d="M20 19H4L16 7M10 19a6 6 0 0 0-1.800-4.200"/>', a30: '<path d="M20 19H4l14-8M12 19a8 8 0 0 0-1.100-4"/>',
};
const SHORT = { bisect: 'Bisect it', drop: '90° line from a point', para: 'Parallel through a point', same: 'As far from both ends', along: 'Fixed distance from it', half: 'Bisect it', arms: 'As far from both lines', a90: '90° angle here', a60: '60° angle here', a45: '45° angle here', a30: '30° angle here', round: 'Fixed distance from it' };
function partTools(f) {
  const t = Q.words ? '' : typeOf(f, Q.part), m = (Q.part && f.mark[Q.part]) || {}, added = f.more.some(x => x.id === Q.part), n = k => (m[k] ? ' ' + '′'.repeat(m[k]) : ''), tri = t === 'pt' && F.across(f, Q.part), foot = t === 'pt' && F.groundOf(f, Q.part);
  const del = ['del', 'Delete', IC.del, 0, 'danger'];
  if (t === 'seg' && f.kind === 'bear') return [['value', 'Value', IC.value], ['letter', 'Letter', IC.letter], ['brg', 'Bearing', IC.north], ['mid', 'Midpoint', IC.mid], del];
  if (t === 'ang' && F.isBrg(F.partOf(f, Q.part))) return [['value', 'Value', IC.value], ['letter', 'Letter', IC.letter], ['style', styleName(f), IC.north], del];
  if (t === 'seg') return [['value', 'Value', IC.value], ['letter', 'Letter', IC.letter], ['eq', 'Equal' + n('eq'), IC.eq, m.eq], ['par', 'Parallel' + n('par'), IC.par, m.par], ['mid', 'Midpoint', IC.mid], del];
  if (t === 'ang') return [['value', 'Value', IC.value], ['letter', 'Letter', IC.letter], ['square', 'Right angle', IC.square], ['eq', 'Equal' + n('eq'), IC.eq, m.eq], del];
  if (t === 'pt') return [['name', 'Rename', IC.name], ['join', 'Join to', IC.join], ...(foot ? [['height', 'Height', IC.height]] : []), ...(tri ? [['bis', 'Bisector', IC.bis], ['med', 'Median', IC.med]] : []), ...(added ? [del] : [])];
  if (t === 'circ') return [['on', 'Point on it', IC.point], ...(added ? [del] : [])];
  if (f.kind === 'ink') return [['small', 'Smaller', IC.small], ['large', 'Larger', IC.large], ['gone', 'Delete', IC.del, 0, 'danger']];
  return [...(f.kind === 'bear' ? [...(f.n <= F.LEGS_MAX ? [['leg', 'Add a leg', IC.leg]] : []), ...(f.n > 2 ? [['less', 'Remove leg', IC.less]] : []), ['style', styleName(f), IC.north], ['poles', 'N E S W', IC.poles, f.pole ? 1 : 0]] : F.KINDS[f.kind].eye ? [['eye', 'Eye height', IC.eye, f.eye ? 1 : 0]] : f.kind === 'trap' ? [['legs', 'Equal sides', IC.legs, f.legs ? 1 : 0]] : []), ['small', 'Smaller', IC.small], ['large', 'Larger', IC.large], ['words', 'Describe it', IC.words], ['free', 'Sketch', IC.free, f.free ? 1 : 0], ...(solved(f).two ? [['one', f.one ? 'Keep both' : 'Only this', IC.one, f.one ? 1 : 0]] : []), ['gone', 'Delete', IC.del, 0, 'danger']];
}
const styleName = f => (f.brg === 'c' ? '060°' : 'N 60° E');
const cyc = (f, k) => F.setMark(f, Q.part, k, (((f.mark[Q.part] || {})[k] || 0) + 1) % 4);
/* parts made from others: the figure is full at 60 parts (FIG-11) */
function made(r, id) { if (!r) return no('This shape is full, or has that already.'); put(r.f); light(id === undefined ? r.ids[0] : id); NB2.fig.draw(); }
const DO = {
  cons: () => { Q.list = true; NB2.fig.draw(); }, conlast: f => { const l = f.cons.map(c => c.id), i = l.indexOf(Q.last); Q.last = l[(i + 1) % l.length]; const id = Q.last; light(null); Q.con = id; NB2.fig.draw(); },
  dim: f => put(F.patch(f, { dim: !f.dim })), rubset: f => { put(F.dropSet(f)); NB2.fig.draw(); },
  cnext: () => conStep(1), cback: () => conStep(-1), cdel: () => conDrop(), cfade: f => put(F.setCons(f, Q.con, { fade: !conNow(f).fade })), cside: f => put(F.setCons(f, Q.con, { up: conNow(f).up === -1 ? 1 : -1 })),
  cunit: f => { const c = conNow(f), u = unitCon(c.v), n = F.UNITS[(F.UNITS.indexOf(u) + 1) % F.UNITS.length]; if (!c.v) return no('Type the distance first.'); put(F.setCons(f, Q.con, { v: n ? { t: c.v.t, u: n } : { t: c.v.t } })); },
  prev: () => { go(-1); NB2.fig.draw(); }, next: () => { next(); }, more: () => { Q.bar = !Q.bar; Q.list = false; Q.join = null; NB2.fig.draw(); },
  value: () => { Q.bar = false; Q.fresh = true; NB2.fig.draw(); },
  letter: f => { const l = LETTERS[typeOf(f, Q.part)] || LETTERS.seg, now = (f.val[Q.part] || {}).t, i = l.indexOf(now), used = new Set(Object.entries(f.val).filter(([k]) => k !== Q.part).map(([, v]) => v.t)); let j = i; for (let g = 0; g < l.length; g++) { j = (j + 1) % l.length; if (!used.has(l[j])) break; } Q.draft = null; Q.fresh = true; put(set(f, l[j]), Q.part + 'letter'); },
  /* a path: legs, a bearing from a line's other end, how bearings are written (DIA-01); an eye above the ground (DIA-02) */
  leg: f => { const g = F.addLeg(f); if (!g) return no(`A path has up to ${F.LEGS_MAX} legs.`); put(g.n > 3 && g.lines < 12 ? F.patch(g, { lines: 12 }) : g); light('a' + (g.n - 2)); NB2.fig.draw(); }, less: f => { put(F.dropLeg(f)); light(null); NB2.fig.draw(); }, brg: f => { const r = F.addBearing(f, Q.part); if (!r) return no('Both its bearings are there already.'); put(r.f); light(r.ids[0]); NB2.fig.draw(); },
  poles: f => { const on = !f.pole; DATA.shapes = { ...(DATA.shapes || {}), pole: on }; put(F.patch(f, { pole: on || undefined, ...(on && f.lines < 12 ? { lines: 12 } : {}) })); tell(on ? 'North, east, south and west at every point.' : 'Only north at every point.'); NB2.fig.draw(); },
  style: f => { const c = f.brg !== 'c', p = Q.part; styleNow(c); put(F.setStyle(f, c)); if (p) light(p); tell(c ? 'Bearings from north or south.' : 'Bearings in three figures, clockwise from north.'); NB2.fig.draw(); },
  quad: f => { const t = textOf(f), q = QUADS[(QUADS.indexOf(Q.quad) + 1) % 4]; Q.quad = q; Q.note = null; Q.bad = false; if (Q.draft !== null || !t) return NB2.fig.draw(); const fresh = Q.fresh; put(F.setVal(f, Q.part, t, undefined, q), Q.part + 'quad'); Q.fresh = fresh; NB2.fig.draw(); },
  legs: f => { put(F.setLegs(f, !f.legs)); tell(f.legs ? 'Any trapezium.' : 'Isosceles trapezium: its slanting sides are equal.'); NB2.fig.draw(); },
  eye: f => { const g = F.setEye(f, !f.eye); put(g); if (g.eye) light('s3'); else light(null); NB2.fig.draw(); },
  eq: f => put(cyc(f, 'eq'), Q.part + 'eq'), par: f => put(cyc(f, 'par'), Q.part + 'par'), square: f => { Q.draft = null; Q.fresh = true; put(F.setVal(f, Q.part, (f.val[Q.part] || {}).t === '90' ? '' : '90')) || NB2.fig.draw(); },
  mid: f => made(F.addMid(f, Q.part)), height: f => { const r = F.addHeight(f, Q.part); made(r, r && F.KINDS[f.kind].quad ? r.ids[1] : undefined); }, bis: f => made(F.addBisector(f, Q.part)), med: f => made(F.addMedian(f, Q.part)), on: f => made(F.addOn(f, Q.part, 60)),
  del: f => { const own = f.more.some(x => x.id === Q.part), g = F.remove(f, Q.part); if (own) { const p = Q.part; Q.part = null; put(g, null); void p; light(null); } else { Q.draft = null; Q.fresh = true; put(g); } NB2.fig.draw(); },
  name: () => { Q.bar = false; Q.fresh = true; tell('Type its new letter.'); if (S.tab !== 'ABC') { if (!Q.tab) Q.tab = null; S.tab = 'ABC'; S.shift = true; keys(); } NB2.fig.draw(); },
  join: () => { Q.bar = false; Q.join = Q.part; tell('Tap the point to join it to.'); NB2.fig.draw(); },
  small: f => { if (F.linesOf(f) <= 4) return no('That is the smallest.'); size(f, -2); }, large: f => { if (F.linesOf(f) >= F.LINES_MAX) return no('That is the largest.'); size(f, 2); },
  words: () => { Q.bar = false; words(false); }, one: f => put(F.patch(f, { one: !f.one })),
  /* a free sketch and back to true scale, when what is written on it allows (FIG-06) */
  free: f => { const r = F.setFree(f, !f.free); if (r.why) return no(r.why); tell(r.f.free ? 'Free sketch. Drag and label it as you like.' : 'True scale again.'); put(r.f); }, gone: () => drop(),
  other: f => put(F.patch(f, { alt: ((f.alt || 0) + 1) % (solved(f).count || 2) })), rest: f => put(F.patch(f, { rest: !f.rest })), done: () => done(),
  unit: f => { const v = f.val[Q.part], u = (v && F.isNum(v.t) ? v.u : f.u) || '', g = F.setUnit(f, Q.part, F.UNITS[(F.UNITS.indexOf(u) + 1) % F.UNITS.length]); Q.fresh = true; put(g, Q.part + 'unit') || NB2.fig.draw(); },
};
/* bigger or smaller on the page: no value changes (FIG-05); labels he moved go in step */
function size(f, d) { const was = F.linesOf(f), now = Math.max(F.LINES_MIN, Math.min(F.LINES_MAX, was + d)), z = now / was; tell(`${now} lines tall.`); put(F.patch(f, { lines: now, ...(f.w ? { w: f.w * z } : {}), ...(f.lab ? { lab: Object.fromEntries(Object.entries(f.lab).map(([k, [x, y]]) => [k, [x * z, y * z]])) } : {}) }), 'size'); }

/* ---------- the line above the keys: which part, what is still needed, what is wrong ---------- */
const b = (a, label, inner, cls = '', more = '') => `<button type="button" data-fg="${a}" class="${cls}" aria-label="${label}"${more}>${inner}</button>`;
function lineHtml(f) {
  if (Q.words) {
    const w = Q.words, bad = wrong(w), cs = [...w.t], at = i => bad.some(([a, c]) => i >= a && i < c); let i = 0, h = '';
    for (const c of cs) { if (i === w.at) h += '<i class="fgc"></i>'; h += `<span data-i="${i}"${at(i) ? ' class="fgb"' : ''}>${c === ' ' ? '&nbsp;' : esc(c)}</span>${c === ' ' ? '<wbr>' : ''}`; i += c.length; } if (w.at >= w.t.length) h += '<i class="fgc"></i>';
    const say = !w.t.trim() ? 'Like: triangle ABC, AB = 5, angle B = 60' : bad.length ? `Not understood: ${esc(w.t.slice(...bad[0]).slice(0, 24))}. The rest is used.` : F.say(f, solved(f)).text;
    return `<div class="fgw"><div class="fgt" role="textbox" aria-label="Describe the shape: ${esc(w.t) || 'empty'}">${h}</div><div class="fgm${bad.length ? ' bad' : ''}" role="status">${say}</div></div>${b('done', 'Finish describing', 'Done', 'fgp main')}`;
  }
  if (conNow(f)) return conHtml(f, conNow(f));
  const s = solved(f), m = Q.note ? { text: Q.note, bad: Q.bad } : Q.part && typeOf(f, Q.part) === 'pt' ? { text: 'Type a letter to rename it.' } : F.say(f, s, Q.part), title = Q.part ? F.titleOf(f, Q.part) : F.figTitle(f), t = typeOf(f, Q.part), v = f.val[Q.part], rest = !Q.part;
  let r = '';
  if (rest) {
    if (f.kind === 'bear' && f.n <= F.LEGS_MAX && (f.n > 2 || s.done)) r += f.n === 2 ? b('leg', 'Add a leg', 'Add a leg', 'fgp main') : b('leg', 'Add a leg', svg(IC.leg, 22), 'fgi');
    if (s.two && !f.one) r += b('other', f.kind === 'bear' ? 'Show the other path' : F.KINDS[f.kind].quad ? 'Show the other shape' : 'Show the other triangle', 'Show the other', 'fgp main');
    else if ((s.done || s.ring || F.KINDS[f.kind].quad) && !s.err && (Object.keys(F.workedOut(f, s)).length || f.rest)) r += b('rest', f.rest ? 'Hide what the app worked out' : 'Show what the app can work out', f.rest ? 'Hide the rest' : 'Show the rest', 'fgp');
    r += b('more', 'Size, describe, delete', svg(Q.bar ? IC.shut : IC.more, 22), 'fgi', ` aria-expanded="${Q.bar}"`);
  } else {
    if (t === 'seg') { const u = (v && F.isNum(v.t) ? v.u : f.u) || ''; r += b('unit', `Unit: ${u || 'none'}. Change it`, u || 'unit', 'fgu' + (u ? '' : ' none')); }
    if (Q.quad && onBrg(f)) r += b('quad', `From ${Q.quad[0] === 'N' ? 'north' : 'south'} to ${Q.quad[1] === 'E' ? 'east' : 'west'}. Change it`, Q.quad[0] + ' ' + Q.quad[1], 'fgu');
    r += b('prev', 'The part before', svg(IC.prev), 'fgi') + b('next', 'The next part', svg(IC.next), 'fgi');
  }
  return b('more', `${title}. ${Q.bar ? 'Close its marks' : 'Its marks and more'}`, `<b>${esc(title)}</b>`, 'fgh', ` aria-expanded="${Q.bar}"`) .replace('</b></button>', `</b><span class="fgm${m.bad ? ' bad' : ''}">${esc(m.text)}</span></button>`) + r;
}
function barHtml(f) { const l = Q.bar && !Q.words ? tools(f) : []; return l.length ? `<div class="fgbar${Q.list ? ' pick' : l.length > 8 ? ' two five' : l.length > 6 ? ' two' : ''}" role="toolbar" aria-label="${esc(Q.part ? F.titleOf(f, Q.part) : F.figTitle(f))}">${l.map(([a, n, d, on, cls]) => b(a, n.replace(/′+/, m => `, ${m.length} mark${m.length > 1 ? 's' : ''}`), svg(d) + `<span>${n}</span>`, cls || '', on === undefined ? '' : ` aria-pressed="${!!on}"`)).join('')}</div>` : ''; }
function line() {
  const kb = g$('#kb'), gr = IT().on, f = gr ? IT().fig() : fig();
  if (!gr && !Q || !f || !kb || S.panel || S.pnav) { if (EL && EL.isConnected) { EL.remove(); g$('.work')?.classList.remove('figon'); keyWord(); fit(); clear(); } return; }
  if (!EL) { EL = document.createElement('div'); EL.id = 'figline'; EL.setAttribute('role', 'group'); EL.setAttribute('aria-label', 'The shape'); EL.innerHTML = '<div class="fgl"></div><span class="fgs" role="status"></span>'; bind(EL); }
  const l = EL.querySelector('.fgl'), [h, bar, wordy] = gr ? IT().html() : [lineHtml(f), barHtml(f), !!Q.words || !!conNow(f)]; EL.classList.toggle('words', wordy);
  if (l._h !== h) { l._h = h; l.innerHTML = h; const c = l.querySelector('.fgc'), t = l.querySelector('.fgt'); if (c && t) { const y = c.offsetTop; if (y + 24 > t.scrollTop + t.clientHeight) t.scrollTop = y + 24 - t.clientHeight; else if (y < t.scrollTop) t.scrollTop = y; } }
  if (EL._b !== bar) { EL._b = bar; EL.querySelector('.fgbar')?.remove(); if (bar) EL.insertAdjacentHTML('beforeend', bar); clear(); }
  const says = gr ? IT().says() : Q.words || Q.con ? '' : (Q.part ? F.titleOf(f, Q.part) + '. ' : '') + (Q.note || F.say(f, solved(f), Q.part).text), live = EL.querySelector('.fgs'); if (live.textContent !== says) live.textContent = says;
  keyWord(); const was = EL.offsetHeight; if (EL.parentElement !== kb.parentElement || EL.nextElementSibling !== kb) { kb.before(EL); g$('.work').classList.add('figon'); fit(); EL._t = EL.offsetHeight; clear(); } else if (was !== EL._t) { EL._t = was; fit(); clear(); }
}
/* Amani stands above the card, never on it */
const clear = () => requestAnimationFrame(() => window.SHELL?.refresh?.());
/* the wide key says what it does now */
function keyWord() { const k = g$('#kb .nav [data-k="↵ next line"]'), s = k && k.querySelector('small'); if (!s) return; const w = IT().on ? IT().word() : Q ? (Q.words ? 'done' : Q.con ? 'next step' : Q.part ? 'next part' : 'next line') : 'next line'; if (s.textContent !== w) { s.textContent = w; k.setAttribute('aria-label', w === 'next line' ? 'Next line' : w === 'done' ? 'Finish describing' : w === 'next part' ? 'Next part' : w[0].toUpperCase() + w.slice(1)); } }
function bind(el) {
  el.addEventListener('pointerdown', e => e.stopPropagation());
  el.addEventListener('click', e => {
    e.stopPropagation(); if (IT().on) { const t = e.target.closest('[data-fg],[data-ax]'); if (t) { buzz(); IT().act(t.dataset.fg, t); } return; } if (!Q) return; const f = fig(), t = e.target.closest('[data-fg]'); if (!f) return;
    if (t) { if (t.disabled) return; buzz(); const a = t.dataset.fg; if (a.startsWith('make ')) return choose(f, a.slice(5)); return DO[a](f); }
    const x = e.target.closest('.fgt'); if (x && Q.words) { let best = Q.words.t.length, bd = 1e9; for (const c of x.querySelectorAll('[data-i]')) { const r = c.getBoundingClientRect(), row = e.clientY >= r.top && e.clientY <= r.bottom ? 0 : 1e4 + Math.abs(e.clientY - r.top) * 10; for (const [px, i] of [[r.left, +c.dataset.i], [r.right, +c.dataset.i + c.textContent.length]]) { const d = Math.abs(e.clientX - px) + row; if (d < bd) { bd = d; best = i; } } } Q.words.at = best; NB2.fig.draw(); }
  });
}

/* ---------- fingers on the figure ---------- */
/* a tap: that part is lit; the same part again shows its marks; clear paper inside the figure puts it to rest */
function tap(p) {
  const at = NB2.fig.here(); if (!at || at.node !== p.node) return; if (!Q || Q.node !== p.node) { stop(); start(at.block, at.node); }
  const f = fig(), el = NB2.fig.el(p.node), g = el && el._g; if (!f || !g) return; if (Q.words) endWords();
  const id = partAt(g, p.x, p.y, Math.max(14, 20 / NB2.fig.scale() * 0.8)), one = id && F.partOf(f, id);
  if (Q.pick) return picked(f, one);
  if (Q.join) { const from = Q.join; if (one && one.t === 'pt' && id !== from) return made(F.addLine(f, from, id)); light(null); return NB2.fig.draw(); }
  if (!id) { const was = Q.part; light(null); if (was === null) Q.bar = !Q.bar; } else if (id === Q.part) { Q.bar = !Q.bar; Q.note = null; } else light(id);
  if (id) buzz(); NB2.fig.draw();
}
const stateNow = () => Object.assign({ id: Q.node, part: Q.part, draft: Q.draft, quad: Q.quad || '' }, Q.view ? { view: Q.view, fig: Q.live } : {});
/* a finger came down on the figure being worked on: on a corner (22 px round it) or a label of it */
function grab(cx, cy) {
  const el = Q && !Q.words && !Q.join && !Q.pick && NB2.fig.el(Q.node), g = el && el._g, f = fig(); if (!g || g.apart || !f || NB2.fig.here()?.node !== Q.node) return null;
  const k = NB2.fig.scale(), r = el.getBoundingClientRect(), at = (x, y) => [(x - r.left) / k, (y - r.top) / k], [x, y] = at(cx, cy), s = el._s;
  let pt = null, pd = 22 / k; for (const id in g.pts) { const p = F.partOf(f, id); if (!p) continue; const d = Math.hypot(x - g.pts[id][0], y - g.pts[id][1]); if (d < pd) { pd = d; pt = id; } }
  let lab = null, ld = Infinity; for (const l of g.labels) if (l.anchor && ['val', 'name', 'rest'].includes(l.kind) && Math.abs(x - l.x) <= l.w / 2 + 8 && Math.abs(y - l.y) <= l.h / 2 + 8) { const d = Math.hypot(x - l.x, y - l.y); if (d < ld) { ld = d; lab = l; } }
  if (lab && (!pt || ld < pd - 4)) return moveLabel(f, g, lab, x, y, at);
  if (!pt) return null; if (!F.canDrag(f, s, pt)) return f.more.some(m => m.id === pt) ? null : { whole: true };
  return moveCorner(f, s, g, pt, x, y, at, el);
}
function drawn(q, end, on = () => !!Q) {                                        /* one drawing a frame, however fast the finger's reports come */
  let want = null, id = 0; const run = () => { id = 0; const w = want; want = null; if (w && on()) q(...w); };
  return { move(x, y) { want = [x, y]; if (!id) id = requestAnimationFrame(run); }, end(cancelled) { if (id) cancelAnimationFrame(id); if (want && !cancelled) run(); want = null; if (on()) end(cancelled); } };
}
function moveCorner(f0, s0, g, id, x, y, at, el) {
  const [px, py] = g.pts[id], off = [px - x, py - y], B = F.base(f0).pts, flat = p => Math.abs(s0.pts[p][1] - s0.pts[B[1] || B[0]][1]) < 1e-6, fix = f0.kind === 'bear' ? (id === 'p0' ? 'p1' : 'p0') : f0.kind === 'circle' || f0.kind === 'diam' || f0.more.some(m => m.id === id) ? 'p0' : B.find(p => p !== id && flat(p)) || B.find(p => p !== id), k0 = g.k;
  const given = F.parts(f0).filter(p => p.t === 'seg' && f0.val[p.id] && F.isNum(f0.val[p.id].t)).map(p => `${F.wordOf(f0, p.id)} stays ${f0.val[p.id].t}${f0.val[p.id].u ? ' ' + f0.val[p.id].u : ''}.`)[0];
  light(id); let last = f0, F0 = f0; const X = g.pts[fix]; let ox = g.ox, oy = g.oy;
  return drawn((cx, cy) => {
    const p = at(cx, cy), u = [Math.max(6, Math.min(g.w - 6, p[0] + off[0])), Math.max(10, Math.min(g.h - 4, p[1] + off[1]))];
    const f = F.drag(F0, s0, id, [(u[0] - g.ox) / k0, (g.oy - u[1]) / k0]); if (!f) return; const s = F.solve(f); if (!s.pts[fix]) return;
    ox = X[0] - s.pts[fix][0] * k0; oy = X[1] + s.pts[fix][1] * k0; last = f; Q.live = f; Q.view = { k: k0, ox, oy, nts: g.nts };
    if (!Q.note) { tell(f0.free ? 'It goes where you take it.' : (given ? given + ' ' : '') + 'Only what you have not given changes.'); line(); }
    NB2.fig.frame(SENT = stateNow()); loupe(el, id);
  }, cancelled => { Q.view = Q.live = null; loupe(null); if (!cancelled && last !== f0 && put(last)) return; NB2.fig.draw(); });
}
function moveLabel(f0, g, l, x, y, at) {
  let last = null; const off = [l.x - x, l.y - y];
  return drawn((cx, cy) => { const p = at(cx, cy); last = F.patch(f0, { lab: { ...(f0.lab || {}), [l.id]: [p[0] + off[0] - l.anchor[0], p[1] + off[1] - l.anchor[1]] } }); Q.live = last; Q.view = { k: g.k, ox: g.ox, oy: g.oy, nts: g.nts }; NB2.fig.frame(SENT = stateNow()); },
    cancelled => { Q.view = Q.live = null; if (!cancelled && last && put(last)) return; NB2.fig.draw(); });
}
/* the point under his finger, twice as large, in a ring above it (FIG-09) */
let RING = null;
function loupe(el, id) {
  if (!el) { if (RING) RING.remove(); RING = null; return; } const g = el._g, p = g && g.pts[id]; if (!p) return;
  if (!RING) { RING = document.createElement('div'); RING.id = 'figring'; RING.setAttribute('aria-hidden', 'true'); RING.innerHTML = '<div class="pgcopy eng"></div>'; g$('#app').appendChild(RING); }
  const r = el.getBoundingClientRect(), k = NB2.fig.scale(), x = r.left + p[0] * k, y = r.top + p[1] * k, c = el.cloneNode(true), box = RING.firstChild; c.querySelectorAll('.f-seld,.fbox').forEach(e => e.remove()); c.style.position = 'absolute'; c.style.left = c.style.top = '0';
  const look = el.closest('.blk'); box.className = 'pgcopy eng ' + [...look.classList].filter(q => q.startsWith('ink-')).join(' '); box.style.transform = `translate(46px,46px) scale(${2 * k}) translate(${-p[0]}px,${-p[1]}px)`; box.replaceChildren(c);
  RING.style.left = Math.max(4, Math.min(innerWidth - 96, x - 46)) + 'px'; RING.style.top = (y - 130 < 4 ? y + 44 : y - 130) + 'px';
}

const SHAPER = {
  ready: CSS, get words() { return !!(Q && Q.words); }, on: () => IT().on || !!Q && !!fig(), get state() { return IT().on ? IT().state : Q; },
  /* nb2.js, before it draws: what is being worked on, or null. The cursor beside a figure is enough */
  sync() {
    const at = NB2.fig.here(); const own = at && OWN[at.fig.kind]; if (own) { if (!own.on) ownStop(); stop(); return SENT = own.sync(at); } ownStop(); if (!at) { stop(); return SENT = null; }
    if (!Q || Q.node !== at.node) { stop(); start(at.block, at.node); } Q.block = at.block;
    if (Q.part && !F.partOf(at.fig, Q.part)) light(null); if (Q.join && !F.partOf(at.fig, Q.join)) Q.join = null; if (Q.con && !F.consOf(at.fig, Q.con)) light(null); if (Q.pick && !F.partOf(at.fig, Q.pick.from)) light(null);
    const st = stateNow(); if (!SENT || ['id', 'part', 'draft', 'quad', 'view', 'fig'].some(k => SENT[k] !== st[k])) SENT = st; return SENT;
  },
  drawn: line, mount: line, keys: keyWord, key: (code, arg) => (IT().on ? IT().key(code, arg) : key(code, arg)),
  tap(p) { const at = NB2.fig.here(), own = at && at.node === p.node && OWN[at.fig.kind]; if (own) { if (!own.on || own.state.node !== at.node) { stop(); ownStop(); own.sync(at); } return own.tap(p); } ownStop(); return tap(p); }, grab: (x, y) => (IT().on ? IT().grab(x, y) : grab(x, y)),
  begin(block, node, w) { const at = NB2.fig.here(); if (!at || at.node !== node) return; stop(); const own = OWN[at.fig.kind]; if (own) { ownStop(); own.sync(at); own.begin(); return NB2.fig.draw(); } start(block, node); if (w) return words(true); light(F.roundOf(at.fig)[0]); NB2.fig.draw(); },
  /* △ ∠ ○ while he is describing: the sign itself */
  typed(kind) { if (!Q || !Q.words) return false; wordKey('tx', { tri: '△', angle: '∠', circle: 'circle ' }[kind] || ({ penta: 'pentagon', hexa: 'hexagon', octa: 'octagon' }[kind] || (F.KINDS[kind] ? F.KINDS[kind].word.toLowerCase() : kind)) + ' '); return true; },
  whole() { light(null); tell('These values fix the shape, so the whole figure moves.'); line(); },
  reset() { for (const k in OWN) OWN[k].reset(); if (Q) { Q.draft = null; Q.fresh = true; Q.note = null; if (Q.words) { endWords(); } } },
  back() { if (IT().on && S.kb) return IT().back(); if (!Q || !S.kb) return false; if (Q.pick) { light(Q.part); NB2.fig.draw(); return true; } if (Q.list) { Q.list = false; NB2.fig.draw(); return true; } if (Q.bar) { Q.bar = false; NB2.fig.draw(); return true; } if (Q.con) { light(null); NB2.fig.draw(); return true; } if (Q.words) { done(); return true; } return false; },
};
for (const k in OWN) OWN[k].lend({ svg, IC, b, esc, drawn, loupe, buzz, line, frame: s => SENT = s });
window.SHAPER = SHAPER;
