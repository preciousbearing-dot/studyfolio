/* A notebook as the history of what he studied (0.22.0, docs/plan-school-classroom.md, "One notebook for each subject").
     bk.leaves                 its size: a leaf is two pages. SIZES are what a new one can be; a full one gets MORE leaves
     bk.home = 'Mathematics'   the subject this notebook is School's own for; one notebook a subject, whatever it is called
     looks[pid].on = { k: 'n' | 'p', t: 'Quadratic equations' }   a page of notes or practice on a topic
     bk.at = { 'n|quadratic equations': pid }                     the page he left, for each topic and kind
   Exercises are sets of questions (exercise.js); a set belongs to a topic by its name. Nothing here touches the screen. */
import { inUse } from './pagelist.js';
import { tally, listPages } from './exercise.js';
import { partName } from './lessons.js';

export const SIZES = [40, 60, 80, 100], MORE = 20, LEAVES_MAX = 500, TOPIC_LEN = 60;
/* two spellings of one topic are one topic: "Quadratic Equations " and "quadratic equations" */
export const same = t => String(t || '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const look = (bk, i) => (bk.looks && bk.looks[(bk.pids || [])[i]]) || {};
export const cleanOn = o => (o && typeof o === 'object' && (o.k === 'n' || o.k === 'p') && typeof o.t === 'string' && same(o.t) ? { k: o.k, t: o.t.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, TOPIC_LEN) } : null);

/* ---------- size ---------- */
export const room = bk => 2 * (bk.leaves || 40);
export const left = bk => room(bk) - bk.pages.length;
/* the pages he has got to: up to the last one with anything on it */
export function used(bk) { let n = bk.pages.length; while (n > 0 && !inUse(bk, n - 1)) n--; return n; }
/* the leaves it needs to hold n pages: the next size, or past the biggest, so many times MORE. Never fewer than it has */
export function leavesFor(bk, n = bk.pages.length) { const has = bk.leaves || 40; if (n <= 2 * has) return has; const s = SIZES.find(x => 2 * x >= n); if (s) return s; let l = Math.max(has, SIZES[SIZES.length - 1]); while (2 * l < n && l < LEAVES_MAX) l += MORE; return Math.min(LEAVES_MAX, l); }
/* the sizes it can be given now: none too small for its pages */
export const sizesFor = bk => SIZES.filter(s => 2 * s >= bk.pages.length);

/* ---------- the pages of a topic ---------- */
/* the first page past everything used: an empty page there is taken, else one has to be added (place = pages.length) */
export function nextFree(bk) { return used(bk); }
/* what a page belongs to: its own mark { k, t } or its set of questions { k: 'e', t, sid } */
export function on(bk, i) { const l = look(bk, i); if (l.on) return l.on; const s = l.ex && (bk.sets || {})[l.ex.s]; return s ? { k: 'e', t: s.topic, sid: l.ex.s } : null; }
export function pagesOf(bk, k, t) { const w = same(t); return bk.pages.map((_, i) => i).filter(i => { const o = on(bk, i); return o && o.k === k && same(o.t) === w; }); }
/* where Notes or Practice opens: the page he left there, or the last one; -1 when there is none yet */
export function lastFor(bk, k, t) { const l = pagesOf(bk, k, t); if (!l.length) return -1; const i = (bk.pids || []).indexOf((bk.at || {})[k + '|' + same(t)]); return l.includes(i) ? i : l[l.length - 1]; }
/* he is on page i now: remembered for its topic. True when that changed */
export function visit(bk, i) { const o = look(bk, i).on; if (!o) return false; const key = o.k + '|' + same(o.t), pid = bk.pids[i]; if ((bk.at || {})[key] === pid) return false; bk.at = { ...(bk.at || {}), [key]: pid }; return true; }
/* the exercise of a topic, the newest if there are more: { sid, i } or null */
export function setFor(bk, t) { const w = same(t), l = Object.keys(bk.sets || {}).filter(s => same(bk.sets[s].topic) === w).map(sid => ({ sid, i: listPages(bk, sid)[0] })).filter(x => x.i !== undefined); return l.sort((a, b) => (bk.sets[b.sid].made || 0) - (bk.sets[a.sid].made || 0))[0] || null; }

/* ---------- Contents ---------- */
/* what is in the notebook, in page order: one entry for each run of pages that belong together
   [{ k: 'n' notes, 'p' practice, 'e' exercise, 'w' other writing, t, i first page, n pages, date, all, finished, score, sub }].
   Other writing begins a new entry where a page has a title of its own */
export function contents(bk) {
  const out = []; let cur = null;
  for (let i = 0; i < bk.pages.length; i++) {
    const o = on(bk, i), l = look(bk, i); if (!o && !inUse(bk, i)) { cur = null; continue; } if (o && o.k !== 'e' && !inUse(bk, i)) continue;
    const key = o ? o.k + (o.sid || '|' + same(o.t)) : 'w'; if (cur && cur.key === key && (o || !l.title)) { cur.n++; continue; }
    if (o && o.sid) { const was = out.find(e => e.key === key); if (was) { was.n++; cur = was; continue; } }        /* one entry for an exercise, however its pages lie */
    cur = { key, k: o ? o.k : 'w', t: (o ? o.t : l.title) || '', i, n: 1, date: (bk.dates || [])[i] || '' }; if (o && o.sid) { const s = tally(bk, o.sid); Object.assign(cur, { sid: o.sid, all: s.all, finished: s.finished, score: s.score, sub: !!bk.sets[o.sid].sub, part: bk.sets[o.sid].part || partName(bk.sets[o.sid].key) }); } out.push(cur);
  }
  return out.map(({ key, ...e }) => e);
}
/* the same, gathered under each topic, in the order the topics were first met */
export function topics(bk) { const m = new Map(); for (const e of contents(bk)) { const key = same(e.t) || '·' + e.i, was = m.get(key); if (was) was.list.push(e); else m.set(key, { t: e.t, list: [e] }); } return [...m.values()]; }
