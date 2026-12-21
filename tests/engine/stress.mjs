/* The stress notebook (spec section 7, item 9; PERF-03, AT-18): made by engine/stress.js, never stored. 100 valid pages, the
   first with 500 notes that do not overlap on their lines, the others with 40; it survives being saved and read back. */
import { check, eq, fmtRow, finish } from './dsl.mjs';
import { stressPages, stressLibrary } from '../../engine/stress.js';
import { validateDoc } from '../../engine/check.js';
import { toJSON, fromJSON } from '../../engine/serialize.js';

const t0 = Date.now(), pages = stressPages();
eq('S1 100 pages', pages.length, 100);
eq('S2 500 notes on the first page, 40 on each of the others', [pages[0].order.length, ...new Set(pages.slice(1).map(p => p.order.length))].join(','), '500,40');
check('S3 every page is a valid document', pages.every(p => validateDoc(p).length === 0));
const p0 = pages[0], ys = p0.order.map(id => p0.blocks[id].y);
eq('S4 five notes a line, on 100 lines of the first page', [Math.min(...ys), Math.max(...ys), new Set(ys).size].join(','), `96,${96 + 32 * 99},100`);
const kinds = p0.order.map(id => fmtRow(p0.blocks[id].row));
check('S5 words, sums, stacked fractions and powers', kinds.includes('step') && kinds.some(k => k.startsWith('F[')) && kinds.some(k => k.includes('^(2)')) && kinds.some(k => /^x\+\d+$/.test(k)));
check('S6 a page read back from its saved form is the same', pages.every(p => !fromJSON(toJSON(p)).errors && toJSON(fromJSON(toJSON(p)).doc) === toJSON(p)));
const lib = stressLibrary();
check('S7 a saved copy the app opens as a new notebook (on the 600-wide page)', lib.format === 'studyfolio-library' && lib.books.length === 1 && lib.books[0].engine === 2 && lib.books[0].geo === 2 && lib.books[0].pages.length === 100);
check('S8 made in under 10 s', Date.now() - t0 < 10000, Date.now() - t0);
finish();
