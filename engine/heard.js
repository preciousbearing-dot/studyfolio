/* What was recorded, listened to and laid beside what was written: every word of a class gets its place in the sound, and the pen is tied to it. The same
   work as tools/voice/record.py (lay, cut), for a class that is made on the phone (engine/classplan.js). Sound is a Float32Array of one channel.
     norm(word)                       a word as a listener wrote it → the words it stands for
     lay(turns, heard, wave, sr)      heard: [[start, end, word], ...] from a listener, or null: then the pauses between her sentences are found and the
                                      words of each are shared out over it → { at: [[from, to]], onset(i), laughs, sure: how many words were really heard }
     cut(boards, need, turns, L, wave, sr)  → { wave: with the waits the pen needs put in, take: what the board plays (engine/tie.js) } */
import { inWords, sign } from './boards.js';
import { tie } from './tie.js';

const ENV = 15, LEVEL = 0.0885;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pct = (l, p) => { const s = Float32Array.from(l).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
/* 375300000 → three hundred and seventy five million three hundred thousand; 2s → twos */
const spelt = n => n < 1e6 ? inWords(n) : ((q, w) => spelt(Math.floor(n / q)) + w + (n % q ? ' ' + spelt(n % q) : ''))(...(n < 1e9 ? [1e6, ' million'] : [1e9, ' billion'])), many = n => { const w = spelt(n); return w.endsWith('y') ? w.slice(0, -1) + 'ies' : w + (w.endsWith('x') ? 'es' : 's'); };
const ownWay = d => d.length > 1 && d[0] === '0';
/* by(figures): are they said one by one? 050 is zero five zero. Or 'hundreds': 1800 is eighteen hundred */
export function norm(t, by = ownWay) {
  t = String(t).toLowerCase().replace(/okay/g, 'ok').replace(/²/g, ' squared ').replace(/³/g, ' cubed ').replace(/½/g, ' half ').replace(/\+/g, ' plus ').replace(/=/g, ' equals ').replace(/%/g, ' percent ').replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/°/g, ' degrees ').replace(/√/g, ' root ').replace(/(\d),(?=\d{3})/g, '$1');
  t = t.replace(/(?<![\d.,])(\d{1,6})['’]?s\b/g, (_, d) => ` ${many(+d)} `).replace(/^\s*[-−](?=\d|[a-z]\b)/, ' minus ').replace(/\.(\d+)/g, (_, d) => ' point ' + [...d].map(c => inWords(+c)).join(' ')).replace(/\d+/g, d => ` ${by(d) === 'hundreds' ? spelt(+d / 100) + ' hundred' : by(d) ? [...d].map(c => inWords(+c)).join(' ') : d.length < 13 ? spelt(+d) : d} `);
  return t.replace(/['’]/g, '').replace(/[^a-z ]/g, ' ').trim().split(/\s+/).filter(Boolean);
}
const SAME = { okay: 'ok', an: 'a', be: 'b', bee: 'b', see: 'c', sea: 'c', ex: 'x', why: 'y', eight: 'a', ay: 'a', kay: 'k', equal: 'equals', too: 'two', to: 'two', for: 'four', route: 'root', square: 'squared', em: 'm', en: 'n', are: 'r', you: 'u', tea: 't', pee: 'p', cue: 'q', queue: 'q', zed: 'z', zee: 'z' }, same = w => SAME[w] ?? w;
/* A listener writes 250 for "two five zero" and for "two hundred and fifty" alike: the words as written say which was meant; where they have both, the
   one nearer to its place; the four zero in "zero four zero" is 40 only after a zero that was heard. The same as `hears` in tools/voice/record.py */
const meant = (A, p, last) => d => {
  if (d.length < 2) return false; const FIG = [...'0123456789'].map(c => inWords(+c)), far = (q, own) => { let m = Infinity; for (let i = 0; i + q.length <= A.length; i++) if (q.every((x, k) => A[i + k] === x) && !(own && i && FIG.includes(A[i - 1]) && same(A[i - 1]) !== last)) m = Math.min(m, Math.abs(i - p)); return m; };
  if (/^[1-9][1-9]00$/.test(d) && far((spelt(+d / 100) + ' hundred').split(' ')) < Infinity && far(spelt(+d).split(' ')) === Infinity) return 'hundreds';
  const one = far([...d].map(c => inWords(+c)), true), all = d.length < 13 && d[0] !== '0' ? far(spelt(+d).split(' ')) : Infinity; return one < Infinity ? one <= all : d[0] === '0' && all === Infinity;
};

/* how loud it is, a hundred times a second */
const loudness = (w, sr) => { const h = Math.round(sr / 100), n = Math.floor(w.length / h), e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = i * h; j < i * h + h; j++) s += w[j] * w[j]; e[i] = Math.sqrt(s / h); } return e; };
/* the longest row of words both have in common, in order; near its place wins */
function match(A, B) {
  const n = A.length, m = B.length, W = m + 1, D = new Uint16Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i * W + j] = A[i] === B[j] ? Math.max(D[(i + 1) * W + j + 1] + 1, D[(i + 1) * W + j], D[i * W + j + 1]) : Math.max(D[(i + 1) * W + j], D[i * W + j + 1]);
  const out = new Map(); let i = 0, j = 0;
  while (i < n && j < m) { if (A[i] === B[j] && D[i * W + j] === D[(i + 1) * W + j + 1] + 1) out.set(i++, j++); else if (D[(i + 1) * W + j] >= D[i * W + j + 1]) i++; else j++; }
  return out;
}

/* without a listener: her sentences are parted by pauses. Which pauses they are is found by how long each sentence ought to take */
const heavy = w => 1 + Math.max(1, (w.match(/[aeiouy]+/g) || []).length) * 1.6;
function shared(turns, e, quiet, total) {
  const runs = []; let from = -1; for (let i = 0; i <= e.length; i++) { const q = i < e.length && e[i] < quiet * 1.4; if (q && from < 0) from = i; if (!q && from >= 0) { if (i - from >= 14) runs.push([from / 100, i / 100]); from = -1; } }
  const start = runs[0]?.[0] < 0.05 ? runs.shift()[1] : 0, end = runs.length && runs.at(-1)[1] > total - 0.05 ? runs.pop()[0] : total, T = turns.length, w = turns.map(t => t.words.reduce((a, x) => a + heavy(x), 2)), all = w.reduce((a, b) => a + b, 0);
  const want = []; let s = start; w.forEach(x => { s += x / all * (end - start); want.push(s); }); want.pop();
  /* T - 1 of the pauses, in order: long ones, that give every sentence about the time its words need */
  const R = runs.length, INF = 1e9, said = [0]; for (const r of runs) said.push(said.at(-1) + r[1] - r[0]); const lost = said.at(-1), rate = Math.max(0.01, end - start - lost) / all, gain = j => Math.min(1.2, runs[j][1] - runs[j][0]) * 3; let pick = null;
  /* the time she really speaks between two pauses, held against what the sentence ought to take */
  const off = (i, u, v) => { const a = u < 0 ? start : runs[u][1], b = v === R ? end : runs[v][0], q = said[v] - said[u + 1], want = w[i] * rate; return Math.abs(b - a - q - want) / Math.max(0.5, Math.sqrt(want)); };
  if (R >= T - 1 && T > 1) {
    let prev = runs.map((_, j) => off(0, -1, j) - gain(j)); const back = [];
    for (let i = 1; i < T - 1; i++) { const now = Array(R).fill(INF), b = Array(R).fill(-1); for (let j = i; j < R; j++) for (let k = i - 1; k < j; k++) { const c = prev[k] + off(i, k, j) - gain(j); if (c < now[j]) { now[j] = c; b[j] = k; } } back.push(b); prev = now; }
    let j = T - 2; for (let k = T - 2; k < R; k++) if (prev[k] + off(T - 1, k, R) < prev[j] + off(T - 1, j, R)) j = k; pick = [runs[j]]; for (let i = back.length - 1; i >= 0; i--) { j = back[i][j]; pick.unshift(runs[j]); }
  }
  const cuts = pick || want.map(x => [x - 0.05, x + 0.05]), at = [];
  turns.forEach((t, i) => {
    const a = i ? cuts[i - 1][1] : start, b = i < T - 1 ? cuts[i][0] : end;
    /* inside a sentence only the sound counts: the words are laid over the parts where she speaks */
    const inner = runs.filter(r => r[0] >= a - 0.01 && r[1] <= b + 0.01), voice = []; let x = a; for (const r of inner) { if (r[0] > x) voice.push([x, r[0]]); x = r[1]; } if (b > x) voice.push([x, b]);
    const len = voice.reduce((q, v) => q + v[1] - v[0], 0) || 0.01, sum = t.words.reduce((q, y) => q + heavy(y), 0), place = d => { for (const v of voice) { if (d <= v[1] - v[0] + 1e-9) return v[0] + d; d -= v[1] - v[0]; } return b; }; let d = 0;
    for (const y of t.words) { const l = heavy(y) / sum * len; at.push([place(d + 0.001), Math.max(place(d + 0.001) + 0.04, place(d + l))]); d += l; }
  });
  return at;
}

/* known: { at, real } of a sound that was put together (patch), instead of a listener */
export function lay(turns, heard, wave, sr, known = null) {
  const A = turns.flatMap(t => t.words), total = wave.length / sr, e = loudness(wave, sr), quiet = Math.max(0.0018, pct(e, 0.8) * 0.06), laughs = []; { let n = 0; for (const t of turns) { for (const i of t.laughs) laughs.push(n + i); n += t.words.length; } }
  let at, sure = 0, real = null, over = known?.over || [];   /* real: which words were heard, when there was a listener */
  if (known) { at = known.at.map(x => x.slice()); real = known.real; sure = real ? real.filter(Boolean).length : 0; }
  else if (heard && heard.length) {
    const B = [], tm = [], J = []; for (const x of heard) if (J.length && /^,\d{3}(?!\d)/.test(x[2]) && /\d$/.test(J.at(-1)[2])) J[J.length - 1] = [J.at(-1)[0], x[1], J.at(-1)[2] + x[2]]; else J.push(x);   /* 42,000 may come in two pieces */
    J.forEach(([s, f, t], n) => { const q = norm(t, meant(A, n / J.length * A.length, B.at(-1))); q.forEach((x, i) => { B.push(same(x)); tm.push([s + (f - s) * i / q.length, s + (f - s) * (i + 1) / q.length]); }); });
    at = Array(A.length).fill(null); const pairs = match(A.map(same), B); for (const [i, j] of pairs) { at[i] = tm[j].slice(); sure++; }
    if (sure < A.length * 0.6) at = null;
    else { real = at.map(x => !!x); over = twice(turns, A.map(same), B, tm, pairs); } if (at) for (let i = 0; i < at.length;) {
      if (at[i]) { i++; continue; } let j = i; while (j < at.length && !at[j]) j++;
      let l = i ? at[i - 1][1] : 0; const h = j < at.length ? at[j][0] : total;
      if (h - l < 0.12 * (j - i)) { l = Math.max(i ? at[i - 1][0] + 0.05 : 0, h - 0.2 * (j - i)); if (i) at[i - 1] = [at[i - 1][0], l]; }
      for (let q = i; q < j; q++) at[q] = [l + (h - l) * (q - i) / (j - i), l + (h - l) * (q - i + 1) / (j - i)]; i = j;
    }
  }
  if (!at) { at = shared(turns, e, quiet, total); sure = 0; }
  /* a word begins where the sound rises after the quiet before it: a listener counts the silence as part of the next word */
  const onset = i => {
    const u = Math.floor(Math.max(0, i ? at[i - 1][1] - 0.12 : 0) * 100), v = Math.floor((at[i][1] - 0.06) * 100); let x = v; while (x > u && !(e[x - 1] >= quiet * 1.5)) x--;
    while (x > u) { if (x - u >= 12) { let still = true; for (let q = x - 12; q < x; q++) if (e[q] >= quiet * 1.5) { still = false; break; } if (still) return Math.max(0, x / 100 - 0.03); } x--; }
    const t = at[i][0], lo = Math.max(i ? (at[i - 1][0] + at[i - 1][1]) / 2 : 0, t - 0.25), hi = Math.min(t + 0.2, at[i][1]), p = Math.floor(lo * 100), q = Math.max(p + 1, Math.floor(hi * 100)); if (p >= e.length) return t; let b = p; for (let k = p; k < Math.min(q, e.length); k++) if (e[k] < e[b]) b = k; return b / 100;
  };
  return { at, onset, laughs, sure, e, quiet, words: A.length, real, over };
}

export function cut(boards, need, turns, L, wave, sr) {
  const { at, laughs, e, quiet } = L, n = at.length, on = []; for (let i = 0; i < n; i++) on.push(Math.max(L.onset(i), i ? on[i - 1] + 0.02 : 0));
  const t0 = Math.max(0, on[0] - 0.4); let s = 0, c = 0; for (let i = 0; i < wave.length; i++) if (Math.abs(wave[i]) > 0.01) { s += wave[i] * wave[i]; c++; } const gain = LEVEL / (Math.sqrt(s / (c || 1)) || 1);
  const z = wave.slice(Math.floor(t0 * sr)); for (let i = 0; i < z.length; i++) z[i] = clamp(z[i] * gain, -1, 1); const end = z.length / sr, ls = [];
  for (const q of laughs) { if (!q) continue; const u = at[q - 1][1], v = q < n ? on[q] : t0 + end; let a = -1, b = -1; for (let k = Math.floor(u * 100); k < Math.min(e.length, Math.floor(v * 100)); k++) if (e[k] > quiet * 2) { if (a < 0) a = k; b = k; } if (b - a > 8) ls.push([a / 100 - t0, b / 100 - t0]); }
  const r = tie(boards, need, { words: at.map(w => [w[0] - t0, w[1] - t0]), onset: i => on[i] - t0, end, laughs: ls }), waits = r.waits.sort((a, b) => a[0] - b[0]); delete r.waits;
  const f = Math.round(sr * 0.012), out = new Float32Array(z.length + waits.reduce((a, w) => a + Math.floor(w[1] * sr), 0) + Math.floor(1.3 * sr)); let x = 0, o = 0;
  const piece = to => { const m = Math.min(f, (to - x) >> 1); for (let i = x; i < to; i++) { const k = Math.min(i - x, to - 1 - i); out[o + i - x] = z[i] * (k < m ? k / m : 1); } o += Math.max(0, to - x); x = Math.max(x, to); };
  for (const [a, g] of waits) { piece(Math.floor(a * sr)); o += Math.floor(g * sr); } piece(z.length);
  const h = Math.floor(sr / ENV), raw = []; for (let i = 0; i + h <= out.length; i += h) { let q = 0; for (let j = i; j < i + h; j++) q += out[j] * out[j]; raw.push(Math.sqrt(q / h)); } const top = pct(raw, 0.96) || 1, near = i => (raw[clamp(i, 0, raw.length - 1)] || 0) / top;
  r.env = raw.map((_, i) => Math.round(clamp(near(i - 1) * 0.2 + near(i) * 0.6 + near(i + 1) * 0.2, 0, 1.16) * 30).toString(36)).join(''); r.end = +(out.length / sr - 0.05).toFixed(2); r.sign = sign(boards);
  return { wave: out, take: r, waited: waits.reduce((a, w) => a + w[1], 0) };
}

/* Google's voice sometimes goes blank in the middle of a class: seconds of nothing, and the words that belong there are gone. Which sentences are they?
   With a listener: words said twice (twice), three words of one on end that nobody heard. With or without: a silence longer than she ever leaves by herself. → their numbers */
export const BLANK = 2.2;
/* it also says a word, a phrase or a sentence two or three times, or says what nobody wrote. What was heard over and above the text, between two of its
   words: said twice when it is the words before it or after it once more; four words or more of anything else are strange. → the numbers of the sentences */
export function twice(turns, A, B, tm, pairs) {
  const own = turns.flatMap((t, k) => t.words.map(() => k)), bad = new Set(), P = [[-1, -1], ...pairs, [A.length, B.length]], eq = (i, u, m) => { if (i < 0 || i + m > A.length) return false; for (let k = 0; k < m; k++) if (A[i + k] !== B[u + k]) return false; return true; };
  for (let k = 1; k < P.length; k++) {
    const [i, u] = P[k - 1], [j, v] = P[k], gone = j - i - 1, m = v - u - 1; if (m <= gone || m < 1) continue; let hit = m - gone >= 4;
    /* any piece of it that is the words just before it, or just after it, again */
    for (let n = m; n >= 1 && !hit; n--) for (let s = u + 1; s + n <= v && !hit; s++) if ((n > 1 || tm[s][1] - tm[s][0] > 0.14) && ((s === u + 1 && eq(i + 1 - n, s, n)) || (s + n === v && eq(j, s, n)))) hit = true;
    if (hit) { if (i >= 0) bad.add(own[i]); if (j < A.length) bad.add(own[j]); }
  }
  return [...bad].sort((a, b) => a - b);
}
export function holes(turns, L) {
  const own = turns.flatMap((t, k) => t.words.map(() => k)), bad = new Set(); let run = 0;
  if (L.real) for (let i = 0; i < own.length; i++) { run = L.real[i] ? 0 : i && own[i] === own[i - 1] ? run + 1 : 1; if (run >= 3 || run >= 2 && turns[own[i]].words.length < 4) bad.add(own[i]); }
  for (const k of L.over || []) bad.add(k);
  const first = L.at[0]?.[0] ?? 0, last = L.at.at(-1)?.[1] ?? 0; let from = -1;
  for (let i = 0; i <= L.e.length; i++) {
    if (i < L.e.length && L.e[i] < L.quiet * 1.4) { if (from < 0) from = i; continue; } if (from < 0) continue; const a = from / 100, b = i / 100; from = -1; if (b - a < BLANK || b <= first || a >= last) continue;
    /* the sentence it stands in; between two of them, both */
    L.at.forEach(([u, v], n) => { if (v > a - 0.3 && u < b + 0.3) bad.add(own[n]); });
  }
  return [...bad].sort((a, b) => a - b);
}
/* the sentences `which` out of a second recording (M: laid the same way, only these sentences) set into the first → the new sound, and where its words stand */
export function patch(turns, which, L, wave, M, again, sr) {
  const starts = (T, X, len) => { let n = 0; const s = T.map(t => { const i = n; n += t.words.length; return Math.max(0, X.onset(i) - 0.06); }); s[0] = 0; s.push(len / sr); for (let i = 1; i < s.length; i++) s[i] = Math.max(s[i], s[i - 1]); return s; };
  const few = which.map(k => turns[k]), A = starts(turns, L, wave.length), B = starts(few, M, again.length), out = [], at = [], real = L.real && M.real ? [] : null, f = Math.round(sr * 0.012), loud = w => { let s = 0, c = 0; for (const v of w) if (Math.abs(v) > 0.01) { s += v * v; c++; } return Math.sqrt(s / (c || 1)) || 1; }, gain = loud(wave) / loud(again); let x = 0, na = 0, nb = 0;
  turns.forEach((t, k) => {
    const j = which.indexOf(k), [S, src, X, i, n] = j < 0 ? [A, wave, L, k, na] : [B, again, M, j, nb], u = S[i], z = src.slice(Math.floor(u * sr), Math.floor(S[i + 1] * sr)), g = j < 0 ? 1 : gain, m = Math.min(f, z.length >> 1); for (let q = 0; q < z.length; q++) { const d = Math.min(q, z.length - 1 - q); z[q] *= g * (d < m ? d / m : 1); }
    for (let w = 0; w < t.words.length; w++) { at.push([X.at[n + w][0] - u + x, X.at[n + w][1] - u + x]); real?.push(X.real[n + w]); } na += t.words.length; if (j >= 0) nb += t.words.length; out.push(z); x += z.length / sr;
  });
  const all = new Float32Array(out.reduce((a, z) => a + z.length, 0)); let o = 0; for (const z of out) { all.set(z, o); o += z.length; } return { wave: all, at, real, over: [...(L.over || []).filter(k => !which.includes(k)), ...(M.over || []).map(j => which[j])] };
}
