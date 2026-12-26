/* Exercises (spec exercises.md): a set of questions in a notebook, a page for solving each one, and how far he has come. Pure rules, no screen.

   bk.sets[set id] = { topic, at (the number of the first question), sub (when it was submitted), key and part (the part of a lesson it practises, and its name), qs: [question] }
   a question = { id, t (its text), lead (the instruction it stands under), a (the right answer, when one came with it),
                  src: the pack and question it came from ('indices/negval-3', engine/pack.js),
                  st: 1 unfinished, 2 done, mk: 'r' right 'w' wrong 'u' not sure (the last marking), first: 'r'|'w' (the first one: the score), self: he marked it }
   A test against the clock has set.exam (engine/exam.js), and a question done after its time late: true.
   Which page is which is kept with the page's look, so it goes wherever the page goes: looks[page id].ex = { s: set } a page of the list,
   { s: set, q: question } a page of solving. The list pages are drawn from the set and never written on. On a solving page the question is
   the page's first notes, marked `ask`: they are not his writing and cannot be changed there. */
import { mathify, holdMatrices } from './mathify.js';
import { slotNames } from './registry.js';
import { TOP, ROW } from './blocks.js';
import { clean as cleanExam } from './exam.js';

export const SOLVE_PAGES = 3, QS_MAX = 100, SETS_MAX = 200, Q_LEN = 1200, TOPIC_LEN = 60;
const SRC = /^[a-z-]{1,40}\/[a-z0-9-]{1,60}$/, SID = /^s\d{1,5}$/, QID = /^q\d{1,5}$/, has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);

/* ---------- reading what was pasted ---------- */
const UP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', 'ⁿ': 'n' }, HALF = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8' };
/* maths copied from a web page often comes as LaTeX: the common ones as he would type them */
function untex(s) {
  if (!/[\\$]/.test(s)) return s;
  s = s.replace(/\\left|\\right|\\displaystyle|\\,|\\;|\\!/g, '').replace(/\\[()[\]]/g, ' ').replace(/\$(?=[^$\n]*[\\^_=+\-a-z0-9])([^$\n]*)\$/gi, '$1');
  const arg = '\\{([^{}]*)\\}';
  for (let i = 0; i < 6; i++) s = s.replace(new RegExp('\\\\[dt]?frac\\s*' + arg + '\\s*' + arg, 'g'), (m, a, b) => `${/^\w+$/.test(a) ? a : `(${a})`}/${/^\w+$/.test(b) ? b : `(${b})`}`).replace(new RegExp('\\\\sqrt\\s*' + arg, 'g'), 'sqrt($1)').replace(new RegExp('\\\\(?:text|mathrm|mathbf)\\s*' + arg, 'g'), '$1').replace(new RegExp('([\\^_])' + arg, 'g'), (m, k, a) => k + (/^[+-]?\w+$/.test(a) ? a : `(${a})`));
  const W = { times: '×', div: '÷', cdot: '×', pm: '±', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', pi: 'π', theta: 'θ', alpha: 'α', beta: 'β', infty: '∞', degree: '°', circ: '°', to: '→', angle: '∠', triangle: '△', cup: '∪', cap: '∩', in: '∈', sin: 'sin ', cos: 'cos ', tan: 'tan ', log: 'log ', ln: 'ln ', quad: ' ', qquad: ' ' };
  return s.replace(/\\([a-zA-Z]+)\s?/g, (m, w) => (has(W, w) ? W[w] : m)).replace(/\^°/g, '°');
}
export function tidy(text) {
  let s = typeof text === 'string' ? text : ''; s = s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u00a0\u200b-\u200f\u2028-\u202f\u2060-\u2069\ufeff]+/g, ' ');
  s = untex(s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻ⁿ]+/g, m => { const t = [...m].map(c => UP[c]).join(''); return '^' + t; }).replace(/(\d?)([½¼¾⅓⅔⅛])/g, (m, d, h) => (d ? d + ' ' : '') + HALF[h]).replace(/\*\*([^*\n]+)\*\*/g, '$1');
  return s.replace(/ +/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
const clip = (s, n) => [...s].slice(0, n).join('').trim();
export const cleanText = t => clip(tidy(t), Q_LEN);
export const cleanTopic = t => (typeof t === 'string' ? clip(t.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim(), TOPIC_LEN) : '');

const NUM = /^(?:Q(?:uestion)?s?\.?\s*)?(?:\((\d{1,3})\)|(\d{1,3})(?:\s?[.):](?=\s|[A-Za-z(√])|(?<=Q\S*\s?\d+)\s))\s*(.*)$/i;
const mathsLine = l => /[=<>≤≥^√]|\d\s*[+−×÷*/-]\s*\d/.test(l) && !/[a-z]{4,}/i.test(l.replace(/sqrt|cosec|solve|find|simplify|evaluate|expand|factori[sz]e|calculate|work|out/gi, ''));
/* the text he pasted, as questions: { qs: [{ t, lead }], at }. Numbers (1. 2) (3) Q4) divide it when they run on; else empty lines; else lines
   that are each a question by themselves. What stands above the first number is the instruction for those under it */
export function split(text) {
  let s = tidy(text); if (!s) return { qs: [], at: 1 };
  if (!s.includes('\n')) { let n = 0; const parts = s.replace(/(^|\s)(\d{1,3})([.)])\s(?=\S)/g, (m, a, d, p, i) => { if (n ? +d !== n + 1 : +d !== 1) return m; if (/(?:[=+−×÷*/<>≤≥-]|\b(?:is|are|to|of|by|and|or|from|than|at|when|with|into|between))$/i.test(s.slice(0, i))) return m; n = +d; return `\n${d}${p} `; }); if (n > 1) s = parts.trim(); }
  const lines = s.split('\n'), out = []; let at = 0, prev = 0, lead = '', before = [], cur = null;
  const isNext = m => { const d = +(m[1] ?? m[2]); return prev ? d === prev + 1 : d < 200; };
  const hit = lines.map(l => NUM.exec(l)); let marked = 0; { let p = 0; for (const m of hit) if (m) { const d = +(m[1] ?? m[2]); if (!p || d === p + 1) { p = d; marked++; } } }
  if (marked) {
    for (let i = 0; i < lines.length; i++) {
      const m = hit[i];
      if (m && isNext(m)) { const d = +(m[1] ?? m[2]); if (!prev) at = d; prev = d; if (!cur) lead = before.join(' ').trim(); cur = { t: [m[3]], lead }; out.push(cur); } else if (cur) cur.t.push(lines[i]); else before.push(lines[i]);
    }
    /* a heading above the questions, with no word of what to do, is not an instruction */
    const ask = /\b(solve|find|simplify|evaluate|expand|factori[sz]e|calculate|work|answer|express|write|state|prove|show|draw|sketch|differentiate|integrate|determine|round|convert|given|use|using|compute|copy|complete)\b/i;
    if (lead && !ask.test(lead)) { for (const q of out) q.lead = ''; return done(out, at, lead); } return done(out, at, '');
  }
  const paras = s.split(/\n\n+/); if (paras.length > 1) return done(paras.map(t => ({ t: [t], lead: '' })), 1, '');
  if (lines.length > 1 && (lines.every(mathsLine) || lines.every(l => /[?.]$/.test(l) && /[a-z]{3}/i.test(l) && !/^\(?[a-z][.)]/i.test(l)))) return done(lines.map(t => ({ t: [t], lead: '' })), 1, '');
  if (lines.length > 2 && /:$/.test(lines[0]) && lines.slice(1).every(mathsLine)) return done(lines.slice(1).map(t => ({ t: [t], lead: lines[0] })), 1, '');
  return done([{ t: [s], lead: '' }], 1, '');
}
const done = (l, at, head) => ({ qs: l.map(q => ({ t: cleanText(q.t.join('\n')), lead: clip(q.lead, 300) })).filter(q => q.t).slice(0, QS_MAX), at: at || 1, head: head.length <= TOPIC_LEN ? head.replace(/[:.]$/, '') : '' });

/* ---------- which topic a question belongs to ---------- */
/* the topics of School (shell/src/School.tsx), each with the words that give it away: [words, weight] */
const TOPICS = [
  ['Quadratic equations', [/quadratic|completing the square|discriminant|perfect square/, 5], [/\broots? of\b.*(equation|=)|\bx\^2\b.*=/, 3], [/[a-z]\^2(?![\d])[^=]*[a-z][^=]*=/, 2]],
  ['Simultaneous equations', [/simultaneous/, 6], [/=[^=\n]*(,|;|\band\b|\n)[^=]*[a-z][^=]*=/, 2.4]],
  ['Linear equations', [/linear equation|simple equation/, 5], [/\bsolve\b|\bfind (the value of )?[a-z]\b/, .6], [/=/, .7]],
  ['Linear inequalities', [/inequalit/, 6], [/[<>≤≥]/, 3.5]],
  ['Indices', [/\bindices\b|\bindex form\b|laws of ind/, 6], [/\d\^\(?-?\d*[a-z]/, 4], [/\^\(?-?\d+\/\d+/, 3], [/\d\^-?\d+\s*[×÷]/, 2.5]],
  ['Logarithms', [/logarithm|antilog/, 6], [/\blog(_|\b|\d)/, 5]],
  ['Surds', [/\bsurds?\b|rationali[sz]e/, 6], [/√|sqrt/, 2.4]],
  ['Number bases', [/\bbase (two|three|four|five|six|seven|eight|nine|ten|\d+)\b|\bbinary\b|number bases?/, 6], [/\d_(two|five|eight|\d)/, 4]],
  ['Modular arithmetic', [/\bmod(ulo|ular)?\b/, 6]],
  ['Sets', [/venn|\bunion\b|intersection of (the )?sets|\bsubset|universal set/, 5], [/[∪∩⊂∈]/, 5], [/\bsets?\b/, 1.6], [/\b(both|neither)\b.*\b(students|people|pupils)|\b(students|people|pupils)\b.*\b(both|neither)\b/, 4]],
  ['Variation', [/\bvar(y|ies|ied) (directly|inversely|jointly|partly|as)|proportional|∝/, 6]],
  ['Sequences and series', [/arithmetic progression|geometric progression|common (difference|ratio)|\b[ag]\.?p\.?\b|\bsequence\b|nth term|\bseries\b/, 6], [/sum of the first/, 5]],
  ['Matrices and determinants', [/matri(x|ces)|determinant/, 6]],
  ['Differentiation', [/differentiate|derivative|dy\/dx|gradient of the curve|turning point|maximum value of the function/, 6]],
  ['Integration', [/integrat(e|ion)|∫|area under the curve/, 6]],
  ['Coordinate geometry of a straight line', [/equation of (the|a) (straight )?line|gradient|midpoint|\bslope\b|y-intercept|perpendicular to the line/, 4.5], [/\(-?\d+, ?-?\d+\).*\(-?\d+, ?-?\d+\)/, 3]],
  ['Bearings and distances', [/\bbearing/, 6], [/due (north|south|east|west)/, 4], [/\b[NS] ?\d+° ?[EW]\b/, 5]],
  ['Longitude and latitude', [/longitude|latitude|great circle|parallel of lat/, 7]],
  ['Sine and cosine rules', [/(sine|cosine) rule/, 7]],
  ['Trigonometric ratios', [/\b(sin|cos|tan)\b/, 3.5], [/angle of (elevation|depression)|trigonometr/, 5], [/\bladder\b/, 3]],
  ['Circle geometry', [/cyclic quadrilateral|\btangent (to|from|at)|\bchord|subtend|circle theorem|semicircle/, 5], [/centre o\b/, 3]],
  ['Surface areas and volumes', [/surface area|\bvolume\b/, 5], [/\b(cylinder|cone|sphere|hemisphere|pyramid|prism|cuboid|frustum)\b/, 4]],
  ['Mensuration: lengths and areas', [/perimeter|\bsector\b|length of (the|an) arc|\barea of\b/, 4], [/\b(trapezium|parallelogram|rhombus|rectangle|circumference)\b/, 2]],
  ['Mean, median and mode', [/\bmean\b|\bmedian\b|\bmode\b/, 5]],
  ['Measures of spread', [/standard deviation|\bvariance\b|mean deviation|\brange of\b|interquartile/, 7]],
  ['Statistics: presenting data', [/histogram|pie chart|bar chart|frequency (table|polygon|distribution)|ogive|cumulative frequency/, 5]],
  ['Probability', [/probabilit|\bdice\b|\bdie is\b|\bcoins?\b|at random/, 6]],
  ['Approximation and errors', [/percentage error|significant figures?|standard form|decimal places/, 3]],
  ['Logic', [/\bproposition|truth table|converse|contrapositive|\bimplies\b|valid argument/, 6]],
  ['Construction', [/\bconstruct\b|ruler and (a )?(pair of )?compass/, 6]],
  ['Factorisation', [/factori[sz]e/, 5]],
  ['Algebraic fractions', [/algebraic fraction|undefined/, 5], [/single fraction/, 5]],
  ['Simple interest and percentages', [/simple interest|compound interest|\bper ?cent|%|profit|discount|\bloss\b/, 4]],
];
/* the topic of one question, or '' when nothing in it is plain enough */
export function topicOf(text) { const s = tidy(text).toLowerCase(), raw = tidy(text); let best = '', top = 0; for (const [name, ...marks] of TOPICS) { let w = 0; for (const [re, k] of marks) if (re.test(s) || re.test(raw)) w += k; if (w > top) { top = w; best = name; } } return top >= 1.2 ? best : ''; }
/* the topic of a whole set: the one most of its questions share */
export function topicFor(qs) { const n = new Map(); for (const q of qs) { const t = topicOf((q.lead ? q.lead + ' ' : '') + q.t); if (t) n.set(t, (n.get(t) || 0) + 1); } const [a] = [...n].sort((x, y) => y[1] - x[1]); return !a ? '' : a[1] * 2 > [...n.values()].reduce((s, v) => s + v, 0) ? a[0] : 'Mixed questions'; }

/* ---------- a question as the page's own writing ---------- */
const SMALL = new Set(['a', 'an', 'as', 'at', 'am', 'be', 'by', 'do', 'go', 'he', 'if', 'in', 'is', 'it', 'me', 'my', 'no', 'of', 'on', 'or', 'so', 'to', 'up', 'us', 'we', 'i', 'cm', 'km', 'kg', 'mm', 'ml', 'pm', 'hr']);
const MADE = /[\^_√\u0305]|(?:log|ln|sin|cos|tan)[^ ]*\)\/|\/\(?(?:log|ln|sin|cos|tan)\(|sqrt\(|cbrt\(|^[([]*[-−+]?(\d+[a-z]?|[a-z]|\([^()]*\))\/(\d+[a-z]?|[a-z]|\([^()]*\))[)\]]*$|[=+−]\(?\d+\/\d+/i;
const depth = w => { let d = 0; for (const c of w) d += c === '(' ? 1 : c === ')' ? -1 : 0; return d; };
export function words(line) {                        /* its words, a piece of maths with spaces in its brackets kept whole */
  const w = holdMatrices(line).split(' ').filter(Boolean), out = [];
  for (let i = 0; i < w.length; i++) { let t = w[i]; if (depth(t) > 0 && /[\^√/]|sqrt|cbrt/.test(t)) { let j = i; while (j + 1 < w.length && j - i < 12 && depth(t) > 0) t += w[++j]; if (depth(t) === 0) i = j; else t = w[i]; } out.push(t); }
  return out;
}
/* one line of a question → rows of nodes with no ids, one row for each word */
export function lineNodes(line) {
  return words(line).map(w => {
    const held = w.includes('\u00a0'), m = /^(.*?)([.,;:?!]*)$/s.exec(w.replace(/\u00a0/g, ' ')), core = m[1], plain = (s, mode) => [...s].map(v => ({ type: 'char', v, mode }));
    if (held || MADE.test(core)) { let n = null; try { n = mathify(core); } catch (e) { n = null; } if (n) return [...n, ...plain(m[2], 'text')]; }
    const l = core.replace(/[^\p{L}]/gu, ''), maths = !l ? /[\d=+×÷<>≤≥]/.test(core) || /^[-−]$/.test(core) : l.length < 3 && !SMALL.has(l.toLowerCase()) && !/['’]/.test(core);
    return plain(maths ? core.replace(/-/g, '−') : core, maths ? 'math' : 'text').concat(plain(m[2], 'text'));
  });
}

/* ---------- sets and pages ---------- */
/* a question that came back (engine/again.js) says itself which practice it is from (of) and which topic (on) */
const from = q => ({ ...(typeof q.of === 'string' && /^[a-z0-9-]{1,120}$/.test(q.of) ? { of: q.of } : {}), ...(cleanTopic(q.on) ? { on: cleanTopic(q.on) } : {}) });
export function cleanSets(sets) {
  const out = {}; if (!isObj(sets)) return out;
  for (const sid of Object.keys(sets).slice(0, SETS_MAX)) {
    const s = sets[sid]; if (!SID.test(sid) || !isObj(s) || !Array.isArray(s.qs)) continue; const seen = new Set(), qs = [];
    for (const q of s.qs) {
      if (qs.length >= QS_MAX) break; if (!isObj(q) || typeof q.id !== 'string' || !QID.test(q.id) || seen.has(q.id)) continue; const t = cleanText(q.t); if (!t) continue; seen.add(q.id);
      const o = { id: q.id, t }, lead = clip(tidy(q.lead), 300), a = clip(tidy(q.a), 200); if (lead) o.lead = lead; if (a) o.a = a; if (q.st === 1 || q.st === 2) o.st = q.st; if (['r', 'w', 'u'].includes(q.mk)) o.mk = q.mk; if (['r', 'w'].includes(q.first)) o.first = q.first; if (q.self === true) o.self = true; if (typeof q.src === 'string' && SRC.test(q.src)) o.src = q.src; if (q.late === true) o.late = true; Object.assign(o, from(q)); qs.push(o);
    }
    if (!qs.length) continue; const o = { topic: cleanTopic(s.topic), at: Number.isInteger(s.at) && s.at > 0 && s.at < 1000 ? s.at : 1, qs }; if (Number.isFinite(s.made) && s.made > 0) o.made = s.made; if (Number.isFinite(s.sub) && s.sub > 0) o.sub = s.sub; if (typeof s.key === 'string' && /^[a-z0-9-]{1,120}$/.test(s.key)) o.key = s.key; if (cleanTopic(s.part)) o.part = cleanTopic(s.part); const ex = cleanExam(s.exam); if (ex) o.exam = ex; out[sid] = o;
  }
  return out;
}
export const cleanEx = e => (isObj(e) && typeof e.s === 'string' && SID.test(e.s) && (e.q === undefined || typeof e.q === 'string' && QID.test(e.q)) ? { s: e.s, ...(e.q ? { q: e.q } : {}) } : null);
const nextId = (l, p) => p + (l.reduce((m, id) => Math.max(m, +id.slice(1) || 0), 0) + 1);
export function addQs(set, qs) { const room = QS_MAX - set.qs.length, l = []; for (const q of qs.slice(0, room)) { const o = { id: nextId([...set.qs, ...l].map(x => x.id), 'q'), t: cleanText(q.t) }; if (!o.t) continue; if (q.lead) o.lead = clip(tidy(q.lead), 300); if (q.a) o.a = clip(tidy(q.a), 200); if (typeof q.src === 'string' && SRC.test(q.src)) o.src = q.src; Object.assign(o, from(q)); l.push(o); } set.qs = set.qs.concat(l); return l.length; }
export function newSet(bk, { topic, qs, at, key, part, exam, now }) { const set = { topic: cleanTopic(topic), at: Number.isInteger(at) && at > 0 && at < 1000 ? at : 1, qs: [], made: now }; if (key) set.key = key; if (cleanTopic(part)) set.part = cleanTopic(part); if (exam) set.exam = cleanExam(exam); if (!addQs(set, qs)) return null; const sid = nextId(Object.keys(bk.sets || {}), 's'); bk.sets = { ...bk.sets, [sid]: set }; return sid; }

const exAt = (bk, i) => { const l = bk.looks && bk.pids && bk.looks[bk.pids[i]]; return l && l.ex || null; };
/* what page i is: null, or { kind: 'list'|'work', sid, set, q, n (the question's number), part, of } */
export function here(bk, i) {
  const e = bk && exAt(bk, i), set = e && bk.sets && bk.sets[e.s]; if (!set) return null; if (!e.q) { const l = listPages(bk, e.s); return { kind: 'list', sid: e.s, set, part: l.indexOf(i) + 1, of: l.length }; }
  const k = set.qs.findIndex(q => q.id === e.q); if (k < 0) return null; const l = workPages(bk, e.s, e.q); return { kind: 'work', sid: e.s, set, q: set.qs[k], n: set.at + k, part: l.indexOf(i) + 1, of: l.length };
}
const pagesOf = (bk, f) => bk.pages.map((_, i) => i).filter(i => { const e = exAt(bk, i); return !!e && f(e); });
export const listPages = (bk, sid) => pagesOf(bk, e => e.s === sid && !e.q);
export const workPages = (bk, sid, qid) => pagesOf(bk, e => e.s === sid && e.q === qid);
/* his own writing on a page: anything but the question at its top */
export const ownWriting = doc => !!doc && Array.isArray(doc.order) && doc.order.some(id => !doc.blocks[id].ask);
export const worked = (bk, sid, qid) => workPages(bk, sid, qid).some(i => ownWriting(bk.pages[i]) || ((bk.sheets || {})[bk.pids[i]] || []).some(s => ownWriting(s.page)));
/* how a question stands: 'new', 'part' (begun or put off), 'done', and once marked 'right', 'wrong', 'unsure' */
export function stateOf(bk, sid, q) { if (q.st === 2) return q.mk ? { r: 'right', w: 'wrong', u: 'unsure' }[q.mk] : 'done'; return q.st === 1 || worked(bk, sid, q.id) ? 'part' : 'new'; }
export function tally(bk, sid) { const set = bk.sets[sid], o = { all: set.qs.length, new: 0, part: 0, done: 0, right: 0, wrong: 0, unsure: 0 }; for (const q of set.qs) o[stateOf(bk, sid, q)]++; o.finished = o.done + o.right + o.wrong + o.unsure; o.score = set.qs.filter(q => q.first === 'r').length; o.fixed = set.qs.filter(q => q.first === 'w' && q.mk === 'r' && q.st === 2).length; return o; }

/* ---------- his working seen in the list, under its question ---------- */
/* one note as it is copied there: new ids, nothing in it can be changed there, and its numbering is a list of its own */
export function copyNote(b, id, next, lists) {
  const cl = n => { const o = { ...n, id: 'n' + next() }; for (const s of slotNames(n)) o[s] = n[s].map(cl); return o; }, { from, legacy, ...rest } = b;
  const o = { ...rest, id, row: b.row.map(cl), ask: true }; if (b.num) o.num = { ...b.num, list: lists[b.num.list] = lists[b.num.list] || 'Lw' + next() }; return o;
}
/* pages: for each page of solving its notes [{ b, t, b1 }] (the note, and how high and low its ink reaches). They are put from line y on as he
   wrote them, but the lines he left empty close up to one: → { put: [{ b, y }], end: the first free line after } */
export function gather(pages, y) {
  const put = []; let cur = y; const up = v => TOP + Math.floor((v + 12 - TOP) / ROW) * ROW, down = v => TOP + Math.ceil((v - 12 - TOP) / ROW) * ROW;
  for (const notes of pages) {
    const l = notes.map(n => { const a = up(n.t); return { b: n.b, a, z: Math.max(a + ROW, down(n.b1)) }; }).sort((p, q) => p.a - q.a || p.b.y - q.b.y || p.b.x - q.b.x); if (!l.length) continue;
    let by = cur - l[0].a, low = l[0].a; for (const n of l) { const gap = n.a - low; if (gap > ROW) by -= gap - ROW; put.push({ b: n.b, y: n.b.y + by }); low = Math.max(low, n.z); } cur = low + by;
  }
  return { put, end: cur };
}

/* where a turn of the page goes: { to }, { to, add } when a page is to be made there, or null. Solving, only that question's pages turn (the
   other questions are away); elsewhere the solving pages are passed over */
export function step(bk, i, d, used) {
  const h = here(bk, i);
  if (h && h.kind === 'work') { const l = workPages(bk, h.sid, h.q.id), at = l.indexOf(i) + d; if (at < 0) return null; if (at < l.length) return { to: l[at] }; return ownWriting(bk.pages[i]) && l.length < SOLVE_PAGES ? { to: i + 1, add: 'work' } : null; }
  let to = i + d; while (to >= 0 && to < bk.pages.length && (here(bk, to) || {}).kind === 'work') to += d; if (to < 0) return null; if (to < bk.pages.length) return { to };
  return used ? { to, add: 'page' } : null;
}
/* where a question's first page goes: after the pages of the questions before it, or after the list */
export function placeFor(bk, sid, qid) { const set = bk.sets[sid]; let at = Math.max(-1, ...listPages(bk, sid)); for (const q of set.qs) { if (q.id === qid) break; at = Math.max(at, ...workPages(bk, sid, q.id)); } return at + 1; }
