/* School: the usual SS1 to SS3 mathematics topics by term. Tick a topic when it is done; touch its name for its
   notes, practice and exercise (Topic.tsx); "Notebook" opens the subject's own notebook where he left it. Classroom: the tutor and classes,
   which come in later updates. */
import { useEffect, useState } from 'react';
import { CLASSES, changed, useData } from './data';
import { openBook } from './Fly';
import { BASICS, Lessons } from './Board';
import { useLesson, useTopics } from './Lesson';
import { Icon } from './icons';
import { data, exer, lessons } from './legacy';
import { push } from './state';
import { toNotebook } from './Topic';
import { Chips } from './ui';

type Term = [string, string[]];
export const TOPICS: Record<string, Term[]> = {
  SS1: [
    ['First term', ['Number bases', 'Modular arithmetic', 'Indices', 'Logarithms', 'Sets', 'Simple equations and variation']],
    ['Second term', ['Quadratic equations', 'Logical reasoning', 'Construction', 'Proofs of simple theorems']],
    ['Third term', ['Trigonometric ratios', 'Mensuration: lengths and areas', 'Statistics: presenting data', 'Probability']],
  ],
  SS2: [
    ['First term', ['Approximation and errors', 'Sequences and series', 'Quadratic equations', 'Simultaneous equations']],
    ['Second term', ['Linear inequalities', 'Logic', 'Circle geometry', 'Bearings and distances']],
    ['Third term', ['Sine and cosine rules', 'Mean, median and mode', 'Measures of spread', 'Probability']],
  ],
  SS3: [
    ['First term', ['Surds', 'Matrices and determinants', 'Coordinate geometry of a straight line']],
    ['Second term', ['Differentiation', 'Integration', 'Longitude and latitude', 'Surface areas and volumes']],
    ['Third term', ['WAEC revision: algebra', 'WAEC revision: geometry and trigonometry', 'WAEC revision: statistics']],
  ],
};

interface SchoolData {
  topics?: Record<string, number>;
  cls?: string;
}
const school = () => data() as unknown as SchoolData;

export function School() {
  useData();
  const [cls, setCls] = useState(school().cls ?? 'SS1');
  const done = school().topics ?? {};
  const all = TOPICS[cls].flatMap(([, t]) => t).length;
  const count = TOPICS[cls].flatMap(([term, t]) => t.map(x => `${cls}|${term}|${x}`)).filter(k => done[k]).length;
  const tick = (k: string) => {
    const s = school();
    s.topics = { ...(s.topics ?? {}) };
    if (s.topics[k]) delete s.topics[k];
    else s.topics[k] = Date.now();
    changed();
  };
  const pick = (c: string) => {
    setCls(c);
    school().cls = c;
    changed();
  };
  return (
    <main className="sh-view sh-school" aria-label="School">
      <h1 className="sh-title">School</h1>
      <p className="sh-ask">Mathematics, term by term.</p>
      <Chips label="Class" items={CLASSES.map(c => ({ id: c, name: c }))} value={cls} onPick={pick} />
      <div className="sh-progress">
        <svg width="46" height="46" viewBox="0 0 48 48" role="img" aria-label={`${count} of ${all} topics done`}>
          <circle cx="24" cy="24" r="20" fill="none" stroke="var(--chipbg)" strokeWidth="5" />
          <circle cx="24" cy="24" r="20" fill="none" stroke="var(--forest)" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(126 * count) / all} 126`} transform="rotate(-90 24 24)" />
        </svg>
        <span>
          <b>{count} of {all} topics done</b>
          <small>Tick a topic when your class has finished it.</small>
        </span>
        <button className="sh-pill" onClick={() => toNotebook('')}>
          Notebook
        </button>
      </div>
      <Exercises />
      <Basics />
      {TOPICS[cls].map(([term, list]) => (
        <section key={term}>
          <h3 className="sh-h">{term}</h3>
          <div className="sh-group">
            {list.map(t => {
              const k = `${cls}|${term}|${t}`;
              return (
                <div key={k} className={'sh-topic' + (done[k] ? ' done' : '')}>
                  <button className="sh-tick" role="checkbox" aria-checked={!!done[k]} aria-label={`${t} done`} onClick={() => tick(k)}>
                    {done[k] ? <Icon name="check" size={16} width={2.6} /> : null}
                  </button>
                  <button className="sh-topicgo" onClick={() => push({ kind: 'topic', what: t })}>
                    {t}
                    <Icon name="chevron" size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <Others />
      <p className="sh-note">The topics follow the usual senior secondary scheme; your school’s order may be a little different.</p>
    </main>
  );
}

/** Lessons on topics that stand nowhere in the list above. Opening School is also when newer printings of the lessons are looked for. */
function Others() {
  const turn = useTopics();
  const [list, setList] = useState<string[]>([]);
  useEffect(() => { lessons().then(a => a.topics.look()).catch(() => undefined); }, []);
  useEffect(() => {
    let on = true;
    lessons().then(a => a.topics.others()).then(l => on && setList(l)).catch(() => undefined);
    return () => { on = false; };
  }, [turn]);
  if (!list.length) return null;
  return (
    <section>
      <h3 className="sh-h">More topics</h3>
      <div className="sh-group">
        {list.map(t => (
          <div key={t} className="sh-topic">
            <button className="sh-topicgo sh-basicgo" onClick={() => push({ kind: 'topic', what: t })}><span>{t}</span><Icon name="chevron" size={15} /></button>
          </div>
        ))}
      </div>
    </section>
  );
}

/** What every topic leans on: signs, brackets, fractions and their like, each a short part to read, watch and practise. */
function Basics() {
  const got = useLesson(BASICS);
  if (!got || got === 'no') return null;
  return (
    <section>
      <h3 className="sh-h">{BASICS}</h3>
      <div className="sh-group">
        <div className="sh-topic">
          <button className="sh-topicgo sh-basicgo" onClick={() => push({ kind: 'lesson', what: BASICS })}>
            <span>Things you must remember<small>{got.l.parts.map(p => p.t).join(', ')}</small></span>
            <Icon name="chevron" size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}

/** The sets of questions in his notebooks, newest first, with how each stands. */
function Exercises() {
  const api = exer();
  if (!api) return null;
  const sets = data().books.flatMap(b => Object.entries(b.sets ?? {}).map(([sid, s]) => ({ b, sid, s }))).sort((x, y) => (y.s.made ?? 0) - (x.s.made ?? 0)).slice(0, 12);
  if (!sets.length) return null;
  return (
    <section>
      <h3 className="sh-h">Your exercises</h3>
      <div className="sh-list">
        {sets.map(({ b, sid, s }) => {
          const t = api.tally(b, sid);
          return (
            <button key={b.id + sid} className="sh-listrow" onClick={e => openBook(b.id, e.currentTarget, api.listPages(b, sid)[0])}>
              <span>{s.topic || 'Questions'}</span>
              <small>{s.sub ? `${t.score} of ${t.all} right` : `${t.finished} of ${t.all} done`} · {b.title}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Classroom() {
  return (
    <main className="sh-view sh-classroom" aria-label="Classroom">
      <h1 className="sh-title">Classroom</h1>
      <p className="sh-ask">Amani teaches at the board. Stop it, go back, watch again.</p>
      <Lessons topic="Quadratic equations" note="She says it and writes it with you, word by word. Touch a small question mark, and she explains it again from the basics. Her voice is made by AI, and plays without internet." />
      <Lessons topic={BASICS} note="Short revisions of what every topic leans on." />
      <div className="sh-soon">
        <span className="sh-card-ic gold big">
          <Icon name="chat" size={26} />
        </span>
        <b>Ask Amani</b>
        <p>Stop a lesson and ask about it, in your own words or by voice.</p>
        <small>Coming in a later update</small>
      </div>
    </main>
  );
}
