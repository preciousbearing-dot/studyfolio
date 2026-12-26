/* One notebook for each subject (0.22.0, docs/plan-school-classroom.md): from a topic in School straight to its notes, practice or exercise, and
   back to the topic; Contents, the history of a notebook by topic; and its size in leaves. The rules are engine/journal.js.
   S.study = { t: topic, sub } while he came from a topic: the bar over the page then changes between its notes, practice and exercise. */
import * as J from '../engine/journal.js';
import * as PL from '../engine/pagelist.js';
import { bestOf } from '../engine/lessons.js';
import { tally } from '../engine/exercise.js';

const g$ = s => document.querySelector(s), bk = () => DATA.books.find(b => b.id === S.bookId), svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = { back: svg('<path d="M15 5l-7 7 7 7"/>'), page: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M12.500 10v6M9.500 13h6"/>') };
const KIND = { n: 'Notes', p: 'Practice', e: 'Exercise', w: 'Writing' }, T = { next: null, sheet: null };
const btn = (a, label, inner, cls = '', more = '') => `<button class="${cls}" data-do="study" data-arg="${a}" aria-label="${label}"${more}>${inner}</button>`;
const headOf = (k, t) => (k === 'p' ? t.slice(0, TITLE_MAX - 10) + ', practice' : t), kindHere = () => { const o = J.on(bk(), S.pg); return o && S.study && J.same(o.t) === J.same(S.study.t) ? o.k : null; };

/* ---------- places ---------- */
/* a page for this topic and kind, at the first free place; its topic is written where a title goes */
function fresh(b, k, t) { const at = J.nextFree(b); if (at >= b.pages.length) PL.insertPage(b, at, emptyDoc(), today()); else b.dates[at] = today(); setSheet(b, at, { on: { k, t }, title: headOf(k, t) }); return at; }
/* where a button of the topic leads: { pg, ask } (ask: no exercise yet, so its questions are asked for) */
function place(b, k, t) { syncPids(b); if (k === 'e') { const s = J.setFor(b, t); return s ? { pg: s.i } : { pg: Math.max(0, J.nextFree(b) - 1), ask: true }; } const i = J.lastFor(b, k, t); return { pg: i >= 0 ? i : RO ? b.last : fresh(b, k, t) }; }
/* a page made for a topic and left with nothing on it goes again */
function tidy(b, keep) {
  if (RO || !b || !b.looks) return; for (let i = b.pages.length - 1; i >= 0; i--) { const o = (b.looks[b.pids[i]] || {}).on; if (!o || i === keep || PL.hasWriting(b.pages[i]) || PL.roughUsed(b, b.pids[i])) continue; const s = sheetOf(b, i); if (s.q || s.title && s.title !== headOf(o.k, o.t)) continue;
    if (b.pages.length < 2) { setSheet(b, i, { on: null, title: '' }); continue; } const pid = b.pids[i]; for (const k of ['pages', 'pids', 'dates']) b[k].splice(i, 1); setSheet(b, 0, {}); if (b.looks) delete b.looks[pid]; if (i < S.pg && b.id === S.bookId) S.pg--; }
}
function go(i) { S.pg = i; const b = bk(); b.last = i; Object.assign(S, { kb: false, cur: false, sheet: null, bars: false, panel: false, desk: false, pnav: false, mark: false, z: 1 }); NB2.sheet.reopen(); render(); save(); }
const settle = () => { stopHolds(); if (S.calc && window.CALC) CALC.close(true); NB2.sheet.settle(); };
function show(k) { const b = bk(); settle(); const p = place(b, k, S.study.t); if (p.ask) { if (RO) return NB2.hint(RO_HINT); go(p.pg); EXER.want(S.study.t); EXER.wanted(); S.sheet = 'exadd'; render(); return g$('#exin')?.focus(); } go(p.pg); tidyLater(); }
function tidyLater() { const b = bk(), pid = b.pids[S.pg], n = b.pages.length; tidy(b, S.pg); if (b.pages.length !== n) { S.pg = Math.max(0, b.pids.indexOf(pid)); b.last = S.pg; NB2.sheet.reopen(); render(); save(); } }

/* ---------- the bar ---------- */
function bar() {
  const e = window.EXER ? EXER.bar() : ''; if (e || !S.study || S.pnav || S.rg) return e; const k = kindHere();
  return `<div id="exbar" class="stbar" role="toolbar" aria-label="${esc(S.study.t)}">${btn('back', 'Back to ' + esc(S.study.t), IC.back)}<div class="seg" role="group" aria-label="${esc(S.study.t)}">${['n', 'p', 'e'].map(x => btn('show ' + x, KIND[x] + ' on ' + esc(S.study.t), KIND[x], x === k ? 'on' : '', ` aria-pressed="${x === k}"`)).join('')}</div>${btn('page', k === 'p' ? 'A new practice page' : 'A new page of notes', IC.page)}</div>`;
}

/* ---------- the sheets ---------- */
const pagesSay = e => (e.n > 1 ? `Pages ${e.i + 1} to ${e.i + e.n}` : `Page ${e.i + 1}`), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const nameOf = e => (e.part ? `${KIND[e.k]}: ${e.part[0].toLowerCase() + e.part.slice(1)}` : KIND[e.k]);
const stands = e => (e.k === 'e' ? (e.sub ? `${e.score} of ${e.all} right` : `${e.finished} of ${e.all} done`) : e.date || '');
Object.assign(SHEET_NAMES, { contents: 'Contents', full: 'This notebook is full', size: 'Size of the notebook' });
Object.assign(SHEETS, {
  contents: () => { const b = bk(), l = J.topics(b); return `<h3>Contents<small class="exst">${J.used(b)} of ${J.room(b)} pages</small></h3><div class="cnts">${l.length ? l.map(t => `<section><b>${esc(t.t || 'No title')}</b>${t.list.map(e => `<button data-do="study" data-arg="to ${e.i}"${e.i <= S.pg && S.pg < e.i + e.n ? ' class="cur" aria-current="page"' : ''}><span>${nameOf(e)}</span><i>${e.k === 'e' ? 'Page ' + (e.i + 1) : pagesSay(e)}</i><em>${esc(stands(e))}</em></button>`).join('')}</section>`).join('') : '<p class="exsay">Nothing is written yet. Pages with a title, notes and practice from School, and exercises are listed here by themselves.</p>'}</div><div class="shacts">${RO ? '' : '<button class="chip" data-do="study" data-arg="size">' + (b.leaves || 40) + ' leaves</button>'}<span></span><button class="chip" data-do="close">Close</button></div>`; },
  full: () => { const b = bk(); return `<h3>This notebook is full</h3><p class="exsay">All ${J.room(b)} pages of its ${b.leaves || 40} leaves are used. More leaves can be put in, and everything stays where it is.</p><div class="shacts"><span></span><button class="chip" data-do="close">Not now</button><button class="chip on" data-do="study" data-arg="more">Add ${J.MORE} leaves</button></div>`; },
  size: () => { const b = bk(), has = b.leaves || 40, s = [...new Set([...J.sizesFor(b), has])].sort((x, y) => x - y); return `<h3>Size of the notebook</h3><p class="exsay">${many(J.used(b), 'page')} of ${J.room(b)} used. A leaf is two pages.</p><div class="exgrp"><div>${s.map(x => `<button class="chip szs${x === has ? ' on' : ''}" data-do="study" data-arg="leaves ${x}" aria-pressed="${x === has}">${x} leaves</button>`).join('')}</div></div><div class="shacts">${has + J.MORE <= J.LEAVES_MAX ? `<button class="chip" data-do="study" data-arg="more">Add ${J.MORE}</button>` : ''}<span></span><button class="chip" data-do="close">Done</button></div>`; },
});
function act(a) {
  const b = bk(), [k, v] = a.split(' '); if (!b) return;
  if (k === 'back') return closeBook(); if (k === 'show') return show(v); if (k === 'contents') { if (S.pnav) NB2.pages.close(); settle(); S.sheet = 'contents'; return render(); } if (k === 'size') { S.sheet = 'size'; return render(); }
  if (k === 'to') { settle(); return go(Math.max(0, Math.min(b.pages.length - 1, +v || 0))); } if (RO) return NB2.hint(RO_HINT);
  if (k === 'leaves') { const n = +v; if (J.SIZES.includes(n) && 2 * n >= b.pages.length) b.leaves = n; save(); return render(); }
  if (k === 'more') { const was = S.sheet; b.leaves = Math.min(J.LEAVES_MAX, (b.leaves || 40) + J.MORE); save(); if (was === 'full') { S.sheet = null; render(); NB2.turn(1); return NB2.hint(`It has ${b.leaves} leaves now.`); } return render(); }
  if (k === 'page') { const kind = kindHere() === 'p' ? 'p' : 'n'; settle(); if (kindHere() === kind && !PL.hasWriting(b.pages[S.pg])) return NB2.hint('This page is still empty.'); const i = fresh(b, kind, S.study.t); go(i); }
}
window.STUDY = {
  bar, act, SIZES: J.SIZES, contents: J.contents, used: b => { syncPids(b); return J.used(b); }, room: J.room, left: J.left, cleanOn: J.cleanOn, same: J.same,
  /* School's own notebook of a subject, and making one it */
  home: sub => DATA.books.find(b => b.home === sub), setHome(b, sub) { for (const x of DATA.books) if (x.home === sub) delete x.home; b.home = sub; },
  history(b, t) { syncPids(b); const w = J.same(t); return J.contents(b).filter(e => J.same(e.t) === w).map(e => ({ ...e, name: nameOf(e), where: e.k === 'e' ? 'Page ' + (e.i + 1) : pagesSay(e), stands: stands(e) })); },
  /* School: which page to open for a button of a topic (k: n, p, e; none: the notebook where he left it) */
  enter(b, t, k, sub) { if (!k) { T.next = null; return b.last; } const p = place(b, k, t); T.next = { id: b.id, t, sub }; if (p.ask) EXER.want(t); return p.pg; }, look(sheet) { T.sheet = sheet; },
  /* a lesson's practice, put into the notebook as an exercise; one he has not handed in yet is opened again instead. qs: what makes the questions */
  practise(b, t, sub, key, qs, part, exam) {
    syncPids(b); const had = Object.keys(b.sets || {}).filter(s => b.sets[s].key === key && !b.sets[s].sub).map(s => J.contents(b).find(e => e.sid === s)).find(Boolean); let at = had ? had.i : -1;
    if (at < 0) { if (RO) return -1; at = EXER.put(b, { topic: t, qs: qs(), at: 1, key, part, exam }); if (at < 0) return -1; } T.next = { id: b.id, t, sub }; b.last = at; save(); return at;
  },
  /* the best score of the practice made for one part of a lesson, over every notebook. keys: more than one when the part had another id before */
  best(...keys) { return keys.map(k => bestOf(DATA.books, k, tally)).filter(Boolean).sort((x, y) => y.n / y.of - x.n / x.of)[0] || null; },
  /* main.js openBook: what the notebook is opened for */
  opened(b) { const n = T.next, s = T.sheet; T.next = T.sheet = null; S.study = n && n.id === b.id ? { t: n.t, sub: n.sub } : null; b.leaves = J.leavesFor(b); return s; }, closed(b) { tidy(b, -1); S.pg = Math.max(0, Math.min(S.pg, b.pages.length - 1)); S.study = null; },
  /* before the screen is drawn: the page he is on is remembered for its topic, and leaves are put in for pages the app itself added */
  before() { const b = bk(); if (!b || RO) return; syncPids(b); J.visit(b, S.pg); const l = J.leavesFor(b); if (l > (b.leaves || 40)) { b.leaves = l; setTimeout(() => window.NB2 && NB2.hint(`Leaves were added: ${l} now.`), 0); } },
  /* a page past the last one: is there room? Rough work grows by itself */
  roomy(b) { if (J.left(b) > 0 || b.rough) return true; return false; }, full() { S.sheet = 'full'; S.kb = false; render(); },
  /* the page just added after page i carries its topic on; and a word when the notebook is nearly full */
  added(b, i, to) { const o = (b.looks && b.looks[b.pids[i]] || {}).on; if (o) setSheet(b, to, { on: o }); const n = J.left(b); if (!b.rough && (n === 6 || n === 2)) setTimeout(() => NB2.hint(`${n} pages are left in this notebook.`), 500); },
};
