/* The door to School's lessons for the shell (shell/src/Lesson.tsx), loaded when a topic is first opened: the packages of engine/lessons.js, the
   packs of src/js/topics.js, and their maths drawn in his own writing. A lesson is asked for by its topic in School; when several lessons belong to one
   topic, the others are "topic#pack id". */
import { lessonFor, keyOf, pieces, plain } from '../engine/lessons.js';
import { hasBoard } from '../engine/boards.js';
import { BASICS } from '../engine/basics.js';
import { toLesson, okId, schoolOf } from '../engine/pack.js';
import { TOPICS } from './topics.js';
import { MADE } from './made.js';
import { show } from './oneline.js';
import { picture } from '../engine/pictures.js';
import { solved } from '../engine/again.js';
import { BACK } from './comeback.js';

const cut = what => { const i = what.indexOf('#'); return i < 0 ? [what, ''] : [what.slice(0, i), what.slice(i + 1)]; };
const own = what => { const [t, id] = cut(what); return id ? null : lessonFor(t); };
/* the lessons of a topic, by the names they are asked for */
async function all(topic) { if (lessonFor(topic)) return [topic]; const l = await TOPICS.forTopic(topic); return l.map((id, i) => (i ? `${topic}#${id}` : topic)); }
async function packOf(what) { const [t, id] = cut(what), k = id ? (okId(id) ? id : '') : (await TOPICS.forTopic(t))[0]; return k ? TOPICS.pack(k) : null; }
const basic = k => ({ t: BASICS[k][0], k });
async function load(what) {
  const o = own(what); if (o) { const l = await o.load(); return { ...l, needs: (o.needs || []).map(basic) }; }
  const p = await packOf(what); if (!p) throw new Error('not here'); const l = toLesson(p.pack), news = TOPICS.news(p.pack), needs = [];
  /* what it leans on: one of the basics, or an earlier topic; one that is not on the phone is not shown */
  for (const n of p.pack.needs) { const b = n.startsWith('basic-') ? n.slice(6) : ''; if (b) { if (Object.hasOwn(BASICS, b)) needs.push(basic(b)); continue; } const mine = schoolOf(n).find(lessonFor); if (mine) { needs.push({ t: mine, what: mine }); continue; } const q = okId(n) && await TOPICS.pack(n); if (q) needs.push({ t: q.pack.topic, what: `${q.pack.topic}#${n}` }); }
  return { ...l, needs, pack: true, changed: TOPICS.changed(l.id), ...(news ? { news } : {}) };
}
export const LESSONS = {
  again: BACK, solved, idOf: async what => { const [t, id] = cut(what); return id || (lessonFor(t) ? lessonFor(t).id : (await TOPICS.forTopic(t))[0] || ''); },
  all, load, board: (id, part) => hasBoard(id, part) || (!!part && MADE.has(`${id}/${part}`)), maker: () => import('./maker.js').then(m => m.MAKER), recorded: () => import('./recorded.js').then(async m => { await m.REC.start(); void m.REC.look(); return m.REC; }), key: keyOf, pieces, plain, show, picture, topics: TOPICS,
  practice: async what => { const o = own(what); if (o) { const make = await o.practice(); return async part => make(part); } const p = await packOf(what); return part => (p ? TOPICS.practice(p.pack.id, part) : []); },
};
