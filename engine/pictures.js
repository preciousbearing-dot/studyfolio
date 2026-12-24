/* The pictures of the lessons (docs/topics/kit/FORM.md, "pic"): the writer gives facts, this works out the drawing. The same code is asked by
   the checker (tools/check_topic.mjs) and by a pack as it comes in (engine/pack.js), so what cannot be drawn never stands empty in a lesson. */
import { Cannot, text } from './picpen.js';
import * as D from './picdata.js';
import * as S from './picshapes.js';

const T = { line: D.plane, curve: D.plane, bar: D.bar, pie: D.pie, histogram: D.histogram, cumulative: D.cumulative, 'number line': D.numberLine, venn: D.venn, tree: D.tree, mapping: D.mapping, triangle: S.triangle, 'four-sided': S.four, polygon: S.polygon, circle: S.circle, angles: S.angles, bearing: S.bearing, height: S.height, construction: S.construction, solid: S.solid, earth: S.earth };
export const TYPES = Object.keys(T);
const flat = (v, n = { k: 0 }, deep = 0) => { if (deep > 9 || ++n.k > 1500) return false; return v === null || ['number', 'boolean'].includes(typeof v) || typeof v === 'string' && v.length <= 200 || typeof v === 'object' && Object.entries(v).every(([k, q]) => k !== '__proto__' && flat(q, n, deep + 1)); };
/** The facts → { box, items, key, note, tight } or { why }: what stops it, in words for the writer. */
export function picture(type, data) {
  const f = Object.hasOwn(T, type) && T[type]; if (!f) return { why: `there is no picture "${text(type, 30)}": ${TYPES.join(', ')}` }; if (!data || typeof data !== 'object' || Array.isArray(data) || !flat(data)) return { why: 'data holds the facts of the picture' };
  try { const r = f(JSON.parse(JSON.stringify(data))); if (!r.box.every(Number.isFinite) || r.items.some(i => i.some(q => typeof q === 'number' && !Number.isFinite(q) || typeof q === 'string' && /NaN|undefined|Infinity/.test(q)))) return { why: 'these facts give a drawing with no size' }; return r.box[3] > 700 ? { why: 'it would be far too tall' } : { key: [], note: '', ...r }; }
  catch (e) { return { why: e instanceof Cannot ? e.message : `the facts are not in the form this picture takes (${e.message})` }; }
}
