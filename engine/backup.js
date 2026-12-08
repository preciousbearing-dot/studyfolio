/* Export, import and backups. An export is one JSON file holding a notebook and all its pages (ink data is added in a later phase).
   Importing never overwrites: the notebook arrives as a new copy. */
import { pkey, fromRecord, repairRecord, toRecord } from './persist.js';

export const FORMAT = 'studyfolio-notebook';
const day = now => new Date(now).toISOString().slice(0, 10);

export async function exportBook(store, bookId, now = Date.now()) {
  const book = await store.get('books', bookId); if (!book) throw new Error('no such notebook');
  const pages = [];
  for (const pageId of book.pages) { const r = await store.get('pages', pkey(bookId, pageId)); if (r !== undefined) pages.push(r); }
  return JSON.stringify({ format: FORMAT, version: 1, exportedAt: now, book, pages });
}
/* returns { bookId, pages, repaired, skipped, errors } and writes one atomic batch */
export async function importBook(store, text, now = Date.now()) {
  let o; try { o = JSON.parse(text); } catch (e) { return { errors: ['This file is not a StudyFolio notebook.'] }; }
  if (!o || o.format !== FORMAT || !o.book || !Array.isArray(o.pages)) return { errors: ['This file is not a StudyFolio notebook.'] };
  if (o.version > 1) return { errors: ['This notebook was exported by a newer version of StudyFolio. Update the app first.'] };
  const have = new Set(await store.keys('books'));
  let bookId = String(o.book.id), n = 1; while (have.has(bookId)) bookId = o.book.id + '-copy' + n++;
  const ops = [], pageIds = []; let repaired = 0, skipped = 0;
  for (const raw of o.pages) {
    let doc, how = 'ok'; const a = fromRecord(raw);
    if (a.doc) doc = a.doc; else { const r = repairRecord(raw); if (r) { doc = r.doc; how = 'repaired'; repaired++; } else { skipped++; continue; } }
    const pageId = raw.pageId; pageIds.push(pageId);
    ops.push({ op: 'put', store: 'pages', key: pkey(bookId, pageId), value: toRecord(bookId, pageId, doc, now) });
  }
  const book = { ...o.book, id: bookId, title: bookId === o.book.id ? o.book.title : (o.book.title || 'Notebook') + ' (imported)', pages: pageIds };
  ops.push({ op: 'put', store: 'books', key: bookId, value: book });
  await store.apply(ops);
  return { bookId, pages: pageIds.length, repaired, skipped, errors: [] };
}

/* one backup per day (the first save of the day), the newest `keep` days are kept */
export async function rollBackup(store, now = Date.now(), keep = 7) {
  const k = day(now), have = await store.keys('backups');
  if (have.includes(k)) return false;
  const books = []; for (const id of await store.keys('books')) books.push(JSON.parse(await exportBook(store, id, now)));
  const ops = [{ op: 'put', store: 'backups', key: k, value: { at: now, kind: 'daily', books } }];
  const dailies = have.filter(x => /^\d{4}-\d\d-\d\d$/.test(x)).concat(k).sort().reverse();
  for (const old of dailies.slice(keep)) ops.push({ op: 'del', store: 'backups', key: old });
  await store.apply(ops); return true;
}
/* before any migration: a full copy that is kept (the newest 3) */
export async function backupBeforeMigration(store, now = Date.now(), keep = 3) {
  const books = []; for (const id of await store.keys('books')) books.push(JSON.parse(await exportBook(store, id, now)));
  const k = 'pre-migration-' + String(now).padStart(15, '0');
  const ops = [{ op: 'put', store: 'backups', key: k, value: { at: now, kind: 'pre-migration', books } }];
  const olds = (await store.keys('backups')).filter(x => x.startsWith('pre-migration-')).concat(k).sort().reverse();
  for (const old of olds.slice(keep)) ops.push({ op: 'del', store: 'backups', key: old });
  await store.apply(ops); return k;
}
/* restoring brings every notebook in the backup back as new copies; nothing existing is overwritten */
export async function restoreBackup(store, key, now = Date.now()) {
  const b = await store.get('backups', key); if (!b) return { errors: ['no such backup'] };
  const out = []; for (const exp of b.books) out.push(await importBook(store, JSON.stringify(exp), now));
  return { restored: out };
}
