/* Writes book.js, the notebooks shown inside the design: node docs/design/new-look-2/nb/book.mjs. Typed with the engine's own editor. */
import { writeFileSync } from 'node:fs';
import { createEditor } from '../../../../engine/editor.js';
import { freeCursor, isFree } from '../../../../engine/doc.js';
import * as F from '../../../../engine/figure.js';
const L = n => 96 + 32 * (n - 1);
function page(...list) {
  const e = createEditor({ now: () => 0 });
  for (const [x, line, txt, look] of list) {
    e.setCursor(freeCursor(x, L(line)));
    if (typeof txt === 'object') { e.paste([{ id: 'n0', type: 'figure', fig: txt }]); continue; }
    /* words as they are, maths by its own keys: ^2 a power, {a|b} a fraction, ~ around words */
    const S = txt.split(/(\^\S|\{[^}]*\}|~[^~]*~)/);
    for (const p of S) {
      if (!p) continue;
      if (p[0] === '^') { e.script('sup'); e.type(p[1], 'math'); e.move('right'); } else if (p[0] === '{') { const [a, b] = p.slice(1, -1).split('|'); e.structure('frac'); for (const t of [a, b]) { for (const q of t.replace(/ /g, '').split(/(\^\S|√\d+)/)) { if (q[0] === '^') { e.script('sup'); e.type(q[1], 'math'); e.move('right'); } else if (q[0] === '√') { e.structure('root'); for (const c of q.slice(1)) e.type(c, 'math'); e.move('right'); } else for (const c of q) e.type(c, 'math'); } e.move('right'); } }
      else if (p[0] === '~') for (const c of p.slice(1, -1)) e.type(c, 'text'); else for (const c of p.replace(/ /g, '')) c === '(' ? e.structure('paren') : c === ')' ? e.move('right') : e.type(c, 'math');
    }
    const c = e.ed.cursor; if (look && !isFree(c)) e.styleBlock(c.block, look);
  }
  return e.ed.doc;
}
const v = (f, o) => { for (const k in o) f = (r => r.f || r)(F.setVal(f, k, ...o[k])); return f; };
const X = 68, B = { ink: 'black' }, R = { ink: 'red' };
const book = (id, title, cover, paper, cls, pages, last, looks = {}) => ({ id, title, cover, paper, leaves: 40, engine: 2, last, meta: { who: '', sub: 'Mathematics', cls, date: '25/12/2026' }, pages, dates: pages.map((_, i) => `${19 + Math.min(i, 5)}/12/2026`), pids: pages.map((_, i) => String(i)), looks });
const algebra = [
  page([X, 1, '~Common factors~', { under: true }], [X, 3, '6x + 9 = 3(2x + 3)'], [X, 5, 'x^2 + 5x = x(x + 5)'], [X, 7, '4x^2 − 8x = 4x(x − 2)'], [X, 10, '~Take out the biggest first.~', B]),
  page([X, 1, '~Two brackets~', { under: true }], [X, 3, '(x + 2)(x + 3)'], [X, 4, '= x^2 + 3x + 2x + 6'], [X, 5, '= x^2 + 5x + 6', { box: true }], [X, 8, '~2 + 3 gives the middle~', B], [X, 9, '~2 × 3 gives the end~', B]),
  null,   /* the formula: made below, for its root */
  page([X, 1, '~Solve ~ x^2 + 5x + 6 = 0'], [X, 3, 'x^2 + 5x + 6 = 0'], [X, 4, '(x + 2)(x + 3) = 0'], [X, 5, 'x + 2 = 0 ~ or ~ x + 3 = 0'], [X, 6, 'x = −2 ~ or ~ x = 3']),
  page([X, 1, '~Difference of two squares~', { under: true }], [X, 3, 'x^2 − 9 = (x − 3)(x + 3)'], [X, 5, '49 − y^2 = (7 − y)(7 + y)'], [X, 8, '{x^2 − 9|x + 3} = x − 3', { hl: 'yellow' }]),
  page([X, 1, '~Try these tonight~'], [X, 3, '~1.  ~x^2 + 7x + 12 = 0'], [X, 4, '~2.  ~x^2 − 9 = 0'], [X, 5, '~3.  ~2x^2 + 5x + 3 = 0']),
];
/* the formula page, with a real root over b² − 4ac */
{ const e = createEditor({ now: () => 0 }); const t = (s, m = 'text') => { for (const c of m === 'math' ? s.replace(/ /g, '') : s) e.type(c, m); }; e.setCursor(freeCursor(X, L(1))); t('The formula'); e.styleBlock(e.ed.cursor.block, { under: true }); e.setCursor(freeCursor(X, L(4))); t('x = ', 'math'); e.structure('frac'); t('−b ± ', 'math'); e.structure('root'); t('b', 'math'); e.script('sup'); t('2', 'math'); e.move('right'); t(' − 4ac', 'math'); e.move('right'); e.move('right'); t('2a', 'math'); e.move('right'); e.setCursor(freeCursor(X, L(8))); t('when nothing else works'); e.styleBlock(e.ed.cursor.block, B); algebra[2] = e.ed.doc; }
const tri = v(F.make('right', { lines: 8 }), { s0: ['3', 'cm'], s1: ['4', 'cm'] });
const geometry = [
  page([X, 1, '~A right angle~', { under: true }], [X, 3, tri], [X, 14, 'c^2 = 3^2 + 4^2'], [X, 15, 'c = 5~ cm~', { box: true }]),
  page([X, 1, '~Angles in a triangle~'], [X, 3, 'x + 40 + 75 = 180'], [X, 4, 'x = 65°', { box: true }]),
];
const books = [
  book('n1', 'Algebra', 'calf', 'ruled', 'SS1', algebra, 3), book('n2', 'Quadratic equations', 'pure', 'ruled', 'SS2', [page([X, 1, '~Notes~', { under: true }], [X, 3, 'ax^2 + bx + c = 0'], [X, 5, '~The biggest power is 2.~', B])], 0),
  book('n3', 'Rough work', 'exercise', 'grid', '', [page([X, 2, '17 × 6 = 102'], [X, 4, '{3|4} + {1|2} = {5|4}'])], 0), book('n4', 'Geometry', 'marbled', 'ruled', 'SS1', geometry, 0),
  book('n5', 'Past questions', 'suede', 'ruled', '', [page([X, 1, '~WASSCE 2019, question 4~'], [X, 3, '2^x = 32'], [X, 4, '2^x = 2^5'], [X, 5, 'x = 5', { box: true }])], 0), book('n6', 'Statistics', 'adirecloth', 'graph', 'SS1', [page([X, 1, '~Mean of 4, 7, 9, 12~'], [X, 3, '{4 + 7 + 9 + 12|4} = 8'])], 0),
];
writeFileSync(new URL('book.js', import.meta.url), 'const NBSEED=' + JSON.stringify({ books }) + ';\n');
console.log(books.map(b => `${b.title} ${b.pages.map(p => p.order.length)}`).join('\n'));
