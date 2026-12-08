/* The same interface on IndexedDB (a separate database from the notebooks' own, so the lab can never touch them). */
import { STORES } from './store.js';
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export async function idbStore(name = 'studyfolio-engine') {
  const open = indexedDB.open(name, 1);
  open.onupgradeneeded = () => { for (const s of STORES) open.result.createObjectStore(s); };
  const db = await req(open);
  return {
    async get(s, k) { return req(db.transaction(s, 'readonly').objectStore(s).get(k)); },
    async keys(s) { return (await req(db.transaction(s, 'readonly').objectStore(s).getAllKeys())).sort(); },
    apply(ops) {
      return new Promise((ok, no) => {
        const names = [...new Set(ops.map(o => o.store))]; if (!names.length) return ok();
        const tx = db.transaction(names, 'readwrite');
        for (const o of ops) { const os = tx.objectStore(o.store); if (o.op === 'put') os.put(o.value, o.key); else os.delete(o.key); }
        tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error || new Error('write failed'));
      });
    },
    close() { db.close(); },
  };
}
