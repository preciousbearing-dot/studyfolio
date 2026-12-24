/* A lesson of School: its parts, and one part to read. The words and the maths are data (engine/lessonquad.js); here they are only shown.
   A worked example comes a line at a time, so that he can think first. Practice goes into his own notebook, in his own handwriting. */
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { changed, useData } from './data';
import { Icon } from './icons';
import { data, lessons, study, type Block, type Graph, type LessonApi, type LessonData } from './legacy';
import { get, pop, push, set } from './state';
import { BASICS, Watch } from './Board';
import { toPractice } from './Topic';
import { Panel } from './ui';

interface Read { les?: Record<string, Record<string, number>> }
export const readOf = (id: string) => (data() as unknown as Read).les?.[id] ?? {};
function markRead(id: string, part: string) {
  const d = data() as unknown as Read;
  if (d.les?.[id]?.[part]) return;
  d.les = { ...(d.les ?? {}), [id]: { ...(d.les?.[id] ?? {}), [part]: Date.now() } };
  changed();
}

/** The lesson of a topic: null while it is being fetched, 'no' when there is none yet or it could not be opened. */
export function useLesson(topic: string): { api: LessonApi; l: LessonData } | null | 'no' {
  const [got, setGot] = useState<{ api: LessonApi; l: LessonData } | null | 'no'>(null);
  useEffect(() => {
    let on = true;
    lessons()
      .then(async api => (api.has(topic) ? { api, l: await api.load(topic) } : ('no' as const)))
      .catch(() => 'no' as const)
      .then(g => on && setGot(g));
    return () => { on = false; };
  }, [topic]);
  return got;
}

const doneSay = (n: number, of: number) => (n === 0 ? `${of} short parts` : n === of ? `All ${of} parts read` : `${n} of ${of} parts read`);

/** On the topic's page: the way into its lesson. */
export function LessonCard({ topic, l }: { topic: string; l: LessonData }) {
  const n = l.parts.filter(p => readOf(l.id)[p.id]).length;
  return (
    <button className="sh-plusitem sh-kind sh-lescard" onClick={() => push({ kind: 'lesson', what: topic })}>
      <span className="sh-plusic"><Icon name="school" size={22} /></span>
      <span>
        <b>Lesson</b>
        <small>{doneSay(n, l.parts.length)}</small>
      </span>
      <Icon name="chevron" size={16} />
    </button>
  );
}

export function Lesson({ topic }: { topic: string }) {
  useData();
  const got = useLesson(topic);
  if (got === null) return <Panel title={topic} id="sh-les-title"><p className="sh-note">Opening the lesson…</p></Panel>;
  if (got === 'no') return <Panel title={topic} id="sh-les-title"><p className="sh-note">This lesson could not be opened. Close the app and open it again.</p></Panel>;
  const { l, api } = got;
  const read = readOf(l.id);
  const next = l.parts.find(p => !read[p.id]);
  return (
    <Panel title={topic} id="sh-les-title">
      <div className="sh-les">
        <p className="sh-lesintro">{next && next !== l.parts[0] ? 'Carry on where you stopped, or go back to any part.' : 'Read a part, then practise it in your notebook. Any order is fine.'}</p>
        {api.needs(topic).length > 0 && (
          <section className="sh-needs" aria-label="What you must remember">
            <h3>What you must remember</h3>
            <div>{api.needs(topic).map(([id, t]) => <button key={id} className="sh-chip" onClick={() => push({ kind: 'part', what: BASICS, k: id })}>{t}</button>)}</div>
          </section>
        )}
        <ol className="sh-group sh-parts">
          {l.parts.map((p, i) => {
            const best = study()?.best(api.key(l.id, p.id));
            return (
              <li key={p.id}>
                <button className={'sh-part' + (read[p.id] ? ' done' : '') + (p === next ? ' next' : '')} onClick={() => push({ kind: 'part', what: topic, k: p.id })}>
                  <i aria-hidden="true">{read[p.id] ? <Icon name="check" size={15} width={2.6} /> : i + 1}</i>
                  <span>
                    <b>{p.t}</b>
                    <small>{[p.cls.join(' and '), ...p.ex].join(' · ')}{read[p.id] ? <span className="sh-vh">, read</span> : null}</small>
                  </span>
                  {best && <em className={best.n === best.of ? 'full' : ''} aria-label={`Best practice: ${best.n} of ${best.of} right`}>{best.n}/{best.of}</em>}
                </button>
              </li>
            );
          })}
        </ol>
        {l.parts.some(p => p.ex.length) && <p className="sh-note">WAEC, NECO and JAMB stand where the exam’s syllabus asks for that part.</p>}
      </div>
    </Panel>
  );
}

/* ---------- words, maths, pictures ---------- */
export function Words({ api, t }: { api: LessonApi; t: string }) {
  return (
    <>
      {api.pieces(t).map((p, i): ReactNode => (p.b ? <strong key={i}>{p.t}</strong> : !p.m ? <Fragment key={i}>{p.t}</Fragment> : p.sup ? <sup key={i}>{p.i ? <i>{p.t}</i> : p.t}</sup> : p.i ? <i key={i} className="sh-mv">{p.t}</i> : <span key={i} className="sh-mn">{p.t}</span>))}
    </>
  );
}
/** One line of maths as a hand writes it, smaller only where the screen is too narrow for it. */
function Line({ api, t, size = 23 }: { api: LessonApi; t: string; size?: number }) {
  const host = useRef<HTMLSpanElement>(null);
  const [w, setW] = useState(() => innerWidth);
  useEffect(() => {
    const f = () => setW(innerWidth);
    addEventListener('resize', f);
    return () => removeEventListener('resize', f);
  }, []);
  useLayoutEffect(() => {
    const e = host.current;
    if (!e) return;
    const draw = () => { const room = e.parentElement?.clientWidth ?? 300; if (e.isConnected) api.show(e, t, size, room); };
    draw();
    let on = true;
    document.fonts?.ready.then(() => on && draw());
    return () => { on = false; };
  }, [api, t, size, w]);
  return <span className="sh-line"><span ref={host} aria-hidden="true" /><span className="sh-vh">{api.plain(`$${t}$`)}</span></span>;
}

function Example({ api, q, lines, end }: { api: LessonApi; q: string; lines: [string, string][]; end: string }) {
  /* a first line that is only the question again needs no touch */
  const [n, setN] = useState(1);
  const all = n >= lines.length;
  return (
    <section className="sh-ex" aria-label="Worked example">
      <h4>Example</h4>
      <p className="sh-exq"><Words api={api} t={q} /></p>
      <ol aria-live="polite">
        {lines.slice(0, n).map(([m, why], i) => (
          <li key={i}>
            <Line api={api} t={m} />
            {why && <small>{why.replace(/-/g, '−')}</small>}
          </li>
        ))}
      </ol>
      {all ? end && <p className="sh-exend"><Words api={api} t={end} /></p> : (
        <div className="sh-exbtns">
          <button className="sh-chip sh-go" onClick={() => setN(n + 1)}>Next line</button>
          <button className="sh-chip" onClick={() => setN(lines.length)}>Show all</button>
        </div>
      )}
    </section>
  );
}

function Ask({ api, q, list }: { api: LessonApi; q: string; list: [string, 0 | 1, string][] }) {
  const [at, setAt] = useState(-1);
  return (
    <section className="sh-askq" aria-label="Quick check">
      <h4>Quick check</h4>
      <p><Words api={api} t={q} /></p>
      <div role="group">
        {list.map(([t, ok], i) => (
          <button key={i} className={'sh-choice' + (i === at ? (ok ? ' right' : ' wrong') : '')} aria-pressed={i === at} onClick={() => setAt(i)}>
            <span><Words api={api} t={t} /></span>
            {i === at && <Icon name={ok ? 'check' : 'close'} size={17} width={2.4} />}
          </button>
        ))}
      </div>
      <p className={'sh-said' + (at < 0 ? ' none' : '')} role="status">{at >= 0 && <><b>{list[at][1] ? 'Right. ' : 'Not this one. '}</b><Words api={api} t={list[at][2]} /></>}</p>
    </section>
  );
}

const INK = ['var(--forest)', '#b4512d', '#3d62a8'];
/** Curves on graph paper. They are numbers (ax² + bx + c), so every point of them is worked out, not drawn by eye. */
function Curves({ g }: { g: Graph }) {
  const [X, Y] = g.ax;
  const W = 320;
  const u = (W - 24) / ((X[1] - X[0]) / X[2]);
  const H = Math.min(u, 30) * ((Y[1] - Y[0]) / Y[2]) + 24;
  const vy = (H - 24) / (Y[1] - Y[0]);
  const vx = (W - 24) / (X[1] - X[0]);
  const x = (v: number) => 12 + (v - X[0]) * vx;
  const y = (v: number) => H - 12 - (v - Y[0]) * vy;
  const steps = ([a, b, s]: [number, number, number]) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s);
  const f = (c: number[], v: number) => (c[0] * v + c[1]) * v + c[2];
  const path = (c: number[]) => {
    const n = 80;
    let d = '', pen = false;
    for (let i = 0; i <= n; i++) {
      const v = g.x[0] + ((g.x[1] - g.x[0]) * i) / n, w = f(c, v);
      if (w > Y[1] + 0.01 || w < Y[0] - 0.01) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${x(v).toFixed(1)} ${y(w).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  const num = (v: number) => String(v).replace('-', '−');
  return (
    <figure className="sh-graph">
      <svg viewBox={`0 0 ${W} ${H.toFixed(1)}`} role="img" aria-label={g.say}>
        <path className="gl" d={steps(X).map(v => `M${x(v)} 12V${H - 12}`).join('') + steps(Y).map(v => `M12 ${y(v)}H${W - 12}`).join('')} />
        <path className="ga" d={`M8 ${y(0)}H${W - 6}m-5-3.500l5 3.500-5 3.500M${x(0)} ${H - 8}V6m-3.500 5l3.500-5 3.500 5`} />
        {steps(X).filter(v => v && v < X[1]).map(v => <text key={v} x={x(v)} y={y(0) + 13} textAnchor="middle">{num(v)}</text>)}
        {steps(Y).filter(v => v && v < Y[1] && v > Y[0]).map(v => <text key={v} x={x(0) - 5} y={y(v) + 4} textAnchor="end">{num(v)}</text>)}
        <text x={W - 6} y={y(0) - 7} textAnchor="end" className="gn">x</text>
        <text x={x(0) + 7} y={13} className="gn">y</text>
        {g.c.map((c, i) => <path key={i} className="gc" d={path(c)} style={{ stroke: INK[i] }} />)}
        {(g.dots ?? []).map(v => <circle key={v} cx={x(v)} cy={y(f(g.c[0], v))} r="3.200" />)}
      </svg>
      {g.c.length > 1 && (
        <figcaption>{g.c.map((c, i) => <span key={i}><i style={{ background: INK[i] }} />{equation(c)}</span>)}</figcaption>
      )}
    </figure>
  );
}
function equation([a, b, c]: number[]): ReactNode {
  const t = (k: number, v: ReactNode, first: boolean) => (!k ? null : <>{first ? (k < 0 ? '−' : '') : k < 0 ? ' − ' : ' + '}{Math.abs(k) === 1 && v ? '' : Math.abs(k)}{v}</>);
  const v = <i className="sh-mv">x</i>;
  return <><i className="sh-mv">y</i> = {t(a, <>{v}<sup>2</sup></>, true)}{t(b, v, !a)}{t(c, null, !a && !b)}</>;
}

function Show({ api, b }: { api: LessonApi; b: Block }) {
  switch (b[0]) {
    case 'p': return <p><Words api={api} t={b[1]} /></p>;
    case 'm': return <div className="sh-maths">{(b.slice(1) as string[]).map((t, i) => <Line key={i} api={api} t={t} />)}</div>;
    case 'list': return <ul>{b[1].map((t, i) => <li key={i}><Words api={api} t={t} /></li>)}</ul>;
    case 'ex': return <Example api={api} q={b[1]} lines={b[2]} end={b[3]} />;
    case 'slip': return (
      <section className="sh-slip" aria-label="Watch out">
        <h4>Watch out</h4>
        <p><span className="no" role="img" aria-label="Wrong:"><Icon name="close" size={15} width={2.6} /></span><span><Words api={api} t={b[1]} /></span></p>
        <p><span className="yes" role="img" aria-label="Right:"><Icon name="check" size={15} width={2.6} /></span><span><Words api={api} t={b[2]} /></span></p>
        <small><Words api={api} t={b[3]} /></small>
      </section>
    );
    case 'ask': return <Ask api={api} q={b[1]} list={b[2]} />;
    case 'table': return (
      <div className="sh-tablewrap"><table>
        <tbody>
          {[b[1], ...b[2]].map((r, i) => <tr key={i} className={/^(y|product|sum)$/i.test(r[0]) ? 'sum' : ''}>{r.map((t, k) => (k ? <td key={k}>{/[a-z]/.test(t) ? <Words api={api} t={`$${t}$`} /> : t.replace('-', '−')}</td> : <th key={k} scope="row">{/[a-z]{3}/i.test(t) ? t : <Words api={api} t={`$${t}$`} />}</th>))}</tr>)}
        </tbody>
      </table></div>
    );
    case 'key': return <p className="sh-key"><small>Remember this</small><Words api={api} t={b[1]} /></p>;
    case 'graph': return <Curves g={b[1]} />;
  }
}

export function Part({ topic, id }: { topic: string; id: string }) {
  useData();
  const got = useLesson(topic);
  const end = useRef<HTMLDivElement>(null);
  const open = got && got !== 'no' ? got : null;
  const i = open ? open.l.parts.findIndex(p => p.id === id) : -1;
  /* read: he has come to its end */
  useEffect(() => {
    if (!open || !end.current) return;
    const eye = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) { markRead(open.l.id, id); eye.disconnect(); } });
    eye.observe(end.current);
    return () => eye.disconnect();
  }, [open, id]);
  if (!open || i < 0) return <Panel title={topic} id="sh-part-title"><p className="sh-note">{got === null ? 'Opening the lesson…' : 'This part could not be opened. Close the app and open it again.'}</p></Panel>;
  const { api, l } = open;
  const p = l.parts[i];
  const next = l.parts[i + 1];
  const best = study()?.best(api.key(l.id, id));
  const on = () => set({ layers: [...get().layers.slice(0, -1), { kind: 'part', what: topic, k: next.id }] });
  return (
    <Panel title={p.t} id="sh-part-title">
      <article className="sh-read">
        <p className="sh-goal"><small>Part {i + 1} of {l.parts.length}</small>{p.goal}</p>
        {api.board(l.id, id) && <Watch topic={topic} id={id} title="Watch it in the Classroom" />}
        {p.b.map((b, k) => <Show key={k} api={api} b={b} />)}
        <div className="sh-lesend" ref={end}>
          <h4>{id === 'all' ? 'The test' : 'Now you'}</h4>
          <p>{id === 'all' ? 'Twelve questions of every kind go into your notebook, mixed, and nothing tells you which way to go. Two of them are like nothing in the lesson. Solve them on your own pages, then submit to have them marked.' : 'Six questions go into your notebook, new ones each time. Solve them on your own pages, then submit to have them marked.'}</p>
          {best && <p className="sh-best">Your best so far: <b>{best.n} of {best.of}</b>.</p>}
          <button className="sh-cta" onClick={() => void toPractice(topic, id)}>{id === 'all' ? 'Take the test in my notebook' : 'Practise in my notebook'}</button>
          {next ? <button className="sh-nextpart" onClick={on}><span><small>Next</small>{next.t}</span><Icon name="chevron" size={18} /></button> : <button className="sh-nextpart" onClick={() => pop()}><span><small>That was the last part</small>All the parts</span><Icon name="chevron" size={18} /></button>}
        </div>
      </article>
    </Panel>
  );
}
