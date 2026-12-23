/* The door to the Classroom for the shell (shell/src/Board.tsx), loaded when a lesson is first watched. Her voice is a recording for each part of a lesson
   (src/voice/<lesson>/<part>.ogg), and beside it when every word's piece is written (.json); both are made by tools/voice. */
import { boardsFor, lasts, sign } from '../engine/boards.js';
import { createBoard } from './board.js';

const got = {};
/* the times of a part's recording, or null when there is none or it was made from other words: then the board goes on by itself, silent */
const take = async (id, part) => (got[id + part] ??= (async () => { const l = (await boardsFor(id))[part], r = await fetch(`voice/${id}/${part}.json`).catch(() => null), t = r && r.ok ? await r.json().catch(() => null) : null; return t && t.sign === sign(l) ? { take: t, src: `voice/${id}/${part}.ogg` } : null; })());
export const ROOM = {
  load: boardsFor, create: createBoard, take,
  minutes: async id => Object.fromEntries(await Promise.all(Object.entries(await boardsFor(id)).map(async ([k, l]) => { const t = await take(id, k).catch(() => null); return [k, Math.max(1, Math.round((t ? t.take.end : lasts(l)) / 60))]; }))),
};
