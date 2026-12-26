/* A class at the board made out of a part of a downloaded lesson (LSN-03, 0.35.0). Everything that is written on the board, and every line that is read
   out, comes from the lesson, which was checked before it was given out; an AI writes only what Amani says around it, and its words pass `check`. Where
   they do not, the lesson's own reason is said instead, so that a class is never held up by a model and never says something nobody checked.
   Whatever she explains, the pen writes (0.37.0): every step has its notes, taken from the lesson's own words (notesOf), and each is tied to the words of
   her sentence that speak of it (placed). A class in which she talks and the board stays empty is a fault, and tests/engine/classplan.mjs looks for it.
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
const many = n => { const w = inWords(+n); return /y$/.test(w) ? w.slice(0, -1) + 'ies' : /x$/.test(w) ? w + 'es' : w + 's'; };
const words = t => String(t).replace(/\b(\d{1,6})s\b/g, (_, n) => many(n)).replace(/(\d)(?=\p{L})/gu, '$1 ').replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/(\d+)\.(\d+)/g, (_, a, b) => `${inWords(+a)} point ${[...b].map(d => inWords(+d)).join(' ')}`).replace(/\d+/g, n => (n.length > 6 ? [...n].map(d => inWords(+d)).join(' ') : inWords(+n))).replace(/_/g, ' ');
const smooth = t => t.replace(/[*{}<>|_^$~`"“”[\]]/g, '').replace(/\s*[—–]\s*/g, ', ').replace(/[()]/g, ' ').replace(/\s*[-−]\s*/g, m => (m.length > 1 ? ' minus ' : ' ')).replace(/[^\p{L}\p{M}'’.,:;?!\s]/gu, ' ').replace(/\s+/g, ' ').replace(/ ([.,:;?!])/g, '$1').replace(/([.,:;?!])(?:\s*,)+/g, '$1').trim();
/* the letter a of the maths is written large, so that the voice does not read it as a word */
const letter = m => m.replace(/\ba\b(?! (half|quarter))/g, 'A');
const capital = t => t.replace(/(^|[.!?] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
/* 2⁴ in the words of a lesson is two to the power four, not two; "..." after a comma is and so on */
const raised = t => String(t).split(/(\$[^$]*\$)/).map(p => (p[0] === '$' ? p : p.replace(/([A-Za-z\d]+)([⁰¹²³⁴-⁹⁻]+)/g, (m, a, b) => `$${a}^(${[...b].map(c => (c === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).join('')})$`))).join('');
export const spoken = t => capital(smooth(words(saidWith(raised(String(t).replace(/\*\*/g, '').replace(/,\s*(?:\.\.\.|…)/g, ', and so on')), letter))));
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

/* ---------- notes: what the pen writes while she explains ---------- */
export const PEN = new Set([...'0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.,:;?!\'"-_()[]{}/\\|@#$%&*^~`+=<>−×÷±∓≤≥≠≈≡≅∼∝∴∵⇒⇐⇔→←↔↑↓∞°∘·…′∠△∥⊥⊙∪∩∈∉⊂⊃⊆⊇∅∧∨¬∀∃∫∂∇∑√αβγδεζηθικλμνξπρστυφχψωΓΔΘΛΞΠΦΨΩℕℤℚℝ₦£€¢']);   /* the signs of inkdata.js; the test holds the two against each other */
const UP = '⁰¹²³⁴⁵⁶⁷⁸⁹', LOW = '₀₁₂₃₄₅₆₇₈₉', WIDE = 32;
const plainOf = t => String(t).replace(/\*\*/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[—–]/g, ',').replace(/\s+/g, ' ').trim();
/* a few words, or words with maths in them, as an act of the board; null when the pen has not got the signs. `say` is how it is read */
export function inkOf(t, colour = '') {
  const src = plainOf(t), hard = /[$^√_⁰¹²³⁴-₉]/.test(src); let line = src.replace(/\$/g, '').replace(/([_^])\{([^{}]*)\}/g, (_, a, b) => a + (b.trim().length > 1 ? `(${b.trim()})` : b.trim())); if (!line || /[{}|<>]/.test(line.replace(/[<>](?= ?[\d−-])/g, ''))) return null;
  line = line.replace(/[⁰¹²³⁴-⁹]+/g, m => { const d = [...m].map(c => UP.indexOf(c)).join(''); return '^' + d; }).replace(/[₀-₉]+/g, m => { const d = [...m].map(c => LOW.indexOf(c)).join(''); return '_' + (d.length > 1 ? `(${d})` : d); });
  const act = [hard ? 'w' : 't', line, ...(colour ? [colour] : [])], f = flat(lineNodes(act)); if (!f || line.length > 60 || [...f].some(c => !PEN.has(c))) return null;
  const say = spoken(src).replace(/[.!?]+$/, ''); return /\p{L}/u.test(say) ? { act, say, n: f.length } : null;
}
/* cut into lines of the board, never inside $maths$ */
export function wrap(t, wide = WIDE) {
  const words = plainOf(t).match(/(?:\$[^$]*\$|[^\s$])+/g) || [], out = []; let cur = '';
  for (const w of words) { if (cur && (cur + ' ' + w).replace(/\$/g, '').length > wide) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
  if (cur) out.push(cur);
  /* no single word alone on the last line */
  if (wide === WIDE && out.length > 1) for (let k = 14; k < WIDE; k++) { const l = wrap(t, k); if (l.length === out.length && l.every(x => x.replace(/\$/g, '').length <= WIDE)) return l; }
  return out;
}
/* a whole sentence on the board, line under line, or null when it is too long or has a sign she cannot write */
const written = (t, colour, most = 3) => { const l = wrap(t); if (!l.length || l.length > most) return null; const n = l.map(x => inkOf(x, colour)); return n.every(Boolean) ? n : null; };
const LEAD = /^(?:(?:and|so|that|but|then|because|here|now|also|in|where|which|while|for example|that is|the|a|an)\b,?\s*)+/i, EMPTY = new Set('a an the of to in is are it its and or so that this these those for as at on by with we you they be was has have not do does from into then than every each one'.split(' '));
const even = p => { let d = 0; for (const c of p) { if (c === '(') d++; else if (c === ')' && --d < 0) return false; } return !d; };
/* the short things in a text that are worth writing: what a word means, figures with what they count, maths, the bold words. In the order she says them. */
export function notesOf(text, most = 4, colour = '') {
  const t = String(text || ''), cand = []; let at = 0;
  const add = (src, score, pos, whole) => { let p = plainOf(src).replace(/^["'(,;:\s]+|["'),;:.!?\s]+$/g, ''); if (/^\$/.test(plainOf(src)) || /\$$/.test(plainOf(src).replace(/[.,;:!?]+$/, ''))) p = plainOf(src).replace(/[.,;:!?\s]+$/, '').replace(/^[,;:\s]+/, ''); if (!even(p)) { p = plainOf(src).replace(/[.,;:!?\s]+$/, ''); if (!even(p)) return; } if ((p.match(/\$/g) || []).length % 2) return; if (p.replace(/\$/g, '').length > WIDE || p.replace(/\$/g, '').length < 2) return; if (!whole) p = p.replace(/(?:\s+(?:on|and|at|of|the|is|are|a|an|or|with|by|to|in|for|from|would|not|so|as|that|give))+$/i, ''); if (/^[=≤≥<>]/.test(p) || /^(?:is|are|was|were)\b/.test(p) && !whole || /^[\d\s.,]+$/.test(p) || /[=+×÷−<>≤≥:]$/.test(p.replace(/\$/g, '').trim())) return; const n = inkOf(p, colour); if (n) cand.push({ ...n, src: p, len: 1, score: score - Math.max(0, p.length - 24) * 0.05, pos }); };
  /* a bold word by itself says little: the clause it stands in, when that fits on a line */
  for (const m of t.matchAll(/\*\*(.+?)\*\*/g)) { const a = Math.max(0, ...[...t.slice(0, m.index).matchAll(/[.,;:!?(]\s*/g)].map(x => x.index + x[0].length)), e = m.index + m[0].length, z = t.slice(e).search(/[.,;:!?)](?:\s|$)/), c = plainOf(t.slice(a, z < 0 ? t.length : e + z)).replace(LEAD, ''); if (m[1].split(' ').length < 4 && c.length > m[1].length && c.replace(/\$/g, '').length <= WIDE) add(c, 5, a); else add(m[1], 5, m.index); }
  for (const m of t.matchAll(/\$([^$]+)\$/g)) if (m[1].trim().length > 2) add(m[0], /[=^_√/]/.test(m[1]) ? 6 : 4, m.index);
  /* clause by clause; what stands in $...$ is never cut */
  const safe = t.replace(/(\d|\)|\b[a-z])!/g, '$1\uE004').replace(/\$[^$]*\$/g, m => m.replace(/[,.;:]/g, c => String.fromCharCode(0xE000 + ',.;:'.indexOf(c)))).replace(/(\d)( ?)([,.:])(?=\2\d)/g, (_, a, g, c) => a + g + String.fromCharCode(0xE000 + ',.;:'.indexOf(c))), back = x => x.replace(/[\uE000-\uE004]/g, c => ',.;:!'[c.charCodeAt(0) - 0xE000]);
  for (const c of safe.split(/(?<=[,.;:!?]\*{0,2})\s|\s(?=\()|\s(?=because\b|where\b|which\b|while\b|so that\b|and (?=the|a)\b)/)) {
    const pos = safe.indexOf(c, at); at = pos + 1; const raw = back(c).replace(/\*\*/g, ''), q = raw.replace(LEAD, '');
    const body = q.length > 2 ? q : raw, short = body.replace(/\$/g, '').length <= WIDE; if (!short) { for (const m of body.matchAll(/(?:₦\s?)?\d[\d,.]*\s?(?:%|°|[a-z]{2,12}(?![a-z])(?: [a-z]{3,10}(?![a-z]))?)?/g)) add(m[0], 2.6, pos + (m.index || 0)); const two = wrap(body.replace(/[.,;:!?\s]+$/, '')); if (two.length < 2) { const k = cand.length; two.forEach(x => add(x, 2.8, pos, true)); const l = cand.splice(k); if (l.length === two.length) cand.push({ ...l[0], lines: l, len: l.length, say: l.map(x => x.say).join(' '), score: 3 - l.length * 0.2 }); } continue; }
    if (/\b(means?|is|are|gives?|makes?|equals?)\b/.test(body) && /\d|\$|\*/.test(c)) add(body, 4.6, pos); else if (/\d|\$/.test(body)) add(body, 3.6, pos); else if (/\b(means?|is called|are called|is|are)\b/.test(body)) add(body, 3, pos); else if (body.split(' ').length > 1) add(body, 1.4, pos);
  }
  /* the best ones, none said twice, spread over the text */
  cand.sort((a, b) => b.score - a.score || a.pos - b.pos); const out = [], key = n => new Set(n.say.toLowerCase().split(/[^\p{L}]+/u).filter(w => w && !EMPTY.has(w)));
  const twice = c => { const k = key(c); return !k.size || out.some(o => { const q = key(o); let same = 0; for (const w of k) if (q.has(w)) same++; return same >= Math.min(k.size, q.size) * 0.8 || Math.abs(o.pos - c.pos) < 3; }); };
  let used = 0; for (const c of cand) if (c.score > 2.5 && used + c.len <= most && !twice(c)) { out.push(c); used += c.len; }
  /* and none of the text left without anything for the pen: the best that stands in the widest hole */
  for (let g = 0; g < 4 && most > 2; g++) { const p = [-40, ...out.map(o => o.pos).sort((a, b) => a - b), t.length]; let w = 0; for (let i = 1; i < p.length; i++) if (!w || p[i] - p[i - 1] > w[1] - w[0]) w = [p[i - 1], p[i]]; if (w[1] - w[0] < 190) break; const c = cand.find(x => x.pos > w[0] + 25 && x.pos < w[1] - 15 && !twice(x)); if (!c) break; out.push(c); }
  return out.sort((a, b) => a.pos - b.pos).flatMap(c => c.lines || [c]).map(({ act, say, src }) => ({ act, say, src }));
}
/* she talks more than she writes: the numbers, the expressions and the idea, never the sentence (his word, 26 December) */
const amount = t => Math.max(2, Math.min(4, Math.round(count(String(t || '')) / 17)));
/* a table of the lesson as a figure: the lines first, then row after row; [{ d: its parts, say }] is what is drawn with which words */
export function tableOf(b) {
  const head = b[1], rows = b[2]; if (!Array.isArray(head) || !Array.isArray(rows) || head.length < 2 || head.length > 7 || rows.length > 6 || rows.some(r => !Array.isArray(r) || r.length !== head.length)) return null;
  const all = [head, ...rows].map(r => r.map(c => inkOf(String(c)))), txt = all.map(r => r.map(c => (c ? c.act[1] : ''))); if (all.some((r, i) => r.some((c, j) => !c && String([head, ...rows][i][j]).trim()))) return null;
  const size = 16, len = t => t.replace(/[\^_()]/g, '').length * size * 0.56 + 12, w = head.map((_, j) => Math.max(26, ...txt.map(r => len(r[j])))), sum = w.reduce((a, c) => a + c, 0); if (sum > 326 || txt.flat().some(t => t.length > 24)) return null;
  const h = 30, H = h * all.length, parts = {}, X = [0]; for (const v of w) X.push(X.at(-1) + v); const rule = []; let n = 0; const line = (p, q) => { const k = 'r' + n++; parts[k] = { l: [p, q] }; rule.push(k); };
  line([0, h], [sum, h]); for (let j = 1; j < head.length; j++) line([+X[j].toFixed(1), 2], [+X[j].toFixed(1), H - 2]);
  const say = [], acts = all.map((r, i) => { const l = []; r.forEach((c, j) => { if (!c) return; const k = `c${i}x${j}`; parts[k] = { t: c.act[1], size, at: [+(X[j] + 6).toFixed(1), i * h + 21], ...(i ? {} : { c: 'v' }) }; l.push(k); }); say.push(r.filter(Boolean).map(c => c.say).join(', ')); return l.map(x => '#' + x).join(' '); });
  return { f: { w: Math.ceil(sum), h: H + 4, parts }, rule: rule.map(x => '#' + x).join(' '), rows: acts.map((d, i) => ({ d, say: say[i] })) };
}
/* where in her words a note belongs: the stretch that speaks of it, inside one sentence → [{ n: the note, i, j: first and last word }] in order, none over another.
   A note she does not speak of is written where the pen would rest the longest. `heard` is how many of them she really speaks of. */
export function placed(text, notes, idle = 0) {
  const sents = sentences(text), words = []; sents.forEach((s, k) => s.split(' ').filter(Boolean).forEach(w => words.push({ w: bare(w), k }))); const N = words.length, taken = new Array(N).fill(false), out = []; let heard = 0;
  const free = (i, j) => { for (let x = i; x <= j; x++) if (taken[x]) return false; return true; }, take = (n, i, j) => { for (let x = i; x <= j; x++) taken[x] = true; out.push({ n, i, j }); }; const left = [];
  for (const n of notes) {
    const want = n.say.split(' ').map(bare).filter(w => w && !EMPTY.has(w)), all = want.length ? want : n.say.split(' ').map(bare), set = new Set(all); let best = null;
    for (let i = 0; i < N; i++) { if (!set.has(words[i].w) || taken[i]) continue; const got = new Set(); for (let j = i; j < Math.min(N, i + all.length + 7) && words[j].k === words[i].k && !taken[j]; j++) if (set.has(words[j].w)) { got.add(words[j].w); const v = got.size / set.size - (j - i + 1 - got.size) * 0.03; if (!best || v > best.v) best = { v, i, j, share: got.size / set.size }; } }
    if (best && best.share >= 0.5) { heard++; take(n, best.i, best.j); } else left.push(n);
  }
  /* she does not speak of it: it is written only where the pen would rest too long */
  for (const n of left) {
    let run = null; for (let i = 0; i < N;) { if (taken[i]) { i++; continue; } let j = i; while (j + 1 < N && !taken[j + 1]) j++; if (!run || j - i > run[1] - run[0]) run = [i, j]; i = j + 1; }
    if (!run || run[1] - run[0] < (idle || (heard ? 34 : 3))) continue; const m = Math.floor((run[0] + run[1]) / 2), k = words[m].k; let i = m, j = m; while (i > run[0] && words[i - 1].k === k && m - i < 2) i--; while (j < run[1] && words[j + 1].k === k && j - m < 2) j++; if (free(i, j)) take(n, i, j);
  }
  return { at: out.sort((a, b) => a.i - b.i), heard, words: N };
}
const bare = w => w.toLowerCase().replace(/[^\p{L}\p{M}]/gu, '').replace(/s$/, ''), sentences = t => (String(t).match(/[^.!?]+[.!?]*/g) || []).map(s => s.trim()).filter(Boolean);
/* her words with the notes tied into them, a sentence or two at a time, so that the words under the board are never more than fit there → [[said, act, ...]] */
const FEW = 24;
export function tieNotes(text, notes, idle) {
  const { at } = placed(text, notes, idle), out = []; let n = 0, cur = '', acts = [], size = 0;
  for (const s of sentences(text)) {
    const w = s.split(' ').filter(Boolean); if (cur && size + w.length > FEW) { out.push([cur, ...acts]); cur = ''; acts = []; size = 0; }
    let piece = ''; for (let i = 0; i < w.length; i++) { const a = at.find(x => x.i === n + i); if (a) { const last = Math.min(w.length - 1, a.j - n), end = /[.,:;?!]*$/.exec(w[last])[0], span = w.slice(i, last + 1).join(' '); piece += ` {|${span.slice(0, span.length - end.length)}}${end}`; acts.push(...a.n.acts || [a.n.act]); i = last; } else piece += ' ' + w[i]; }
    cur += piece; size += w.length; n += w.length;
  }
  if (cur) out.push([cur, ...acts]); return out.map(([t, ...a]) => [t.trim(), ...a]);
}
const headOf = t => { const m = /^\s*\*\*([^*]+?)[.:]?\*\*/.exec(t || ''), h = m && plainOf(m[1]).replace(/[.:]$/, ''); return h && h.length <= 34 && !/[$^_√]/.test(h) && inkOf(h) ? h : ''; };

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
const NOTED = new Set(['open', 'talk', 'list', 'end']);
export function beats(part, { most = 30 } = {}) {
  const out = [], add = b => out.push(b), B = part.b || [], ps = B.filter(b => b[0] === 'p'), exs = B.filter(b => b[0] === 'ex' && b[2].length > 1 && b[2].length <= 9 && b[2].every(l => fits(l[0])));
  const slips = b => { const x = only(b[1]), y = only(b[2]); if (x && y) return fits(x) && fits(y) ? { x: [{ act: ['w', x] }], y: [{ act: ['w', y] }], line: 1 } : null; const p = written(b[1], '', 2), q = written(b[2], '', 3); return p && q ? { x: p, y: q } : null; };
  const slip = B.find(b => b[0] === 'slip' && slips(b)), key = B.find(b => b[0] === 'key');
  const choices = b => { const l = b[2].map(c => ({ n: inkOf(c[0]), right: !!c[1] })); return l.length > 1 && l.length < 5 && l.every(c => c.n && c.n.act[1].length <= WIDE) && new Set(l.map(c => c.n.act[1])).size === l.length ? l : null; };
  const asks = B.filter(b => b[0] === 'ask' && b[2].some(c => c[1])), ask = asks.find(b => choices(b) && written(b[1])) || asks.find(choices) || asks[0];
  const title = part.t.length <= 34 ? part.t : part.t.slice(0, 34).replace(/\s+\S*$/, '');
  const from0 = [part.goal, ps[0]?.[1]].filter(Boolean).join(' '); add({ k: 'open', title, from: from0, body: ps[0]?.[1] || part.goal, notes: notesOf(ps[0]?.[1] || part.goal, amount(ps[0]?.[1] || part.goal)) });
  /* the ideas, in the lesson's order, up to the first example; pictures and tables wherever they stand */
  let ex1 = B.findIndex(b => b[0] === 'ex'), pics = 0, tables = 0, lines = 0, talk = 0, first = true; if (ex1 < 0) ex1 = B.length;
  B.forEach((b, i) => {
    const early = i < ex1 || !exs.length;
    if (b[0] === 'p') { if (first) { first = false; return; } if (early && talk < 5) { talk++; const h = headOf(b[1]), body = h ? b[1].replace(/^\s*\*\*[^*]+\*\*\s*/, '') : b[1]; add({ k: 'talk', from: b[1], head: h, body, notes: notesOf(body || b[1], amount(body)) }); } }
    else if (b[0] === 'list' && early && talk < 5) { talk++; const l = b[1].slice(0, 5); add({ k: 'list', items: l, from: l.join(' '), notes: l.flatMap(x => written(x.replace(/[.;,]\s*$/, ''), '', 2) || written(x.split(/(?<=\p{L}\)?)[.;:,] /u)[0].replace(/[.;,]\s*$/, ''), '', 2) || notesOf(x, 2)) }); }
    else if (b[0] === 'm' && lines < 6) { let was = ''; for (const l of b.slice(1)) { if (!fits(l) || lines++ > 5) continue; const c = chunks(l), left = c.findIndex(x => x[0] === '='), lhs = c.slice(0, left).join(''); add({ k: 'line', line: left > 0 && lhs === was ? c.slice(left).join('') : l, why: '' }); was = left > 0 ? lhs : ''; } }
    else if (b[0] === 'table' && early && tables < 2) { const t = tableOf(b); if (t) { tables++; add({ k: 'table', table: t, from: t.rows.map(r => r.say).join('. ') }); } }
    else if (b[0] === 'pic' && pics < 2) { const f = figure(b[1]); if (f) { pics++; add({ k: 'pic', f, from: b[1].say, notes: notesOf(b[1].say, 2), board: true }); } }
    else if (b[0] === 'graph' && !pics) { const { say, ...g } = b[1]; pics++; add({ k: 'graph', g: { ...g, say }, from: say, board: true }); }
  });
  /* the examples: the first one, and as many more as there is room for, the longest last */
  const cost = e => e[2].length + 1; let room = most - out.length - (slip ? 3 : 0) - (ask ? 2 : 0) - 1; const take = [];
  for (const e of exs) { if (take.length >= 3) break; if (cost(e) <= room || !take.length) { take.push(e); room -= cost(e); } }
  take.forEach((e, n) => {
    const q = e[1].split(/(\$[^$]*\$)/), i = q.findIndex(s => s[0] === '$' && flat(rowOf(s.slice(1, -1))) === flat(rowOf(e[2][0][0]))), held = i >= 0;
    /* a short question is written whole; of a long one, what it gives */
    add({ k: 'q', title: NEW.ex[n], question: e[1], line: held ? e[2][0][0] : '', from: e[1], ask: held ? [q.slice(0, i).join(''), q.slice(i + 1).join('')] : null, ...(held ? {} : { whole: written(e[1], 'v'), notes: notesOf(e[1], 5, 'v') }) });
    e[2].forEach(([l, why], j) => { if (j || !held) add({ k: 'line', line: l, why, last: j === e[2].length - 1 }); });
  });
  if (slip) { const r = slips(slip), t = l => l.map(n => [n.act[0], n.act[1]]); add({ k: 'wrong', title: NEW.slip, line: r.line ? r.x[0].act[1] : '', put: t(r.x), said: r.x.map(n => n.say || ''), from: 'Many people write this. It is wrong.' }); add({ k: 'cross', line: r.line ? r.x[0].act[1] : '', put: t(r.x), from: slip[3], notes: notesOf(slip[3], 2) }); add({ k: 'right', line: r.line ? r.y[0].act[1] : '', put: t(r.y), said: r.y.map(n => n.say || ''), why: slip[3] }); }
  if (ask) { const c = ask[2].find(x => x[1]), l = only(c[0]), ch = choices(ask); add({ k: 'yours', title: NEW.ask, from: ask[1], whole: written(ask[1], 'v'), notes: notesOf(ask[1], 3, 'v'), choices: ch && ch.map(x => x.n) }); add({ k: 'reply', tick: ch ? ch.find(x => x.right).n.act : null, whole: ch || l && fits(l) ? null : written(c[0], 'm', 3), notes: notesOf(c[2], 2, 'm'), line: l && fits(l) ? l : '', text: !l || !fits(l) ? short(c[0]) : '', said: c[0], from: c[2] }); }
  const last = key ? key[1] : part.goal; add({ k: 'end', title: NEW.key, from: last, whole: written(last, 'm', 2), notes: notesOf(last, amount(last), 'm') });
  return out;
}

/* ---------- what the model is asked ---------- */
const SHOW = {
  open: 'BEFORE is one short sentence that greets her friend. Then the app says the title. AFTER opens the topic in up to fifty words: what it is, and why it is worth knowing.', talk: 'She explains this idea in her own words, nothing left out that matters, nothing added.', list: 'She goes through these, one after the other.', table: 'BEFORE leads into a table, which the pen draws and the app reads out row by row. AFTER says what to see in it.',
  line: 'BEFORE leads into the line: why we do this now. AFTER is short, or empty: what to notice.', pic: 'BEFORE leads into a drawing. AFTER says what to see in it.', graph: 'BEFORE leads into a graph. AFTER says what to see in it.', q: 'BEFORE is one short sentence before the question, which the app reads out. AFTER is empty, or how she would start.',
  wrong: 'BEFORE: she shows a mistake many people make. AFTER: let the friend look for what is wrong, without telling.', cross: 'BEFORE: she crosses it out and says why it is wrong.', right: 'BEFORE leads into the right line. AFTER: how to remember it.', yours: 'BEFORE: she gives her friend a small question, which the app reads out. AFTER: she tells them to think first.', reply: 'BEFORE leads into the answer. AFTER: why it is so.', end: 'BEFORE: the one thing to remember, in her own words. AFTER: a warm goodbye that sends her friend to practise in the notebook.',
};
const SYSTEM = `You write what Amani says while she teaches at the board. She is a brilliant 20 year old Nigerian girl, studying beside her best friend, a secondary school student. She knows the topic fully and is sure of herself; she explains with quiet excitement, never like a teacher or a presenter. Soft-spoken, caring, playful now and then. Good English with sound grammar. She says "we" and "you", asks small questions, and makes the friend see WHY.

How the class works: her pen writes the lines on the board and the app itself reads them out. You write only what she says around them, for every numbered step: "before", "after", and "how" she says it.

Rules, every one of them:
1. Only what the step's facts say. Never a new example, a new number, a new formula or a new claim. The facts were checked; your own maths was not.
2. Never read a line or a question out yourself: the app does that between "before" and "after".
3. Words only: no digits, no signs, no brackets, no dashes, no quotation marks. A number is written as a word, and only if it stands in the step's facts.
4. Short sentences, as people speak. "before" and "after" at most twenty words each beside a line; for the steps marked talk, up to fifty words in "before" (in "after" for the first step).
5. Where a step says "The pen notes", she speaks of each of those things in BEFORE (in AFTER for the first step), in that order, inside natural sentences of her own that use the same key words, because the pen writes them while she says them. She explains and connects them, she never reads them out as a list.
6. Where a step says that a title was just spoken, do not repeat it.
7. At most three light Nigerian touches in the whole class (such as "abi?" or a soft "o" at the end). No proverbs, no food, no religion, no "my dear". She may call her friend "bestie" once or twice.
8. A word or a short phrase may be said twice or three times on purpose, for emphasis, once or twice in the class. Never repeat a longer phrase or a sentence: it sounds like a broken recording. Do not begin two steps with the same words. Do not praise every line. No "Great job".
9. "how": three to eight words on the feeling, for the voice, like: "clear, saying it as she writes it", "lowering her voice, a small secret", "pointing, a pattern", "checking on her friend, warm", "delighted, a surprise". It changes from step to step as the class does.
10. <laugh> may stand at one or two places in the whole class, where she would really laugh.

This is how she sounds (another class, only for the tone):
[bright, glad to see her friend] Hey bestie! Come, sit down. Today we are starting something sweet.
[playful, sure of herself] The name sounds big, but the meaning is small.
[convincing, a small secret] See this small two on top? That is the whole secret.
[strategic, leading her friend] Do not rush to any formula. Let us draw it.
[checking on her friend, warm] You understand this, right? Whatever is outside must multiply everything inside.
[delighted, a surprise] And look at that! Our garden just turned into a quadratic equation. Nobody forced it.
[kind, no shame at all] If any of them feels far from you, do not worry. We will take it slowly.`;
export const SHAPE = { type: 'object', additionalProperties: false, required: ['steps'], properties: { steps: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'how', 'before', 'after'], properties: { n: { type: 'integer' }, how: { type: 'string' }, before: { type: 'string' }, after: { type: 'string' } } } } } };
const titleOf = b => b.title || b.head || '';
const facts = b => [b.question || '', b.why || b.from || '', b.items ? '' : '', b.said || ''].filter(Boolean).join(' / ').replace(/\*\*/g, '').slice(0, 700);
export function prompt(topic, part, list) {
  const l = list.map((b, i) => `${i + 1}. [${NOTED.has(b.k) ? 'talk' : b.k}] ${b.k === 'end' && b.whole ? 'BEFORE is one short sentence that leads into the one thing to remember, which the app reads out. AFTER: a warm goodbye that sends her friend to practise in the notebook.' : SHOW[b.k]}${titleOf(b) && b.k !== 'open' ? `\n   Just spoken: "${titleOf(b)}".` : ''}${NOTED.has(b.k) && b.notes?.length && !(b.k === 'end' && b.whole) ? `\n   The pen notes: ${b.notes.map((n, j) => `(${j + 1}) ${n.say}`).join('; ')}` : ''}${b.k === 'end' && b.whole ? `\n   The pen writes: ${b.whole.map(n => n.act[1]).join(' ')}` : ''}${b.choices ? `\n   The app reads the choices too: ${b.choices.map(n => n.say).join('; ')}` : ''}${b.put && !b.line ? `\n   The pen writes: ${b.put.map(a => a[1]).join(' ')}` : ''}${b.line ? `\n   The pen writes: ${b.line}   (the app reads: ${lineSaid(b.line)})` : b.text ? `\n   The pen writes: ${b.text}` : ''}\n   Facts: ${facts(b) || 'follows from the line before it'}`);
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
/* six words in a row, or more, that were said already a moment ago (the second time from `from` on) → those words */
export function echo(w, from = 0) { for (let j = Math.max(from, 1); j + 6 <= w.length; j++) for (let i = Math.max(0, j - 45); i < j; i++) { let l = 0; while (j + l < w.length && w[i + l] === w[j + l] && w[i + l]) l++; if (l >= 6) return w.slice(j, j + l).join(' '); } return ''; }
export function check(list, answer) {
  const bad = [], talk = list.map(() => null), got = Array.isArray(answer?.steps) ? answer.steps : []; let laughs = 0, before = []; const known = new Set(), starts = new Map();
  list.forEach((b, i) => {
    for (const w of `${spoken(facts(b))} ${b.line ? lineSaid(b.line) : ''}`.toLowerCase().split(/[^a-z]+/)) if (NUMBER.has(w)) known.add(w);
    const a = got.find(x => x && x.n === i + 1), no = why => bad.push([i, why]), last = before; before = []; if (!a) return no('is missing');
    /* an explanation is one text, wherever the model put its halves */
    const one = ['talk', 'list'].includes(b.k), x = tidy(one ? `${a.before || ''} ${a.after || ''}` : a.before), y = tidy(one ? '' : a.after), long = ['open', 'talk', 'list', 'end', 'cross', 'pic', 'graph', 'table'].includes(b.k), both = `${x.t} ${y.t}`;
    if (/[+=×÷^√]/.test(`${a.before} ${a.after}`)) return no('has a sign in it');
    if (!x.t && b.k !== 'line') return no('says nothing'); if (count(x.t) > (long ? 75 : 34) || count(y.t) > (b.k === 'open' ? 75 : 40)) return no('is too long'); if (BANNED.test(both)) return no('has words she does not use');
    const odd = both.toLowerCase().split(/[^a-z]+/).filter(w => NUMBER.has(w) && !known.has(w)); if (odd.length) return no(`brings in a number that is not in the facts: ${odd.join(', ')}`);
    /* the pen writes while she speaks: what it writes must be in what she says */
    if (NOTED.has(b.k) && b.notes?.length && (b.k !== 'end' || !b.whole)) { const p = placed(b.k === 'open' ? y.t : x.t, b.notes); if (p.heard < Math.ceil(b.notes.length / 2)) return no(`does not speak, in natural sentences, of what the pen writes: ${b.notes.map(n => n.say).join('; ')}`); }
    if (titleOf(b) && b.k !== 'open') { const said = spoken(titleOf(b)).toLowerCase().replace(/[.!?]/g, ''); x.t = x.t.replace(/^[^.!?]+[.!?]+\s*(?=\S)/, m => (m.toLowerCase().startsWith(said) ? '' : m)); }
    /* the app reads the line: said twice, it sounds like a mistake */
    if (b.line) { const s = lineSaid(b.line).toLowerCase(); if (count(s) > 4 && both.toLowerCase().replace(/[,.]/g, '').includes(s.replace(/[,.]/g, ''))) return no('reads the line out, which the app does'); }
    { const now = both.toLowerCase().split(/[^a-z']+/).filter(Boolean), t = echo(now) || echo([...last, 0, ...now], last.length); if (t) return no(`says the same words twice: "${t}"`); before = now; }
    const st = x.t.split(' ').slice(0, 3).join(' ').toLowerCase(); if (st.length > 6) starts.set(st, (starts.get(st) || 0) + 1); if (starts.get(st) > 2) return no(`is the third to begin with "${st}"`);
    const how = String(a.how || '').toLowerCase().replace(/[^a-z, ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 70); const l = (x.laugh || y.laugh) && laughs < 2; if (l) laughs++;
    talk[i] = { how, before: x.t, after: y.t, laugh: l ? (x.laugh ? 1 : 2) : 0 };
  });
  return { bad, talk };
}

/* ---------- the class ---------- */
const HOW = { table: 'organised, one row after the other', open: 'bright, glad to see her friend', talk: 'easy, explaining it to a friend', list: 'easy, one after the other', line: 'clear, saying it as she writes it', pic: 'lively, drawing', graph: 'lively, drawing', q: 'warm, ready to work', wrong: 'lowering her voice, a small trap', cross: 'firm but kind', right: 'sure of herself, clear', yours: 'checking on her friend, warm', reply: 'pleased, quiet excitement', end: 'warm, landing it' };
/* what is said when no model's words are there: the lesson's own */
const brief = t => upTo(String(t).replace(/\$[^$]*\$|\d[.,]\d|\.\.\./g, m => m.replace(/\./g, '\uE010').replace(/!/g, '\uE011')), 55).replace(/\uE010/g, '.').replace(/\uE011/g, '!');
const PLAIN = { open: b => ['Hey bestie, come and sit down.', spoken(brief(b.body))], q: () => ['Read this one with me.', ''], table: () => ['Let me put it in a table.', ''], wrong: () => ['Now look at this. Many people write it.', 'Can you see what is wrong?'], yours: () => ['Now you.', 'Think about it first. Say your answer before I say mine.'], end: b => [b.whole ? 'If you forget everything else, keep this.' : spoken(b.from), 'Now open your notebook and try some yourself. You can do this.'] };
export const plainTalk = b => { const [x, y] = PLAIN[b.k] ? PLAIN[b.k](b) : ['talk', 'list', 'cross'].includes(b.k) ? [spoken(brief(b.body || b.from)), ''] : b.k === 'pic' || b.k === 'graph' ? ['Let me draw it for you.', upTo(spoken(b.from), 40)] : b.k === 'reply' ? ['Got it? Look.', upTo(spoken(b.from), 35)] : b.k === 'right' ? ['It should be this.', ''] : [upTo(spoken(b.why || ''), 30), '']; return { how: HOW[b.k], before: x, after: y, laugh: 0 }; };
const stop = t => (t && !/[.!?:,]$/.test(t) ? t + '.' : t);
/* lines of one sentence read on: only the first begins with a capital, and a comma at the end of a line is still heard */
const readOn = l => l.map((n, i) => { const e = /[,;:.!?]$/.exec(n.act[1]), t = i && !/^(I|A|[A-Z])\b(?=\s|$)/.test(n.say) ? n.say[0].toLowerCase() + n.say.slice(1) : n.say; return `{|${t}}${e ? e[0] : ''}`; }).join(' ');
const low = t => (/^(I|[A-Z])\b(?=\s|$)/.test(t) ? t : t[0].toLowerCase() + t.slice(1));
/* k acts tied to the first words of what is said */
const tieFirst = (t, k) => { const w = t.split(' ').filter(Boolean), each = Math.max(1, Math.min(4, Math.floor(w.length / k))); let out = ''; for (let i = 0; i < k; i++) { const span = w.slice(i * each, (i + 1) * each).join(' '), end = /[.,:;?!]*$/.exec(span)[0]; out += `{|${span.slice(0, span.length - end.length)}}${end} `; } return (out + w.slice(k * each).join(' ')).trim(); };
/* marks as they are in what is said; an act without a mark of its own (a figure's place) goes with the next */
const marksIn = t => (t.match(/\{/g) || []).length, count1 = t => count(t.replace(/\{[^|{}]*\|/g, '').replace(/[{}]|<laugh>/g, ' ').trim());
const pieces = t => { const out = []; for (const x of t.match(/[^.!?]+[.!?]*\s*/g) || [t]) { const last = out.at(-1); if (last !== undefined && (last.match(/\{/g) || []).length > (last.match(/\}/g) || []).length || last !== undefined && !/\p{L}/u.test(x)) out[out.length - 1] += x; else out.push(x); } return out; };
const upper = t => t.replace(/(^|[.!?] )((?:<laugh> )?(?:\{[^{|}]*\|)?)(\p{Ll})/gu, (_, a, b, c) => a + b + c.toUpperCase());
export function build(list, talk = []) {
  const boards = []; let cur = null, rows = 0;
  const open = (t, said) => { cur = { t, s: [] }; boards.push(cur); rows = 1; return `{#|${said || smooth(words(t.replace(/\$/g, '')))}}.`; };
  /* what is said goes under the board a sentence or two at a time, each with the acts that are tied into it */
  const put = (how, text, acts = [], high) => {
    let t = upper(text.replace(/\s+/g, ' ').replace(/ ([.,:;?!])/g, '$1').replace(/\.\.+/g, '.').replace(/([?!:])\./g, '$1').trim()), a = 0, cur1 = '', first = true, titled = !/\{#\|/.test(t); const flush = () => {
      if (!cur1.trim()) return; const n = marksIn(cur1) - (/\{#\|/.test(cur1) ? 1 : 0), mine = []; for (let k = 0; k < n;) { const x = acts[a++]; if (!x) break; mine.push(x); if (x[0] !== 'f' && !(x.tied > 1)) k++; else if (x.tied > 1) k += x.tied; }
      const need = high !== undefined ? (first ? high : 0) : mine.filter(x => ['w', 't'].includes(x[0])).length; let pre = ''; if (rows > 2 && need && rows + need > 12 && !/\{#\|/.test(cur1)) pre = open('Going on', 'Let us go on') + ' ';
      rows += need; cur.s.push([`[${how}] ${pre}${cur1.trim()}`, ...mine]); titled ||= /\{#\|/.test(cur1); cur1 = ''; first = false;
    };
    for (const p of pieces(t)) { if (cur1 && count1(cur1) + count1(p) > FEW && (titled || /\{#\|/.test(cur1))) flush(); cur1 += p; } flush();
  };
  const noted = (t, notes, idle) => { const l = tieNotes(t, notes, idle); return { t: l.map(x => x[0]).join(' '), acts: l.flatMap(x => x.slice(1)) }; };
  list.forEach((b, i) => {
    const own = !talk[i], w = talk[i] || plainTalk(b), notes = own && NOTED.has(b.k) && !b.items ? notesOf(brief(b.body || b.from), amount(b.body || b.from)) : b.notes || [], how = w.how || HOW[b.k], L1 = w.laugh === 1 ? '<laugh> ' : '', L2 = w.laugh === 2 ? ' <laugh>' : '', before = L1 + stop(w.before), after = stop(w.after) + L2;
    if (b.k === 'open') { const t = open(b.title), n = noted(stop(w.after) || spoken(b.from), notes); put(how, `${before} ${t}`); put(talk[i] ? how : HOW.talk, n.t + L2, n.acts); return; }
    if (b.k === 'pic' || b.k === 'graph') {
      const pre = rows > 2 && rows + 9 > 11 ? open('Going on', 'Let us go on') + ' ' : '', say = ['Look', 'like this', 'and here']; put(how, `${pre}${before} ${b.k === 'pic' ? b.f.acts.map((_, j) => `{|${say[j]}}`).join(', ') + '.' : '{|Here is the graph paper}, {|and here is the curve}.'}`, b.k === 'pic' ? [['f', b.f.f], ...b.f.acts.map(a => ['d', a])] : [['g', b.g], ['d', '#c1']], 9); const n = noted(after, b.notes || [], 24); put(how, n.t, n.acts); return;
    }
    if (b.k === 'table') { const h = b.table.rows.length, pre = rows > 2 && rows + h > 11 ? open('Going on', 'Let us go on') + ' ' : ''; put(how, `${pre}${before} {|Here it is}.`, [['f', b.table.f], ['d', b.table.rule]], h); for (const r of b.table.rows) put(how, `{|${r.say}}.`, [['d', r.d]], 0); put(how, after); return; }
    const pre = b.title ? open(b.title) + ' ' : '';
    if (b.k === 'talk' || b.k === 'list') { let head = '', acts = []; const n = noted(stop(w.before), notes); if (b.head) { if (rows > 4) head = open(b.head) + ' '; else { head = `{|${spoken(b.head).replace(/[.!?]$/, '')}}. `; acts = [['t', inkOf(b.head).act[1], 'v']]; } } put(how, `${head}${L1}${n.t}`, [...acts, ...n.acts]); if (w.after) put(how, after); return; }
    if (b.k === 'end') { if (b.whole) put(how, `${pre}${before} ${readOn(b.whole)}.`, b.whole.map(n => n.act)); else { const n = noted(stop(w.before), notes); put(how, `${pre}${L1}${n.t}`, n.acts); } put(how, after); return; }
    if (b.k === 'cross') { const t = stop(w.before), k = b.put.length, x = b.put.map(a => ['x', a[1], 'p', a[1]]), ws = t.split(' ').filter(Boolean), at = Math.min(ws.length, Math.max(k * 4, ws.findIndex(y => /[.!?]$/.test(y)) + 1)), on = ws.length >= k, n = noted(on ? ws.slice(at).join(' ') : t, b.notes || [], 16); put(how, `${L1}${tieFirst(on ? ws.slice(0, at).join(' ') : 'No, this one is wrong.', k)} ${n.t} ${after}`, [...x, ...n.acts]); return; }
    let mid = '', acts = [];
    if (b.k === 'q') { if (b.line) { mid = `${spoken(b.ask[0]).replace(/\.$/, '')} ${tied(b.line)}${/\w/.test(b.ask[1]) ? ' ' + spoken(b.ask[1]).replace(/^\p{Lu}(?=\p{Ll})/u, c => c.toLowerCase()) : '.'}`; acts = [['w', b.line, 'v']]; } else if (b.whole) { mid = readOn(b.whole) + '.'; acts = b.whole.map(n => n.act); } else { const n = noted(spoken(b.question), b.notes); mid = n.t; acts = n.acts; } }
    else if (b.k === 'line') { mid = tied(b.line) + '.'; acts = [['w', b.line, ...(b.last ? ['m'] : [])]]; }
    else if (b.k === 'wrong' || b.k === 'right') { const c = b.k === 'wrong' ? 'p' : 'm'; if (b.line) { mid = tied(b.line) + '.'; acts = [['w', b.line, c]]; } else { mid = readOn(b.put.map((a, j) => ({ act: a, say: b.said[j] }))) + '.'; acts = b.put.map(a => [a[0], a[1], c]); } }
    else if (b.k === 'yours') {
      if (b.whole) { mid = readOn(b.whole) + '.'; acts = b.whole.map(n => n.act); } else { const n = noted(spoken(b.from), b.notes || []); mid = n.t; acts = n.acts; }
      if (b.choices) { const l = b.choices.map(n => `{|${low(n.say)}}`); mid += ` Is it ${l.slice(0, -1).join(', ')}, or ${l.at(-1)}?`; acts.push(...b.choices.map(n => n.act)); }
    }
    else if (b.k === 'reply') { if (b.tick) { mid = `{|${spoken(b.said).replace(/[.!?]$/, '')}}.`; acts = [['v', b.tick[1], 'm', b.tick[1]]]; } else if (b.whole) { mid = readOn(b.whole) + '.'; acts = b.whole.map(n => n.act); } else { mid = b.line ? tied(b.line) + '.' : b.text ? `{|${spoken(b.text).replace(/[.!?]$/, '')}}.` : stop(upTo(spoken(b.said), 30)); if (b.line) acts = [['w', b.line, 'm']]; else if (b.text) acts = [['t', b.text, 'm']]; } }
    if (b.k === 'reply') { const lead = `${pre}${before} ${mid}`, tied1 = acts.length === 1 && marksIn(mid) > 1 ? [Object.assign([...acts[0]], { tied: marksIn(mid) })] : acts, n = noted(after, b.notes, 20); put(how, `${lead} ${n.t}`, [...tied1, ...n.acts]); return; }
    /* a line is written piece by piece: as many marks as pieces, and one act */
    acts = acts.map(a => a); if (acts.length === 1 && marksIn(mid) > 1) acts[0] = Object.assign([...acts[0]], { tied: marksIn(mid) });
    put(how, `${pre}${before} ${mid} ${after}`, acts);
  });
  for (const b of boards) for (const s of b.s) for (const a of s) if (Array.isArray(a)) delete a.tied;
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
