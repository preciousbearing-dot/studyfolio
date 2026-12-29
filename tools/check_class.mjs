/* Is a class fit to be recorded, and fit to be given out?   node tools/check_class.mjs <folder of classes> [part ...]
   FIX    must be mended: the class is refused.      LOOK   the writer must read it and be sure: nothing here can know it.
   The words come first (form, how much is written, the maths). Then, when there is a recording: that it was made from these very words, that every word was
   heard in the finished sound, and that the pen is with her voice (tools/voice/klass.py listens and writes that into <part>.report.json). */
import { readFileSync, existsSync, statSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { faults, parse, bind, lasts, sign, isLine, wordsOf } from '../engine/boards.js';
import { check as follow } from '../engine/working.js';
import { mathify } from '../engine/mathify.js';
import { guessed, showFile, timed } from './voice/shows.mjs';
import { lessonOf } from './voice/from.mjs';

const R = t => mathify(t) || [...t].map(v => (v === ' ' ? { type: 'space' } : { type: 'char', v, mode: 'math' })), js = f => JSON.parse(readFileSync(f, 'utf8'));
const verdict = ls => { try { return follow(ls.map(R)); } catch (e) { return ls.map(() => ({ is: 'skip' })); } }, BAD = ['wrong', 'lost', 'extra'];

/* the numbers in what she says, held against the numbers in the piece that is written meanwhile */
const NUM = new Map(); for (let n = 0; n < 1300; n++) { NUM.set(wordsOf(String(n)).join(' '), String(n)); NUM.set(wordsOf(String(n)).filter(w => w !== 'and').join(' '), String(n)); }
const PART = { half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fourth: 4, fourths: 4, fifth: 5, fifths: 5, sixth: 6, sixths: 6, seventh: 7, sevenths: 7, eighth: 8, eighths: 8, ninth: 9, ninths: 9, tenth: 10, tenths: 10, hundredth: 100, hundredths: 100, squared: 2, cubed: 3 };
export function numbers(said) { const w = said.flatMap(x => (x === 'million' ? ['million'] : [x])), out = []; for (let i = 0; i < w.length;) { let n = 9; for (; n; n--) if (i + n <= w.length && NUM.has(w.slice(i, i + n).join(' '))) break; if (n) { out.push(NUM.get(w.slice(i, i + n).join(' '))); i += n; } else { if (Object.hasOwn(PART, w[i])) out.push(String(PART[w[i]])); i++; } } return out; }
const digits = t => t.join('').replace(/^0+(?=\d)/, '').split('').sort().join('');
const onlyNumbers = p => digits((p.replace(/\s/g, '').match(/\d+/g) || []));
/* the digits only she says, and those only the pen writes; the 1 of "a half" and noughts may be said or left out */
const apart = (a, b) => { const y = [...b], x = [...a].filter(c => { const i = y.indexOf(c); if (i < 0) return true; y.splice(i, 1); return false; }), real = l => l.filter(c => c !== '1' && c !== '0').length > 0; return [real(x), real(y)]; };

/** the words of one part → { fix, look, n } */
export function checkWords(boards) {
  const fix = faults(boards), look = [], n = {}, some = []; if (fix.length) return { fix, look, n };
  let words = 0, tied = 0, lines = 0, laughs = 0; const styles = new Set();
  boards.forEach((b, i) => {
    const at = `board ${i + 1}`, out = new Set(b.s.flatMap(s => s.slice(1).filter(a => a[0] === 'x').map(a => a[1]))); let chain = [], put = 0;
    const flush = () => { if (chain.length > 1) verdict(chain).forEach((v, k) => { if (BAD.includes(v.is)) look.push(`${at}: "${chain[k]}" does not follow from "${chain[k - 1]}" (${v.say || v.is}). Right only when it begins something new or is a slip shown on purpose`); }); chain = []; };
    b.s.forEach((s, k) => {
      const p = parse(s[0]), here = `${at} step ${k + 1}`; words += p.words.length; laughs += p.laughs.length; if (!p.style) fix.push(`${here}: it does not say how it is said: begin with [warm, sure of herself] or the like`); else styles.add(p.style);
      if (p.words.length > 48) fix.push(`${here}: ${p.words.length} words in one step; at most 48. Make two steps of it`);
      for (const m of p.marks) { tied += m.piece === '#' ? 0 : m.to - m.from + 1; if (!m.piece || m.piece === '#' || /[a-z]{3}/i.test(m.piece.replace(/log|sin|cos|tan/g, ''))) continue; const said = p.words.slice(m.from, m.to + 1), a = digits(numbers(said)), c = onlyNumbers(m.piece); if (a === c) continue; const [more, less] = apart(a, c);   /* "three twos" counts them */ if (more && less && !said.some(w => /^(two|three|four|five|six|seven|eight|nine|ten)e?s$/.test(w) || w === 'sixes')) fix.push(`${here}: she says "${said.join(' ')}" while "${m.piece}" is written: the numbers are not the same`); else if (more || less) look.push(`${here}: she says "${said.join(' ')}" while "${m.piece}" is written: is it the same?`); }
      for (const a of s.slice(1)) {
        if (!isLine(a)) continue; lines++; put += a[0] === 'k' ? 0.5 : 1; if (a[0] === 't') { flush(); if (/[\^√]|\w_\w/.test(a[1])) fix.push(`${here}: "${a[1]}" is maths written as words, so the page would show its ^ or _ as it stands. Make it a "w" line`); if (a[1].split(/\s+/).length > 6) fix.push(`${here}: "${a[1]}" is a sentence on the board. Write only its key words, at most six`); continue; }
        const bare = a[1], [v] = verdict([bare]); if (v && BAD.includes(v.is) && ![...out].some(x => bare.includes(x.replace(/[[\]]/g, '')))) fix.push(`${here}: "${bare}" is not true (${v.say || v.is}). A slip that is shown on purpose must be crossed out: ['x', ...]`);
        const e = bare.split('='); if (e.length === 2 && e.every(x => x.trim()) && /[a-z]/i.test(bare)) { const q = verdict([e[0], '=' + e[1]]); if (q[1] && q[1].is === 'wrong') some.push(bare); }
        if (a[0] === 'w') { if (bare[0] !== '=' && !/=/.test(bare)) flush(); chain.push(bare); }
      }
    }); flush(); if (put > 12) fix.push(`${at}: too many lines; at most 12 (rough work counts half). Make two boards of it`); if (!put && !b.s.some(s => s.some(a => a[0] === 'f' || a[0] === 'g'))) look.push(`${at}: nothing is written but its title`);
  });
  /* the words themselves say something twice, close together */
  { const w = [], own = []; boards.forEach((b, i) => b.s.forEach((s, k) => { for (const x of parse(s[0]).words) { w.push(x.toLowerCase().replace(/[^a-z']/g, '')); own.push(`board ${i + 1} step ${k + 1}`); } }));
    for (let j = 1; j < w.length; j++) for (let i = Math.max(0, j - 40); i < j; i++) { let l = 0; while (j + l < w.length && w[i + l] === w[j + l]) l++; if (l < 8) continue; look.push(`${own[j]}: "${w.slice(j, j + l).join(' ')}" was said a moment ago (${own[i]}). Say it once, unless it must be heard twice`); j += l; break; } }
  if (some.length) look.push(`true for some values only, so each must be an equation and never a law or a simplification: ${some.join('   ')}`);
  n.secs = Math.round(lasts(boards)); n.words = words; n.boards = boards.length; n.tied = Math.round(tied / words * 100); n.lines = lines; n.laughs = laughs;
  if (n.secs < 60) fix.push(`it takes only ${n.secs} seconds; at least 60`); if (words > 800) fix.push(`${words} words; at most 800: say less, or it is two parts`);
  if (n.tied > 68) fix.push(`the pen follows ${n.tied}% of her words; at most 68%. She must talk: write only the numbers, the expressions and the idea`); if (n.tied < 20) look.push(`the pen follows only ${n.tied}% of her words`);
  if (styles.size < Math.min(4, boards.length + 1)) fix.push('she says it all in one way: how it is said must change with what is said');
  return { fix, look, n };
}
/** what was heard in the finished sound */
export function checkSound(dir, p, boards) {
  const f = x => join(dir, `${p}.${x}`), fix = []; if (!existsSync(f('ogg')) || !existsSync(f('take.json'))) return { none: true, fix }; const t = js(f('take.json')), s = sign(boards);
  if (t.sign !== s) fix.push('it was recorded from other words: record it again'); if (t.boards.length !== boards.length || t.boards.some((x, i) => x.a.length !== bind(boards[i]).marks.length)) fix.push('the pen does not fit the boards: cut it again');
  let last = 0; for (const b of t.boards) for (const [a, z] of b.a) { if (a < last - 0.001 || z < a) { fix.push('the pen would be in two places at once'); break; } last = a; } if (last > t.end) fix.push('the pen writes after the sound has ended');
  if (!existsSync(f('report.json'))) { fix.push('nobody has listened to the finished sound: klass.py listen'); return { fix }; } const r = js(f('report.json'));
  if (r.sign !== t.sign || r.bytes !== statSync(f('ogg')).size) fix.push('the listening report belongs to another recording: klass.py listen'); fix.push(...r.fix); return { fix, look: r.look, r };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [dir, ...only] = process.argv.slice(2), all = await lessonOf(dir); let bad = 0, said = 0; const names = only.length ? only : Object.keys(all);
  for (const p of names) {
    if (!all[p]) { console.log(`${p}: no such file`); bad++; continue; } const w = checkWords(all[p]), S = showFile(dir, p), T = existsSync(join(dir, `${p}.take.json`)) ? js(join(dir, `${p}.take.json`)) : null; if (S.length && !w.fix.length) { const q = timed(all[p], S, T ?? guessed(all[p], S)); w.fix.push(...q.fix); w.look.push(...q.look); } const s = w.fix.length ? { none: true, fix: [] } : checkSound(dir, p, all[p]); bad += w.fix.length + s.fix.length ? 1 : 0; if (!s.none && !s.fix.length) said++;
    console.log(`${p}: ${w.fix.length + s.fix.length ? 'NOT YET' : s.none ? 'words PASSED, not recorded' : 'PASSED, recorded'}${w.n.secs ? `  (${w.n.boards} boards, ${w.n.words} words, about ${w.n.secs} s, ${w.n.lines} lines, pen on ${w.n.tied}% of the words)` : ''}`);
    for (const x of [...w.fix, ...s.fix]) console.log('   FIX   ' + x); for (const x of [...w.look, ...(s.look || [])]) console.log('   LOOK  ' + x);
  }
  console.log(`${names.length} parts, ${bad} to mend, ${said} recorded and heard whole`); process.exit(bad ? 1 : 0);
}
