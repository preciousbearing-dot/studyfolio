/* Every topic of School has its own sculpture and sentence (shell/src/art.ts), the picture is in the app, and a name is not caught by a piece of
   another word ("Integration" holds "ratio"). Run: node --experimental-strip-types tests/shell/art.mjs [file with more names, a JSON list] */
import { existsSync, readFileSync } from 'node:fs';
import { topicArt, topicSay } from '../../shell/src/art.ts';
const root = new URL('../../', import.meta.url), src = readFileSync(new URL('shell/src/School.tsx', root), 'utf8'), i = src.indexOf('TOPICS');
const list = [...src.slice(i, src.indexOf('\n};', i)).matchAll(/'([^']+)'/g)].map(m => m[1]).filter(t => !/ term$/.test(t));
const more = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : [];
let bad = list.length < 30 ? 1 : 0;
for (const t of new Set([...list, ...more])) {
  const p = topicArt(t);
  if (more.length) console.log(t.padEnd(50), p.slice(10, -5));
  if (!topicSay(t) || !existsSync(new URL('src/' + p, root))) { bad++; console.log('FAIL no picture or sentence for', t, p); }
}
for (const [t, p] of [['Integration', 'integ'], ['Trigonometric ratios', 'trig'], ['Ratio and proportion', 'coins'], ['Differentiation', 'deriv'], ['Sequences and series', 'sequence'], ['The basics', 'balance']]) if (topicArt(t) !== `img/brand/${p}.webp`) { bad++; console.log('FAIL', t, topicArt(t)); }
console.log(bad ? `${bad} FAILED` : `ALL PASSED ${list.length}`); process.exit(bad ? 1 : 0);
