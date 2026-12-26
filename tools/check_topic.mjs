/* The checker of a topic pack (docs/topics/kit/FORM.md): node tools/check_topic.mjs <a topic's folder, or one .json file with everything> [--plan]
   It reads data only and changes nothing. MUST FIX stops a pack; LOOK AT is for a reader to judge.
   --plan looks at the first step alone: the card, the promises and the question map. */
import { readFileSync, readdirSync, statSync, existsSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, basename } from 'node:path';
import { check as follow } from '../engine/working.js';
import { mark } from '../engine/marking.js';
import { mathify } from '../engine/mathify.js';
import { pieces } from '../engine/lessons.js';
import { BASICS } from '../engine/basics.js';
import { picture, TYPES as PICS } from '../engine/pictures.js';

const R = t => mathify(t) || [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'math' }));
const page = ls => { const d = { nextId: 9999, order: [], blocks: {} }; ls.forEach((t, i) => { const id = 'b' + (i + 1); d.order.push(id); d.blocks[id] = { id, type: 'note', x: 80, y: 100 + i * 32, row: R(t).map((n, k) => ({ ...n, id: `n${i}_${k}` })) }; }); return [d]; };
const EXAMS = ['WAEC', 'NECO', 'JAMB'], CLASSES = ['SS1', 'SS2', 'SS3'], str = v => typeof v === 'string' && v.trim().length > 0, arr = v => (Array.isArray(v) ? v : []);

/** A folder (plan.json, parts/*.json, questions/*.json) or one file { plan, parts, questions } → the same thing. */
export function load(path) {
  const read = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { throw new Error(`${basename(f)} is not good JSON: ${e.message}`); } };
  if (!statSync(path).isDirectory()) return read(path);
  const all = d => (existsSync(join(path, d)) ? readdirSync(join(path, d)).filter(f => f.endsWith('.json')).sort().map(f => ({ f: f.replace(/\.json$/, ''), v: read(join(path, d, f)) })) : []);
  const plan = read(join(path, 'plan.json')), at = Object.fromEntries(all('parts').map(x => [x.f, x.v]));
  const order = arr(plan.parts).map(p => p && p.id), parts = [...order.filter(id => at[id]).map(id => at[id]), ...Object.keys(at).filter(k => !order.includes(k)).map(k => at[k])];
  return { plan, parts, questions: all('questions').flatMap(x => arr(x.v)) };
}

export function checkTopic(T, planOnly) {
  const fix = [], look = [], F = (w, s) => fix.push(`${w}: ${s}`), L = (w, s) => look.push(`${w}: ${s}`);
  const words = (w, t) => {
    if (!str(t)) return F(w, 'words are missing'); const out = t.replace(/\$[^$]*\$/g, ' ');
    if ((t.match(/\$/g) || []).length % 2) return F(w, `a $ has no partner: ${t}`); if ((t.match(/\*\*/g) || []).length % 2) F(w, `a ** has no partner: ${t}`);
    if (/[—–]|\s-\s/.test(out)) F(w, `a dash in the words; use a comma or a full stop: ${t}`); if (/\\|<\/?[a-z]/i.test(t)) F(w, `LaTeX or HTML: ${t}`); if (/[a-z0-9]\^/i.test(out)) F(w, `maths outside $...$: ${t}`);
    if (/\b(obviously|simply|clearly|it is easy to see|as we all know)\b/i.test(out)) F(w, `a word that makes a reader feel foolish: ${t}`); if (pieces(t).some(p => /[$*]/.test(p.t))) F(w, `marks left over: ${t}`);
  };
  const work = (w, ls, says, ask) => {
    if (!arr(ls).length || ls.some(l => !Array.isArray(l) || !str(l[0]) || typeof l[1] !== 'string')) return F(w, 'each line of working is ["the line", "why, or empty"]');
    if (ls.some(l => /\$|\\/.test(l[0]))) return F(w, 'a line of working is plain maths, with no $ and no LaTeX'); ls.forEach(l => l[1] && words(w, l[1]));
    const bare = ls.map((l, i) => (i && !l[1].trim() ? i + 1 : 0)).filter(Boolean); if (bare.length) F(w, `no reason beside line ${bare.join(', ')}; every line after the first says what was done`);
    const lazy = ls.map((l, i) => (i && /^(simplify|solve|evaluate|calculate|work it out|the answer)\.?$/i.test(l[1].trim()) ? i + 1 : 0)).filter(Boolean); if (lazy.length) F(w, `the reason beside line ${lazy.join(', ')} says nothing; say what was done`);
    let v; try { v = follow(ls.map(l => R(l[0])), { ask }); } catch (e) { return L(w, 'the app could not read this working; check each line by hand'); }
    v.forEach((x, i) => { if (['wrong', 'lost', 'extra'].includes(x.is)) F(w, `line ${i + 1} (${ls[i][0]}) does not follow: ${x.is === 'wrong' ? 'it cannot be true if the line above is' : x.is === 'lost' ? 'an answer was lost' : 'an answer was let in'}. If a root is refused on purpose, end the working before it and refuse it in the words after`); });
    const un = v.slice(1).filter(x => x.is === 'skip' || x.is === 'maybe').length; if (un && says) L(w, `${un} of ${v.length - 1} steps cannot be proved by the app; prove them another way`); return !un && v.length > 1;
  };
  const P = T && T.plan; if (!P || typeof P !== 'object') { F('plan', 'there is no plan'); return { fix, look, n: {} }; }
  /* 1. the card, the promises, the map */
  if (!/^[a-z]+(-[a-z]+)*$/.test(P.id || '')) F('plan', 'id is small letters, with hyphens'); if (!str(P.topic) || !str(P.subject)) F('plan', 'topic and subject are needed'); if (!arr(P.classes).length || arr(P.classes).some(c => !CLASSES.includes(c))) F('plan', 'classes are SS1, SS2, SS3');
  if (!arr(P.exams).length) F('plan', 'exams: which ask for it, each with the words of its syllabus and where they were read'); arr(P.exams).forEach(e => { if (!EXAMS.includes(e.exam) || !str(e.line) || !str(e.source)) F('plan', 'each exam has exam, line and source'); });
  if (!arr(P.needs).length) L('plan', 'needs is empty: does it really lean on nothing?'); arr(P.needs).forEach(n => { if (!str(n.id) || !str(n.where)) F('plan', 'each need has id and where'); else if (n.id.startsWith('basic.') && !BASICS[n.id.slice(6)]) F('plan', `${n.id} is not one of the basics: ${Object.keys(BASICS).map(k => 'basic.' + k).join(', ')}`); });
  const proms = arr(P.promises); if (!proms.length) F('plan', 'promises: what a learner can do afterwards'); proms.forEach(p => { if (!str(p.id) || !str(p.t)) F('plan', 'each promise has id and t'); else { words('promise ' + p.id, p.t); if (/^(understand|know|learn|appreciate)\b/i.test(p.t)) F('promise ' + p.id, 'it cannot be tested; begin with something one does: solve, find, draw, explain'); } });
  const parts = arr(P.parts), pid = new Set(parts.map(p => p.id)); if (!parts.length) F('plan', 'parts: the list of them, each { id, t }'); parts.forEach(p => { if (!/^[a-z]+$/.test(p.id || '') || !str(p.t)) F('plan', 'each part has an id of small letters and a title t'); }); if (pid.size !== parts.length) F('plan', 'two parts have the same id');
  const map = arr(P.map), kinds = new Set(map.map(k => k.id)); if (map.length < 3) F('plan', 'map: every kind of question the topic can ask'); if (kinds.size !== map.length) F('plan', 'two kinds have the same id');
  map.forEach(k => { if (!str(k.id) || !str(k.kind) || !str(k.hard)) F('map', 'each kind has id, kind, hard, part, promise'); if (!pid.has(k.part)) F('map ' + k.id, `is taught nowhere: there is no part "${k.part}"`); if (!proms.some(p => p.id === k.promise)) F('map ' + k.id, 'belongs to no promise'); });
  proms.forEach(p => { if (!map.some(k => k.promise === p.id)) F('promise ' + p.id, 'no kind of question proves it'); }); if (!arr(P.sources).length || arr(P.sources).some(s => !str(s.for) || !str(s.url))) F('plan', 'sources: each { for, url }');
  const n = { promises: proms.length, kinds: map.length, parts: parts.length }; if (planOnly) return { fix, look, n };
  /* 2. the parts */
  const got = arr(T.parts); n.written = got.length; n.examples = 0; n.lines = 0; parts.forEach(p => { if (!got.some(g => g && g.id === p.id)) F('part ' + p.id, 'is not written'); }); const place = {};
  got.forEach(p => { if (!p || typeof p !== 'object') return F('parts', 'one of them is empty');
    const w = 'part ' + p.id, has = k => arr(p.b).filter(b => Array.isArray(b) && b[0] === k); if (!pid.has(p.id)) F(w, 'is not in the plan'); if (!str(p.t)) F(w, 'has no title t'); words(w + ' goal', p.goal); if (!arr(p.b).length) return F(w, 'has no blocks b');
    p.b.forEach((b, i) => { const at = `${w}, block ${i + 1}`; if (!Array.isArray(b)) return F(at, 'a block is a list'); const [k] = b;
      if (k === 'p' || k === 'key') words(at, b[1]); else if (k === 'm') { if (b.length < 2 || b.slice(1).some(x => !str(x) || /\$|\\/.test(x))) F(at, 'm holds lines of plain maths'); } else if (k === 'list') { if (!arr(b[1]).length) F(at, 'list holds a list of words'); arr(b[1]).forEach(x => words(at, x)); }
      else if (k === 'ex') { words(at, b[1]); work(at, b[2], true, String(b[1] || '').replace(/\$/g, '')); if (typeof b[3] !== 'string') F(at, 'ends with words, or ""'); else if (b[3]) words(at, b[3]); n.examples++; n.lines += arr(b[2]).length; }
      else if (k === 'slip') { if (b.length !== 4) F(at, 'slip is wrong, right, why'); b.slice(1).forEach(x => words(at, x)); }
      else if (k === 'ask') { words(at, b[1]); const c = arr(b[2]); if (c.length < 2 || c.filter(x => x[1]).length !== 1) F(at, 'ask has two or more choices, and one is right'); c.forEach((x, j) => { words(at, x[0]); words(at, x[2]); if (x[1]) place[j] = (place[j] || 0) + 1; }); }
      else if (k === 'table') { const h = arr(b[1]); if (!h.length || !arr(b[2]).length || arr(b[2]).some(r => !Array.isArray(r) || r.length !== h.length)) F(at, 'every row of a table is as long as its head'); } else if (k === 'graph') { if (!b[1] || !str(b[1].say)) F(at, 'graph needs c, x, ax, dots, say'); }
      else if (k === 'pic') { const q = b[1] || {}; if (!PICS.includes(q.type) || !q.data || !str(q.say)) F(at, `pic needs type (${PICS.join(', ')}), data and say`); else { words(at, q.say); const r = picture(q.type, q.data, { watch: true }); if (r.why) F(at, `the ${q.type} cannot be drawn: ${r.why}`); else { n.pictures = (n.pictures || 0) + 1; if (r.unread.length) F(at, `the ${q.type} does not know ${r.unread.map(t => `"${t}"`).join(', ')}: it would be left out of the drawing without a word. FORM.md has the names`); if (r.tight.length) L(at, `the ${q.type}: ${r.tight.map(t => `"${t}"`).join(', ')} lies on a line or on another word; can it be shorter?`); } } } else F(at, `there is no block "${k}"`); });
    if (has('key').length !== 1 || (p.b[p.b.length - 1] || [])[0] !== 'key') F(w, 'ends with one key'); if (!has('slip').length) F(w, 'shows no mistake (slip)'); if (!has('ask').length) F(w, 'has no quick check (ask)'); if (has('ex').length < 2) L(w, 'has fewer than two worked examples');
    if (!has('p').some(b => str(b[1]) && /check/i.test(b[1]))) L(w, 'does it say how to check your own answer?');
  });
  const tot = Object.values(place).reduce((a, b) => a + b, 0); if (tot > 5 && Math.max(...Object.values(place)) > tot * 0.6) F('checks', 'the right choice stands in the same place too often; move it about');
  /* 3. the questions */
  const Q = arr(T.questions), ids = new Set(), seen = new Set(); n.questions = Q.length; n.marked = 0; n.proved = 0;
  Q.forEach(q => { const w = 'question ' + (q && q.id); if (!q || !str(q.id) || ids.has(q.id)) return F(w, 'needs an id of its own'); ids.add(q.id); if (!kinds.has(q.kind)) F(w, 'its kind is not on the map'); if (![1, 2, 3].includes(q.level)) F(w, 'level is 1, 2 or 3 (3 is exam level)');
    const full = (q.lead ? q.lead + ' ' : '') + q.t; if (!str(q.t) || !str(q.a)) return F(w, 'needs t and a'); if (seen.has(full)) F(w, 'stands there twice'); seen.add(full); if (/[$\\]/.test(full + q.a)) F(w, 'questions and answers are plain, with no $ and no LaTeX'); if (/[—–]/.test(full)) F(w, 'a dash in the words');
    if (!str(q.second)) F(w, 'second: how the answer was found again another way'); else if (/\b(Wait|Hmm|Let me|Actually|Oops)\b/.test(q.second)) F(w, 'second still has a thought in it that was meant for yourself'); if (!arr(q.catches).length) F(w, 'catches: the mistakes it can catch'); const all = work(w + ', its solution', q.steps, false, full);
    const alone = (() => { try { return mark({ lead: q.lead, t: q.t }, page([q.a])).is; } catch (e) { return 'u'; } })();   /* held against the question itself, not against the answer that came with it */
    if (alone === 'w') F(w, `its answer does not fit the question: ${full} → ${q.a}`); else if (alone === 'r') n.proved++; else if (all) { n.followed = (n.followed || 0) + 1; L(w, `every line follows from the first (${q.steps[0][0]}) and the values of the question; look that this first line is right`); } else L(w, `the app cannot find this answer by itself; prove it: ${full} → ${q.a}`);
    let m = 'u'; try { m = mark({ lead: q.lead, t: q.t, a: q.a }, page([q.a])).is; } catch (e) { /* not read */ } if (m === 'w') F(w, `the app calls its own answer wrong: ${full} → ${q.a}`); else if (m === 'r') n.marked++; else L(w, `the app cannot mark ${q.a}; the learner will mark it alone`);
    const last = arr(q.steps).length ? q.steps[q.steps.length - 1][0] : ''; if (last && m === 'r') { let z = 'u'; try { z = mark({ lead: q.lead, t: q.t, a: q.a }, page([last])).is; } catch (e) { /* not read */ } if (z === 'w') F(w, `its solution ends in ${last}, its answer is ${q.a}`); } });
  const of = k => Q.filter(q => q && q.kind === k.id && !q.new); map.forEach(k => { const l = of(k); if (l.length < 8) F('kind ' + k.id, `${l.length} questions; eight at the least`); [1, 2, 3].forEach(v => { if (!l.some(q => q.level === v)) F('kind ' + k.id, `no question of level ${v}`); }); });
  if (Q.filter(q => q && q.new).length < 5) F('questions', 'at least five that are new: the idea is known, the situation is not ("new": true)'); const test = arr(P.test); test.forEach(id => { if (!ids.has(id)) F('test', `there is no question ${id}`); }); map.forEach(k => { if (!Q.some(q => q && test.includes(q.id) && q.kind === k.id)) F('test', `the kind ${k.id} is not in it`); });
  return { fix, look, n };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [path] = process.argv.slice(2).filter(a => !a.startsWith('--')); if (!path) { console.log('node tools/check_topic.mjs <folder or file> [--plan]'); process.exit(2); }
  let r; try { r = checkTopic(load(path), process.argv.includes('--plan')); } catch (e) { console.log('MUST FIX\n  ' + e.message); process.exit(1); }
  console.log(Object.entries(r.n).map(([k, v]) => `${k} ${v}`).join(', ')); const say = (h, l) => { if (l.length) console.log(`\n${h} (${l.length})\n` + l.map(x => '  ' + x).join('\n')); }; say('MUST FIX', r.fix); say('LOOK AT', r.look);
  console.log(r.fix.length ? '\nNOT READY' : '\nPASSED'); process.exit(r.fix.length ? 1 : 0);
}
