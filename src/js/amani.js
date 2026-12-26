/* Amani, the door between her screen (shell/src/Amani.tsx) and the app: what he is looking at, his working held against the app's own checker,
   the talk itself, and what she says from her icon. The rules are engine/amani.js; an AI service is asked (src/js/ai.js) only for what the phone
   cannot do alone, and never by itself: every question sent is one he sent.
   Talks are kept on this phone only, in a database of their own ("studyfolio-amani"), never in his notebooks or a saved copy.
     a talk = { id, at, title, about, msgs: [{ r: 'u', t, pic } | { r: 'a', trace, parts, by, next, cards, bad }] }
   DATA.amani = { often, bub, model, mode, chr, lang, len, way, x, y, told: { what she said: the day } } */
import * as A from '../engine/amani.js';
import * as M from '../engine/memory.js';
import { toText } from '../engine/clip.js';
import { topicOf } from '../engine/exercise.js';
import { pieces, plain } from '../engine/lessons.js';
import { show } from './oneline.js';

const book = () => (S.screen === 'book2' ? DATA.books.find(b => b.id === S.bookId) : null), wait = ms => new Promise(r => setTimeout(r, ms)), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const T = { talk: null, state: 'idle', look: null, seen: null, sol: null, run: 0, stop: null, n: 0, live: '' }, heard = new Set(), tell = () => { T.n++; heard.forEach(f => f()); };

/* ---------- what he chose ---------- */
const KNOWN = { often: ['some', 'often', 'never'], bub: ['think', 'speech'], mode: A.MODES.map(x => x[0]), chr: A.CHARS.map(x => x[0]), lang: A.LANGS.map(x => x[0]), len: ['mid', 'short', 'long'], way: A.WAYS.map(x => x[0]), mem: ['on', 'off'] };
export function set() {
  const s = DATA.amani && typeof DATA.amani === 'object' && !Array.isArray(DATA.amani) ? DATA.amani : (DATA.amani = {}); for (const k in KNOWN) if (!KNOWN[k].includes(s[k])) s[k] = KNOWN[k][0]; if (typeof s.model !== 'string' || s.model.length > 160) s.model = 'auto'; if (s.x !== 0) s.x = 1; if (!(s.y >= 0 && s.y <= 1)) s.y = .8; if (!s.told || typeof s.told !== 'object') s.told = {}; return s;
}
function put(k, v) { set()[k] = v; save(); tell(); }

/* ---------- what he is looking at ---------- */
const docOf = (b, pg) => (S.screen === 'book2' && b.id === S.bookId && pg === S.pg && window.NB2 && NB2.calc.doc()) || b.pages[pg], lineNo = y => Math.max(1, Math.round((y - 96) / 32) + 1);
function page(b, pg, last) {
  const ex = window.EXER && book() === b && S.pg === pg ? EXER.now() : null, q = (ex && ex.kind === 'work' && EXER.text()) || sheetOf(b, pg).q || '', on = (((b.looks || {})[syncPids(b)[pg]]) || {}).on, sheet = sheetOf(b, pg);
  return { k: 'page', id: b.id, pg, title: `${b.title}, page ${pg + 1}`, sub: ex && ex.kind === 'work' ? `question ${ex.n}` : last ? 'last open' : sheet.title || '', question: q, topic: (ex && ex.q && ex.q.on) || (ex && ex.set && ex.set.topic) || (on && on.t) || topicOf(q) || '', graded: !!(ex && ex.kind === 'work' && ex.set && !(ex.set.sub && ex.q && (ex.q.first || ex.q.mk))), list: !!(ex && ex.kind === 'list') };
}
const written = d => !!d && Array.isArray(d.order) && d.order.length > 0;
/* the pages he may mean, the likeliest first. at: where the shell is ({ kind, what, k, t }) */
export function places(at) {
  const l = [], b = book(); if (b) l.push(page(b, Math.min(S.pg, b.pages.length - 1)));
  if (!b && at && at.what && ['topic', 'lesson', 'part', 'board'].includes(at.kind)) { const t = at.what.split('#')[0]; l.push({ k: 'topic', title: t, sub: at.t || 'Lesson', topic: t, what: at.what, part: at.k || '', question: '' }); }
  for (const x of [...DATA.books].sort((p, q) => (q.used || 0) - (p.used || 0)).slice(0, 6)) { if (b && x.id === b.id) continue; const pg = Math.max(0, Math.min(x.last || 0, x.pages.length - 1)); if (written(x.pages[pg])) l.push(page(x, pg, true)); }
  l.push({ k: 'none', title: 'Nothing', sub: 'just talk', question: '', topic: '' }); return l;
}
const ask0 = () => T.look || { k: 'none', question: '', topic: '' };
const degs = () => !(DATA.calc && DATA.calc.deg === 0);
/* the solver and the checker, fetched when she first needs them: the app starts without them (DESK-08) */
let SUM = null, WORK = null;
/* the lessons too: their pictures bring the calculator's sums with them */
let LESSONS = null; const lessons = async () => { LESSONS ??= (await import('./lesson.js')).LESSONS; };
const maths = async () => { if (!SUM || !WORK) [SUM, WORK] = await Promise.all([import('../engine/solver.js'), import('../engine/workpage.js')]); };
/* every line of the page, held against the one above it, a little at a time so that nothing waits for it */
async function readPage(look, alive = () => true) {
  const b = DATA.books.find(x => x.id === look.id), d = look.k === 'page' && b ? docOf(b, look.pg) : null, out = { rows: [], bad: null, n: 0, lines: [] }; if (!written(d) || look.bare) return out; await maths(); if (!alive()) return null;
  const all = WORK.pieces(d), said = look.question ? all.flatMap(p => p.lines.map(l => toText(l.row))).filter(t => /[a-z]{3}/i.test(t)).slice(0, 40) : []; let t0 = performance.now();
  for (const p of all) {
    let v = null; const it = WORK.stepPiece(p, { deg: degs(), ask: look.question || '', said }); try { for (let r = it.next(); ; r = it.next()) { if (r.done) { v = r.value; break; } if (performance.now() - t0 > 8) { await wait(0); if (!alive()) return null; t0 = performance.now(); } } } catch (e) { v = p.lines.map(() => ({ is: 'skip', say: 'Not a line' })); }
    p.lines.forEach((l, i) => { const x = v[i] || { is: 'skip' }; out.rows.push({ n: lineNo(l.y), t: toText(l.row).trim(), is: x.is, say: x.say || '', hint: x.hint || '', p, id: l.ids[0], ids: l.ids }); });
  }
  out.lines = [...out.rows].sort((a, c) => a.n - c.n).map(r => [r.n, r.t]).filter(r => r[1]); out.n = out.rows.filter(r => ['ok', 'wrong', 'lost', 'extra'].includes(r.is)).length; out.bad = out.rows.find(r => ['wrong', 'lost', 'extra'].includes(r.is)) || null; return out;
}

/* ---------- the talk ---------- */
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); let dbp = null;
const db = () => (dbp ??= new Promise((ok, no) => { const r = indexedDB.open('studyfolio-amani', 2); r.onupgradeneeded = () => { for (const n of ['talks', 'memory']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); }; r.onerror = () => { dbp = null; no(r.error); }; }));
const store = async (m, n = 'talks') => (await db()).transaction(n, m).objectStore(n); const TALKS = 80;
async function keep() { const t = T.talk; if (!t || !t.msgs.length) return; try { const o = await store('readwrite'); o.put(JSON.parse(JSON.stringify({ ...t, at: Date.now() }))); const ks = await req(o.getAllKeys()); for (const k of ks.slice(0, Math.max(0, ks.length - TALKS))) o.delete(k); } catch (e) { /* the talk still stands on the screen */ } }
async function talks() { try { return (await req((await store()).getAll())).sort((a, b) => b.at - a.at).map(({ id, at, title, about, sum }) => ({ id, at, title, about, sum: sum || '' })); } catch (e) { return []; } }
const fresh = () => { stop(); T.talk = { id: Date.now(), at: Date.now(), title: '', about: '', msgs: [] }; T.sol = null; tell(); };
async function openTalk(id) { stop(); try { const t = await req((await store()).get(id)); if (t) { for (const m of t.msgs) { m.fresh = false; m.busy = false; } T.talk = t; T.sol = null; } } catch (e) { /* it is gone */ } tell(); }
async function dropTalk(id) { try { (await store('readwrite')).delete(id); } catch (e) { /* it was not there */ } if (T.talk && T.talk.id === id) fresh(); tell(); }

/* ---------- what she remembers (engine/memory.js): on this phone, beside the talks; he reads it, changes it and takes it away in Settings ---------- */
const R = { notes: [], slips: {}, up: null }, remembers = () => set().mem !== 'off';
const recall = () => (R.up ??= (async () => { try { const o = await store('readonly', 'memory'), [n, s] = await Promise.all([req(o.get('notes')), req(o.get('slips'))]); if (n && Array.isArray(n.l)) R.notes = n.l; if (s && s.l && typeof s.l === 'object') R.slips = s.l; } catch (e) { /* she begins with nothing */ } tell(); })());
async function keepMemory() { tell(); try { const o = await store('readwrite', 'memory'); o.put({ id: 'notes', l: R.notes }); o.put({ id: 'slips', l: R.slips }); } catch (e) { /* it holds until the app is closed */ } }
async function remember(n) { await recall(); const r = M.add(R.notes, n); if (r.note) { R.notes = r.notes; await keepMemory(); } return r.note; }
async function forget(id) { await recall(); R.notes = R.notes.filter(n => n.id !== id); await keepMemory(); }
async function forgetAll() { await recall(); R.notes = []; R.slips = {}; await keepMemory(); try { const o = await store('readwrite'); for (const t of await req(o.getAll())) if (t.sum) { delete t.sum; delete t.from; t.shut = true; o.put(t); } } catch (e) { /* no talks */ } if (T.talk) { delete T.talk.sum; delete T.talk.from; } }
async function slipped(r, k) { if (!remembers() || !r.bad || !r.bad.hint) return; await recall(); const l = M.slip(R.slips, r.bad.hint, k.topic, `${k.id}:${k.pg}:${r.bad.t}`); if (l !== R.slips) { R.slips = l; keepMemory(); } }
/* what the app itself knows of him, worked out when it is asked for */
async function known(topic) {
  const marks = new Map(), read = []; if (window.EXER) for (const b of DATA.books) for (const [sid, s] of Object.entries(b.sets || {})) { if (!s.sub || s.key === 'again') continue; const of = s.qs.filter(q => q.first).length, t = s.topic || ''; if (!of || !t) continue; const o = marks.get(t) || { topic: t, first: 0, of: 0 }; o.first += EXER.tally(b, sid).score; o.of += of; marks.set(t, o); }
  if (Object.keys(DATA.les || {}).length) { await lessons(); const all = [{ id: 'quad', topic: 'Quadratic equations', parts: 15 }, ...(await LESSONS.topics.all().catch(() => []))]; for (const [id, l] of Object.entries(DATA.les)) { const p = all.find(x => x.id === id), at = Object.values(l).filter(x => typeof x === 'number'); if (p && at.length) read.push({ topic: p.topic, n: at.length, of: Math.max(at.length, p.parts || 0), at: Math.max(...at) }); } }
  return M.facts({ name: DATA.name, cls: DATA.cls, marks: [...marks.values()], read, slips: Object.entries(R.slips).map(([say, o]) => ({ say, ...o })), topic });
}
async function memory(k, ask) { if (!remembers()) return ''; await recall(); let l = []; try { l = (await req((await store()).getAll())).filter(t => t.id !== (T.talk && T.talk.id) && !t.shut).map(({ at, title, about, sum }) => ({ at, title, about, sum })); } catch (e) { /* no talks */ } return M.told({ notes: R.notes, facts: await known(k.topic).catch(() => []), talks: l, topic: k.topic, ask }); }
const line = t => t.msgs.filter(x => !x.trouble && !x.busy).map(x => ({ role: x.r === 'u' ? 'user' : 'assistant', content: words(x) })).filter(x => x.content);
/* after an answer, in the quiet: the older part of a long talk is folded, or an earlier talk that was never looked back on. One small request, and only when it is due */
let folding = false;
async function tidy(ai, model) {
  if (folding || !remembers()) return; folding = true;
  try {
    await recall(); let t = T.talk, l = t ? line(t) : [], from = (t && t.from) || 0, to = t ? M.older(l, from) : 0;
    if (to <= from) { t = (await req((await store()).getAll())).filter(x => x.id !== (T.talk && T.talk.id) && !x.shut && !x.from && Date.now() - x.at < 14 * 864e5 && x.msgs.filter(m => m.r === 'a' && m.raw).length >= 3).sort((a, b) => b.at - a.at)[0]; if (!t) return; l = line(t).slice(-24); from = 0; to = line(t).length; if (!l.length) return; } else l = l.slice(from, to);
    const q = M.fold(t.sum || '', l, R.notes), v = M.folded((await ai.json({ system: q.system, messages: [{ role: 'user', content: q.user }], shape: M.FOLD, name: 'notes', long: true, rounds: 1, max: 700, temperature: .2, ...(model ? { model } : { prefer: 'speed' }) })).value); if (!remembers() || !v.sum) return;
    const kept = []; for (const n of v.notes) { const k = await remember({ ...n, by: 'amani', topic: n.k === 'hard' ? t.about : '' }); if (k) kept.push(k); }
    if (T.talk && T.talk.id === t.id) { T.talk.sum = v.sum; T.talk.from = to; const m = T.talk.msgs.at(-1); if (kept.length && m && m.r === 'a') m.kept = kept.map(({ id, t }) => ({ id, t })); keep(); } else { const o = await store('readwrite'), x = await req(o.get(t.id)); if (x) o.put({ ...x, sum: v.sum, from: to }); } tell();
  } catch (e) { /* another time */ } finally { folding = false; }
}
/* what he tells her, and asks her, about her memory: the phone does it alone */
async function minds(said, a) {
  const w = answer(said); await recall(); if (!w.live()) return; const page = ['See and change it', { do: 'go', to: 'memory' }];
  if (a.do === 'keep') { if (!remembers()) { w.say('My memory is switched off. You can switch it on in Settings.'); return w.end([page]); } const n = await remember({ ...a, by: 'you' }); w.say(n ? `I will remember that: ${n.t}` : M.keepable(a.t) ? 'I know that already.' : 'That is private, or too long, so I will not keep it. Tell me what helps us with maths, in one sentence.'); return w.end([page]); }
  if (a.do === 'forgetall') { w.say('Everything I remember of you, and what I noted of our talks? The talks themselves stay.'); return w.end([['Yes, forget it all', { do: 'forgetall' }], ['No, keep it']].slice(0, 2)); }
  if (a.do === 'forget') { const b = R.notes.map(n => [M.alike(n.t, a.t), n]).sort((x, y) => y[0] - x[0])[0]; if (b && b[0] >= .5) { await forget(b[1].id); w.say(`Forgotten: ${b[1].t}`); } else w.say('I have nothing like that in my memory.'); return w.end([page]); }
  const f = await known('').catch(() => []); if (!w.live()) return; if (!R.notes.length && !f.length) { w.say('Not much yet. Tell me, for example: remember that I mix up signs. I also learn a little from our talks.'); return w.end([page]); }
  if (R.notes.length) { w.say('This is what I remember.'); w.m.parts.push({ k: 'list', l: [...R.notes].sort((x, y) => y.at - x.at).slice(0, 12).map(n => n.t) }); } if (f.length) { w.say('And this the app shows me.'); w.m.parts.push({ k: 'list', l: f }); } w.end([page]);
}

const be = s => { T.state = s; tell(); };
function stop() { T.run++; if (T.stop) { T.stop.abort(); T.stop = null; } const m = T.talk && T.talk.msgs.at(-1); if (m && m.r === 'a' && m.busy) { m.busy = false; if (!m.parts.length && !m.cards.length) m.parts = [{ k: 'p', t: 'Stopped.' }]; keep(); } if (T.state !== 'idle') be('idle'); }
/* an answer being made: every step stands on the screen as it happens */
function answer(said, pic) {
  stop(); if (!T.talk) fresh(); const my = ++T.run, t = T.talk; for (const m of t.msgs) { m.next = []; } if (said) { t.msgs.push({ r: 'u', t: said, ...(pic ? { pic } : {}) }); if (!t.title) { t.title = said.replace(/\s+/g, ' ').slice(0, 60); t.about = ask0().topic || (ask0().k === 'none' ? '' : ask0().title) || ''; } }
  const m = { r: 'a', trace: [], parts: [], cards: [], next: [], by: 'phone', busy: true, fresh: true }; t.msgs.push(m); const live = () => my === T.run && T.talk === t;
  return { m, live, async step(s, st = 'reading') { if (!live()) return; m.trace.push(s); be(st); await wait(calm ? 0 : 320); }, say(s) { if (live() && s) { m.parts.push({ k: 'p', t: s }); tell(); } }, work(l, marks) { if (live() && l.length) { m.parts.push({ k: 'work', l, ...(marks ? { marks } : {}) }); tell(); } }, card(c) { if (live()) { m.cards.push(c); tell(); } }, end(next = [], st) { if (!live()) return; m.next = next; m.busy = false; m.tone = st; T.stop = null; be('idle'); keep(); } };
}
const low = t => t[0].toLowerCase() + t.slice(1);
/* a reply he can tap: [words, what it does]; [words] alone is sent as his own words */
const N = { check: ['Check my working', { do: 'check' }], hint: ['Give me a hint', { do: 'hint' }], teach: ['Teach me step by step', { do: 'teach' }], cls: ['Take me to class', { do: 'class' }], more: ['Next step', { do: 'more' }], all: ['Show it all', { do: 'all' }], put: ['Put it on my page', { do: 'put' }], why: ['Why does it work?'], model: ['Choose who answers', { do: 'models' }], keys: ['Add a free key', { do: 'go', to: 'ai' }] };
const onPage = () => !!book() && !RO && !(window.EXER && EXER.isList()) && !ask0().graded, start = () => { const k = ask0(); return k.k === 'page' ? [N.check, N.hint, N.teach, N.cls] : k.k === 'topic' ? [N.cls, ['Explain it to me simply'], ['Give me an example']] : [['What can you do?', { do: 'can' }], ['Solve 2x + 3 = 11'], ['Take me to School', { do: 'go', to: 'school' }]]; };

/* ---------- what the phone does alone ---------- */
async function check(said) {
  const w = answer(said), k = ask0(); if (k.k !== 'page') { w.say('Open the page you want me to check, or choose it above where it says what I am looking at.'); return w.end([]); }
  await w.step(`Reading ${k.title}`); const r = await readPage(k, w.live); if (!r || !w.live()) return; T.seen = r; slipped(r, k); if (!r.rows.length) { w.say('There is nothing on this page to check yet. Write your steps one under another, each with its = sign.'); return w.end([N.hint]); }
  if (r.n) await w.step(`Following ${r.n} ${r.n === 1 ? 'step' : 'steps'}, one by one`, 'thinking'); await w.step('Checked with the marker in the app', 'thinking');
  if (!r.n) { w.say('I read the page, but I found no working I can follow. It needs lines of maths one under another, each following from the one above.'); return w.end([N.hint, N.teach]); }
  const p = r.bad ? r.bad.p : [...new Set(r.rows.map(x => x.p))].filter(x => r.rows.filter(y => y.p === x && y.is === 'ok').length).at(-1), rows = r.rows.filter(x => x.p === p && !/^(Words|Nothing|Not a line)/.test(x.say)), i = r.bad ? rows.indexOf(r.bad) : rows.length - 1, show = rows.slice(Math.max(0, i - 6), i + 3), right = r.rows.filter(x => x.is === 'ok').length, bads = r.rows.filter(x => ['wrong', 'lost', 'extra'].includes(x.is)).length;
  if (!r.bad) { const left = r.rows.filter(x => ['maybe', 'skip'].includes(x.is) && !/^(Words|Nothing|Not a line)/.test(x.say)).length; w.say(left ? `I found no slip. ${r.n} ${r.n === 1 ? 'step follows' : 'steps follow'}, and ${left} I could not judge.` : r.n === 1 ? 'It follows. That step is right.' : `All ${r.n} steps follow. This is right.`); }
  else w.say(`${right ? `${right === 1 ? 'One step is' : `${right} steps are`} right. ` : ''}${bads === 1 ? `Line ${r.bad.n} does not follow.` : `${bads} lines do not follow. Begin with line ${r.bad.n}.`}`);
  await wait(calm ? 0 : 260); w.work(show.map(x => [x.t, x === r.bad ? 'Look here again' : x.is === 'first' ? 'Where you start' : '']), show.map(x => (x.is === 'ok' ? 'ok' : ['wrong', 'lost', 'extra'].includes(x.is) ? 'no' : ''))); w.end(r.bad ? [['A hint', { do: 'hint' }], ...(book() ? [['Point at it', { do: 'point' }]] : []), N.cls] : [N.cls, ['Give me one like it']], r.bad ? 'hint' : '');
}
/* how far down my own solution he has come: the last of its lines that stands on his page */
const same = t => t.replace(/[\s()]/g, '').replace(/²/g, '^2').replace(/-/g, '−').toLowerCase();
async function hint(said) {
  const k = ask0(), w = answer(said); if (k.k !== 'page') { w.say('Tell me the question, or open the page it is on.'); return w.end([]); } await w.step(`Reading ${k.title}`); const r = await readPage(k, w.live); if (!r || !w.live()) return; T.seen = r;
  if (r.bad) { w.say(`Look at line ${r.bad.n}. ${r.bad.say.replace(/^This line/, 'It')}`); w.say(r.bad.hint || { wrong: /^[a-z] = /.test(r.bad.t) ? 'Put each answer back into the first line. Does it come out true?' : 'Do that step again on rough paper, changing one thing at a time.', lost: 'How many answers does the line above it have?', extra: 'Put each answer into the first line, and see which are true.' }[r.bad.is]); return w.end([...(book() ? [['Point at it', { do: 'point' }]] : []), N.check], 'hint'); }
  await maths(); const s = SUM.solve(k.question) || (r.rows[0] && SUM.solve(r.rows[0].t)); if (s && s.rows.length > 1) { const his = r.rows.map(x => same(x.t)); let i = 0; s.rows.forEach((x, j) => { if (his.includes(same(x[0]))) i = j; }); if (i >= s.rows.length - 1) { w.say('You are already there: your last line is the answer. Put it back into the question to be sure.'); return w.end([N.check]); } T.sol = { s, i: i + 1 }; w.say(`Your next move: ${low(s.rows[i + 1][1])}.`); return w.end(k.graded ? [N.check] : [['Show me that step', { do: 'more' }], N.check], 'hint'); }
  if (!r.rows.length && !k.question) { w.say('I do not see a question on this page yet. Write it, or type it here.'); return w.end([]); }
  T.talk.msgs.pop(); return think(said, null, { again: true, plain: 'Give me one hint for the next step of what is on my page.', mode: 'hint' });
}
/* his equation solved on the phone, as much of it at a time as he likes */
async function solved(said, s) {
  const w = answer(said), g = ask0().graded, mode = s.kind === 'sum' ? 'full' : set().mode; T.sol = { s, i: 1 }; await w.step(s.kind === 'sum' ? 'Working it out on this phone' : 'Solving it on this phone', 'thinking'); if (s.kind !== 'sum' && !s.none) await w.step('Putting it to the checker in the app', 'thinking');
  if (g && s.kind !== 'sum') { w.say(`This one will be marked, so the answer must be yours. Begin with this: ${s.rows[1] ? low(s.rows[1][1]) : 'write the question down'}.`); return w.end([N.check], 'hint'); }
  if (mode === 'full' || s.none) { if (s.none) { w.work(s.rows); w.say(s.say); } else { w.say(s.say); w.work(s.rows, s.rows.map((x, i) => (i && s.kind !== 'sum' ? 'ok' : ''))); } return w.end(s.kind === 'sum' ? [] : [...(onPage() ? [N.put] : []), N.why]); }
  if (mode === 'hint') { w.say(`Try it first. Begin with this: ${low(s.rows[1][1])}.`); T.sol.i = 0; return w.end([['Show me that step', { do: 'more' }], N.all], 'hint'); }
  w.say(s.say); w.work(s.rows.slice(0, 2), ['', 'ok']); w.end(s.rows.length > 2 ? [N.more, N.all] : [...(onPage() ? [N.put] : [])]);
}
async function more(said, all) {
  const o = T.sol; if (!o) return hint(said); const w = answer(said), l = o.s.rows, from = all ? 0 : o.i + (o.i && !said.startsWith('Show me that') ? 1 : 0) || 1, to = all ? l.length : from + 1; await wait(calm ? 0 : 200); w.work(l.slice(from, to), l.slice(from, to).map((x, i) => (from + i ? 'ok' : ''))); o.i = to - 1; const over = to >= l.length; if (over) w.say(all ? o.s.say : 'That is the end of it. Put the answer back into the question to be sure.'); w.end(over ? [...(onPage() ? [N.put] : []), N.why] : [N.more, N.all]);
}
async function teach(said) { await maths(); const k = ask0(), s = k.k === 'page' && !k.graded ? SUM.solve(k.question) : null; if (s && s.rows.length > 2) { const w = answer(said); await w.step(`Reading ${k.title}`); T.sol = { s, i: 1 }; w.say(`We will do it in small steps. ${s.say}`); w.work(s.rows.slice(0, 2), ['', 'ok']); return w.end([N.more, N.why]); } return think(said, null, { mode: 'step', plain: k.k === 'none' ? 'Teach me something step by step. Ask me first what I want to learn.' : k.k === 'page' ? 'Teach me how to do what is on my page, step by step.' : `Teach me ${k.topic}, step by step.` }); }
/* a question of an exercise that is marked, explained (exercise.js "Let Amani explain it"): first where his own working turns, then the solution from
   there, a line at a time, each with its reason. The solution that came with the topic, or the phone's own; an AI only when there is neither.
   o: { id, pages (his working, []: none), at (the list's page), n, text, lead, topic, src, right } */
async function explain(o) {
  const b = DATA.books.find(x => x.id === o.id); if (!b) return; const look = pg => ({ ...page(b, pg), sub: `question ${o.n}`, question: o.text, topic: o.topic || topicOf(o.text), graded: false, list: false, bare: !o.pages.length });
  if (T.talk && T.talk.msgs.length) fresh(); T.look = look(o.pages.length ? o.pages[0] : o.at); T.seen = null; tell(); const w = answer(`Explain question ${o.n} to me`); await w.step('Reading the question'); let r = null, first = null; await maths();
  if (o.pages.length) { await w.step('Following your working, line by line'); for (const pg of o.pages) { const k = look(pg), x = await readPage(k, w.live); if (!x || !w.live()) return; first ??= x; if (x.bad) { r = x; T.look = k; break; } } r ??= first; } if (!w.live()) return; T.seen = r; if (r) slipped(r, T.look);
  /* marked wrong, and every line follows from the one above: then it is the first one that does not follow from the question */
  if (r && !r.bad && !o.right) { const q = SUM.solve(o.text), f = r.rows.find(x => x.is === 'first' && x.p.lines[0].ids[0] === x.id), on = t => [...new Set(t.match(/[a-z]/gi) || [])].join(); if (q && ['linear', 'quadratic'].includes(q.kind) && f && /=/.test(f.t) && on(f.t) && on(f.t) === on(q.rows[0][0])) { const N1 = (await import('../engine/formulas.js')).nodes; let v = null; try { v = WORK.checkPiece({ lines: [{ row: N1(q.rows[0][0]) }, f.p.lines[0]], soft: new Set() }, { deg: degs() })[1]; } catch (e) { v = null; } if (v && ['wrong', 'lost', 'extra'].includes(v.is)) r.bad = { ...f, is: v.is, say: v.say.replace('the line above', 'the question'), hint: v.hint || '' }; } }
  let s = null; if (o.src) { await lessons(); const x = await LESSONS.topics.solution(o.src, o.own || o.text).catch(() => null); if (x && x.steps.length > 1) s = { rows: x.steps, say: 'That is the whole of it. Which line was new to you?' }; } if (!s) { const x = SUM.solve(o.text); if (x && x.rows.length > 1 && !x.none) s = { rows: x.rows, say: x.say }; } if (!w.live()) return;
  const bad = r && r.bad; if (bad) { w.say(`Your line ${bad.n} is where it turns. ${bad.say.replace(/^This line/, 'It')}`); w.work([...r.rows.filter(x => x.p === bad.p && x !== bad && x.n < bad.n && x.t).slice(-1).map(x => [x.t, '']), [bad.t, 'Here']], [...r.rows.filter(x => x.p === bad.p && x !== bad && x.n < bad.n && x.t).slice(-1).map(() => ''), 'no']); if (bad.hint) w.say(bad.hint); }
  if (!s) { w.m.busy = false; if (!w.m.parts.length) T.talk.msgs.pop(); const said = T.talk.msgs.length ? '' : `Explain question ${o.n} to me`; return think(said, null, { again: !said, mode: 'step', plain: `Explain to me, step by step, how this question is solved${o.right ? '' : ', beginning where my own working went wrong'}.` }); }
  let i = 0; if (r) { const his = r.rows.filter(x => x.n < (bad ? bad.n : Infinity)).map(x => same(x.t)); s.rows.forEach((x, j) => { if (his.includes(same(x[0]))) i = j; }); } i = Math.min(i, s.rows.length - 2); T.sol = { s, i: i + 1 };
  w.say(bad ? (i ? 'Up to here you had it. This is the next line:' : 'From the beginning, then:') : o.right ? 'You had it right. This is how it goes, with the reason for each line:' : r && r.n ? 'I found no line of yours that breaks, so hold your work against this, from the beginning:' : 'We begin with the question:');
  w.work(s.rows.slice(i, i + 2), [i ? 'ok' : '', 'ok']); w.end(i + 2 >= s.rows.length ? [N.why] : [N.more, N.all, N.why]);
}
const readParts = id => (DATA.les || {})[id] || {}, roomSeen = () => (DATA.room && DATA.room.seen) || {};
async function classFor(topic) { await lessons(); const l = await LESSONS.load(topic).catch(() => null); if (!l) return null; const t = l.parts.filter(p => LESSONS.board(l.id, p.id)); return { l, next: t.find(p => !roomSeen()[LESSONS.key(l.id, p.id)]) || null, first: t[0] || null, part: l.parts.find(p => !readParts(l.id)[p.id]) || l.parts[0] }; }
async function toClass(said, topic) {
  const w = answer(said), t = topic || ask0().topic; await w.step('Finding the right class', 'thinking'); if (!t) { w.say('Tell me the topic, for example: teach me quadratic equations.'); return w.end([]); }
  const c = await classFor(t); if (!w.live()) return; const p = c && (c.next || c.first); if (p) { w.say('This is the class for it.'); w.card({ do: 'board', topic: t, id: p.id, t: p.t, s: `Class on ${t}`, pic: t }); } else w.say(c ? `I have no class on the board for ${t} yet, but its lesson is here.` : `The lesson on ${t} is not on this phone.`);
  if (c) w.card({ do: 'part', topic: t, id: c.part.id, t: c.part.t, s: p ? 'Read the lesson instead' : 'Read it', pic: t }); else w.card({ do: 'topic', topic: t, t, s: 'Its page in School', pic: t }); w.end([]);
}
async function can(said) { const w = answer(said); w.say('Alone, on this phone and without internet, I check your working line by line, solve sums and equations, give you the next step, and take you to a page, a topic or a class. For everything else I think with a free AI service, using your own key.'); w.end([['Solve x² + 5x + 6 = 0'], ['Take me to School', { do: 'go', to: 'school' }]]); }

/* ---------- what needs an AI ---------- */
const aiDoor = async () => { await import('./ai.js'); await AI.ready; return AI; };
const words = m => (m.r === 'u' ? m.t + (m.pic ? ' (with a photo)' : '') : m.raw || m.parts.map(p => (p.k === 'p' ? p.t : p.k === 'work' ? p.l.map(r => `| ${r[0]} | ${r[1]}`).join('\n') : p.k === 'list' ? p.l.map(x => '- ' + x).join('\n') : '')).join('\n'));
async function think(said, pic, o = {}) {
  const w = answer(o.again ? '' : said, pic && pic.small), s = set(), k = ask0(), m = w.m;
  if (s.model === 'phone') { w.say('This one needs an AI, and you have chosen to stay on this phone.'); return w.end([N.model, ...start()].slice(0, 4)); }
  let ai; try { ai = await aiDoor(); } catch (e) { w.say('This part of the app did not load. Close the app and open it again.'); return w.end([]); } if (!w.live()) return; const list = ai.models();
  if (!list.length) { w.say(ai.can() ? 'For this I need an AI service. A free key takes two minutes to get, and stays on this phone.' : 'I can only think with an AI inside the Android app.'); return w.end([...(ai.can() ? [N.keys] : []), ...start()].slice(0, 4)); }
  if (pic && !(list.some(x => x.sees && (s.model === 'auto' || s.model === x.id)))) { w.say(list.some(x => x.sees) ? 'The one you chose cannot read pictures.' : 'None of your services can read a picture. A free Google Gemini key can.'); return w.end([list.some(x => x.sees) ? N.model : N.keys]); }
  if (k.k === 'page') { await w.step(`Reading ${k.title}`); T.seen = await readPage(k, w.live); if (!w.live()) return; } const chosen = list.some(x => x.id === s.model) ? s.model : '', r = k.k === 'page' ? T.seen : null; m.trace.push(chosen ? `${A.modelName(chosen)} is thinking` : 'Asking the best one that is free now'); m.by = chosen; be('thinking');
  const msgs = M.window(line(T.talk), T.talk.from || 0), mem = await memory(k, o.plain || said).catch(() => ''); if (!w.live()) return;
  const mine = o.plain || said; if (msgs.length && msgs.at(-1).role === 'user') msgs.pop(); msgs.push({ role: 'user', content: pic ? [{ type: 'text', text: mine }, { type: 'image_url', image_url: { url: pic.url } }] : mine });
  const system = A.prompt({ ...s, mode: o.mode || s.mode }, { where: k.k === 'none' ? '' : k.k === 'topic' ? `the lesson on ${k.topic}${k.sub && k.sub !== 'Lesson' ? ', ' + k.sub : ''}` : k.title, question: k.question, lines: r ? r.lines : [], checked: !!(r && r.n), slip: r && r.bad ? { n: r.bad.n, say: r.bad.say } : null, graded: k.graded, memory: mem, sum: T.talk.sum || '' }), c = T.stop = new AbortController(); let text = '', t0 = 0;
  try {
    for await (const e of ai.stream({ system, messages: msgs, max: A.maxFor(s), temperature: .4, signal: c.signal, ...(chosen ? { model: chosen } : {}), ...(pic ? { capabilities: ['vision'] } : {}), ...(o.mode === 'hint' ? { prefer: 'speed' } : {}) })) {
      if (!w.live()) return; if (e.type === 'start') { m.by = `${e.provider}/${e.model}`; m.trace[m.trace.length - 1] = `${A.modelName(m.by)} is answering`; be('answering'); }
      if (e.type === 'delta') { text += e.text; if (performance.now() - t0 > 60) { t0 = performance.now(); m.parts = A.blocks(text, true).filter(b => b.k !== 'next'); tell(); } }
    }
  } catch (e) { if (!w.live()) return; const t = ai.explain(e); if (t.code === 'stopped') return; m.raw = text; if (text) m.parts = A.blocks(text).filter(b => b.k !== 'next'); w.say(t.say); m.trouble = true; return w.end([t.code === 'no_keys' || t.code === 'key_refused' ? N.keys : ['Try again', { do: 'again', t: said, ...(o.plain ? { o } : {}) }], N.model]); }
  if (!w.live()) return; const b = A.blocks(text), next = b.find(x => x.k === 'next'); m.raw = text.slice(0, 12000); m.parts = b.filter(x => x.k !== 'next'); let bad = 0; if (!m.parts.length) w.say('The answer came back empty. Try again, or choose another one to answer.');
  if (m.parts.some(p => p.k === 'work')) { await maths(); if (!w.live()) return; }
  /* she is held to the same rule as he is: every line of her working goes through the app's own checker */
  for (const p of m.parts) if (p.k === 'work') { p.marks = SUM.judge(p.l); bad += p.marks.filter(x => x === 'no').length; await wait(0); if (!w.live()) return; } m.bad = bad; w.end([...(bad ? [['Look at that line again', { do: 'mend' }]] : []), ...(next ? next.l.map(t => [t]) : !bad && k.k === 'page' ? [N.check] : [])].slice(0, 3), (o.mode || s.mode) === 'hint' ? 'hint' : ''); if (m.raw) setTimeout(() => tidy(ai, chosen), 1200);
}
const small = async url => { try { const im = new Image(); im.src = url; await im.decode(); const k = Math.min(1, 260 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .7); } catch (e) { return ''; } };

/* ---------- what he sends, and what he taps ---------- */
async function names() { await lessons(); const l = ['Quadratic equations', 'The basics']; try { for (const p of await LESSONS.topics.all()) l.push(p.topic); } catch (e) { /* none came */ } return l; }
/* a test is running on his page: she says so, and nothing else */
function quiet(t) { if (!(window.EXER && EXER.exam())) return false; const w = answer(t.slice(0, 4000)); w.say('The clock is running, so I stay quiet until you hand in. After that we go through every question together, as slowly as you like.'); w.end([]); return true; }
/* → what the shell must do ({ do: 'go', ... }), or nothing when it is a matter of the talk */
async function send(t, o = {}) {
  if (quiet(String(t || '').trim() || 'Look at this photo')) return null;
  t = String(t || '').trim().slice(0, 4000); if (!t && !o.pic) return null; if (o.pic) { const url = o.pic; think(t || 'Look at this photo. What does the question ask, and how do I begin?', { url, small: await small(url) }); return null; }
  const mind = M.asked(t); if (mind) { minds(t, mind); return null; }
  const topics = [...new Set([...(o.topics || []), ...(await names())])]; await maths(); const i = A.intent(t, { topics, books: DATA.books, solve: SUM.solve }); if (!i) { think(t); return null; }
  if (i.do === 'solve') { solved(t, i.s); return null; } if (i.do === 'class') { toClass(t, i.topic); return null; } if (['check', 'hint'].includes(i.do)) return act({ do: i.do }, t);
  const w = answer(t); w.say({ go: 'Going there.', topic: `${i.topic}, here it is.`, book: `${i.title}, here it is.`, dark: 'Lights down.', light: 'Light again.' }[i.do]); w.end([]); return i;
}
function act(a, t) {
  if (['check', 'hint', 'teach', 'more', 'all', 'class', 'again', 'mend', 'put'].includes(a.do) && quiet(t || 'Help me')) return null;
  switch (a.do) {
    case 'check': check(t); return null; case 'hint': hint(t); return null; case 'teach': teach(t); return null; case 'more': more(t); return null; case 'all': more(t, true); return null; case 'class': toClass(t, a.topic); return null; case 'can': can(t); return null; case 'forgetall': { const w = answer(t); forgetAll().then(() => { w.say('Done. I start fresh with you.'); w.end([]); }); return null; }
    case 'again': think(a.t, null, { ...(a.o || {}), again: true }); return null; case 'mend': think(t, null, { plain: 'The checker in the app cannot follow one of the lines of working you just gave. Work it out again from the beginning, check every line, and say plainly what was wrong if something was.' }); return null;
    case 'put': { const l = T.sol && T.sol.s.rows.map(r => r[0]); if (!l || !onPage()) return null; import('../engine/formulas.js').then(F => { if (NB2.putLines(l.map(x => F.nodes(x)))) save(); }); return { do: 'shut' }; } default: return a;
  }
}

/* ---------- she speaks up ---------- */
const day = () => new Date().toDateString(); let lastSaid = 0;
async function lastLesson() {
  let best = null; for (const [id, r] of Object.entries(DATA.les || {})) { const at = Math.max(0, ...Object.values(r).filter(x => typeof x === 'number')); if (id !== 'basic' && at && (!best || at > best.at)) best = { id, at }; } if (!best) return null; await lessons();
  const topic = best.id === 'quad' ? 'Quadratic equations' : ((await LESSONS.topics.all().catch(() => [])).find(p => p.id === best.id) || {}).topic, l = topic && await LESSONS.load(topic).catch(() => null); if (!l) return null; const n = l.parts.find(p => !readParts(l.id)[p.id] && p.id !== 'all'); return n && Object.keys(readParts(l.id)).length ? { key: LESSONS.key(l.id, n.id), t: n.t, topic, id: n.id } : null;
}
async function facts(at) {
  const f = { at: at.kind }; if (at.kind === 'home' && window.EXER) { let b = null; for (const k of DATA.books) for (const [sid, s] of Object.entries(k.sets || {})) { if (s.sub || !s.made || b && s.made < b.made) continue; syncPids(k); const t = EXER.tally(k, sid), pg = EXER.listPages(k, sid)[0], left = t.all - t.finished; if (left > 0 && (t.finished || t.part) && pg >= 0) b = { made: s.made, key: k.id + sid, left, topic: s.part || s.topic, id: k.id, pg }; } f.set = b; }
  if (at.kind === 'home' && !f.set || at.kind === 'school') f.part = await lastLesson();
  if (at.kind === 'classroom' || at.kind === 'part') await lessons();
  if (at.kind === 'classroom') { const [t, id] = String((DATA.room || {}).last || '').split('|'), l = t && await LESSONS.load(t).catch(() => null), p = l && l.parts.find(x => x.id === id), k = p && LESSONS.key(l.id, id), w = k && ((DATA.room.at || {})[k]); if (Array.isArray(w) && (w[0] || w[1] > 3)) f.cls = { key: k, t: p.t, topic: t, id }; }
  if (at.kind === 'topic') { const c = await classFor(at.what); if (c && c.next) f.unseen = { key: LESSONS.key(c.l.id, c.next.id), t: c.next.t, topic: at.what, id: c.next.id, first: c.next === c.first }; }
  if (at.kind === 'part') { const l = await LESSONS.load(at.what).catch(() => null), r = l && readParts(l.id)[at.k]; if (r && Date.now() - r > 3600e3 && LESSONS.board(l.id, at.k) && !roomSeen()[LESSONS.key(l.id, at.k)]) f.again = { key: LESSONS.key(l.id, at.k), topic: at.what, id: at.k }; }
  if (at.kind === 'settings') { const h = new Date().getHours(); f.evening = h >= 19 || h < 5; f.light = at.light; } return f;
}
/* what she would say here now, or nothing: once a day for each thing, and never two close together */
async function speak(at, force) { const s = set(); if (s.often === 'never' && !force || !force && Date.now() - lastSaid < (s.often === 'often' ? 45e3 : 4 * 60e3)) return null; const x = A.speakUp(await facts(at)); return !x || !force && s.told[x.id] === day() ? null : x; }
function told(id) { const s = set(); lastSaid = Date.now(); for (const k in s.told) if (s.told[k] !== day()) delete s.told[k]; s.told[id] = day(); save(); }

/* over his page: when he has stopped for a few seconds, his lines are read once. A slip only makes her edge light up */
const W = { doc: null, at: 0, done: null, run: 0, slip: null };
async function watch() {
  const b = book(), free = b && !document.hidden && set().often !== 'never' && !S.mark && !S.draw && !S.kit && !S.pnav && !S.sheet && !S.calc && !S.rg && !(window.EXER && EXER.now()); if (!free) { if (W.slip) { W.slip = null; tell(); } W.doc = W.done = null; W.run++; return; }
  const d = NB2.calc.doc(); if (d !== W.doc) { W.doc = d; W.at = Date.now(); W.run++; if (W.slip) { W.slip = null; tell(); } return; } if (W.done === d || !written(d) || Date.now() - W.at < 4500) return; W.done = d; const my = ++W.run, r = await readPage(page(b, S.pg), () => my === W.run); if (!r || my !== W.run || !r.bad) return;
  if (S.kb && r.bad.ids.includes(NB2.calc.block())) { W.done = null; W.at = Date.now(); return; }   /* the line he is still in */
  const x = A.speakUp({ at: 'page', slip: { n: r.bad.n, key: `${b.id}:${S.pg}:${r.bad.n}:${r.bad.t}` } }); if (x && set().told[x.id] !== day()) { W.slip = x; tell(); }
}
setInterval(() => watch().catch(() => {}), 1500);

export const AMANI = {
  set, put, on: f => { heard.add(f); return () => heard.delete(f); }, count: () => T.n, state: () => T.state, talk: () => T.talk, look: () => T.look, lookAt(k) { T.look = k; T.seen = null; tell(); }, places, start, send, explain, act, stop, fresh, talks, openTalk, dropTalk, speak, told, slip: () => W.slip, slipDone() { if (W.slip) { told(W.slip.id); W.slip = null; tell(); } },
  /* her memory, for the page in Settings */
  memory: { async list() { await recall(); return { on: remembers(), notes: [...R.notes].sort((a, b) => b.at - a.at), facts: await known('').catch(() => []) }; }, kinds: M.KINDS, add: t => remember({ ...M.sort(t), by: 'you' }), async edit(id, t) { const n = R.notes.find(x => x.id === id), s = M.keepable(t); if (!n || !s) return false; n.t = s; n.by = 'you'; n.at = Date.now(); await keepMemory(); return true; }, forget, forgetAll },
  names: { chr: A.CHARS, lang: A.LANGS, len: A.LENS, way: A.WAYS, mode: A.MODES }, modelName: A.modelName, service: id => A.SERVICE[String(id).split('/')[0]] || ['', '#8a8d96'],
  models: async () => { const ai = await aiDoor(); return { can: ai.can(), list: ai.models() }; }, pieces, show, plain, 
  async photo(camera, cb) { await import('./snap.js'); return SNAP.start(camera, { photo: cb }); },
  /* the notebook, before she opens over it: a key that is held ends, and the phone's own keyboard goes */
  hold() { if (!book()) return; stopHolds(); if (NB2.menusOff) NB2.menusOff(); if (S.kb && S.tab === 'Phone') { S.kb = false; S.cur = true; render(); } },
  point() { if (!book()) return; S.mark = false; import('./marker.js').then(() => { if (S.screen === 'book2') MARKER.open(); }); },
};
window.AMANI = AMANI;
