/* A line of maths as a teacher reads it aloud (for the Classroom's voice, step 4 of docs/plan-school-classroom.md):
     (x+3)^2 = 8            x plus 3, all squared, equals 8
     (−b ± √(b²−4ac))/(2a)  minus b plus or minus the square root of b squared minus 4 a c, all over 2 a
   aloud(line) for typed maths, reading(row) for nodes, said(text) for words with $maths$ in them. Commas are the short rests a voice makes. */
import { mathify } from './mathify.js';
import { pieces } from './lessons.js';
import { isBar } from './calc.js';

const OPS = {
  '+': 'plus', '−': 'minus', '-': 'minus', '±': 'plus or minus', '×': 'times', '·': 'times', '÷': 'divided by', '=': 'equals', '≈': 'is about', '≠': 'is not equal to',
  '<': 'is less than', '>': 'is greater than', '≤': 'is less than or equal to', '≥': 'is greater than or equal to', '°': 'degrees', '%': 'percent', '∴': 'therefore', '→': 'gives',
  '⇒': 'gives', '/': 'over', ':': 'to', '∞': 'infinity', '!': 'factorial',
  '∝': 'varies as', '≡': 'is the same as', '∪': 'union', '∩': 'intersection', '∈': 'is in', '∉': 'is not in', '⊂': 'is a subset of', '∅': 'the empty set', '′': 'prime', '|': '', '{': '', '}': '', '_': '', '^': 'to the power', '∫': 'the integral of', '·': 'times', '<=': 'is less than or equal to',
};
const GREEK = { α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', θ: 'theta', λ: 'lambda', μ: 'mu', π: 'pi', σ: 'sigma', φ: 'phi', ω: 'omega', Δ: 'delta', Σ: 'sigma', '√': 'root' };
const PART = { 2: 'half', 3: 'third', 4: 'quarter', 5: 'fifth', 6: 'sixth', 7: 'seventh', 8: 'eighth', 9: 'ninth', 10: 'tenth' };
const UNITS = { cm: 'centimetres', km: 'kilometres', mm: 'millimetres', kg: 'kilograms', ml: 'millilitres' };
const FN = { sin: 'sine', cos: 'cos', tan: 'tan', log: 'log', ln: 'natural log', or: 'or', and: 'and', if: 'if', so: 'so', to: 'to', is: 'is' };
const SIGNS = '+−-±=×÷';

const isChar = n => !!n && n.type === 'char';
const isSign = n => isChar(n) && SIGNS.includes(n.v);
const text = r => r.map(n => (isChar(n) && !n.sup && !n.sub ? n.v : n.type === 'space' ? ' ' : '?')).join('').trim();
/* more than one term: x + 3, not −3 or 2x */
const sum = r => r.some((n, i) => i > 0 && isSign(n));

/* a power, said after what it stands on; all: it stands on a whole bracket */
function power(sup, all) {
  const t = text(sup);
  const w = all ? 'all ' : '';
  if (t === '2') return w + 'squared';
  if (t === '3') return w + 'cubed';
  return `${w}to the power ${reading(sup)}`;
}

export function reading(row) {
  const out = [];
  const say = w => { if (w) out.push(w); };
  const last = () => out[out.length - 1] || '';
  const rest = () => { if (out.length) out[out.length - 1] += ','; };
  let i = 0;
  while (i < row.length) {
    const n = row[i];
    const before = row[i - 1];
    if (isChar(n) && /[\d.]/.test(n.v)) {
      let t = '';
      let end = null;
      let base = null;
      while (isChar(row[i]) && /[\d.]/.test(row[i].v) && !end && !base) { t += row[i].v; if (row[i].sup) end = row[i].sup; if (row[i].sub) base = row[i].sub; i++; }
      /* 2304 in base five is two, three, zero, four: the names thousand and hundred belong to base ten */
      if (base) { say(`${[...t].map(c => (c === '.' ? 'point' : c)).join(' ')} base ${reading(base)}${i < row.length ? ',' : ''}`); if (end) say(power(end)); continue; }
      say(t);
      if (end) say(power(end));
      continue;
    }
    if (isChar(n) && /^\p{L}$/u.test(n.v)) {
      /* letters together that are a word: sin, or, cm */
      let t = '';
      let j = i;
      while (isChar(row[j]) && /^[a-zA-Z]$/.test(row[j].v)) { t += row[j].v; j++; if (row[j - 1].sup || row[j - 1].sub) break; }
      const word = Object.hasOwn(FN, t) ? FN[t] : /^\d/.test(last()) && Object.hasOwn(UNITS, t) ? UNITS[t] : t.length > 3 ? t : '';
      if (word) {
        const e = row[j - 1];
        say(word);
        if (e.sub) say(`to base ${reading(e.sub)} of`);
        if (e.sup && Object.values(UNITS).includes(word) && /^[23]$/.test(text(e.sup))) out[out.length - 1] = (text(e.sup) === '2' ? 'square ' : 'cubic ') + word;
        else if (e.sup) say(/^[−-]1$/.test(text(e.sup)) ? 'inverse' : power(e.sup));
        i = j;
        continue;
      }
      say(GREEK[n.v] || n.v);
      if (n.sub) say(reading(n.sub));
      if (n.sup) say(power(n.sup));
      i++;
      continue;
    }
    if (isChar(n) && n.v === ',') { rest(); i++; continue; }
    if (isChar(n) && n.v === '₦' && isChar(row[i + 1]) && /\d/.test(row[i + 1].v)) {      /* ₦500 is said 500 naira */
      let t = ''; i++; while (isChar(row[i]) && /[\d.]/.test(row[i].v)) t += row[i++].v; say(t); say('naira'); continue;
    }
    if (isChar(n)) { say(OPS[n.v] ?? GREEK[n.v] ?? n.v); if (n.sup) say(power(n.sup)); i++; continue; }
    if (n.type === 'frac') {
      const a = text(n.num);
      const b = text(n.den);
      if (/^\d{1,2}$/.test(a) && PART[b] && !(b === '2' && a !== '1') && (+a % +b || a === '0')) say(a !== '1' ? `${a} ${PART[b]}s` : b === '2' ? 'a half' : `1 ${PART[b]}`);
      else say(`${reading(n.num)}${sum(n.num) ? ', all' : ''} over ${reading(n.den)}`);
      if (n.sup) { rest(); say(power(n.sup, true)); }
      if (sum(n.den) && i < row.length - 1) rest();
      i++;
      continue;
    }
    if (n.type === 'mixed') { say(`${reading(n.whole)} and ${reading([{ type: 'frac', num: n.num, den: n.den }])}`); i++; continue; }
    if (n.type === 'root') {
      const x = n.index ? text(n.index) : '2';
      say(`the ${x === '2' ? 'square' : x === '3' ? 'cube' : x + 'th'} root of ${reading(n.rad)}`);
      if (n.sup) { rest(); say(power(n.sup, true)); }
      i++;
      continue;
    }
    if (n.type === 'paren') {
      const long = sum(n.body), named = /(?:sin|cos|tan|sec|cot|log|ln)$/.test(row.slice(0, i).map(x => x.v || ' ').join(''));   /* log(8) is "log 8", not log times 8 */
      const of = isChar(before) && !before.sup && (/[nP]/.test(before.v) && isChar(n.body[0]) && /[A-ZΑ-Ω]/.test(n.body[0].v) || /[fgh]/.test(before.v) && !(isChar(row[i - 2]) && /[\w)]/.test(row[i - 2].v)) && n.body.length === 1);      /* n(A), P(B), f(x) */
      if (of) say('of');
      else if (before && !named && !isSign(before) && before.type !== 'space') { if ((long || before.type === 'paren') && !last().endsWith(',')) rest(); say('times'); }
      say(reading(n.body));
      const whole = long || n.body.some(x => x.type === 'frac');
      if (n.sup) { if (whole) rest(); say(power(n.sup, whole)); if (whole && i < row.length - 1) rest(); }
      else if (long && i < row.length - 1) rest();
      i++;
      continue;
    }
    if (n.type === 'accent') say((isBar(n) ? 'bar ' : '') + reading(n.body));
    i++;                                                     /* a space; a figure or a table is not read here */
  }
  return out.join(' ');
}

const chars = t => [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'math' }));
export const aloud = line => reading(mathify(line) || chars(line));

/* signs that stand among plain words, as in "a × c = 6" or "40 m²" */
const WORDS = [[/km\/h/g, 'kilometres per hour'], [/ m²/g, ' square metres'], [/ cm²/g, ' square centimetres'], [/²/g, ' squared'], [/³/g, ' cubed'], [/√/g, 'root '], [/±/g, ' plus or minus '], [/[−-](?=\d|\(|[a-z]\b)/g, ' minus '], [/ [−-] /g, ' minus '], [/−/g, ' minus '], [/\+/g, ' plus '], [/×/g, ' times '], [/÷/g, ' divided by '], [/=/g, ' equals '], [/\//g, ' over '], [/∝/g, ' varies as '], [/≡/g, ' is congruent to '], [/σ/g, ' sigma '], [/θ/g, ' theta '], [/Σ/g, ' sigma '], [/≤/g, ' is less than or equal to '], [/≥/g, ' is greater than or equal to '], [/</g, ' is less than '], [/>/g, ' is greater than '], [/≈/g, ' is about '], [/≠/g, ' is not equal to '], [/∩/g, ' intersection '], [/∪/g, ' union '], [/₦\s?([\d,.]*\d)/g, '$1 naira'], [/%/g, ' percent'], [/°/g, ' degrees'], [/π/g, ' pi '], [/→|⇒/g, ' gives '], [/[₀-₉]/g, x => ' ' + '₀₁₂₃₄₅₆₇₈₉'.indexOf(x)], [/([a-z])\u0304/g, '$1 bar'], [/_\s*\{?\s*(\w+)\s*\}?/g, ' $1'], [/α/g, ' alpha '], [/β/g, ' beta '], [/[()]/g, ' ']];
const words = s => WORDS.reduce((t, [re, w]) => t.replace(re, w), pieces(s).map(p => (p.bar ? 'bar ' : '') + p.t).join(''));
/* a sentence of a lesson: its words as they are, its maths read out */
const join = (t, maths) => String(t).split(/(\$[^$]*\$)/).map(s => (s[0] === '$' ? maths(aloud(s.slice(1, -1))) : words(s))).join('').replace(/\s+/g, ' ').replace(/ ([.,:;?])/g, '$1').trim();
/* the same, its maths passed through what is given */
export const saidWith = join;
export const said = t => join(t, m => m);
/* the same for a voice: a letter of the maths is said by its name (A, not the "a" of "a half"), and quotation marks are left out */
export const voiced = t => join(t, m => m.replace(/\b([a-z])\b(?! half)/g, x => x.toUpperCase())).replace(/"/g, '');
