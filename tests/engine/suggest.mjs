/* The words the ABC tab offers (engine/suggest.js). */
import { suggest, near, wordsOf } from '../../engine/suggest.js';
import { WORDS } from '../../engine/words.js';
let n = 0; const bad = []; const ok = (s, v, x) => { n++; if (!v) bad.push(s + ' ' + JSON.stringify(x)); };
ok('there', suggest('theref').includes('therefore'), suggest('theref')); ok('capital', suggest('Theref')[0] === 'Therefore'); ok('all capitals', suggest('QUAD')[0]?.startsWith('QUADR'), suggest('QUAD'));
for (const [a, b] of [['therefroe', 'therefore'], ['quadratc', 'quadratic'], ['trianlge', 'triangle'], ['equattion', 'equation'], ['hypotenose', 'hypotenuse'], ['Simultanious', 'Simultaneous']]) ok(a, suggest(a).includes(b), suggest(a));
ok('a right word is left alone', suggest('triangle').every(w => w.startsWith('triangle')), suggest('triangle')); ok('one letter: nothing', !suggest('t').length); ok('letters and figures: nothing', !suggest('x2').length); ok('two letters of maths may be offered words, never more than three', suggest('ab').length <= 3);
ok('one letter more is not worth a touch', !suggest('triangl').includes('triangle'), suggest('triangl')); ok('his own first', suggest('Ade', ['adebayo'])[0] === 'Adebayo'); ok('his own word is no slip', !suggest('kobbo', ['kobbo']).length);
ok('near', near('abcd', 'abdc') && near('abc', 'abcd') && !near('abcd', 'dcba') && !near('abc', 'abc'));
ok('no word twice, all plain', new Set(WORDS).size === WORDS.length && WORDS.every(w => /^[a-z]{3,}$/.test(w)), WORDS.filter(w => !/^[a-z]{3,}$/.test(w)).slice(0, 9)); ok('enough', WORDS.length > 1500);
/* every word can be reached before it is whole, and no answer is the word itself */
let never = 0; for (const w of WORDS.filter(w => w.length > 5)) { let got = false; for (let i = 2; i < w.length - 1; i++) if (suggest(w.slice(0, i)).includes(w)) { got = true; break; } if (!got) never++; } ok('most words are offered before they are whole', never < WORDS.length * .12, never);
const d = { order: ['a', 'b'], blocks: { a: { row: [...'Volume of a cone'].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v })) }, b: { row: [...'frustum'].map(v => ({ type: 'char', v })) } } }; ok('the page\'s words', wordsOf(d).join() === 'frustum,volume,cone', wordsOf(d));
const t0 = performance.now(); for (let i = 0; i < 300; i++) suggest('zzqqx' + 'abc'[i % 3]); ok('fast', (performance.now() - t0) / 300 < 2, (performance.now() - t0) / 300);
console.log(bad.length ? 'FAILED ' + bad.length + '\n' + bad.join('\n') : 'ALL PASSED ' + n); process.exit(bad.length ? 1 : 0);
