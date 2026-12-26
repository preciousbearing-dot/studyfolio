/* Settings: a page of cards, one for each matter, with a search over all of them; each card opens a page of its own.
   Look, Letters and the notebook's two looks are in Look.tsx; what is kept of his notebooks stands under Copies. */
import { useEffect, useState, type ReactNode } from 'react';
import { loadAmani, ModelList, Teaching, trySay, useAmani } from './Amani';
import { ART } from './art';
import { inkText } from './ink';
import { LettersPage, LookPage, NotebookLook } from './Look';
import { room } from './Board';
import { bubble } from './face';
import { Icon } from './icons';
import { checkForUpdate, data, safe, safeApi, saveSettings, update, version, work, type SavedData } from './legacy';
import { CLASSES, changed, useData } from './data';
import { get, pop, push, replay } from './state';
import { lastBook } from './days';
import { openBook } from './Fly';
import { BoardPick } from './School';
import { apply } from './theme';
import { Chips, Op, Panel, Row, Seg, Sheet, Switch } from './ui';

const HANDS = [
  { id: 'ink', name: 'InkHand' },
  { id: "'Kalam'", name: 'Kalam' },
  { id: "'Patrick Hand'", name: 'Patrick Hand' },
  { id: "'Caveat'", name: 'Caveat' },
  { id: 'Inter', name: 'Standard' },
];
/* the virtual hand that writes with InkHand (images in src/img/hands, named in src/js/inkskins.js) */
const SKINS = [
  { id: 'elegant', name: 'Elegant' },
  { id: 'three', name: '3D' },
  { id: 'holo', name: 'Holographic' },
  { id: 'robot', name: 'Robotic' },
  { id: 'line', name: 'Outline' },
] as const;
const ONOFF = [{ id: '1', name: 'On' }, { id: '0', name: 'Off' }] as const;
const HSIZE = [{ id: '0.075', name: 'Small' }, { id: '0.095', name: 'Medium' }, { id: '0.115', name: 'Big' }] as const;
const SIDE = [{ id: '0', name: 'Right' }, { id: '1', name: 'Left' }] as const;
const SPEED = [{ id: 'off', name: 'Off' }, { id: 'normal', name: 'Normal' }, { id: 'fast', name: 'Fast' }] as const;
/* how InkHand is drawn (spec INK-08), the same names as in Aa (screens.js INKWAYS) */
const WAYS = [{ id: 'strokes', name: '1 · Original' }, { id: 'picture', name: '2 · Picture' }, { id: 'font', name: '3 · Font' }] as const;
/* the calculator's two designs: one calculator, two looks (spec tools.md TD-11) */
const CALCS = [{ id: 'slip', name: 'The Slip' }, { id: 'dial', name: 'The Night Dial' }] as const;
const PACE = [{ id: '1', name: 'Keeps up with you' }, { id: '0.5', name: 'Slow, to watch' }] as const;
/* the tools' own settings are the same as when a tool is held on the page (desk.js toolset) */
const PAPER = [{ id: 'ruled', name: 'Ruled' }, { id: 'grid', name: 'Squared' }, { id: 'graph', name: 'Graph' }, { id: 'dotted', name: 'Dotted' }, { id: 'blank', name: 'Plain' }] as const;
const WIDE = [{ id: '0.34', name: 'A third' }, { id: '0.5', name: 'Half' }, { id: '0.75', name: 'Three quarters' }, { id: '1', name: 'Widest' }] as const;
const UNITS = [{ id: 'none', name: 'None' }, { id: 'mm', name: 'mm' }, { id: 'cm', name: 'cm' }, { id: 'm', name: 'm' }, { id: 'km', name: 'km' }] as const;

/** What a page of Settings reads and writes. */
function useSet() {
  const d = useData();
  const put = (p: Partial<SavedData>) => { Object.assign(data(), p); changed(); };
  return { d, put };
}

function Writing() {
  const { d, put } = useSet();
  const ink = d.ink ?? {}, on = ink.on === 1;
  const setInk = (p: Partial<NonNullable<typeof d.ink>>) => put({ ink: { ...(data().ink ?? {}), ...p } });
  /* the same range as the page's Aa (main.js FSMIN, FSMAX) */
  const size = (n: number) => put({ fs: Math.max(14, Math.min(32, n)) });
  const line = 'x² + 5x + 6 = 0';
  return (
    <>
      <div className="sh-hand0" aria-hidden="true">
        <span style={{ fontFamily: on ? "'StudyFolio InkHand'" : `${d.hand ?? "'Kalam'"}, cursive`, fontSize: Math.round((d.fs / 18) * 34) }}>{on ? inkText(line) : line}</span>
      </div>
      <Op t="Written in">
        <Chips wrap label="Handwriting" items={HANDS} value={on ? 'ink' : d.hand ?? "'Kalam'"} onPick={hand => (hand === 'ink' ? setInk({ on: 1 }) : put({ hand, ink: { ...(data().ink ?? {}), on: 0 } }))} />
      </Op>
      <Op t="Size of the writing" s="18 is the size a new notebook starts with">
        <div className="sh-sizer">
          <button onClick={() => size(d.fs - 2)} aria-label="Smaller writing">A−</button>
          <b>{d.fs}</b>
          <button onClick={() => size(d.fs + 2)} aria-label="Larger writing">A+</button>
          <button className="sh-link" onClick={() => size(18)}>Reset</button>
        </div>
      </Op>
      {on && (
        <>
          <Op t="The hand"><Chips wrap label="The hand" items={SKINS} value={ink.skin ?? 'elegant'} onPick={skin => setInk({ skin })} /></Op>
          <Op t="Show the hand"><Chips label="Show the hand" items={ONOFF} value={ink.hand === 0 ? '0' : '1'} onPick={v => setInk({ hand: +v })} /></Op>
          <Op t="Hand size"><Chips label="Hand size" items={HSIZE} value={String(ink.size ?? 0.095)} onPick={v => setInk({ size: +v })} /></Op>
          <Op t="Writing hand"><Chips label="Writing hand" items={SIDE} value={ink.left ? '1' : '0'} onPick={v => setInk({ left: +v })} /></Op>
          <Op t="Speed" s="Off: every character stands there at once"><Chips label="Speed" items={SPEED} value={SPEED.some(x => x.id === ink.speed) ? ink.speed! : 'normal'} onPick={speed => setInk({ speed })} /></Op>
          <Op t="Pace"><Chips wrap label="Pace" items={PACE} value={ink.rate === 0.5 ? '0.5' : '1'} onPick={v => setInk({ rate: +v })} /></Op>
          <Op t="How it is drawn" s="The same writing. Keep the one that stays clean on your phone"><Chips wrap label="InkHand drawing" items={WAYS} value={WAYS.find(x => x.id === ink.way)?.id ?? 'picture'} onPick={way => setInk({ way })} /></Op>
        </>
      )}
    </>
  );
}

function Note() {
  const { d, put } = useSet();
  return (
    <>
      <NotebookLook />
      <Op t="The page" s="Light or dark, for every notebook"><Chips wrap label="The page" items={[{ id: 'app', name: 'Match the app' }, { id: 'light', name: 'Light' }, { id: 'dark', name: 'Dark' }]} value={d.pagelook === 'light' || d.pagelook === 'dark' ? d.pagelook : 'app'} onPick={pagelook => { put({ pagelook }); apply(); }} /></Op>
      <Op t="Turning a page"><Chips label="Turning a page" items={[{ id: 'curl', name: 'It curls' }, { id: 'off', name: 'At once' }]} value={d.flip === 'off' ? 'off' : 'curl'} onPick={flip => put({ flip })} /></Op>
      <Switch t="Words while you write" s="On the ABC tab: up to three words, touch one to finish it" on={d.words !== 0} onPick={v => put({ words: v ? 1 : 0 })} />
      <p className="sh-say">Paper, title, add, copy, move and delete a page are on the page itself, under Aa and the page number.</p>
    </>
  );
}

function Tools() {
  const { d, put } = useSet();
  const c = d.calc ?? {}, o = d.shapes ?? {}, w = Number.isFinite(d.rgw) ? d.rgw! : 0.75;
  const setCalc = (p: Record<string, unknown>) => { put({ calc: { ...(data().calc ?? {}), ...p } }); (window as unknown as { CALC?: { changed(): void } }).CALC?.changed(); };
  const setShapes = (p: Record<string, unknown>) => put({ shapes: { ...(data().shapes ?? {}), ...p } });
  return (
    <>
      <Op t="Calculator" s="Both work exactly the same. The Slip is a piece of your own paper; The Night Dial is dark with round keys">
        <Chips wrap label="Calculator design" items={CALCS} value={c.skin === 'dial' ? 'dial' : 'slip'} onPick={skin => setCalc({ skin })} />
      </Op>
      <Op t="Angles"><Chips label="Angles" items={[{ id: '1', name: 'Degrees' }, { id: '0', name: 'Radians' }]} value={c.deg === 0 ? '0' : '1'} onPick={v => setCalc({ deg: +v })} /></Op>
      <Op t="Decimal places"><Chips label="Decimal places" items={[2, 3, 4, 6].map(n => ({ id: String(n), name: String(n) }))} value={String([2, 3, 4, 6].includes(c.dp as number) ? c.dp : 3)} onPick={v => setCalc({ dp: +v })} /></Op>
      <Op t="Its place on the page"><div className="sh-chips"><button className="sh-chip" onClick={() => setCalc({ x: 1, y: 1 })}>Back to the corner</button></div></Op>
      <Op t="Rough paper" s="It slides in from the side"><Chips wrap label="Rough paper" items={PAPER} value={PAPER.some(p => p.id === d.rgpaper) ? d.rgpaper! : 'grid'} onPick={rgpaper => put({ rgpaper })} /></Op>
      <Op t="How wide it opens"><Chips wrap label="How wide it opens" items={WIDE} value={WIDE.find(x => Math.abs(+x.id - w) < 0.02)?.id ?? ''} onPick={v => put({ rgw: +v })} /></Op>
      <Op t="Shapes are drawn"><Chips wrap label="Shapes are drawn" items={[{ id: 'off', name: 'True scale' }, { id: 'on', name: 'Free sketch' }]} value={o.free === true ? 'on' : 'off'} onPick={v => setShapes({ free: v === 'on' })} /></Op>
      <Op t="Unit to start with"><Chips wrap label="Unit to start with" items={UNITS} value={o.unit === undefined ? 'cm' : o.unit || 'none'} onPick={v => setShapes({ unit: v === 'none' ? '' : v })} /></Op>
      <Op t="Size on the page"><Chips label="Size on the page" items={[{ id: 's', name: 'Small' }, { id: 'm', name: 'Medium' }, { id: 'l', name: 'Large' }]} value={o.size || 'm'} onPick={v => setShapes({ size: v })} /></Op>
      <Op t="Corner names"><Chips label="Corner names" items={[{ id: 'ABC', name: 'A B C' }, { id: 'PQR', name: 'P Q R' }, { id: 'XYZ', name: 'X Y Z' }]} value={o.names || 'ABC'} onPick={v => setShapes({ names: v })} /></Op>
      <Op t="Drawn with a finger"><Chips label="Drawn with a finger" items={[{ id: 'tidy', name: 'Tidy it' }, { id: 'keep', name: 'Keep mine' }]} value={o.finger === 'keep' ? 'keep' : 'tidy'} onPick={v => setShapes({ finger: v })} /></Op>
    </>
  );
}

function Class() {
  useData();
  const r = room();
  const put = (p: Partial<ReturnType<typeof room>>) => { Object.assign(room(), p); changed(); };
  return (
    <>
      <BoardPick big />
      <Switch t="Her voice" s="Off: you follow what she writes and the words below" on={!r.mute} onPick={v => put({ mute: !v })} />
      <Op t="Speed"><Chips label="Speed" items={[{ id: '0.8', name: 'Slower' }, { id: '1', name: 'As she speaks' }, { id: '1.2', name: 'Faster' }]} value={String(r.rate ?? 1)} onPick={v => put({ rate: +v })} /></Op>
    </>
  );
}

function Copies() {
  const { d } = useSet();
  const api = safeApi(), oldUntil = api?.oldUntil() ?? 0;
  useEffect(() => () => api?.clear(), [api]);
  return (
    <>
      <div className="sh-state">
        <Icon name="check" size={22} width={2.2} />
        <div><b>Everything is saved on this phone</b><small>Last copy outside it: {d.lastExport ? api?.niceDate(d.lastExport) : 'never'}</small></div>
      </div>
      <p className="sh-say">If the phone is lost or the app is removed, only a copy kept somewhere else (Google Drive, WhatsApp, email) can bring your notebooks back.</p>
      <Message />
      <div className="sh-group">
        <Row title="Save a copy of all" sub="To this phone or Google Drive" onClick={() => api?.exportAll()} />
        <Row title="Send a copy" sub="WhatsApp, Gmail, Drive…" onClick={() => api?.sendAll()} />
        <Row title="Open a saved copy" sub="Its notebooks come back as new ones" onClick={() => api?.importCopy()} />
        <Row title="Daily copies on this phone" sub="The last 7 days" onClick={() => { push({ kind: 'backups' }); api?.showBackups(); }} />
        <Row title="Recently deleted" sub={`${d.trash.length} notebook${d.trash.length === 1 ? '' : 's'}, kept 30 days`} onClick={() => push({ kind: 'trash' })} />
        {oldUntil > 0 && <Row title="Notebooks from before 0.7" sub={`From the old app. Kept until ${api?.niceDate(oldUntil)}`} onClick={() => push({ kind: 'old' })} />}
      </div>
    </>
  );
}

/** The guided tour over his last notebook; without one, it waits for the first. */
function showRound() {
  data().guide = 1;
  saveSettings();
  const b = lastBook() ?? data().books[0];
  if (b) openBook(b.id, null, undefined, get().layers);
  else push({ kind: 'newbook' });
}

function App() {
  useData();
  const up = update(), api = safeApi();
  const k = api?.keySpeed() ?? { n: 0, median: 0, p95: 0 };
  return (
    <>
      <div className="sh-group">
        <Row title="Updates" sub={up.checking ? 'Checking…' : up.msg || `StudyFolio ${version() || 'test'}${up.info ? `. ${up.info.version} is ready` : ''}`} onClick={checkForUpdate} />
        <Row title="Watch the welcome again" sub="The opening and the tour, from the start" onClick={replay} />
        <Row title="Show me round a notebook" sub="Every key, tab and tool, one after another" onClick={showRound} />
      </div>
      {/* the test app only: the test notebook of the spec, and how fast keys reach the screen (PERF-01) */}
      {api?.channel() === 'test' && (
        <>
          <h3 className="sh-h">For testing</h3>
          <Message />
          <div className="sh-group">
            <Row title="Load test notebook" sub="Eight pages that try every kind of writing" onClick={() => api?.loadTestBook()} />
            <Row title="Load stress notebook" sub="100 pages, the first with 500 notes: for speed checks" onClick={() => api?.loadStressBook()} />
            <Row title="Key speed" sub={k.n ? `Typical ${k.median} ms, slowest 5%: ${k.p95} ms, last ${k.n} keys` : 'Type in a notebook first'} onClick={() => changed()} />
          </div>
        </>
      )}
      <p className="sh-note center">StudyFolio {version()}, made in Nigeria for SS1 to SS3 maths</p>
    </>
  );
}

/** Amani: when she speaks up and in which bubble, who answers, how she teaches. */
function AmaniPage() {
  const api = useAmani(), [open, setOpen] = useState<'' | 'model' | 'teach'>('');
  useEffect(() => void loadAmani().catch(() => {}), []);
  if (!api) return null;
  const s = api.set(), name = (k: 'chr' | 'lang' | 'len' | 'way') => api.names[k].find(x => x[0] === s[k])?.[1] ?? '';
  return (
    <>
      <Op t="She speaks up" s="Never twice about the same thing in a day">
        <Seg label="She speaks up" value={s.often} items={[{ id: 'often', name: 'Often' }, { id: 'some', name: 'Sometimes' }, { id: 'never', name: 'Never' }]} onPick={v => api.put('often', v)} />
      </Op>
      <Op t="In a bubble" s="It folds into three dots when you leave it">
        <div className="am-bubs" role="radiogroup" aria-label="Her bubble">
          {(['think', 'speech'] as const).map(k => <button key={k} role="radio" aria-label={k === 'think' ? 'A thought' : 'A speech'} aria-checked={s.bub === k} onClick={() => api.put('bub', k)}><span><span dangerouslySetInnerHTML={{ __html: bubble(k, 96, 50) }} /><b>Shall we?</b></span>{k === 'think' ? 'A thought' : 'A speech'}</button>)}
        </div>
        <button className="am-chip" style={{ marginTop: 14 }} onClick={trySay}>Hear from her now</button>
      </Op>
      <Row title="She answers with" sub={s.model === 'auto' ? 'Automatic: the best one that is free' : s.model === 'phone' ? 'This phone only' : api.modelName(s.model)} onClick={() => setOpen(open === 'model' ? '' : 'model')} />
      {open === 'model' && <div className="am-models"><ModelList api={api} done={() => setOpen('')} /></div>}
      <Row title="How she teaches" sub={`${name('chr')}, ${name('lang')}, ${name('len').toLowerCase()}, ${name('way').toLowerCase()}`} onClick={() => setOpen(open === 'teach' ? '' : 'teach')} />
      {open === 'teach' && <Teaching api={api} />}
      <Row title="What she remembers" sub={api.set().mem === 'off' ? 'Switched off' : 'Read it, change it, take it away'} onClick={() => push({ kind: 'memory' })} />
      <Row title="AI keys" sub="Kept on this phone only" onClick={() => push({ kind: 'ai' })} />
      <p className="sh-note">Without any AI, on this phone and offline, she checks your working line by line, solves sums and equations, gives the next step, and takes you to a page, a topic or a class.</p>
    </>
  );
}

/** Messages of the phone: what is ready, and Amani's one word a day. */
function Messages() {
  const w = work(), [said, setSaid] = useState('');
  useData();
  if (!w) return null;
  const s = w.set(), put = (o: Partial<ReturnType<typeof w.set>>) => { Object.assign(s, o); changed(); w.remind(); }, hour = s.hour ?? 17;
  return (
    <>
      {w.keeps() && !w.may().may && (
        <section className="sh-op">
          <b>Messages are off</b><small>The phone does not let StudyFolio send any yet</small>
          <button className="sh-cta" style={{ marginTop: 14 }} onClick={() => void w.ask(true)}>Allow messages</button>
        </section>
      )}
      <div className="sh-group">
        <Switch t="When something is ready" s="A class, your lessons, a new version" on={s.ready !== 0} onPick={v => put({ ready: v ? 1 : 0 })} />
        <Switch t="Amani, once a day" s="One short word, also on the lock screen. Never on a day you are already here" on={s.day !== 0} onPick={v => put({ day: v ? 1 : 0 })} />
      </div>
      {s.day !== 0 && (
        <Op t="At what time" s="The phone may bring it a little later, to spare its battery">
          <Chips wrap label="At what time" items={[7, 13, 16, 17, 18, 19, 20, 21].map(h => ({ id: String(h), name: `${h > 12 ? h - 12 : h} ${h > 11 ? 'pm' : 'am'}` }))} value={String(hour)} onPick={v => put({ hour: Number(v) })} />
        </Op>
      )}
      {w.keeps() && <Row title="Show me one now" sub={said || 'So you know how it looks'} onClick={() => void w.now().then(ok => setSaid(ok ? 'Look at the top of your screen' : 'Allow messages first'))} />}
      <p className="sh-note">They never count days you missed, never speak of marks and never count down to an exam.</p>
    </>
  );
}

/** One card of Settings: its name, its sculpture, a word about it, its page (or the layer it opens), and what can be found in it. */
interface Section { id: string; t: string; pic: string; s: string; page?: () => ReactNode; go?: 'packs'; find: string }
export const SETS: readonly Section[] = [
  { id: 'look', t: 'Look', pic: 'i_look', s: 'Themes, light, colour', page: () => <LookPage />, find: 'Theme|Light or dark|Strong colour|The sky on Home' },
  { id: 'letters', t: 'Letters', pic: 'i_page', s: 'Faces for titles and reading', page: () => <LettersPage />, find: 'The app speaks in|The greeting on Home|Reading a lesson' },
  { id: 'writing', t: 'Handwriting', pic: 'i_pen', s: 'Your hand on the page', page: () => <Writing />, find: 'InkHand|Kalam, Patrick Hand, Caveat|Size of the writing|The hand that writes|Left or right hand|Speed and pace|How InkHand is drawn' },
  { id: 'note', t: 'Notebook', pic: 'i_book', s: 'Its look, page and turning', page: () => <Note />, find: 'The new look, or as it was|Keyboard: in your theme, or the Night Dial|Light or dark page|Turning a page|Words while you write: suggestions' },
  { id: 'tools', t: 'Tools', pic: 'i_calc', s: 'Calculator, rough paper, shapes', page: () => <Tools />, find: 'Calculator design|Degrees or radians|Decimal places|Rough paper|Shapes: units, size, names|Finger drawing' },
  { id: 'class', t: 'Classroom', pic: 'i_board', s: 'Board, voice, speed', page: () => <Class />, find: 'Blackboard, notebook, whiteboard|Her voice|Speed of the class' },
  { id: 'ai', t: 'Amani', pic: 'i_talk', s: 'When she speaks, who answers', page: () => <AmaniPage />, find: 'She speaks up|Thought or speech bubble|Who answers: the AI model|How she teaches|What she remembers: memory|AI keys: Gemini, Groq, OpenRouter' },
  { id: 'safe', t: 'Copies', pic: 'i_safe', s: 'Copies, and what you deleted', page: () => <Copies />, find: 'Save a copy of all|Send a copy|Open a saved copy|Daily copies|Recently deleted|Notebooks from the old app' },
  { id: 'packs', t: 'On this phone', pic: 'i_down', s: 'Lessons and classes, by themselves', go: 'packs', find: 'Lessons on this phone|Look for newer lessons|Download every topic|Make every class' },
  { id: 'tell', t: 'Messages', pic: 'i_dawn', s: 'What is ready, one word a day', page: () => <Messages />, find: 'Notifications and reminders|When something is ready|Amani, once a day|At what time' },
  { id: 'app', t: 'The app', pic: 'i_gear', s: 'Updates, the welcome tour', page: () => <App />, find: 'Updates|Version|Watch the welcome tour again|Show me round a notebook|Guided tour|For testing' },
];
export const openSet = (x: Section) => push(x.go ? { kind: x.go } : { kind: 'set', what: x.id });

export function SetPage({ id }: { id: string }) {
  const x = SETS.find(s => s.id === id && s.page) ?? SETS[0];
  return <Panel title={x.t} id={`sh-set-${x.id}`} pic={x.pic}>{x.page!()}</Panel>;
}

export function Settings() {
  const d = useData();
  const [q, setQ] = useState('');
  const name = (d.name || '').trim(), cls = (d as unknown as { cls?: string }).cls ?? 'SS1';
  const want = q.trim().toLowerCase();
  const hits = !want ? [] : SETS.flatMap(x => [x.t, ...x.find.split('|')].filter(t => t.toLowerCase().includes(want) || (t === x.t && x.s.toLowerCase().includes(want))).slice(0, 3).map(t => ({ x, t })));
  return (
    <Panel title="Settings" id="sh-settings-title">
      <label className="sh-find">
        <Icon name="find" size={20} width={1.9} />
        <input type="search" aria-label="Find a setting" placeholder="Dark, voice, keys…" value={q} autoComplete="off" onChange={e => setQ(e.target.value)} />
      </label>
      {want ? (
        <div className="sh-group">
          {hits.map(h => <Row key={h.x.id + h.t} pic={ART(h.x.pic)} className="find" title={h.t} sub={h.t === h.x.t ? h.x.s : h.x.t} onClick={() => openSet(h.x)} />)}
          {!hits.length && <p className="sh-say">Nothing here is called “{q.trim()}”.</p>}
        </div>
      ) : (
        <>
          <button className="sh-me" onClick={() => push({ kind: 'name' })}>
            <span>{name ? name[0].toUpperCase() : <Icon name="pen" size={22} width={1.9} />}</span>
            <span><b>{name || 'Type your name'}</b><small>{cls}, Science department</small></span>
            <Icon name="chevron" size={20} />
          </button>
          <div className="sh-sets">
            {SETS.map(x => (
              <button key={x.id} onClick={() => openSet(x)}>
                <img src={ART(x.pic)} alt="" />
                <b>{x.t}</b>
                <small>{x.s}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </Panel>
  );
}

/** You: the name for the greetings, and the class School opens with. */
export function NameSheet() {
  const d = useData();
  const [name, setName] = useState(d.name);
  const at = d as unknown as { cls?: string };
  const keep = () => { data().name = name.trim().slice(0, 40); changed(); };
  return (
    <Sheet title="You">
      <label className="sh-field">
        <input aria-label="Your first name" placeholder="Your first name" value={name} maxLength={40} onChange={e => setName(e.target.value)} onBlur={keep} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
      </label>
      <Chips label="Your class" items={CLASSES.map(c => ({ id: c, name: c }))} value={at.cls ?? 'SS1'} onPick={c => { (data() as unknown as { cls?: string }).cls = c; changed(); }} />
      <button className="sh-cta" onClick={() => { keep(); pop(); }}>Done</button>
    </Sheet>
  );
}

function Message() {
  const m = safe().msg;
  return m ? <p className="sh-msg" role="status" aria-live="polite">{m}</p> : null;
}

export function Backups() {
  useData();
  const api = safeApi();
  const list = safe().backups;
  return (
    <Panel title="Daily copies" id="sh-backups-title">
      <p className="sh-note">One copy of all your notebooks for each of the last 7 days you used the app. Bringing a notebook back adds it as a new notebook; nothing is replaced.</p>
      <Message />
      {list === null ? (
        <p className="sh-note">Reading…</p>
      ) : list.length ? (
        list.map(day => (
          <div key={day.key} className="sh-dayset">
            <b className="sh-day">{api?.niceDate(day.at)}</b>
            {day.books.map(b => (
              <div key={b.id} className="sh-saferow">
                <span>
                  {b.title} <small>{b.pages} page{b.pages === 1 ? '' : 's'}</small>
                </span>
                <button className="sh-pill soft" onClick={() => api?.restoreBackup(day.key, b.id)}>Bring back</button>
              </div>
            ))}
          </div>
        ))
      ) : (
        <p className="sh-note">No daily copies yet. One is made the first time you write on a new day.</p>
      )}
    </Panel>
  );
}

export function Trash() {
  const d = useData();
  const api = safeApi();
  return (
    <Panel title="Recently deleted" id="sh-trash-title">
      <p className="sh-note">Deleted notebooks stay here for 30 days, then they are gone.</p>
      <Message />
      {d.trash.length ? (
        <div className="sh-group pad">
          {d.trash.map(t => (
            <div key={t.book.id} className="sh-saferow">
              <span>
                {t.book.title} <small>deleted {api?.niceDate(t.at)}</small>
              </span>
              <span className="sh-saferow-acts">
                <button className="sh-pill soft" onClick={() => api?.untrash(t.book.id)}>Bring back</button>
                <button className="sh-link danger" onClick={() => api?.purge(t.book.id)}>Delete now</button>
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="sh-note">Nothing here.</p>
      )}
    </Panel>
  );
}

export function OldBooks() {
  useData();
  const api = safeApi();
  const until = api?.oldUntil() ?? 0;
  return (
    <Panel title="Notebooks from the old app" id="sh-old-title">
      <div className="sh-tip">
        <Icon name="book" size={20} width={1.9} />
        <span>StudyFolio 0.7 starts with a clean shelf. The notebooks you wrote before are still on this phone, untouched, until {api?.niceDate(until)}. Then they are deleted.</span>
      </div>
      <div className="sh-group">
        <Row title="Save a copy of them" sub="A file you keep on Google Drive or WhatsApp" onClick={() => api?.exportOld()} />
        <Row title="Bring them into this app" sub="As new notebooks; the old ones stay as they are" onClick={() => api?.bringOld()} />
      </div>
      <Message />
      <p className="sh-note">Bringing them over turns every note into the new kind of page. Fractions, powers and roots come across; anything the new pages cannot draw yet is kept as plain text, never dropped. Boxes, underlines and ink colours come back in a later update.</p>
    </Panel>
  );
}
