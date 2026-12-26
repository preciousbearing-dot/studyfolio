/* Exercises in the notebook (spec exercises.md). A set of questions is numbered over real pages of the notebook, its topic where a page's title
   goes. A tap on a question asks how: he solves it himself on pages of its own (up to 3), the question written at the top with its number and the
   others away; Done ticks it, Unfinished keeps it for later. Submit marks what is done, without AI (engine/marking.js).
   The rules are engine/exercise.js; here are the bar over the page, the sheets, and the laying out of questions as the page's own writing. */
import * as X from '../engine/exercise.js';
import { createRenderer, PITCH, TOP, MARGIN_X, WRITE_R } from '../engine/render.js';
import { freeCursor } from '../engine/doc.js';
import * as PL from '../engine/pagelist.js';
import { PAGE_MAX } from '../engine/blocks.js';
import { pieces } from '../engine/lessons.js';
import * as EX from '../engine/exam.js';
const drawnWords = t => { const go = l => l.map(p => (p.sup ? `<sup>${go(p.of)}</sup>` : p.sub ? `<sub>${go(p.of)}</sub>` : p.bar ? `<span class="exover">${esc(p.t)}</span>` : p.b ? `<b>${esc(p.t)}</b>` : p.i ? `<i>${esc(p.t)}</i>` : esc(p.t))).join(''); return t.includes('$') || t.includes('**') ? go(pieces(t)) : typed(t); };   /* maths between two $, or typed as in a question */

const g$ = s => document.querySelector(s), bk = () => DATA.books.find(b => b.id === S.bookId);
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = { cam: svg('<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.200"/>'), pic: svg('<path d="M4 5h16v14H4z"/><path d="M4 16l4.500-4.500 4 4 2.500-2.500 5 5"/><circle cx="15.500" cy="9" r="1.200"/>'), eye: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'), fold: svg('<path d="M6 15l6-6 6 6"/>'), back: svg('<path d="M15 5l-7 7 7 7"/>'), next: svg('<path d="M9 5l7 7-7 7"/>'), page: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M12.500 10v6M9.500 13h6"/>'), more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01"/>'), tick: svg('<path d="M5 13l4.500 4.500L19 7"/>'), cross: svg('<path d="M7 7l10 10M17 7 7 17"/>'), part: svg('<path d="M12 7v5l3.500 2"/>'), ask: svg('<path d="M9 9c.2-4 6.200-3.800 6.200-.2 0 2.400-3.200 2.800-3.200 5M12 18.500v.1"/>'), steps: svg('<path d="M5 6h14M8 11h11M8 16h7"/><path d="M4 11h.01M4 16h.01"/>'), pen: svg('<path d="M4 20l1-4L16 5l3 3L8 19z"/>') };
const SAYS = { new: 'Not started', part: 'Unfinished', done: 'Done', right: 'Right', wrong: 'Wrong', unsure: 'For you to mark' }, MARK = { part: 'part', done: 'tick', right: 'tick', wrong: 'cross', unsure: 'ask' };
const E = { draft: '', topic: '', own: false, q: null, edit: false, laid: new Map(), at: new Map(), why: new Map(), wait: false, busy: false, open: new Map() };   /* open: the questions whose working is shown in the list, by set, the oldest first; never kept */
const now = () => (S.screen === 'book2' && !S.rg && window.NB2 && bk() && bk().sets ? X.here(bk(), S.pg) : null);
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, ro = () => { if (RO) NB2.hint(RO_HINT); return !!RO; };

/* ---------- a question laid out on the lines ---------- */
/* a hidden sheet the size of the page, in the page's own writing: the app's fonts and sizes apply to it */
function bench(fn) {
  const el = document.createElement('div'); el.className = 'eng paper pgcopy exbench'; el.setAttribute('aria-hidden', 'true'); (g$('#app') || document.body).appendChild(el);
  try { const R = createRenderer(el); R.caret.removeAttribute('id'); return fn(R, el); } finally { el.remove(); }
}
const LOOK = { ink: 'black' }, SP = { type: 'char', v: ' ', mode: 'text' };       /* the question in black ink, so his own stands out in blue */
const withIds = (row, next) => row.map(n => { const m = { ...n, id: 'n' + next() }; for (const k of Object.keys(m)) if (Array.isArray(m[k])) m[k] = withIds(m[k], next); return m; });
/* items: [{ text }] → for each the rows of its lines, broken at words where the page ends: [{ row, cont, sp, t, b }] (t, b: how far it reaches) */
function lay(items) {
  return bench((R, el) => {
    let n = 1; const next = () => n++, long = [], put = (rows, gap) => { const doc = { nextId: 0, order: [], blocks: {} }; rows.forEach((row, i) => { const id = 'b' + next(); doc.order.push(id); doc.blocks[id] = { id, x: MARGIN_X, y: TOP + i * gap, row }; }); doc.nextId = n; el.style.height = TOP + rows.length * gap + 'px'; R.render(doc, freeCursor(-50, -50), null); return doc; };
    items.forEach((it, k) => it.text.split('\n').filter(l => l.trim()).forEach(l => { const w = X.lineNodes(l), row = []; w.forEach((x, i) => { if (i) row.push({ ...SP }); row.push(...x); }); long.push({ k, row: withIds(row, next) }); }));
    if (!long.length) return items.map(() => []);
    const d1 = put(long.map(l => l.row), 6 * PITCH), pr = el.getBoundingClientRect(), s = R.scale(), cut = [];
    d1.order.forEach((id, i) => {
      const blk = el.querySelector(`[data-b="${id}"]`), row = blk.querySelector(':scope > .row'), kids = [...row.children].filter(c => c.dataset.id), at = kids.map(c => { const r = c.getBoundingClientRect(); return [(r.left - pr.left) / s, (r.right - pr.left) / s]; }), l = long[i].row, side = Math.max(0, (blk.getBoundingClientRect().right - row.getBoundingClientRect().right) / s), left = at[0][0], room = WRITE_R - left - side - 22;       /* the marks stand at the right */
      let a = 0, first = true, sp = false; while (a < l.length) {
        let b = l.length; if (at[b - 1][1] - at[a][0] > room) { let j = a; while (j < l.length && at[j][1] - at[a][0] <= room) j++; let k = j; while (k > a && l[k - 1].v !== ' ' && !(l[k] && l[k].v === ' ')) k--; b = k > a ? k : Math.max(a + 1, j); }
        let e = b; while (e > a && l[e - 1].v === ' ') e--; cut.push({ k: long[i].k, row: l.slice(a, e), cont: !first, sp }); let c = b; while (c < l.length && l[c].v === ' ') c++; sp = c > e; a = c; first = false;
      }
    });
    const d2 = put(cut.map(c => c.row), 10 * PITCH), bx = R.boxes(d2.order), out = items.map(() => []);
    cut.forEach((c, i) => { const y = TOP + i * 10 * PITCH, q = bx[d2.order[i]]; out[c.k].push({ row: c.row, cont: c.cont, sp: c.sp, t: q.t - y, b: q.b - y }); }); return out;
  });
}
/* lines put one under another from line y on: a tall one (a fraction) takes the lines it needs. → [y of each, the first free line after] */
function stack(lines, y) {
  const ys = []; let low = -Infinity; for (const l of lines) { while (y + l.t < low - 9) y += PITCH; ys.push(y); low = y + l.b; const over = l.b - PITCH; y += PITCH * (1 + (over > 12 ? Math.ceil((over - 12) / PITCH) : 0)); } return [ys, y];
}
/* a page made of placed lines: [{ y, line, num }] */
function page(put) {
  let n = 1; const next = () => n++, doc = { nextId: 0, order: [], blocks: {} };
  const lists = {};
  for (const p of put) { const id = 'b' + next(); if (p.note) { doc.order.push(id); doc.blocks[id] = { ...X.copyNote(p.note, id, next, lists), y: p.y }; continue; } const b = { id, x: MARGIN_X, y: p.y, row: withIds(p.line.row, next), look: { ...LOOK }, ask: true }; if (p.num) b.num = p.num; if (p.line.cont) { b.cont = true; b.sp = p.line.sp; } doc.order.push(id); doc.blocks[id] = b; }
  doc.nextId = n; return doc;
}
const numOf = (sid, at) => ({ list: 'Lx' + sid, k: 'n', f: '.', at, lv: 0 });
const fontsIn = () => !(document.fonts && document.fonts.status === 'loading');
function whenFonts() { if (E.wait || !document.fonts) return; E.wait = true; document.fonts.ready.then(() => { E.wait = false; if (now()) { E.laid.clear(); NB2.sheet.reopen(); render(); } }); }

/* the notes of a question's own pages, with how far their ink reaches, drawn unseen on a page of their own */
const workDocs = (b, sid, qid) => X.workPages(b, sid, qid).map(i => b.pages[i]);
const notesOf = docs => bench((R, el) => docs.map(d => { const own = d.order.filter(id => !d.blocks[id].ask); if (!own.length) return []; el.style.height = PAGE_MAX + 'px'; R.render(d, freeCursor(-50, -50), null); const bx = R.boxes(own); return own.map(id => ({ b: d.blocks[id], t: bx[id] ? bx[id].t : d.blocks[id].y, b1: bx[id] ? bx[id].b : d.blocks[id].y + PITCH })); }));
const openIn = id => E.open.get(id) || [], HIDE = PITCH;     /* the line that folds it back */
/* the workings asked for go under their questions; what stands lower on that page moves down by the lines they take, and the page is longer for it */
function unfold(b, sid, id, pages, where) {
  let l = openIn(id).filter(q => where.has(q) && X.worked(b, sid, q)); const got = new Map(); for (const q of l) { const g = X.gather(notesOf(workDocs(b, sid, q)), 0); if (g.put.length) got.set(q, g); } l = l.filter(q => got.has(q));
  /* a page has a longest length: the ones opened first fold again */
  for (let p = 0; p < pages.length; p++) { const on = () => l.filter(q => where.get(q).p === p), low = Math.max(TOP, ...pages[p].map(x => x.y)); while (on().length && low + on().reduce((n, q) => n + got.get(q).end + HIDE, 0) > PAGE_MAX - 4 * PITCH) { const q = on()[0]; l = l.filter(x => x !== q); if (q === E.last) E.long = true; } }
  E.open.set(id, l);
  for (let p = 0; p < pages.length; p++) {
    const at = [...where].filter(([, w]) => w.p === p).sort((a, z) => a[1].y0 - z[1].y0), old = pages[p].map(x => x.y), extra = [];
    for (const [q, w] of at) { const by = extra.reduce((n, x) => n + x.d, 0), g = l.includes(q) ? got.get(q) : null, end = w.y1; w.y0 += by; w.y1 += by; if (!g) continue; w.w0 = w.y1; w.w1 = w.y1 + g.end; for (const n of g.put) pages[p].push({ note: n.b, y: w.y1 + n.y }); extra.push({ y: end, d: g.end + HIDE }); }
    old.forEach((y, i) => { pages[p][i].y = y + extra.reduce((n, x) => n + (y >= x.y ? x.d : 0), 0); });
  }
}
/* See my working, or fold it back */
function toggle(sid, qid) {
  const b = bk(), id = b.id + ':' + sid, was = (E.at.get(id) || new Map()).get(qid), l = openIn(id), on = !l.includes(qid); E.last = qid; E.long = false; E.open.set(id, on ? [...l, qid] : l.filter(q => q !== qid)); S.sheet = null; const st = g$('#stage'), top = st ? st.scrollTop : 0;
  layList(b, sid); const now1 = (E.at.get(id) || new Map()).get(qid); if (was && now1) E.slide = { y: on ? now1.w1 : was.y1, d: on ? (now1.w1 || 0) + HIDE - now1.y1 : -(was.w1 + HIDE - was.y1), a: now1.y1, on };
  if (on && !openIn(id).includes(qid)) { E.slide = null; NB2.hint(E.long ? 'This working is too long to show here. Open its page instead.' : 'Nothing is written for this question on its page.'); }
  render(); const s2 = g$('#stage'); if (s2 && now1) { const y = now1.y0 * NB2.fig.scale(); s2.scrollTop = y < top ? Math.max(0, y - 40) : top; }
}

/* the list's pages, laid out again when a question or the writing's look changed. A question is never cut by the foot of a page */
const FOOT = TOP + 40 * PITCH;
function layList(b, sid) {
  const set = b.sets[sid], key = JSON.stringify([DATA.fs, S.hand, set.at, set.qs.map(q => [q.t, q.lead]), openIn(b.id + ':' + sid).map(q => [q, workDocs(b, sid, q)])]), id = b.id + ':' + sid; let have = X.listPages(b, sid); if (!have.length || RO) return; if (E.laid.get(id) === key && E.at.has(id)) return;
  const items = [], owner = []; let lead = ''; set.qs.forEach((q, i) => { if ((q.lead || '') !== lead) { lead = q.lead || ''; if (lead) { items.push({ text: lead }); owner.push(-1); } } items.push({ text: q.t }); owner.push(i); });
  const got = lay(items), pages = [[]], where = new Map(); let y = TOP;
  got.forEach((lines, k) => {
    let [ys, end] = stack(lines, y); const withNext = owner[k] < 0 && got[k + 1] ? stack(got[k + 1], end)[1] : end; if (withNext > FOOT + PITCH && y > TOP) { pages.push([]); [ys, end] = stack(lines, TOP); }
    lines.forEach((line, i) => pages[pages.length - 1].push({ y: ys[i], line, num: owner[k] >= 0 && !i ? numOf(sid, set.at + owner[k]) : null })); if (owner[k] >= 0) where.set(set.qs[owner[k]].id, { p: pages.length - 1, y0: ys[0], y1: end }); y = end + PITCH;
  });
  unfold(b, sid, id, pages, where);
  const open = b.pids[S.pg];
  while (have.length < pages.length) { const at = have[have.length - 1] + 1; PL.insertPage(b, at, emptyDoc(), today()); setSheet(b, at, { title: set.topic, ex: { s: sid } }); have = X.listPages(b, sid); }
  while (have.length > pages.length) { drop(b, have.pop()); have = X.listPages(b, sid); }
  have.forEach((i, k) => { const d = page(pages[k]); if (JSON.stringify(d) !== JSON.stringify(b.pages[i])) { b.pages[i] = d; if (S.bookId === b.id && i === S.pg) NB2.sheet.reopen(); } if (sheetOf(b, i).title !== set.topic) setSheet(b, i, { title: set.topic }); });
  E.at.set(id, where); if (fontsIn()) E.laid.set(id, key); else whenFonts();
  const back = b.pids.indexOf(open); if (S.bookId === b.id && back !== S.pg) { S.pg = back >= 0 ? back : have[have.length - 1]; b.last = S.pg; NB2.sheet.reopen(); } save();
}
/* a page taken out with nothing of his on it: no trace, nothing in Recently deleted */
function drop(b, i) { const pid = b.pids[i]; for (const k of ['pages', 'pids', 'dates']) b[k].splice(i, 1); if (b.looks) { b.looks = { ...b.looks }; delete b.looks[pid]; } if (b.spots) delete b.spots[pid]; if (b.sheets && b.sheets[pid]) setSheets(b, pid, []); }
/* the solving pages of a question with nothing of his on them go when he leaves it */
function prune(b, sid, qid) { for (const i of X.workPages(b, sid, qid).reverse()) if (!X.ownWriting(b.pages[i]) && !PL.roughUsed(b, b.pids[i])) drop(b, i); }

/* ---------- going from page to page ---------- */
function go(i) { const b = bk(); S.pg = Math.max(0, Math.min(b.pages.length - 1, i)); b.last = S.pg; S.kb = false; S.cur = false; S.sheet = null; S.bars = false; S.panel = false; S.desk = false; S.pnav = false; S.mark = false; S.z = 1; NB2.sheet.reopen(); render(); save(); }
const settle = () => { stopHolds(); if (S.calc && window.CALC) CALC.close(true); NB2.sheet.settle(); };
function toList(sid, qid) {
  const b = bk(); prune(b, sid, qid); const l = X.listPages(b, sid); if (!l.length) return go(S.pg); S.pg = l[0]; layList(b, sid); const w = (E.at.get(b.id + ':' + sid) || new Map()).get(qid); go(X.listPages(b, sid)[w ? w.p : 0]);
  /* the question he comes from is in sight */
  const st = g$('#stage'); if (w && st) { const k = NB2.fig.scale(), y = w.y0 * k; if (y > st.scrollTop + st.clientHeight - 90) st.scrollTop = y - st.clientHeight / 2; }
}
function questionDoc(set, sid, q) { const [lines] = lay([{ text: (q.lead ? q.lead + '\n' : '') + q.t }]), [ys, end] = stack(lines, TOP); if (!fontsIn()) whenFonts(); return { doc: page(lines.map((line, i) => ({ y: ys[i], line, num: i ? null : numOf(sid, set.at + set.qs.indexOf(q)) }))), end }; }
function solve(sid, qid) {
  const b = bk(), set = b.sets[sid], q = set.qs.find(x => x.id === qid); if (!q || ro()) return; settle(); const l = X.workPages(b, sid, qid);
  if (!l.some(i => b.pages[i].order.some(id => b.pages[i].blocks[id].ask))) { const at = l.length ? l[0] : X.placeFor(b, sid, qid), { doc, end } = questionDoc(set, sid, q), pid = PL.insertPage(b, at, doc, today()); setSheet(b, at, { title: set.topic, ex: { s: sid, q: qid } }); b.spots = { ...(b.spots || {}), [pid]: { c: freeCursor(MARGIN_X, end + PITCH) } }; l.splice(0, l.length, at); }
  go(l[0]);
}
/* another page for the question he is on: { to } was worked out by X.step */
function addWork(at) { const b = bk(), h = now(); PL.insertPage(b, at, emptyDoc(), today()); setSheet(b, at, { title: `Question ${h.n}, continued`, ex: { s: h.sid, q: h.q.id } }); }
function nextPage() {
  const h = now(), b = bk(), l = X.workPages(b, h.sid, h.q.id); if (h.part < h.of) return NB2.turn(1);
  if (h.of >= X.SOLVE_PAGES) return NB2.hint(`A question has up to ${X.SOLVE_PAGES} pages. Rough paper gives you more room.`); if (!NB2.sheet.used()) return NB2.hint('This page is still empty.'); NB2.turn(1); return l;
}
function finish(done) {
  const h = now(); if (!h || h.kind !== 'work' || ro()) return; settle(); const b = bk(), any = X.worked(b, h.sid, h.q.id);
  if (done && !any) return NB2.hint('Nothing is written for this question yet. Touch Unfinished to come back to it.');
  if (done && h.q.st !== 2 && EX.running(h.set) && h.set.exam.over) h.q.late = true; h.q.st = done ? 2 : 1; delete h.q.mk; if (done && h.set.sub) judge(b, h.sid, h.q); toList(h.sid, h.q.id);
  if (done && h.set.sub) NB2.hint({ r: `Question ${h.n} is right now.`, w: `Question ${h.n}: ${E.why.get(h.sid + h.q.id) || 'not right yet.'}`, u: `Question ${h.n} is for you to mark. Touch it.` }[h.q.mk]);
}

/* ---------- marking ---------- */
let MK = null; const marking = async () => (MK = MK || await import('../engine/marking.js'));
function judge(b, sid, q) { const r = MK ? MK.mark(q, X.workPages(b, sid, q.id).map(i => b.pages[i])) : { is: 'u' }; q.mk = r.is; delete q.self; E.why.set(sid + q.id, r.say || ''); if (!q.first && r.is !== 'u') q.first = r.is; return r; }
async function submit() {
  const b = bk(), h = now(); if (!h || E.busy || ro()) return; E.busy = true; const l = h.set.qs.filter(q => q.st === 2); let t = performance.now();
  try { await marking(); for (let i = 0; i < l.length; i++) { if (!l[i].self || !l[i].mk) judge(b, h.sid, l[i]); if (performance.now() - t > 30) { const s = g$('#exbusy'); if (s) s.textContent = `Marking ${i + 1} of ${l.length}…`; await new Promise(r => setTimeout(r)); t = performance.now(); } } h.set.sub = Date.now(); S.sheet = 'exres'; if (h.set.exam) studyNext(h.set); }
  catch (e) { S.sheet = null; NB2.hint('The marking could not be opened. Close the app and open it again.'); }
  E.busy = false; save(); if (S.bookId === b.id && S.screen === 'book2') render();
}

/* ---------- a test against the clock (engine/exam.js) ---------- */
/* it counts while he is on one of its pages and the app is in front; what would solve it for him rests until he hands in */
const C = { at: 0, kept: 0 }, exam = () => { const h = now(); return h && EX.running(h.set) ? h : null; };
const clockSay = e => (e.over ? 'Time is up' : `${EX.clock(EX.left(e))} left`);
function tick() {
  const h = document.hidden ? null : exam(), t = performance.now(), d = C.at && h ? Math.min(3, (t - C.at) / 1000) : 0; C.at = h ? t : 0; if (!h) return; const e = h.set.exam;
  e.used += d; const c = g$('#exclock'); if (c) { const s = clockSay(e); if (c.textContent !== s) c.textContent = s; c.classList.toggle('few', !e.over && EX.left(e) < 300); } if (Math.abs(e.used - C.kept) > 15) { C.kept = e.used; save(); }
  if (!e.over && EX.left(e) <= 0 && !S.sheet && !E.busy) { e.over = 1; stopHolds(); S.sheet = 'exup'; save(); render(); }
}
setInterval(tick, 1000);
async function studyNext(set) { E.next = null; try { E.next = { set, l: await (await import('./examroom.js')).EXAMROOM.next(set) }; } catch (e) { E.next = null; } if (S.sheet === 'exres') render(); }
const RESTS = { calc: 'The calculator rests', check: 'The checker rests', formulas: 'The formulas rest' };
/* the tool asked for rests now: says so → true */
function resting(k) { const h = exam(); if (!h || !RESTS[k] || k === 'calc' && h.set.exam.calc) return false; NB2.hint(RESTS[k] + ' until you hand in your test.'); return true; }
function examResult(h) {
  const r = EX.result(h.set), n = E.next && E.next.set === h.set ? E.next.l : null, t = r.topics.filter(x => x.right < x.of);
  return `<div class="exscore"><b>${r.right}</b><span>of ${r.of} right<br>in ${EX.spent(Math.min(h.set.exam.used, h.set.exam.mins * 60))}${r.after ? `<br>${r.after} more after the time` : ''}</span></div>${n && n.length ? `<div class="exgrp exnext"><b>To study next</b>${n.map((x, i) => `<button data-do="ex" data-arg="learn ${i}"><b>${esc(x.t || x.topic)}</b>${x.t ? `<i>${esc(x.topic)}</i>` : ''}</button>`).join('')}</div><p class="hint">What you missed also comes back in a few days, with other numbers.</p>` : ''}${t.length > 1 ? `<div class="exgrp"><b>By topic</b><ul class="exby">${r.topics.map(x => `<li><span>${esc(x.topic)}</span><em>${x.right} of ${x.of}</em></li>`).join('')}</ul></div>` : ''}`;
}

/* ---------- the bar over the page ---------- */
const btn = (a, label, inner, cls = '') => `<button class="${cls}" data-do="ex" data-arg="${a}" aria-label="${label}">${inner}</button>`;
function bar() {
  const h = now(); if (!h || S.pnav) return ''; const ck = EX.running(h.set) ? `<time id="exclock"${!h.set.exam.over && EX.left(h.set.exam) < 300 ? ' class="few"' : ''}>${clockSay(h.set.exam)}</time>` : '';
  if (h.kind === 'work') return `<div id="exbar" role="toolbar" aria-label="Question ${h.n}">${btn('back', 'Back to the questions', IC.back)}<div class="ext"><b>Question ${h.n}</b>${ck || h.of > 1 ? `<span>${ck}${ck && h.of > 1 ? ', ' : ''}${h.of > 1 ? `page ${h.part} of ${h.of}` : ''}</span>` : ''}</div>${btn('page', h.part < h.of ? 'Next page of this question' : 'Another page for this question', h.part < h.of ? IC.next : IC.page)}${btn('later', 'Unfinished: keep it for later', 'Unfinished', 'exw')}${btn('done', 'Done with this question', 'Done', 'exw exgo')}</div>`;
  const t = X.tally(bk(), h.sid), s = h.set.sub ? `${t.score} of ${t.all} right${t.fixed ? `, ${t.fixed} corrected` : ''}` : `${t.finished} of ${t.all} done${t.part ? `, ${t.part} unfinished` : ''}`;
  return `<div id="exbar" role="toolbar" aria-label="Questions">${S.study ? `<button data-do="study" data-arg="back" aria-label="Back to ${esc(S.study.t)}">${IC.back}</button>` : ''}<div class="ext${S.study ? '' : ' exl'}"><b>${esc(h.set.topic || 'Questions')}</b><span>${ck ? ck + ', ' : ''}${s}</span></div>${btn(h.set.sub && !waiting(h) ? 'results' : 'submit', h.set.sub && !waiting(h) ? 'See the results' : 'Submit for marking', h.set.sub && !waiting(h) ? 'Results' : 'Submit', 'exw exgo')}${btn('more', 'More: add, change the topic, take away', IC.more)}</div>`;
}
/* done since the last marking, and not marked */
const waiting = h => h.set.qs.some(q => q.st === 2 && !q.mk);

/* ---------- snapping (snap.js) ---------- */
/* what was read goes into the box after what is there already, and he corrects it */
const readIn = d => { if (S.sheet !== 'exadd') S.sheet = 'exadd'; E.draft = (E.draft.trim() ? E.draft.trim() + '\n' : '') + d.text; E.snap = ''; render(); const i = g$('#exin'); if (i) i.scrollTop = i.scrollHeight; };
const snapNote = () => (E.snap ? `<p class="exwhy">${{ key: 'Snapping needs a free key for Gemini or OpenRouter. Home, Settings, Amani: it takes two minutes, once.', none: 'Snapping works in the app on your phone.' }[E.snap]}</p>` : '');
async function snap(camera) {
  if (ro()) return; try { await import('./snap.js'); E.snap = await SNAP.start(camera, { done: readIn, after: () => { const r = X.split(E.draft); return r.qs.length ? [r.at + r.qs.length, r.qs[0].lead] : [1, '']; } }); } catch (e) { return NB2.hint('Snapping could not be opened. Close the app and open it again.'); }
  if (E.snap && S.sheet === 'exadd') render();
}

/* ---------- the sheets ---------- */
/* the solution's lines, drawn as the notebook writes maths once the sheet is on the screen */
async function openSol(p) {
  E.sol = null; S.sheet = 'exsol'; render(); const id = p.q.id, src = p.q.src, still = () => S.sheet === 'exsol' && E.q === id; let s = null, show;
  try { const [{ TOPICS }, one] = await Promise.all([import('./topics.js'), import('./oneline.js')]); show = one.show; s = await TOPICS.solution(src, p.q.t); } catch (e) { s = null; }
  if (!still()) return; E.sol = s || 'none'; render(); if (!s) return; await document.fonts?.ready; if (!still()) return;
  document.querySelectorAll('.exsol .exsl').forEach(e => show(e.firstChild, s.steps[+e.dataset.i][0], 23, e.clientWidth || 300));
}
const typed = t => (t ? QCARD.words(t) : ''), full = q => (q.lead ? q.lead + ' ' : '') + q.t;
const acts = (l, r) => `<div class="shacts">${l}<span></span>${r}</div>`, chip = (a, t, on) => `<button class="chip${on ? ' on' : ''}" data-do="ex" data-arg="${a}">${t}</button>`;
function found() { const r = X.split(E.draft), n = r.qs.length; if (!E.own) { E.topic = X.cleanTopic(X.topicFor(r.qs) || r.head); const i = g$('#extopic'); if (i) i.value = E.topic; } const h = now(), room = X.QS_MAX - (h && h.kind === 'list' ? h.set.qs.length : 0); return !n ? 'Paste or type. Numbered questions are taken apart by themselves.' : `${many(n, 'question')} found${n > room ? `. Only ${room} fit in this set` : ''}.`; }
const picked = () => { const h = now(); return h && E.q ? { ...h, q: h.set.qs.find(q => q.id === E.q), i: h.set.qs.findIndex(q => q.id === E.q) } : null; };
Object.assign(SHEET_NAMES, { exadd: 'Questions to solve', exq: 'Question', exsub: 'Submit', exres: 'Results', exmore: 'Questions', exedit: 'Change the question', extop: 'Topic', exgone: 'Take the questions away', exsol: 'The full solution', exup: 'Time is up' });
Object.assign(SHEETS, {
  exadd: () => { const h = now(), more = h && h.kind === 'list'; return `<h3>${more ? 'Add questions' : 'Questions to solve'}</h3>${window.SNAP ? SNAP.strip() : ''}<textarea id="exin" rows="6" maxlength="40000" placeholder="1. Solve x^2 - 5x + 6 = 0&#10;2. Simplify √50" aria-label="The questions" autocomplete="off" autocapitalize="sentences">${esc(E.draft)}</textarea><div class="exline"><p id="exfound" class="hint" role="status">${esc(found())}</p>${chip('paste', 'Paste')}</div>${snapNote()}<div class="exsnap">${chip('snap', IC.cam + 'Snap a page')}${chip('pic', IC.pic + 'From a picture')}</div>${more ? '' : `<label class="exlab">Topic<input id="extopic" type="text" maxlength="60" value="${esc(E.topic)}" placeholder="Found from the questions" autocomplete="off" autocapitalize="sentences" enterkeyhint="done"></label>`}${acts('', '<button class="chip" data-do="close">Cancel</button>' + chip('put', more ? 'Add them' : 'Put them in', true))}`; },
  exq: () => {
    const h = picked(); if (!h || !h.q) return ''; const st = X.stateOf(bk(), h.sid, h.q), why = E.why.get(h.sid + h.q.id), mine = st === 'unsure' || h.q.self;
    return `<h3>Question ${h.set.at + h.i}<small class="exst ${st}">${SAYS[st]}</small></h3><div class="exqt">${typed(full(h.q))}</div>${why && ['wrong', 'unsure'].includes(st) ? `<p class="exwhy">${esc(why)}</p>` : ''}${mine ? `<div class="exself" role="group" aria-label="Mark it yourself"><b>${h.q.self ? 'You marked it' : 'Was it right?'}</b>${chip('self r', 'Right', h.q.self && h.q.mk === 'r')}${chip('self w', 'Wrong', h.q.self && h.q.mk === 'w')}</div>` : ''}
${X.worked(bk(), h.sid, h.q.id) ? `<button class="exbig" data-do="ex" data-arg="see">${IC.eye}<span><b>${openIn(S.bookId + ':' + h.sid).includes(h.q.id) ? 'Hide my working' : 'See my working'}</b><i>Here in the list, under the question</i></span></button>` : ''}
${h.set.sub && h.q.mk && h.q.src ? `<button class="exbig" data-do="ex" data-arg="sol">${IC.steps}<span><b>See the full solution</b><i>Every line of it, and why</i></span></button>` : ''}
<button class="exbig" data-do="ex" data-arg="solve">${IC.pen}<span><b>${{ new: 'Solve it myself', part: 'Carry on solving', wrong: 'Correct it myself' }[st] || 'Open its page'}</b><i>${st === 'new' ? 'A clean page, with all your tools' : 'Your working is kept'}</i></span></button>${h.set.sub && (h.q.mk || h.q.first) ? `<button class="exbig amani" data-do="ex" data-arg="amani">${IC.ask}<span><b>Let Amani explain it</b><i>${st === 'right' ? 'Line by line, with the reasons' : 'Where it turns, then step by step'}</i></span></button>` : ''}${acts(EX.running(h.set) ? '' : chip('edit', 'Change'), '<button class="chip" data-do="close">Close</button>')}`;
  },
  /* the worked solution that came with the question's topic (src/js/topics.js); only after it is marked. Its lines are drawn by drawSol */
  exsol: () => {
    const h = picked(), s = E.sol; if (!h || !h.q) return ''; const n = h.set.at + h.i;
    return `<h3>Question ${n}, solved</h3><div class="exqt">${typed(full(h.q))}</div>${!s ? '<p class="exsay">Opening the solution…</p>' : s === 'none' ? '<p class="exsay">The solution of this question is not on this phone. It comes with its topic: open the topic in School, then look here again.</p>' : `<ol class="exsol">${s.steps.map(([m, why], i) => `<li><span class="exsl" data-i="${i}"><i aria-hidden="true"></i><span class="vh">${esc(m)}</span></span>${why ? `<small>${drawnWords(why.replace(/-/g, '−'))}</small>` : ''}</li>`).join('')}</ol>${s.catches ? `<div class="exsoln"><b>${s.catches.length > 1 ? 'Mistakes' : 'The mistake'} to watch for here</b><ul>${s.catches.map(c => `<li>${drawnWords(c)}</li>`).join('')}</ul></div>` : ''}`}${acts('', '<button class="chip on" data-do="ex" data-arg="pick ' + h.q.id + '">Back</button>')}`;
  },
  exsub: () => { const h = now(); if (!h) return ''; const t = X.tally(bk(), h.sid), left = t.new + t.part; return `<h3>Submit</h3><p class="exsay">${t.finished ? `${many(t.finished, 'question')} will be marked.` : 'No question is done yet.'} ${h.set.exam && left ? `${left === 1 ? '1 is' : left + ' are'} not done and will count as not right.` : left ? `${left === 1 ? '1 is' : left + ' are'} not finished: ${left === 1 ? 'it stays' : 'they stay'} here, and you can finish ${left === 1 ? 'it' : 'them'} later.` : 'All of them are done. Well done.'}</p><p id="exbusy" class="hint" role="status"></p>${acts('', '<button class="chip" data-do="close">Not yet</button>' + (t.finished ? chip('mark', 'Submit', true) : ''))}`; },
  exres: () => {
    const h = now(); if (!h) return ''; const b = bk(), t = X.tally(b, h.sid), open = h.set.qs.map((q, i) => ({ q, i, st: X.stateOf(b, h.sid, q) })).filter(x => x.st !== 'right'), box = (k, name) => { const l = open.filter(x => (k === 'left' ? ['new', 'part', 'done'].includes(x.st) : x.st === k)); return l.length ? `<div class="exgrp"><b>${name}</b><div>${l.map(x => `<button class="exn ${x.st}" data-do="ex" data-arg="pick ${x.q.id}" aria-label="Question ${h.set.at + x.i}: ${SAYS[x.st]}">${h.set.at + x.i}</button>`).join('')}</div></div>` : ''; };
    return `<h3>Results</h3>${h.set.exam ? examResult(h) : `<div class="exscore"><b>${t.score}</b><span>of ${t.all} right the first time${t.fixed ? `<br>${t.fixed} corrected since` : ''}</span></div>`}${box('wrong', 'To correct')}${box('unsure', 'For you to mark')}${box('left', 'Not finished')}${open.length ? '<p class="hint">Touch a number to open that question.</p>' : '<p class="exsay">Every question is right.</p>'}${acts('', '<button class="chip on" data-do="close">Close</button>')}`;
  },
  exmore: () => { const h = now(); return `<h3>${h && h.set.exam ? 'Your test' : 'Questions'}</h3><div class="exmenu">${h && h.set.exam ? '' : chip('add', 'Add questions') + chip('topic', 'Change the topic')}${chip('gone', 'Take them away')}</div>`; },
  exup: () => { const h = now(); if (!h) return ''; const t = X.tally(bk(), h.sid); return `<h3>Time is up</h3><p class="exsay">${t.finished} of ${t.all} are done. Hand in now, or go on without the clock: what you do from here is counted apart.</p>${acts('', '<button class="chip" data-do="close">Go on</button>' + chip('handin', 'Hand in', true))}`; },
  extop: () => { const h = now(); return h ? `<h3>Topic</h3><input id="extopic" type="text" maxlength="60" value="${esc(h.set.topic)}" placeholder="For example: Quadratic equations" aria-label="Topic" autocomplete="off" autocapitalize="sentences" enterkeyhint="done">${acts('', '<button class="chip" data-do="close">Cancel</button>' + chip('topicOk', 'Done', true))}` : ''; },
  exedit: () => { const h = picked(); return h && h.q ? `<h3>Question ${h.set.at + h.i}</h3><textarea id="exone" rows="5" maxlength="${X.Q_LEN}" aria-label="The question" autocomplete="off">${esc(h.q.t)}</textarea>${acts(h.set.qs.length > 1 ? '<button class="chip quiet" data-do="ex" data-arg="offOne">Remove</button>' : '', '<button class="chip" data-do="close">Cancel</button>' + chip('editOk', 'Save', true))}` : ''; },
  exgone: () => `<h3>Take the questions away?</h3><p class="exsay">The list goes. Every page you worked on stays in the notebook as an ordinary page.</p>${acts('', '<button class="chip" data-do="close">Keep them</button><button class="chip quiet" data-do="ex" data-arg="goneOk">Take away</button>')}`,
});
document.addEventListener('input', e => { const t = e.target; if (t.id === 'exin') { E.draft = t.value; const p = g$('#exfound'); if (p) p.textContent = found(); } else if (t.id === 'extopic' && S.sheet === 'exadd') { E.topic = t.value; E.own = !!t.value.trim(); } });

/* ---------- a set put into a notebook ---------- */
/* after the last page that is used; the list itself is laid out when it is seen. → the page to open, or -1 */
function put(b, o) {
  syncPids(b); const sid = X.newSet(b, { ...o, now: Date.now() }); if (!sid) return -1; let at = b.pages.length; while (at > 0 && !PL.inUse(b, at - 1)) at--;
  /* an empty page at the end is used first */
  if (at < b.pages.length) { b.pages[at] = emptyDoc(); b.dates[at] = today(); } else PL.insertPage(b, at, emptyDoc(), today()); setSheet(b, at, { title: b.sets[sid].topic, ex: { s: sid } }); return at;
}
/* the working pages of a question become pages like any other: the question on them may then be changed too */
function release(b, sid, q, n) { for (const i of X.workPages(b, sid, q.id)) { const blocks = {}; for (const id of b.pages[i].order) { const { ask, ...r } = b.pages[i].blocks[id]; blocks[id] = r; } b.pages[i] = { ...b.pages[i], blocks }; const t = sheetOf(b, i).title; setSheet(b, i, { ex: null, title: t || `Question ${n}` }); } }
/* the question at the top of its page written again after a change; his working moves only as far as it must */
function rewrite(b, sid, q) {
  const i = X.workPages(b, sid, q.id).find(j => b.pages[j].order.some(id => b.pages[j].blocks[id].ask)); if (i === undefined) return; const old = b.pages[i], own = old.order.filter(id => !old.blocks[id].ask).map(id => old.blocks[id]), { doc, end } = questionDoc(b.sets[sid], sid, q), top = Math.min(Infinity, ...own.map(x => x.y)), by = own.length ? Math.max(0, end + PITCH - top) : 0;
  const ids = new Set(own.map(x => x.id)); let n = Math.max(old.nextId, doc.nextId) + 1; const next = () => n++, blocks = {}, order = []; for (const id of doc.order) { const nid = 'b' + next(); blocks[nid] = { ...doc.blocks[id], id: nid, row: withIds(doc.blocks[id].row, next) }; order.push(nid); } for (const x of own) { blocks[x.id] = by ? { ...x, y: x.y + by } : x; } b.pages[i] = { nextId: n, order: [...order, ...ids], blocks };
}
async function act(a) {
  const h = now(), b = bk(); if (!b) return; const [k, v] = a.split(' ');
  if (k === 'new' || k === 'add') { if (ro()) return; stopHolds(); Object.assign(E, { draft: '', topic: '', own: false, snap: '' }); if (window.SNAP) SNAP.forget(); S.panel = false; S.kb = false; S.sheet = 'exadd'; render(); g$('#exin')?.focus(); return; }
  if (k === 'paste') { let t = ''; try { t = (typeof NativeClip === 'undefined' || !NativeClip ? await navigator.clipboard.readText() : (await NativeClip.read()).text) || ''; } catch (e) { t = ''; } if (S.sheet !== 'exadd') return; const i = g$('#exin'); if (!t.trim()) return NB2.hint('There is nothing to paste. Copy the questions first.'); i.value = (i.value.trim() ? i.value.trimEnd() + '\n\n' : '') + t; E.draft = i.value; g$('#exfound').textContent = found(); return; }
  if (k === 'snap' || k === 'pic') return snap(k === 'snap'); if (k === 'photo') return SNAP.bigger();
  if (k === 'put') {
    const r = X.split(E.draft); if (!r.qs.length) return NB2.hint('Type or paste a question first.'); if (ro()) return; if (window.SNAP) SNAP.forget();
    if (h && h.kind === 'list') { const n = X.addQs(h.set, r.qs); S.sheet = null; layList(b, h.sid); go(X.listPages(b, h.sid).pop()); return NB2.hint(n ? `${many(n, 'question')} added.` : 'This set is full: 100 questions.'); }
    settle(); const at = put(b, { topic: E.topic, qs: r.qs, at: r.at }); E.draft = ''; return go(at);
  }
  if (!h) return;
  if (k === 'back') { settle(); return toList(h.sid, h.q.id); } if (k === 'page') return nextPage(); if (k === 'later') return finish(false); if (k === 'done') { if (h.set.sub) await marking().catch(() => {}); return finish(true); }
  if (k === 'more') { S.sheet = 'exmore'; return render(); } if (k === 'gone') { S.sheet = 'exgone'; return render(); } if (k === 'topic') { if (ro()) return; S.sheet = 'extop'; render(); return g$('#extopic')?.focus(); } if (k === 'submit') { S.sheet = 'exsub'; return render(); } if (k === 'mark') return submit(); if (k === 'results') { S.sheet = 'exres'; render(); if (h.set.exam && !(E.next && E.next.set === h.set)) studyNext(h.set); return; }
  if (k === 'handin') { S.sheet = null; settle(); if (h.kind === 'work') toList(h.sid, h.q.id); S.sheet = 'exsub'; return render(); }
  if (k === 'learn') { const x = E.next && E.next.l[+v]; S.sheet = null; render(); return x && window.SHELL && SHELL.learn && SHELL.learn(x.topic, x.id); }
  if (k === 'topicOk') { h.set.topic = X.cleanTopic(g$('#extopic').value); S.sheet = null; b.pages.forEach((_, i) => { const w = X.here(b, i); if (w && w.sid === h.sid && (w.kind === 'list' || w.part === 1)) setSheet(b, i, { title: h.set.topic }); }); save(); return render(); }
  if (k === 'goneOk') { if (ro()) return; h.set.qs.forEach((q, i) => release(b, h.sid, q, h.set.at + i)); const l = X.listPages(b, h.sid); if (b.pages.length === l.length) { const i = l.shift(); b.pages[i] = emptyDoc(); setSheet(b, i, { title: '', ex: null }); } for (const i of l.reverse()) drop(b, i); b.sets = { ...b.sets }; delete b.sets[h.sid]; if (!Object.keys(b.sets).length) delete b.sets; return go(Math.min(S.pg, b.pages.length - 1)); }
  if (k === 'pick') { E.q = v; S.sheet = 'exq'; return render(); } if (k === 'solve') return solve(h.sid, E.q); if (k === 'see') return toggle(h.sid, E.q);
  const p = picked(); if (!p || !p.q || ro()) return;
  if (k === 'sol') return openSol(p);
  if (k === 'amani') { const o = { id: b.id, pages: X.workPages(b, p.sid, p.q.id).filter(i => X.ownWriting(b.pages[i])), at: S.pg, n: p.set.at + p.i, text: full(p.q), own: p.q.t, topic: p.q.on || (p.set.key === 'again' ? '' : p.set.topic), src: p.q.src || '', right: p.q.mk === 'r' }; S.sheet = null; render(); return window.SHELL && SHELL.explain && SHELL.explain(o); }
  if (k === 'self') { const was = p.q.self && p.q.mk, is = v === 'r' ? 'r' : 'w'; if (!p.q.first || was && was === p.q.first) p.q.first = is; p.q.mk = is; p.q.self = true; p.q.st = 2;  S.sheet = null; save(); return render(); }
  if (k === 'edit') { S.sheet = 'exedit'; render(); return g$('#exone')?.focus(); }
  if (k === 'editOk') { const t = X.cleanText(g$('#exone').value); if (!t) return NB2.hint('A question cannot be empty.'); S.sheet = null; if (t !== p.q.t) { p.q.t = t; delete p.q.a; delete p.q.src; delete p.q.mk; delete p.q.self; rewrite(b, h.sid, p.q); layList(b, h.sid); } save(); return render(); }
  if (k === 'offOne') { release(b, h.sid, p.q, h.set.at + p.i); h.set.qs = h.set.qs.filter(q => q !== p.q); S.sheet = null; layList(b, h.sid); return go(S.pg); }
}

/* ---------- the marks beside the questions ---------- */
function drawn() {
  const pg = NB2.state.R && NB2.state.R.page, h = now(); if (!pg) return; if (!h || h.kind !== 'list') { pg.querySelectorAll('.exm,.exq,.exv,.exf').forEach(e => e.remove()); return; }
  const b = bk(), w = E.at.get(b.id + ':' + h.sid); if (!w) return; const key = JSON.stringify([h.part, [...w], h.set.qs.map(q => [q.t, X.stateOf(b, h.sid, q)])]); if (pg._ex === key && pg.querySelector('.exq')) return; pg._ex = key; pg.querySelectorAll('.exm,.exq,.exv,.exf').forEach(e => e.remove());
  h.set.qs.forEach((q, i) => { const at = w.get(q.id); if (!at || at.p !== h.part - 1) return; const st = X.stateOf(b, h.sid, q), e = document.createElement('button'); e.type = 'button'; e.className = 'exq'; e.dataset.q = q.id; e.setAttribute('aria-label', `Question ${h.set.at + i}. ${SAYS[st]}. ${full(q)}`); e.style.top = at.y0 - 6 + 'px'; e.style.height = at.y1 - at.y0 + 12 + 'px'; pg.appendChild(e);
    if (MARK[st]) { const m = document.createElement('i'); m.className = 'exm ' + st; m.setAttribute('aria-hidden', 'true'); m.innerHTML = IC[MARK[st]]; m.style.top = at.y0 + 18 + 'px'; pg.appendChild(m); }
    if (at.w1) { const v = document.createElement('i'), f = document.createElement('button'); v.className = 'exv'; v.style.top = at.w0 + 'px'; v.style.height = at.w1 - at.w0 + HIDE + 'px'; f.type = 'button'; f.className = 'exf'; f.dataset.q = q.id; f.style.top = at.w1 + 'px'; f.innerHTML = IC.fold + 'Hide'; f.setAttribute('aria-label', `Hide the working of question ${h.set.at + i}`); pg.append(v, f); } });
  /* the questions under it move to their new place */
  const m = E.slide; E.slide = null; if (!m || matchMedia('(prefers-reduced-motion:reduce)').matches || !pg.animate) return;
  pg.querySelectorAll('.blk,.mnum,.exm,.exv,.exf').forEach(e => { const y = parseFloat(e.style.top); if (y >= m.y) { if (e.className !== 'exf' || y >= m.y + HIDE) e.animate([{ translate: `0 ${-m.d}px` }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.2,.7,.2,1)' }); } else if (m.on && y >= m.a) e.animate([{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }], { duration: 300 }); });
}
/* a tap on a list page, at page height y: the question there. Its sheet opens on the click that follows, so that click cannot land on the sheet's
   surround and close it */
function tapped(y) { const h = now(), w = h && E.at.get(S.bookId + ':' + h.sid); if (!w) return; for (const [id, at] of w) if (at.p === h.part - 1 && y >= at.y0 - 12 && y < (at.w1 ? at.w1 + HIDE + 20 : at.y1 - 12)) { E.tap = { id, t: Date.now(), fold: !!at.w1 && y >= at.w1 - 6 }; return; } }
document.addEventListener('click', ev => { const w = E.tap; E.tap = null; if (w && Date.now() - w.t < 700 && now() && !S.sheet) { if (w.fold) return toggle(now().sid, w.id); E.q = w.id; S.sheet = 'exq'; return render(); } const t = ev.target.closest && ev.target.closest('.exq,.exf'); if (t && ev.detail === 0 && t.className === 'exf' && now()) return toggle(now().sid, t.dataset.q); if (t && ev.detail === 0) { E.q = t.dataset.q; S.sheet = 'exq'; render(); } });

window.EXER = {
  now, bar, act, tapped, drawn, addWork, put, tally: X.tally, listPages: X.listPages, step: (i, d, used) => X.step(bk(), i, d, used), clean: X.cleanSets, SOLVE_PAGES: X.SOLVE_PAGES,
  /* before the screen is drawn: a list has its pages laid out, and no keys */
  before() { const b = bk(); if (S.screen !== 'book2' || !b || !b.sets) return; syncPids(b); if (!b._sets && b.sets) { b.sets = X.cleanSets(b.sets); Object.defineProperty(b, '_sets', { value: 1, enumerable: false, configurable: true }); } const h = now(); if (!h || h.kind !== 'list') return; layList(b, h.sid); S.kb = false; S.cur = false; S.desk = false; S.panel = false; S.mark = false; },
  /* Home's "Questions to solve": the next notebook opened asks for them */
  want(topic) { E.want = true; E.wt = topic || ''; }, wanted() { const w = E.want && !RO; E.want = false; if (w) { Object.assign(E, { draft: '', topic: E.wt || '', own: !!E.wt, snap: '' }); if (window.SNAP) SNAP.forget(); if (window.FILEBOX?.wait) { const pic = FILEBOX.wait; FILEBOX.wait = null; setTimeout(() => snap(pic), 60); } } E.wt = ''; return !!w; },
  exam: () => !!exam(), resting,
  isList: () => { const h = now(); return !!h && h.kind === 'list'; },
  text: () => { const h = now(); return h && h.kind === 'work' ? full(h.q) : ''; },
  /* Back, with nothing else open: from a question to the list */
  back() { const h = now(); if (!h || h.kind !== 'work') return false; settle(); toList(h.sid, h.q.id); return true; },
  /* nothing half made is left when the notebook closes */
  leave() { const b = bk(), h = now(); if (h && h.set.exam) save(); if (b) for (const [id, l] of [...E.open]) { E.open.delete(id); const sid = id.slice(id.lastIndexOf(':') + 1); if (l.length && b.sets && b.sets[sid]) layList(b, sid); }   /* workings are folded back */
    if (h && h.kind === 'work') { const pid = b.pids[S.pg]; if (!X.worked(b, h.sid, h.q.id)) { prune(b, h.sid, h.q.id); const i = b.pids.indexOf(pid); S.pg = i >= 0 ? i : Math.max(0, X.listPages(b, h.sid)[0] ?? 0); b.last = S.pg; } } },
};
