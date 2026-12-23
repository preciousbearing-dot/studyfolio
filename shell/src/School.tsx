/* School: the usual SS1 to SS3 mathematics topics by term. Tick a topic when it is done; "Write" opens the class's
   Mathematics notebook on a fresh page (the notebook is made the first time). Classroom: the tutor and classes,
   which come in later updates. */
import { useState } from 'react';
import { CLASSES, bookById, changed, createBook, lastUsed, useData } from './data';
import { openBook } from './Fly';
import { Icon } from './icons';
import { data, exer, newPage, todayText } from './legacy';
import { set } from './state';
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

/** Opens the class's Mathematics notebook on a fresh page. */
function write(cls: string, el: Element) {
  const d = data();
  let b = d.books.find(x => !x.rough && x.meta.sub === 'Mathematics' && x.meta.cls === cls);
  if (!b) b = createBook({ title: 'Mathematics', cover: 'forest', sub: 'Mathematics', cls, paper: 'ruled' });
  if (lastUsed(b)) {
    b.pages.push(newPage());
    b.dates.push(todayText());
    changed();
  }
  if (bookById(b.id)) openBook(b.id, el, b.pages.length - 1);
}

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
        <button className="sh-pill" onClick={e => write(cls, e.currentTarget)}>
          Write
        </button>
      </div>
      <Exercises />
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
                  <span>{t}</span>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <p className="sh-note">The topics follow the usual senior secondary scheme; your school’s order may be a little different.</p>
    </main>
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
      <p className="sh-ask">Your tutor and your classes.</p>
      <div className="sh-soon">
        <span className="sh-card-ic gold big">
          <Icon name="chat" size={26} />
        </span>
        <b>Ask the tutor</b>
        <p>Type or snap a question and get a hint first, then the working, step by step. It will always ask before it uses the internet.</p>
        <small>Coming in a later update</small>
      </div>
      <div className="sh-soon">
        <span className="sh-card-ic green big">
          <Icon name="classroom" size={26} />
        </span>
        <b>Join a class</b>
        <p>Your teacher shares a code; homework and notes arrive here, and your notebooks stay yours.</p>
        <small>Coming in a later update</small>
      </div>
      <button className="sh-linkrow" onClick={() => set({ view: 'school' })}>
        <Icon name="school" size={20} width={1.9} />
        <span>Meanwhile, see this term’s topics in School</span>
        <Icon name="chevron" size={16} />
      </button>
    </main>
  );
}
