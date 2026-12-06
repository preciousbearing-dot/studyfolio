/* Saving and loading. The format carries a schema number so old data can be migrated by tested functions. */
import { validateDoc } from './check.js';
export const SCHEMA = 2;
export const toJSON = doc => JSON.stringify({ schema: SCHEMA, nextId: doc.nextId, order: doc.order, blocks: doc.order.map(id => doc.blocks[id]) });
export function fromJSON(text) {
  let o; try { o = JSON.parse(text); } catch (e) { return { errors: ['not valid JSON'] }; }
  if (o.schema !== SCHEMA) return { errors: ['unsupported schema ' + o.schema] };
  const doc = { nextId: o.nextId, order: o.order, blocks: Object.fromEntries((o.blocks || []).map(b => [b.id, b])) };
  const errors = validateDoc(doc);
  return errors.length ? { errors, doc } : { doc };
}
