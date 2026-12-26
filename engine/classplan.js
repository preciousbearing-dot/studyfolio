/* A class at the board made out of a part of a downloaded lesson (LSN-03, 0.35.0). Everything that is written on the board, and every line that is read
   out, comes from the lesson, which was checked before it was given out; an AI writes only what Amani says around it, and its words pass `check`. Where
   they do not, the lesson's own reason is said instead, so that a class is never held up by a model and never says something nobody checked.
     beats(part)            → [{ k: kind, t: board title it opens, ... }] the steps of the class in order
     prompt(topic, part, beats) → { system, user, shape } what the model is asked       check(beats, answer) → what is wrong, by step
     build(beats, talk)     → boards, in the form of engine/boards.js                    turns(boards)       → what the voice is given
   Pure: no screen, no network (src/js/maker.js has those). */
import { aloud, saidWith } from './speak.js';
import { faults, flat, inWords, lineNodes, parse } from './boards.js';
import { picture } from './pictures.js';

/* her voice: the words the first voice was designed with (his Voice 1), and how she speaks in every sentence. Both as in tools/voice. */
export const VOICE = { id: 'voice_6puqmf9s42fm', model: 'gemini-3.8-flash-tts', design: 'A 20 year old Nigerian university student, female, young, sweet, clear and light voice with a natural smile in it. Educated, well-spoken Nigerian English, sound grammar and crisp diction, with a gentle but unmistakable Nigerian accent and West African melody. Soft-spoken and caring like a best friend sitting beside you. She knows the subject fully and is sure of herself; she explains with quiet excitement, never like a teacher or a presenter.' };
export const BASE = 'a 20 year old bestie studying beside her friend; knows this fully, confident, sweet, smiling; ';

const rowOf = l => lineNodes(['w', l]);

/* ---------- words ---------- */
/* what is said is written in words: 3.5 → three point five */
const words = t => String(t).replace(/(\d)(?=\p{L})/gu, '$1 ').replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/(\d+)\.(\d+)/g, (_, a, b) => `${inWords(+a)} point ${[...b].map(d => inWords(+d)).join(' ')}`).replace(/\d+/g, n => (n.length > 6 ? [...n].map(d => inWords(+d)).join(' ') : inWords(+n))).replace(/_/g, ' ');
const smooth = t => t.replace(/[*{}<>|_^$~`"“”[\]]/g, '').replace(/\s*[—–]\s*/g, ', ').replace(/[()]/g, ' ').replace(/\s*[-−]\s*/g, m => (m.length > 1 ? ' minus ' : ' ')).replace(/[^\p{L}\p{M}'’.,:;?!\s]/gu, ' ').replace(/\s+/g, ' ').replace(/ ([.,:;?!])/g, '$1').replace(/([.,:;?!])(?:\s*,)+/g, '$1').trim();
/* the letter a of the maths is written large, so that the voice does not read it as a word */
const letter = m => m.replace(/\ba\b(?! (half|quarter))/g, 'A');
const capital = t => t.replace(/(^|[.!?] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
export const spoken = t => capital(smooth(words(saidWith(String(t).replace(/\*\*/g, ''), letter))));
export const lineSaid = l => smooth(words(letter(aloud(l))));
const count = t => (t ? t.split(/\s+/).length : 0);
/* whole sentences of a text, at most n words of them */
const upTo = (t, n) => { const l = t.match(/[^.!?]+[.!?]*/g) || [t]; let out = ''; for (const s of l) { if (out && count(out + s) > n) break; out += s; } return count(out) > n * 1.6 ? out.split(' ').slice(0, n).join(' ') + '.' : out.trim(); };

/* ---------- a line, taken apart where a voice takes a breath: "x^2+3x=40" → x^2 | +3x | =40 ---------- */
export function chunks(line) {
  const out = []; let deep = 0, cur = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i], before = cur.trim();
    if (!deep && before && !/[\^√/(×÷=<>≤≥≠≈±+−∝-]$/.test(before) && (/[=<>≤≥≠≈≡∝+−±-]/.test(c) || (/[×÷]/.test(c) && before.length > 9) || /^ (or|and) /.test(line.slice(i, i + 5)))) { out.push(before); cur = ''; }
    if (c === '(' || c === '[' || c === '{') deep++; if (c === ')' || c === ']' || c === '}') deep--;
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
/* the same line with its words tied to its pieces */
export function tied(line) {
  const whole = `{|${lineSaid(line)}}`; if (/[{}|[\]]/.test(line) ) return whole;
  const l = chunks(line), all = flat(rowOf(line)); let at = 0;
  for (const p of l) { const f = flat(rowOf(p)); if (!f || all.slice(at, at + f.length) !== f || !lineSaid(p)) return whole; at += f.length; }
  if (at !== all.length) return whole;
  return l.map(p => `{${p}|${lineSaid(p)}}`).join(', ').replace(/, (?=\{(or|and) )/g, ' ');
}

/* ---------- what can stand on the board ---------- */
const LONGEST = 46;
/* signs her pen knows (inkdata.js) are asked of the board itself before a class is recorded; here only what can be laid out in a line */
const fits = l => l.length <= LONGEST && !/[{}|]|\u0304|[₀-₉]/.test(l) && !!lineSaid(l) && flat(rowOf(l)).length > 0;
const only = t => { const m = /^\s*\$([^$]+)\$\s*\.?\s*$/.exec(t); return m && m[1].trim(); };
const short = t => { const p = String(t).replace(/[$*]/g, '').replace(/\.$/, '').trim(); return p.length <= 30 && !/[{}<>|^_√/]/.test(p) ? p : ''; };

/* a picture of the lesson as a figure of the board: its lines, then its words, drawn in three strokes of the pen */
export function figure(pic) {
  const r = pic && pic.data ? picture(pic.type, pic.data) : { why: 1 }; if (r.why || r.tight?.length) return null;
  const [bx, by, bw, bh] = r.box, z = Math.min(1, 318 / bw, 300 / bh), X = v => +((v - bx) * z).toFixed(1), Y = v => +((v - by) * z).toFixed(1), parts = {}, group = { main: [], thin: [], word: [] }; let n = 0;
  for (const i of r.items) {
    const name = 'q' + n++; if (n > 130) return null;
    if (i[0] === 'path') {
      const runs = i[1].match(/M[^M]*/g) || [], fine = /thin|grid|net|dash/.test(i[2] || '');
      for (const [k, s] of runs.entries()) { let l = [...s.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(m => [X(+m[1]), Y(+m[2])]); if (/[ACQ]/i.test(s.slice(1))) return null; if (l.length > 60) { const e = (l.length - 1) / 59; l = Array.from({ length: 60 }, (_, j) => l[Math.round(j * e)]); } if (l.length < 2) continue; const id = name + (k ? 'x' + k : ''); parts[id] = { l, ...(/Z\s*$/.test(s) ? { close: true } : {}), ...(/\bc0\b/.test(i[2] || '') ? { c: 'v' } : {}) }; group[fine ? 'thin' : 'main'].push(id); }
    } else if (i[0] === 'dot') { const x = X(i[1]), y = Y(i[2]); parts[name] = { l: [[x - 1, y], [x + 1, y + 1], [x, y - 1], [x - 1, y]], c: 'p' }; group.main.push(name); }
    else if (i[0] === 'text') { const t = String(i[3]).trim().replace(/ℰ/g, 'E').replace(/[²³⁴]/g, c => '^' + '²³⁴'.indexOf(c).toString().replace(/\d/, d => +d + 2)); if (!t || t.length > 24) { if (t) return null; continue; } const size = Math.max(14, Math.min(20, (i[6] || 13) * z * 1.15)), w = t.length * size * 0.5; parts[name] = { t, size: +size.toFixed(1), at: [Math.max(0, +(X(i[1]) - (i[4] === 'middle' ? w / 2 : i[4] === 'end' ? w : 0)).toFixed(1)), Y(i[2])], ...(/strong/.test(i[5] || '') ? { c: 'm' } : {}) }; group.word.push(name); }
    else return null;
  }
  const acts = [group.main, group.thin, group.word].filter(g => g.length).map(g => g.map(x => '#' + x).join(' ')).filter(t => t.length <= 1200);
  return acts.length ? { f: { w: 326, h: Math.ceil(bh * z) + 6, parts }, acts } : null;
}

/* ---------- the steps of a class ---------- */
const NEW = { ex: ['Let us try one', 'Another one', 'One more, a harder one'], slip: 'Careful here', ask: 'Your turn', key: 'Take this with you' };
export function beats(part, { most = 26 } = {}) {
  const out = [], add = b => out.push(b), B = part.b || [], ps = B.filter(b => b[0] === 'p'), exs = B.filter(b => b[0] === 'ex' && b[2].length > 1 && b[2].length <= 9 && b[2].every(l => fits(l[0])));
  const slip = B.find(b => b[0] === 'slip' && only(b[1]) && only(b[2]) && fits(only(b[1])) && fits(only(b[2]))), ask = B.find(b => b[0] === 'ask' && b[2].some(c => c[1])), key = B.find(b => b[0] === 'key');
  const title = part.t.length <= 34 ? part.t : part.t.slice(0, 34).replace(/\s+\S*$/, '');
  add({ k: 'open', title, from: [part.goal, ps[0]?.[1]].filter(Boolean).join(' ') });
  /* the ideas, in the lesson's order, up to the first example; pictures wherever they stand */
  let ex1 = B.findIndex(b => b[0] === 'ex'), pics = 0, lines = 0, talk = 0, first = true; if (ex1 < 0) ex1 = B.length;
  B.forEach((b, i) => {
    const early = i < ex1 || !exs.length;
    if (b[0] === 'p') { if (first) { first = false; return; } if (early && talk < 4) { talk++; add({ k: 'talk', from: b[1] }); } }
    else if (b[0] === 'list' && early && talk < 4) { talk++; add({ k: 'list', items: b[1].slice(0, 5), from: b[1].slice(0, 5).join(' ') }); }
    else if (b[0] === 'm' && lines < 6) { let was = ''; for (const l of b.slice(1)) { if (!fits(l) || lines++ > 5) continue; const c = chunks(l), left = c.findIndex(x => x[0] === '='), lhs = c.slice(0, left).join(''); add({ k: 'line', line: left > 0 && lhs === was ? c.slice(left).join('') : l, why: '' }); was = left > 0 ? lhs : ''; } }
    else if (b[0] === 'pic' && pics < 2) { const f = figure(b[1]); if (f) { pics++; add({ k: 'pic', f, from: b[1].say, board: true }); } }
    else if (b[0] === 'graph' && !pics) { const { say, ...g } = b[1]; pics++; add({ k: 'graph', g: { ...g, say }, from: say, board: true }); }
  });
  /* the examples: the first one, and as many more as there is room for, the longest last */
  const cost = e => e[2].length + 1; let room = most - out.length - (slip ? 3 : 0) - (ask ? 2 : 0) - 1; const take = [];
  for (const e of exs) { if (take.length >= 3) break; if (cost(e) <= room || !take.length) { take.push(e); room -= cost(e); } }
  take.forEach((e, n) => {
    const q = e[1].split(/(\$[^$]*\$)/), i = q.findIndex(s => s[0] === '$' && flat(rowOf(s.slice(1, -1))) === flat(rowOf(e[2][0][0]))), held = i >= 0;
    add({ k: 'q', title: NEW.ex[n], question: e[1], line: held ? e[2][0][0] : '', from: e[1], ask: held ? [q.slice(0, i).join(''), q.slice(i + 1).join('')] : null });
    e[2].forEach(([l, why], j) => { if (j || !held) add({ k: 'line', line: l, why, last: j === e[2].length - 1 }); });
  });
  if (slip) { add({ k: 'wrong', title: NEW.slip, line: only(slip[1]), from: 'Many people write this. It is wrong.' }); add({ k: 'cross', line: only(slip[1]), from: slip[3] }); add({ k: 'right', line: only(slip[2]), why: slip[3] }); }
  if (ask) { const c = ask[2].find(x => x[1]), l = only(c[0]); add({ k: 'yours', title: NEW.ask, from: ask[1] }); add({ k: 'reply', line: l && fits(l) ? l : '', text: !l || !fits(l) ? short(c[0]) : '', said: c[0], from: c[2] }); }
  add({ k: 'end', title: NEW.key, from: key ? key[1] : part.goal });
  return out;
}

/* ---------- what the model is asked ---------- */
const SHOW = {
  open: 'She greets her friend and opens the topic: what it is, and why it is worth knowing. The board title is spoken for her afterwards, do not say it.', talk: 'She explains this idea in her own words, nothing left out that matters, nothing added.', list: 'She goes through these, one after the other.',
  line: 'BEFORE leads into the line: why we do this now. AFTER is short, or empty: what to notice.', pic: 'BEFORE leads into a drawing. AFTER says what to see in it.', graph: 'BEFORE leads into a graph. AFTER says what to see in it.', q: 'BEFORE is one short sentence before the question, which the app reads out. AFTER is empty, or how she would start.',
  wrong: 'BEFORE: she shows a mistake many people make. AFTER: let the friend look for what is wrong, without telling.', cross: 'BEFORE: she crosses it out and says why it is wrong.', right: 'BEFORE leads into the right line. AFTER: how to remember it.', yours: 'BEFORE: she gives her friend a small question, which the app reads out. AFTER: she tells them to think first.', reply: 'BEFORE leads into the answer. AFTER: why it is so.', end: 'BEFORE: the one thing to remember, in her own words. AFTER: a warm goodbye that sends her friend to practise in the notebook.',
};
const SYSTEM = `You write what Amani says while she teaches at the board. She is a brilliant 20 year old Nigerian girl, studying beside her best friend, a secondary school student. She knows the topic fully and is sure of herself; she explains with quiet excitement, never like a teacher or a presenter. Soft-spoken, caring, playful now and then. Good English with sound grammar. She says "we" and "you", asks small questions, and makes the friend see WHY.

How the class works: her pen writes the lines on the board and the app itself reads them out. You write only what she says around them, for every numbered step: "before", "after", and "how" she says it.

Rules, every one of them:
1. Only what the step's facts say. Never a new example, a new number, a new formula or a new claim. The facts were checked; your own maths was not.
2. Never read a line or a question out yourself: the app does that between "before" and "after".
3. Words only: no digits, no signs, no brackets, no dashes, no quotation marks. A number is written as a word, and only if it stands in the step's facts.
4. Short sentences, as people speak. "before" and "after" at most twenty words each beside a line; for the steps marked talk, up to fifty words in "before".
5. At most three light Nigerian touches in the whole class (such as "abi?" or a soft "o" at the end). No proverbs, no food, no religion, no "my dear". She may call her friend "bestie" once or twice.
6. Do not begin two steps with the same words. Do not praise every line. No "Great job".
7. "how": three to eight words on the feeling, for the voice, like: "clear, saying it as she writes it", "lowering her voice, a small secret", "pointing, a pattern", "checking on her friend, warm", "delighted, a surprise". It changes from step to step as the class does.
8. <laugh> may stand at one or two places in the whole class, where she would really laugh.

This is how she sounds (another class, only for the tone):
[bright, glad to see her friend] Hey bestie! Come, sit down. Today we are starting something sweet.
[playful, sure of herself] The name sounds big, but the meaning is small.
[convincing, a small secret] See this small two on top? That is the whole secret.
[strategic, leading her friend] Do not rush to any formula. Let us draw it.
[checking on her friend, warm] You understand this, right? Whatever is outside must multiply everything inside.
[delighted, a surprise] And look at that! Our garden just turned into a quadratic equation. Nobody forced it.
[kind, no shame at all] If any of them feels far from you, do not worry. We will take it slowly.`;
export const SHAPE = { type: 'object', additionalProperties: false, required: ['steps'], properties: { steps: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'how', 'before', 'after'], properties: { n: { type: 'integer' }, how: { type: 'string' }, before: { type: 'string' }, after: { type: 'string' } } } } } };
const facts = b => [b.question || '', b.why || b.from || '', b.items ? '' : '', b.said || ''].filter(Boolean).join(' / ').replace(/\*\*/g, '').slice(0, 700);
export function prompt(topic, part, list) {
  const l = list.map((b, i) => `${i + 1}. [${['open', 'talk', 'list', 'end'].includes(b.k) ? 'talk' : b.k}] ${SHOW[b.k]}${b.line ? `\n   The pen writes: ${b.line}   (the app reads: ${lineSaid(b.line)})` : b.text ? `\n   The pen writes: ${b.text}` : ''}\n   Facts: ${facts(b) || 'follows from the line before it'}`);
  return { system: SYSTEM, user: `Topic: ${topic}. This class: ${part.t}. ${part.goal || ''}\n\nThe steps, in order:\n${l.join('\n')}\n\nAnswer with {"steps":[{"n":1,"how":"...","before":"...","after":"..."}]}, one entry for each of the ${list.length} steps.` };
}
/* another reader goes over what was written: is anything said that the facts do not say? */
export const REVIEW = { type: 'object', additionalProperties: false, required: ['wrong'], properties: { wrong: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'why'], properties: { n: { type: 'integer' }, why: { type: 'string' } } } } } };
export function review(list, talk) {
  return { system: 'You check what a tutor says while she teaches mathematics. For each step you get the facts and her words. Report a step only when her words say something false, give a wrong reason, or give away an answer the friend should find first. Warm, loose or playful wording is fine. Most classes have nothing wrong: then the list is empty.', user: list.map((b, i) => `${i + 1}. ${b.line ? `line: ${b.line}. ` : ''}Facts: ${facts(b) || 'follows from the line before it'}\n   She says: ${talk[i].before} [...] ${talk[i].after}`).join('\n') };
}

/* ---------- the model's words, looked at ---------- */
const NUMBER = new Set('zero three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million'.split(' '));
const BANNED = /\b(as an ai|language model|great job|my dear|god|allah|jesus|pray|sex|stupid|dumb|idiot|kill)\b/i;
const tidy = (t, at) => { const l = [...String(t ?? '').matchAll(/<laugh>/g)].length; return { laugh: l > 0, t: smooth(words(String(t ?? '').replace(/<[^>]*>/g, ' ').replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1'))) }; };
export function check(list, answer) {
  const bad = [], talk = list.map(() => null), got = Array.isArray(answer?.steps) ? answer.steps : []; let laughs = 0; const known = new Set(), starts = new Map();
  list.forEach((b, i) => {
    for (const w of `${spoken(facts(b))} ${b.line ? lineSaid(b.line) : ''}`.toLowerCase().split(/[^a-z]+/)) if (NUMBER.has(w)) known.add(w);
    const a = got.find(x => x && x.n === i + 1), no = why => bad.push([i, why]); if (!a) return no('is missing');
    const x = tidy(a.before), y = tidy(a.after), long = ['open', 'talk', 'list', 'end', 'cross', 'pic', 'graph'].includes(b.k), both = `${x.t} ${y.t}`;
    if (/[+=×÷^√]/.test(`${a.before} ${a.after}`)) return no('has a sign in it');
    if (!x.t && b.k !== 'line') return no('says nothing'); if (count(x.t) > (long ? 75 : 34) || count(y.t) > 40) return no('is too long'); if (BANNED.test(both)) return no('has words she does not use');
    const odd = both.toLowerCase().split(/[^a-z]+/).filter(w => NUMBER.has(w) && !known.has(w)); if (odd.length) return no(`brings in a number that is not in the facts: ${odd.join(', ')}`);
    /* the app reads the line: said twice, it sounds like a mistake */
    if (b.line) { const s = lineSaid(b.line).toLowerCase(); if (count(s) > 4 && both.toLowerCase().replace(/[,.]/g, '').includes(s.replace(/[,.]/g, ''))) return no('reads the line out, which the app does'); }
    const st = x.t.split(' ').slice(0, 3).join(' ').toLowerCase(); if (st.length > 6) starts.set(st, (starts.get(st) || 0) + 1); if (starts.get(st) > 2) return no(`is the third to begin with "${st}"`);
    const how = String(a.how || '').toLowerCase().replace(/[^a-z, ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 70); const l = (x.laugh || y.laugh) && laughs < 2; if (l) laughs++;
    talk[i] = { how, before: x.t, after: y.t, laugh: l ? (x.laugh ? 1 : 2) : 0 };
  });
  return { bad, talk };
}

/* ---------- the class ---------- */
const HOW = { open: 'bright, glad to see her friend', talk: 'easy, explaining it to a friend', list: 'easy, one after the other', line: 'clear, saying it as she writes it', pic: 'lively, drawing', graph: 'lively, drawing', q: 'warm, ready to work', wrong: 'lowering her voice, a small trap', cross: 'firm but kind', right: 'sure of herself, clear', yours: 'checking on her friend, warm', reply: 'pleased, quiet excitement', end: 'warm, landing it' };
/* what is said when no model's words are there: the lesson's own */
const PLAIN = { open: b => ['Hey bestie, come and sit down.', ''], q: () => ['Read this one with me.', ''], wrong: () => ['Now look at this. Many people write it.', 'Can you see what is wrong?'], yours: () => ['Now you.', 'Think about it first. Say your answer before I say mine.'], end: b => [spoken(b.from), 'Now open your notebook and try some yourself. You can do this.'] };
export const plainTalk = b => { const [x, y] = PLAIN[b.k] ? PLAIN[b.k](b) : ['open', 'talk', 'list', 'cross'].includes(b.k) ? [upTo(spoken(b.from), 45), ''] : b.k === 'pic' || b.k === 'graph' ? ['Let me draw it for you.', upTo(spoken(b.from), 40)] : b.k === 'reply' ? ['Got it? Look.', upTo(spoken(b.from), 35)] : b.k === 'right' ? ['It should be this.', ''] : [upTo(spoken(b.why || ''), 30), '']; return { how: HOW[b.k], before: x, after: y, laugh: 0 }; };
const stop = t => (t && !/[.!?:,]$/.test(t) ? t + '.' : t);
export function build(list, talk = []) {
  const boards = []; let cur = null, rows = 0;
  const open = (t, said) => { cur = { t, s: [] }; boards.push(cur); rows = 1; return `{#|${said || smooth(words(t.replace(/\$/g, '')))}}.`; };
  list.forEach((b, i) => {
    const w = talk[i] || plainTalk(b), how = `[${w.how || HOW[b.k]}] `, L1 = w.laugh === 1 ? '<laugh> ' : '', L2 = w.laugh === 2 ? ' <laugh>' : ''; let pre = '', acts = [], mid = '';
    const high = { pic: 9, graph: 9, line: 1, q: 2 }[b.k] ?? 1; if (!b.title && cur && rows > 2 && rows + high > (high > 2 ? 11 : 12)) pre = open('Going on', 'Let us go on');
    if (b.k === 'open') { pre = ''; const t = open(b.title); cur.s.push([`${how}${L1}${stop(w.before)} ${t}${L2}${w.after ? ' ' + stop(w.after) : ''}`]); if (!talk[i]) cur.s.push([`[${HOW.talk}] ${upTo(spoken(b.from), 45)}`]); return; }
    if (b.title) pre = open(b.title);
    if (b.k === 'q') { mid = b.line ? `${spoken(b.ask[0])} ${tied(b.line)}${/\w/.test(b.ask[1]) ? ' ' + spoken(b.ask[1]) : '.'}` : spoken(b.question); if (b.line) acts = [['w', b.line]]; }
    else if (b.k === 'line') { mid = tied(b.line) + '.'; acts = [['w', b.line, ...(b.last ? ['m'] : [])]]; }
    else if (b.k === 'wrong') { mid = tied(b.line) + '.'; acts = [['w', b.line, 'p']]; }
    else if (b.k === 'right') { mid = tied(b.line) + '.'; acts = [['w', b.line, 'm']]; }
    else if (b.k === 'yours') mid = spoken(b.from);
    else if (b.k === 'reply') { mid = b.line ? tied(b.line) + '.' : b.text ? `{|${spoken(b.text)}}.` : stop(upTo(spoken(b.said), 30)); if (b.line) acts = [['w', b.line, 'm']]; else if (b.text) acts = [['t', b.text, 'm']]; }
    else if (b.k === 'cross') { const f = stop(w.before).split(/(?<=[.!?]) /), n = f[0].split(' '); mid = `{|${n.slice(0, 5).join(' ').replace(/[.!?,]$/, '')}}${n.length > 5 ? ' ' + n.slice(5).join(' ') : '.'} ${f.slice(1).join(' ')}`; acts = [['x', b.line, 'p', b.line]]; w.before = w === talk[i] ? w.before : w.before; cur.s.push([`${how}${L1}${pre}${mid}${L2} ${stop(w.after)}`, ...acts]); rows += 0; return; }
    else if (b.k === 'pic') { const say = ['Look', 'like this', 'and here']; mid = b.f.acts.map((_, j) => `{|${say[j]}}`).join(', ') + '.'; acts = [['f', b.f.f], ...b.f.acts.map(a => ['d', a])]; }
    else if (b.k === 'graph') { mid = '{|Here is the graph paper}, {|and here is the curve}.'; acts = [['g', b.g], ['d', '#c1']]; }
    rows += high;
    /* a board that opens says its name first; then she goes on */
    cur.s.push([`${how}${pre ? pre + ' ' : ''}${L1}${stop(w.before)} ${mid} ${stop(w.after)}${L2}`.replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').replace(/\.\.+/g, '.').trim(), ...acts]);
  });
  return boards;
}
/* a class that can be played, or the reason why not. A figure or a line the board refuses is a fault of ours, not of his lesson: the step is left out. */
export function make(part, talk, opt) {
  let list = beats(part, opt), t = talk ? talk.slice() : [];
  for (let n = 0; n < 12; n++) {
    const boards = build(list, t), bad = faults(boards); if (!bad.length) return { boards, list, talk: t };
    const i = list.findIndex((b, k) => !['open', 'end'].includes(b.k) && faults(build([list[0], ...(b.k === 'cross' ? [list[k - 1]] : []), b], [t[0], ...(b.k === 'cross' ? [t[k - 1]] : []), t[k]])).length);
    if (i < 0) return { why: bad };
    if (t[i]) t[i] = null; else { const gone = ['wrong', 'cross', 'right'].includes(list[i].k) ? ['wrong', 'cross', 'right'] : ['yours', 'reply'].includes(list[i].k) ? ['yours', 'reply'] : null, keep = gone ? list.map(b => !gone.includes(b.k)) : list.map((_, k) => k !== i); list = list.filter((_, k) => keep[k]); t = t.filter((_, k) => keep[k]); }
  }
  return { why: ['no class came of it'] };
}
/* what the voice is given, sentence by sentence */
export const turns = boards => boards.flatMap(b => b.s.map(s => { const p = parse(s[0]); return { style: p.style, words: p.words, laughs: p.laughs, text: s[0].replace(/^\[[^\]]*\]\s*/, '').replace(/\{[^{|}]*\|([^{|}]*)\}/g, '$1').replace(/\s+/g, ' ').trim() }; }));
export const speech = (list, voice) => ({ model: VOICE.model, input: [{ type: 'user_input', content: list.map(t => ({ type: 'text', text: t.text + ' <short pause>', annotations: [{ type: 'speech_metadata', style: BASE + t.style }] })) }], response_format: { type: 'audio', mime_type: 'audio/l16', sample_rate: 24000 }, generation_config: { speech_config: [{ voice }] }, stream: true });
