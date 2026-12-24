/* Check my working, on the page (engine/working.js does the thinking, engine/workpage.js finds the pieces). Loaded when first opened.
   He asks for it; it marks each line at its end as a teacher does and says one thing at a time, on a card above the page: which line,
   then a hint when he taps for it, never the answer. The marks are laid over the page and are never saved or part of his writing. */
import { pieces, stepPiece } from '../engine/workpage.js';
import { toText } from '../engine/clip.js';

const g$ = s => document.querySelector(s), TOLD = ['wrong', 'lost', 'extra'], M = { doc: null, key: null, res: [], sel: -1, hint: false, busy: false, t: 0, run: 0, cache: new Map(), dirty: null };
const QUIET = /^(Words|Nothing|Not a line)/;
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, IC = { ok: svg('M5 13l4.5 4.500L19 7'), wrong: svg('M12 5v9M12 18.500v.1'), maybe: svg('M9 9c.2-4 6.200-3.800 6.200-.2 0 2.400-3.200 2.800-3.200 5M12 18.500v.1'), lost: svg('M9 9c.2-4 6.200-3.800 6.200-.2 0 2.400-3.200 2.800-3.200 5M12 18.500v.1'), extra: svg('M9 9c.2-4 6.200-3.800 6.200-.2 0 2.400-3.200 2.800-3.200 5M12 18.500v.1'), skip: svg('M7 12h10'), x: svg('M6 6l12 12M18 6 6 18'), l: svg('M15 5l-7 7 7 7'), r: svg('M9 5l7 7-7 7') };
const NAME = { ok: 'follows', wrong: 'look here', lost: 'an answer is missing', extra: 'one answer too many', maybe: 'may be a new equation', skip: 'not checked' };
const NUDGE = { wrong: 'Do this step again on rough paper, one change at a time.', lost: 'How many answers does the line above have?', extra: 'Put each answer into the first line and see which are true.' };
const here = () => S.mark && S.screen === 'book2' && !S.draw && !S.kit && !S.pnav, doc = () => NB2.calc.doc();
const alive = r => { const d = doc(); return !!d && r.ids.every((id, i) => d.blocks[id] && d.blocks[id].row === r.rows[i]); };
/* the line the keys are in, changed and not yet left: nothing is said against it until he moves on */
const typing = r => S.kb && M.dirty && r.ids.includes(M.dirty) && r.ids.includes(NB2.calc.block());
const live = () => M.res.filter(alive), told = () => live().filter(r => TOLD.includes(r.is) && !typing(r));

const rest = () => new Promise(r => setTimeout(r));   /* a long page never holds his keys up */
/* the question of this page: the exercise he is in, or the card he wrote it on. It says which values belong where */
const asked = () => { const b = book(); return b && S.pg < b.pages.length && ((window.EXER && EXER.text()) || sheetOf(b, S.pg).q) || ''; };
async function work() {
  const d = doc(), my = ++M.run; if (!d || !here()) return; M.doc = d; M.busy = true; const out = [], keep = new Map(), deg = !(DATA.calc && DATA.calc.deg === 0), ask = M.ask = asked(), all = pieces(d), said = ask ? all.flatMap(p => p.lines.map(l => toText(l.row))).filter(t => /[a-z]{3}/i.test(t)).slice(0, 40) : []; let t0 = performance.now();
  for (const p of all) {
    const k = JSON.stringify([deg, ask, said, [...p.soft], p.lines.map(l => l.row)], (n, v) => (n === 'id' ? undefined : v)); let v = M.cache.get(k); if (!v) { try { const it = stepPiece(p, { deg, ask, said }); for (let r = it.next(); ; r = it.next()) { if (r.done) { v = r.value; break; } if (performance.now() - t0 > 14) { await rest(); if (my !== M.run || !here()) return; t0 = performance.now(); } } } catch (e) { v = p.lines.map(() => ({ is: 'skip', say: 'This line could not be read.' })); } } keep.set(k, v);
    p.lines.forEach((l, i) => out.push({ ...v[i], ids: l.ids, y: l.y, x: l.x, rows: l.ids.map(id => d.blocks[id].row), alone: p.lines.length < 2 }));
  }
  const was = M.sel >= 0 && M.res[M.sel]; M.cache = keep; M.busy = false; M.res = out.sort((a, b) => a.y - b.y || a.x - b.x);
  const same = was ? M.res.findIndex(r => r.ids[0] === was.ids[0] && r.is === was.is) : -1; if (same < 0) M.hint = false; M.sel = same >= 0 ? same : M.res.indexOf(told()[0]); card(); marks();
}
const later = () => { clearTimeout(M.t); M.t = setTimeout(() => { if (here()) work(); }, 650); };

/* ---------- the card ---------- */
function words() {
  const l = live(), bad = told(), r = M.res[M.sel], many = l.filter(x => ['ok', ...TOLD].includes(x.is)).length, left = l.filter(x => ['maybe', 'skip'].includes(x.is) && !QUIET.test(x.say || '')).length, cnt = `${many} ${many === 1 ? 'step' : 'steps'} checked${left ? `, ${left} not` : ''}`;
  if (r && alive(r) && !typing(r) && r.say) { const i = bad.indexOf(r); return { b: r.say, s: M.hint ? r.hint || NUDGE[r.is] : bad.length > 1 && i >= 0 ? `${i + 1} of ${bad.length} to look at` : cnt, hint: TOLD.includes(r.is) && !M.hint, many: bad.length > (i < 0 ? 0 : 1), lit: M.hint }; }
  if (M.busy || !M.doc) return { b: 'Reading your working…', s: '' };
  if (bad.length) return { b: bad.length === 1 ? 'One line to look at.' : `${bad.length} lines to look at.`, s: cnt, many: true };
  if (!many) return { b: 'Nothing to check yet.', s: 'Write your steps one under another, each with its = sign.' };
  return { b: left ? 'No slip found.' : 'Every step follows.', s: cnt, good: true };
}
const inside = () => { const w = words(); return `<div class="mkt" role="status"><b>${esc(w.b)}</b>${w.s ? `<span${w.lit ? ' class="lit"' : ''}>${esc(w.s)}</span>` : ''}</div>${w.hint ? '<button class="mkh" data-do="mark" data-arg="hint">Hint</button>' : ''}${w.many ? `<button data-do="mark" data-arg="prev" aria-label="The one before">${IC.l}</button><button data-do="mark" data-arg="next" aria-label="The next one">${IC.r}</button>` : ''}<button data-do="mark" data-arg="close" aria-label="Stop checking">${IC.x}</button>`; };
function card() {
  const c = g$('#mkcard'); if (!c) return; const h = inside(); if (c._h === h) return; const st = g$('#stage'), was = c.offsetHeight; c.innerHTML = h; c._h = h; QCARD.size(); if (c.offsetHeight !== was && st) { fit(); st.scrollTop = Math.max(0, st.scrollTop + c.offsetHeight - was); }
}

/* ---------- the marks ---------- */
function marks() {
  const page = NB2.calc.page(); document.querySelectorAll('.wmk,.wmglow').forEach(e => { if (e.parentElement !== page || !here()) e.remove(); }); if (!page || !here()) return;
  const old = [...page.querySelectorAll('.wmk')], l = live().filter(r => r.is !== 'first' && !(r.is === 'skip' && (r.alone || QUIET.test(r.say || ''))) && !typing(r)), bx = NB2.calc.boxes(l.flatMap(r => r.ids)); let lit = null;
  for (const r of l) {
    const b = bx[r.ids[r.ids.length - 1]], a = bx[r.ids[0]]; if (!a || !b) continue; let m = old.shift(); if (!m) { m = document.createElement('button'); m.type = 'button'; page.appendChild(m); }
    const kind = r.is, on = M.res[M.sel] === r; m.className = 'wmk ' + kind + (on ? ' wsel' : ''); if (m._k !== kind) { m.innerHTML = IC[kind]; m._k = kind; } m._r = r; m.setAttribute('aria-label', `Line ${Math.round((r.y - 96) / 32) + 1}: ${NAME[r.is]}`);
    m.style.left = Math.min(584, b.r + 18) + 'px'; m.style.top = (b.t + b.b) / 2 + 'px'; if (on && kind !== 'ok') lit = { l: Math.min(...r.ids.map(i => bx[i].l)), r: Math.max(...r.ids.map(i => bx[i].r)), t: a.t, b: b.b };
  }
  old.forEach(m => m.remove()); let g = page.querySelector('.wmglow'); if (!lit) { if (g) g.remove(); return; } if (!g) { g = document.createElement('i'); g.className = 'wmglow'; g.setAttribute('aria-hidden', 'true'); page.prepend(g); }
  Object.assign(g.style, { left: lit.l - 6 + 'px', top: lit.t - 3 + 'px', width: lit.r - lit.l + 12 + 'px', height: lit.b - lit.t + 6 + 'px' });
}
function show(r) { M.sel = M.res.indexOf(r); M.hint = false; card(); marks(); const g = g$('.wmglow') || g$('.wmk.wsel'), st = g && g.closest('.pgst,.rgst'); if (!g || !st) return; const a = g.getBoundingClientRect(), b = st.getBoundingClientRect(); if (a.top < b.top + 30 || a.bottom > b.bottom - 30) st.scrollTop += (a.top + a.bottom) / 2 - (b.top + b.bottom) / 2; }
document.addEventListener('click', ev => { const m = ev.target.closest && ev.target.closest('.wmk'); if (!m || !m._r) return; ev.stopPropagation(); show(m._r); }, true);

window.MARKER = {
  open() { S.mark = true; Object.assign(M, { doc: null, key: NB2.calc.key(), res: [], sel: -1, hint: false, dirty: null }); render(); work(); },
  close() { S.mark = false; clearTimeout(M.t); M.run++; M.res = []; marks(); render(); },
  html() { return here() ? `<div id="mkcard" role="region" aria-label="Check my working">${inside()}</div>` : ''; },
  act(a) {
    if (a === 'close') return MARKER.close(); if (a === 'hint') { M.hint = true; return card(); }
    const l = told(); if (!l.length) return; const i = l.indexOf(M.res[M.sel]), y = M.sel >= 0 && M.res[M.sel] ? M.res[M.sel].y : -1; if (i >= 0) return show(l[(i + (a === 'next' ? 1 : l.length - 1)) % l.length]);
    show((a === 'next' ? l.find(r => r.y > y) : [...l].reverse().find(r => r.y < y)) || l[a === 'next' ? 0 : l.length - 1]);
  },
  /* after every drawing of the page: new writing is read again when he stops for a moment */
  drawn() {
    if (!here()) return; const d = doc(), k = NB2.calc.key(), at = NB2.calc.block(); if (k !== M.key) { Object.assign(M, { key: k, doc: null, res: [], sel: -1, hint: false, dirty: null }); M.run++; }
    if (d !== M.doc) { if (M.doc) M.dirty = at || M.dirty; M.doc = d; later(); } else if (M.dirty && at !== M.dirty) { M.dirty = null; if (M.sel < 0) M.sel = M.res.indexOf(told()[0]); } if (M.ask !== undefined && asked() !== M.ask) { M.ask = asked(); later(); } card(); marks();
  },
};
