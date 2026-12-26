/* Wrong answers come back (SCH-07), and a topic is finished by solving. Pure: everything is read from the exercises he has handed in, so there is no
   second book to keep in step and nothing to lose.
   A question he got wrong the first time comes back as a similar one (another of its kind) after 3 days; right then, after 7 more; right again, after 21
   more; right once more and it is learnt. Wrong again, and it begins from the 3 days. What he does in between counts as wrong at once, but as right only
   from the day before it was due: a right answer the same evening shows that he read the solution, not that he knows it.
   A skill is: 'k:pack/kind' for a question of a topic pack, 'p:quad-factor' for one the app makes, 't:...' (its own words) for everything else. */
export const KEY = 'again', TITLE = 'Questions that came back', GAPS = [3, 7, 21], MOST = 6, PASS = 2 / 3;
const DAY = 86400e3;
/** The morning (4 o'clock) of the day a time belongs to. */
export const morning = t => { const d = new Date(t - 4 * 3600e3); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 4).getTime(); };
const plus = (t, n) => { const d = new Date(morning(t)); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 4).getTime(); };
const words = q => ((q.lead ? q.lead + ' ' : '') + q.t).toLowerCase().replace(/\s+/g, ' ').trim();
const MADE = /^(?:quad|basic)-(?!all$)[a-z0-9-]+$/;
/** kindOf(src) → the kind of a question of a pack, or '' when that pack is not here (then the question itself comes back). */
export function skillOf(q, set, kindOf = () => '') {
  if (q.src) { const k = kindOf(q.src); return k ? `k:${q.src.split('/')[0]}/${k}` : 't:' + words(q); }
  const part = q.of || (set && set.key) || ''; return MADE.test(part) ? 'p:' + part : 't:' + words(q);
}
/** Every marked answer, by skill, the oldest first: { at, ok, q, topic, part }. An answer he must still judge himself says nothing. */
export function answers(books, kindOf) {
  const m = new Map();
  for (const b of books) for (const s of Object.values(b.sets || {})) if (s.sub) for (const q of s.qs) {
    if (!q.first) continue; const k = skillOf(q, s, kindOf), l = m.get(k) || []; l.push({ at: s.sub, ok: q.first === 'r', q, topic: q.on || (s.key === KEY ? '' : s.topic) || '' }); m.set(k, l);
  }
  for (const l of m.values()) l.sort((a, b) => a.at - b.at); return m;
}
/** Where one skill stands: null when nothing is to come back, or { lv, due }. */
export function stand(list) {
  let lv = -1, due = 0;
  for (let i = 0; i < list.length;) {
    let j = i, ok = true; const at = list[i].at; for (; j < list.length && list[j].at === at; j++) ok = ok && list[j].ok; i = j;     /* what was handed in together counts once */
    if (!ok) { lv = 0; due = plus(at, GAPS[0]); } else if (lv >= 0 && at >= due - DAY) { lv++; if (lv >= GAPS.length) lv = -1; else due = plus(at, GAPS[lv]); }
  }
  return lv < 0 ? null : { lv, due };
}
/** What is on its way back: [{ skill, lv, due, last, topic }], the first due first; among those of one day, the ones he missed last. */
export function coming(books, kindOf) {
  const out = []; for (const [skill, l] of answers(books, kindOf)) { const s = stand(l); if (s) { const last = [...l].reverse().find(x => !x.ok); out.push({ skill, ...s, last: last.q, topic: last.topic || (l.find(x => x.topic) || {}).topic || '' }); } }
  return out.sort((a, b) => a.due - b.due || a.lv - b.lv || (a.skill < b.skill ? -1 : 1));
}
export const due = (books, kindOf, now) => coming(books, kindOf).filter(x => x.due <= now);
/** The set of them that is not handed in yet: { b, sid } or null. */
export const open = books => { for (const b of books) for (const [sid, s] of Object.entries(b.sets || {})) if (s.key === KEY && !s.sub) return { b, sid }; return null; };
/** Topics take turns, so that no two of one topic stand together when it can be helped. */
export function turns(list, most = MOST) {
  const by = new Map(); for (const x of list) { if (!by.has(x.topic)) by.set(x.topic, []); by.get(x.topic).push(x); }
  const out = []; while (out.length < most && by.size) for (const [t, l] of [...by]) { if (out.length < most) out.push(l.shift()); if (!l.length) by.delete(t); } return out;
}
/** A similar question of a pack: another of its kind, one he has met least, as hard as the one he missed; or null.  uses(id) → how often he has had it */
export function similar(pack, last, uses = () => 0, rnd = Math.random) {
  const id = String(last.src || '').split('/')[1], own = q => q.id === id || (q.was || []).includes(id), me = pack.questions.find(own); if (!me) return null;
  const n = q => [q.id, ...(q.was || [])].reduce((s, i) => s + uses(i), 0), l = pack.questions.filter(q => q.kind === me.kind && !q.new && !own(q) && q.t !== last.t).map(q => [n(q), Math.abs(q.level - me.level), rnd(), q]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])[0];
  return l ? l[3] : null;
}

/* ---------- finished by solving ---------- */
/** parts: [{ n (its questions), test, best: { n, of } | null }] → { done, of, all }. A part is solved with two thirds right the first time; the test of the
    whole topic, passed so, finishes every part. A part without questions asks for nothing. */
export function solved(parts) {
  const ok = p => !!p.best && p.best.of > 0 && p.best.n / p.best.of >= PASS - 1e-9, l = parts.filter(p => p.n > 0 && !p.test), t = parts.some(p => p.test && ok(p)), done = t ? l.length : l.filter(ok).length;
  return { done, of: l.length, all: t || (l.length > 0 && done === l.length) };
}
