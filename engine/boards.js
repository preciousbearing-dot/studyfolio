/* What Amani does at the board (Classroom, step 4 of docs/plan-school-classroom.md). A lesson for the board is data, never code:
     { part id: [board, ...] }     board = { t: title, s: [step, ...] }     step = [what is said, act, act, ...]
   What is said may hold $maths$. The acts of a step happen one after another while it is said:
     ['w', line, colour]     a line of maths is written, under the last one        ['t', words, colour]   the same, in plain words
     ['g', graph]            graph paper with curves, as in engine/lessons.js; its curves are drawn, then its dots
     ['r', across, up, inside]   a rectangle with its sides named
     ['u' | 'o' | 'v' | 'x' | 'c', what, colour]   underline, ring, tick, cross or colour a piece that is on the board: the last line that has it
     ['a', from, to, colour]   an arrow from one piece to another             ['-', seconds]   a moment to think
   Colours: 'v' violet, 'm' mint, 'p' peach; one colour keeps its meaning through a lesson. Anything else is refused (faults). */
import { nodes } from './formulas.js';
import { mathify } from './mathify.js';
import { said } from './speak.js';

const LIST = { quad: () => import('./boardquad.js').then(m => m.BOARDS) };
export const hasBoards = id => Object.hasOwn(LIST, id);
export const boardsFor = id => LIST[id]();

export const COLOURS = ['', 'v', 'm', 'p'];
const PIECE = ['u', 'o', 'v', 'x', 'c'], NEW = ['w', 't', 'g', 'r'];
export const isNew = a => NEW.includes(a[0]);
/* words are written as words: no x² made of them */
export const wordNodes = t => [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'text' }));
export const lineNodes = a => (a[0] === 'w' ? nodes(a[1]) : wordNodes(a[1]));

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
  return s;
}
/* a piece as it is asked for, in the same form: 'b^2-4ac' → 'b2−4ac' */
export const piece = t => flat(mathify(t) || wordNodes(t)).replace(/\s/g, '');

/* how long it takes to say something, in seconds, when there is no voice to wait for */
export const spoken = t => { const s = said(t); return s ? 0.7 + s.split(/\s+/).length / 2.5 + (s.match(/[.,:;?]/g) || []).length * 0.25 : 0; };
export const lasts = boards => boards.reduce((a, b) => a + b.s.reduce((c, s) => c + spoken(s[0]) + 0.5 + s.slice(1).reduce((d, x) => d + (x[0] === '-' ? x[1] : 0), 0), 1), 0);

/* what is wrong with a lesson for the board: [] when nothing is. A lesson made by an AI must pass this before it is shown. */
export function faults(boards) {
  const bad = [], str = (v, n = 200) => typeof v === 'string' && v.trim() && v.length <= n, num = v => typeof v === 'number' && Number.isFinite(v), nums = (l, n) => Array.isArray(l) && l.length === n && l.every(num);
  if (!Array.isArray(boards) || !boards.length || boards.length > 12) return ['no boards'];
  boards.forEach((b, i) => {
    const say = t => bad.push(`board ${i + 1}: ${t}`);
    if (!b || !str(b.t, 60) || !Array.isArray(b.s) || !b.s.length || b.s.length > 40) return say('not a board');
    const lines = [];
    b.s.forEach((s, k) => {
      if (!Array.isArray(s) || !str(s[0], 400) || (s[0].match(/\$/g) || []).length % 2) return say(`step ${k + 1} says nothing`);
      for (const a of s.slice(1)) {
        const no = why => say(`step ${k + 1}, ${JSON.stringify(a).slice(0, 80)}: ${why}`);
        if (!Array.isArray(a)) { no('not an act'); continue; }
        const has = t => str(t, 60) && piece(t) && lines.some(l => l.includes(piece(t)));
        if (a[0] === 'w' || a[0] === 't') { if (!str(a[1], 80)) no('no line'); else if (!COLOURS.includes(a[2] || '')) no('no such colour'); else lines.push(flat(lineNodes(a)).replace(/\s/g, '')); }
        else if (PIECE.includes(a[0])) { if (!has(a[1])) no('not on the board'); else if (!COLOURS.includes(a[2] || '')) no('no such colour'); }
        else if (a[0] === 'a') { if (!has(a[1]) || !has(a[2])) no('not on the board'); else if (!COLOURS.includes(a[3] || '')) no('no such colour'); }
        else if (a[0] === 'r') { if (!str(a[1], 20) || !str(a[2], 20) || !(a[3] === undefined || str(a[3], 30))) no('its sides have no names'); }
        else if (a[0] === 'g') { const g = a[1]; if (!g || !Array.isArray(g.c) || !g.c.length || g.c.length > 3 || !g.c.every(c => nums(c, 3)) || !nums(g.x, 2) || !Array.isArray(g.ax) || g.ax.length !== 2 || !g.ax.every(x => nums(x, 3) && x[2] > 0 && x[1] > x[0] && (x[1] - x[0]) / x[2] <= 40) || !str(g.say, 400) || !(g.dots === undefined || nums(g.dots, g.dots.length))) no('not a graph'); }
        else if (a[0] === '-') { if (!num(a[1]) || a[1] < 0 || a[1] > 10) no('not a time'); }
        else no('no such act');
      }
    });
  });
  return bad;
}
