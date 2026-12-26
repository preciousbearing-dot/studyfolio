/* The door to the Classroom for the shell (shell/src/Board.tsx), loaded when a lesson is first watched. Her voice is a recording for each part of a lesson
   (src/voice/<lesson>/<part>.ogg), and beside it when every word's piece is written (.json); both are made by tools/voice. */
import { boardsFor, hasBoards, lasts, sign } from '../engine/boards.js';
import { revision } from '../engine/basics.js';
import { createBoard } from './board.js';
import { MADE } from './made.js';
import { VOICES } from './voices.js';

const got = {};
/* the times of a part's recording, or null when there is none or it was made from other words: then the board goes on by itself, silent. src is null while the
   sound itself has still to be fetched (voices.js) */
const take = async (id, part) => (got[id + part] ??= (async () => { const l = (await boardsFor(id))[part], r = await fetch(`voice/${id}/${part}.json`).catch(() => null), t = r && r.ok ? await r.json().catch(() => null) : null; return t && t.sign === sign(l) ? { take: t } : null; })()), sound = async (id, part) => { const t = await take(id, part); return t && { ...t, src: await VOICES.src(`${id}/${part}`), bytes: await VOICES.bytes(`${id}/${part}`) }; };
/* a class he had made is asked for like the others: its topic's id and its part's */
const made = new Map(), mine = async (id, part) => { const k = `${id}/${part}`; if (!hasBoards(id) && !made.has(k)) made.set(k, await MADE.open(k)); return made.get(k); };
export const ROOM = {
  async load(id, part) { if (hasBoards(id)) return boardsFor(id); made.clear(); const c = await mine(id, part); return c ? { [part]: c.boards } : {}; },
  create: createBoard, take: async (id, part) => { if (hasBoards(id)) return sound(id, part); const c = await mine(id, part); return c && { take: c.take, src: c.src, shows: c.shows }; }, revision,
  /* the sound of a class that comes with the app: fetched, and where it is then. voices: for the row that fetches a whole lesson's */
  async voice(id, part) { const k = `${id}/${part}`; await VOICES.get(k); return VOICES.src(k); }, voices: VOICES,
  /* one quick revision out of the basics: its board alone, and the seconds of its part's recording in which it is said */
  async revise(id) {
    const r = revision(id); if (!r) return null; const l = (await boardsFor('basic'))[r.part], rec = await sound('basic', r.part).catch(() => null), one = { ...r, list: [l[r.n]] }; if (!rec) return one;
    const T = rec.take, t0 = T.boards[r.n].t, end = (T.boards[r.n + 1]?.t ?? T.end) - t0, off = x => Math.max(0, +(x - t0).toFixed(3)), b = T.boards[r.n];
    return { ...one, src: rec.src, bytes: rec.bytes, take: { skip: t0, end, boards: [{ t: 0, s: b.s.map((x, i) => (i ? off(x) : 0)), a: b.a.map(p => p.map(off)) }], laughs: (T.laughs || []).filter(([x]) => x >= t0 && x < t0 + end).map(p => p.map(off)), env: (T.env || '').slice(Math.round(t0 * 15), Math.round((t0 + end) * 15)) } };
  },
  minutes: async id => !hasBoards(id) ? Object.fromEntries(Object.entries(DATA.classes || {}).filter(([k]) => k.startsWith(id + '/')).map(([k, c]) => [k.slice(id.length + 1), Math.max(1, Math.round(c.secs / 60))])) : Object.fromEntries(await Promise.all(Object.entries(await boardsFor(id)).map(async ([k, l]) => { const t = await take(id, k).catch(() => null); return [k, Math.max(1, Math.round((t ? t.take.end : lasts(l)) / 60))]; }))),
};
