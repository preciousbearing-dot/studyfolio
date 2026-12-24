/* The door to School's lessons for the shell (shell/src/Lesson.tsx), loaded when a topic is first opened: the packages of engine/lessons.js, and
   their maths drawn in his own writing. */
import { lessonFor, keyOf, pieces, plain } from '../engine/lessons.js';
import { hasBoards } from '../engine/boards.js';
import { BASICS } from '../engine/basics.js';
import { show } from './oneline.js';

const needs = topic => ((lessonFor(topic) || {}).needs || []).map(k => [k, BASICS[k][0]]);
export const LESSONS = {
  needs,
  has: topic => !!lessonFor(topic), board: hasBoards, load: topic => lessonFor(topic).load(), key: keyOf, pieces, plain, show,
  practice: async topic => { const make = await lessonFor(topic).practice(); return part => make(part); },
};
