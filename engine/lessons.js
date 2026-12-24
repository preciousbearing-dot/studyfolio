/* School's lessons (step 3 of docs/plan-school-classroom.md): what a lesson package is, and which there are. A package is data, never code, kept in
   the app so it works offline, and fetched only when its topic is opened.
     { id, topic, parts: [{ id, t: title, cls: ['SS1'], ex: ['WAEC', 'JAMB'] whose syllabus names it, goal, b: [blocks] }] }
   blocks: ['p', text] words, $x^2$ in them maths and **so** strong   ['m', line, ...] maths on lines of its own   ['list', [text, ...]]
     ['ex', question, [[line, why], ...], end] a worked example, shown a line at a time   ['slip', wrong, right, why] a mistake many make
     ['ask', question, [[choice, right?, what to say], ...]] a quick check   ['table', head, rows]   ['key', text] the one sentence to remember, last in a part
     ['graph', { c: [[a, b, c] of ax² + bx + c], x: [from, to], ax: [[min, max, step], ...], dots: [x], say }]   curves are numbers, not text to be worked out
   A part with no class at the board yet is only read (engine/boards.js, hasBoard).
   Practice for a part is made fresh each time (engine/quadgen.js) and goes into his notebook.    needs: the basics a topic leans on (engine/basics.js), written by whoever writes the lesson, never guessed by a model.
   Progress is DATA.les[id][part] = time read. */
import { matrixAt } from './mathify.js';
import { BASICS } from './basics.js';
import { same } from './journal.js';

const LIST = [{ id: 'basic', topic: 'The basics', names: Object.fromEntries(Object.entries(BASICS).map(([k, [t]]) => [k, t])), load: () => import('./lessonbasic.js').then(m => m.LESSON), practice: () => import('./basicgen.js').then(m => m.practice) },
  { id: 'quad', topic: 'Quadratic equations', needs: ['signs', 'order', 'brackets', 'factors', 'move', 'frac', 'roots'], names: { what: 'What it is', zero: 'When a product is zero', factor: 'Solving by factors', special: 'Two quick kinds', split: 'A number in front', square: 'Completing the square', formula: 'The formula', disc: 'How many roots', under: 'With fractions', roots: 'From the roots', graph: 'The graph', read: 'Reading the graph', words: 'Problems in words', both: 'A line and a curve', all: 'The whole topic' }, load: () => import('./lessonquad.js').then(m => m.LESSON), practice: () => import('./quadgen.js').then(m => m.practice) }];
export const lessonFor = topic => LIST.find(l => same(l.topic) === same(topic)) || null;
/* the parts of a set's key: which lesson and which part its questions belong to */
export const keyOf = (id, part) => `${id}-${part}`;

/* the short name of the part a set was made for, or '' */
export function partName(key) { const [id, part] = String(key || '').split('-'), l = LIST.find(x => x.id === id); return (l && Object.hasOwn(l.names, part || '') && l.names[part]) || ''; }

/* maths in a sentence, cut where the way it is drawn changes; a power holds its own pieces (of), so 2^(n^2) and 2^12 are drawn right, and so does
   the small base of a log. log and sin are names and stand upright; a letter leans */
const NAME = /^(?:cosec|sin|cos|tan|sec|cot|log|ln)/, bars = o => o.t.split(/((?:\d\u0305)+)/).filter(Boolean).map(t => (t.includes('\u0305') ? { ...o, t: t.replace(/\u0305/g, ''), bar: true } : { ...o, t }));   /* 2̅.5386: the line is drawn over the 2, never left to the letters' own mark */
/* a matrix in a sentence, (2 5; 1 3): its places drawn in rows and columns between tall brackets */
function inMaths(m) {
  const c = [...m.replace(/\*/g, '∗').replace(/[\u00a0]/g, ' ').replace(/\u2060/g, '')], out = []; let from = 0, any = false; for (let i = 0; i < c.length; i++) { const x = c[i] === '(' || c[i] === '|' ? matrixAt(c, i) : null; if (!x) continue; any = true; if (i > from) out.push(...inLine(c.slice(from, i).join('').replace(/ /g, '\u00a0'))); out.push({ t: c.slice(i, x.end).join(''), m: true, open: x.open, mat: x.rows.map(r => r.map(t => inLine(t))) }); i = x.end - 1; from = x.end; }
  if (!any) return inLine(m.replace(/\*/g, '∗')); if (from < c.length) out.push(...inLine(c.slice(from).join('').replace(/ /g, '\u00a0'))); return out;
}
function inLine(m) {
  const out = []; let i = 0;
  while (i < m.length) {
    if (m[i] !== '^' && m[i] !== '_') { const r = m.slice(i), f = r.match(NAME), [t] = f || r.match(/^(\p{L}+|[^\p{L}^_]+)/u); out.push(...bars({ t, m: true, ...(!f && /^\p{L}/u.test(t) ? { i: true } : {}) })); i += t.length; continue; }
    let t = ''; const low = m[i] === '_'; i++;
    if (m[i] === '(') { let d = 0, k = i; do { d += m[k] === '(' ? 1 : m[k] === ')' ? -1 : 0; k++; } while (d && k < m.length); t = m.slice(i + 1, d ? k : k - 1); i = k; }
    else { t = (m.slice(i).match(/^−?(\d+|.)/u) || [''])[0]; i += t.length; }
    if (t) out.push({ t, m: true, [low ? 'sub' : 'sup']: true, i: /\p{L}/u.test(t), of: inMaths(t) });
  }
  return out;
}
/* words with maths in them → [{ t, b: strong, m: maths, i: a letter in maths, sup or sub, of: what stands in it, bar: a line over it }] for the screen to draw */
export function pieces(text) {
  const out = []; /* 30 000 stays on one line, and A ∪ B keeps its ′ */ String(text).replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0').replace(/([\p{L})])′/gu, '$1\u2060′').split(/(\$[^$]*\$|\*\*[^*]*\*\*)/).forEach(s => {
    if (!s) return; if (s.startsWith('**')) return out.push(...bars({ t: s.slice(2, -2), b: true })); if (s[0] !== '$') return out.push(...bars({ t: s })); const short = s.length < 24, m = s.slice(1, -1).replace(/-/g, '−').replace(/ /g, short ? '\u00a0' : ' ').replace(/\/|\)(?=\()/g, short ? '$&\u2060' : '$&');   /* a short piece is not broken at the end of a line */
    out.push(...inMaths(m));
  });
  /* the full stop after a matrix stays beside it */
  out.forEach((p, i) => { const q = out[i + 1], m = p.mat && q && !q.mat && /^[.,;:?]+/.exec(q.t); if (m) { p.end = m[0]; q.t = q.t.slice(m[0].length); } }); return out.filter(p => p.t);
}
/* the same as plain words, for a screen reader */
const said = l => l.map(p => (p.sup ? (p.t === '2' ? ' squared' : p.t === '3' ? ' cubed' : ' to the power ' + said(p.of)) : p.sub ? ' to the base ' + said(p.of) + ' of ' : p.bar ? 'bar ' + p.t : p.mat ? `${p.open === '|' ? ' determinant' : ' matrix'}, ${p.mat.map((r, i) => `row ${i + 1}: ${r.map(said).join(', ')}`).join('; ')}${p.end || ','} ` : p.t)).join('');
export const plain = text => said(pieces(text)).replace(/\u2060/g, '').replace(/\u00a0/g, ' ');

/* how his practice of a part stands: the best score of the sets made for it, over all his notebooks → { n: right, of } or null */
export function bestOf(books, key, tally) {
  let b = null; for (const bk of books) for (const sid of Object.keys(bk.sets || {})) { const s = bk.sets[sid]; if (s.key !== key || !s.sub) continue; const t = tally(bk, sid); if (!b || t.score / t.all > b.n / b.of) b = { n: t.score, of: t.all }; }
  return b;
}
