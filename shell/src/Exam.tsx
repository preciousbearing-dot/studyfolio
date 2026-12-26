/* A test against the clock: what it is made from, how long, and which calculator rule; then the tests he has handed in. The questions, the marking and
   what to study next are src/js/examroom.js and exercise.js. */
import { useEffect, useState } from 'react';
import { CLASSES, changed, useData } from './data';
import { openBook } from './Fly';
import { data, exer, examroom, type ExamApi } from './legacy';
import { push } from './state';
import { beginExam, paper, type Paper } from './Topic';
import { Op, Panel, Seg, Switch } from './ui';

/** About how long, before the questions are chosen: the clock is set by how hard they are. */
const ABOUT: Record<string, string> = { short: '8 questions, about 20 minutes', half: '16 questions, about 40 minutes', full: '30 questions, about an hour and a quarter' };
interface Sat { b: number; sid: string; at: number; topic: string; mins: number; right: number; of: number }

export function Exam() {
  useData();
  const [api, setApi] = useState<ExamApi | null>(null), [from, setFrom] = useState<string[] | null>(null), [say, setSay] = useState(''), [busy, setBusy] = useState(false);
  const p = paper(), open = api?.open() ?? null;
  const put = (o: Partial<Paper>) => { (data() as unknown as { exam?: Paper }).exam = { ...p, ...o }; setSay(''); changed(); };
  useEffect(() => { void examroom().then(setApi); }, []);
  useEffect(() => {
    let on = true;
    void api?.topics(p).then(l => on && setFrom(l)).catch(() => on && setFrom([]));
    return () => { on = false; };
  }, [api, p.cls, p.exam]);
  const begin = async () => {
    setBusy(true);
    try { setSay(await beginExam()); } catch { setSay('The test could not be made. Try again.'); }
    setBusy(false);
  };
  const sat: Sat[] = !api ? [] : data().books.flatMap(b => Object.entries(b.sets ?? {}).flatMap(([sid, s]) => {
    const e = (s as unknown as { exam?: { used: number; mins: number } }).exam;
    if (!e || !s.sub) return [];
    const r = api.result(s);
    return [{ b: b.id, sid, at: s.sub, topic: s.topic ?? 'Test', mins: Math.min(e.used, e.mins * 60), right: r.right, of: r.of }];
  })).sort((a, b) => b.at - a.at);
  return (
    <Panel title="Test yourself" id="sh-exam-title">
      {open ? (
        <>
          <p className="sh-stand">You have a test that is not handed in. Its clock waited for you.</p>
          <button className="sh-cta sh-examcta" onClick={() => void begin()}>Go on with it</button>
        </>
      ) : (
        <>
          <Op t="Exam" s="Topics that its syllabus asks for">
            <Seg label="Exam" value={p.exam || 'any'} items={[{ id: 'any', name: 'Any' }, ...['WAEC', 'NECO', 'JAMB'].map(x => ({ id: x, name: x }))]} onPick={v => put({ exam: v === 'any' ? '' : v })} />
          </Op>
          <Op t="Class">
            <Seg label="Class" value={p.cls || 'all'} items={[{ id: 'all', name: 'All' }, ...CLASSES.map(c => ({ id: c as string, name: c as string }))]} onPick={v => put({ cls: v === 'all' ? '' : v })} />
          </Op>
          <Op t="Length" s={ABOUT[p.size] ?? ABOUT.short}>
            <Seg label="Length" value={p.size} items={[{ id: 'short', name: 'Short' }, { id: 'half', name: 'Half' }, { id: 'full', name: 'Full' }]} onPick={v => put({ size: v })} />
          </Op>
          <div className="sh-group">
            <Switch t="Calculator" s={p.calc ? 'You may use it' : 'It rests until you hand in'} on={p.calc} onPick={v => put({ calc: v })} />
          </div>
          <p className="sh-note sh-examfrom" role="status">{say || (from === null ? '' : from.length ? `From ${from.length === 1 ? 'one topic' : `${from.length} topics`} on your phone: ${from.slice(0, 3).join(', ')}${from.length > 3 ? ' and more' : ''}. The clock begins when the questions open, and waits when you leave.` : 'No topic on your phone fits this. Download one first.')}</p>
          {from !== null && !from.length
            ? <button className="sh-cta sh-examcta" onClick={() => push({ kind: 'subject' })}>Choose a topic</button>
            : <button className="sh-cta sh-examcta" disabled={busy || !from} onClick={() => void begin()}>{busy ? 'Choosing the questions…' : 'Begin'}</button>}
        </>
      )}
      {sat.length > 0 && (
        <section>
          <div className="sh-hd"><h2>Handed in</h2></div>
          <div className="sh-group">
            {sat.map(x => (
              <button key={x.b + x.sid} className="sh-row sh-listrow" onClick={e => openBook(x.b, e.currentTarget, exer()?.listPages(data().books.find(b => b.id === x.b)!, x.sid)[0])}>
                <span className="sh-row-text"><b>{x.topic}</b><small>{new Date(x.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}, {api!.spent(x.mins)}</small></span>
                <small className="sh-end">{x.right} of {x.of}</small>
              </button>
            ))}
          </div>
        </section>
      )}
    </Panel>
  );
}
