/* What Amani does at the board (Classroom, step 4 of docs/plan-school-classroom.md; tied to her words since 0.26.0). A lesson for the board is data,
   never code:
     { part id: [board, ...] }     board = { t: title, s: [step, ...] }     step = [what she says, act, act, ...]
   What she says is written as it is said: words only, no figures and no signs ("x squared plus six x"). It may begin with how it is said,
   '[warm, sure of herself] ...', and <laugh> stands where she laughs. {piece|words} ties the pen to words: while she says the words, that piece is
   written. The marks of a step use up its acts in order: a line is written piece by piece; {|words} is the rest of the line, or the whole act.
   {#|words} is the title of the board, once, in its first step.
   Acts that put something on the page:
     ['w', line, colour]     a line of maths, under the last one                   ['t', words, colour]   the same, in plain words
     ['k', line, colour]     rough work: small, at the side of the last thing      ['f', figure]          a place for a figure; nothing is seen yet
     ['g', graph]            graph paper, as in engine/lessons.js                  ['d', '#part #part']   parts of the last figure or graph are drawn
   Acts on what is there:
     ['p' | 'o' | 'u' | 'v' | 'x' | 's', what, colour, line]   point, ring, underline, tick, cross out, slide along
   What: a piece of the last line that has it ('b^2-4ac'; 'x^2+[6x]' is the 6x of x^2+6x), of the line named when there is one; or '#part'.
   A figure is { w, h, parts: { name: part } }, at most 326 wide; a part is { l: [[x, y], ...], close, c, fill, thin, thick, dash } a line (thin: a faint one, as of a grid; thick: a ray on a number line; dash: a broken one), or { t: words, at: [x, y], size, c }
   words from the left end of their baseline, or { way: [[x, y], [x, y]] } a way to point at or slide along, never seen. The parts of a graph: #axes (its paper, drawn
   by 'g'), #c1 #c2 #c3 its curves, #dots all its points, #dot1 ... one of them.
   What a step leans on, for whoever has forgotten it (engine/basics.js; not tied to her words, and no part of what was recorded):
     ['?', 'basic.signs.3', what, line]   she asks "you understand this, right?": the button "No, explain why" and a small mark at what is meant
     ['i', 'basic.signs.3', what, line]   the small mark alone. At most three of them in a step; without "what" it stands at the last line.
   Colours: 'v' violet, 'm' mint, 'p' peach; one colour keeps its meaning through a lesson. Anything else is refused (faults). */
import { nodes } from './formulas.js';
import { mathify } from './mathify.js';
import { revision } from './basics.js';
import { wrong } from './scenes.js';

const LIST = { quad: () => import('./boardquad.js').then(m => m.BOARDS), basic: () => import('./boardbasic.js').then(m => m.BOARDS) };
export const hasBoards = id => Object.hasOwn(LIST, id);
/* parts that are only read as yet: her voice is recorded last, when their words are approved (docs/spec/topic-standard.md) */
export const UNSAID = { quad: [] };
export const hasBoard = (id, part) => hasBoards(id) && !(part && (UNSAID[id] || []).includes(part));
export const boardsFor = id => LIST[id]();

export const COLOURS = ['', 'v', 'm', 'p'];
const LINES = ['w', 't', 'k'], ON = ['p', 'o', 'u', 'v', 'x', 's'];
export const isAsk = a => a[0] === '?' || a[0] === 'i';
export const isLine = a => LINES.includes(a[0]);
/* words are written as words: no x² made of them */
export const wordNodes = t => [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'text' }));
export const lineNodes = a => (a[0] === 't' ? wordNodes(a[1]) : nodes(a[1]));

/* the characters of a line in the order they are written: brackets count, roots and fraction lines do not */
export function flat(row) {
  let s = '';
  for (const n of row || []) {
    if (n.type === 'char') s += n.v === '-' ? '−' : n.v;
    else if (n.type === 'space') continue;
    if (n.type === 'paren') s += n.open;
    for (const k of ['index', 'whole', 'num', 'den', 'rad', 'body']) if (n[k]) s += flat(n[k]);
    if (n.type === 'paren') s += n.close;
    for (const k of ['sub', 'sup']) if (n[k]) s += flat(n[k]);
  }
  return s.replace(/\s/g, '');
}
/* a piece as it is asked for, in the same form: 'b^2-4ac' → 'b2−4ac'; half a bracket is read by its signs alone */
export const piece = (t, words) => { const m = !words && mathify(t); return m ? flat(m) : flat(wordNodes(words ? t : t.replace(/[\^√]/g, ''))); };
/* where a piece stands in a line: 'x^2+[6x]' → { t: 'x2+6x', at: 3, n: 2 } */
export function target(what, words) {
  const m = /^(.*)\[(.+)\](.*)$/.exec(what); if (!m) { const t = piece(what, words); return { t, at: 0, n: t.length }; }
  const a = piece(m[1], words), b = piece(m[2], words); return { t: a + b + piece(m[3], words), at: a.length, n: b.length };
}

/* a step's words taken apart: how it is said, the words under the board, each word, and the marks with the first and last word of each */
export function parse(text) {
  const m = /^\[([^\]]*)\]\s*/.exec(text), words = [], marks = [], laughs = []; let say = '';
  for (const x of (m ? text.slice(m[0].length) : text).matchAll(/\{([^{|}]*)\|([^{|}]*)\}|<laugh>|([^{}<>]+)/g)) {
    if (x[0] === '<laugh>') { laughs.push(words.length); continue; }
    const t = x[2] ?? x[3], ws = wordsOf(t); say += t; if (x[1] !== undefined) marks.push({ piece: x[1], from: words.length, to: words.length + ws.length - 1 }); words.push(...ws);
  }
  return { style: m ? m[1] : '', say: say.replace(/\s+/g, ' ').trim(), words, marks, laughs };
}
/* words as a listener would write them, so that the two can be laid side by side: 120 → one hundred twenty */
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
export const inWords = n => (n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '') : n < 1000 ? ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + inWords(n % 100) : '') : n < 1e6 ? inWords(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? (n % 1000 < 100 ? ' and ' : ' ') + inWords(n % 1000) : '') : String(n));
export const wordsOf = t => String(t).toLowerCase().replace(/(\d),(\d{3})/g, '$1$2').replace(/(\d+)\.(\d+)/g, (_, a, b) => `${inWords(+a)} point ${[...b].map(d => ONES[+d]).join(' ')}`).replace(/\d+/g, n => ' ' + inWords(+n) + ' ').replace(/['’]/g, '').replace(/[^a-z]+/g, ' ').trim().split(' ').filter(Boolean);

/* the marks of a board in order, each tied to its act → { step, act, from, to: characters of a line, i, j: words of the step }; act -1 is the title */
export function bind(board) {
  const out = [], bad = [];
  board.s.forEach((s, k) => {
    const p = parse(s[0]), acts = s.slice(1); let a = 0, at = 0;
    const skip = () => { while (acts[a] && (acts[a][0] === 'f' || isAsk(acts[a]))) a++; }; skip();
    for (const m of p.marks) {
      const put = (act, from, to) => out.push({ step: k, act, from, to, i: m.from, j: m.to });
      if (m.to < m.from) { bad.push([k, `no words are tied to ${m.piece || 'an act'}`]); continue; }
      if (m.piece === '#') { if (k || out.length) bad.push([k, 'the title comes first']); put(-1, 0, Infinity); continue; }
      const it = acts[a]; if (!it) { bad.push([k, `no act is left for "${m.piece}"`]); continue; }
      if (!isLine(it)) { if (m.piece) bad.push([k, `"${m.piece}" is not a piece of ${JSON.stringify(it).slice(0, 60)}`]); put(a, 0, Infinity); a++; skip(); continue; }
      const all = flat(lineNodes(it)), t = m.piece ? piece(m.piece, it[0] === 't') : all.slice(at);
      if (all.slice(at, at + t.length) !== t || !t) { bad.push([k, `"${m.piece}" is not what comes next in ${it[1]}`]); continue; }
      put(a, at, at + t.length); at += t.length; if (at === all.length) { a++; at = 0; skip(); }
    }
    if (at || a < acts.length) bad.push([k, `not tied to any words: ${JSON.stringify(acts[a]).slice(0, 80)}${at ? ' (its end)' : ''}`]);
  });
  if (!out.length || out[0].act !== -1) bad.push([0, 'the title is not written: {#|its words} comes first']);
  return { marks: out, bad };
}

/* how long it takes to say something, in seconds, when there is no recording */
export const spoken = t => { const p = parse(t); return p.words.length ? 0.5 + p.words.length / 2.6 + (p.say.match(/[.,:;?!]/g) || []).length * 0.22 : 0; };
export const lasts = boards => boards.reduce((a, b) => a + b.s.reduce((c, s) => c + spoken(s[0]) + 0.3, 1.2), 0);
/* the words of a part and their marks, as one number: a recording belongs to the words it was made from */
export function sign(boards) { let h = 2166136261; for (const c of JSON.stringify(boards.map(b => ({ ...b, s: b.s.map(s => s.filter(a => typeof a === 'string' || !isAsk(a))) })))) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

/* Things shown on a board while she talks (the demonstration table). They are laid over a finished class and are no part of its words or of its sign, so
   nothing is recorded again. A show is { b: board, from, to: seconds of the recording in which it is seen, h: its height, say: what is seen, for a screen
   reader } and either a film:   y, at: the second in which it begins, len: how long, still: the second of it that says it all (for a phone without
   motion), film: a WebM with a see-through ground, in base64
   or a scene worked out live:   live, data, acts (engine/scenes.js; its seconds are the recording's). It stands where the board keeps a place for it: a
   figure with a part named 'scene', ['f', stand(h)]. Anything that is not in order is left out: the class is whole without it. */
const FILM = /^GkXfo[A-Za-z0-9+/]{100,}={0,2}$/;      /* how every WebM begins */
export const stand = (h = 232) => ({ w: 326, h, parts: { scene: { way: [[0, 0], [326, h]] } } });
export const standsOn = board => { for (const s of board.s) for (const a of s.slice(1)) if (a[0] === 'f' && a[1]?.parts?.scene?.way) return a[1]; return null; };
export const goodShow = (s, boards, take) => {
  const n = v => typeof v === 'number' && Number.isFinite(v) && v >= 0; if (!s || ![s.b, s.from, s.to, s.h].every(n) || !Number.isInteger(s.b) || !boards[s.b]) return false; const t = take.boards[s.b].t, end = take.boards[s.b + 1]?.t ?? take.end;
  if (s.from < t || s.to > end || s.from + 0.5 >= s.to || s.h < 40 || s.h > 400 || typeof s.say !== 'string' || s.say.length >= 200) return false;
  if (s.live !== undefined) return !wrong(s) && !!standsOn(boards[s.b]);
  return [s.y, s.at, s.len, s.still].every(n) && s.at >= s.from - 5 && s.len > 0 && s.len < 90 && s.still <= s.len && s.y <= 700 && typeof s.film === 'string' && FILM.test(s.film);
};
export const showsOf = c => (Array.isArray(c?.show) ? c.show.slice(0, 8).filter(s => goodShow(s, c.boards, c.take)).map(({ b, from, to, at, len, still, y, h, say, film, live, data, acts }) => (live ? { b, from, to, h, say, live, data, acts } : { b, from, to, at, len, still, y, h, say, film })) : []);

/* what is wrong with a lesson for the board: [] when nothing is. A lesson made by an AI must pass this before it is shown. */
export function faults(boards) {
  const bad = [], str = (v, n = 200) => typeof v === 'string' && !!v.trim() && v.length <= n, num = v => typeof v === 'number' && Number.isFinite(v), nums = (l, n) => Array.isArray(l) && l.length === n && l.every(num), dots = l => Array.isArray(l) && l.length > 1 && l.length <= 60 && l.every(p => nums(p, 2) && p.every(v => Math.abs(v) < 1000));
  if (!Array.isArray(boards) || !boards.length || boards.length > 18) return ['no boards'];
  boards.forEach((b, i) => {
    const say = t => bad.push(`board ${i + 1}: ${t}`);
    if (!b || !str(b.t, 40) || !Array.isArray(b.s) || !b.s.length || b.s.length > 40) return say('not a board');
    const lines = [], parts = new Set(); let whole = true;
    b.s.forEach((s, k) => {
      if (!Array.isArray(s) || !str(s[0], 600) || !parse(s[0]).words.length) { whole = false; return say(`step ${k + 1} says nothing`); }
      const p = parse(s[0]); if (/[\d$^*=+×÷²³√±−/%_\\]|--/.test(p.say)) say(`step ${k + 1} has a sign or a figure in what is said: ${p.say}`); if (/[{}<>|]/.test(p.say) || (s[0].match(/\{/g) || []).length !== p.marks.length) say(`step ${k + 1}: a mark is not closed`);
      for (const a of s.slice(1)) {
        const no = why => { whole = false; say(`step ${k + 1}, ${JSON.stringify(a).slice(0, 80)}: ${why}`); };
        if (!Array.isArray(a)) { no('not an act'); continue; }
        const ink = c => COLOURS.includes(c || '');
        if (isLine(a)) { if (!str(a[1], 80)) no('no line'); else if (!ink(a[2])) no('no such colour'); else lines.push({ t: flat(lineNodes(a)), src: a[1], w: a[0] === 't' }); }
        else if (ON.includes(a[0])) {
          if (!str(a[1], 60)) no('nothing named'); else if (!ink(a[2])) no('no such colour');
          else if (a[1][0] === '#') { if (!parts.has(a[1].slice(1))) no('no such part'); }
          else { const l = a[3] === undefined ? lines : lines.filter(x => x.src === a[3]); if (!l.some(x => { const q = target(a[1], x.w); return q.n && x.t.includes(q.t); })) no('not on the board'); }
        }
        else if (isAsk(a)) {
          if (!revision(a[1])) no('no such revision'); else if (s.slice(1).filter(x => Array.isArray(x) && isAsk(x)).length > 3) no('too many in one step');
          else if (a[2] === undefined ? !lines.length : !str(a[2], 60) || !(a[3] === undefined ? lines : lines.filter(x => x.src === a[3])).some(x => { const q = target(a[2], x.w); return q.n && x.t.includes(q.t); })) no('not on the board');
        }
        else if (a[0] === 'd') { if (!str(a[1], 1200) || !a[1].split(' ').every(n => n[0] === '#' && parts.has(n.slice(1)))) no('no such part'); }
        else if (a[0] === 'f') {
          const f = a[1]; if (!f || !num(f.w) || !num(f.h) || f.w > 326 || f.h > 400 || f.w <= 0 || f.h <= 0 || !f.parts || typeof f.parts !== 'object') { no('not a figure'); continue; }
          parts.clear(); for (const [n, q] of Object.entries(f.parts)) { if (!/^[a-z][a-z0-9]{0,11}$/i.test(n) || !q || !ink(q.c) || !(dots(q.l) || (str(q.t, 24) && nums(q.at, 2) && (q.size === undefined || (num(q.size) && q.size >= 14 && q.size <= 34))) || (dots(q.way) && q.way.length === 2))) no(`its part ${n} is not one`); parts.add(n); }
        }
        else if (a[0] === 'g') {
          const g = a[1]; if (!g || !Array.isArray(g.c) || !g.c.length || g.c.length > 3 || !g.c.every(c => nums(c, 3)) || !nums(g.x, 2) || !Array.isArray(g.ax) || g.ax.length !== 2 || !g.ax.every(x => nums(x, 3) && x[2] > 0 && x[1] > x[0] && (x[1] - x[0]) / x[2] <= 40) || !str(g.say, 400) || !(g.dots === undefined || nums(g.dots, g.dots.length))) { no('not a graph'); continue; }
          parts.clear(); ['axes', 'xaxis', ...g.c.map((_, n) => 'c' + (n + 1)), ...(g.dots ? ['dots', ...g.dots.map((_, n) => 'dot' + (n + 1))] : [])].forEach(n => parts.add(n));
        }
        else no('no such act');
      }
    });
    if (whole) for (const [k, t] of bind(b).bad) say(`step ${k + 1}: ${t}`);
  });
  return bad;
}
