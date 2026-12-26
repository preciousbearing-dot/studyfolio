/* What the ABC tab offers while a word is being written (0.41.0): at most three words. First those he has already written on this page, then the words of
   our lessons, the most used first (engine/words.js). A word that begins like no other is held against the list for one slip: a letter too many, too few,
   another one, or two that changed places. Nothing is ever changed by itself: he touches a word, or goes on writing. */
import { WORDS } from './words.js';
const RANK = new Map(WORDS.map((w, i) => [w, i])), BY = new Map();
for (const w of WORDS) { const k = w.slice(0, 2); if (!BY.has(k)) BY.set(k, []); BY.get(k).push(w); }

/* one slip apart? */
export function near(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
  return x.length <= 1 && y.length <= 1 || x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0];
}
/* as he began it: Therefore after The, THEREFORE after THE */
const like = (w, t) => (t.length > 1 && t === t.toUpperCase() ? w.toUpperCase() : t[0] !== t[0].toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w);
export function suggest(typed, own = []) {
  if (!/^[A-Za-z]{2,24}$/.test(typed)) return [];
  const t = typed.toLowerCase(), out = [], add = w => { if (w !== t && !out.includes(w)) out.push(w); }, longer = w => w.startsWith(t) && w.length > t.length + 1;
  for (const w of own) if (longer(w)) add(w);
  for (const w of BY.get(t.slice(0, 2)) || []) if (out.length < 3 && longer(w)) add(w);
  if (!out.length && t.length >= 4 && !RANK.has(t) && !own.includes(t) && !WORDS.some(w => w.startsWith(t))) for (const w of WORDS) { if (out.length === 3) break; if (near(t, w)) add(w); }
  return out.slice(0, 3).map(w => like(w, typed));
}
/* the words of a page, written more than three letters long, the last first; not the one under the pen */
export function wordsOf(doc, but) {
  const out = []; for (const id of [...doc.order].reverse()) { const b = doc.blocks[id]; if (!b) continue; const s = b.row.map(n => (n.type === 'char' && n.sup === undefined && n.sub === undefined ? n.v : ' ')).join(''); for (const w of s.match(/[A-Za-z]{4,24}/g) || []) { const l = w.toLowerCase(); if (l !== but && !out.includes(l)) out.push(l); } if (out.length > 400) break; } return out;
}
