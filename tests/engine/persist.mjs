/* P3: saving, loading, damage, repair, export/import, backups, migrations, and reading the current app's notes. */
import { run, check, eq, finish } from './dsl.mjs';
import { memoryStore } from '../../engine/store.js';
import { savePage, savePages, loadPage, fromRecord, toRecord, repairRecord, createSaver, pkey } from '../../engine/persist.js';
import { exportBook, importBook, rollBackup, backupBeforeMigration, restoreBackup } from '../../engine/backup.js';
import { migrate } from '../../engine/migrate.js';
import { validateDoc } from '../../engine/check.js';
import { convertLegacyState } from '../../engine/legacy.js';
import { rng } from './fuzz.mjs';

const docOf = text => run(text).ed.doc;
const D1 = docOf('1 2 [frac] 5 ▶ + x ^ 2 ▶'), D2 = docOf('[root] 9 ▶ = 3'), D3 = docOf('3 [slanted] 4 ▶ + 2 [mixed] 1 ▶ 3');
const J = v => (v && v.order && v.blocks && !Array.isArray(v.blocks)) ? JSON.stringify({ n: v.nextId, o: v.order, b: v.order.map(id => v.blocks[id]) }) : JSON.stringify(v);
async function newStore() { const s = memoryStore(); await s.apply([{ op: 'put', store: 'books', key: 'k1', value: { id: 'k1', title: 'Maths', meta: { sub: 'Mathematics' }, pages: ['p1', 'p2'] } }]); return s; }

/* ---- A. round trip ---- */
{
  const s = await newStore();
  await savePage(s, 'k1', 'p1', D1, 1000);
  const r = await loadPage(s, 'k1', 'p1');
  check('A1 saved page loads back identical', r.source === 'current' && J(r.doc) === J(D1));
  const e = await loadPage(s, 'k1', 'p9');
  eq('A2 a page never saved is new and empty', e.source + e.doc.order.length, 'new0');
  const rec = await s.get('pages', 'k1/p1');
  check('A3 record carries schema, savedAt and checksum', rec.schema === 2 && rec.savedAt === 1000 && typeof rec.sum === 'string');
}
/* ---- B. atomic writes and crashes ---- */
{
  const s = await newStore(); await savePage(s, 'k1', 'p1', D1, 1);
  s.faults.beforeCommit = true;
  let threw = false; try { await savePage(s, 'k1', 'p1', D2, 2); } catch (e) { threw = true; }
  s.faults.beforeCommit = false;
  const r = await loadPage(s, 'k1', 'p1');
  check('B1 crash before commit: old page intact, nothing half written', threw && J(r.doc) === J(D1) && (await s.get('prev', 'k1/p1')) === undefined);
  s.faults.afterCommit = true;
  try { await savePage(s, 'k1', 'p1', D2, 3); } catch (e) { }
  s.faults.afterCommit = false;
  const r2 = await loadPage(s, 'k1', 'p1');
  check('B2 crash after commit: the new page is whole and the old one is in prev', J(r2.doc) === J(D2) && J(fromRecord(await s.get('prev', 'k1/p1')).doc) === J(D1));
  await savePages(s, [{ bookId: 'k1', pageId: 'p1', doc: D3 }, { bookId: 'k1', pageId: 'p2', doc: D1 }], 4);
  check('B3 several pages go in one write', (await loadPage(s, 'k1', 'p1')).doc.order.length === D3.order.length && (await loadPage(s, 'k1', 'p2')).source === 'current');
}
/* ---- C. damage ---- */
{
  const mk = async () => { const s = await newStore(); await savePage(s, 'k1', 'p1', D1, 1); await savePage(s, 'k1', 'p1', D2, 2); return s; };
  // truncated / changed record -> previous version
  let s = await mk(); const raw = s._raw('pages', 'k1/p1'); raw.blocks[0].row[0].v = 'ZZ';
  let r = await loadPage(s, 'k1', 'p1', 77);
  check('C1 changed record: opens previous version, says so, keeps the damaged copy', r.source === 'previous' && J(r.doc) === J(D1) && r.notice && (await s.keys('quarantine')).length === 1);
  check('C2 the page record is restored from previous', J(fromRecord(await s.get('pages', 'k1/p1')).doc) === J(D1));
  // no previous version -> repaired
  s = await newStore(); await savePage(s, 'k1', 'p1', D3, 1);
  const rec = s._raw('pages', 'k1/p1'); rec.blocks[0].row[0] = { id: rec.blocks[0].row[0].id, type: 'wibble', q: 1 }; rec.sum = 'bad';
  r = await loadPage(s, 'k1', 'p1', 5);
  check('C3 no previous: repaired copy opens, bad node kept visibly as tex', r.source === 'repaired' && validateDoc(r.doc).length === 0 && JSON.stringify(r.doc).includes('wibble') && r.notice);
  check('C4 the damaged original is kept untouched in quarantine', J((await s.get('quarantine', 'k1/p1@5')).record.blocks[0].row[0]) === J({ id: rec.blocks[0].row[0].id, type: 'wibble', q: 1 }));
  // hopeless record
  s = await newStore(); s._set('pages', 'k1/p1', 'garbage');
  r = await loadPage(s, 'k1', 'p1', 9);
  check('C5 hopeless record: empty page, locked, original kept', r.source === 'empty' && r.locked && (await s.get('quarantine', 'k1/p1@9')).record === 'garbage');
  // newer schema
  s = await newStore(); await savePage(s, 'k1', 'p1', D1, 1); s._raw('pages', 'k1/p1').schema = 99;
  const before = J(s._raw('pages', 'k1/p1')); r = await loadPage(s, 'k1', 'p1', 3);
  check('C6 saved by a newer app: not opened, not changed, not quarantined', r.locked && J(s._raw('pages', 'k1/p1')) === before && (await s.keys('quarantine')).length === 0);
}
/* ---- D. repair cases ---- */
{
  const cases = {
    'duplicate ids': { nextId: 5, blocks: [{ id: 'b1', x: 40, y: 128, row: [{ id: 'n2', type: 'char', v: '1', mode: 'math' }, { id: 'n2', type: 'char', v: '2', mode: 'math' }] }] },
    'missing slot': { nextId: 5, blocks: [{ id: 'b1', x: 40, y: 128, row: [{ id: 'n2', type: 'frac', form: 'stacked', num: [] }] }] },
    'bad char': { nextId: 5, blocks: [{ id: 'b1', x: 40, y: 128, row: [{ id: 'n2', type: 'char', v: 7, mode: 'x' }] }] },
    'counter behind ids': { nextId: 1, blocks: [{ id: 'b8', x: 1, y: 2, row: [{ id: 'n9', type: 'char', v: 'a', mode: 'math' }] }] },
    'no coordinates': { nextId: 3, blocks: [{ id: 'b1', row: [] }] },
    'blocks as object': { nextId: 5, blocks: { a: { id: 'b1', x: 1, y: 2, row: [] } } },
    'null inside row': { nextId: 5, blocks: [{ id: 'b1', x: 1, y: 2, row: [null, { id: 'n2', type: 'space' }, 5] }] },
  };
  for (const [name, raw] of Object.entries(cases)) { const r = repairRecord(raw); check('D repair: ' + name, r && validateDoc(r.doc).length === 0, r && validateDoc(r.doc)); }
  eq('D repair: duplicate ids keep both digits', leaf(repairRecord(cases['duplicate ids']).doc), '12');
  /* SAVE-07: two notes with one id, and a node id used in both: each keeps its own id and content, nothing is merged */
  const twin = repairRecord({ nextId: 4, blocks: [{ id: 'b1', x: 68, y: 96, row: [{ id: 'n2', type: 'char', v: 'a', mode: 'math' }] }, { id: 'b1', x: 68, y: 128, row: [{ id: 'n2', type: 'char', v: 'b', mode: 'math' }] }] }).doc;
  check('D repair (SAVE-07): two notes with one id stay two notes, each with its own content', twin.order.length === 2 && new Set(twin.order).size === 2 && leaf(twin) === 'a|b' && validateDoc(twin).length === 0);
  check('D repair: a block without a row list is dropped, not invented', repairRecord({ nextId: 2, blocks: [{ id: 'b1' }] }).doc.order.length === 0);
}
function leaf(doc) { return doc.order.map(id => doc.blocks[id].row.map(n => n.v || '').join('')).join('|'); }
/* ---- E. the saver ---- */
{
  const s = await newStore(); let t = 0; const timers = [];
  const saver = createSaver(s, { delay: 400, now: () => ++t, setTimer: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimer: () => { } });
  saver.dirty('k1', 'p1', D1); saver.dirty('k1', 'p1', D2); saver.dirty('k1', 'p2', D3);
  check('E1 changes wait for the delay (400 ms) and nothing is written yet', timers.every(x => x.ms === 400) && s.writes === 1 && saver.pending() === 2);
  await saver.flush();
  eq('E2 both changed pages were written in ONE write, newest version', s.writes, 2);
  eq('E3 newest version is what was saved', J((await loadPage(s, 'k1', 'p1')).doc), J(D2));
  saver.dirty('k1', 'p1', D2); eq('E4 an unchanged page is not written again', saver.pending(), 0);
  s.faults.beforeCommit = true; let err = null; const sv2 = createSaver(s, { now: () => ++t, setTimer: () => 0, clearTimer: () => { }, onError: e => { err = e; } });
  sv2.dirty('k1', 'p1', D3); await sv2.flush();
  check('E5 a failed save is reported and the page stays pending', err && sv2.pending() === 1);
  s.faults.beforeCommit = false; await sv2.flush();
  check('E6 the next flush retries and succeeds', sv2.pending() === 0 && J((await loadPage(s, 'k1', 'p1')).doc) === J(D3));
  sv2.lock('k1/p1'); sv2.dirty('k1', 'p1', D1); eq('E7 a locked page is never saved over', sv2.pending(), 0);
}
/* ---- F. export / import ---- */
{
  const s = await newStore(); await savePage(s, 'k1', 'p1', D1, 1); await savePage(s, 'k1', 'p2', D3, 2);
  const text = await exportBook(s, 'k1', 5);
  const o = JSON.parse(text); check('F1 export is one JSON file with a format name and all pages', o.format === 'studyfolio-notebook' && o.pages.length === 2);
  const r = await importBook(s, text, 6);
  check('F2 import arrives as a NEW copy, original untouched', r.bookId === 'k1-copy1' && (await s.keys('books')).length === 2 && J((await loadPage(s, 'k1', 'p1')).doc) === J(D1));
  check('F3 imported pages are identical', J((await loadPage(s, r.bookId, 'p2')).doc) === J(D3));
  const r2 = await importBook(s, text, 7); eq('F4 importing again makes another copy', r2.bookId, 'k1-copy2');
  eq('F5 not a notebook file', (await importBook(s, 'hello', 8)).errors[0], 'This file is not a StudyFolio notebook.');
  const newer = JSON.stringify({ ...o, version: 5 }); check('F6 file from a newer app is refused', (await importBook(s, newer, 9)).errors.length === 1);
  const dmg = JSON.parse(text); dmg.pages[0].blocks[0].row[0] = { id: dmg.pages[0].blocks[0].row[0].id, type: 'zzz' }; dmg.pages[0].sum = 'x';
  const r3 = await importBook(s, JSON.stringify(dmg), 10); check('F7 a damaged page inside a file is repaired, the rest is fine', r3.repaired === 1 && r3.skipped === 0 && r3.pages === 2);
  const books = (await s.keys('books')).length; await importBook(s, '{"format":"studyfolio-notebook","version":1,"book":{"id":"z"},"pages":[{"x":1}]}', 11);
  check('F8 an unusable page is skipped and counted, never crashes', (await s.keys('books')).length === books + 1);
}
/* ---- G. backups ---- */
{
  const s = await newStore(); await savePage(s, 'k1', 'p1', D1, 1);
  const day = n => Date.UTC(2026, 11, 1 + n, 12);
  eq('G1 first backup of the day is written', await rollBackup(s, day(0)), true);
  eq('G2 a second call the same day does nothing', await rollBackup(s, day(0) + 5000), false);
  for (let i = 1; i < 10; i++) await rollBackup(s, day(i));
  const keys = await s.keys('backups'); eq('G3 only the newest 7 daily backups are kept', keys.length, 7);
  check('G4 the oldest were removed', keys[0] === '2026-12-04' && keys[6] === '2026-12-10', keys);
  for (let i = 0; i < 5; i++) await backupBeforeMigration(s, 1000 + i);
  eq('G5 only the newest 3 pre-migration copies are kept', (await s.keys('backups')).filter(k => k.startsWith('pre-')).length, 3);
  const b = await restoreBackup(s, '2026-12-10', 99);
  check('G6 restoring brings notebooks back as copies, nothing overwritten', b.restored[0].bookId.startsWith('k1-copy') && J((await loadPage(s, 'k1', 'p1')).doc) === J(D1));
}
/* ---- H. migration framework ---- */
{
  const table = { 2: r => ({ ...r, schema: 3, extra: 1 }), 3: r => ({ ...r, schema: 4, more: 2 }) };
  const src = { schema: 2, blocks: [] }, keep = J(src);
  const m = migrate(src, table, 4);
  check('H1 chain of migrations applied in order', m.rec.schema === 4 && m.rec.extra === 1 && m.rec.more === 2 && m.steps.join() === '2->3,3->4');
  eq('H2 the original record is not modified', J(src), keep);
  check('H3 a missing step is an error, not a guess', migrate({ schema: 1 }, table, 4).errors[0] === 'no migration from schema 1');
  check('H4 a newer record is refused', migrate({ schema: 9 }, table, 4).newer === true);
  check('H5 a migration that throws or skips a version is caught', migrate({ schema: 2 }, { 2: () => { throw new Error('boom'); } }, 3).errors[0].includes('boom') && migrate({ schema: 2 }, { 2: r => r }, 3).errors[0].includes('did not produce'));
}
/* ---- I. reading the current app's notes (dry run) ---- */
{
  const ch = t => ({ l: null, t }), d = l => ({ l }), st = (s, ...r) => ({ s, r });
  const legacy = { books: [{ id: 7, title: 'Old', pages: [[
    { id: 1, x: 40, y: 128, root: [st('frac', [d('1'), d('2')], [d('5')]), d('+'), d('x'), st('sup', [d('2')])] },
    { id: 2, x: 40, y: 160, root: [ch('H'), ch('e'), ch('l'), ch('l'), ch('o'), ch(' '), ch('A')] },
    { id: 3, x: 40, y: 192, root: [st('sup', [d('2')]), d('+'), d('\\pi')] },
    { id: 4, x: 40, y: 224, root: [st('abs', [d('x')]), d('='), st('mat', [d('1')], [d('2')], [d('3')], [d('4')])] },
    { id: 5, x: 40, y: 256, root: [st('nroot', [d('3')], [d('8')]), d('\\times'), st('paren', [d('4'), d('-'), d('1')])] },
    { id: 6, x: 40, y: 288, root: [] },
    { id: 7, x: 40, y: 320, latex: '\\frac{8}{6}\\div{}^{3}\\!/\\!_{5}6-3+\\frac{9^{5/3}+3}{5}-3' },
    { id: 8, x: 40, y: 352, latex: '2\\mathord{3}{}^{1}\\!/\\!_{4}+\\sqrt[3]{x^{2}}' },
    { id: 9, x: 40, y: 384, latex: '\\left(a+b\\right)^{2}=a^{2}+2ab+b^{2}' },
    { id: 10, x: 40, y: 416, latex: '\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}+\\sum_{n=1}^{5}n' },
    { id: 11, x: 40, y: 448, latex: '\\frac{1}{2' },
    { id: 12, x: 40, y: 480, latex: '' },
    { id: 13, x: 40, y: 512, latex: '\\log_{2}8=3' },
  ]] }] };
  const { books, report } = convertLegacyState(legacy);
  const rows = report.books[0].pages[0].blocks, kind = id => rows.find(b => b.id === id).kind;
  const docs = books[0].pages[0];
  check('I1 every converted page is a valid document', validateDoc(docs).length === 0, validateDoc(docs));
  eq('I2 classic fraction, power: fully native', kind(1), 'native');
  eq('I3 classic text: native', kind(2), 'native');
  eq('I4 a script at the start of a note keeps a visible empty base (gap)', docs.blocks[docs.order[2]].row[0].type, 'gap');
  eq('I5 abs and matrix are kept as editable LaTeX (tex), nothing lost', kind(4), 'tex');
  eq('I6 nth root, times, brackets: native', kind(5), 'native');
  eq('I7 empty note stays empty', kind(6), 'empty');
  eq('I8 Hybrid line from his phone: native (stacked, slanted, nested)', kind(7), 'native');
  eq('I9 slanted fraction pattern recognised', JSON.stringify(docs.blocks[docs.order[6]].row.map(n => n.type + (n.form ? ':' + n.form : ''))), JSON.stringify(['frac:stacked', 'char', 'frac:slanted', 'char', 'char', 'char', 'char', 'frac:stacked', 'char', 'char']));
  eq('I10 mixed number recognised, with a root after it', kind(8), 'native');
  eq('I11 brackets with power: native', kind(9), 'native');
  eq('I12 matrix and sum: tex nodes, kept', kind(10), 'tex');
  eq('I13 unbalanced LaTeX: kept whole as one tex node', kind(11), 'whole');
  eq('I14 empty LaTeX is empty', kind(12), 'empty');
  eq('I15 log with subscript: native', kind(13), 'native');
  check('I16 readable content is unchanged for every note', report.totals.changedContent === 0, JSON.stringify(rows.filter(b => !b.same)));
  check('I17 totals add up', report.totals.native + report.totals.tex + report.totals.whole + report.totals.empty === report.totals.blocks);
  check('I18 original notes are never modified', J(legacy).length > 100 && legacy.books[0].pages[0].length === 13);
  check('I19 notes keep their place on the page', docs.blocks[docs.order[0]].x === 40 && docs.blocks[docs.order[0]].y === 128);
}
/* ---- J. random damage never crashes and always gives a valid page ---- */
{
  const r = rng(11); let bad = 0, n = 0;
  const docs = [D1, D2, D3];
  for (let i = 0; i < 400; i++) {
    const s = await newStore(); await savePage(s, 'k1', 'p1', docs[i % 3], 1);
    if (i % 2) await savePage(s, 'k1', 'p1', docs[(i + 1) % 3], 2);
    const raw = s._raw('pages', 'k1/p1'); const text = JSON.stringify(raw);
    let m = text; const k = 1 + Math.floor(r() * 3);
    for (let j = 0; j < k; j++) { const p = Math.floor(r() * m.length); const op = r(); m = op < .4 ? m.slice(0, p) + m.slice(p + 1) : op < .7 ? m.slice(0, p) + String.fromCharCode(33 + Math.floor(r() * 90)) + m.slice(p + 1) : op < .9 ? m.slice(0, p) : m.slice(0, p) + m.slice(p + Math.floor(r() * 20)); }
    let parsed; try { parsed = JSON.parse(m); } catch (e) { parsed = m; }
    s._set('pages', 'k1/p1', parsed);
    try { const l = await loadPage(s, 'k1', 'p1', 5); n++; if (validateDoc(l.doc).length) bad++; if (!['current', 'previous', 'repaired', 'empty', 'locked'].includes(l.source)) bad++; } catch (e) { bad++; console.log(e.message); }
  }
  check('J1 400 randomly damaged records: never a crash, always a valid page', bad === 0 && n === 400, bad);
}
finish();
