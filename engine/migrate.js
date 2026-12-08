/* Saved-data versions. A record carries its schema number; each migration is a pure function from version N to N+1
   (no I/O, easy to test with fixture files). Schema 2 is the first version of the new engine, so the table is empty today.
   A record from a NEWER app is never touched: it is refused with a clear message. */
import { SCHEMA } from './serialize.js';
export const MIGRATIONS = {};
export function migrate(rec, table = MIGRATIONS, target = SCHEMA) {
  if (!rec || typeof rec !== 'object') return { errors: ['record is not an object'] };
  let r = rec, v = r.schema;
  if (!Number.isInteger(v)) return { errors: ['record has no schema number'] };
  if (v > target) return { errors: ['saved by a newer version of the app (schema ' + v + ')'], newer: true };
  const steps = [];
  while (v < target) {
    const f = table[v];
    if (!f) return { errors: ['no migration from schema ' + v] };
    try { r = f(structuredClone(r)); } catch (e) { return { errors: ['migration from ' + v + ' failed: ' + e.message] }; }
    if (!r || r.schema !== v + 1) return { errors: ['migration from ' + v + ' did not produce schema ' + (v + 1)] };
    steps.push(v + '->' + (v + 1)); v++;
  }
  return { rec: r, steps };
}
