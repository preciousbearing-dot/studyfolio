/* The stress notebook of the spec (docs/spec/notebook.md, section 7, item 9; PERF-03, AT-18): 100 pages, the first holding
   500 notes, the others 40 each. It is made when asked (tests, and Settings > For testing in the test app), never stored.
   Every note is typed with the engine's own editor, the way keys would type it, so the pages are real documents: words,
   sums, stacked fractions and powers, on the 600-wide page (geo 2). */
import { createEditor } from './editor.js';
import { freeCursor } from './doc.js';

const line = n => 96 + 32 * (n - 1);                       /* the top of line n (line 1 is just under the header) */
const COLS = [68, 170, 272, 374, 476];                     /* five short notes to a line, clear of each other at size 18 */

function note(e, x, n, i) {
  e.setCursor(freeCursor(x, line(n)));
  const math = s => { for (const ch of s) e.type(ch, 'math'); };
  switch (i % 5) {
    case 0: math(`x+${i % 97}`); break;
    case 1: for (const ch of 'step') e.type(ch, 'text'); break;
    case 2: e.structure('frac'); math(String(1 + i % 9)); e.move('right'); math(String(2 + i % 7)); e.move('right'); break;
    case 3: math('y'); e.script('sup'); math('2'); e.move('right'); math('−1'); break;
    default: math(`${i % 500}=${i % 500}`);
  }
}
/* a page of `count` notes, five to a line; a stacked fraction takes the middle of its line, so lines stay apart */
function page(count, seed) {
  const e = createEditor({ now: () => 0, history: { max: 1 } });
  for (let i = 0; i < count; i++) note(e, COLS[i % 5], 1 + Math.floor(i / 5), seed + i);
  return e.ed.doc;
}
export function stressPages(first = 500, rest = 40, total = 100) {
  const pages = [page(first, 0)];
  for (let p = 1; p < total; p++) pages.push(page(rest, p * 7));
  return pages;
}
/* a saved copy (format studyfolio-library) holding the stress notebook: the app opens it as a new notebook */
export function stressLibrary() {
  const pages = stressPages();
  const book = {
    title: 'Stress notebook', cover: 'exercise', paper: 'ruled', leaves: 100, engine: 2, geo: 2, last: 0,
    meta: { who: '', sub: 'Mathematics', cls: 'SS2', date: '21/12/2026' },
    pages, dates: pages.map(() => '21/12/2026'),
  };
  return { format: 'studyfolio-library', version: 1, app: 'stress', exportedAt: new Date(0).toISOString(), books: [book] };
}
