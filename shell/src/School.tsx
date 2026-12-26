/* School: its subjects, what he is in the middle of and his exercises. A subject's own page lists the usual SS1 to SS3 topics by term: tick a
   topic when it is done; touch its name for its lesson, notes, practice and exercise (Topic.tsx); "Notebook" opens the subject's own notebook
   where he left it. Classroom: the class to go on with, the board she teaches on, and every class there is. */
import { useEffect, useRef, useState } from 'react';
import { CLASSES, changed, useData } from './data';
import { openBook } from './Fly';
import { ART, topicArt } from './art';
import { MadeClasses } from './MakeClass';
import { BASICS, BOARDS, Lessons, boardNow, room } from './Board';
import { kb, readOf, useLesson, useTopics } from './Lesson';
import { Icon } from './icons';
import { data, exer, lessons, type TopicState } from './legacy';
import { push } from './state';
import { inkText } from './ink';
import { TOPICS } from './topics';
import { daySay, fromSay, useBack, useSolved } from './again';
import { toAgain, toNotebook } from './Topic';
import { Panel, Ring, Row, Seg } from './ui';

interface SchoolData {
  topics?: Record<string, number>;
  cls?: string;
}
const school = () => data() as unknown as SchoolData;

export function School() {
  useData();
  return (
    <main className="sh-view sh-school" aria-label="School">
      <div className="sh-top">
        <span>Science department</span>
        <button className="sh-round" aria-label="Lessons on this phone" onClick={() => push({ kind: 'packs' })}><Icon name="down" size={20} width={1.9} /></button>
      </div>
      <h1 className="sh-title">School</h1>
      <button className="sh-mathtile" onClick={() => push({ kind: 'subject' })}>
        <img src={ART('maths')} alt="" />
        <span><b>Mathematics</b><small>SS1, SS2 and SS3</small></span>
      </button>
      <CameBack />
      <GoOn />
      <section>
        <div className="sh-hd"><h2>Test yourself</h2></div>
        <div className="sh-group">
          <Row className="sh-examgo" pic={ART('dice')} title="A test against the clock" sub="Questions from your topics, marked when you hand in" onClick={() => push({ kind: 'exam' })} />
        </div>
      </section>
      <Exercises />
      <section>
        <div className="sh-hd"><h2>Coming next</h2></div>
        <div className="sh-tri">
          {([['English', 'english'], ['Physics', 'physics'], ['Chemistry', 'chemistry']] as const).map(([t, p]) => (
            <div key={t}><img src={ART(p)} alt="" /><b>{t}</b><small>Not yet</small></div>
          ))}
        </div>
      </section>
    </main>
  );
}

/** Questions he got wrong some days ago, back with other numbers. Nothing is shown before there is one. */
function CameBack() {
  const st = useBack();
  if (!st || (!st.now && !st.open && !st.later)) return null;
  const go = st.open || st.now > 0;
  return (
    <section>
      <div className="sh-hd"><h2>Coming back</h2></div>
      <div className="sh-group">
        {go ? <Row className="sh-back" pic={ART('sequence')} title={st.open ? 'Go on with the ones that came back' : `${st.now} question${st.now === 1 ? '' : 's'} came back`} sub={st.topics.length ? `From ${fromSay(st.topics)}, with new numbers` : 'You met them some days ago'} onClick={() => void toAgain()} />
          : <p className="sh-note sh-backnote">{st.later === 1 ? 'One question comes' : `${st.later} questions come`} back, the first {daySay(st.next)}. That is how they stay with you.</p>}
      </div>
    </section>
  );
}

/** The lessons he has begun, the last one read first; before that, a topic to begin with. */
function GoOn() {
  const turn = useTopics();
  const d = useData();
  const read = JSON.stringify((d as unknown as { les?: unknown }).les ?? {});
  const [list, setList] = useState<{ topic: string; n: number; of: number; at: number }[] | null>(null);
  useEffect(() => {
    let on = true;
    (async () => {
      const api = await lessons(), packs = await api.topics.all().catch(() => []);
      const all = [{ id: 'quad', topic: 'Quadratic equations' }, { id: 'basic', topic: BASICS }, ...packs], out = [];
      for (const x of all) {
        const r = Object.values(readOf(x.id));
        if (!r.length) continue;
        const l = await api.load(x.topic).catch(() => null);
        if (l) out.push({ topic: x.topic, n: Math.min(r.length, l.parts.length), of: l.parts.length, at: Math.max(...r) });
      }
      if (on) setList(out.sort((a, b) => b.at - a.at).slice(0, 3));
    })().catch(() => on && setList([]));
    return () => { on = false; };
  }, [turn, read]);
  if (!list) return null;
  return (
    <section>
      <div className="sh-hd"><h2>{list.length ? 'Go on' : 'Begin here'}</h2></div>
      <div className="sh-group">
        {list.map(x => <Row key={x.topic} pic={topicArt(x.topic)} title={x.topic} sub={x.n >= x.of ? `All ${x.of} parts read` : `${x.n} of ${x.of} parts read`} onClick={() => push(x.topic === BASICS ? { kind: 'lesson', what: BASICS } : { kind: 'topic', what: x.topic })} />)}
        {!list.length && <Row pic={topicArt('Quadratic equations')} title="Quadratic equations" sub="A lesson, and classes with Amani" onClick={() => push({ kind: 'topic', what: 'Quadratic equations' })} />}
      </div>
    </section>
  );
}

/** Mathematics: the topics of a class, term by term. */
export function Subject() {
  useData();
  const cls = TOPICS[school().cls ?? ''] ? school().cls! : 'SS1';
  const st = useStates(cls);
  const [msg, setMsg] = useState('');
  const done = school().topics ?? {};
  const all = TOPICS[cls].flatMap(([, t]) => t).length;
  const so = useSolved(TOPICS[cls].flatMap(([, t]) => t));
  const count = TOPICS[cls].flatMap(([term, t]) => t.map(x => `${cls}|${term}|${x}`)).filter(k => done[k] || so[k.split('|')[2]]?.all).length;
  const tick = (k: string) => {
    if (so[k.split('|')[2]]?.all && !done[k]) return setMsg('You finished this topic by solving it. That tick stays.');
    const s = school();
    s.topics = { ...(s.topics ?? {}) };
    if (s.topics[k]) delete s.topics[k];
    else s.topics[k] = Date.now();
    changed();
  };
  return (
    <Panel title="Mathematics" id="sh-subject-title" hero={ART('maths')} foot>
      <Seg label="Class" items={CLASSES.map(c => ({ id: c, name: c }))} value={cls} onPick={c => { school().cls = c; changed(); }} />
      <div className="sh-progress">
        <span>
          <b>{count} of {all} topics done</b>
          <small>Solve its parts, or tick it yourself</small>
        </span>
        <button className="sh-pill" onClick={() => toNotebook('')}>Notebook</button>
      </div>
      <GetAll cls={cls} st={st} say={setMsg} />
      {msg && <p className="sh-note" role="status">{msg}</p>}
      <Basics />
      {TOPICS[cls].map(([term, list]) => (
        <section key={term}>
          <div className="sh-hd"><h2>{term}</h2><span>{list.length} topics</span></div>
          <div className="sh-group">
            {list.map(t => {
              const k = `${cls}|${term}|${t}`, s = so[t], ok = !!done[k] || !!s?.all, under = s?.all ? 'Solved' : s?.done ? `${s.done} of ${s.of} parts solved` : st[t]?.exams.join(', ');
              return (
                <div key={k} className={'sh-topic' + (ok ? ' done' : '')}>
                  <button className="sh-topicgo" onClick={() => push({ kind: 'topic', what: t })}>
                    <img src={topicArt(t)} alt="" loading="lazy" />
 <span>{t}{under && <small>{under}</small>}</span>
                  </button>
                  {st[t] && !st[t].here && st[t].get.length > 0 && !ok ? <GetOne t={t} s={st[t]} say={setMsg} /> : <button className="sh-tick" role="checkbox" aria-checked={ok} aria-label={`${t} done`} onClick={() => tick(k)}>
                    <Icon name="check" size={18} width={2.4} />
                  </button>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <Others />
      <p className="sh-note">The topics follow the usual senior secondary scheme; your school’s order may be a little different.</p>
    </Panel>
  );
}

/** Which lessons of a class are on this phone, and which can be had. */
function useStates(cls: string): Record<string, TopicState> {
  const turn = useTopics();
  const [st, setSt] = useState<Record<string, TopicState>>({});
  useEffect(() => {
    let on = true;
    lessons().then(a => a.topics.states([...new Set(TOPICS[cls].flatMap(([, l]) => l))])).then(x => on && setSt(x)).catch(() => undefined);
    return () => { on = false; };
  }, [cls, turn]);
  return st;
}
/** Beside a topic whose lesson is not here yet: one touch fetches it. The tick takes this place when it has come. */
function GetOne({ t, s, say }: { t: string; s: TopicState; say: (m: string) => void }) {
  const go = async () => { const e = await (await lessons()).topics.getAll(s.get); say(e); };
  return (
    <button className={'sh-get' + (s.busy ? ' busy' : '')} disabled={s.busy && !s.off} aria-label={s.busy && !s.off ? `Getting ${t}, ${Math.round(s.share * 100)} percent` : `Download ${t}, ${kb(s.bytes)}`} onClick={() => void go()}>
      {s.busy ? <Ring share={s.share}><Icon name="down" size={18} width={1.9} /></Ring> : <Icon name="down" size={20} width={1.9} />}
    </button>
  );
}
/** Every lesson of the class at once. */
function GetAll({ cls, st, say }: { cls: string; st: Record<string, TopicState>; say: (m: string) => void }) {
  const l = Object.values(st).filter(x => x.get.length), ids = [...new Set(l.flatMap(x => x.get))], first = useRef(0);
  const busy = ids.length > 0 && l.every(x => x.busy), off = l.some(x => x.off);
  if (!busy || first.current < ids.length) first.current = ids.length;
  if (ids.length < 2 && !busy) return null;
  const go = async () => { say(''); const e = await (await lessons()).topics.getAll(ids); say(e || `The lessons of ${cls} are on your phone.`); };
  const n = first.current, share = n ? (n - ids.length + l.reduce((x, y) => x + y.share, 0)) / n : 0;
  return (
    <button className="sh-row sh-getall" disabled={busy && !off} onClick={() => void go()}>
      <span className="sh-row-text">
        <b>{busy ? `Getting them: ${n - ids.length} of ${n}` : `Download all of ${cls}`}</b>
        <small>{busy ? (off ? 'Waiting for internet. It goes on by itself.' : 'You can go on using the app, or leave it') : `${ids.length} lessons, ${kb(l.reduce((x, y) => x + y.bytes, 0))}. They then open without internet.`}</small>
      </span>
      {busy ? <Ring share={share}><em>{Math.round(share * 100)}</em></Ring> : <span className="sh-round"><Icon name="down" size={20} width={1.9} /></span>}
    </button>
  );
}

/** Lessons on topics that stand nowhere in the list above. Opening it is also when newer printings of the lessons are looked for. */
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
      <div className="sh-hd"><h2>More topics</h2></div>
      <div className="sh-group">
        {list.map(t => <Row key={t} className="sh-topicgo" pic={topicArt(t)} title={t} onClick={() => push({ kind: 'topic', what: t })} />)}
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
      <div className="sh-hd"><h2>{BASICS}</h2></div>
      <div className="sh-group">
        <Row className="sh-topicgo sh-basicgo" pic={topicArt(BASICS)} title="Things you must remember" sub="Signs, brackets, factors, fractions, roots" onClick={() => push({ kind: 'lesson', what: BASICS })} />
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
      <div className="sh-hd"><h2>Your exercises</h2></div>
      <div className="sh-group">
        {sets.map(({ b, sid, s }) => {
          const t = api.tally(b, sid);
          return (
            <button key={b.id + sid} className="sh-row sh-listrow" onClick={e => openBook(b.id, e.currentTarget, api.listPages(b, sid)[0])}>
              <span className="sh-row-text"><b>{s.topic || 'Questions'}</b><small>{b.title}</small></span>
              <small className="sh-end">{s.sub ? `${t.score} of ${t.all} right` : `${t.finished} of ${t.all} done`}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Which board she teaches on: small boards to choose from in Settings, words on the Classroom's own page. */
export function BoardPick({ big }: { big?: boolean }) {
  useData();
  const now = boardNow(), put = (board: string) => { room().board = board; changed(); };
  if (!big) return <Seg label="Teach me on" items={BOARDS} value={now} onPick={put} />;
  return (
    <div className="sh-boards" role="radiogroup" aria-label="Teach me on">
      {BOARDS.map(b => (
        <button key={b.id} role="radio" aria-checked={b.id === now} onClick={() => put(b.id)}>
          <span className={'sh-boardmini ' + b.id} aria-hidden="true">{inkText('x² + 5x')}</span>
          {b.name}
        </button>
      ))}
    </div>
  );
}

export function Classroom() {
  return (
    <main className="sh-view sh-classroom" aria-label="Classroom">
      <div className="sh-top"><span>Amani teaches</span></div>
      <h1 className="sh-title">Classroom</h1>
      <Lessons topic="Quadratic equations" first>
        <div className="sh-op bare"><b>Teach me on</b><BoardPick /></div>
        <MadeClasses />
      </Lessons>
      <Lessons topic={BASICS} />
      <p className="sh-note">She says it and writes it with you, word by word. Touch a small question mark, and she explains it again from the basics. Her voice is made by AI, and plays without internet.</p>
    </main>
  );
}
