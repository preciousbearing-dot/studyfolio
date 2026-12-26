/* Where the words of a lesson for the board come from: one that is built into the app ('quad'), or a folder of classes beside the topic packs, one file
   for each part ('../studyfolio-topics/classes/indices': multiply.json is the boards of the part multiply; multiply.take.json and multiply.ogg are made here). */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { boardsFor, hasBoards } from '../../engine/boards.js';
export const outside = id => existsSync(id) && statSync(id).isDirectory();
export async function lessonOf(id) {
  if (!outside(id)) { if (!hasBoards(id)) throw new Error(`no lesson and no folder: ${id}`); return boardsFor(id); }
  return Object.fromEntries(readdirSync(id).filter(f => /^[a-z][a-z0-9]{0,19}\.json$/.test(f)).sort().map(f => [f.slice(0, -5), JSON.parse(readFileSync(join(id, f), 'utf8'))]));
}
