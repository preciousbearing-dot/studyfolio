/* <lesson> is one of the app's, or a folder of classes (from.mjs). What is said in each part of a lesson, for the voice, and the pen tied to it afterwards.
     node tools/voice/script.mjs say <lesson>                       → { part: { sign, turns: [{ style, text, words }] } }
     node tools/voice/script.mjs boards | marks <lesson>            → the boards as they are; the words of every step and where the marks stand
     node tools/voice/script.mjs tie <lesson> <part> <times.json>   times: { words: [[start, end]], onset: [], end, laughs }, need: [...]  → what the board plays */
import { readFileSync } from 'node:fs';
import { parse, sign, bind } from '../../engine/boards.js';
import { lessonOf } from './from.mjs';
import { tie } from '../../engine/tie.js';
const [, , cmd, id, part, file] = process.argv, all = await lessonOf(id);
/* the letter a is read as a letter only when it is written large */
const LETTER = /(?<!with )\ba(?= (x|squared|cubed|is|to the|times|over|equals|plus|minus|c|comma)\b|[,.?!])|(?<=\b(over|two|four|by|is|of) )a(?= long)|(?<=\b(over|two|four|by) )a\b(?! (half|quarter))/g;
if (cmd === 'boards') console.log(JSON.stringify(all));
else if (cmd === 'marks') console.log(JSON.stringify(Object.fromEntries(Object.entries(all).map(([k, b]) => [k, b.map(x => ({ w: x.s.map(s => parse(s[0]).words), m: bind(x).marks }))]))));
else if (cmd === 'say') console.log(JSON.stringify(Object.fromEntries(Object.entries(all).map(([k, bs]) => [k, { sign: sign(bs), turns: bs.flatMap(b => b.s.map(s => { const p = parse(s[0]); return { style: p.style, words: p.words, laughs: p.laughs, text: s[0].replace(/^\[[^\]]*\]\s*/, '').replace(/\{[^{|}]*\|([^{|}]*)\}/g, '$1').replace(LETTER, 'A').replace(/\s+/g, ' ').trim() }; })) }]))));
else { const { need, words, onset, end, laughs } = JSON.parse(readFileSync(file, 'utf8')), r = tie(all[part], need, { words, onset: i => onset[i], end, laughs }); console.log(JSON.stringify({ sign: sign(all[part]), ...r })); }
