/* Home, as the brand has it (docs/design/new-look-2): the greeting under this hour's sky, three steps for today, his progress, his
   collection, a question to sleep on and the Sunday letter; on the first day, only where to begin. Also the bottom bar and the + sheet. */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { openBook } from './Fly';
import { greet } from './greet';
import { Icon, PATHS, type IconName } from './icons';
import { data, exer, safeApi, update, showTheUpdate } from './legacy';
import { bookById, createBook, quickPage, recent, useData } from './data';
import { lastBook, letter } from './days';
import { done, goStep, usePlan } from './plan';
import { Chart, CollectionRow, SleepOn } from './Progress';
import { get, pop, push, set, useShell, type Layer, type LayerKind, type View } from './state';
import { ART } from './art';
import { useSky } from './sky';
import { BookButton, Row, Sheet } from './ui';

const LAST_GREETING = 'sf-greeting';
/** One greeting per opening of the app: it stays put while Home is showing. */
let greetedAs = '';
let greeting: ReturnType<typeof greet> | null = null;
function todaysGreeting() {
  if (greeting && greetedAs === firstName()) return greeting;
  greetedAs = firstName();
  const last = recent(1)[0];
  let previous: string | undefined;
  try {
    previous = localStorage.getItem(LAST_GREETING) ?? undefined;
  } catch {
    /* private storage off: fine */
  }
  greeting = greet({ now: new Date(), name: firstName(), last: last ? { title: last.title, at: last.used ?? 0 } : undefined, previous });
  try {
    localStorage.setItem(LAST_GREETING, greeting.key);
  } catch {
    /* ignore */
  }
  return greeting;
}
const firstName = () => (data().name || '').trim().split(/\s+/)[0] ?? '';
/** Tapping the headline shows another one. */
function another() {
  greeting = null;
  set({ rev: get().rev + 1 });
}

/** The nights and the early morning belong to the evening. */
const evening = () => { const h = new Date().getHours(); return h >= 17 || h < 4; };

export function Home() {
  const d = useData();
  const s = useShell();
  const g = useMemo(todaysGreeting, [s.rev]);
  const api = safeApi();
  const up = update();
  const sky = useSky(g.date);
  const first = !d.books.length, name = firstName();
  const l = letter();
  return (
    <main className="sh-view sh-home" aria-label="Home">
      <div className="sh-today" ref={sky.hero}>
        <div className="sh-sky" aria-hidden="true"><i className="str" /><i className="lit" /></div>
        <div className="sh-home-top">
          <button className="sh-date" onClick={sky.play} aria-label={`${g.date}. Touch to see the whole day pass`}>
            <img src={ART(sky.icon)} alt="" />
            <span ref={sky.date}>{first ? 'Your first day' : g.date}</span>
          </button>
          <button className="sh-round" aria-label="Find anything" onClick={() => push({ kind: 'find' })}>
            <Icon name="find" width={1.8} />
          </button>
          <button className="sh-round" aria-label="Settings" onClick={() => push({ kind: 'settings' })}>
            <Icon name="tune" width={1.8} />
          </button>
        </div>
        {first ? <h1 className="sh-greet">Welcome{name && <>, <i>{name}</i></>}.</h1> : (
          <h1 className="sh-greet" key={g.key} onClick={another}>
            {g.a}
            {g.n && <i>{g.n}</i>}
            {g.b}
          </h1>
        )}
        <p className="sh-ask" key={g.key + '-q'}>{first ? 'Nothing here yet, and that is the best page of all.' : g.q}</p>
      </div>

      {up.info && (
        <div className="sh-notice">
          <img src={ART('i_down')} alt="" />
          <span><b>StudyFolio {up.info.version} is ready</b></span>
          <button className="sh-pill" onClick={showTheUpdate}>See update</button>
        </div>
      )}
      {first ? <FirstDay /> : <Tonight />}
      {api?.remindBackup() && (
        <div className="sh-notice gold">
          <img src={ART('i_safe')} alt="" />
          <span><b>Keep a copy somewhere else</b><small>Your notebooks live only on this phone.</small></span>
          <span className="sh-notice-acts">
            <button className="sh-pill" onClick={() => api.exportAll()}>Save a copy</button>
            <button className="sh-pill soft" onClick={() => api.remindLater()}>Later</button>
          </span>
        </div>
      )}
      {!first && (
        <>
          <section className="sh-homeprog">
            <div className="sh-hd"><h2>Your progress</h2><button className="sh-link" onClick={() => push({ kind: 'progress' })}>See all</button></div>
            <Chart />
          </section>
          <section>
            <div className="sh-hd"><h2>Your collection</h2><button className="sh-link" onClick={() => push({ kind: 'collection' })}>See all</button></div>
            <p className="sh-stand sh-under">Every topic is a sculpture. It stays clay until you solve your way through it.</p>
            <CollectionRow />
          </section>
          <SleepOn />
          <section className="sh-group sh-lettered">
            {l ? <Row pic={ART('i_page')} title="Your week, in a letter" sub={`From Amani, ${l.date}`} onClick={() => push({ kind: 'letter' })} />
              : <div className="sh-row still"><img src={ART('i_page')} alt="" /><span className="sh-row-text"><b>Your week, in a letter</b><small>From Amani, on Sunday evening</small></span></div>}
          </section>
        </>
      )}
    </main>
  );
}

/** Three small steps for this evening (or this day): his own page, a class, some questions. */
function Tonight() {
  const s = useShell();
  const { steps, at } = usePlan(s);
  const book = useRef<HTMLDivElement>(null);
  const b = bookById(steps.find(x => x.k === 'page')?.id) ?? lastBook() ?? data().books[0];
  const is = steps.map(x => at !== Infinity && done(x, at)), next = is.indexOf(false), started = at !== Infinity, left = steps.reduce((n, x, i) => n + (is[i] ? 0 : x.m), 0);
  const cover = () => book.current?.querySelector('[data-book]');
  const all = started && next < 0;
  return (
    <section className="sh-ton">
      <div className="sh-hd">
        <h2>{all ? (evening() ? 'Done for tonight' : 'Done for today') : started ? 'Go on' : evening() ? 'For tonight' : 'For today'}</h2>
        {left > 0 && <span>About {left} minutes</span>}
      </div>
      <div className="sh-tg">
        <div ref={book}>{b && <BookButton b={b} away={s.fly?.id === b.id} onOpen={el => openBook(b.id, el)} onHold={() => push({ kind: 'menu', id: b.id })} className="sh-continue-book" />}</div>
        <ol>
          {steps.map((x, i) => (
            <li key={x.k + (x.key ?? x.sid ?? x.pid)} className={is[i] ? 'done' : ''}>
              <button onClick={() => goStep(steps, i, x.k === 'page' ? cover() : null)}><b>{x.t}</b><small>{x.s}, {x.m} min</small></button>
            </li>
          ))}
        </ol>
      </div>
      {all ? <p className="sh-stand">That was everything. Whatever you add now is extra.</p>
        : steps.length > 0 && <button className="sh-cta big sh-begin" onClick={() => goStep(steps, Math.max(0, next), steps[Math.max(0, next)].k === 'page' ? cover() : null)}>{started && next > 0 ? `Go on with step ${next + 1}` : 'Begin'}</button>}
    </section>
  );
}

/** Before there is a notebook. */
function FirstDay() {
  return (
    <>
      <button className="sh-mathtile sh-firstbook" onClick={() => push({ kind: 'newbook' })}>
        <img src={ART('tour1')} alt="" />
        <span><b>Your first notebook</b><small>Give it a name and a cover</small></span>
      </button>
      <section className="sh-group sh-firstrows">
        <Row pic={ART('bases')} title="Or begin with a topic" sub="SS1 opens with Number bases" onClick={() => set({ view: 'school' })} />
        <Row pic={ART('i_cam')} title="Or bring your homework" sub="Snap, paste or type its questions" onClick={() => push({ kind: 'questions' })} />
      </section>
    </>
  );
}

const TABS: { id: View; name: string; icon: IconName }[] = [
  { id: 'home', name: 'Home', icon: 'home' },
  { id: 'library', name: 'Library', icon: 'library' },
  { id: 'school', name: 'School', icon: 'school' },
  { id: 'classroom', name: 'Class', icon: 'classroom' },
];

/** The pages of a tab that keep the bar: it lies over them. Sheets come over the bar; a lesson, a class and the like have the screen alone. */
const UNDER = new Set<LayerKind>(['settings', 'set', 'appearance', 'backups', 'trash', 'old', 'ai', 'packs', 'subject', 'topic', 'lesson', 'progress', 'collection', 'contents', 'exam']);
const SHEETS = new Set<LayerKind>(['plus', 'menu', 'rename', 'cover', 'move', 'delete', 'size', 'name', 'homebook', 'soon', 'questions', 'guess', 'find']);
export function navOver(l: Layer[]): boolean {
  const pages = l.filter(x => !SHEETS.has(x.kind));
  return pages.length > 0 && UNDER.has(pages[pages.length - 1].kind);
}
export function Nav() {
  const s = useShell();
  const plusOpen = s.layers.some(l => l.kind === 'plus');
  /* the drop of ink stands behind the tab he is on, and moves there when he changes */
  const bar = useRef<HTMLElement>(null), pill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const on = bar.current?.querySelector<HTMLElement>('.sh-tab.on'), p = pill.current;
      if (!on || !p) return;
      p.style.width = `${on.offsetWidth}px`;
      p.style.transform = `translateX(${on.offsetLeft}px)`;
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [s.view]);
  const tab = (t: (typeof TABS)[number]) => (
    <button key={t.id} className={'sh-tab' + (s.view === t.id ? ' on' : '')} aria-current={s.view === t.id ? 'page' : undefined} onClick={() => set({ view: t.id, layers: [] })}>
      <span>
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={s.view === t.id ? 1.9 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={PATHS[t.icon]} />
        </svg>
      </span>
      {t.name}
    </button>
  );
  return (
    <nav className={'sh-nav' + (navOver(s.layers) ? ' over' : '')} aria-label="Main" ref={bar}>
      <span className="sh-navpill" ref={pill} aria-hidden="true" />
      {tab(TABS[0])}
      {tab(TABS[1])}
      <button
        className={'sh-plus' + (plusOpen ? ' open' : '')}
        aria-label="Add: new notebook, quick page, file or question"
        aria-expanded={plusOpen}
        onClick={() => (plusOpen ? pop() : push({ kind: 'plus' }))}
      >
        <Icon name="plus" size={24} width={2} />
      </button>
      {tab(TABS[2])}
      {tab(TABS[3])}
    </nav>
  );
}

export function PlusSheet() {
  const items: { t: string; d: string; pic: string; go: () => void }[] = [
    { t: 'New notebook', d: 'Cover, paper, subject', pic: 'i_book', go: () => set({ layers: [{ kind: 'newbook' }] }) },
    {
      t: 'Quick page', d: 'Goes into Rough work', pic: 'i_page',
      go: () => {
        set({ layers: [] });
        const q = quickPage();
        openBook(q.id, null, q.pg);
      },
    },
    { t: 'Questions to solve', d: 'Snap, paste or type them', pic: 'i_cam', go: () => set({ layers: [{ kind: 'questions' }] }) },
    { t: 'Add a file', d: 'A PDF or a photo of a page', pic: 'i_file', go: () => set({ layers: [{ kind: 'soon', what: 'files' }] }) },
  ];
  return (
    <Sheet title="Start something">
      <div className="sh-sets sh-plusmenu">
        {items.map(i => (
          <button key={i.t} className="sh-plusitem" onClick={i.go}>
            <img src={ART(i.pic)} alt="" />
            <b>{i.t}</b>
            <small>{i.d}</small>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** Which notebook the questions go into; it opens asking for them. */
export function Questions() {
  const list = recent(8).filter(b => !b.rough);
  const into = (id: number) => {
    set({ layers: [] });
    exer()?.want();
    openBook(id);
  };
  return (
    <Sheet title="Where should the questions go?">
      <div className="sh-list">
        {list.map(b => (
          <button key={b.id} className="sh-listrow" onClick={() => into(b.id)}>
            <span>{b.title}</span>
            <small>{b.meta.sub}</small>
          </button>
        ))}
      </div>
      <button className="sh-dashed" onClick={() => into(createBook({ title: 'Exercises', cover: 'exercise', sub: 'Mathematics', cls: '', paper: 'ruled' }).id)}>
        <Icon name="plus" size={18} width={2.2} /> A new notebook, Exercises
      </button>
    </Sheet>
  );
}

const SOON: Record<string, { title: string; text: string }> = {
  files: { title: 'Files are coming', text: 'Soon you can keep PDFs, past questions and photos of your teacher’s notes in the Library, next to your notebooks.' },
  tutor: { title: 'The tutor is coming', text: 'Soon you can type or snap a question and get hints first, then the working, step by step. It will ask before it uses the internet.' },
};
export function Soon({ what }: { what: string }) {
  const s = SOON[what] ?? SOON.files;
  return (
    <Sheet title={s.title}>
      <p className="sh-sheet-text">{s.text}</p>
      <button className="sh-cta" onClick={() => set({ layers: [] })}>
        OK
      </button>
    </Sheet>
  );
}

