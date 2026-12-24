/* Gives a finished topic out to the app:  node tools/topics.mjs <a pack's folder or file> ["what changed, for the learner"]
   It is checked (tools/check_topic.mjs), numbered, made one small file in topics/, and written into topics/index.json, which the app reads. The app takes
   the topics it is built with from here too. Only packs Precious has approved: this repository is public.
   Once a topic is out, what a learner has done hangs on its ids. So no part or question that was given out may vanish without a word: the one that
   takes its place says "was": ["the old id"]; one that is dropped on purpose is allowed with --drop. */
import { readFileSync, writeFileSync, existsSync, rmSync, mkdirSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { load, checkTopic } from './check_topic.mjs';
import { FORM, ready, cleanIndex } from '../engine/pack.js';

const arr = v => (Array.isArray(v) ? v : []), read = f => JSON.parse(readFileSync(f, 'utf8'));
/** T: the pack; dir: where the topics are. → { version, file } or { errors } */
export function giveOut(T, dir, note = '', { drop = false, today = new Date().toISOString().slice(0, 10) } = {}) {
  const c = checkTopic(T); if (c.fix.length) return { errors: c.fix }; const form = T.plan.form ?? 1, r = ready(T); if (r.no) return { errors: [`the app cannot read it: ${r.no}`] }; if (r.bad.length) return { errors: r.bad.map(b => `the app would leave this out: ${b.join(' ')}`) };
  mkdirSync(dir, { recursive: true }); const at = join(dir, 'index.json'), index = existsSync(at) ? read(at) : { v: 1, topics: [] }, id = T.plan.id, mine = index.topics.filter(e => e.id === id).sort((a, b) => b.version - a.version), last = mine[0], old = last && read(join(dir, last.file)); let changes = [];
  if (old) {
    const gone = (a, b, w) => arr(a).filter(x => !arr(b).some(y => y.id === x.id || arr(y.was).includes(x.id))).map(x => `${w} ${x.id} was given out before and is gone; what takes its place says "was": ["${x.id}"]`), errors = drop ? [] : [...gone(old.parts, T.parts, 'part'), ...gone(old.questions, T.questions, 'question')];
    /* an id that now asks something else would hand his old score to another question */
    const strip = p => { const { version, form: f = 1, changes: _, ...plan } = p.plan; return JSON.stringify({ f, plan, parts: p.parts, questions: p.questions }); }; if (strip(old) === strip(T)) errors.push('nothing has changed since version ' + last.version); if (!note.trim()) errors.push('say what changed, in one sentence a learner understands'); if (form < last.form) errors.push('its form is older than the one that is out'); if (errors.length) return { errors };
    changes = arr(old.plan.changes);
  }
  const version = last ? last.version + 1 : 1; if (last) changes = [...changes, { v: version, t: note.trim() }].slice(-20);
  const file = `${id}.${version}.json`, text = JSON.stringify({ plan: { ...T.plan, form, version, changes }, parts: T.parts, questions: T.questions }), sha = createHash('sha256').update(text).digest('hex');
  const entry = { id, topic: T.plan.topic, version, form, file, sha, bytes: Buffer.byteLength(text), parts: T.parts.length, classes: T.plan.classes, exams: [...new Set(T.plan.exams.map(e => e.exam))], day: today, ...(note.trim() ? { note: note.trim() } : {}) };
  /* the newest of every form stays, so that an app that has not been updated still finds one it can read */
  const keep = mine.filter(e => e.form !== form), away = mine.filter(e => e.form === form); index.topics = [...index.topics.filter(e => e.id !== id), ...keep, entry].sort((a, b) => a.id.localeCompare(b.id) || a.version - b.version);
  if (cleanIndex(index).length !== index.topics.length) return { errors: ['the app would not read its line in the list'] }; writeFileSync(join(dir, file), text); writeFileSync(at, `{"v":1,"topics":[${index.topics.map(e => '\n' + JSON.stringify(e)).join(',')}${index.topics.length ? '\n' : ''}]}\n`); away.forEach(e => rmSync(join(dir, e.file), { force: true }));
  return { version, file, bytes: entry.bytes, look: c.look };
}
/** every line of the list against its file */
export function checkOut(dir) { const bad = [], index = read(join(dir, 'index.json')); if (cleanIndex(index).length !== index.topics.length) bad.push('a line of the list is not one the app reads'); for (const e of index.topics) { const f = join(dir, e.file); if (!existsSync(f)) { bad.push(e.file + ' is not there'); continue; } const t = readFileSync(f, 'utf8'); if (createHash('sha256').update(t).digest('hex') !== e.sha) bad.push(e.file + ' is not the file that was numbered'); const r = ready(JSON.parse(t)); if (e.form <= FORM && (r.no || r.bad.length || r.pack.version !== e.version || r.pack.id !== e.id)) bad.push(e.file + ' does not read as its line says'); } return bad; }

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const dir = new URL('../topics/', import.meta.url).pathname, [path, note] = process.argv.slice(2).filter(a => !a.startsWith('--')); if (!path) { const b = checkOut(dir); console.log(b.length ? b.join('\n') : `${read(join(dir, 'index.json')).topics.length} topics are given out, every one whole`); process.exit(b.length ? 1 : 0); }
  const r = giveOut(load(path), dir, note, { drop: process.argv.includes('--drop') }); if (r.errors) { console.log('NOT GIVEN OUT\n  ' + r.errors.join('\n  ')); process.exit(1); } console.log(`topics/${r.file}: version ${r.version}, ${Math.round(r.bytes / 1000)} KB${r.look.length ? `\n${r.look.length} lines are for a reader to look at (tools/check_topic.mjs)` : ''}`);
}
