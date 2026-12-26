/* A class he has made for himself (src/js/maker.js): the card on a part of a downloaded lesson that makes it, follows it while it is being made, and
   afterwards plays it, makes it again or takes it off the phone; and the list of them in the Classroom. */
import { useEffect, useState } from 'react';
import { Watch, room } from './Board';
import { useData } from './data';
import { Icon } from './icons';
import { data, lessons, type LessonApi, type MakerApi } from './legacy';
import { push } from './state';

interface Made { at: number; secs: number; t: string; topic: string; by: 'model' | 'lesson'; sure: 0 | 1 }
export const madeClasses = (): [string, Made][] => Object.entries((data() as unknown as { classes?: Record<string, Made> }).classes ?? {}).sort((a, b) => b[1].at - a[1].at);
const STEPS: Record<string, string> = { words: 'Writing', voice: 'Recording', listen: 'Pen' };

export function MakeClass({ api, topic, pack, id }: { api: LessonApi; topic: string; pack: string; id: string }) {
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
        <small>You can go on reading, or solve in your notebook. Keep the app open until it is ready.</small>
        <button className="sh-chip" onClick={() => m!.stop()}>Stop</button>
      </section>
    );
  }
  if (made) return (
    <>
      <Watch topic={topic} id={id} title="Watch it with Amani" sub={`Your class, ${Math.max(1, Math.round(made.secs / 60))} min`} />
      <div className="sh-mkrow">
        {can !== 'app' && <button className="sh-chip" disabled={!!st?.busy || can === 'key'} onClick={() => void m?.make(pack, id)}>Make it again</button>}
        <button className="sh-chip" onClick={() => void m?.remove(key)}>Delete the class</button>
      </div>
      {st?.msg && <p className="sh-note" role="status">{st.msg}</p>}
    </>
  );
  if (!m || can === null || can === 'app') return null;
  return (
    <section className="sh-making" aria-label="A class with Amani">
      <h4>Let Amani teach this part</h4>
      <p>{can === 'key' ? 'She can teach it at the board, in her own voice. For that she needs your free Google key.' : 'A class at the board in her own voice, made for you now. It takes a few minutes, and then it stays on your phone.'}</p>
      {can === 'key' ? <button className="sh-cta" onClick={() => push({ kind: 'ai' })}>Add a free key</button> : <button className="sh-cta" disabled={!!st?.busy} onClick={() => void m.make(pack, id)}>{st?.busy ? 'Another class is being made' : 'Make this class'}</button>}
      {can === 'listener' && <small>With a free Groq key as well, her pen follows her words exactly.</small>}
      {st?.msg && <p className="sh-note" role="status">{st.msg}</p>}
    </section>
  );
}

/** In the Classroom: the classes he had made. */
export function MadeClasses() {
  useData();
  const l = madeClasses(), r = room();
  const [api, setApi] = useState<LessonApi | null>(null);
  useEffect(() => { if (l.length) void lessons().then(setApi); }, [l.length]);
  return (
    <section>
      <div className="sh-hd"><h2 className="sh-roomhead">Made for you</h2>{l.length > 0 && <span>{l.length === 1 ? '1 class' : `${l.length} classes`}</span>}</div>
      {!l.length && <p className="sh-note">Open any lesson in School and touch "Make this class". Amani then teaches that part here, in her own voice.</p>}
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
