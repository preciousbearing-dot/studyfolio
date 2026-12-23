/* The pen tied to her words: one clock, the recording. Every mark of a part gets a start and an end on it, and where the pen could not be ready in time
   a short wait is put into the sound. Used by tools/voice (which writes the waits into the recording) and by the board when a part has no recording:
   then the words are timed by their length, and the board goes on by itself.
     tie(boards, need, { words, onset, end, laughs })
       need[b][m]   { kind, len, from: [x, y], to: [x, y] } of each mark, from the board that will draw it (board.js, needs)
       words        [start, end] in seconds of every word of the part, in order (engine/boards.js, parse)
     → { boards: [{ t: when its page comes, s: [start of each step], a: [[from, to] of each mark] }], end, waits: [[at, seconds]], laughs } */
import { bind, parse, spoken } from './boards.js';

const FLIP = 1.15, SPEED = { t: 150, title: 185, d: 210, w: 108, k: 108 }, HOLD = { p: 0.8, o: 0.75, u: 0.5, v: 0.45, x: 0.5, s: 0.75, g: 1.3 };
/* these last as long as her words do, if the pen can take that long */
const INK = ['w', 'k', 't', 'title'], LONG = [...INK, 'd', 's'];
export const least = n => HOLD[n.kind] ?? Math.max(0.12, n.len / SPEED[n.kind]);
const far = (a, b) => Math.min(0.6, 0.12 + 0.0011 * (Math.abs(a.to[0] - b.from[0]) + Math.abs(a.to[1] - b.from[1])));

export function guess(boards) {
  const words = []; let t = 0.6;
  for (const b of boards) { for (const s of b.s) { const n = parse(s[0]).words.length, all = spoken(s[0]), each = (all - 0.5) / n; for (let i = 0; i < n; i++) words.push([t + i * each, t + (i + 0.92) * each]); t += all + 0.3; } t += FLIP; }
  return { words, end: t + 1.2 };
}

export function tie(boards, need, { words, onset = i => words[i][0], end, laughs = [] }) {
  let base = 0, add = 0, prev = null; const waits = [], out = [], wait = (at, g) => { waits.push([at, g]); add += g; };
  boards.forEach((b, n) => {
    const { marks } = bind(b), counts = b.s.map(s => parse(s[0]).words.length), first = counts.map((_, k) => base + counts.slice(0, k).reduce((x, y) => x + y, 0)), at = { t: 0, s: [], a: [] };
    if (n) { const s0 = onset(base), last = prev ? prev.t1 : 0, g = FLIP - (s0 + add - last); if (g > 0) wait(s0, g); const start = s0 + add; at.t = Math.max(last + 0.55, start - 0.45); prev = null; }
    let m = 0;
    counts.forEach((_, k) => {
      let open = null;
      for (; m < marks.length && marks[m].step === k; m++) {
        const q = marks[m], N = need[n][m], s = onset(first[k] + q.i), w1 = words[first[k] + q.j][1]; let t = s + add;
        if (prev) { const ready = prev.t1 + far(prev.n, N) - 0.06; if (t < ready) { wait(s, ready - t); t = ready; } } else if (n && t < at.t + 0.35) { const g = at.t + 0.35 - t; wait(s, g); t += g; }
        if (open === null && q.i === 0) open = t;
        const l = least(N); let t1 = Math.max(LONG.includes(N.kind) ? w1 + add : 0, t + l);
        if (INK.includes(N.kind)) t1 = Math.min(t1, t + Math.max(l * 1.7, l + 0.35)); if (N.kind === 'd') t1 = Math.min(t1, t + l * 2.2); if (N.kind === 's') t1 = Math.min(t1, t + 1.5);
        prev = { n: N, t0: t, t1 }; at.a.push([+t.toFixed(3), +t1.toFixed(3)]);
      }
      at.s.push(first[k] ? +Math.max(at.t, (open ?? later(waits, words[first[k]][0])) - 0.05).toFixed(2) : 0);
    });
    at.t = +at.t.toFixed(2); out.push(at); base += counts.reduce((x, y) => x + y, 0);
  });
  return { boards: out, end: +(end + add).toFixed(2), waits, laughs: laughs.map(([a, b]) => [+later(waits, a).toFixed(2), +later(waits, b).toFixed(2)]) };
}
/* a moment of the recording, after the waits were put in */
export const later = (waits, t) => t + waits.reduce((a, [at, g]) => a + (at <= t + 1e-6 ? g : 0), 0);
