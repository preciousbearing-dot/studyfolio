/* Snapping questions from a book (spec EX-04): what is asked of the AI, and what of its answer is let in. Pure, no screen and no network.
   The answer is only ever text for the box where he corrects it: it goes through the same reading as a paste. */
import { tidy } from './exercise.js';

export const SIDE = 1600, QS = 40;
/* the size a photo is sent at: small enough for his data, large enough to read an index */
export function sizeFor(w, h, side = SIDE) { const k = Math.min(1, side / Math.max(w, h, 1)); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; }
/* a corner or an edge of the frame drawn to (x, y), all in parts of the picture (0 to 1); the frame never gets too small to hold */
export function pull(f, grip, dx, dy, min = .08) {
  let { l, t, r, b } = f; const c = (v, a, z) => Math.max(a, Math.min(z, v));
  if (grip === 'all') { const x = c(dx, -l, 1 - r), y = c(dy, -t, 1 - b); return { l: l + x, r: r + x, t: t + y, b: b + y }; }
  if (grip.includes('l')) l = c(l + dx, 0, r - min); if (grip.includes('r')) r = c(r + dx, l + min, 1); if (grip.includes('t')) t = c(t + dy, 0, b - min); if (grip.includes('b')) b = c(b + dy, t + min, 1); return { l, t, r, b };
}

export const SYSTEM = `You copy mathematics questions out of a photo of a school textbook, a past question paper or handwriting. Copy; never solve, never correct, never add.
Write the maths as it is typed on a plain keyboard:
- powers x^2, 2^(n+1); indices below log_2 8, x_1; roots sqrt(50), cbrt(8); fractions 3/4, (x+1)/(x-2); mixed numbers 2 1/3
- × ÷ ± ≤ ≥ ≠ π θ ° ∠ ₦ as they are printed. No LaTeX, no $ signs, no markdown.
Rules:
- One entry for each numbered question, in the order of the page. Parts (a), (b), (c) stay inside their question, each on a line of its own.
- "n" is the printed number, or 0 when none is printed.
- "lead" is an instruction printed once above several questions ("Solve the following equations"): repeat it for every question it stands over. Otherwise "".
- Leave out page numbers, headings, answers, worked examples and anything cut off by the edge of the photo.
- Options of a multiple-choice question stay with it, each on its own line, as "A. ...".
- "figure" is true when the question cannot be done without a drawing on the page.
- "unsure" is true when any sign of the question is hard to read. Give your best reading all the same.
If there is no question to be read, give an empty list.`;
export const SHAPE = {
  type: 'object', additionalProperties: false, required: ['questions'],
  properties: { questions: { type: 'array', maxItems: QS, items: { type: 'object', additionalProperties: false, required: ['n', 'lead', 'text', 'figure', 'unsure'], properties: { n: { type: 'integer' }, lead: { type: 'string' }, text: { type: 'string' }, figure: { type: 'boolean' }, unsure: { type: 'boolean' } } } } },
};
/* → what is wrong with an answer, for the AI to put right: [] when it can be used */
export function faults(v) {
  const out = []; (v && v.questions || []).forEach((q, i) => {
    if (!q.text.trim()) out.push(`question ${i + 1} is empty`); if (/\\[a-zA-Z]{2,}|\$[^$]+\$/.test(q.text)) out.push(`question ${i + 1} has LaTeX in it: write it as plain typed maths`);
  }); return out;
}
/* a bracket not closed or not opened: a sign was probably missed (part letters such as a) aside) */
const uneven = t => [...t.replace(/^\s*\(?[a-z0-9]{1,4}\)/gim, '')].reduce((n, c) => (n < 0 ? n : n + (c === '(' ? 1 : c === ')' ? -1 : 0)), 0) !== 0;
/* the answer as text for the box, numbered as the book numbers it when the numbers run on, and what to look at again. After questions that are
   in the box already (`from`: the next number, `over`: the instruction they stand under) the numbers go on, and an instruction goes into its question */
export function toDraft(v, from = 1, over = '') {
  const l = (v && Array.isArray(v.questions) ? v.questions : []).slice(0, QS).map(q => ({ n: Number.isInteger(q.n) ? q.n : 0, lead: tidy(q.lead).replace(/\n+/g, ' '), t: tidy(q.text).replace(/\n{2,}/g, '\n'), figure: !!q.figure, unsure: !!q.unsure || uneven(tidy(q.text)) })).filter(q => q.t);
  /* the printed number is sometimes left at the front of the text as well */
  for (const q of l) if (q.n) q.t = q.t.replace(new RegExp(`^(?:Q(?:uestion)?\\s*)?\\(?${q.n}\\s*[.):]\\s+`, 'i'), '');
  const runs = l.length > 0 && l[0].n > 0 && l[0].n < 200 && l.every((q, i) => q.n === l[0].n + i), at = runs && from === 1 ? l[0].n : from; const one = from === 1 && l.length > 0 && l.every(q => q.lead === l[0].lead) ? l[0].lead : '';
  const text = (one ? one + '\n' : '') + l.map((q, i) => `${at + i}. ${!one && q.lead && !(from > 1 && q.lead === over) ? q.lead.replace(/[.:]?$/, ': ') : ''}${q.t}`).join('\n');
  return { text, n: l.length, unsure: l.flatMap((q, i) => (q.unsure ? [at + i] : [])), figure: l.flatMap((q, i) => (q.figure ? [at + i] : [])) };
}
