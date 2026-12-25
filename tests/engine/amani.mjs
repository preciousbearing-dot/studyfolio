/* Amani's own thinking (engine/amani.js). node tests/engine/amani.mjs */
import { solve, judge } from '../../engine/solver.js';
import { intent as want, prompt, blocks, untex, speakUp, topicNamed, CHARS, LANGS, LENS, WAYS, MODES, modelName } from '../../engine/amani.js';
const intent = (t, o = {}) => want(t, { ...o, solve });
let bad = 0; const ok = (n, c, x) => { if (!c) { bad++; console.log('FAIL ' + n, x === undefined ? '' : JSON.stringify(x)); } };
const last = t => { const r = solve(t); return r && r.rows.length ? r.rows.at(-1)[0] : r && r.say; };
/* answers known beforehand */
for (const [q, a] of [['2x + 3 = 11', 'x = 4'], ['Solve 5x − 7 = 2x + 8', 'x = 5'], ['3(x + 2) = 2x − 5', 'x = −11'], ['x/2 + x/3 = 5', 'x = 6'], ['7 = 2x − 1', 'x = 4'], ['4 − y = 9', 'y = −5'], ['3x=2', 'x = 2/3'], ['0.5x + 1 = 3', 'x = 4'],
  ['x² + 5x + 6 = 0', 'x = −3 or x = −2'], ['x^2 - 9 = 0', 'x = 3 or x = −3'], ['x² = 8', 'x = 2sqrt(2) or x = −2sqrt(2)'], ['2x² − 3x − 2 = 0', 'x = −1/2 or x = 2'], ['x² + 6x + 9 = 0', 'x = −3 twice'], ['x^2 = 5x', 'x = 0 or x = 5'], ['x² + 4x = 0', 'x = 0 or x = −4'], ['x² + 3x + 1 = 0', 'x = −2.62 or x = −0.38'], ['(x-1)(x+4)=6', 'x = −5 or x = 2'], ['-x² + 4 = 0', 'x = 2 or x = −2'], ['3x² − 12 = 0', 'x = 2 or x = −2'], ['x² + 2x + 9 = 9 + 2x', null],
  ['2x + y = 8 and x + 3y = 9', 'x = 3'], ['x + y = 5, x - y = 1', 'y = 2'], ['3x + 2y = 12; 5x − 3y = 1', 'y = 3'], ['x + y = 2 and x + y = 3', null],
  ['2 + 3 × 4', '2 + 3 × 4 = 14'], ['what is 15 × 3 − 7?', '15 × 3 − 7 = 38'], ['25% of 80', '(25)/100 × 80 = 20'], ['3/4 + 1/2', '5/4 = 1.25'], ['√50', '5√2 ≈ 7.071'], ['0.1 + 0.2', '0.1 + 0.2 = 0.3'], ['3 1/2 + 1/4', '15/4 = 3.75'], ['12 000 × 3', '12 000 × 3 = 36000'], ['2^10', '2^10 = 1024']]) {
  const g = last(q); if (a === null) ok(q, solve(q) === null || solve(q).none || solve(q).rows.length > 0); else ok(q, g === a, g);
}
ok('no real answer', solve('x² + x + 5 = 0').none); ok('nothing by 0', /divided by 0/.test(solve('4/0').say)); ok('no answer', solve('2x + 1 = 2x + 3').none); ok('always', /every value/.test(solve('2(x + 1) = 2x + 2').say));
/* what is not a sum or an equation is left alone */
for (const t of ['Why must one bracket be zero?', '3', 'x + 2', '12/10/2026', 'page 4', 'Solve sin x = 0.5', 'a² + b² = c²', 'I got 5 + 3 wrong', 'x³ = 8', '2x + y = 8', 'y = 3', '', '5 6', 'https://a.b/c?d=1']) ok('left alone: ' + t, solve(t) === null, solve(t));
/* many made at random: every answer is put back into the question, and every line is held against the checker */
let seed = 7; const R = (a, b) => { seed = (seed * 48271) % 2147483647; return a + seed % (b - a + 1); }, sg = n => (n < 0 ? '- ' + -n : '+ ' + n); let n = 0, none = 0;
const vals = (s, x) => s.replace(/−/g, '-').split(/ or | twice/).map(p => p.trim()).filter(Boolean).map(p => { const e = p.replace(x + ' = ', ''); return Function('sqrt', `return ${e.replace(/(\d)sqrt/g, '$1*sqrt')}`)(Math.sqrt); });
for (let i = 0; i < 1500; i++) {
  const [a, b, c, d] = [R(-9, 9), R(-20, 20), R(-9, 9), R(-20, 20)]; const q = `${a}x ${sg(b)} = ${c}x ${sg(d)}`, s = solve(q); if (a === 0 || a === c || !s) { none++; continue; } n++; const v = vals(s.rows.at(-1)[0], 'x')[0]; ok(q, Math.abs(a * v + b - c * v - d) < 1e-9, s.rows);
}
for (let i = 0; i < 1500; i++) {
  const [a, b, c] = [R(1, 6) * (R(0, 1) || -1), R(-12, 12), R(-15, 15)], q = `${a}x^2 ${sg(b)}x ${sg(c)} = 0`, s = solve(q), D = b * b - 4 * a * c; ok('is solved: ' + q, s); if (!s) continue; n++; if (D < 0) { ok(q + ' has none', s.none); continue; } const l = vals(s.rows.at(-1)[0], 'x'), near = Number.isInteger(Math.sqrt(D)) || !b ? 1e-6 : .1; ok(q, l.length === (D ? 2 : 1) && l.every(v => Math.abs(a * v * v + b * v + c) <= near * (1 + Math.abs(2 * a * v + b))), s.rows);
}
ok('enough were solved', n > 2500, [n, none]);
/* what he says */
const o = { topics: ['Sets', 'Quadratic equations', 'Indices', 'Simple equations and variation', 'Mean, median and mode'], books: [{ id: 3, title: 'Algebra' }] }, w = t => { const r = intent(t, o); return r && [r.do, r.to || r.topic || r.id || ''].join(' ').trim(); };
for (const [t, a] of [['Check my working', 'check'], ['Is my working right?', 'check'], ['Give me a hint', 'hint'], ['Take me to class', 'class'], ['take me to sets', 'topic Sets'], ['teach me quadratics', 'class Quadratic equations'], ['Open Algebra', 'book 3'], ['open my algebra notebook', 'book 3'], ['go to settings', 'go settings'], ['Take me to the library.', 'go library'], ['dark mode', 'dark'], ['x + 1 = 3', 'solve'], ['Why is a minus times a minus a plus?', null], ['show me why it works', null], ['The dark side of the moon', null], ['teach me how to dance', null]]) ok('he says: ' + t, w(t) === a, w(t));
ok('a topic by part of its name', topicNamed('median', o.topics) === 'Mean, median and mode' && topicNamed('', o.topics) === '');
/* her answer */
const a = blocks('Look at **both** brackets.\n\nOne of $x + 2$ must be zero.\n| x + 2 = 0 or x + 3 = 0 | A product is zero only if a part of it is |\n| $x = -2$ or $x = -3$ | Take each from both sides\n\n- one\n- two\n>> Give me one like it\n>> Go on\n>> Third');
ok('its blocks', a.map(b => b.k).join() === 'p,p,work,list,next', a); ok('its working', a[2].l.length === 2 && a[2].l[0][1] === 'A product is zero only if a part of it is' && !a[2].l[1][0].includes('$'), a[2]); ok('two replies', a[4].l.length === 2);
ok('LaTeX', untex('\\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}') === '(-b ± sqrt(b^2 - 4ac))/(2a)' || untex('\\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}') === '(-b ± sqrt(b^2 - 4ac))/2a', untex('\\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}')); ok('LaTeX in words', blocks('So \\(x^{2} = 4\\).')[0].t === 'So $x^2 = 4$.', blocks('So \\(x^{2} = 4\\).'));
ok('LaTeX by itself', blocks('Then\n\\[x = 3\\]\nso')[1].k === 'work', blocks('Then\n\\[x = 3\\]\nso')); ok('headings and rules', blocks('## Step 1\n---\nok').map(b => b.t).join('|') === '**Step 1**|ok'); ok('no html is made', blocks('<img src=x onerror=1>')[0].t === '<img src=x onerror=1>');
const long = 'First $x^2$ then **bold** words.\n| a = 1 | why\n>> Go on'; for (let i = 0; i <= long.length; i++) { const b = blocks(long.slice(0, i), true); ok('half an answer ' + i, b.every(x => x.k !== 'p' || (x.t.match(/\$/g) || []).length % 2 === 0 && (x.t.match(/\*\*/g) || []).length % 2 === 0), b); }
ok('a slip of hers is seen', judge([['x^2 + 5x + 6 = 0'], ['(x + 2)(x + 3) = 0'], ['x = 2 or x = −3']]).join() === ',ok,no', judge([['x^2 + 5x + 6 = 0'], ['(x + 2)(x + 3) = 0'], ['x = 2 or x = −3']]));
/* what she is told */
const set = { chr: 'padi', lang: 'light', len: 'short', way: 'ask', mode: 'full' }, p = prompt(set, { where: 'Algebra, page 4', question: 'Solve x² = 4', lines: [[1, 'x = 2']], checked: true }); ok('she is told what he sees', /Algebra, page 4/.test(p) && /1\. x = 2/.test(p) && /no slip/.test(p) && /Pidgin/.test(p) && /whole solution/.test(p));
ok('an exercise that is marked is not solved for him', /Never give the final answer/.test(prompt(set, { graded: true })) && !/He wants the whole solution/.test(prompt(set, { graded: true }))); ok('choices she does not know', prompt({}, {}).length > 400); for (const l of [CHARS, LANGS, LENS, WAYS, MODES]) ok('names', l.every(x => x.length >= 3 && x[1].length < 18));
ok('names of models', ['gemini/gemini-3.8-flash', 'groq/openai/gpt-oss-120b', 'groq/qwen/qwen3.8-27b', 'openrouter/z-ai/glm-5.3:free', 'nvidia/moonshotai/kimi-k3', 'openrouter/openrouter/free', 'openrouter/google/gemma-4-26b-a4b-it:free'].map(modelName).join('|') === 'Gemini 3.8 Flash|GPT-OSS 120B|Qwen 3.8 27B|GLM 5.3|Kimi K3|Any free model|Gemma 4 26B', ['gemini/gemini-3.8-flash', 'groq/openai/gpt-oss-120b', 'groq/qwen/qwen3.8-27b', 'openrouter/z-ai/glm-5.3:free', 'nvidia/moonshotai/kimi-k3', 'openrouter/openrouter/free', 'openrouter/google/gemma-4-26b-a4b-it:free'].map(modelName));
/* she speaks up */
ok('no words without a fact', ['home', 'library', 'school', 'topic', 'part', 'settings', 'classroom', 'page', 'x'].every(at => speakUp({ at }) === null)); const h = speakUp({ at: 'home', set: { key: 'a', left: 1, topic: 'Indices', id: 1, pg: 2 } }); ok('home', h.say === 'One question left in Indices. Shall we finish?' && h.acts[0][1].pg === 2); ok('page', /^Line 5 /.test(speakUp({ at: 'page', slip: { n: 5, key: 'k' } }).say));
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
