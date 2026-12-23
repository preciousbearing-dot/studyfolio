/* The door to School's lessons for the shell (shell/src/Lesson.tsx), loaded when a topic is first opened: the packages of engine/lessons.js, and
   their maths drawn in his own writing. */
import { lessonFor, keyOf, pieces, plain } from '../engine/lessons.js';
import { hasBoards } from '../engine/boards.js';
import { show } from './oneline.js';

export const LESSONS = {
  has: topic => !!lessonFor(topic), board: hasBoards, load: topic => lessonFor(topic).load(), key: keyOf, pieces, plain, show,
  practice: async topic => { const make = await lessonFor(topic).practice(); return part => make(part); },
};
