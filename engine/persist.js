/* Saving and loading pages safely.
   - every write is one atomic call; the old version of a page moves to `prev` in the same call
   - a record carries a checksum and is validated on load
   - a record that fails is copied to `quarantine` untouched; the page opens from `prev`, or from a repaired copy, or empty (and is then locked so the damaged original is never overwritten by accident) */
import { SCHEMA } from './serialize.js';
import { validateDoc } from './check.js';
import { createDoc } from './doc.js';
import { migrate } from './migrate.js';
import { CONSTRUCTS, SCRIPTS, INK_NAMES, needSlots } from './registry.js';

export const pkey = (bookId, pageId) => bookId + '/' + pageId;
function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); }
const sumOf = (blocks, order, nextId) => fnv(JSON.stringify([blocks, order, nextId]));

export function toRecord(bookId, pageId, doc, now) {
  const blocks = doc.order.map(id => doc.blocks[id]);
  return { schema: SCHEMA, bookId, pageId, savedAt: now, nextId: doc.nextId, order: doc.order.slice(), blocks, sum: sumOf(blocks, doc.order, doc.nextId) };
}
/* a stored record -> { doc } or { errors } */
export function fromRecord(raw) {
  const m = migrate(raw); if (m.errors) return { errors: m.errors, newer: m.newer };
  const rec = m.rec;
  if (!Array.isArray(rec.blocks) || !Array.isArray(rec.order)) return { errors: ['blocks or order missing'] };
  if (rec.sum !== sumOf(rec.blocks, rec.order, rec.nextId)) return { errors: ['checksum does not match (the record changed or was cut short)'] };
  const doc = { nextId: rec.nextId, order: rec.order, blocks: Object.fromEntries(rec.blocks.map(b => [b && b.id, b])) };
  const errors = validateDoc(doc);
  return errors.length ? { errors } : { doc };
}

/* ---- repair: keep what can be kept; anything unusable becomes a visible tex node, never silently dropped ---- */
export function repairRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const src = Array.isArray(raw.blocks) ? raw.blocks : (raw.blocks && typeof raw.blocks === 'object' ? Object.values(raw.blocks) : []);
  let max = 0; const bump = id => { const m = /^[a-z](\d+)$/.exec(String(id)); if (m) max = Math.max(max, +m[1]); };
  src.forEach(b => { if (b) { bump(b.id); (function w(r) { if (Array.isArray(r)) r.forEach(n => { if (n) { bump(n.id); for (const k of new Set(['num', 'den', 'whole', 'index', 'rad', 'body', ...Object.values(CONSTRUCTS).flatMap(c => c.slots), ...SCRIPTS])) w(n[k]); } }); })(b.row); } });
  let next = Math.max(max + 1, Number.isInteger(raw.nextId) ? raw.nextId : 1);
  const seen = new Set(); let repairs = 0;
  const fresh = p => p + (next++);
  const nid = (id, p) => { if (typeof id === 'string' && new RegExp('^' + p + '\\d+$').test(id) && !seen.has(id)) { seen.add(id); return id; } const f = fresh(p); seen.add(f); repairs++; return f; };
  const fix = n => {
    if (!n || typeof n !== 'object' || Array.isArray(n)) { repairs++; return null; }
    const id = nid(n.id, 'n'); let out;
    const rows = keys => keys.forEach(k => { out[k] = Array.isArray(n[k]) ? fixRow(n[k]) : (repairs++, []); });
    const c = CONSTRUCTS[n.type];
    if (n.type === 'char' && typeof n.v === 'string' && n.v) out = { id, type: 'char', v: n.v, mode: n.mode === 'text' ? 'text' : 'math' };
    else if (n.type === 'space' || n.type === 'gap') out = { id, type: n.type };
    else if (n.type === 'tex' && typeof n.src === 'string') out = { id, type: 'tex', src: n.src };
    else if (c) {
      out = { id, type: n.type };
      if (n.type === 'frac') out.form = n.form === 'slanted' ? 'slanted' : 'stacked';
      if (n.type === 'paren') { out.open = typeof n.open === 'string' ? n.open : '('; out.close = typeof n.close === 'string' ? n.close : ')'; }
      if (c.fields) for (const [k, [ok, d, mend]] of Object.entries(c.fields)) { const good = ok(n[k]); out[k] = good ? n[k] : (mend && mend(n[k])) || d; if (!good) repairs++; }
      rows(n.type === 'root' ? c.slots.filter(s => s !== 'index' || n.index !== undefined) : needSlots(out));
    } else { repairs++; out = { id, type: 'tex', src: String(JSON.stringify(n)).slice(0, 60) }; }
    for (const s of SCRIPTS) if (n[s] !== undefined && out.type !== 'space') out[s] = Array.isArray(n[s]) ? fixRow(n[s]) : (repairs++, []);
    if (INK_NAMES.includes(n.ink)) out.ink = n.ink; else if (n.ink !== undefined) repairs++;
    return out;
  };
  const fixRow = r => r.map(fix).filter(Boolean);
  const blocks = [];
  for (const b of src) {
    if (!b || typeof b !== 'object' || !Array.isArray(b.row)) { repairs++; continue; }
    const id = nid(b.id, 'b');
    const nb = { ...Object.fromEntries(Object.entries(b).filter(([k]) => k !== 'row' && k !== 'id' && ['x', 'y', 'meta', 'legacy', 'look', 'cont', 'sp', 'num', 'ask'].includes(k))), id, x: Number.isFinite(b.x) ? b.x : 34, y: Number.isFinite(b.y) ? b.y : 96, row: fixRow(b.row) };
    blocks.push(nb);
  }
  const doc = { nextId: next, order: blocks.map(b => b.id), blocks: Object.fromEntries(blocks.map(b => [b.id, b])) };
  return validateDoc(doc).length ? null : { doc, repairs };
}

/* ---- save ---- */
export async function savePages(store, items, now) {
  const ops = [];
  for (const { bookId, pageId, doc } of items) {
    const k = pkey(bookId, pageId), cur = await store.get('pages', k);
    if (cur !== undefined) ops.push({ op: 'put', store: 'prev', key: k, value: cur });
    ops.push({ op: 'put', store: 'pages', key: k, value: toRecord(bookId, pageId, doc, now) });
  }
  if (ops.length) await store.apply(ops);
}
export const savePage = (store, bookId, pageId, doc, now) => savePages(store, [{ bookId, pageId, doc }], now);

/* ---- load ---- */
export async function loadPage(store, bookId, pageId, now = Date.now()) {
  const k = pkey(bookId, pageId), raw = await store.get('pages', k);
  if (raw === undefined) return { doc: createDoc(), source: 'new', notice: null };
  const a = fromRecord(raw);
  if (a.doc) return { doc: a.doc, source: 'current', notice: null };
  if (a.newer) return { doc: createDoc(), source: 'locked', locked: true, notice: 'This page was saved by a newer version of StudyFolio. Update the app to open it. Nothing was changed.' };
  const qkey = k + '@' + now;
  const ops = [{ op: 'put', store: 'quarantine', key: qkey, value: { at: now, errors: a.errors.slice(0, 20), record: raw } }];
  const prevRaw = await store.get('prev', k), b = prevRaw !== undefined ? fromRecord(prevRaw) : null;
  if (b && b.doc) {
    ops.push({ op: 'put', store: 'pages', key: k, value: prevRaw });
    await store.apply(ops);
    return { doc: b.doc, source: 'previous', notice: 'This page could not be read, so its previous saved version was opened. The damaged copy is kept.', quarantine: qkey };
  }
  await store.apply(ops);
  const r = repairRecord(raw);
  if (r) return { doc: r.doc, source: 'repaired', notice: 'This page was damaged. It was repaired as far as possible; the original is kept.', quarantine: qkey, repairs: r.repairs };
  return { doc: createDoc(), source: 'empty', locked: true, notice: 'This page could not be opened. The original is kept safe and nothing will overwrite it.', quarantine: qkey };
}

/* ---- the saver: collects changes, writes them 400 ms after the last one, all changed pages in one call ---- */
export function createSaver(store, o = {}) {
  const delay = o.delay ?? 400, now = o.now || Date.now, setT = o.setTimer || setTimeout, clrT = o.clearTimer || clearTimeout;
  const pending = new Map(), saved = new Map(), locked = new Set(); let timer = null, chain = Promise.resolve();
  const S = {
    lastError: null, writes: 0,
    dirty(bookId, pageId, doc) {
      const k = pkey(bookId, pageId); if (locked.has(k) || saved.get(k) === doc) { pending.delete(k); return; }
      pending.set(k, { bookId, pageId, doc }); clrT(timer); timer = setT(() => { S.flush(); }, delay);
    },
    lock: k => locked.add(k), unlock: k => locked.delete(k), remember: (bookId, pageId, doc) => saved.set(pkey(bookId, pageId), doc),
    pending: () => pending.size,
    flush() {
      clrT(timer); timer = null;
      chain = chain.then(async () => {
        if (!pending.size) return;
        const items = [...pending.values()];
        try { await savePages(store, items, now()); for (const it of items) { saved.set(pkey(it.bookId, it.pageId), it.doc); if (pending.get(pkey(it.bookId, it.pageId)) === it) pending.delete(pkey(it.bookId, it.pageId)); } S.writes++; S.lastError = null; }
        catch (e) { S.lastError = e; if (o.onError) o.onError(e); }   /* the pages stay pending; the next flush tries again */
      });
      return chain;
    },
  };
  return S;
}
