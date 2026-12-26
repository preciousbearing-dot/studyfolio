/* A topic of School (0.22.0): its Notes, Practice and Exercise open the subject's own notebook at the right page, and
   closing the notebook comes back here. What he has done on it so far is listed under them. */
import { useState } from 'react';
import { bookById, changed, createBook, useData } from './data';
import { openBook } from './Fly';
import { topicArt, topicSay } from './art';
import { Watch, room } from './Board';
import { LessonCards, Needs, useLesson } from './Lesson';
import { solvedOf } from './again';
import { data, examroom, exer, lessons, study, type Book } from './legacy';
import { get, pop, push, type Layer } from './state';
import { Chips, Panel, Row, Sheet } from './ui';

export type Kind = 'n' | 'p' | 'e';
const SUBJECT = 'Mathematics';

/** Straight to the page, without the notebook's flight: it is quick to take a note and come back. */
function enter(b: Book, topic: string, k?: Kind, pg?: number) {
  const api = study();
  if (!api) return;
  const at = api.enter(b, topic, k, SUBJECT);
  openBook(b.id, null, pg ?? at, get().layers.filter(l => l.kind === 'subject' || l.kind === 'topic'));
}
const back = () => get().layers.filter(l => l.kind === 'subject' || l.kind === 'topic' || l.kind === 'lesson' || l.kind === 'part' || l.kind === 'board' || l.kind === 'exam');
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
/** The questions that have come back, as an exercise in the subject's own notebook; one he has not handed in is opened again. */
export async function toAgain() {
  const api = study(), les = (await lessons()).again, st = await les.state();
  if (st.open && bookById(st.open.id)) return openBook(st.open.id, null, exer()?.listPages(bookById(st.open.id)!, st.open.sid)[0], back());
  const b = api?.home(SUBJECT);
  if (!api || !st.now) return;
  if (!b) return push({ kind: 'homebook', what: '', k: 'again' });
  const qs = await les.questions(), at = qs.length ? api.practise(b, les.TITLE, SUBJECT, les.KEY, () => qs) : -1;
  if (at >= 0) openBook(b.id, null, at, back());
}
/** A test, made of the topics on this phone and put into the subject's own notebook. What he chose is kept for the next one. */
export interface Paper { cls: string; exam: string; size: string; calc: boolean }
export const paper = (): Paper => ({ cls: '', exam: '', size: 'short', calc: false, ...(data() as unknown as { exam?: Partial<Paper> }).exam });
export async function beginExam(): Promise<string> {
  const api = study(), room0 = await examroom(), was = room0.open(), b = api?.home(SUBJECT);
  if (was && bookById(was.id)) { openBook(was.id, null, exer()?.listPages(bookById(was.id)!, was.sid)[0], back()); return ''; }
  if (!api) return '';
  if (!b) { push({ kind: 'homebook', what: '', k: 'exam' }); return ''; }
  const o = paper(), { qs, mins } = await room0.make(o);
  if (!qs.length) return 'There is no question for this yet. Download a topic, or choose another exam.';
  const at = api.practise(b, ['Test', [o.exam, o.cls].filter(Boolean).join(', ')].filter(Boolean).join(': '), SUBJECT, room0.KEY, () => qs, undefined, { mins, calc: o.calc, name: o.exam });
  if (at >= 0) openBook(b.id, null, at, back());
  return '';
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
    if (l.k === 'again') void toAgain();
    else if (l.k === 'exam') void beginExam();
    else if (l.k?.startsWith('do:')) void toPractice(l.what ?? '', l.k.slice(3));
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

const KINDS: { k: Kind; t: string; d: string }[] = [
  { k: 'p', t: 'Practice', d: 'Try something out for yourself' },
  { k: 'e', t: 'Exercise', d: 'Solve questions and have them marked' },
  { k: 'n', t: 'My notes', d: 'Write down what you are learning' },
];

export function Topic({ name }: { name: string }) {
  useData();
  const api = study();
  const got = useLesson(name, true);
  const b = api?.home(SUBJECT);
  const done = b && api ? api.history(b, name) : [];
  /* her classes on it: the first one he has not seen */
  const les = got && got !== 'no' ? got : null;
  const taught = les ? les.l.parts.filter(p => les.api.board(les.l.id, p.id)) : [];
  const next = taught.find(p => !room().seen?.[les!.api.key(les!.l.id, p.id)]) ?? taught[0];
  const so = les ? solvedOf(les.api, les.l) : null;
  return (
    <Panel title={name} id="sh-topic-title" hero={topicArt(name)}>
      <div className="sh-topicpage">
        <p className="sh-stand">{topicSay(name)}</p>
        {next && <Watch topic={name} id={next.id} title="Class with Amani" sub={`${taught.length} classes, with her voice`} />}
        {so && so.of > 0 && (
          <div className="sh-progress sh-solved">
            <span>
              <b>{so.all ? 'Solved. This topic is yours' : `${so.done} of ${so.of} parts solved`}</b>
              <span className="sh-hbar"><i style={{ width: `${so.all ? 100 : (100 * so.done) / so.of}%` }} /></span>
              <small>{so.all ? 'You can go back to any part whenever you like.' : 'Practise a part. With two of every three questions right the first time, it is solved.'}</small>
            </span>
          </div>
        )}
        <div className="sh-group">
          <LessonCards topic={name} />
          {KINDS.map(x => {
            const n = done.filter(e => e.k === x.k).length;
            return <Row key={x.k} className="sh-kind" title={x.t} sub={n ? 'Carry on where you left' : x.d} onClick={() => toNotebook(name, x.k)} />;
          })}
        </div>
        {les && les.l.needs.length > 0 && <Needs l={les.l} />}
        {b && done.length > 0 && (
          <section>
            <div className="sh-hd"><h2>What you have done</h2></div>
            <div className="sh-group">
              {done.map(e => (
                <button key={e.k + e.i} className="sh-row sh-listrow" onClick={() => bookById(b.id) && enter(b, name, undefined, e.i)}>
                  <span className="sh-row-text"><b>{e.name}</b>{e.where && <small>{e.where}</small>}</span>
                  {e.stands && <small className="sh-end">{e.stands}</small>}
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

