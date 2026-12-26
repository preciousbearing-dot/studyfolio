/* A test against the clock (SCH-08, REF-04, CALC-09): which questions, how long, what came of it and what to study next. Pure.
   It is an exercise like any other (engine/exercise.js), with key 'exam' and
   set.exam = { mins (the time it has), used (seconds gone by), calc: 1 when the calculator may be used, name ('WAEC', ...), over: 1 when the time was
   up and he went on without the clock }; a question done after that carries late: true.
   The clock only counts while he is at it: a call, or an app that closes, takes nothing from him. */
export const KEY = 'exam', EXAMS = ['WAEC', 'NECO', 'JAMB'], SIZES = [['short', 'Short', 8], ['half', 'Half', 16], ['full', 'Full', 30]];
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o), PER = { 1: 1.5, 2: 2.5, 3: 4 };
/** Minutes for these questions, by how hard they are, in fives. */
export const minutes = qs => Math.max(5, Math.ceil(qs.reduce((n, q) => n + (PER[q.level] || 2.5), 0) / 5) * 5);

/** The questions of a test, spread over the topics, no kind twice while there is another, about four easy, four middle and two hard in ten, in
    that order. topics: [{ id, topic, exams, questions: [{ id, kind, level, t, a, lead, of }] }]; o: { n, exam ('' any), met: (src) → how often he had it }. */
export function pick(topics, o = {}, rnd = Math.random) {
  const n = o.n || 8, met = o.met || (() => 0), pool = topics.filter(t => t.questions.length && (!o.exam || (t.exams || []).includes(o.exam))); if (!pool.length) return [];
  const mix = l => l.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), want = [...Array(n).keys()].map(i => { const p = (i + .5) / n; return p < .4 ? 1 : p < .8 ? 2 : 3; });
  const order = mix(pool), used = new Map(), kinds = new Map(), had = new Set(), got = [];
  for (const level of mix(want)) {
    /* the topics with the fewest questions so far come first, in the order they were shuffled */
    const line = order.map((t, i) => [used.get(t) || 0, i, t]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, , t] of line) {
      const l = t.questions.filter(q => !had.has(t.id + '/' + q.id)); if (!l.length) continue;
      const w = q => [kinds.get(t.id + '/' + q.kind) || 0, Math.abs((q.level || 2) - level), met(t.id + '/' + q.id)], q = mix(l).sort((a, b) => { const x = w(a), y = w(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; })[0];
      had.add(t.id + '/' + q.id); used.set(t, (used.get(t) || 0) + 1); kinds.set(t.id + '/' + q.kind, (kinds.get(t.id + '/' + q.kind) || 0) + 1); got.push({ t, q }); break;
    }
  }
  return got.sort((a, b) => (a.q.level || 2) - (b.q.level || 2)).map(({ t, q }) => ({ t: q.t, ...(q.a ? { a: q.a } : {}), ...(q.lead ? { lead: q.lead } : {}), ...(q.of ? { of: q.of } : { src: t.id + '/' + q.id }), on: t.topic, level: q.level || 2 }));
}
export function clean(e) {
  if (!isObj(e) || !Number.isFinite(e.mins) || e.mins < 1 || e.mins > 600) return null;
  return { mins: Math.round(e.mins), used: Number.isFinite(e.used) && e.used > 0 ? Math.min(Math.round(e.used), 360000) : 0, ...(e.calc ? { calc: 1 } : {}), ...(EXAMS.includes(e.name) ? { name: e.name } : {}), ...(e.over ? { over: 1 } : {}) };
}
/** Is it still going on: not handed in yet. Then the tools that would solve it for him rest. */
export const running = set => !!(set && set.exam && !set.sub);
export const left = e => Math.max(0, e.mins * 60 - e.used);
/** 754 → '12:34', 3700 → '1:01:40'. */
export const clock = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, z = String(Math.floor(s) % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${z}` : `${m}:${z}`; };
/** 754 → '13 minutes'. */
export const spent = s => { const m = Math.max(1, Math.round(s / 60)), h = Math.floor(m / 60), r = m % 60, a = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`; return !h ? a(m, 'minute') : a(h, 'hour') + (r ? ' ' + a(r, 'minute') : ''); };
/** What came of it: { right (in the time), after (right, but done after it), of, topics: [{ topic, right, of }], the weakest first }. */
export function result(set) {
  const m = new Map(), o = { right: 0, after: 0, of: set.qs.length };
  for (const q of set.qs) { const ok = q.first === 'r', t = q.on || 'Mixed questions', x = m.get(t) || { topic: t, right: 0, of: 0 }; x.of++; if (ok) { x.right++; if (q.late) o.after++; else o.right++; } m.set(t, x); }
  o.topics = [...m.values()].sort((a, b) => a.right / a.of - b.right / b.of || b.of - a.of); return o;
}
/** What to study next: at most three parts of lessons, those that teach what he missed most. where(q) → { topic, id, t } or null (then its topic
    alone). A question he left empty counts too, but less than one he got wrong. */
export function next(set, where) {
  const m = new Map(); for (const q of set.qs) { if (q.first === 'r') continue; const p = where(q) || (q.on ? { topic: q.on, id: '', t: '' } : null); if (!p) continue; const k = p.topic + '|' + p.id, x = m.get(k) || { ...p, n: 0, w: 0 }; x.n++; x.w += q.first === 'w' ? 2 : 1; m.set(k, x); }
  return [...m.values()].sort((a, b) => b.w - a.w).slice(0, 3).map(({ w, ...x }) => x);
}
