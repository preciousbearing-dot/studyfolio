/* Making a test (SCH-08) and saying what to study after it, for the shell (shell/src/Exam.tsx) and for the results in the notebook (exercise.js). The rules
   are engine/exam.js. Its questions are those of the topics on this phone, and the ones the app makes for Quadratic equations. Loaded when asked for. */
import * as E from '../engine/exam.js';
import { lessonFor } from '../engine/lessons.js';
import { TOPICS } from './topics.js';

const QUAD = 'Quadratic equations', heads = () => TOPICS.heads();
const quadHead = async () => { const l = await lessonFor(QUAD).load(); return { l, id: 'quad', topic: QUAD, classes: [...new Set(l.parts.flatMap(p => p.cls))], exams: [...new Set(l.parts.flatMap(p => p.ex))] }; };
const fits = (h, o) => (!o.cls || !(h.classes || []).length || h.classes.includes(o.cls)) && (!o.exam || (h.exams || []).includes(o.exam));
/* the ones the app makes: two new ones of every part that has practice */
async function quad(o) {
  const h = await quadHead(); if (!fits(h, o)) return null; const make = await lessonFor(QUAD).practice(), questions = [];
  for (const p of h.l.parts) { if (p.id === 'all') continue; const l = make(p.id) || []; for (const [i, q] of [l[0], l[l.length - 1]].entries()) if (q && q.a) questions.push({ id: `${p.id}-${i}`, kind: p.id, level: i + (p.id === 'what' || p.id === 'zero' ? 1 : 2), t: q.t, a: q.a, lead: q.lead, of: 'quad-' + p.id }); }
  return { ...h, questions };
}
const count = () => { const m = new Map(); for (const b of DATA.books) for (const s of Object.values(b.sets || {})) for (const q of s.qs) if (q.src) m.set(q.src, (m.get(q.src) || 0) + 1); return m; };
const kinds = new Map();
export const EXAMROOM = {
  KEY: E.KEY, SIZES: E.SIZES, EXAMS: E.EXAMS, spent: E.spent, result: E.result,
  /* the topics a test could be made from → their names. o: { cls: 'SS1' or '', exam: 'WAEC' or '' } */
  async topics(o = {}) { return [...await heads(), await quadHead()].filter(h => fits(h, o)).map(h => h.topic); },
  /* → { qs, mins } ; qs is empty when there is nothing to ask */
  async make(o = {}) {
    const l = []; for (const h of (await heads()).filter(x => fits(x, o))) { const p = await TOPICS.pack(h.id).catch(() => null); if (p) l.push(p.pack); } const q = await quad(o); if (q) l.push(q);
    const n = (E.SIZES.find(s => s[0] === o.size) || E.SIZES[0])[2], had = count(), qs = E.pick(l, { n, exam: '', met: s => had.get(s) || 0 }); return { qs, mins: E.minutes(qs) };
  },
  /* the test he has not handed in: { id: the notebook, sid } or null */
  open() { for (const b of DATA.books) for (const [sid, s] of Object.entries(b.sets || {})) if (E.running(s)) return { id: b.id, sid }; return null; },
  /* the parts of lessons that teach what he missed */
  async next(set) {
    const at = new Map(); for (const q of set.qs) {
      if (q.of && q.of.startsWith('quad-')) { const l = (await quadHead()).l, p = l.parts.find(x => 'quad-' + x.id === q.of); if (p) at.set(q.id, { topic: QUAD, id: p.id, t: p.t }); continue; }
      if (!q.src) continue; const [id, i] = q.src.split('/'), p = await TOPICS.pack(id).catch(() => null); if (!p) continue; let k = kinds.get(p.pack); if (!k) { k = new Map([...(p.kept || []), ...p.pack.questions].flatMap(x => [x.id, ...(x.was || [])].map(y => [y, x.kind]))); kinds.clear(); kinds.set(p.pack, k); }
      const m = p.pack.map.find(x => x.id === k.get(i)), part = m && p.pack.parts.find(x => x.id === m.part); if (part) at.set(q.id, { topic: p.pack.topic, id: part.id, t: part.t });
    } return E.next(set, q => at.get(q.id) || null);
  },
};
