/* She presents what moves: <part>.show.json beside <part>.json says what is seen on a board and at which of her words. No second is ever written by hand.
     [{ "board": 1, "live": "balance", "data": {...}, "say": "what is seen", "from": cue, "to": cue, "acts": [[cue, act, ...], ...] }]
   cue   "take three off"    the act begins with these words
         ">heads"            the act is done, to the eye, exactly at this word: it begins earlier (the coin lands as she says it)
         "+0.5 take three"   half a second after the word (also ">+0.3 heads", and "-0.4 ...")
   Cues are looked for in order, each after the one before. ["eh see", "hold", 1.2] is no act: she is silent for that long before these words, and watches.
   "from" and "to" may be left out: it comes when the title is written, and stays until its page is turned.
     node tools/voice/shows.mjs told <folder> [part ...]   her words with everything that is seen between them: read it as her friend. Ends with 1 on a FIX
     node tools/voice/shows.mjs holds <folder> <part>      for klass.py: the silences */
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { goodShow, isLine, parse, standsOn, wordsOf } from '../../engine/boards.js';
import { LANDS, SCENES, tells, wrong } from '../../engine/scenes.js';
import { guess } from '../../engine/tie.js';
import { lessonOf } from './from.mjs';

export const showFile = (dir, p) => { const f = join(dir, `${p}.show.json`); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []; };
/* where each cue stands → [{ s, start, end, cues: [{ i: word of the whole class, off, land, act }] }] */
export function find(boards, shows) {
  const fix = [], out = []; let base = 0; const own = boards.map(b => { const w = b.s.flatMap(s => parse(s[0]).words), at = base; base += w.length; return { w, at }; });
  for (const s of shows) {
    const n = s.board - 1, here = `board ${s.board}, ${s.live}`, B = own[n]; if (!B) { fix.push(`${here}: there is no such board`); continue; }
    const place = standsOn(boards[n]); if (!place) { fix.push(`${here}: the board keeps no place for it: put ["f", {"w":326,"h":232,"parts":{"scene":{"way":[[0,0],[326,232]]}}}] in its first step`); continue; }
    /* her hand hangs down and to the right of her pen: what moves stands above, and she writes below it */
    let above = true; for (const st of boards[n].s) for (const a of st.slice(1)) { if (a[0] === 'f' && a[1] === place) above = false; else if (above && isLine(a)) { fix.push(`${here}: "${a[1]}" is written before it. What moves stands right under the title, and she writes below, so that her hand never covers it`); above = false; } }
    let from = 0; const seek = q => { const m = /^(>)?([+-]\d+(?:\.\d+)?\s+)?(.+)$/.exec(q ?? ''), w = m ? wordsOf(m[3]) : []; if (!w.length) { fix.push(`${here}: not a cue: ${JSON.stringify(q)}`); return null; } for (let i = from; i + w.length <= B.w.length; i++) if (w.every((x, k) => B.w[i + k] === x)) { from = i; return { i: B.at + i, off: parseFloat(m[2] || 0), land: !!m[1], n: w.length }; } fix.push(`${here}: she does not say "${m[3]}" there, after the cue before it`); return null; };
    const a = s.from ? seek(s.from) : null, cues = []; for (const [q, ...act] of s.acts || []) { const c = seek(q); if (c) cues.push({ ...c, act }); } const z = s.to ? seek(s.to) : null; out.push({ s, n, h: place.h, a, z, cues });
  }
  return { fix, shows: out };
}
/* the silences: [[word of the whole class, seconds]] */
export function holds(boards, shows) { const { fix, shows: F } = find(boards, shows), out = []; for (const f of F) for (const c of f.cues) if (c.act[0] === 'hold') { if (!(c.act[1] > 0 && c.act[1] <= 3)) fix.push(`board ${f.n + 1}: a silence lasts at most 3 seconds`); else out.push([c.i, c.act[1]]); } return { fix, holds: out }; }
/** a class's scenes with the seconds of the recording: take.w is when each word begins */
export function timed(boards, shows, take) {
  const { fix, shows: F } = find(boards, shows), look = [], out = [], r = v => +v.toFixed(2); if (!take.w) return { fix: [...fix, 'the times of her words are missing: cut the class again with klass.py record'], look, show: [] };
  for (const f of F) {
    const start = take.boards[f.n].t, end = take.boards[f.n + 1]?.t ?? take.end, here = `board ${f.n + 1}, ${f.s.live}`, S = SCENES[f.s.live]; if (!S) { fix.push(`${here}: there is no such scene`); continue; }
    const acts = f.cues.filter(c => c.act[0] !== 'hold').map(c => [r(Math.max(start, take.w[c.i] + c.off - (c.land ? LANDS[f.s.live][c.act[0]] ?? 0 : 0))), ...c.act]);
    const s = { b: f.n, from: r(f.a ? Math.max(start, take.w[f.a.i] + f.a.off) : Math.max(start + 0.3, (take.boards[f.n].a[0]?.[1] ?? start) + 0.45)), to: Math.floor((f.z ? take.w[f.z.i] + f.z.off : end) * 100) / 100, h: f.h, say: f.s.say, live: f.s.live, data: f.s.data, acts }; const w = wrong(s); if (w) { fix.push(`${here}: ${w}`); continue; }
    acts.forEach((a, i) => { const n = acts[i + 1], l = S.secs[a[1]]; if (n && n[0] < a[0] + l * 0.9 && !['glow', 'dull', 'mark', 'north'].includes(a[1])) look.push(`${here}: "${n[1]}" begins ${(a[0] + l - n[0]).toFixed(1)} s before "${a[1]}" is over`); if (a[0] < s.from + 0.6) look.push(`${here}: "${a[1]}" begins before it can be seen well`); if (a[0] + l > s.to + 0.1) look.push(`${here}: "${a[1]}" is not over when the page turns`); });
    if (!goodShow(s, boards, take)) fix.push(`${here}: not in order: "say" must tell in one sentence what is seen`); else out.push(s);
  }
  return { fix, look, show: out };
}
/* times before there is a recording: every word by its length, with the silences and the pages */
export function guessed(boards, shows) { const g = guess(boards), H = holds(boards, shows).holds, late = i => H.reduce((a, [k, s]) => a + (k <= i ? s : 0), 0), w = g.words.map(([a], i) => a + late(i)); let k = 0; const bs = boards.map((b, n) => { const t = n ? Math.max(0, w[k] - 0.45) : 0; const s = [], a = []; for (const q of b.s) { const p = parse(q[0]); s.push(w[k] ?? t); for (const m of p.marks) a.push([w[k + m.from], w[k + m.to] + 0.25]); k += p.words.length; } return { t, s, a }; }); return { w, boards: bs, end: g.end + late(1e9) }; }
/* her words with what is seen between them */
export function told(boards, show, w, H) { const all = boards.flatMap((b, n) => b.s.flatMap(s => parse(s[0]).words.map(x => [n, x]))), out = []; for (const s of show) { const E = [...tells(s).map(([t, x]) => [t, `« ${x} »`])], line = []; let last = 0; all.forEach(([n, x], i) => { if (n !== s.b) return; const h = H.find(q => q[0] === i); while (E.length && E[0][0] < w[i]) line.push(E.shift()[1]); if (h) line.push(`(silent ${h[1]} s)`); line.push(x); last = i; }); line.push(...E.map(e => e[1])); out.push(`board ${s.b + 1}: ${line.join(' ')}`); } return out; }

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [cmd, dir, ...only] = process.argv.slice(2), L = await lessonOf(dir); let bad = 0;
  if (cmd === 'holds') { const b = L[only[0]], h = holds(b, showFile(dir, only[0])); if (h.fix.length) { console.error(h.fix.join('\n')); process.exit(1); } console.log(JSON.stringify(h.holds)); process.exit(0); }
  for (const p of only.length ? only : Object.keys(L)) { const S = showFile(dir, p); if (!S.length) continue; const f = join(dir, `${p}.take.json`), T = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null, take = T?.w ? T : guessed(L[p], S), r = timed(L[p], S, take); bad += r.fix.length; console.log(`## ${p}${T?.w ? '' : ' (not recorded: times are guessed)'}`); r.fix.forEach(x => console.log('   FIX   ' + x)); r.look.forEach(x => console.log('   LOOK  ' + x)); told(L[p], r.show, take.w, holds(L[p], S).holds).forEach(x => console.log(x)); }
  process.exit(bad ? 1 : 0);
}
