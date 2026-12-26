/* What Home offers for today or tonight: three small steps, made from what is really there. The page he stopped on; the next class he has not
   seen; an exercise he has not finished, or the questions of a part he has watched. Once begun they stay the same for that day (DATA.plan),
   and a step is struck through when it is done, not when it was touched. */
import { useEffect, useState } from 'react';
import { BASICS, room } from './Board';
import { bookById } from './data';
import { keyOf, lastBook } from './days';
import { boards, data, exer, lessons, study, type Book } from './legacy';
import { readOf } from './Lesson';
import { openBook } from './Fly';
import { push, type ShellState } from './state';
import { toAgain, toPractice } from './Topic';
import { backNow, fromSay } from './again';

export interface Step { k: 'page' | 'board' | 'ex' | 'do' | 'again'; t: string; s: string; m: number; id?: number; pid?: string; sid?: string; what?: string; part?: string; key?: string }
interface Plan { d: string; at: number; steps: Step[] }
const holder = () => data() as unknown as { plan?: Plan };
/** A day goes on until four in the morning. */
const dayKey = () => keyOf(new Date(Date.now() - 4 * 3600e3));
export function begun(): Plan | null {
  const p = holder().plan;
  return p && typeof p === 'object' && p.d === dayKey() && Array.isArray(p.steps) && p.steps.length ? p : null;
}

const pidOf = (b: Book, i: number) => b.pids?.[i] ?? String(i);
const pageAt = (s: Step) => { const b = bookById(s.id); return b ? Math.max(0, b.pages.findIndex((_, i) => pidOf(b, i) === s.pid)) : 0; };
type SetX = { key?: string; sub?: number; topic: string; made?: number };
const setsOf = () => data().books.flatMap(b => Object.entries(b.sets ?? {}).map(([sid, s]) => ({ b, sid, s: s as unknown as SetX })));
const finished = (b: Book, sid: string) => { const t = exer()?.tally(b, sid); return !!t && t.finished >= t.all; };

export function done(s: Step, at: number): boolean {
  if (s.k === 'page') return (bookById(s.id)?.used ?? Infinity) >= at;
  if (s.k === 'board') return !!room().seen?.[s.key ?? ''];
  if (s.k === 'again') return setsOf().some(x => x.s.key === 'again' && (x.s.sub ?? 0) >= at);
  if (s.k === 'ex') { const b = bookById(s.id), x = b?.sets?.[s.sid ?? '']; return !b || !x || !!x.sub || finished(b, s.sid!); }
  return setsOf().some(x => x.s.key === s.key && (!!x.s.sub || finished(x.b, x.sid)));
}

function pageStep(): Step[] {
  const b = lastBook();
  if (!b) return [];
  const i = Math.min(b.last, b.pages.length - 1), pid = pidOf(b, i), title = b.looks?.[pid]?.title;
  return [{ k: 'page', t: 'Go on writing', s: `${title || b.title}, page ${i + 1}`, m: 5, id: b.id, pid }];
}
type Known = { id: string; parts: { id: string; t: string; m: number; board: boolean }[] };
const load = <T,>(p: string) => import(/* @vite-ignore */ new URL(p, document.baseURI).href) as Promise<T>;
/** The parts of a topic: from the small list for the lessons that are in the app; a downloaded topic is asked itself. */
async function partsOf(what: string): Promise<Known | null> {
  const [{ lessonFor }, { PARTS }] = await Promise.all([load<{ lessonFor(t: string): { id: string } | null }>('engine/lessons.js'), load<{ PARTS: Record<string, [string, string, number][]> }>('engine/parts.js')]);
  const own = lessonFor(what);
  if (own && PARTS[own.id]) return { id: own.id, parts: PARTS[own.id].map(([id, t, m]) => ({ id, t, m, board: true })) };
  const api = await lessons(), l = await api.load(what), mins = await (await boards()).minutes(l.id).catch(() => ({}) as Record<string, number>);
  return { id: l.id, parts: l.parts.map(p => ({ id: p.id, t: p.t, m: mins[p.id] || 3, board: !!api.board(l.id, p.id) })) };
}
async function rest(): Promise<Step[]> {
  const out: Step[] = [], r = room();
  const last = typeof r.last === 'string' ? r.last.split('|') : [], topics = [...new Set([last[0], 'Quadratic equations', BASICS].filter(Boolean))];
  let ask: Step | null = null;
  for (const what of topics) {
    const l = await partsOf(what).catch(() => null);
    if (!l) continue;
    const key = (p: string) => `${l.id}-${p}`, read = readOf(l.id);
    const next = l.parts.find(p => p.board && !r.seen?.[key(p.id)]);
    if (next && !out.length) out.push({ k: 'board', t: next.t, s: r.at?.[key(next.id)]?.some(Boolean) ? 'The class you stopped in' : 'A short class', m: next.m, what, part: next.id, key: key(next.id) });
    /* the questions belong to what he has watched or read and not practised yet; before that, to the class of this evening */
    const p = [...l.parts].reverse().find(x => (r.seen?.[key(x.id)] || read[x.id]) && !study()?.best(key(x.id))) ?? (next && out[0]?.part === next.id ? next : null);
    if (p && !ask) ask = { k: 'do', t: p.id === out[0]?.part && what === out[0]?.what ? 'Questions on it' : `Questions: ${p.t}`, s: 'On your own pages, then marked', m: 12, what, part: p.id, key: key(p.id) };
  }
  const open = setsOf().filter(x => !x.s.sub && !finished(x.b, x.sid)).sort((x, y) => (y.s.made ?? 0) - (x.s.made ?? 0))[0];
  if (open) {
    const t = exer()!.tally(open.b, open.sid), n = t.all - t.finished;
    out.push({ k: 'ex', t: `${n} question${n === 1 ? '' : 's'} left`, s: `${open.s.topic || 'Your exercise'}, in ${open.b.title}`, m: Math.min(30, Math.max(2, n * 2)), id: open.b.id, sid: open.sid });
  } else if (ask) out.push(ask);
  /* what came back goes before anything new: it is short, and today is its day */
  const back = await backNow().catch(() => null);
  if (back && (back.now || back.open)) {
    const b = back.open && bookById(back.open.id), t = b ? exer()?.tally(b, back.open!.sid) : null, n = t ? Math.max(1, t.all - t.finished) : back.now;
    const old = out.findIndex(x => x.k === 'ex' && x.sid === back.open?.sid && x.id === back.open?.id);
    if (old >= 0) out.splice(old, 1);
    out.unshift({ k: 'again', t: `${n} question${n === 1 ? '' : 's'} came back`, s: back.topics.length ? `From ${fromSay(back.topics)}` : 'You met them some days ago', m: Math.max(2, n * 2) });
    out.length = Math.min(out.length, 2);
  }
  return out;
}

let kept: Step[] = [];
/** The steps to show: the ones begun today, or fresh ones. */
export function usePlan(s: ShellState): { steps: Step[]; at: number } {
  const [more, setMore] = useState(kept), now = begun();
  useEffect(() => {
    if (now) return;
    let on = true;
    const t = setTimeout(() => void rest().then(l => { kept = l; if (on) setMore(l); }).catch(() => undefined), kept.length ? 0 : 60);
    return () => { on = false; clearTimeout(t); };
  }, [s.rev, !now]);
  return now ? { steps: now.steps, at: now.at } : { steps: [...pageStep(), ...more], at: Infinity };
}

/** Goes to a step; the first one of the day fixes the plan. */
export function goStep(steps: Step[], i: number, from?: Element | null): void {
  if (!begun()) holder().plan = { d: dayKey(), at: Date.now(), steps };
  const s = steps[i];
  if (s.k === 'page' && bookById(s.id)) openBook(s.id!, from, pageAt(s));
  else if (s.k === 'board') push({ kind: 'board', what: s.what, k: s.part });
  else if (s.k === 'ex') { const b = bookById(s.id); if (b?.sets?.[s.sid ?? '']) openBook(b.id, from, exer()?.listPages(b, s.sid!)[0]); }
  else if (s.k === 'again') void toAgain();
  else if (s.k === 'do') void toPractice(s.what ?? '', s.part ?? '');
}
