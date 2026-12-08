/* Storage adapter: a few named stores of key -> record, with ONE atomic write call.
   memoryStore is used by the tests (it can simulate a crash before or after a commit); idb.js has the same interface for the phone.
   Stores: books, pages, prev, quarantine, backups, journal. */
export const STORES = ['books', 'pages', 'prev', 'quarantine', 'backups', 'journal'];
const clone = v => v === undefined ? undefined : structuredClone(v);

export function memoryStore() {
  const data = Object.fromEntries(STORES.map(s => [s, new Map()]));
  const store = {
    faults: { beforeCommit: false, afterCommit: false }, writes: 0,
    async get(s, k) { return clone(data[s].get(k)); },
    async keys(s) { return [...data[s].keys()].sort(); },
    /* ops: [{op:'put',store,key,value} | {op:'del',store,key}] -- all or nothing */
    async apply(ops) {
      for (const o of ops) if (!data[o.store]) throw new Error('no store ' + o.store);
      if (store.faults.beforeCommit) throw new Error('crash before commit');
      for (const o of ops) { if (o.op === 'put') data[o.store].set(o.key, clone(o.value)); else data[o.store].delete(o.key); }
      store.writes++;
      if (store.faults.afterCommit) throw new Error('crash after commit');
    },
    /* test helpers */
    _raw: (s, k) => data[s].get(k),
    _set: (s, k, v) => data[s].set(k, v),
  };
  return store;
}
