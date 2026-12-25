/* Home: the greeting, the notebook to carry on with, School and the tutor, and a strip of the shelf.
   Also the bottom bar (Home · Library · + · School · Classroom) and the + sheet. */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { openBook } from './Fly';
import { greet } from './greet';
import { Icon, PATHS, type IconName } from './icons';
import { data, exer, safeApi, update, showTheUpdate } from './legacy';
import { createBook, quickPage, recent, useData, written } from './data';
import { get, push, set, useShell, type View } from './state';
import { ART } from './art';
import { useSky } from './sky';
import { BookButton, Sheet } from './ui';

const LAST_GREETING = 'sf-greeting';
/** One greeting per opening of the app: it stays put while Home is showing. */
let greeting: ReturnType<typeof greet> | null = null;
function todaysGreeting() {
  if (greeting) return greeting;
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

const ago = (t?: number): string => {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
};

export function Home() {
  const d = useData();
  const s = useShell();
  const g = useMemo(todaysGreeting, [s.rev]);
  const last = recent(1)[0];
  const strip = recent(4);
  const shelf = strip.length ? strip : d.books.slice(0, 4);
  const api = safeApi();
  const up = update();
  const sky = useSky(g.date);
  return (
    <main className="sh-view sh-home" aria-label="Home">
      <div className="sh-today" ref={sky.hero}>
        <div className="sh-sky" aria-hidden="true"><i className="str" /><i className="lit" /></div>
        <div className="sh-home-top">
          <button className="sh-date" onClick={sky.play} aria-label={`${g.date}. Touch to see the whole day pass`}>
            <img src={ART(sky.icon)} alt="" />
            <span ref={sky.date}>{g.date}</span>
          </button>
          <button className="sh-round" aria-label="Settings" onClick={() => push({ kind: 'settings' })}>
            <Icon name="gear" />
          </button>
        </div>
        <h1 className="sh-greet" key={g.key} onClick={another}>
          {g.a}
          {g.n && <i>{g.n}</i>}
          {g.b}
        </h1>
        <p className="sh-ask" key={g.key + '-q'}>{g.q}</p>
      </div>

      {up.info && (
        <div className="sh-notice">
          <span>StudyFolio {up.info.version} is ready.</span>
          <button className="sh-pill" onClick={showTheUpdate}>See update</button>
        </div>
      )}
      {api?.remindBackup() && (
        <div className="sh-notice gold">
          <span>Your notebooks live only on this phone. Save a copy to Google Drive or WhatsApp to keep them safe.</span>
          <span className="sh-notice-acts">
            <button className="sh-pill" onClick={() => api.exportAll()}>Save a copy</button>
            <button className="sh-link" onClick={() => api.remindLater()}>Later</button>
          </span>
        </div>
      )}

      <div className="sh-hd">
        <h2>{last ? 'Go on writing' : 'Start here'}</h2>
      </div>
      {last ? (
        <div className="sh-continue">
          <BookButton b={last} away={s.fly?.id === last.id} onOpen={el => openBook(last.id, el)} className="sh-continue-book" />
          <button className="sh-continue-text" onClick={e => openBook(last.id, e.currentTarget.parentElement?.querySelector('[data-book]'))}>
            <b>{last.title}</b>
            <span>
              {[last.meta.sub !== last.title ? last.meta.sub : '', `Page ${Math.min(last.last, last.pages.length - 1) + 1}`, ago(last.used)].filter(Boolean).join(' · ')}
            </span>
            <em>
              Open page <Icon name="arrow" size={15} width={2.2} />
            </em>
          </button>
        </div>
      ) : (
        <button className="sh-continue empty" onClick={() => push({ kind: 'newbook' })}>
          <img src={ART('tour1')} alt="" />
          <span className="sh-continue-text">
            <b>Your first notebook</b>
            <span>Pick a cover, a subject and paper.</span>
            <em>Make it <Icon name="arrow" size={15} width={2.2} /></em>
          </span>
        </button>
      )}

      {shelf.length > 0 && (
        <section className="sh-strip">
          <div className="sh-hd">
            <h2>From your shelf</h2>
            <button className="sh-link" onClick={() => set({ view: 'library' })}>See all</button>
          </div>
          <div className="sh-strip-row">
            {shelf.map(b => (
              <div key={b.id} className="sh-strip-item">
                <BookButton b={b} away={s.fly?.id === b.id} onOpen={el => openBook(b.id, el)} onHold={() => push({ kind: 'menu', id: b.id })} />
                <span>{b.title}</span>
                <small>{written(b) ? `${written(b)} page${written(b) > 1 ? 's' : ''}` : 'Empty'}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="sh-hd">
        <h2>Learn something</h2>
      </div>
      <div className="sh-pair">
        <button className="sh-card" onClick={() => set({ view: 'school' })}>
          <img src={ART('quad')} alt="" />
          <b>School</b>
          <span>Topics for SS1 to SS3, term by term</span>
        </button>
        <button className="sh-card" onClick={() => set({ view: 'classroom' })}>
          <img src={ART('maths')} alt="" />
          <b>Classroom</b>
          <span>Amani teaches at the board</span>
        </button>
      </div>
    </main>
  );
}

const TABS: { id: View; name: string; icon: IconName }[] = [
  { id: 'home', name: 'Home', icon: 'home' },
  { id: 'library', name: 'Library', icon: 'library' },
  { id: 'school', name: 'School', icon: 'school' },
  { id: 'classroom', name: 'Classroom', icon: 'classroom' },
];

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
    <nav className="sh-nav" aria-label="Main" ref={bar}>
      <span className="sh-navpill" ref={pill} aria-hidden="true" />
      {tab(TABS[0])}
      {tab(TABS[1])}
      <button
        className={'sh-plus' + (plusOpen ? ' open' : '')}
        aria-label="Add: new notebook, quick page, file or question"
        aria-expanded={plusOpen}
        onClick={() => (plusOpen ? set({ layers: [] }) : set({ layers: [{ kind: 'plus' }] }))}
      >
        <Icon name="plus" size={26} width={2.4} />
      </button>
      {tab(TABS[2])}
      {tab(TABS[3])}
    </nav>
  );
}

export function PlusSheet() {
  const items: { t: string; d: string; icon: IconName; tone: string; go: () => void }[] = [
    { t: 'New notebook', d: 'Choose a cover, a subject and paper', icon: 'book', tone: 'deep', go: () => set({ layers: [{ kind: 'newbook' }] }) },
    {
      t: 'Quick page', d: `Rough work, kept in "Rough work"`, icon: 'page', tone: 'soft',
      go: () => {
        set({ layers: [] });
        const q = quickPage();
        openBook(q.id, null, q.pg);
      },
    },
    { t: 'Questions to solve', d: 'Paste or type an exercise', icon: 'exercise', tone: 'deep', go: () => set({ layers: [{ kind: 'questions' }] }) },
    { t: 'Add a file', d: 'A PDF or a photo of a page', icon: 'upload', tone: 'soft', go: () => set({ layers: [{ kind: 'soon', what: 'files' }] }) },
    { t: 'Ask the tutor', d: 'Type or snap a question', icon: 'chat', tone: 'gold', go: () => set({ layers: [{ kind: 'soon', what: 'tutor' }] }) },
  ];
  return (
    <div className="sh-plussheet" role="dialog" aria-modal="true" aria-label="Add">
      <div className="sh-scrim blur" onClick={() => set({ layers: [] })} />
      <div className="sh-plusmenu">
        {items.map((i, n) => (
          <button key={i.t} className="sh-plusitem" style={{ animationDelay: `${0.06 + n * 0.05}s` }} onClick={i.go}>
            <span className={'sh-plusic ' + i.tone}>
              <Icon name={i.icon} size={22} />
            </span>
            <span>
              <b>{i.t}</b>
              <small>{i.d}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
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

