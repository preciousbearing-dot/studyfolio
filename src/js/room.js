/* The door to the Classroom for the shell (shell/src/Board.tsx), loaded when a lesson is first watched. */
import { boardsFor, lasts } from '../engine/boards.js';
import { createBoard } from './board.js';
import { VOICE } from './voice.js';

export const ROOM = {
  load: boardsFor, create: createBoard, again: VOICE.again,
  minutes: async id => Object.fromEntries(Object.entries(await boardsFor(id)).map(([k, l]) => [k, Math.max(1, Math.round(lasts(l) / 60))])),
};
