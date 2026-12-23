/* The reference sheets (spec tools.md REF), loaded when first opened: the formula sheet (REF-01) and the four-figure tables
   (REF-02, engine/fourfig.js). engine/formulas.js holds the formulas;
   they are drawn as writing on the page is, and a touch puts one on his page, on lines of its own, for him to work on. */
import { createRenderer } from '../engine/render.js';
import { createDoc, freeCursor } from '../engine/doc.js';
import { pasteNodes } from '../engine/clip.js';
import { FORMULAS, TOPICS, formula, nodes } from '../engine/formulas.js';
import { find } from '../engine/starters.js';
import { TABLES, look, rowsOf, rowName, heads, cell, diffs } from '../engine/fourfig.js';

const g$ = s => document.querySelector(s), ST = { q: '', topic: '' };
/* one line of maths, drawn into its place at size fs, smaller only when it is wider than the sheet */
function show(host, t, fs, maxW) {
  host.textContent = ''; const p = document.createElement('div'); p.className = 'eng cx-eng'; host.appendChild(p); const R = createRenderer(p); R.caret.remove(); const got = pasteNodes(createDoc(), freeCursor(0, 0), null, nodes(t)); if (!got) { host.textContent = t; return; }
  const size = f => { p.style.fontSize = f + 'px'; p.style.transform = ''; R.invalidate(); R.render(got.doc, freeCursor(0, 0), null); R.caret.remove(); const b = p.querySelector('.blk'), k = R.scale(), o = p.getBoundingClientRect(), r = b.getBoundingClientRect(); return { l: (r.left - o.left) / k, t: (r.top - o.top) / k, w: r.width / k, h: r.height / k }; };
  let q = size(fs); if (q.w > maxW) q = size(fs * maxW / q.w * .985);
  const z = Math.min(1, maxW / q.w);   /* the engine writes no smaller than 17: what is still too wide is shrunk as drawn */
  host.style.width = Math.ceil(q.w * z) + 'px'; host.style.height = Math.ceil(q.h * z) + 'px'; p.style.transform = `scale(${z}) translate(${-q.l}px,${-q.t}px)`; host.dataset.drawn = '1';
}
const card = f => `<button class="fxc" data-do="desk" data-arg="formula ${f.id}" aria-label="Put on the page: ${esc(f.name)}. ${esc(f.lines.join(', '))}. ${esc(f.note)}"><b>${esc(f.name)}</b>${f.lines.map((t, i) => `<span class="fxl" data-f="${f.id}" data-i="${i}"></span>`).join('')}${f.note ? `<small>${esc(f.note)}</small>` : ''}</button>`;
/* an answer as nodes, 10^n with its power raised */
const nodes4 = t => { const m = /^(.*10)\^(.*)$/.exec(t); if (!m) return maths(t); const l = maths(m[1]); l[l.length - 1].sup = maths(m[2]); return l; };
/* only what comes into view is drawn, so the sheet opens at once */
let EYE = null;
function drawn() {
  EYE && EYE.disconnect(); const s = g$('#app > .sheet'); if (!s || !g$('#fxs')) return; const wide = g$('#fxs').clientWidth - 32, one = e => { if (!e.dataset.drawn) show(e, formula(e.dataset.f).lines[+e.dataset.i], 21, wide); };
  EYE = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { EYE.unobserve(x.target); x.target.querySelectorAll('.fxl').forEach(one); } }, { root: s, rootMargin: '300px 0px' }); s.querySelectorAll('.fxc').forEach(c => EYE.observe(c));
}
const list = () => { if (ST.q.trim()) { const l = find(ST.q, FORMULAS); return l.length ? l.map(card).join('') : '<p class="hint">Nothing by that name. Try one word, such as cone, sine or median.</p>'; } return TOPICS.filter(t => !ST.topic || t === ST.topic).map(t => `<div class="fxt"><h4>${t}</h4>${FORMULAS.filter(f => f.topic === t).map(card).join('')}</div>`).join(''); };
const again = () => { const l = g$('#fxs'); if (l) { l.innerHTML = list(); drawn(); } };

/* ---------- the four-figure tables ---------- */
const TB = { id: 'log', q: '' };
const HINT = { log: 'A number, such as 23.47', anti: 'A logarithm, such as 1.3705', sin: 'An angle, such as 34.5 or 34° 30′', cos: 'An angle, such as 34.5 or 34° 30′', tan: 'An angle, such as 34.5 or 34° 30′', sq: 'A number, such as 2.35', root: 'A number, such as 200', root10: 'A number, such as 20', rec: 'A number, such as 4.25' };
function answer() {
  if (!TB.q.trim()) return '<p class="hint">Type a number and see how it is read off the table, row by row.</p>'; const r = look(TB.id, TB.q); if (r.say) return `<p class="hint">${esc(r.say)}</p>${r.other ? `<button class="chip on" data-do="desk" data-arg="ftable ${r.other}">Open the other table</button>` : ''}`;
  return `<b class="ffa">${esc(r.ask)} = ${esc(r.answer)}</b><ol>${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>${r.note ? `<small>${esc(r.note)}</small>` : ''}<small>${r.answer === r.exact ? 'Worked out without the table it is the same.' : `Worked out without the table: ${esc(r.exact)}`}</small><button class="chip on" data-do="desk" data-arg="ffput">Put it on the page</button>`;
}
function table() {
  const H = heads(TB.id), th = (l, c = '') => l.map(x => `<th scope="col"${c}>${x}</th>`).join('');
  return `<table class="ff"><thead><tr><th></th>${H.sub ? th(H.cols) : `<th class="ffn" colspan="10">${TABLES.find(t => t.id === TB.id).name}</th>`}<th class="ffg" colspan="${H.last.length}">Mean differences${H.down ? ' (take away)' : ''}</th></tr><tr><th></th>${th(H.sub || H.cols)}${H.last.map((x, i) => `<th scope="col"${i ? '' : ' class="ffg"'}>${x}</th>`).join('')}</tr></thead><tbody>${rowsOf(TB.id).map(r => { const D = diffs(TB.id, r); return `<tr data-r="${r}"><th scope="row">${rowName(TB.id, r)}</th>${Array.from({ length: 10 }, (_, c) => `<td>${cell(TB.id, r, c).t}</td>`).join('')}${H.last.map((_, i) => `<td${i ? '' : ' class="ffg"'}>${D ? D[i] : '·'}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`;
}
/* the row, the column and the difference he reads, lit up and brought into view */
function light() {
  const w = g$('#ffw'); if (!w) return; w.querySelectorAll('.on,.at').forEach(e => e.classList.remove('on', 'at')); const r = TB.q.trim() ? look(TB.id, TB.q) : {}; if (r.row === undefined) return; const tr = w.querySelector(`tr[data-r="${r.row}"]`), td = tr.children[r.col + 1]; tr.classList.add('on'); td.classList.add('at'); if (r.d && !r.none) tr.children[10 + r.d].classList.add('at');
  const head = w.querySelector('thead').offsetHeight, first = tr.children[0].offsetWidth; w.scrollTop = tr.offsetTop - head - (w.clientHeight - head) / 2 + tr.offsetHeight / 2; w.scrollLeft = td.offsetLeft - first - (w.clientWidth - first) / 2 + td.offsetWidth / 2;
}
const told = () => { const e = g$('#ffr'); if (e) e.innerHTML = answer(); light(); };
const maths = t => [...t.normalize('NFC').matchAll(/((?:\d\u0305)+)|./gsu)].map(m => (m[1] ? { type: 'accent', mark: 'seg', body: [...m[1].replace(/\u0305/g, '')].map(v => ({ type: 'char', v, mode: 'math' })) } : m[0] === ' ' ? { type: 'space' } : { type: 'char', v: m[0], mode: 'math' }));
window.REFS = {
  tables: () => `<h3>Four-figure tables</h3><div class="sttop" role="group" aria-label="Tables">${TABLES.map(t => `<button class="chip${t.id === TB.id ? ' on' : ''}" data-do="desk" data-arg="ftable ${t.id}" aria-pressed="${t.id === TB.id}">${t.name}</button>`).join('')}</div><div class="ffq"><input id="ffq" class="shq" type="text" inputmode="${TB.id === 'anti' ? 'text' : 'decimal'}" maxlength="24" value="${esc(TB.q)}" placeholder="${HINT[TB.id]}" aria-label="${HINT[TB.id]}" autocomplete="off" enterkeyhint="done">${TB.id === 'anti' ? '<button class="chip" data-do="desk" data-arg="ffbar" aria-label="Bar over the figure before the point">2\u0305</button>' : ''}</div><div id="ffw" tabindex="0" role="region" aria-label="${TABLES.find(t => t.id === TB.id).name}">${table()}</div><div id="ffr" class="fxc" aria-live="polite">${answer()}</div>`,
  table(id) { TB.id = id; S.sheet = 'tables4'; render(); light(); },
  bar() { const i = g$('#ffq'), m = /^-?(\d{1,2})(\u0305?)(.*)$/.exec(i.value.replace(/\u0305(?=\d)/g, '')); if (!m) i.value = '1\u0305.'; else i.value = (m[2] ? m[1] : [...m[1]].map(c => c + '\u0305').join('')) + m[3]; TB.q = i.value; i.focus(); told(); },
  putTable() { const r = look(TB.id, TB.q); if (r.say !== undefined) return false; const ask = r.ask, l = []; const m = /^(antilog|log|sin|cos|tan) (.*)$/.exec(ask), end = [{ type: 'space' }, { type: 'char', v: '=', mode: 'math' }, { type: 'space' }, ...nodes4(r.answer)]; if (m) l.push(...[...m[1]].map(v => ({ type: 'char', v, mode: 'math' })), { type: 'space' }, ...maths(m[2])); else if (ask[0] === '√') l.push({ type: 'root', rad: maths(ask.slice(1)) }); else if (ask.endsWith('²')) { const d = maths(ask.slice(0, -1)); d[d.length - 1].sup = [{ type: 'char', v: '2', mode: 'math' }]; l.push(...d); } else l.push({ type: 'frac', num: maths('1'), den: maths(ask.slice(4)) }); return NB2.putLines([[...l, ...end]]); },
  open() { ST.q = ''; ST.topic = ''; }, drawn,
  html: () => `<h3>Formulas</h3><input id="fxq" class="shq" type="search" maxlength="40" value="${esc(ST.q)}" placeholder="Search: cone, sine rule, median" aria-label="Search the formulas" autocomplete="off" autocapitalize="off" enterkeyhint="search"><div class="sttop" role="group" aria-label="Topics">${TOPICS.map(t => `<button class="chip${t === ST.topic ? ' on' : ''}" data-do="desk" data-arg="ftopic ${t}" aria-pressed="${t === ST.topic}">${t}</button>`).join('')}</div><p class="hint">Touch one to put it on your page.</p><div id="fxs">${list()}</div>`,
  topic(t) { ST.topic = ST.topic === t ? '' : t; ST.q = ''; const q = g$('#fxq'); if (q) q.value = ''; document.querySelectorAll('.sttop .chip').forEach(c => { const on = c.dataset.arg === 'ftopic ' + ST.topic; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }); again(); },
  put(id) { const f = formula(id); return !!f && NB2.putLines(f.lines.map(nodes)); },
};
/* the sheet is made anew when the phone is turned or its look changes: its formulas are then drawn again */
new MutationObserver(() => { const l = g$('#fxs'); if (l && !l._seen) { l._seen = 1; drawn(); } }).observe(g$('#app') || document.body, { childList: true, subtree: true });
document.addEventListener('input', e => { if (e.target.id !== 'fxq') return; ST.q = e.target.value; if (ST.topic) { ST.topic = ''; document.querySelectorAll('.sttop .chip').forEach(c => { c.classList.remove('on'); c.setAttribute('aria-pressed', 'false'); }); } again(); });
document.addEventListener('input', e => { if (e.target.id === 'ffq') { TB.q = e.target.value; told(); } });
document.addEventListener('keydown', e => { if ((e.target.id === 'fxq' || e.target.id === 'ffq') && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.target.blur(); } });
