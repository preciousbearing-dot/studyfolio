/* A topic of School (0.22.0): its Notes, Practice and Exercise open the subject's own notebook at the right page, and
   closing the notebook comes back here. What he has done on it so far is listed under them. */
import { useState } from 'react';
import { bookById, changed, createBook, useData } from './data';
import { openBook } from './Fly';
import { Icon, type IconName } from './icons';
import { LessonCards } from './Lesson';
import { lessons, study, type Book } from './legacy';
import { get, pop, push, set, type Layer } from './state';
import { Chips, Panel, Sheet } from './ui';

export type Kind = 'n' | 'p' | 'e';
const SUBJECT = 'Mathematics';

/** Straight to the page, without the notebook's flight: it is quick to take a note and come back. */
function enter(b: Book, topic: string, k?: Kind, pg?: number) {
  const api = study();
  if (!api) return;
  const at = api.enter(b, topic, k, SUBJECT);
  openBook(b.id, null, pg ?? at, get().layers.filter(l => l.kind === 'topic'));
}
const back = () => get().layers.filter(l => l.kind === 'topic' || l.kind === 'lesson' || l.kind === 'part' || l.kind === 'board');
/** A lesson's practice: new questions for one of its parts, on real pages of the subject's own notebook. Closing it comes back to the lesson. */
export async function toPractice(topic: string, part: string) {
  const api = study();
  const b = api?.home(SUBJECT);
  if (!api) return;
  if (!b) return push({ kind: 'homebook', what: topic, k: 'do:' + part });
  const les = await lessons();
  const [make, l] = await Promise.all([les.practice(topic), les.load(topic)]);
  const qs = await make(part), p = l.parts.find(x => x.id === part);
  const at = api.practise(b, topicName(topic), SUBJECT, les.key(l.id, part), () => qs, l.pack ? p?.t : undefined);
  if (at >= 0) openBook(b.id, null, at, back());
}
/** The name of a topic, without the id of the lesson when there is more than one. */
export const topicName = (what: string) => what.split('#')[0];
/** The subject's own notebook, or first the question which one that is. */
export function toNotebook(topic: string, k?: Kind) {
  const b = study()?.home(SUBJECT);
  if (b) enter(b, topic, k);
  else push({ kind: 'homebook', what: topic, k });
}

export function HomeBook({ l }: { l: Layer }) {
  const d = useData();
  const api = study();
  const [size, setSize] = useState(80);
  if (!api) return null;
  const list = d.books.filter(b => !b.rough && b.meta.sub === SUBJECT).sort((a, b) => (b.used ?? 0) - (a.used ?? 0));
  const use = (b: Book) => {
    api.setHome(b, SUBJECT);
    changed();
    pop();
    if (l.k?.startsWith('do:')) void toPractice(l.what ?? '', l.k.slice(3));
    else enter(b, l.what ?? '', l.k as Kind | undefined);
  };
  return (
    <Sheet title={`Your ${SUBJECT} notebook`}>
      <p className="sh-sheet-text">School keeps your notes, practice and exercises in one notebook, in the order you do them. Choose it once.</p>
      {list.length > 0 && (
        <div className="sh-list sh-homelist">
          {list.map(b => (
            <button key={b.id} className="sh-listrow" onClick={() => use(b)}>
              <span>{b.title}</span>
              <small>{api.used(b)} of {api.room(b)} pages</small>
            </button>
          ))}
        </div>
      )}
      <h3 className="sh-h">{list.length ? 'Or a new one' : 'A new notebook'}</h3>
      <Chips label="Size" items={api.SIZES.map(x => ({ id: String(x), name: `${x} leaves` }))} value={String(size)} onPick={v => setSize(+v)} wrap />
      <button className="sh-cta" onClick={() => use(createBook({ title: SUBJECT, cover: 'forest', sub: SUBJECT, cls: (d as unknown as { cls?: string }).cls ?? '', paper: 'ruled', leaves: size }))}>
        Make it
      </button>
    </Sheet>
  );
}

const KINDS: { k: Kind; t: string; d: string; icon: IconName }[] = [
  { k: 'n', t: 'Notes', d: 'Write down what you are learning', icon: 'page' },
  { k: 'p', t: 'Practice', d: 'Try something out for yourself', icon: 'pen' },
  { k: 'e', t: 'Exercise', d: 'Solve questions and have them marked', icon: 'exercise' },
];

export function Topic({ name }: { name: string }) {
  useData();
  const api = study();
  const b = api?.home(SUBJECT);
  const done = b && api ? api.history(b, name) : [];
  return (
    <Panel title={name} id="sh-topic-title">
      <div className="sh-topicpage">
        <LessonCards topic={name} />
        {KINDS.map(x => {
          const n = done.filter(e => e.k === x.k).length;
          return (
            <button key={x.k} className="sh-plusitem sh-kind" onClick={() => toNotebook(name, x.k)}>
              <span className="sh-plusic soft">
                <Icon name={x.icon} size={22} />
              </span>
              <span>
                <b>{x.t}</b>
                <small>{n ? 'Carry on where you left' : x.d}</small>
              </span>
            </button>
          );
        })}
        {b && done.length > 0 && (
          <section>
            <h3 className="sh-h">What you have done</h3>
            <div className="sh-list">
              {done.map(e => (
                <button key={e.k + e.i} className="sh-listrow" onClick={() => bookById(b.id) && enter(b, name, undefined, e.i)}>
                  <span>{e.name}</span>
                  <small>{[e.where, e.stands].filter(Boolean).join(' · ')}</small>
                </button>
              ))}
            </div>
          </section>
        )}
        <p className="sh-note">{b ? `Everything here is kept in “${b.title}”.` : ''}</p>
      </div>
    </Panel>
  );
}

export function SizeSheet({ id }: { id: number }) {
  useData();
  const b = bookById(id);
  const api = study();
  if (!b || !api) return null;
  const has = b.leaves || 40;
  const sizes = [...new Set([...api.SIZES.filter(s => 2 * s >= b.pages.length), has])].sort((x, y) => x - y);
  const give = (n: number) => {
    b.leaves = n;
    changed();
  };
  return (
    <Sheet title="Size of the notebook">
      <p className="sh-sheet-text">{api.used(b)} of {api.room(b)} pages used. A leaf is two pages.</p>
      <Chips label="Size" items={sizes.map(x => ({ id: String(x), name: `${x} leaves` }))} value={String(has)} onPick={v => give(+v)} wrap />
      <div className="sh-two">
        <button className="sh-ghost" disabled={has + 20 > 500} onClick={() => give(has + 20)}>Add 20 leaves</button>
        <button className="sh-cta" onClick={pop}>Done</button>
      </div>
    </Sheet>
  );
}

/** Contents of a notebook, from its hold menu: the notebook opens with the list over it. */
export function openContents(id: number) {
  study()?.look('contents');
  set({ layers: [] });
  openBook(id);
}
