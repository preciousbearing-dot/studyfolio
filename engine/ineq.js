/* Inequalities, read for Check my working (engine/working.js): each line is a set of numbers, found from where its two sides are equal and tried between
   these places. Two lines agree when the sets are the same. No drawing, nothing is kept; what cannot be read is null, never wrong.
     ineqLines({ num, roots, lettersOf, compare, own, rnd, clean }, text, asked) → { any, take(row): a verdict, equation(S): does an equation go with the
       inequalities above (their ends, or the whole numbers in them): a verdict or null } */
const isC = (n, v) => !!n && n.type === 'char' && n.v === v, gap = n => !n || n.type === 'space' || isC(n, ' '), OPS = '<>≤≥=≠', TURN = { '<': '>', '>': '<', '≤': '≥', '≥': '≤' };
const trim = r => { let i = 0, j = r.length; while (i < j && gap(r[i])) i++; while (j > i && gap(r[j - 1])) j--; return r.slice(i, j); }, op = n => n.type === 'char' && OPS.includes(n.v);
/* a line as text, for asking whether two are written alike: spaces and the kind of minus do not count */
export const lineKey = r => r.map(n => (gap(n) ? '' : (n.type === 'char' ? n.v.replace('-', '−') : n.type) + Object.keys(n).filter(k => Array.isArray(n[k])).sort().map(k => `${k}{${lineKey(n[k])}}`).join(''))).join('');
export const ineq = r => r.some(n => n.type === 'char' && '<>≤≥'.includes(n.v));
const near = (a, b, t = 0) => Math.abs(a - b) <= Math.max(t, 1e-7 * Math.max(1, Math.abs(a), Math.abs(b)));
/* x > 1, x ≤ 4 (both) and x < 1 or x > 3 → [[part, …] both, …] or; null when "and" and "or" are mixed */
export function parts(r) {
  const out = [[[]]]; let and = false, or = false; for (let k = 0; k < r.length; k++) { const w = s => [...s].every((c, i) => isC(r[k + i], c)) && gap(r[k - 1]) && gap(r[k + s.length]); if (w('or')) { or = true; out.push([[]]); k++; } else if (w('and')) { and = true; out[out.length - 1].push([]); k += 2; } else if (isC(r[k], ',') || isC(r[k], ';')) { and = true; out[out.length - 1].push([]); } else out[out.length - 1].at(-1).push(r[k]); }
  const l = out.map(a => a.map(trim).filter(p => p.length)); return and && or || l.some(a => !a.length) ? null : l;
}
const lone = r => r.length === 1 && r[0].type === 'char' && /^\p{L}$/u.test(r[0].v) && !r[0].sup && !r[0].sub;

export function ineqLines({ num, roots, lettersOf, compare, own, rnd, clean }, text = '', asked = []) {
  const before = [], ask = [];
  function read(row) {
    const r = clean(row), p = r && parts(r); if (!p) return null; const st = [], l = new Set(); for (const both of p) { const a = []; for (const q of both) { const s = [[]], o = []; for (const n of q) if (op(n)) { o.push(n.v); s.push([]); } else s[s.length - 1].push(n); if (!o.length || s.some(x => !trim(x).length)) return null; const t = s.map(trim); for (const x of t) { const g = lettersOf(x); if (!g || g.un) return null; g.l.forEach(y => l.add(y)); } o.forEach((v, i) => a.push({ a: t[i], b: t[i + 1], op: v })); } st.push(a); } return { st, l: [...l] };
  }
  const holds = (q, vals) => { const x = num(q.a, vals), y = num(q.b, vals); if (!Number.isFinite(x) || !Number.isFinite(y)) return false; const e = near(x, y); return q.op === '=' ? e : q.op === '≠' ? !e : e ? '≤≥'.includes(q.op) : '<≤'.includes(q.op) ? x < y : x > y; }, truth = (S, vals) => S.st.some(a => a.every(q => holds(q, vals)));
  /* the set for one letter: the places where it changes, whether each is in it, and the stretches between; null when it is not sure */
  function norm(S, v, vals) {
    let pts = []; for (const q of S.st.flat()) { const r = roots({ s: [{ row: q.a }, { row: q.b }] }, v, vals); if (r === 'all') continue; for (const x of r) if (!pts.some(y => near(x, y))) pts.push(x); } pts.sort((a, b) => a - b); if (pts.length > 40) return null;
    const t = x => truth(S, { ...vals, [v]: x }), mid = i => (!pts.length ? .37 : i === 0 ? pts[0] - 1 - Math.abs(pts[0]) * .3 : i === pts.length ? pts[i - 1] + 1 + Math.abs(pts[i - 1]) * .3 : (pts[i - 1] + pts[i]) / 2); let iv = Array.from({ length: pts.length + 1 }, (_, i) => t(mid(i))); const at = pts.map(t);
    for (let k = -30; k <= 30; k++) { const x = Math.sinh(k / 30 * 5) + .0137, i = pts.filter(p => p < x).length; if (!pts.some(p => Math.abs(p - x) < 1e-3) && t(x) !== iv[i]) return null; }   /* it changes somewhere else too: 1/x */
    const P = [], A = [], I = [iv[0]]; pts.forEach((x, i) => { if (iv[i] === iv[i + 1] && at[i] === iv[i]) return; P.push(x); A.push(at[i]); I.push(iv[i + 1]); }); return { p: P, at: A, iv: I };
  }
  const slack = S => Math.max(0, ...S.st.flat().map(q => (lone(q.a) ? own({ row: q.b }) : lone(q.b) ? own({ row: q.a }) : 0)));
  /* two statements over the same letters → { ok, round } | { flip } the other way round | { ends } only whether the ends are in it | { spot } the same ends | { } */
  function meet(P, S) {
    const l = [...new Set([...P.l, ...S.l])]; if (!l.length || P.l.length !== S.l.length || l.length !== P.l.length) return null; const t = Math.max(slack(P), slack(S)); let round = false, seen = 0, out = null;
    for (const v of l.slice(0, 2)) for (let k = 0; k < (l.length > 1 ? 3 : 1); k++) { const vals = Object.fromEntries(l.filter(x => x !== v).map(x => [x, +(rnd() * 12 - 4).toFixed(2)])), a = norm(P, v, vals), b = norm(S, v, vals); if (!a || !b) return null; const pts = a.p.length === b.p.length && a.p.every((x, i) => near(x, b.p[i], t)); if (a.p.some((x, i) => !near(x, b.p[i] ?? NaN))) round = true; const eq = (x, y) => x.length === y.length && x.every((q, i) => q === y[i]); if (pts && eq(a.iv, b.iv) && eq(a.at, b.at)) { seen++; continue; } out = !pts || !a.p.length ? {} : eq(a.iv, b.iv) ? { ends: true } : a.iv.every((q, i) => q !== b.iv[i]) ? { flip: true } : { spot: true }; return out; } return seen ? { ok: true, round } : null;
  }
  const both = (...l) => (l.some(S => S.st.length > 1) ? null : { st: [l.flatMap(S => S.st[0])], l: [...new Set(l.flatMap(S => S.l))] }), leaves = S => (S.st.length > 1 || S.st[0].length < 2 ? [] : S.st[0].map(q => ({ st: [[q]], l: [...new Set([q.a, q.b].flatMap(x => lettersOf(x).l))] })));
  const within = (P, S) => { const a = norm(P, P.l[0], {}), b = norm(S, S.l[0], {}); if (!a || !b) return false; const pts = [...a.p, ...b.p].sort((x, y) => x - y), test = [...pts, ...pts.map((x, i) => (i ? (x + pts[i - 1]) / 2 : x - 1)), (pts.at(-1) || 0) + 1]; return test.every(x => !truth(P, { [P.l[0]]: x }) || truth(S, { [S.l[0]]: x })); };
  function from(S, L) {
    const all = [...L].reverse(), one = all.flatMap(P => [P, ...leaves(P)]); let round = false; const good = P => { const q = P && meet(P, S); if (q && q.ok) { round = q.round; return true; } return false; }; if (one.some(good)) return { is: 'ok', round };
    /* "x > −2 and x ≤ 4" out of two lines of their own */
    const few = one.filter(P => P.l.every(x => S.l.includes(x))).slice(0, 10); for (let i = 0; i < few.length; i++) for (let j = i + 1; j < few.length; j++) if (good(both(few[i], few[j]))) return { is: 'ok', round };
    if (S.st.length === 1 && S.st[0].length > 1 && leaves(S).every(s => one.some(P => { const q = meet(P, s); return q && q.ok; }))) return { is: 'ok' }; return null;
  }
  function judge(S) {
    if (!S.l.length) return truth(S, {}) ? { is: 'ok' } : { is: 'skip', say: 'This is not true. If you are trying a point, it does not fit here.' }; const L = [...ask, ...before], ok = from(S, L); if (ok) return ok.is === 'ok' && !before.length && ask.some(P => P.same === S.same) ? { is: 'first' } : ok; if (!before.length && !ask.some(P => P.plain)) return { is: 'first' };
    const zero = S.st.length === 1 && S.st[0].length === 1 && [S.st[0][0].a, S.st[0][0].b].some(lone) && [S.st[0][0].a, S.st[0][0].b].some(x => x.length === 1 && isC(x[0], '0'));
    const P = [...L].reverse().find(p => p.l.length === S.l.length && p.l.every(x => S.l.includes(x))), q = P && meet(P, S); if (!q) return { is: before.length ? 'skip' : 'first', say: 'This line could not be compared with the ones above.' }; if (zero && !q.flip && truth(S, Object.fromEntries(S.l.map(x => [x, 7])))) return { is: 'maybe', say: 'If this is a new condition, that is fine.' }; const start = !before.length;
    const hint = q.flip && P.st.length + S.st.length === 2 && P.st[0].length === 1 && S.st[0].length === 1 && norm(S, S.l[0], Object.fromEntries(S.l.slice(1).map(x => [x, 1.3])))?.p.length === 1 ? 'Look which way the sign points. It turns round when both sides are multiplied or divided by a number below 0.' : q.ends ? 'Look whether the end itself is in it: < or ≤.' : q.spot || q.flip ? 'The ends are right. Try a number between them in the line above.' : '';
    if (start) return { is: 'maybe', say: 'This does not follow from the question. If it is something else, that is fine.', hint }; if (S.l.length > 1 && !q.flip && !q.ends) return { is: 'maybe', say: 'This line does not follow from the line above. If it is a new inequality, that is fine.' };
    if (S.l.length === 1 && !q.flip && !q.ends && !q.spot && P.st.flat().length > 1 && within(P, S)) return { is: 'skip', say: 'This is true, but it does not say all that the line above says.' }; return { is: 'wrong', say: 'This line does not follow from the line above.', hint };
  }
  function take(row) { const S = read(row); if (!S) return { is: 'skip', say: 'This line could not be read.' }; S.same = lineKey(clean(row)); const v = judge(S); before.push(S); if (!v.hint) delete v.hint; if (v.is === 'first' || v.is === 'ok') delete v.say; return v; }
  /* 2x + y = 12 out of 2x + y ≤ 12; x = 2 or x = 5 out of (x − 2)(x − 5) < 0; x = −1, 0, 1, 2 out of −2 < x ≤ 2; n = 8 out of n ≤ 8.6 */
  function equation(S) {
    const L = [...ask, ...before]; if (!L.length || !S.l.length || S.alts.some(a => a.s.length !== 2)) return null;
    for (const P of [...L].reverse()) for (const q of P.st.flat()) { const l = [...new Set([q.a, q.b].flatMap(x => lettersOf(x).l))]; if (!l.length || l.some(x => !S.l.includes(x)) || S.l.some(x => !l.includes(x))) continue; const c = compare({ alts: [{ s: [{ row: q.a, l: lettersOf(q.a).l }, { row: q.b, l: lettersOf(q.b).l }] }], l }, S, {}); if (c && !c.lost && !c.extra) return { is: 'ok', round: c.round }; }
    if (S.l.length !== 1 || !S.alts.every(a => lone(a.s[0].row) && !a.s[1].l.length)) return null; const v = S.l[0], xs = S.alts.map(a => num(a.s[1].row, {})).sort((a, b) => a - b); if (!xs.every(x => Number.isInteger(x))) return null; const mine = L.filter(P => P.l.length === 1 && P.l[0] === v); if (!mine.length) return null;
    const last = mine[mine.length - 1], range = () => { let P = last; const more = mine.slice(0, -1).filter(q => q.st.length === 1); if (P.st.length === 1) for (const q of more) P = both(P, q); return P; }, few = P => { const m = norm(P, v, {}); if (!m) return null; const lo = m.iv[0] ? -Infinity : m.p[0], hi = m.iv.at(-1) ? Infinity : m.p.at(-1); return { P, lo, hi, has: x => truth(P, { [v]: x }) }; };
    const above0 = /\bpositive|natural|counting\b/i.test(text), whole = /\bwhole numbers?\b/i.test(text) && !/\binteger/i.test(text);
    for (const P of [last, range()]) { const m = few(P); if (!m) continue; const lo = above0 && xs[0] > 0 ? Math.max(m.lo, .5) : whole && xs[0] >= 0 ? Math.max(m.lo, -.5) : m.lo; if (Number.isFinite(lo) && Number.isFinite(m.hi) && m.hi - lo < 200) { const l = []; for (let x = Math.ceil(lo - 1e-9); x <= m.hi + 1e-9; x++) if (m.has(x)) l.push(x); if (l.length === xs.length && l.every((x, i) => x === xs[i])) return { is: 'ok' }; if (xs.length > 1 && P === last && last.st.flat().some(q => lone(q.a) || lone(q.b))) { if (xs.some(x => !l.includes(x))) return { is: 'extra', say: 'One of these does not fit the line above.' }; return { is: 'lost', say: 'A whole number that fits the line above is missing.' }; } }
      if (xs.length === 1) { const x = xs[0], most = /\b(?:greatest|largest|most|maximum|highest|biggest)\b/i.test(text), least = /\b(?:least|smallest|minimum|lowest|first|fewest|fewer|must)\b/i.test(text), up = Number.isFinite(m.hi) && m.has(x) && !m.has(x + 1) && x + 1 >= m.hi - 1e-9, down = Number.isFinite(m.lo) && m.has(x) && !m.has(x - 1) && x - 1 <= m.lo + 1e-9; if (up && !(least && !most && Number.isFinite(m.lo)) || down && !(most && !least && Number.isFinite(m.hi))) return { is: 'ok' }; if (P === last && !m.has(x)) return { is: 'wrong', say: 'This value does not fit the line above.' }; } }
    return xs.length === 1 ? { is: 'maybe', say: 'This value fits the line above, but others fit it too.' } : null;
  }
  for (const a of asked) { const S = read(a.row); if (S && S.l.length) ask.push({ ...S, plain: a.plain, same: lineKey(clean(a.row)) }); }
  return { take, equation, meet, read, get any() { return before.length + ask.length > 0; }, get here() { return before.length > 0; }, fresh() { before.length = 0; } };
}
