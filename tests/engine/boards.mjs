/* The lessons at the board: the form, every sentence can be read aloud, and every line of maths is true. Arithmetic is worked out by plain numbers;
   an equation's roots are found by numbers and compared with the line after it. node tests/engine/boards.mjs [show] */
import { BOARDS } from '../../engine/boardquad.js';
import { faults, flat, piece, lineNodes, spoken, lasts, hasBoards, boardsFor, parse, bind, sign, wordsOf } from '../../engine/boards.js';
import { LESSON } from '../../engine/lessonquad.js';
import { tie, guess } from '../../engine/tie.js';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { check, eq as same, finish } from './dsl.mjs';
const eq = (n, a, b) => same(n, JSON.stringify(a), JSON.stringify(b));

eq('a board for every part of the lesson', Object.keys(BOARDS), LESSON.parts.map(p => p.id));
eq('nothing is wrong with their form', Object.values(BOARDS).flatMap(faults), []);
eq('it is data and nothing else', JSON.parse(JSON.stringify(BOARDS)), BOARDS);
check('found by the lesson\'s name', hasBoards('quad') && !hasBoards('toString') && (await boardsFor('quad')) === BOARDS);
eq('pieces', [piece('b^2-4ac'), piece('(x+3)'), flat(lineNodes(['w', 'x=(-b±√(b^2-4ac))/(2a)'])), flat(lineNodes(['t', 'x + 2']))], ['b2−4ac', '(x+3)', 'x=−b±b2−4ac2a', 'x+2']);
check('how long a sentence takes', spoken('') === 0 && spoken('One two three four five.') > 2 && spoken('One two three four five.') < 4);
const len = Object.fromEntries(Object.entries(BOARDS).map(([k, b]) => [k, Math.round(lasts(b))])); check('each part takes between one and five minutes', Object.values(len).every(s => s > 60 && s < 300), JSON.stringify(len));

/* what an AI might send that is not a lesson */
const F = { w: 100, h: 60, parts: { a: { l: [[0, 0], [9, 9]] }, b: { t: 'x', at: [5, 5] }, c: { way: [[0, 0], [9, 0]] } } }, G = { c: [[1, 0, 0]], x: [0, 1], ax: [[0, 1, 1], [0, 1, 1]], say: 'x' };
const B = (text, ...acts) => [{ t: 'T', s: [['Say {#|the title}'], ['{x|x} {=2|is two}', ['w', 'x=2']], [text, ...acts]] }];
eq('good ones pass', [B('Look at {|this}', ['o', 'x']), B('{|Here}', ['g', G]), B('It {|goes}', ['f', F], ['d', '#a #b']), B('{|There}', ['p', '[2]', 'v']), B('{y|y}{=3|, three}', ['k', 'y=3'])].map(faults), [[], [], [], [], []]);
eq('bad ones do not', [null, [], [{}], [{ t: 'T', s: [] }], [{ t: 'T', s: [['']] }], [{ t: 'T', s: [['No title']] }], B('It is 2'), B('Say x^2'), B('A {|mark}'), B('No mark', ['w', 'y=2']), B('{y|y}', ['w', 'y=2']), B('{|a}', ['o', 'y']), B('{|a}', ['o', 'x', 'red']), B('{|a}', ['w', '']), B('{|a}', ['w', 'x'.repeat(99)]), B('{|a}', ['html', '<b>']), B('{|a}', 'w'), B('{|a}', ['d', '#a']), B('{|a}', ['f', { w: 999, h: 9, parts: {} }], ['d', '#a']), B('{|a}', ['g', { ...G, c: 'x' }]), B('{|a}', ['g', { ...G, ax: [[0, 9e9, 1], [0, 1, 1]] }])].map((b, i) => (faults(b).length ? 0 : i + 1)).filter(Boolean), []);

/* what she says is what she writes: her words turned into signs, and compared with the piece they are tied to */
const NUM = {}; for (let n = 0; n < 1300; n++) NUM[wordsOf(String(n)).join(' ')] = n;
const signs = t => { const w = wordsOf(t), out = []; for (let i = 0; i < w.length;) { let n = 9; for (; n; n--) if (NUM[w.slice(i, i + n).join(' ')] !== undefined) break; if (n) { out.push(NUM[w.slice(i, i + n).join(' ')]); i += n; } else out.push(w[i++]); }
  return (' ' + out.join(' ') + ' ').replace(/ plus or minus /g, ' ± ').replace(/ or minus /g, ' or - ').replace(/ minus /g, ' - ').replace(/ plus /g, ' + ').replace(/ point /g, '.').replace(/\.(\d( \d)*)/g, (_, d) => '.' + d.replace(/ /g, '')).replace(/ squared /g, ' ^2 ').replace(/ all squared /g, ' ^2 ').replace(/ (equals|is|are|gives me) /g, ' = ').replace(/ alpha /g, ' α ').replace(/ alpha /g, ' α ').replace(/ beta /g, ' β ').replace(/ (a )?half /g, ' 1 2 ').replace(/ more than = /, ' > ').replace(/ (all|over|times|into|divided|by|the|square|root|of|and|with|same|again|put|together|that|two different|it|as well|too|so|exactly|about|less than|more than|hours?) (?=\S)/g, ' ').replace(/ (all|over|times|into|divided|by|the|root|of|and|with|too|hours?|well|as|sum|together) /g, ' ').replace(/\s+/g, ''); };
const shape = t => t.replace(/\\/g, '').replace(/−/g, '-').replace(/[()×÷/√,\s]/g, '').replace(/([a-zα-ω)\d])\^2/g, '$1^2'), odd = [];
for (const [k, bs] of Object.entries(BOARDS)) for (const b of bs) for (const st of b.s) { const p = parse(st[0]); for (const m of p.marks) { if (!m.piece || m.piece === '#' || /[a-z]{2}|:/.test(m.piece.replace(/\bor\b/g, ''))) continue; const said = p.words.slice(m.from, m.to + 1).join(' '), x = signs(said), y = shape(m.piece); if (x !== y && x !== y.replace(/^=/, '')) odd.push(`${k}: ${m.piece} | ${said} | ${x}`); } }
if (process.argv[2]) console.log(odd.join('\n'));
check('what is said is what is written, but for a few said in other words', odd.length < 36, odd.length + '\n' + odd.join('\n'));

/* every line, by numbers */
const js = t => { let s = t.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, ''); s = s.replace(/√(\d+(?:\.\d+)?)/g, 'Q($1)').replace(/√\(/g, 'Q('); s = s.replace(/(\d|[a-zαβ)])(?=[a-zαβ(Q])/g, '$1*').replace(/Q\*\(/g, 'Q('); s = s.replace(/\)(?=\d)/g, ')*'); return s.replace(/\^/g, '**').replace(/(^|[(=+*/-])-(\d+(?:\.\d+)?|[a-z])\*\*/g, '$1-1*$2**'); };
const val = (t, v = {}) => new Function(...Object.keys(v), 'Q', 'return ' + js(t))(...Object.values(v), Math.sqrt), near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
/* the roots of an equation in one letter: where the difference of its sides changes sign or touches 0 (its fractions cleared by the search itself) */
const rootsOf = (t, v) => { const [l, r] = t.split('='), f = x => val(l, { [v]: x }) - val(r, { [v]: x }), out = []; const h = 1 / 64; let a = -64, fa = f(a);
  for (let i = 1; i <= 128 * 64; i++) { const b = -64 + i * h, fb = f(b); if (fb === 0) out.push(b); else if (fa !== 0 && Number.isFinite(fa * fb) && fa * fb < 0) { let p = a, q = b, fp = fa; for (let k = 0; k < 60; k++) { const m = (p + q) / 2, fm = f(m); if (fp * fm <= 0) q = m; else { p = m; fp = fm; } } if (Math.abs(f((p + q) / 2)) < 1) out.push((p + q) / 2); } a = b; fa = fb; }
  return out; };
const letters = t => [...new Set((t.replace(/\bor\b/g, '').match(/[a-zαβ]/g) || []))];
const setOf = t => { const v = letters(t); if (v.length !== 1 || !t.includes('=')) return null; const out = t.split(/ or /).flatMap(s => (s.includes('±') ? [s.replace('±', '+'), s.replace('±', '-')] : [s])).flatMap(s => rootsOf(s, v[0])); return out.map(x => Math.round(x * 1000) / 1000 + 0).sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 0.002); };
/* lines that are not meant to follow from the one before: a new equation begins (N), or a slip shown on purpose (S) */
const say = [], sums = []; let compared = 0, summed = 0;
for (const [k, bs] of Object.entries(BOARDS)) for (const [i, b] of bs.entries()) {
  let was = null;
  for (const s of b.s) for (const a of s.slice(1)) if (a[0] === 'w' || a[0] === 'k') {
    const t = a[1]; if (!letters(t.replace(/[A-Z]/g, 'q')).length) { const ps = t.split('=').filter(Boolean); if (ps.length > 1 && !ps.every(p => near(val(p), val(ps[0]), /\d\.\d{4}/.test(t) ? 1e-4 : 1e-6))) sums.push(t); else summed++; continue; }
    if (a[0] === 'k') continue;
    const now = setOf(t); if (!now) { was = null; continue; }
    if (was && letters(was.t)[0] === letters(t)[0]) { compared++; if (now.length !== was.r.length || now.some((x, j) => !near(x, was.r[j], 0.006))) say.push(`${k} ${i + 1}: ${was.t} → ${t}`); }
    was = { t, r: now };
  }
}
eq('sums are right', sums, []);
eq('every equation has the roots of the one before, but for these', say, [
  'zero 3: x=3/2 or x=-4 → x(x-6)=0', 'zero 4: (x-2)(x-3)=2 → x-2=2 or x-3=2', 'zero 4: x-2=2 or x-3=2 → x^2-5x+6=2', 'factor 3: x=-3 or x=5 → x^2+20=9x', 'special 1: x=0 or x=4 → x=4', 'special 4: x=-7 or x=7 → 4x^2-25=0',
  'roots 1: x^2+3x-10=0 → x=1/2 or x=-3']);   /* new questions, and two slips shown on purpose */
check('many were compared', compared > 60 && summed > 60, compared + ' and ' + summed);


/* the pen is never late and never in two places, whatever the speed of the voice */
{ let late = 0, cross = 0, n = 0; for (const bs of Object.values(BOARDS)) for (const pace of [1, 0.6, 1.5]) { const need = bs.map(b => bind(b).marks.map(m => ({ kind: m.act < 0 ? 'title' : b.s[m.step][m.act + 1][0], len: 160, from: [30, 40], to: [200, 60] }))), g = guess(bs), r = tie(bs, need, { ...g, words: g.words.map(w => w.map(x => x * pace)), end: g.end * pace }); let last = 0; r.boards.forEach((b, i) => { if (i && b.t < last) cross++; b.a.forEach(([p, q]) => { n++; if (p < last - 0.001) cross++; if (q <= p) late++; last = q; }); if (b.s.some((x, j) => j && x < b.s[j - 1])) cross++; }); if (r.end < last) late++; }
  check('one thing at a time, in order', !late && !cross && n > 900, [late, cross, n].join(' ')); }

/* her recordings: made from these very words, whole, and every mark inside them */
{ const bad = []; let size = 0; for (const [k, b] of Object.entries(BOARDS)) { const f = `src/voice/quad/${k}`; if (!existsSync(f + '.json') || !existsSync(f + '.ogg')) { bad.push(k + ': no recording'); continue; } const r = JSON.parse(readFileSync(f + '.json', 'utf8')); size += statSync(f + '.ogg').size; if (r.sign !== sign(b)) bad.push(k + ': recorded from other words'); if (r.boards.length !== b.length || r.boards.some((x, i) => x.a.length !== bind(b[i]).marks.length || x.s.length !== b[i].s.length)) bad.push(k + ': other marks'); if (Math.abs(r.env.length / 15 - r.end) > 0.5) bad.push(k + ': its loudness'); }
  eq('every part is recorded, from the words as they stand', bad, []); check('and they are not heavy', size > 2e6 && size < 14e6, size); }
finish();
