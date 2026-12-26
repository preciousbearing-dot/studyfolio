/* What comes back today (SCH-07), for Home, School and the exercises: the rules are engine/again.js, the questions come from the packs on the phone and from
   the lessons' own practice. By itself, because Home asks it at every start and may bring in no lesson and no calculator (DESK-08). */
import { lessonFor } from '../engine/lessons.js';
import { okId, met } from '../engine/pack.js';
import { TOPICS } from './topics.js';
import * as AG from '../engine/again.js';

/* the kinds of the questions he has had, from the packs that are on the phone: only those he has questions of are read */
async function kinds() {
  const ids = new Set(); for (const b of DATA.books) for (const s of Object.values(b.sets || {})) if (s.sub) for (const q of s.qs) if (q.src) ids.add(q.src.split('/')[0]);
  const m = new Map(); for (const id of ids) { const p = okId(id) && await TOPICS.pack(id).catch(() => null); if (p) for (const q of [...(p.kept || []), ...p.pack.questions]) for (const i of [q.id, ...(q.was || [])]) m.set(id + '/' + i, q.kind); } return src => m.get(src) || '';
}
export const BACK = {
  KEY: AG.KEY, TITLE: AG.TITLE,
  /* → { now: how many have come back by today, topics, next: when the next ones come (0: none), later: how many are still to come, open: a set not handed in } */
  async state(at = Date.now()) {
    const l = AG.coming(DATA.books, await kinds()), now = l.filter(x => x.due <= at), rest = l.filter(x => x.due > at), o = AG.open(DATA.books); if (window.WORK) WORK.back = now.length;
    return { now: Math.min(AG.MOST, now.length), topics: [...new Set(AG.turns(now).map(x => x.topic).filter(Boolean))], next: rest.length ? rest[0].due : 0, later: rest.length, open: o ? { id: o.b.id, sid: o.sid } : null };
  },
  /* the questions of today: for each one he missed another of its kind, and the same one only when there is no other */
  async questions(at = Date.now()) {
    const out = [], had = new Set(); for (const x of AG.turns(AG.due(DATA.books, await kinds(), at))) {
      const l = x.last, on = x.topic; let q = null;
      if (x.skill.startsWith('k:')) { const id = l.src.split('/')[0], p = await TOPICS.pack(id), n = met(DATA.books, id), r = p && AG.similar(p.pack, l, i => (n.get(i) || 0) + (had.has(id + '/' + i) ? 99 : 0)); if (r) q = { t: r.t, a: r.a, src: `${id}/${r.id}`, ...(r.lead ? { lead: r.lead } : {}) }; }
      else if (x.skill.startsWith('p:')) { const key = x.skill.slice(2), [id, part] = [key.slice(0, key.indexOf('-')), key.slice(key.indexOf('-') + 1)], o = id === 'quad' ? lessonFor('Quadratic equations') : lessonFor('The basics'), make = o && await o.practice(), r = make ? make(part).filter(y => y.t !== l.t) : []; if (r.length) { const y = r[Math.floor(Math.random() * r.length)]; q = { t: y.t, a: y.a, of: key, ...(y.lead ? { lead: y.lead } : {}) }; } }
      if (!q) q = { t: l.t, ...(l.a ? { a: l.a } : {}), ...(l.lead ? { lead: l.lead } : {}), ...(l.src ? { src: l.src } : {}), ...(x.skill.startsWith('p:') ? { of: x.skill.slice(2) } : {}) };
      if (q.src) had.add(q.src); out.push({ ...q, ...(on ? { on } : {}) });
    } return out;
  },
};
