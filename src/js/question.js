/* The question card (spec tools.md REF-03): the question he is answering stays above the page while he works, on every scroll, and a
   tap folds it to one line. It belongs to its page (looks[page id].q in model.js), goes with it, and is never writing on the page. */
import { mathify } from '../engine/mathify.js';

const g$ = s => document.querySelector(s), of = () => { const b = book(); return b && S.pg < b.pages.length ? sheetOf(b, S.pg) : { q: '' }; };
const MATHS = /[\^_√\u0305]|(?:log|ln|sin|cos|tan)[^ ]*\)\/|\/\(?(?:log|ln|sin|cos|tan)\(|sqrt\(|^[([]*[-−+]?(\d+|[a-z])\/(\d+|[a-z])[)\]]*$/i;
/* typed maths as markup: a power, a root, a stacked fraction; every sign escaped, nothing else becomes markup */
const row = l => (l || []).map(n => { let t = n.type === 'char' ? esc(n.v) : n.type === 'space' ? ' ' : n.type === 'frac' ? `<span class="qf"><span>${row(n.num)}</span><span>${row(n.den)}</span></span>` : n.type === 'paren' ? `${esc(n.open || '(')}${row(n.body)}${esc(n.close || ')')}` : n.type === 'root' ? `${n.index ? `<sup>${row(n.index)}</sup>` : ''}√<span class="qr">${row(n.rad)}</span>` : n.type === 'accent' ? `<span class="exover">${row(n.body)}</span>` : n.type === 'gap' ? '' : null; if (t === null) throw new Error('not drawn'); return t + (n.sub ? `<sub>${row(n.sub)}</sub>` : '') + (n.sup ? `<sup>${row(n.sup)}</sup>` : ''); }).join('');
function word(w) { if (!MATHS.test(w)) return esc(w); const m = /^(.*?)([.,;:?!]*)$/s.exec(w); try { const n = mathify(m[1]); return n ? `<span class="qm">${row(n)}</span>${esc(m[2])}` : esc(w); } catch (e) { return esc(w); } }
const drawn = t => t.split('\n').map(l => l.replace(/(^|[\s(=])-(?=[\s\d])/g, '$1−').split(/(\s+)/).map(w => (/^\s*$/.test(w) ? w : word(w))).join('')).join('<br>');
const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>', PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/></svg>';

window.QCARD = {
  words: drawn,
  html() { const a = of(); if (!a.q) return ''; return `<div id="qcard"${a.qf ? ' class="qshut"' : ''}><button class="qt" data-do="question" data-arg="fold" aria-expanded="${!a.qf}" aria-label="Question: ${esc(a.q)}. ${a.qf ? 'Open it' : 'Fold it to one line'}"><span class="qx">${drawn(a.qf ? a.q.replace(/\s+/g, ' ') : a.q)}</span>${DOWN}</button><button class="qe" data-do="question" data-arg="edit" aria-label="Change the question">${PEN}</button></div>`; },
  /* its height, for what lies over the page (the page pill, and the page itself with the phone on its side) */
  size() { const w = g$('#app > .work'), c = g$('#qcard'), m = g$('#mkcard'), x = g$('#exbar'), xb = x ? x.offsetHeight : 0, q = xb + (c ? c.offsetHeight : 0); if (w) { w.style.setProperty('--xb', xb + 'px'); w.style.setProperty('--qc', q + 'px'); w.style.setProperty('--qh', q + (m ? m.offsetHeight : 0) + 'px'); w.classList.toggle('hasq', !!(c || m || x)); } },
  sheet() { const had = !!of().q, n = NB2.noteText(); return `<h3>Question</h3><textarea id="qtin" rows="5" maxlength="${Q_MAX}" placeholder="Type or paste the question. x^2, 3/4 and √5 are drawn as maths." aria-label="The question" autocomplete="off" autocapitalize="sentences">${esc(S.draft || '')}</textarea><p class="hint">It stays above the page while you work. Tap it to fold it.</p>${n && !had ? '<button class="chip" data-do="question" data-arg="note">Use the line I am on</button>' : ''}<div class="shacts">${had ? '<button class="chip quiet" data-do="question" data-arg="off">Remove</button>' : ''}<span></span><button class="chip" data-do="close">Cancel</button><button class="chip on" data-do="question" data-arg="save">Save</button></div>`; },
  act(a) {
    if (a === 'fold') { const st = g$('#stage'), c = g$('#qcard'), was = c.offsetHeight, top = st.scrollTop; setSheet(book(), S.pg, { qf: !of().qf }); save(); render(); const now = g$('#qcard').offsetHeight; g$('#stage').scrollTop = Math.max(0, top + now - was); return; }   /* his writing stays where it was on the screen */
    if (a === 'edit') { if (S.pg >= book().pages.length) return; stopHolds(); S.draft = of().q || (window.EXER ? EXER.text() : ''); S.panel = false; S.cur = S.cur || S.kb; S.kb = false; S.sheet = 'question'; render(); const i = g$('#qtin'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
    if (a === 'note') { const i = g$('#qtin'), n = NB2.noteText(); i.value = (i.value.trim() ? i.value.trimEnd() + '\n' : '') + n; i.focus(); return; }
    if (S.sheet !== 'question') return; const q = a === 'off' ? '' : cleanQuestion(g$('#qtin').value); S.sheet = null; if (q !== of().q) { setSheet(book(), S.pg, { q, qf: false }); save(); } render();
  },
};
