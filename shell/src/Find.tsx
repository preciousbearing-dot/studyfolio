/* Find anything: a topic, a part of a lesson, a notebook, a page by its title, a formula, a setting. A sum or an equation is worked out here,
   on the phone; what is not found can be asked of Amani. */
import { useEffect, useRef, useState } from 'react';
import { ask } from './Amani';
import { Line } from './Lesson';
import { ART, topicArt } from './art';
import { useData } from './data';
import { openBook } from './Fly';
import { Icon } from './icons';
import { boards, data, lessons, amani, type AmaniApi, type Book } from './legacy';
import { ALL_TOPICS } from './Progress';
import { SETS, openSet } from './Settings';
import { Cover } from './covers';
import { pop, set, type Layer } from './state';

interface Hit { t: string; s: string; pic?: string; book?: Book; words?: string; maths?: string[]; go?: () => void }
interface Formula { name: string; topic: string; lines: string[]; words: string; note: string }
const here = (l: Layer[], view?: 'school') => set(view ? { view, layers: l } : { layers: l });
const topicLayers = (what: string): Layer[] => [{ kind: 'subject' }, { kind: 'topic', what }];
const load = <T,>(p: string) => import(/* @vite-ignore */ new URL(p, document.baseURI).href) as Promise<T>;
let far: Hit[] | null = null;
/** What needs fetching first: the parts of the lessons, her classes and the formulas. */
async function fetchFar(): Promise<Hit[]> {
  if (far) return far;
  const api = await lessons(), out: Hit[] = [], packs = await api.topics.all().catch(() => []);
  await boards().catch(() => undefined);
  for (const what of ['Quadratic equations', 'The basics', ...packs.map(p => p.topic)]) {
    const l = await api.load(what).catch(() => null);
    l?.parts.forEach((p, i) => out.push({ t: p.t, s: `Lesson, ${what}, part ${i + 1}`, pic: topicArt(what), go: () => here([...(what === 'The basics' ? [{ kind: 'subject' } as Layer] : topicLayers(what)), { kind: 'lesson', what }, { kind: 'part', what, k: p.id }], 'school') }));
  }
  const f = await load<{ FORMULAS: Formula[] }>('engine/formulas.js').catch(() => null);
  f?.FORMULAS.forEach(x => out.push({ t: x.name, s: x.note || x.topic, maths: x.lines, words: `${x.topic} ${x.words ?? ''} formula` }));
  return (far = out);
}
function near(): Hit[] {
  const books = data().books;
  return [
    ...ALL_TOPICS.map(t => ({ t, s: 'Topic', pic: topicArt(t), go: () => here(topicLayers(t), 'school') })),
    ...books.map(b => ({ t: b.title, s: 'Notebook', book: b, words: b.meta.sub, go: () => { pop(); openBook(b.id); } })),
    ...books.flatMap(b => b.pages.flatMap((_, i) => { const t = b.looks?.[b.pids?.[i] ?? '']?.title; return t ? [{ t, s: `Page ${i + 1} of ${b.title}`, book: b, go: () => { pop(); openBook(b.id, null, i); } }] : []; })),
    ...SETS.map(x => ({ t: x.t, s: x.s, pic: ART(x.pic), words: `settings ${x.find}`, go: () => { set({ layers: [{ kind: 'settings' }] }); openSet(x); } })),
  ];
}
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Every word he typed must be there; a name that begins with them comes first. */
function search(q: string, list: Hit[]): Hit[] {
  const w = norm(q).split(/\s+/).filter(Boolean), n = norm(q).trim();
  const of = (h: Hit) => { const t = norm(h.t), a = norm(`${h.t} ${h.s} ${h.words ?? ''}`); return !w.every(x => a.includes(x)) ? 0 : t.startsWith(n) ? 4 : t.includes(n) ? 3 : w.every(x => t.includes(x)) ? 2 : 1; };
  return list.map(h => [of(h), h] as const).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 7).map(x => x[1]);
}

export function Find() {
  useData();
  const [q, setQ] = useState(''), [more, setMore] = useState<Hit[]>(far ?? []), [api, setApi] = useState<AmaniApi | null>(null), [sum, setSum] = useState('');
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); void fetchFar().then(setMore).catch(() => undefined); void amani().then(setApi).catch(() => undefined); }, []);
  useEffect(() => {
    let on = true;
    setSum('');
    if (/\d/.test(q)) void load<{ solve(t: string): { rows: [string, string][]; say?: string } | null }>('engine/solver.js').then(m => { const r = m.solve(q); if (on && r) setSum(r.rows.length ? r.rows[r.rows.length - 1][0] : r.say ?? ''); }).catch(() => undefined);
    return () => { on = false; };
  }, [q]);
  const text = q.trim(), hits = text ? search(text, [...near(), ...more]) : [], toAmani = () => { pop(); ask(text); };
  return (
    <div className="sh-findwrap" role="dialog" aria-modal="true" aria-label="Find anything">
      <div className="sh-scrim" onClick={pop} />
      <div className="sh-findbox">
        <form className="sh-find" onSubmit={e => { e.preventDefault(); if (sum) toAmani(); else if (hits[0]?.go) hits[0].go(); else if (text && !hits.length) toAmani(); }}>
          <Icon name="find" size={20} width={1.9} />
          <input ref={box} aria-label="Find anything" placeholder="Find, ask, or type a sum" value={q} autoComplete="off" enterKeyHint="search" onChange={e => setQ(e.target.value)} />
          <button type="button" aria-label="Close" onClick={pop}><Icon name="close" size={18} width={2} /></button>
        </form>
        <div className="sh-found" aria-live="polite">
          {!text && <p className="sh-note">Try <b>indices</b>, or <b>x² − 7x + 12 = 0</b></p>}
          {sum && <button className="sh-solved" onClick={toAmani}><small><Icon name="phone" size={16} width={1.7} />Worked out here. Touch to see how</small>{api && /[=\d]/.test(sum) ? <Line api={api} t={sum} size={26} /> : <b>{sum}</b>}</button>}
          {hits.map(h => h.maths ? (
            <div key={h.t + h.s} className="sh-row still sh-formula"><span className="sh-row-text"><b>{h.t}</b>{api && h.maths.map(m => <Line key={m} api={api} t={m} size={21} />)}<small>{h.s}</small></span></div>
          ) : (
            <button key={h.t + h.s} className="sh-row find" onClick={h.go}>
              {h.book ? <span className="sh-findbook"><Cover kind={h.book.cover} /></span> : <img src={h.pic} alt="" />}
              <span className="sh-row-text"><b>{h.t}</b><small>{h.s}</small></span>
            </button>
          ))}
          {text && !sum && <button className="sh-row find" onClick={toAmani}><img src={ART('i_talk')} alt="" /><span className="sh-row-text"><b>Ask Amani</b><small>{text}</small></span></button>}
        </div>
      </div>
    </div>
  );
}
