/* The drawings of a class, worked out and never guessed. Everything of docs/topics/kit/FORM.md under "pic" can be drawn: triangles, circles, solids,
   constructions, bearings, graphs, charts, Venn and tree diagrams, the earth, number lines and the rest.
     node tools/voice/draw.mjs list                              every picture the topics have, by topic and part
     node tools/voice/draw.mjs circle-theorems centre [2]        the picture of that part (the second one), ready for the board
     node tools/voice/draw.mjs '{"type":"triangle","data":{...}}'   one of your own, from its facts
   On the first line stands the figure for ['f', ...]. Below it, every piece with its name, in the order it is best drawn: ['d', '#AB #BC'].
   Topics are read from topics/ (the ones that are out). For a journey of bearings with four poles use compass.mjs. */
import { readFileSync, readdirSync } from 'node:fs';
import { drawn } from '../../engine/drawfig.js';
const dir = new URL('../../topics/', import.meta.url), a = process.argv.slice(2), stop = t => { console.error(t); process.exit(1); };
const packs = () => readdirSync(dir).filter(f => /\.\d+\.json$/.test(f)).map(f => { const d = JSON.parse(readFileSync(new URL(f, dir))); return [f.replace(/\.\d+\.json$/, ''), d.pack || d]; });
const pics = part => part.b.filter(b => b[0] === 'pic').map(b => b[1]);
if (!a.length) stop('draw.mjs list | <topic> <part> [which] | \'{"type":...,"data":...}\'');
if (a[0] === 'list') { for (const [id, p] of packs()) for (const q of p.parts) pics(q).forEach((x, i) => console.log(`${id} ${q.id}${i ? ' ' + (i + 1) : ''}   ${x.type}: ${x.say || ''}`)); process.exit(0); }
let pic; if (a[0][0] === '{') { try { pic = JSON.parse(a[0]); } catch (e) { stop('that is not JSON: ' + e.message); } }
else { const p = packs().find(x => x[0] === a[0]) || stop(`no topic ${a[0]}`), q = p[1].parts.find(x => x.id === a[1]) || stop(`no part ${a[1]}: ${p[1].parts.map(x => x.id).join(' ')}`); pic = pics(q)[(+a[2] || 1) - 1] || stop('that part has no such picture: give its facts yourself, or draw it with lines'); console.error(pic.say || ''); }
const r = drawn(pic); if (r.why) stop('It cannot be drawn: ' + r.why); r.tight.forEach(t => console.error(`LOOK  "${t}" has no free place: move it (its "at") or leave it out`));
console.log(JSON.stringify(r.f)); const some = k => r.pieces.filter(p => p.kind === k).map(p => '#' + p.id).join(' '); if (some('grid')) console.log(`all grid lines: ${some('grid')}`); if (some('shade')) console.log(`all the shading: ${some('shade')}`); for (const p of r.pieces) if (!['grid', 'shade'].includes(p.kind)) console.log(`#${p.id}   ${p.what}`);
