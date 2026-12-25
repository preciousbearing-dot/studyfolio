// The Home greeting (shell/src/greet.ts): the right part of the day, no empty name, never the same line twice in a row,
// special moments. Run: node --experimental-strip-types tests/shell/greet.mjs
import { BANDS, bandOf, greet } from '../../shell/src/greet.ts';

let failed = 0;
const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) failed++; };
const at = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min);
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const text = g => g.a + g.n + g.b;

// every hour falls in exactly one part of the day, in order
const want = h => (h < 4 ? 'late' : h < 6 ? 'dawn' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night');
check('every hour has the right part of the day', [...Array(24).keys()].every(h => BANDS[bandOf(h)].key === want(h)));

// no leftover placeholders, with or without a name, at every hour and many random draws (Tuesday: no weekday specials)
let clean = true, nameless = true;
for (let h = 0; h < 24; h++) for (let i = 0; i < 40; i++) {
  for (const name of ['', 'Tobi']) {
    const g = greet({ now: at(2026, 12, 15, h), name, random: Math.random });
    if (/[{}]/.test(text(g) + g.q) || !text(g).trim() || !g.q) clean = false;
    if (!name && (g.n || /,\s*[.?!]/.test(text(g)))) nameless = false;
  }
}
check('no {name} or {last} is ever shown, and there is always a headline and a question', clean);
check('without a name, no line with a gap for the name is used', nameless);
const named = greet({ now: at(2026, 12, 15, 8), name: 'Tobi', random: seq(0, 0, 0.9) });
check('with a name, it is put in its own part (drawn in gold)', named.n === 'Tobi' && text(named) === 'Good morning, Tobi.');

let his = true;
for (let h = 0; h < 24; h++) for (let i = 0; i < 40; i++) if (greet({ now: at(2026, 12, 15, h), name: 'Tobi', random: Math.random }).n !== 'Tobi') his = false;
check('when his name is known, every greeting has it', his);

// never the same headline twice in a row
const first = greet({ now: at(2026, 12, 15, 19), name: 'Tobi', random: seq(0, 0, 0.9) });
const again = greet({ now: at(2026, 12, 15, 19), name: 'Tobi', previous: first.key, random: seq(0, 0, 0.9) });
check('the same draw twice gives a different headline', first.key !== again.key && text(first) !== text(again));

// the evening question can name the notebook, only when there is one
const ev = greet({ now: at(2026, 12, 15, 19), name: '', last: { title: 'Indices', at: Date.now() - 3 * 3600e3 }, random: seq(0, 0.99, 0.9) });
check('the evening can ask to finish the last notebook', ev.q === 'Shall we finish Indices?');
const evNo = greet({ now: at(2026, 12, 15, 19), name: '', random: seq(0, 0.99, 0.9) });
check('without a last notebook it never asks to finish one', !/finish/.test(evNo.q));

// special moments
const back = greet({ now: at(2026, 12, 15, 10), name: '', last: { title: 'Sets', at: at(2026, 12, 15, 9, 45).getTime() }, random: seq(0, 0, 0.1, 0) });
check('back within half an hour: Welcome back, carry on with the notebook', text(back) === 'Welcome back.' && back.q === 'Carry on with Sets?');
const mon = greet({ now: at(2026, 12, 14, 8), name: '', random: seq(0, 0, 0.1, 0) });
check('Monday morning: New week, new pages.', text(mon) === 'New week, new pages.');
const fri = greet({ now: at(2026, 12, 18, 14), name: '', random: seq(0, 0, 0.1, 0) });
check('Friday without a name: the Friday line (it has a name gap) is not used', !/Friday/.test(text(fri)));
const fri2 = greet({ now: at(2026, 12, 18, 14), name: 'Ada', random: seq(0, 0, 0.1, 0) });
check('Friday with a name: Finish the week strong', text(fri2) === 'Friday. Finish the week strong, Ada.');
const late = greet({ now: at(2026, 12, 15, 2), name: '', random: seq(0, 0, 0.1, 0) });
check('after 1 am it gently suggests sleep', /Sleep helps/.test(late.q));
const wk = greet({ now: at(2026, 12, 15, 9), name: '', last: { title: 'X', at: at(2026, 12, 1, 9).getTime() }, random: seq(0, 0, 0.1, 0) });
check('after a long break: your notebooks kept your place', wk.q === 'Your notebooks kept your place.');
check('the date is written out (Tuesday 15 December)', greet({ now: at(2026, 12, 15, 9), name: '' }).date === 'Tuesday 15 December');

console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
