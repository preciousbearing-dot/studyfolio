/* A lesson of School: its parts, and one part to read. The words and the maths are data (engine/lessonquad.js); here they are only shown.
   A worked example comes a line at a time, so that he can think first. Practice goes into his own notebook, in his own handwriting. */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ART, topicArt } from './art';
import { changed, useData } from './data';
import { Icon } from './icons';
import { data, lessons, study, work, type Block, type Graph, type LessonApi, Piece, type LessonData, type PackInfo, type PackOffer } from './legacy';
import { get, pop, push, set } from './state';
import { BASICS, Watch } from './Board';
import { AllClasses, MakeClass, MakerLineCard } from './MakeClass';
import { Picture } from './Picture';
import { topicName, toPractice } from './Topic';
import { Panel, Ring, Row, Switch } from './ui';

interface Read { les?: Record<string, Record<string, number>> }
export const readOf = (id: string) => (data() as unknown as Read).les?.[id] ?? {};
function markRead(id: string, part: string) {
  const d = data() as unknown as Read;
  if (d.les?.[id]?.[part]) return;
  d.les = { ...(d.les ?? {}), [id]: { ...(d.les?.[id] ?? {}), [part]: Date.now() } };
  changed();
}

/** The lesson of a topic: null while it is being fetched, 'no' when there is none yet or it could not be opened. */
export function useLesson(topic: string, live = false): { api: LessonApi; l: LessonData } | null | 'no' {
  const [got, setGot] = useState<{ api: LessonApi; l: LessonData } | null | 'no'>(null);
  const turn = useTopics(live);
  useEffect(() => {
    let on = true;
    lessons()
      .then(async api => ({ api, l: await api.load(topic) }))
      .catch(() => 'no' as const)
      .then(g => on && setGot(g));
    return () => { on = false; };
  }, [topic, turn]);
  return got;
}
/** Goes up each time a topic comes or is put right (only where the screen may change under him: never in a part he is reading). */
export function useTopics(live = true): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!live) return;
    const f = () => setN(x => x + 1);
    addEventListener('sf-topics', f);
    return () => removeEventListener('sf-topics', f);
  }, [live]);
  return n;
}
/** When a part was read, under the id it has now or one it had before. */
const readAt = (l: LessonData, p: LessonData['parts'][number]) => { const r = readOf(l.id); return [p.id, ...(p.was ?? [])].map(k => r[k]).find(Boolean); };
const keysOf = (api: LessonApi, l: LessonData, p: LessonData['parts'][number]) => [p.id, ...(p.was ?? [])].map(k => api.key(l.id, k));
export const kb = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

/** On the topic's page: the way into its lessons, or, when one can be had and is not here, the button that fetches it. */
export function LessonCards({ topic }: { topic: string }) {
  const turn = useTopics();
  const [st, setSt] = useState<{ list: string[]; offer: PackOffer | null } | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let on = true;
    lessons()
      .then(async api => { const list = await api.all(topic); return { list, offer: await api.topics.offer(topic) }; })
      .catch(() => ({ list: [], offer: null }))
      .then(x => on && setSt(x));
    return () => { on = false; };
  }, [topic, turn]);
  if (!st) return null;
  const o = st.offer, cards = st.list.map(w => <LessonCard key={w} topic={w} many={st.list.length > 1 || !!o?.more} />);
  if (cards.length && (!o || o.newer)) return <>{cards}</>;
  if (!o) return <p className="sh-note">The lesson on this topic comes later.</p>;
  if (o.newer) return <p className="sh-note">The lesson on this topic needs the newest StudyFolio. Update the app in Settings.</p>;
  const fetch = async () => { setMsg(''); setMsg(await (await lessons()).topics.get(o.id!)); };
  return (
    <>
      {cards}
      <button className="sh-row sh-lescard" disabled={o.busy && !o.off} onClick={() => void fetch()}>
        <span className="sh-row-text">
          <b>{o.busy && !o.off ? 'Getting the lesson…' : 'Get the lesson'}</b>
          <small>{o.busy ? (o.off ? 'Waiting for internet. It goes on by itself.' : 'You can go on using the app, or leave it') : [o.more ? o.topic : '', o.parts ? `${o.parts} short parts` : '', o.bytes ? kb(o.bytes) : '', 'then it opens without internet'].filter(Boolean).join(', ')}</small>
        </span>
        {o.busy ? <Ring share={o.share ?? 0}><em>{Math.round((o.share ?? 0) * 100)}</em></Ring> : <span className="sh-round"><Icon name="down" size={20} width={1.9} /></span>}
      </button>
      {msg && <p className="sh-note" role="alert">{msg}</p>}
    </>
  );
}

const doneSay = (n: number, of: number) => (n === 0 ? `${of} short parts` : n === of ? `All ${of} parts read` : `${n} of ${of} parts read`);

/** On the topic's page: the way into its lesson. */
function LessonCard({ topic, many }: { topic: string; many: boolean }) {
  useData();
  const got = useLesson(topic, true);
  if (!got) return null;
  if (got === 'no') return <p className="sh-note">This lesson could not be opened. Close the app and open it again.</p>;
  const { l } = got;
  const n = l.parts.filter(p => readAt(l, p)).length;
  return (
    <Row className="sh-lescard" title={many ? l.topic : 'Lesson'} sub={doneSay(n, l.parts.length)} onClick={() => push({ kind: 'lesson', what: topic })} />
  );
}

/** What a lesson leans on, a small picture for each. */
export function Needs({ l }: { l: LessonData }) {
  return (
    <section className="sh-needs" aria-label="What you must remember">
      <div className="sh-hd"><h2>You will need</h2></div>
      <div className="sh-shelfline">
        {l.needs.map(x => <button key={x.k ?? x.what} onClick={() => push(x.k ? { kind: 'part', what: BASICS, k: x.k } : { kind: 'lesson', what: x.what })}><img src={x.k ? ART(NEED[x.k] ?? 'balance') : topicArt(x.what ?? '')} alt="" loading="lazy" /><b>{x.t}</b></button>)}
      </div>
    </section>
  );
}
/** The sculptures for the parts of the basics. */
const NEED: Record<string, string> = { signs: 'line', order: 'sequence', brackets: 'poly', factors: 'arrange', move: 'balance', frac: 'fractions', roots: 'surds' };

export function Lesson({ topic }: { topic: string }) {
  useData();
  const got = useLesson(topic, true);
  const name = topicName(topic);
  if (got === null) return <Panel title={name} id="sh-les-title"><p className="sh-note">Opening the lesson…</p></Panel>;
  if (got === 'no') return <Panel title={name} id="sh-les-title"><p className="sh-note">This lesson could not be opened. Close the app and open it again.</p></Panel>;
  const { l, api } = got;
  const next = l.parts.find(p => !readAt(l, p));
  return (
    <Panel title={l.pack ? l.topic : name} id="sh-les-title" over={`Lesson, ${doneSay(l.parts.filter(p => readAt(l, p)).length, l.parts.length).toLowerCase()}`}>
      <div className="sh-les">
        <p className="sh-lesintro">{next && next !== l.parts[0] ? 'Carry on where you stopped, or go back to any part.' : 'Read a part, then practise it in your notebook. Any order is fine.'}</p>
        {l.news && (l.news.list.length > 0 || l.news.put > 0) && <News api={api} l={l} />}
        {l.pack && <AllClasses api={api} l={l} />}
        <ol className="sh-group sh-parts">
          {l.parts.map((p, i) => {
            const best = study()?.best(...keysOf(api, l, p)), done = !!readAt(l, p), again = done && l.changed?.includes(p.id);
            return (
              <li key={p.id}>
                <button className={'sh-part' + (done ? ' done' : '') + (p === next ? ' next' : '')} onClick={() => push({ kind: 'part', what: topic, k: p.id })}>
                  <i aria-hidden="true">{done ? <Icon name="check" size={15} width={2.6} /> : i + 1}</i>
                  <span>
                    <b>{p.t}</b>
                    <small>{[p.cls.join(' and '), ...p.ex, ...(again ? ['Changed since you read it'] : [])].join(', ')}{done ? <span className="sh-vh">, read</span> : null}</small>
                  </span>
                  {best && <em className={best.n === best.of ? 'full' : ''} aria-label={`Best practice: ${best.n} of ${best.of} right`}>{best.n}/{best.of}</em>}
                </button>
              </li>
            );
          })}
        </ol>
        {l.needs.length > 0 && <Needs l={l} />}
        {l.parts.some(p => p.ex.length) && <p className="sh-note">WAEC, NECO and JAMB stand where the exam’s syllabus asks for that part.</p>}
      </div>
    </Panel>
  );
}

/** Settings: the lessons that are on this phone, and asking for newer ones. */
export function Packs() {
  const turn = useTopics();
  const [st, setSt] = useState<{ api: LessonApi; list: PackInfo[] } | null>(null);
  useEffect(() => {
    let on = true;
    lessons().then(async api => ({ api, list: await api.topics.all() })).then(x => on && setSt(x)).catch(() => undefined);
    return () => { on = false; };
  }, [turn]);
  useEffect(() => () => { void lessons().then(a => a.topics.clear()).catch(() => undefined); }, []);
  const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  useData();
  const msg = st?.api.topics.msg() ?? '', q = st?.api.topics.state() ?? null, w = work();
  return (
    <Panel title="On this phone" id="sh-packs-title" pic="i_down">
      <h3 className="sh-h">By itself</h3>
      <div className="sh-group">
        <Switch t="Download every topic" s={q ? (q.off ? `Waiting for internet, ${q.left} to come` : `${q.all - q.left} of ${q.all} are here`) : 'One after another, new ones too. All of them together are about 2 MB'} on={!!w?.auto().topics} onPick={v => { if (!w) return; w.auto().topics = v ? 1 : 0; changed(); if (v) void w.ask(); void lessons().then(a => (v ? a.topics.go() : a.topics.stopAll())).catch(() => undefined); }} />
        <Switch t="Make every class" s="Amani records them one after another, as many each day as Google gives free. It begins with the topic you are in." on={!!w?.auto().classes} onPick={v => { if (!w) return; w.auto().classes = v ? 1 : 0; changed(); if (v) void w.ask(); void lessons().then(a => a.maker()).then(m => (v ? m.goOn() : m.clear())).catch(() => undefined); }} />
      </div>
      {st && <MakerLineCard api={st.api} />}
      <h3 className="sh-h">Lessons that are here</h3>
      <p className="sh-note">These open without internet. When a lesson is improved or a mistake in it is put right, the newer one comes by itself when you open School. What you have read, solved and scored stays.</p>
      <div className="sh-group sh-packs">
        <div className="sh-saferow"><span>The basics <small>Comes with the app</small></span></div>
        <div className="sh-saferow"><span>Quadratic equations <small>Comes with the app, with its classes</small></span></div>
        {st?.list.map(p => <div key={p.id} className="sh-saferow"><span>{p.topic} <small>Version {p.version}, {kb(p.bytes)}, {day(p.at)}{p.newer ? ', a newer one needs the newest StudyFolio' : ''}</small></span></div>)}
      </div>
      <button className="sh-cta" disabled={!st} onClick={() => void st?.api.topics.look(true)}>Look for newer lessons</button>
      {msg && <p className="sh-note" role="status">{msg}</p>}
    </Panel>
  );
}

/** What a newer printing of the lesson put right, until he has seen it. */
function News({ api, l }: { api: LessonApi; l: LessonData }) {
  const [off, setOff] = useState(false);
  if (off || !l.news) return null;
  const { list, put } = l.news;
  return (
    <section className="sh-news" aria-label="What is new in this lesson">
      <h3>This lesson was improved</h3>
      {list.length > 0 && <ul>{list.map((t, i) => <li key={i}><Words api={api} t={t} /></li>)}</ul>}
      {put > 0 && <p>{put === 1 ? 'The answer of one question' : `The answers of ${put} questions`} in your notebook {put === 1 ? 'was' : 'were'} put right. Submit {put === 1 ? 'it' : 'them'} again to have {put === 1 ? 'it' : 'them'} marked fairly.</p>}
      <button className="sh-chip" onClick={() => { api.topics.seen(l.id); setOff(true); }}>All right</button>
    </section>
  );
}

/* ---------- words, maths, pictures ---------- */
/** A cell of a table: words as they are, anything else as maths. */
const cell = (t: string) => (/[$]|[a-z]{3}|\b(?:no|to|or|of|up|by|at|is)\b/i.test(t.replace(/sin|cos|tan|log|sqrt/g, '')) ? t : `$${t}$`);
/** What stands in a power, a power of a power too. */
const inPower = (l: Piece[]): ReactNode => l.map((p, i) => (p.sup ? <sup key={i}>{inPower(p.of || [])}</sup> : p.sub ? <sub key={i}>{inPower(p.of || [])}</sub> : p.bar ? <span key={i} className="sh-over">{p.t}</span> : p.i ? <i key={i}>{p.t}</i> : <Fragment key={i}>{p.t}</Fragment>));
/** A matrix or a determinant in a sentence: rows and columns between tall brackets. */
const Matrix = ({ p }: { p: Piece }) => (
  <span className="sh-matw">
  <span className={p.open === '|' ? 'sh-mat sh-det' : 'sh-mat'} role="img" aria-label={(p.open === '|' ? 'determinant ' : 'matrix ') + p.t.replace(/[()|]/g, '')}>
    <span className="sh-matg" style={{ gridTemplateColumns: `repeat(${p.mat![0].length}, auto)` }}>{p.mat!.flatMap((r, i) => r.map((c, j) => <span key={`${i}.${j}`}>{inPower(c)}</span>))}</span>
  </span>{p.end}
  </span>
);
export function Words({ api, t }: { api: Pick<LessonApi, 'pieces'>; t: string }) {
  return (
    <>
      {api.pieces(t).map((p, i): ReactNode => (p.mat ? <Matrix key={i} p={p} /> : p.bar ? <span key={i} className={p.b ? 'sh-over sh-overb' : 'sh-over'}>{p.t}</span> : p.b ? <strong key={i}>{p.t}</strong> : !p.m ? <Fragment key={i}>{p.t}</Fragment> : p.sup ? <sup key={i}>{inPower(p.of || [])}</sup> : p.sub ? <sub key={i}>{inPower(p.of || [])}</sub> : p.i ? <i key={i} className="sh-mv">{p.t}</i> : <span key={i} className="sh-mn">{p.t}</span>))}
    </>
  );
}
/** One line of maths as a hand writes it, smaller only where the screen is too narrow for it. */
export function Line({ api, t, size = 23 }: { api: Pick<LessonApi, 'show' | 'plain'>; t: string; size?: number }) {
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
            {why && <small><Words api={api} t={why.replace(/-/g, '−')} /></small>}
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
  /* where a curve goes through the axis at v, its number moves to the side the curve does not go down on */
  const aside = (v: number) => { const c = g.c.find(q => Math.abs(f(q, v)) < 1e-9); return !c ? 0 : f(c, v + 0.01) < 0 ? -5 : 5; };
  const num = (v: number) => String(v).replace('-', '−');
  return (
    <figure className="sh-graph">
      <svg viewBox={`0 0 ${W} ${H.toFixed(1)}`} role="img" aria-label={g.say}>
        <path className="gl" d={steps(X).map(v => `M${x(v)} 12V${H - 12}`).join('') + steps(Y).map(v => `M12 ${y(v)}H${W - 12}`).join('')} />
        <path className="ga" d={`M8 ${y(0)}H${W - 6}m-5-3.500l5 3.500-5 3.500M${x(0)} ${H - 8}V6m-3.500 5l3.500-5 3.500 5`} />
        <text x={W - 6} y={y(0) - 7} textAnchor="end" className="gn">x</text>
        <text x={x(0) + 7} y={13} className="gn">y</text>
        {g.c.map((c, i) => <path key={i} className="gc" d={path(c)} style={{ stroke: INK[i] }} />)}
        {/* the numbers lie over the curves, and one where a curve crosses the axis stands beside it */}
        {steps(X).filter(v => v && v < X[1]).map(v => <text key={v} x={x(v) + aside(v)} y={y(0) + 13} textAnchor={aside(v) < 0 ? 'end' : aside(v) ? 'start' : 'middle'}>{num(v)}</text>)}
        {steps(Y).filter(v => v && v < Y[1] && v > Y[0]).map(v => <text key={v} x={x(0) - 5} y={y(v) + 4} textAnchor="end">{num(v)}</text>)}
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

/** A picture from its facts; when they cannot be drawn, what is to be seen in it is told in words. */
function Drawn({ api, b }: { api: LessonApi; b: { type: string; say: string; data?: unknown } }) {
  const pic = useMemo(() => (b.data ? api.picture(b.type, b.data) : { why: 'no facts' }), [api, b]);
  if ('why' in pic) return <figure className="sh-pic"><small>Picture{b.type ? `: ${b.type}` : ''}</small><Words api={api} t={b.say} /></figure>;
  return <Picture pic={pic} say={api.plain(b.say)} words={<Words api={api} t={b.say} />} />;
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
          {[b[1], ...b[2]].map((r, i) => <tr key={i} className={/^(y|product|sum)$/i.test(r[0]) ? 'sum' : ''}>{r.map((t, k) => (k ? <td key={k}>{/[a-z^√$]/i.test(t) ? <Words api={api} t={cell(t)} /> : t.replace('-', '−')}</td> : <th key={k} scope="row"><Words api={api} t={cell(t)} /></th>))}</tr>)}
        </tbody>
      </table></div>
    );
    case 'key': return <p className="sh-key"><small>Remember this</small><Words api={api} t={b[1]} /></p>;
    case 'pic': return <Drawn api={api} b={b[1]} />;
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
    const eye = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) { markRead(open.l.id, id); open.api.topics.again(open.l.id, id); eye.disconnect(); } });
    eye.observe(end.current);
    return () => eye.disconnect();
  }, [open, id]);
  if (!open || i < 0) return <Panel title={topicName(topic)} id="sh-part-title"><p className="sh-note">{got === null ? 'Opening the lesson…' : 'This part could not be opened. Close the app and open it again.'}</p></Panel>;
  const { api, l } = open;
  const p = l.parts[i];
  const next = l.parts[i + 1];
  const best = study()?.best(...keysOf(api, l, p));
  /* a lesson that came as a pack says how many questions a part has; a part that is only read has none */
  const test = l.pack ? p.test !== undefined : id === 'all', n = p.n ?? (test ? 12 : 6), many = (k: number) => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'][k] ?? String(k), odd = l.pack ? p.test ?? 0 : 2;
  const on = () => set({ layers: [...get().layers.slice(0, -1), { kind: 'part', what: topic, k: next.id }] });
  return (
    <Panel title={p.t} id="sh-part-title" over={`${l.pack ? l.topic : topicName(topic)}, part ${i + 1} of ${l.parts.length}`} mid={<span className="sh-dashes" aria-hidden="true">{l.parts.map((q, k) => <i key={q.id} className={k <= i ? 'on' : ''} />)}</span>}>
      <article className="sh-read">
        <p className="sh-stand sh-goal"><Words api={api} t={p.goal} /></p>
        {l.pack ? p.b.length > 2 && !test && <MakeClass api={api} topic={topic} pack={l.id} id={id} /> : api.board(l.id, id) && <Watch topic={topic} id={id} title="Watch it with Amani" sub="A class at the board" />}
        {p.b.map((b, k) => <Show key={k} api={api} b={b} />)}
        <div className="sh-lesend" ref={end}>
          {n > 0 && <><h4>{test ? 'The test' : 'Now you'}</h4>
          <p>{test ? `${many(n)} questions of every kind go into your notebook, mixed, and nothing tells you which way to go.${odd ? ` ${many(odd)} of them ${odd === 1 ? 'is' : 'are'} like nothing in the lesson.` : ''} Solve them on your own pages, then submit to have them marked.` : `${many(n)} question${n === 1 ? ' goes' : 's go'} into your notebook, ${l.pack ? 'those you have not met first' : 'new ones each time'}. Solve them on your own pages, then submit to have them marked${l.pack ? ', and see the full solutions' : ''}.`}</p></>}
          {best && <p className="sh-best">Your best so far: <b>{best.n} of {best.of}</b>.</p>}
          {n > 0 && <button className="sh-cta" onClick={() => void toPractice(topic, id)}>{test ? 'Take the test in my notebook' : 'Practise in my notebook'}</button>}
          {next ? <button className="sh-nextpart" onClick={on}><span><small>Next</small>{next.t}</span><Icon name="chevron" size={18} /></button> : <button className="sh-nextpart" onClick={() => pop()}><span><small>That was the last part</small>All the parts</span><Icon name="chevron" size={18} /></button>}
        </div>
      </article>
    </Panel>
  );
}
