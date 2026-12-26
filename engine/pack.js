/* Topic packs (spec topic-standard.md; the form is docs/topics/kit/FORM.md): lessons written outside the app, which can be put right and sent again
   after they are on a phone. Pure rules, no screen and no storage (src/js/topics.js has those). A pack is data from outside: nothing of it is used
   before `ready` has gone over it, and what the screen draws is only ever text, numbers and our own maths.

   Two numbers, and they are not the same thing:
     form     how a pack is written down. When the form changes, FORM goes up by one and UP gets the step that lifts an older pack, so packs that
              are already on phones keep working; a pack of a form this app does not know yet is left alone, and he keeps the one he has.
     version  which printing of this one topic it is. tools/topics.mjs counts it; a higher one takes the place of a lower one.
   What he has done never hangs on a pack's words, only on ids (topic, part, question). An id that has to change says what it `was`. */
import { cleanText, tidy } from './exercise.js';
import { same } from './journal.js';

export const FORM = 1, PRACTICE = 6;
/* UP[n] lifts a pack written in form n to form n + 1 */
const UP = {};

/* School's topics (shell/src/topics.ts) and the packs that teach them; a pack is found by its own title too */
const AT = { indices: ['Indices'], logarithms: ['Logarithms'], surds: ['Surds'], 'number-bases': ['Number bases'], 'everyday-numbers': ['Approximation and errors'], sets: ['Sets'], 'linear-equations': ['Simple equations and variation'], variation: ['Simple equations and variation'], simultaneous: ['Simultaneous equations'], inequalities: ['Linear inequalities'], sequences: ['Sequences and series'], matrices: ['Matrices and determinants'], 'circle-theorems': ['Circle geometry'], 'trig-ratios': ['Trigonometric ratios'], bearings: ['Bearings and distances'], 'sine-cosine': ['Sine and cosine rules'], 'plane-mensuration': ['Mensuration: lengths and areas'], solids: ['Surface areas and volumes'], earth: ['Longitude and latitude'], 'straight-line': ['Coordinate geometry of a straight line'], differentiation: ['Differentiation'], 'using-differentiation': ['Differentiation'], integration: ['Integration'], 'presenting-data': ['Statistics: presenting data'], averages: ['Mean, median and mode'], spread: ['Measures of spread'], probability: ['Probability'], money: ['Ratio, percentages and profit'], polynomials: ['Polynomials'], 'binary-operations': ['Binary operations'], 'angles-polygons': ['Angles and polygons'], 'trig-graphs': ['Graphs of sine and cosine'], arrangements: ['Permutation and combination'], 'construction-loci': ['Construction'], 'modular-arithmetic': ['Modular arithmetic'], logic: ['Logical reasoning', 'Logic'], proofs: ['Proofs of simple theorems'], 'quadratic-equations': ['Quadratic equations'] };
export const PACK_ID = /^[a-z]+(-[a-z]+)*$/, okId = id => typeof id === 'string' && id.length <= 40 && PACK_ID.test(id);
/* does this pack ({ id, topic }) teach that topic of School? */
export const teaches = (p, topic) => (Object.hasOwn(AT, p.id) && AT[p.id].some(t => same(t) === same(topic))) || same(p.topic) === same(topic);
export const inSchool = p => Object.hasOwn(AT, p.id), schoolOf = id => (Object.hasOwn(AT, id) ? AT[id] : []);

/* ---------- reading one ---------- */
const obj = v => !!v && typeof v === 'object' && !Array.isArray(v), arr = v => (Array.isArray(v) ? v : []), num = v => typeof v === 'number' && Number.isFinite(v);
const say = (v, n = 2000) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g, ' ').trim().slice(0, n) : ''), says = (l, n, len) => arr(l).slice(0, n).map(x => say(x, len));
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/, id = v => (typeof v === 'string' && v.length <= 60 && ID.test(v) ? v : ''), was = v => { const l = arr(v).map(id).filter(Boolean).slice(0, 12); return l.length ? { was: l } : {}; };
const lines = l => arr(l).slice(0, 60).filter(x => Array.isArray(x) && say(x[0])).map(x => [say(x[0], 600), say(x[1])]);
const pair = (v, f) => Array.isArray(v) && v.length === f && v.every(num);
function graph(g) {
  if (!obj(g) || !pair(g.x, 2) || g.x[0] >= g.x[1] || !Array.isArray(g.ax) || g.ax.length !== 2 || !g.ax.every(a => pair(a, 3) && a[0] < a[1] && a[2] > 0 && (a[1] - a[0]) / a[2] <= 60)) return null;
  const c = arr(g.c).filter(x => pair(x, 3)).slice(0, 3); return c.length ? { c, x: g.x.slice(), ax: g.ax.map(a => a.slice()), ...(arr(g.dots).length ? { dots: arr(g.dots).filter(num).slice(0, 20) } : {}), say: say(g.say) } : null;
}
function block(b) {
  if (!Array.isArray(b)) return null; const k = b[0];
  if (k === 'p' || k === 'key') { const t = say(b[1]); return t ? [k, t] : null; }
  if (k === 'm') { const l = says(b.slice(1), 30, 600).filter(Boolean); return l.length ? ['m', ...l] : null; }
  if (k === 'list') { const l = says(b[1], 40).filter(Boolean); return l.length ? ['list', l] : null; }
  if (k === 'ex') { const l = lines(b[2]); return say(b[1]) && l.length ? ['ex', say(b[1]), l, say(b[3])] : null; }
  if (k === 'slip') return say(b[1]) && say(b[2]) ? ['slip', say(b[1]), say(b[2]), say(b[3])] : null;
  if (k === 'ask') { const l = arr(b[2]).slice(0, 8).filter(x => Array.isArray(x) && say(x[0])).map(x => [say(x[0]), x[1] ? 1 : 0, say(x[2])]); return say(b[1]) && l.length > 1 && l.some(x => x[1]) ? ['ask', say(b[1]), l] : null; }
  if (k === 'table') { const h = says(b[1], 14, 200), r = arr(b[2]).slice(0, 60).filter(x => Array.isArray(x) && x.length === h.length).map(x => x.map(v => say(num(v) ? String(v) : v, 200))); return h.length && r.length ? ['table', h, r] : null; }
  if (k === 'graph') { const g = graph(b[1]); return g ? ['graph', g] : null; }
  if (k === 'pic') { const o = obj(b[1]) ? b[1] : {}; return say(o.say) ? ['pic', { type: say(o.type, 40), say: say(o.say), ...(obj(o.data) && JSON.stringify(o.data).length < 12000 ? { data: o.data } : {}) }] : null; }   /* its facts go nowhere but to engine/pictures.js, which draws them or refuses; then what is to be seen is said */
  return null;
}
function clean(raw) {
  const P = raw.plan; if (!okId(P.id) || !say(P.topic, 60)) return null;
  const bad = [], seen = new Set(), parts = [];
  for (const p of arr(raw.parts).slice(0, 60)) { if (!obj(p) || !id(p.id) || seen.has(p.id) || !say(p.t)) { bad.push(['part', obj(p) ? p.id : '']); continue; } const b = arr(p.b).slice(0, 200).map(x => { const o = block(x); if (!o) bad.push(['block', p.id, arr(x)[0]]); return o; }).filter(Boolean); if (!b.length) { bad.push(['part', p.id]); continue; } seen.add(p.id); parts.push({ id: p.id, t: say(p.t, 120), goal: say(p.goal), b, ...was(p.was) }); }
  const order = arr(P.parts).map(p => obj(p) && p.id), at = p => { const i = order.indexOf(p.id); return i < 0 ? 999 : i; }; parts.sort((a, b) => at(a) - at(b)); if (!parts.length) return null;
  const map = arr(P.map).filter(k => obj(k) && id(k.id)).slice(0, 200).map(k => ({ id: k.id, kind: say(k.kind, 300), part: seen.has(k.part) ? k.part : '' })), kinds = new Set(map.map(k => k.id)), ids = new Set(), questions = [];
  for (const q of arr(raw.questions).slice(0, 3000)) {
    const t = obj(q) ? cleanText(q.t) : ''; if (!t || !id(q.id) || ids.has(q.id) || !kinds.has(q.kind) || !tidy(q.a)) { bad.push(['question', obj(q) ? q.id : '']); continue; } ids.add(q.id);
    const lead = tidy(q.lead).slice(0, 300).trim(), c = says(q.catches, 8, 300).filter(Boolean); questions.push({ id: q.id, kind: q.kind, level: [1, 2, 3].includes(q.level) ? q.level : 2, ...(lead ? { lead } : {}), t, a: tidy(q.a).slice(0, 200).trim(), steps: lines(q.steps), ...(c.length ? { catches: c } : {}), ...(q.new === true ? { new: true } : {}), ...was(q.was) });
  }
  const changes = arr(P.changes).filter(c => obj(c) && Number.isInteger(c.v) && say(c.t)).map(c => ({ v: c.v, t: say(c.t, 300) })).slice(-20);
  return { bad, pack: { id: P.id, topic: say(P.topic, 60), subject: say(P.subject, 60) || 'Mathematics', classes: says(P.classes, 6, 12).filter(Boolean), exams: [...new Set(arr(P.exams).map(e => obj(e) ? say(e.exam, 12) : '').filter(Boolean))], needs: arr(P.needs).map(n => (obj(n) ? id(String(n.id).replace(/^basic\./, 'basic-')) : '')).filter(Boolean).slice(0, 20), version: Number.isInteger(P.version) && P.version > 0 ? P.version : 1, changes, map, test: arr(P.test).filter(x => ids.has(x)), parts, questions } };
}
/* what came in, whatever it is → { pack, bad: [what was left out] } or { no: 'newer' (its form is newer than this app) | 'bad' } */
export function ready(raw) {
  try {
    if (!obj(raw) || !obj(raw.plan)) return { no: 'bad' }; let r = raw, f = raw.plan.form ?? 1; if (!Number.isInteger(f) || f < 1) return { no: 'bad' }; if (f > FORM) return { no: 'newer' };
    if (f < FORM) { r = structuredClone(raw); for (; f < FORM; f++) r = UP[f](r); } return clean(r) || { no: 'bad' };
  } catch (e) { return { no: 'bad' }; }
}

/* ---------- the list of what can be had ---------- */
/* one line of topics/index.json for each printing that is kept: the newest of every form */
export function cleanIndex(raw) {
  const l = obj(raw) ? arr(raw.topics) : [];
  return l.filter(e => obj(e) && okId(e.id) && say(e.topic, 60) && Number.isInteger(e.version) && e.version > 0 && Number.isInteger(e.form) && e.form > 0 && /^[a-z-]{1,40}\.\d{1,5}\.json$/.test(e.file) && /^[0-9a-f]{64}$/.test(e.sha)).slice(0, 2000)
    .map(e => ({ id: e.id, topic: say(e.topic, 60), version: e.version, form: e.form, file: e.file, sha: e.sha, bytes: num(e.bytes) && e.bytes > 0 ? Math.round(e.bytes) : 0, parts: Number.isInteger(e.parts) ? e.parts : 0, exams: says(e.exams, 6, 12).filter(Boolean), classes: says(e.classes, 6, 12).filter(Boolean), note: say(e.note, 300) }));
}
/* the best printing of a topic this app can read, and whether a still newer one waits for a newer app */
export function offer(index, id, form = FORM) { const l = index.filter(e => e.id === id).sort((a, b) => b.version - a.version), e = l.find(x => x.form <= form) || null; return { e, newer: !!l.length && l[0] !== e }; }

/* ---------- a pack as a lesson of School ---------- */
export const packKey = (p, part) => `${p}-${part}`, srcOf = (p, q) => `${p}/${q.id}`;
/* the last part, when no kind of question belongs to it, is the summary with the test */
export const testPart = p => { const l = p.parts[p.parts.length - 1]; return p.test.length && l && !p.map.some(k => k.part === l.id) ? l.id : ''; };
const kindsOf = (p, part) => new Set(p.map.filter(k => k.part === part).map(k => k.id));
export function toLesson(p) {
  const T = testPart(p); return { id: p.id, topic: p.topic, version: p.version, parts: p.parts.map(x => { const k = kindsOf(p, x.id), n = x.id === T ? p.test.length : Math.min(PRACTICE, p.questions.filter(q => k.has(q.kind) && !q.new).length); return { id: x.id, t: x.t, cls: p.classes, ex: p.exams, goal: x.goal, b: x.b, n, ...(x.id === T ? { test: p.questions.filter(q => p.test.includes(q.id) && q.new).length } : {}), ...(x.was ? { was: x.was } : {}) }; }) };
}
/* how often he has had each question of a pack, over all his notebooks */
export function met(books, pid) { const n = new Map(), pre = pid + '/'; for (const b of books) for (const s of Object.values(b.sets || {})) for (const q of s.qs) if (typeof q.src === 'string' && q.src.startsWith(pre)) { const i = q.src.slice(pre.length); n.set(i, (n.get(i) || 0) + 1); } return n; }
/* the questions of a practice: those he has met least come first, from every kind of the part, easy to hard. The test is the one the writer put
   together; taken again, it is made of others of the same kinds */
export function practice(p, part, books = [], rnd = Math.random) {
  const seen = met(books, p.id), uses = q => [q.id, ...(q.was || [])].reduce((s, i) => s + (seen.get(i) || 0), 0), got = [], kinds = new Map(), dice = new Map(p.questions.map(q => [q.id, rnd()]));
  const take = (l, level) => { const w = q => [uses(q), kinds.get(q.kind) || 0, Math.abs(q.level - level), dice.get(q.id)], q = l.filter(x => !got.includes(x)).sort((a, b) => { const x = w(a), y = w(b); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; })[0]; if (q) { got.push(q); kinds.set(q.kind, (kinds.get(q.kind) || 0) + 1); } };
  if (part === testPart(p)) { const t = p.test.map(i => p.questions.find(q => q.id === i)); if (!t.some(uses)) got.push(...t); else for (const o of t) take(p.questions.filter(q => (o.new ? q.new : !q.new && q.kind === o.kind)), o.level); }
  else { const k = kindsOf(p, part), l = p.questions.filter(q => k.has(q.kind) && !q.new), n = Math.min(PRACTICE, l.length); for (let i = 0; i < n; i++) take(l, 1 + Math.floor(i * 3 / n)); }
  return got.map(q => ({ t: q.t, a: q.a, src: srcOf(p.id, q), ...(q.lead ? { lead: q.lead } : {}) }));
}

/* ---------- when a newer printing comes ---------- */
const byId = (l, i) => l.find(x => x.id === i) || l.find(x => (x.was || []).includes(i));
/* the parts that say something else than before (new parts too) */
export function changedParts(old, now) { return now.parts.filter(p => { const o = old.parts.find(x => x.id === p.id || (p.was || []).includes(x.id)); return !o || JSON.stringify([o.t, o.goal, o.b]) !== JSON.stringify([p.t, p.goal, p.b]); }).map(p => p.id); }
/* the questions he already has from it. One whose answer was put right gets the right answer, and is marked again if the app had marked it with the
   wrong one; what he marked himself stays. → how many were put right */
export function mend(books, now) {
  const pre = now.id + '/'; let n = 0;
  for (const b of books) for (const s of Object.values(b.sets || {})) for (const q of s.qs) { if (typeof q.src !== 'string' || !q.src.startsWith(pre)) continue; const m = byId(now.questions, q.src.slice(pre.length)); if (!m || m.t !== q.t || m.a === q.a) continue; q.a = m.a; n++; if (!q.self) { delete q.mk; delete q.first; } }
  return n;
}
/* questions he has whose words are no longer in the pack: they are kept with it, so that their solutions still open */
export function keepOld(books, old, now, kept = []) {
  const pre = old.id + '/', out = kept.slice(), has = (l, i, t) => l.some(x => (x.id === i || (x.was || []).includes(i)) && x.t === t);
  for (const b of books) for (const s of Object.values(b.sets || {})) for (const q of s.qs) { if (typeof q.src !== 'string' || !q.src.startsWith(pre)) continue; const i = q.src.slice(pre.length); if (has(now.questions, i, q.t) || has(out, i, q.t)) continue; const o = old.questions.find(x => (x.id === i || (x.was || []).includes(i)) && x.t === q.t); if (o) out.push({ ...o, id: i }); }
  return out.slice(-400);
}
/* the worked solution of a question in his notebook, or null when its words are not the ones that were solved */
export function solution(p, kept, src, t) { const i = String(src || '').split('/')[1], l = [...p.questions, ...(kept || [])]; return l.find(q => (q.id === i || (q.was || []).includes(i)) && q.t === t && q.steps.length) || null; }
/* what was put right since the printing he had, for him to read */
export const news = (p, from) => p.changes.filter(c => c.v > from).map(c => c.t);
