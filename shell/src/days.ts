/* What he did, day by day: only what happens in the app, read from what is there already. Pages are counted by their dates, questions
   by when they were handed in, classes by when they were watched. Only the time has to be written down (DATA.days: seconds a day).
   Never tied to an exam; a day with nothing is only a day with nothing. */
import { exer, data, type Book } from './legacy';

export type Met = 0 | 1 | 2;
export const METS = ['Time', 'Questions', 'Pages'] as const;
export const SPANS = ['Week', 'Month', 'Term'] as const;
export interface Bar { lab: string; long: string; v: number }

const pad = (n: number) => String(n).padStart(2, '0');
export const keyOf = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const plus = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** The Monday of a day's week. */
export const monday = (d: Date): Date => plus(d, -((d.getDay() + 6) % 7));
/** '05/12/2026', as a page's date is kept. */
const pageKey = (s: string): string => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); return m ? `${m[3]}-${pad(+m[2])}-${pad(+m[1])}` : ''; };

interface Timed { days?: Record<string, number> }
export function times(): Record<string, number> {
  const d = data() as unknown as Timed;
  if (!d.days || typeof d.days !== 'object' || Array.isArray(d.days)) d.days = {};
  return d.days;
}

/* ---------- the clock ---------- */
const TICK = 15, STILL = 90, WATCHING = 900;
/** Counts the time he is at it: the app is in front, and he touched it a moment ago (or a class is playing). It writes nothing itself: the
    next save of anything takes it along, and so does leaving the app. */
export function keepTime(playing: () => boolean, save: () => void): void {
  let last = Date.now();
  const touch = () => { last = Date.now(); };
  for (const e of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(e, touch, { passive: true, capture: true });
  setInterval(() => {
    if (document.hidden || Date.now() - last > (playing() ? WATCHING : STILL) * 1000) return;
    const t = times(), k = keyOf(new Date());
    if (!t[k]) { const old = keyOf(plus(new Date(), -200)); for (const x of Object.keys(t)) if (x < old || !(t[x] > 0)) delete t[x]; }
    t[k] = Math.min(86400, (t[k] || 0) + TICK);
  }, TICK * 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else touch(); });
}

/* ---------- reading it ---------- */
export interface Did { s: number; q: number; first: number; p: number; classes: number }
/** Everything between two days, the second left out. */
export function between(from: Date, to: Date): Did {
  const a = keyOf(from), b = keyOf(to), inside = (k: string) => k >= a && k < b, at = (t?: number) => !!t && inside(keyOf(new Date(t)));
  const o: Did = { s: 0, q: 0, first: 0, p: 0, classes: 0 }, d = data(), t = times();
  for (const k of Object.keys(t)) if (inside(k)) o.s += t[k];
  for (const bk of d.books) {
    bk.pages.forEach((p, i) => { if (p?.order?.length && inside(pageKey(bk.dates[i] ?? ''))) o.p++; });
    for (const s of Object.values(bk.sets ?? {})) if (at(s.sub)) for (const q of s.qs as { first?: string }[]) if (q.first) { o.q++; if (q.first === 'r') o.first++; }
  }
  for (const x of Object.values((d as unknown as { room?: { seen?: Record<string, number> } }).room?.seen ?? {})) if (at(x)) o.classes++;
  return o;
}
const value = (d: Did, m: Met): number => (m === 0 ? Math.round(d.s / 60) : m === 1 ? d.q : d.p);
const day = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long' });
const span = (a: Date, b: Date) => (a.getMonth() === b.getMonth() ? `${a.getDate()} to ${b.getDate()}` : `${a.getDate()} ${a.toLocaleDateString('en-GB', { month: 'short' })} to ${b.getDate()}`);

/** The bars of this week, of the last four weeks, or of three months. */
export function bars(sp: number, m: Met, now = new Date()): Bar[] {
  const mon = monday(now);
  if (sp === 0) return [...Array(7).keys()].map(i => { const d = plus(mon, i); return { lab: day(d).slice(0, 3), long: day(d), v: value(between(d, plus(d, 1)), m) }; });
  if (sp === 1) return [-3, -2, -1, 0].map(i => { const a = plus(mon, 7 * i), e = plus(a, 6); return { lab: i ? span(a, e) : 'This week', long: i ? span(a, e) + ' ' + e.toLocaleDateString('en-GB', { month: 'long' }) : 'this week', v: value(between(a, plus(a, 7)), m) }; });
  return [-2, -1, 0].map(i => { const a = new Date(now.getFullYear(), now.getMonth() + i, 1), n = a.toLocaleDateString('en-GB', { month: 'long' }); return { lab: n, long: n, v: value(between(a, new Date(now.getFullYear(), now.getMonth() + i + 1, 1)), m) }; });
}
/** What stands beside the number: how much more than last week. When it is less, nothing is said about it. */
export function note(sp: number, m: Met, now = new Date()): string {
  if (sp) return sp === 1 ? 'in these four weeks' : 'in these three months';
  const mon = monday(now), more = value(between(mon, plus(mon, 7)), m) - value(between(plus(mon, -7), mon), m), before = value(between(plus(mon, -7), mon), m);
  if (more <= 0 || !before) return 'this week';
  return m === 0 ? `${say(more, 0)} more than last week` : `${more} more than last week`;
}
/** 45 → '45 min'; 100 → '1 h 40'. `long`: as it is read out. */
export function say(v: number, m: Met, long?: boolean): string {
  if (m) return long ? `${v} ${m === 1 ? 'question' : 'page'}${v === 1 ? '' : 's'}` : String(v);
  if (v < 60) return `${v} min`;
  return `${Math.floor(v / 60)} h${v % 60 ? ' ' + (long ? `${v % 60} min` : String(v % 60).padStart(2, '0')) : ''}`;
}

/* ---------- by topic ---------- */
export const same = (t: string): string => t.toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export interface Score { topic: string; first: number; of: number; right: number; open: number; at: number }
/** Each topic's marked questions, over every notebook: right the first time, of how many, right by now, still to correct. */
export function scores(): Map<string, Score> {
  const m = new Map<string, Score>(), x = exer();
  for (const b of data().books) for (const [sid, s] of Object.entries(b.sets ?? {})) {
    if (!s.sub || !x) continue;
    if (['again', 'exam'].includes((s as unknown as { key?: string }).key ?? '')) { /* these came back from several topics: each counts for its own */
      for (const q of s.qs as { first?: string; mk?: string; st?: number; on?: string }[]) {
        if (!q.first || !q.on) continue;
        const o = m.get(same(q.on)) ?? { topic: q.on, first: 0, of: 0, right: 0, open: 0, at: 0 }, r = q.first === 'r', now = r || (q.mk === 'r' && q.st === 2);
        o.first += r ? 1 : 0; o.of++; o.right += now ? 1 : 0; o.open += now ? 0 : 1; o.at = Math.max(o.at, s.sub);
        m.set(same(q.on), o);
      }
      continue;
    }
    const t = x.tally(b, sid), of = (s.qs as { first?: string }[]).filter(q => q.first).length, k = same(s.topic || 'Mixed questions');
    if (!of) continue;
    const o = m.get(k) ?? { topic: s.topic || 'Mixed questions', first: 0, of: 0, right: 0, open: 0, at: 0 };
    o.first += t.score; o.of += of; o.right += t.score + t.fixed; o.open += of - t.score - t.fixed; o.at = Math.max(o.at, s.sub);
    m.set(k, o);
  }
  return m;
}
/** So many questions answered right, and a topic's sculpture has all its colour. */
export const FULL = 20;
export const glaze = (topic: string, all = scores()): number => Math.min(1, (all.get(same(topic))?.right ?? 0) / FULL);

/* ---------- the letter ---------- */
export interface LetterData { date: string; title: string; text: string[]; from: string }
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = (n: number) => WORDS[n] ?? String(n);
const Up = (s: string) => s[0].toUpperCase() + s.slice(1);
const many = (n: number, w: string) => `${word(n)} ${w}${n === 1 ? '' : 's'}`;
/** Her letter about the last week that is over (a Sunday counts from five in the afternoon), or null when nothing was done in it.
    Every figure in it is counted; nothing is guessed, and what is missing is not held against him. */
export function letter(now = new Date()): LetterData | null {
  const mon = monday(now), over = now.getDay() === 0 && now.getHours() >= 17, a = over ? mon : plus(mon, -7), b = plus(a, 7);
  const w = between(a, b);
  if (!w.p && !w.q && !w.classes && w.s < 600) return null;
  let days = 0;
  for (let i = 0; i < 7; i++) { const x = between(plus(a, i), plus(a, i + 1)); if (x.p || x.q || x.classes || x.s >= 120) days++; }
  const did: string[] = [], text: string[] = [];
  if (w.p) did.push(`wrote ${many(w.p, 'page')}`);
  if (w.classes) did.push(`watched ${many(w.classes, 'class').replace('classs', 'classes')}`);
  if (w.q) did.push(`answered ${many(w.q, 'question')}`);
  const min = Math.round(w.s / 60);
  if (did.length) text.push(`This week you ${did.length > 1 ? did.slice(0, -1).join(', ') + ' and ' + did[did.length - 1] : did[0]}.${min >= 10 ? ` That was ${say(min, 0, true)} of real work.` : ''}`);
  else text.push(`You spent ${say(min, 0, true)} here this week.`);
  if (w.q) text.push(w.first === w.q ? (w.q === 1 ? 'It was right the first time.' : `I went back to check: all ${word(w.q)} were right the first time.`) : w.first ? `I went back to check: ${word(w.first)} of ${word(w.q)} right the first time. The others are how you find out what to look at next.` : 'None came out right the first time. That is the best thing to know early, and each one can still be put right.');
  const l = [...scores().values()].filter(s => s.at >= a.getTime() && s.at < b.getTime()).sort((x, y) => y.at - x.at), open = l.find(s => s.open), best = l.find(s => s.first === s.of && s.of > 2);
  if (best) text.push(`${best.topic} is yours now. You did not miss one.`);
  if (open) text.push(`In ${open.topic}, ${many(open.open, 'question')} ${open.open === 1 ? 'is' : 'are'} still waiting to be put right. Begin there, and the rest of the week is easier.`);
  else text.push('Next week, one short class and a few questions will be enough to go on.');
  const title = days > 1 ? `You were here on ${word(days)} days.` : w.p ? `${Up(many(w.p, 'page'))}, and a beginning.` : 'You made a beginning.';
  return { date: plus(a, 6).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), title, text, from: keyOf(a) };
}
/** The notebook he wrote in last. */
export const lastBook = (): Book | undefined => data().books.filter(b => b.used).sort((x, y) => (y.used ?? 0) - (x.used ?? 0))[0];
