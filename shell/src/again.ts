/* Wrong answers that come back, and topics finished by solving, for the screens (the rules are in engine/again.js). */
import { useEffect, useState } from 'react';
import { comeback, data, lessons, study, type LessonApi, type LessonData } from './legacy';

export interface Back { now: number; topics: string[]; next: number; later: number; open: { id: number; sid: string } | null }
export interface Solved { done: number; of: number; all: boolean }

/** What the exercises say, short: it changes when something is handed in or marked. */
const mark = () => data().books.map(b => Object.values(b.sets ?? {}).map(s => `${s.sub ?? 0}${s.sub ? (s.qs as { first?: string }[]).map(q => q.first ?? '-').join('') : ''}`).join()).join('|');
let kept: Back | null = null;
export const backNow = async (): Promise<Back> => (kept = await (await comeback()).state());
export function useBack(): Back | null {
  const [st, set] = useState(kept), k = mark();
  useEffect(() => {
    let on = true;
    void backNow().then(x => on && set(x)).catch(() => undefined);
    return () => { on = false; };
  }, [k]);
  return st;
}
/** 'Indices', 'Indices and Surds', 'Indices, Surds and more'. */
export const fromSay = (t: string[]): string => (t.length > 2 ? `${t[0]}, ${t[1]} and more` : t.join(' and '));
/** 'tomorrow', 'on Friday', 'on 14 January'. */
export function daySay(t: number, now = Date.now()): string {
  const d = (x: number) => { const y = new Date(x - 4 * 3600e3); return Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) / 864e5; }, n = d(t) - d(now), w = new Date(t);
  return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : 'on ' + w.toLocaleDateString('en-GB', n < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
}

/** How much of a lesson is solved: a part with two thirds of its questions right the first time; its mixed test finishes all of it. */
export function solvedOf(api: LessonApi, l: LessonData): Solved {
  return api.solved(l.parts.map((p, i) => {
    const test = l.pack ? p.test !== undefined : p.id === 'all' && i === l.parts.length - 1;
    return { n: p.n ?? 1, test, best: study()?.best(...[p.id, ...(p.was ?? [])].map(k => api.key(l.id, k))) ?? null };
  }));
}
/** The topics of a list he has begun to solve. Only a lesson whose practice he has handed in is opened for it. */
export function useSolved(topics: string[]): Record<string, Solved> {
  const [st, set] = useState<Record<string, Solved>>({}), k = mark() + topics.join();
  useEffect(() => {
    let on = true;
    void (async () => {
      const had = new Set<string>(), out: Record<string, Solved> = {};
      for (const b of data().books) for (const s of Object.values(b.sets ?? {}) as { key?: string; sub?: number }[]) if (s.sub && s.key) had.add(s.key);
      if (had.size) {
        const api = await lessons();
        for (const t of topics) for (const what of await api.all(t)) {
          const id = what.includes('#') ? what.split('#')[1] : (await api.idOf(what)) ?? '';
          if (!id || ![...had].some(x => x.startsWith(id + '-'))) continue;
          const s = solvedOf(api, await api.load(what)), o = out[t];
          out[t] = o ? { done: o.done + s.done, of: o.of + s.of, all: o.all && s.all } : s;
        }
      }
      if (on) set(out);
    })().catch(() => undefined);
    return () => { on = false; };
  }, [k]);
  return st;
}
