/* A class he has made for himself (src/js/maker.js): the card on a part of a downloaded lesson that makes it, follows it while it is being made, and
   afterwards plays it, makes it again or takes it off the phone; and the list of them in the Classroom. */
import { useEffect, useState } from 'react';
import { Watch, room } from './Board';
import { changed, useData } from './data';
import { Icon } from './icons';
import { data, lessons, work, type LessonApi, type LessonData, type MakerApi, type RecordedApi } from './legacy';
import { push } from './state';
import { Ring } from './ui';

/** Is it a part that a class can be made of? (src/js/maker.js asks the same) */
export const isClass = (p: LessonData['parts'][number]): boolean => p.b.length > 2 && p.test === undefined;

interface Made { at: number; secs: number; t: string; topic: string; by: 'model' | 'lesson' | 'amani'; sure: 0 | 1 }
export const madeClasses = (): [string, Made][] => Object.entries((data() as unknown as { classes?: Record<string, Made> }).classes ?? {}).sort((a, b) => b[1].at - a[1].at);
const STEPS: Record<string, string> = { words: 'Writing', voice: 'Recording', listen: 'Pen' };

const mins = (s: number) => `${Math.max(1, Math.round(s / 60))} min`, mb = (b: number) => `${(b / 1e6).toFixed(1)} MB`;
function useRecorded(api: LessonApi): RecordedApi | null {
  const [r, setR] = useState<RecordedApi | null>(null), [, turn] = useState(0);
  useEffect(() => { let on = true, off = () => {}; void api.recorded().then(x => { if (!on) return; setR(x); off = x.on(() => turn(n => n + 1)); }).catch(() => {}); return () => { on = false; off(); }; }, [api]);
  return r;
}
/** The class of a part: the one Amani recorded for everyone when there is one, else the one that can be made for him. */
export function MakeClass(p: { api: LessonApi; topic: string; pack: string; id: string }) {
  useData();
  const r = useRecorded(p.api), key = `${p.pack}/${p.id}`, st = r?.state(key), made = madeClasses().some(([k]) => k === key);
  if (!r) return null;
  if (!st) return <MadeByPhone {...p} />;
  if (st.here) return (
    <>
      <Watch topic={p.topic} id={p.id} title="Watch it with Amani" sub={`A class at the board, ${mins(st.secs)}`} />
      <div className="sh-mkrow"><button className="sh-chip" onClick={() => void r.remove(key)}>Take it off the phone</button></div>
    </>
  );
  const get = () => void r.get([key]).then(ok => { if (ok && !made) push({ kind: 'board', what: p.topic, k: p.id }); });
  return (
    <>
      {made && <Watch topic={p.topic} id={p.id} title="Watch the class you made" sub="Made on this phone" />}
      <section className="sh-making" aria-label="Amani's class">
        <div className="sh-mkhd">{st.busy && <Ring share={st.share} size={54}><em>{Math.round(st.share * 100)}</em></Ring>}<span><h4>{st.busy ? 'Her class is coming' : 'Let Amani teach this part'}</h4><p aria-live="polite">{st.busy ? (st.off ? 'No internet just now. It goes on by itself.' : 'Then it plays without internet.') : `Her recorded class, ${mins(st.secs)} at the board. It is downloaded once, ${mb(st.bytes)}.`}</p></span></div>
        {st.busy ? <div className="sh-mkgo"><button className="sh-chip" onClick={() => r.drop(key)}>Cancel</button></div> : <button className="sh-cta" onClick={get}>{made ? 'Get her recorded class' : 'Get it and watch'}</button>}
        {!st.busy && st.bad && <p className="sh-note" role="status">{st.bad}</p>}
      </section>
    </>
  );
}
function MadeByPhone({ api, topic, pack, id }: { api: LessonApi; topic: string; pack: string; id: string }) {
  useData();
  const [m, setM] = useState<MakerApi | null>(null);
  const [can, setCan] = useState<string | null>(null);
  const [, turn] = useState(0);
  const key = `${pack}/${id}`, made = madeClasses().find(([k]) => k === key)?.[1];
  useEffect(() => {
    let on = true, off = () => {};
    void api.maker().then(async k => { if (!on) return; setM(k); off = k.on(() => turn(x => x + 1)); const c = await k.can(); if (on) setCan(c); }).catch(() => {});
    return () => { on = false; off(); };
  }, [api, key]);
  const st = m?.state(key), job = st?.job;
  if (job) {
    const at = Object.keys(STEPS).indexOf(job.step);
    return (
      <section className="sh-making" aria-label="Your class is being made">
        <h4>Making your class</h4>
        <p aria-live="polite">{job.say}</p>
        <div className="sh-mksteps">{Object.entries(STEPS).map(([k, t], i) => <span key={k} className={i < at ? 'done' : i === at ? 'on' : ''}><i><b style={{ transform: `scaleX(${i < at ? 1 : i === at ? Math.max(0.06, job.share) : 0})` }} /></i>{t}</span>)}</div>
        <small>You can go on reading, solve in your notebook, or leave the app: it goes on. If it is closed, it goes on from here when you open it again.</small>
        <div className="sh-mkgo"><button className="sh-chip" onClick={() => m!.stop()}>Pause</button><button className="sh-chip" onClick={() => m!.drop(key)}>Cancel</button></div>
      </section>
    );
  }
  if (st && st.at >= 0) return (
    <section className="sh-making" aria-label="Your class waits its turn">
      <h4>{st.held === 'stopped' ? 'Paused' : st.held === 'used' ? `It goes on ${when(m!.line().wait)}` : st.held ? 'It goes on by itself' : 'It has its place in the line'}</h4>
      <p aria-live="polite">{st.say || (st.at === 1 ? 'It is next. Amani is still on another class.' : `${st.at} classes are before it.`)}</p>
      <div className="sh-mkgo">
        {(st.held === 'stopped' || st.held === 'busy' || st.held === 'off') && <button className="sh-cta small" onClick={() => void m!.goOn()}>Go on</button>}
        {st.held === 'used' && <button className="sh-chip" onClick={() => void m!.make(pack, id)}>Try now</button>}
        {st.at > 1 && !st.held && <button className="sh-chip" onClick={() => void m!.make(pack, id)}>Make it first</button>}
        <button className="sh-chip" onClick={() => m!.drop(key)}>Cancel</button>
      </div>
    </section>
  );
  if (made) return (
    <>
      <Watch topic={topic} id={id} title="Watch it with Amani" sub={`Your class, ${Math.max(1, Math.round(made.secs / 60))} min`} />
      <div className="sh-mkrow">
        {can !== 'app' && <button className="sh-chip" disabled={can === 'key'} onClick={() => void m?.make(pack, id)}>Make it again</button>}
        <button className="sh-chip" onClick={() => void m?.remove(key)}>Delete the class</button>
      </div>
      {st?.looking && <p className="sh-note" role="status">Listening to every word of it…</p>}
      {st?.unheard && !st.looking && can !== 'app' && <><p className="sh-note">This class is from before every word was checked. {can === '' ? 'Check it first: that uses none of Google\'s free recordings.' : 'With a free Groq key it can be checked, without using any of Google\'s recordings.'}</p>{can === '' && <button className="sh-chip" onClick={() => void m?.check([key])}>Check every word</button>}</>}
      {!!st?.broken && <p className="sh-note">{st.broken === 1 ? 'One sentence of it is' : `${st.broken} sentences of it are`} broken: words are missing or said twice. "Make it again" records the whole class anew, which uses a free recording. Or wait: Amani's own recorded class takes its place when it is there.</p>}
      {st?.msg && <p className="sh-note" role="status">{st.msg}</p>}
    </>
  );
  if (!m || can === null || can === 'app') return null;
  return (
    <section className="sh-making" aria-label="A class with Amani">
      <h4>Let Amani teach this part</h4>
      <p>{can === 'key' ? 'She can teach it at the board, in her own voice. For that she needs your free Google key.' : 'A class at the board in her own voice, made for you now. It takes a few minutes, and then it stays on your phone.'}</p>
      {can === 'key' ? <button className="sh-cta" onClick={() => push({ kind: 'ai' })}>Add a free key</button> : <button className="sh-cta" onClick={() => void m.make(pack, id)}>Make this class</button>}
      {can === 'listener' && <small>With a free Groq key as well, her pen follows her words exactly.</small>}
      {st?.msg && <p className="sh-note" role="status">{st.msg}</p>}
    </section>
  );
}

/** The maker, drawn again whenever something about it changes. */
function useMaker(api: LessonApi): { m: MakerApi | null; can: string | null } {
  useData();
  const [m, setM] = useState<MakerApi | null>(null), [can, setCan] = useState<string | null>(null), [, turn] = useState(0);
  useEffect(() => {
    let on = true, off = () => {};
    void api.maker().then(async k => { if (!on) return; setM(k); off = k.on(() => turn(x => x + 1)); const c = await k.can(); if (on) setCan(c); }).catch(() => {});
    return () => { on = false; off(); };
  }, [api]);
  return { m, can };
}
const when = (t: number) => { const d = new Date(t), h = d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? `at ${h}` : `tomorrow at ${h}`; };

/** On a lesson's page: a class for every part of it, one after another. */
export function AllClasses({ api, l }: { api: LessonApi; l: LessonData }) {
  const r = useRecorded(api);
  if (!r) return null;
  const s = r.pack(l.id), none = !l.parts.some(p => isClass(p) && !r.has(`${l.id}/${p.id}`));
  return (
    <>
      {s.of > 0 && s.left === 0 && <p className="sh-note">{none ? 'Amani has a class here for every part. They play without internet.' : `${s.of === 1 ? 'One recorded class is' : `${s.of} recorded classes are`} on your phone.`}</p>}
      {s.left > 0 && (s.busy ? (
        <section className="sh-making" aria-label="Amani's classes are coming">
          <div className="sh-mkhd"><Ring share={s.share} size={54}><em>{s.of - s.left}</em></Ring><span><h4>{s.of - s.left} of {s.of} classes are here</h4><p aria-live="polite">{s.off ? 'No internet just now. It goes on by itself.' : 'You can go on reading meanwhile.'}</p></span></div>
          <div className="sh-mkgo"><button className="sh-chip" onClick={() => r.drop(l.id)}>Cancel</button></div>
        </section>
      ) : (
        <button className="sh-row sh-getall sh-allcls" onClick={() => void r.all(l.id)}>
          <span className="sh-row-text"><b>{s.left === 1 ? "Get Amani's recorded class" : `Get Amani's ${s.left} recorded classes`}</b><small>{s.bad || `${mb(s.bytes)}, then they play without internet`}</small></span>
          <span className="sh-round"><Icon name="play" size={18} /></span>
        </button>
      ))}
      {!none && <AllMade api={api} l={l} rec={r} />}
    </>
  );
}
function AllMade({ api, l, rec }: { api: LessonApi; l: LessonData; rec: RecordedApi }) {
  const { m, can } = useMaker(api);
  if (!m || can === null || can === 'app') return null;
  const keys = l.parts.filter(isClass).map(p => `${l.id}/${p.id}`).filter(k => !rec.has(k)), some = l.parts.filter(isClass).length > keys.length, st = keys.map(k => m.state(k)), made = madeClasses().filter(([k]) => keys.includes(k)).length, old = st.filter(s => s.broken).length, unheard = keys.filter((_, i) => st[i].unheard), looking = st.some(s => s.looking);
  const good = made - old, wait = st.filter(s => s.at >= 0 || s.job).length, job = st.find(s => s.job)?.job, line = m.line();
  const check = unheard.length > 0 && can === '' && (looking ? <p className="sh-note" role="status">Listening to your classes, {unheard.length} to go…</p> : (
    <button className="sh-row sh-getall sh-checkcls" onClick={() => void m.check(unheard)}>
      <span className="sh-row-text"><b>{unheard.length === 1 ? 'Check the class you made before' : `Check the ${unheard.length} classes you made before`}</b><small>Is every word there, and none said twice? It uses none of Google's free recordings.</small></span>
      <span className="sh-round"><Icon name="play" size={18} /></span>
    </button>
  ));
  if (good === keys.length && !unheard.length) return <p className="sh-note">Amani has a class ready for every part. They play without internet.</p>;
  if (wait) return (
    <section className="sh-making" aria-label="The classes of this topic">
      <div className="sh-mkhd"><Ring share={(good + (job ? line.now?.share ?? 0 : 0)) / keys.length} size={54}><em>{good}</em></Ring><span><h4>{good} of {keys.length} classes are ready</h4><p aria-live="polite">{line.held === 'used' ? `Her free recordings for today are used up. She goes on ${when(line.wait)}.` : line.say || 'Waiting for its turn.'}</p></span></div>
      <div className="sh-mkgo">{line.held && line.held !== 'used' ? <button className="sh-cta small" onClick={() => void m.goOn()}>Go on</button> : !line.held && <button className="sh-chip" onClick={() => m.stop()}>Pause</button>}<button className="sh-chip" onClick={() => keys.forEach(k => m.drop(k))}>Cancel</button></div>
    </section>
  );
  if (good === keys.length) return check || null;
  return (<>{check}
    <button className="sh-row sh-getall sh-allcls" onClick={() => (can === 'key' ? push({ kind: 'ai' }) : void m.all(l.id))}>
      <span className="sh-row-text">
        <b>{good ? `Make the other ${keys.length - good} classes` : some ? `Make the other ${keys.length} classes` : `Make all ${keys.length} classes`}</b>
        <small>{can === 'key' ? 'Amani needs your free Google key for this' : `One after another, in the background. Google gives about ten free recordings a day, so ${keys.length - good > 10 ? 'it takes more than one day' : 'they are soon ready'}.`}</small>
      </span>
      <span className="sh-round"><Icon name="play" size={18} /></span>
    </button></>
  );
}

/** In Settings: the whole line, whatever topic a class is from. */
export function MakerLineCard({ api }: { api: LessonApi }) {
  const { m, can } = useMaker(api);
  if (!m || can === null || can === 'app') return null;
  const l = m.line();
  if (!l.q.length && !l.now) return can === 'key' ? <p className="sh-note">For her classes Amani needs your free Google key: Settings, Amani, AI keys.</p> : null;
  return (
    <section className="sh-making" aria-label="Classes being made">
      <div className="sh-mkhd"><Ring share={l.now?.share ?? 0} size={54}><em>{l.q.length}</em></Ring><span><h4>{l.now ? l.now.t : l.held === 'stopped' ? 'Paused' : 'Waiting'}</h4><p aria-live="polite">{l.held === 'used' ? `Her free recordings for today are used up. She goes on ${when(l.wait)}.` : l.say}</p></span></div>
      <small>{l.q.length === 1 ? 'One class to make' : `${l.q.length} classes to make, one after another`}</small>
      <div className="sh-mkgo">{l.now ? <button className="sh-chip" onClick={() => m.stop()}>Pause</button> : l.held !== 'used' && <button className="sh-cta small" onClick={() => void m.goOn()}>Go on</button>}<button className="sh-chip" onClick={() => { const w = work(); if (w) w.auto().classes = 0; m.clear(); changed(); }}>Cancel all</button></div>
    </section>
  );
}

/** In the Classroom: the classes that are on this phone. */
export function MadeClasses() {
  useData();
  const l = madeClasses(), r = room();
  const [api, setApi] = useState<LessonApi | null>(null);
  useEffect(() => { if (l.length) void lessons().then(setApi); }, [l.length]);
  return (
    <section>
      <div className="sh-hd"><h2 className="sh-roomhead">Your classes</h2>{l.length > 0 && <span>{l.length === 1 ? '1 class' : `${l.length} classes`}</span>}</div>
      {!l.length && <p className="sh-note">Open any lesson in School and let Amani teach it. Her class then stands here and plays without internet.</p>}
      {l.length > 0 && (
        <ol className="sh-group sh-parts">
          {l.map(([k, c]) => {
            const [pack, part] = k.split('/'), name = api?.key(pack, part) ?? '', seen = !!r.seen?.[name];
            return (
              <li key={k}>
                <button className={'sh-part' + (seen ? ' done' : '')} onClick={() => push({ kind: 'board', what: `${c.topic}#${pack}`, k: part })}>
                  <span><b>{c.t}</b><small>{c.topic}{seen ? ', watched' : ''}</small></span>
                  <em>{Math.max(1, Math.round(c.secs / 60))} min</em><Icon name="play" size={16} />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
