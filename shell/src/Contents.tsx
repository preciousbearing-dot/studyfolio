/* Inside a notebook, before it is opened: every page that has something on it, with a little picture of its first line, its name (his title,
   or the topic it is on, or its first words) and its date. */
import { useEffect, useRef, useState } from 'react';
import { bookById, useData } from './data';
import { openBook } from './Fly';
import { Icon } from './icons';
import { Line } from './Lesson';
import { lessons, type Book, type LessonApi } from './legacy';
import { set } from './state';
import { Panel } from './ui';

interface Tools { on(b: Book, i: number): { k: string; t: string } | null; toText(row: unknown[]): string }
let tools: Promise<Tools> | null = null;
const load = <T,>(p: string) => import(/* @vite-ignore */ new URL(p, document.baseURI).href) as Promise<T>;
const need = () => (tools ??= Promise.all([load<{ on: Tools['on'] }>('engine/journal.js'), load<{ toText: Tools['toText'] }>('engine/clip.js')]).then(([j, c]) => ({ on: j.on, toText: c.toText })));

interface Entry { i: number; name: string; first: string; sub: string }
type Note = { y: number; row?: { type?: string }[] };
const KIND: Record<string, string> = { n: 'Notes', p: 'Practice', e: 'Exercise' };
function list(b: Book, t: Tools): Entry[] {
  const out: Entry[] = [];
  b.pages.forEach((p, i) => {
    const notes = ((p?.order ?? []) as string[]).map(id => (p as unknown as { blocks: Record<string, Note> }).blocks[id]).filter(n => n?.row?.length).sort((x, y) => x.y - y.y);
    const title = b.looks?.[b.pids?.[i] ?? '']?.title, on = t.on(b, i);
    if (!notes.length && !title && !on) return;
    const line = notes.length ? t.toText(notes[0].row!).split('\n')[0].trim() : '', d = /^(\d+)\/(\d+)\/(\d+)$/.exec(b.dates[i] ?? '');
    const words = /\p{L}{3,}/u.test(line) ? line.slice(0, 60) : '', when = d ? new Date(+d[3], +d[2] - 1, +d[1]).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '';
    out.push({ i, first: line.slice(0, 40), name: on && (!title || title.startsWith(on.t)) ? `${KIND[on.k] ?? 'Page'}: ${on.t}` : title || words || `Page ${i + 1}`, sub: [title || on || words ? `Page ${i + 1}` : '', when].filter(Boolean).join(', ') });
  });
  return out;
}
/** The first line of a page, drawn when it comes into sight. */
function Thumb({ api, t }: { api: LessonApi | null; t: string }) {
  const e = useRef<HTMLSpanElement>(null), [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!e.current) return;
    const o = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) { setSeen(true); o.disconnect(); } }, { rootMargin: '200px' });
    o.observe(e.current);
    return () => o.disconnect();
  }, []);
  return <span className="sh-pagepic" ref={e} aria-hidden="true">{seen && api && t && <span><Line api={api} t={t} size={17} /></span>}</span>;
}
export function Contents({ id }: { id: number }) {
  useData();
  const b = bookById(id), [t, setT] = useState<Tools | null>(null), [api, setApi] = useState<LessonApi | null>(null), [q, setQ] = useState('');
  useEffect(() => { void need().then(setT).catch(() => undefined); void lessons().then(setApi).catch(() => undefined); }, []);
  if (!b) return null;
  const all = t ? list(b, t) : [], w = q.trim().toLowerCase(), l = w ? all.filter(e => `${e.name} ${e.first} ${e.sub}`.toLowerCase().includes(w)) : all;
  return (
    <Panel title={b.title} id="sh-contents-title">
      <p className="sh-stand">{!t ? ' ' : all.length ? `${all.length} page${all.length === 1 ? '' : 's'} with writing. Give a page a title, and it has its name here.` : 'Nothing is written in it yet.'}</p>
      {all.length > 5 && <label className="sh-find sh-infind"><Icon name="find" size={20} width={1.9} /><input aria-label="Find in this notebook" placeholder="Find in this notebook" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" /></label>}
      <div className="sh-group sh-pages">
        {l.map(e => (
          <button key={e.i} className="sh-row" onClick={() => { set({ layers: [] }); openBook(id, document.querySelector(`#shell .sh-view [data-book="${id}"]`), e.i); }}>
            <Thumb api={api} t={e.first} />
            <span className="sh-row-text"><b>{e.name}</b><small>{e.sub}</small></span>
            <span className="sh-row-go"><Icon name="chevron" size={18} width={1.9} /></span>
          </button>
        ))}
      </div>
      {w && !l.length && <p className="sh-note">No page has that in its name or its first line.</p>}
    </Panel>
  );
}
