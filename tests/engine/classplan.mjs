/* Every part of every topic that is given out makes a class the board accepts, without any model (the lesson's own words); and a model's words are looked at. */
import { readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { PEN, beats, build, check, make, plainTalk, prompt, speech, spoken, tied, turns } from '../../engine/classplan.js';
import { faults, lasts, bind, parse } from '../../engine/boards.js';
let bad = 0; const ok = (w, v, more = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', w, v ? '' : more); };
const dir = new URL('../../topics/', import.meta.url); const shares = []; let n = 0, fails = [], secs = [], figs = 0, exs = 0, gone = 0, worst = [], gaps = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'index.json')) {
  const p = JSON.parse(readFileSync(new URL(f, dir)));
  for (const q of p.parts) {
    n++; const all = beats(q).length, r = make(q); if (r.why) { fails.push(`${p.plan.id}/${q.id}: ${r.why.slice(0, 2)}`); continue; }
    if (r.list.length < all) { gone += all - r.list.length; worst.push(`${p.plan.id}/${q.id}`); } secs.push([lasts(r.boards), p.plan.id + '/' + q.id, turns(r.boards).reduce((a, t) => a + t.words.length, 0)]); figs += r.list.filter(b => b.k === 'pic').length; exs += r.list.filter(b => b.k === 'q').length;
    { let run = 0, most = 0, W = 0, M = 0; for (const b of r.boards) for (const x of b.s) { const p = parse(x[0]); W += p.words.length; for (const m of p.marks) if (m.piece !== '#') M += m.to - m.from + 1; } shares.push(M / W); for (const b of r.boards) for (const x of b.s) { const p = parse(x[0]); let at = 0; for (const m of p.marks) { run += m.from - at; most = Math.max(most, run); run = 0; at = m.to + 1; } run += p.words.length - at; } gaps.push([Math.max(most, run), p.plan.id + '/' + q.id]); }
    for (const t of turns(r.boards)) if (/[^\p{L}\p{M}'’.,:;?!<> ]/u.test(t.text)) fails.push(`${p.plan.id}/${q.id} says a sign: ${t.text}`);
  }
}
/* how long she talks while nothing is written: words between one mark and the next, over the whole class */
gaps.sort((a, b) => b[0] - a[0]); const inkless = gaps.filter(g => g[0] > 45).length; console.log('     the longest rests of the pen:', gaps.slice(0, 6).map(g => g[0] + ' ' + g[1]).join(', '), '| the middle one', gaps[gaps.length >> 1][0]);
ok(`her pen never rests longer than she can say 66 words (${gaps[0][0]}), and seldom over 45 (${inkless})`, gaps[0][0] <= 66 && inkless < n / 6);
secs.sort((a, b) => a[0] - b[0]);
{ const l = shares.sort((a, b) => a - b); ok(`she talks more than she writes: the pen is on ${Math.round(l[n >> 1] * 100)} of 100 words, never on more than ${Math.round(l.at(-1) * 100)}`, l[n >> 1] < 0.48 && l.at(-1) < 0.72); }
ok(`all ${n} parts make a class the board accepts`, !fails.length, fails.length + '\n' + fails.slice(0, 12).join('\n'));
ok(`few steps are left out (${gone})`, gone < n / 4, worst.slice(0, 20).join(' '));
ok(`they last between one and nine minutes (${(secs[0][0] / 60).toFixed(1)} to ${(secs.at(-1)[0] / 60).toFixed(1)}, the middle one ${(secs[n >> 1][0] / 60).toFixed(1)})`, secs[0][0] > 40 && secs.at(-1)[0] < 560, JSON.stringify([secs[0], secs.at(-1)]));
ok(`a request is never over 1400 words (${Math.max(...secs.map(s => s[2]))})`, secs.every(s => s[2] < 1400)); ok(`pictures ${figs}, examples ${exs}`, figs > 60 && exs > 200);

ok('a line is tied piece by piece', tied('x^2+3x=40') === '{x^2|x squared}, {+3x|plus three x}, {=40|equals forty}', tied('x^2+3x=40')); ok('two answers', tied('x=-3 or x=-4') === '{x|x}, {=-3|equals minus three} {or x|or x}, {=-4|equals minus four}', tied('x=-3 or x=-4'));
ok('a^m is said with its letter', tied('a^m÷a^n=a^(m-n)').startsWith('{a^m÷a^n|A to the power m divided by A'), tied('a^m÷a^n=a^(m-n)')); ok('words of a lesson', spoken('So $x = 2.5$, that is **25%** of ₦1,200.') === 'So x equals two point five, that is twenty five percent of one thousand two hundred naira.', spoken('So $x = 2.5$, that is **25%** of ₦1,200.'));

const part = JSON.parse(readFileSync(new URL('indices.1.json', dir))).parts.find(q => q.id === 'divide'), L = beats(part), good = () => ({ steps: L.map((b, i) => ({ n: i + 1, how: 'warm, step ' + 'abcdefghijklmnopqrstuvwxyz'[i], before: `${['talk', 'list', 'end'].includes(b.k) && b.notes ? b.notes.map(n => n.say).join('. ') + '. ' : ''}${'Alpha Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliet Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whisky Xray Yankee Zulu'.split(' ')[i]} we go on now`, after: b.k === 'open' ? b.notes.map(n => n.say).join('. ') : i % 2 ? 'See it?' : '' })) });
{ const box = {}; vm.runInNewContext(readFileSync(new URL('../../src/js/inkdata.js', import.meta.url), 'utf8') + ';this.k=Object.keys(STROKES)', box); const no = [...PEN].filter(c => !box.k.includes(c)); ok('every sign a note may hold is one her pen can write', !no.length, no); }
const c = check(L, good()); ok('a good answer passes whole', !c.bad.length && c.talk.every(Boolean), JSON.stringify(c.bad)); ok('and makes a class', !make(part, c.talk).why && make(part, c.talk).boards.some(b => b.s.some(s => /Bravo/.test(s[0]))));
const tryIt = (i, o) => { const g = good(); Object.assign(g.steps[i], o); return check(L, g); }, at = L.findIndex(b => b.k === 'line');
ok('a new number is refused', tryIt(at, { before: 'Think of ninety seven of them' }).bad.length === 1, tryIt(at, { before: 'Think of ninety seven of them' }).bad); ok('digits become words', tryIt(at, { before: 'Here are 2 of them, look' }).talk[at]?.before === 'Here are two of them, look'); ok('a sign is refused', tryIt(at, { before: 'So x = y here' }).bad.length === 1);
ok('a step that is missing is named', (g => { g.steps.splice(3, 1); return check(L, g).bad; })(good())[0][0] === 3); { const g = good(), s = 'we put them side by side and count again'; g.steps[at].before = `Look, ${s}, ${s}`; ok('words said twice are refused', check(L, g).bad.some(b => b[0] === at && /twice/.test(b[1])), check(L, g).bad); }
ok('marks cannot be brought in', !/[{}|]/.test(tryIt(at, { before: 'Look {#|here} now' }).talk[at].before)); ok('nonsense is not a class', check(L, null).bad.length === L.length);
ok('a poor step falls back to the lesson, the rest stays', (r => !r.why && r.boards.flatMap(b => b.s).some(s => s[0].includes(plainTalk(L[at + 0]).before.slice(0, 20))))(make(part, tryIt(at, { before: '=' }).talk)));
const P = prompt('Indices', part, L); ok('the model is given the facts of every step', L.every((_, i) => P.user.includes(`\n${i + 1}. [`)) && P.user.length < 16000, P.user.length); ok('one request for the voice', speech(turns(make(part).boards), 'v').input[0].content.length === make(part).boards.reduce((a, b) => a + b.s.length, 0));
if (process.argv[2]) { const r = make(JSON.parse(readFileSync(new URL(readdirSync(dir).find(f => f.startsWith(process.argv[2])), dir))).parts.find(q => q.id === process.argv[3])); for (const b of r.boards) { console.log('##', b.t); for (const s of b.s) console.log('  ', s[0], s.slice(1).map(a => (a[0] === 'f' ? 'figure' : a.join(' '))).join(' | ').slice(0, 160)); } }
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
