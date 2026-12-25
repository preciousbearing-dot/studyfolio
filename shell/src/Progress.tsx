/* His progress, his collection, the question to sleep on and the Sunday letter: on Home a piece of each, and each on a page of its own.
   Every figure is counted from what he did in the app (days.ts). */
import { useState, type CSSProperties } from 'react';
import { ART, topicArt } from './art';
import { changed, useData } from './data';
import { FULL, METS, SPANS, bars, between, glaze, letter, monday, note, plus, say, scores, type Met } from './days';
import { data } from './legacy';
import { Icon } from './icons';
import { night } from './sleep';
import { pop, push, set } from './state';
import { TOPICS } from './topics';
import { Panel, Seg, Sheet } from './ui';

let metNow: Met = 0;
/** Time, questions or pages, with a bar for each day (or week, or month). A touch on a bar says its figure. */
export function Chart({ sp = 0 }: { sp?: number }) {
  const [m, setM] = useState<Met>(metNow), [pick, setPick] = useState(-1);
  const l = bars(sp, m), max = Math.max(1, ...l.map(b => b.v)), now = sp ? l.length - 1 : (new Date().getDay() + 6) % 7, at = pick >= 0 && pick < l.length ? pick : now;
  return (
    <>
      <div className="sh-tabs sh-mets" role="tablist" aria-label="What is counted">
        {METS.map((n, i) => <button key={n} role="tab" aria-selected={i === m} onClick={() => { metNow = i as Met; setM(metNow); }}>{n}</button>)}
      </div>
      <div className="sh-num" role="status"><strong>{say(l.reduce((a, b) => a + b.v, 0), m)}</strong><span>{note(sp, m)}</span></div>
      <div className="sh-bars" role="group" aria-label={`${METS[m]}, ${SPANS[sp].toLowerCase()}`}>
        {l.map((b, i) => (
          <button key={b.long} aria-pressed={i === at} aria-label={`${b.long}: ${say(b.v, m, true)}`} onClick={() => setPick(i)}>
            <em>{b.v ? say(b.v, m) : ''}</em><i style={{ '--h': b.v / max, '--n': i } as CSSProperties} />
          </button>
        ))}
      </div>
      <div className="sh-days" aria-hidden="true">{l.map(b => <span key={b.lab}>{b.lab}</span>)}</div>
    </>
  );
}

export function ProgressPage() {
  useData();
  const [sp, setSp] = useState('0');
  const mon = monday(new Date()), w = between(mon, plus(mon, 7));
  const l = [...scores().values()].sort((a, b) => b.at - a.at).slice(0, 8);
  const facts: [number, string][] = [[w.p, w.p === 1 ? 'page written' : 'pages written'], [w.q, w.q === 1 ? 'question answered' : 'questions answered'], [w.first, 'right the first time'], [w.classes, w.classes === 1 ? 'class watched' : 'classes watched']];
  return (
    <Panel title="Your progress" id="sh-progress-title">
      <Seg label="How far back" items={SPANS.map((n, i) => ({ id: String(i), name: n }))} value={sp} onPick={setSp} />
      <div style={{ height: 14 }} />
      <Chart key={sp} sp={+sp} />
      <div className="sh-hd"><h2>This week you</h2></div>
      <div className="sh-facts">{facts.map(([n, t]) => <div key={t}><strong>{n}</strong><span>{t}</span></div>)}</div>
      {l.length > 0 && (
        <>
          <div className="sh-hd"><h2>Right the first time</h2></div>
          <div className="sh-group">
            {l.map(s => (
              <button key={s.topic} className="sh-row" onClick={() => push({ kind: 'topic', what: s.topic })}>
                <img src={topicArt(s.topic)} alt="" loading="lazy" />
                <span className="sh-row-text"><b>{s.topic}</b><small>{s.first} of {s.of} question{s.of === 1 ? '' : 's'}</small><span className="sh-hbar"><i style={{ width: `${(100 * s.first) / s.of}%` }} /></span></span>
              </button>
            ))}
          </div>
        </>
      )}
      <p className="sh-note">Time is counted while you write, read or watch, and stops a minute and a half after your last touch. It all stays on this phone.</p>
    </Panel>
  );
}

/* ---------- the collection ---------- */
/** Every topic of School once, without the revisions. */
export const ALL_TOPICS = [...new Set(Object.values(TOPICS).flatMap(t => t.flatMap(([, l]) => l)))].filter(t => !/revision/i.test(t));
function Clay({ t, g }: { t: string; g: number }) {
  return (
    <button className="sh-clay" aria-label={`${t}, ${Math.round(g * 100)} percent coloured`} onClick={() => push({ kind: 'topic', what: t })}>
      <span style={{ '--g': `${g * 100}%` } as CSSProperties}><img src={topicArt(t)} alt="" loading="lazy" />{g > 0 && <img src={topicArt(t)} alt="" loading="lazy" />}</span>
      <b>{t}</b>
    </button>
  );
}
/** On Home: the ones with colour in them first, then the topics of his class. */
export function CollectionRow() {
  const all = scores(), cls = (data() as unknown as { cls?: string }).cls ?? 'SS1';
  const own = (TOPICS[cls] ?? TOPICS.SS1).flatMap(([, l]) => l), l = [...new Set([...ALL_TOPICS.filter(t => glaze(t, all) > 0).sort((a, b) => glaze(b, all) - glaze(a, all)), ...own])].filter(t => !/revision/i.test(t)).slice(0, 8);
  return <div className="sh-shelfline sh-clays">{l.map(t => <Clay key={t} t={t} g={glaze(t, all)} />)}</div>;
}
export function Collection() {
  useData();
  const all = scores(), full = ALL_TOPICS.filter(t => glaze(t, all) >= 1).length;
  return (
    <Panel title="Your collection" id="sh-shelf-title">
      <p className="sh-stand">{full} of {ALL_TOPICS.length} finished. Solving fills the colour in, from the bottom up: {FULL} questions right, and a topic is finished.</p>
      <div className="sh-col">{ALL_TOPICS.map(t => <Clay key={t} t={t} g={glaze(t, all)} />)}</div>
    </Panel>
  );
}

/* ---------- to sleep on ---------- */
interface Slept { sleep?: { key: string; t: string } }
const slept = () => data() as unknown as Slept;
/** Raised figures (2¹⁰⁰) in the letters of the line itself: the serif has only some of these signs of its own. */
const UP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const raised = (t: string) => t.split(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/).map((s, i) => (i % 2 ? <sup key={i}>{[...s].map(c => UP.indexOf(c)).join('')}</sup> : s));
export function SleepOn() {
  const n = night(), g = slept().sleep, mine = g && g.key === n.key ? g.t : '';
  return (
    <section className="sh-sleep">
      <small>{n.answer ? 'Did you sleep on it?' : 'To sleep on'}</small>
      <p>{raised(n.q)}</p>
      {mine && <span className="sh-guess">You wrote: {mine}</span>}
      {n.answer ? <div className="sh-answer">{raised(n.a)}</div> : (
        <>
          <button className="sh-cta" onClick={() => push({ kind: 'guess' })}>{mine ? 'Change my idea' : 'I have an idea'}</button>
          <span>The answer opens at seven in the morning</span>
        </>
      )}
    </section>
  );
}
export function Guess() {
  const n = night(), g = slept().sleep;
  const [t, setT] = useState(g?.key === n.key ? g.t : '');
  const keep = () => { slept().sleep = { key: n.key, t: t.trim().slice(0, 300) }; changed(); pop(); };
  return (
    <Sheet title={raised(n.q)} label={n.q}>
      <textarea className="sh-area" aria-label="Your idea" placeholder="Say it in your own words" rows={4} maxLength={300} value={t} onChange={e => setT(e.target.value)} />
      <button className="sh-cta" disabled={!t.trim()} onClick={keep}>Sleep on it</button>
      <p className="sh-note">Being wrong is fine: having guessed is what makes the answer stay.</p>
    </Sheet>
  );
}

/* ---------- the letter ---------- */
export function LetterPage() {
  const l = letter(), name = (data().name || '').trim().split(/\s+/)[0];
  if (!l) return null;
  return (
    <div className="sh-panel sh-letter" role="dialog" aria-modal="true" aria-labelledby="sh-letter-title">
      <div className="sh-scroll hero">
        <header className="sh-bar"><button className="sh-back" onClick={pop} aria-label="Back"><Icon name="back" size={20} width={2} /></button></header>
        <img src={ART('tour2')} alt="" />
        <article>
          <small>{l.date}</small>
          <h2 id="sh-letter-title">{l.title}</h2>
          <p>Dear {name || 'friend'},</p>
          {l.text.map(t => <p key={t}>{t}</p>)}
          <p className="sgn">Amani</p>
          <button className="sh-cta big" onClick={() => set({ layers: [], view: 'home' })}>Begin the week</button>
        </article>
      </div>
    </div>
  );
}
