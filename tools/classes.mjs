/* Gives recorded classes out to the app:   node tools/classes.mjs <folder of classes> [part ...]        (../studyfolio-topics/classes/indices)
   Every class that passes tools/check_class.mjs, sound and all, goes into classes/<pack>/ and into classes/index.json, which the app reads. One that does not
   pass is left out and named. Things that move on a board while she talks (showsOf in engine/boards.js) wait in tools/shows/<pack>-<part>.json with their
   films, and go into the class here; the scenes worked out live come from <part>.show.json beside the class (tools/voice/shows.mjs). With no folder: every line of the list against its files. Pushed with [skip ci] it reaches the test app without a new version. */
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { basename, join, resolve } from 'node:path';
import { showsOf } from '../engine/boards.js';
import { showFile, timed } from './voice/shows.mjs';
import { checkWords, checkSound } from './check_class.mjs';
import { lessonOf } from './voice/from.mjs';
const js = f => JSON.parse(readFileSync(f, 'utf8')), sha = b => createHash('sha256').update(b).digest('hex');
const list = out => (existsSync(join(out, 'index.json')) ? js(join(out, 'index.json')) : { v: 1, classes: {} });
/** the newest printing of a pack that is out */
export const packOf = (id, dir) => { const e = js(join(dir, 'index.json')).topics.filter(t => t.id === id).sort((a, b) => b.version - a.version)[0]; return e && js(join(dir, e.file)); };
/** what is shown in a class: made for one recording, by its seconds; another recording needs it looked at again */
export function shown(dir, k, boards, take) {
  const f = join(dir, k.replace('/', '-') + '.json'); if (!existsSync(f)) return { show: [] }; const s = js(f); if (s.of.sign !== take.sign || s.of.end !== take.end) return { why: 'what is shown in it was made for another recording' };
  const show = s.show.map(x => ({ ...x, film: readFileSync(join(dir, x.film)).toString('base64') })); return showsOf({ boards, take, show }).length === show.length ? { show } : { why: 'what is shown in it is not in order' };
}
/** what an app draws only since a version: a class with it waits until that version is the one of version.json (a bar over a number was left out by the board up to 0.43.1) */
const SINCE = [[/\u0305/, '0.43.2', 'a bar over a number']], num = v => v.split('.').reduce((n, x) => n * 1000 + +x, 0);
export const waits = (boards, now) => { const w = SINCE.find(([re, v]) => num(now) < num(v) && re.test(JSON.stringify(boards))); return w ? `waits for an app that draws ${w[2]} (${w[1]})` : ''; };
export async function giveOut(folder, out, topics, only = [], shows = '') {
  const id = basename(resolve(folder)), P = packOf(id, topics), L = await lessonOf(folder), l = list(out), given = [], no = []; if (!P) return { given, no: [`${id} is not a topic that is out`] };
  for (const [part, boards] of Object.entries(L)) {
    if (only.length && !only.includes(part)) continue; const p = P.parts.find(x => x.id === part), k = `${id}/${part}`; if (!p) { no.push(`${k}: the topic has no such part`); continue; }
    const w = checkWords(boards), s = w.fix.length ? { fix: [] } : checkSound(folder, part, boards), bad = [...w.fix, ...s.fix, ...(s.none ? ['not recorded'] : [])]; if (bad.length) { no.push(`${k}: ${bad[0]}`); continue; }
    const old = waits(boards, js(new URL('../version.json', import.meta.url).pathname).version); if (old) { no.push(`${k}: ${old}`); continue; }
    const take = js(join(folder, `${part}.take.json`)), S = shows ? shown(shows, k, boards, take) : { show: [] }; if (S.why) { no.push(`${k}: ${S.why}`); continue; }
    const live = timed(boards, showFile(folder, part), { w: [], ...take }); if (live.fix.length) { no.push(`${k}: ${live.fix[0]}`); continue; } S.show.push(...live.show); delete take.w; delete take.hold;
    const text = JSON.stringify({ t: p.t, topic: P.plan.topic, boards, take, ...(S.show.length ? { show: S.show } : {}) }), ogg = readFileSync(join(folder, `${part}.ogg`)); if (Buffer.byteLength(text) > 39e4) { no.push(`${k}: ${Buffer.byteLength(text)} bytes, more than a phone takes`); continue; } mkdirSync(join(out, id), { recursive: true });
    const e = { t: p.t, secs: Math.round(take.end), n: Buffer.byteLength(text), sha: sha(text), on: ogg.length, osha: sha(ogg), ...(S.show.length ? { show: 1 } : {}) }; if (JSON.stringify(l.classes[k]) === JSON.stringify(e)) continue;
    writeFileSync(join(out, id, part + '.json'), text); copyFileSync(join(folder, `${part}.ogg`), join(out, id, part + '.ogg')); l.classes[k] = e; given.push(k);
  }
  writeFileSync(join(out, 'index.json'), `{"v":1,"classes":{${Object.keys(l.classes).sort().map(k => `\n${JSON.stringify(k)}:${JSON.stringify(l.classes[k])}`).join(',')}\n}}\n`); return { given, no };
}
export function checkOut(out, topics) {
  const bad = [], l = list(out).classes; for (const [k, e] of Object.entries(l)) { const [id, part] = k.split('/'), f = join(out, k); if (!existsSync(f + '.json') || !existsSync(f + '.ogg')) { bad.push(k + ': a file is missing'); continue; } if (sha(readFileSync(f + '.json')) !== e.sha || sha(readFileSync(f + '.ogg')) !== e.osha) bad.push(k + ': its sum is another'); if (!packOf(id, topics)?.parts.some(p => p.id === part)) bad.push(k + ': its part is gone from the topic'); }
  for (const d of existsSync(out) ? readdirSync(out, { withFileTypes: true }).filter(x => x.isDirectory()) : []) for (const f of readdirSync(join(out, d.name))) if (!l[`${d.name}/${f.replace(/\.(json|ogg)$/, '')}`]) bad.push(`${d.name}/${f} is in no line of the list`); return bad;
}
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const at = n => new URL(`../${n}/`, import.meta.url).pathname, [folder, ...only] = process.argv.slice(2);
  if (folder) { const r = await giveOut(folder, at('classes'), at('topics'), only, at('tools/shows')); console.log(`${r.given.length} given out: ${r.given.join(' ')}`); if (r.no.length) console.log('left out:\n  ' + r.no.join('\n  ')); }
  const b = checkOut(at('classes'), at('topics')); console.log(b.length ? b.join('\n') : `${Object.keys(list(at('classes')).classes).length} classes are out, every file whole`); process.exit(b.length ? 1 : 0);
}
