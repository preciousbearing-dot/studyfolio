/* StudyFolio's shell. It draws every screen in #shell: the splash, the welcome tour, Home, Library, School,
   Classroom, Settings and their sheets, and the motion of a notebook opening and closing. The notebook page itself
   is drawn by the app core (src/js, js/nb2.js) in #app. The core talks to the shell through window.SHELL. */
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './shell.css';
import './app.css';
import './lesson.css';
import './board.css';
import './screens.css';
import './amani.css';
import { Amani, amaniBack, explain, leave } from './Amani';
import { Arrange } from './Arrange';
import { BOOK, ART, preload } from './art';
import { BookMenu, CoverSheet, DeleteSheet, MoveSheet, PdfSheet, RenameSheet } from './BookMenu';
import { setTextures } from './covers';
import { placeAll } from './data';
import { FlyingBook, bookClosed, openBook } from './Fly';
import { Home, Nav, PlusSheet, Questions } from './Home';
import { data, saveSettings, settings } from './legacy';
import { madeClasses } from './MakeClass';
import { LibStyle } from './LibStyle';
import { Board, Quick } from './Board';
import { Lesson, Part, Packs } from './Lesson';
import { Library } from './Library';
import { Collection, Guess, LetterPage, ProgressPage } from './Progress';
import { Find } from './Find';
import { AddFile, FileMenu, FilePage } from './Files';
import { Contents } from './Contents';
import { keepTime } from './days';
import { NewBook } from './NewBook';
import { Classroom, School, Subject } from './School';
import { AiKey, AiKeys } from './AiKeys';
import { Memory } from './Memory';
import { Backups, NameSheet, OldBooks, SetPage, Settings, Trash } from './Settings';
import { Splash } from './Splash';
import { bump, get, pop, push, set, top, useShell, type Layer, type Panel, type Phase } from './state';
import { apply } from './theme';
import { HomeBook, SizeSheet, toAgain, Topic } from './Topic';
import { Exam } from './Exam';
import { Welcome } from './Welcome';

const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** How long the splash stays at least: long enough to be seen, short enough not to be in the way. */
const SPLASH_MS = reduced ? 700 : 2200;
const FADE_MS = reduced ? 0 : 380;

let loaded = false;
let minimumPassed = false;
let tapped = false;
/** Resolved when the splash and tour are over. */
let appReady: () => void = () => {};
const inApp = new Promise<void>(resolve => {
  appReady = resolve;
});

function endSplash(): void {
  if (get().phase !== 'splash' || !loaded || !(minimumPassed || tapped)) return;
  const next: Phase = settings().tour === 1 && !get().replay ? 'app' : 'tour';
  set({ phase: next, step: 0, leaving: true });
  if (next === 'app') appReady();
  setTimeout(() => set({ leaving: false }), FADE_MS);
}

function endTour(): void {
  if (!get().replay && !data().books.length) data().guide = 1; /* a new student: the first notebook shows its keys and tools (guide.js) */
  settings().tour = 1;
  saveSettings();
  set({ phase: 'app', step: 0, replay: false });
  appReady();
}

function LayerView({ l }: { l: Layer }) {
  switch (l.kind) {
    case 'plus': return <PlusSheet />;
    case 'newbook': return <NewBook />;
    case 'menu': return <BookMenu id={l.id!} />;
    case 'rename': return <RenameSheet id={l.id!} />;
    case 'cover': return <CoverSheet id={l.id!} />;
    case 'move': return <MoveSheet id={l.id!} />;
    case 'delete': return <DeleteSheet id={l.id!} />;
    case 'arrange': return <Arrange />;
    case 'libstyle': return <LibStyle />;
    case 'settings': return <Settings />;
    case 'appearance': return <SetPage id="look" />;
    case 'set': return <SetPage id={l.what ?? 'look'} />;
    case 'name': return <NameSheet />;
    case 'backups': return <Backups />;
    case 'trash': return <Trash />;
    case 'ai': return <AiKeys />;
    case 'memory': return <Memory />;
    case 'exam': return <Exam />;
    case 'aikey': return <AiKey id={l.what ?? ''} />;
    case 'old': return <OldBooks />;
    case 'packs': return <Packs />;
    case 'subject': return <Subject />;
    case 'progress': return <ProgressPage />;
    case 'collection': return <Collection />;
    case 'letter': return <LetterPage />;
    case 'guess': return <Guess />;
    case 'find': return <Find />;
    case 'contents': return <Contents id={l.id!} />;
    case 'topic': return <Topic name={l.what ?? ''} />;
    case 'lesson': return <Lesson topic={l.what ?? ''} />;
    case 'part': return <Part key={l.k} topic={l.what ?? ''} id={l.k ?? ''} />;
    case 'board': return <Board key={l.k} topic={l.what ?? ''} id={l.k ?? ''} />;
    case 'quick': return <Quick key={l.k} id={l.k ?? ''} />;
    case 'homebook': return <HomeBook l={l} />;
    case 'pdf': return <PdfSheet id={l.id!} />;
    case 'size': return <SizeSheet id={l.id!} />;
    case 'questions': return <Questions page={l.what === 'page'} />;
    case 'addfile': return <AddFile />;
    case 'file': return <FilePage key={l.what} id={l.what ?? ''} />;
    case 'filemenu': return <FileMenu id={l.what ?? ''} />;
  }
}

function Screens() {
  return useShell().book ? null : <Frame />;
}
function Frame() {
  const s = useShell();
  /* back from a notebook the shelf is simply there: a screen that moved in as well would move the place the book flies to */
  const still = useRef(s.fly?.phase === 'closing' ? s.view : null);
  if (still.current !== s.view) still.current = null;
  const View = { home: Home, library: Library, school: School, classroom: Classroom }[s.view];
  return (
    <div className={'sh-app' + (still.current ? ' still' : '')} data-view={s.view}>
      <View key={s.view} />
      <Nav />
      {s.layers.map((l, i) => (
        <LayerView key={i + l.kind} l={l} />
      ))}
    </div>
  );
}

/** Something he waited for is ready: a small card at the top, for a few seconds; a touch takes him there. */
function Note() {
  const [n, setN] = useState<{ title: string; text: string; go: string; at: number } | null>(null);
  useEffect(() => {
    const f = (e: Event) => setN({ ...(e as CustomEvent<{ title: string; text: string; go: string }>).detail, at: Date.now() });
    addEventListener('sf-note', f);
    return () => removeEventListener('sf-note', f);
  }, []);
  useEffect(() => {
    if (!n) return;
    const t = setTimeout(() => setN(null), 7000);
    return () => clearTimeout(t);
  }, [n]);
  if (!n) return null;
  return <button key={n.at} className="sh-notecard" role="status" onClick={() => { setN(null); shell.go(n.go); }}><b>{n.title}</b><small>{n.text}</small></button>;
}

function App() {
  const s = useShell();
  /* index.html shows a plain dark cover (#boot) until this first draw, so nothing else flashes first. */
  useEffect(() => document.getElementById('boot')?.remove(), []);
  /* watched again: the splash stays as long as when the app starts, then the tour */
  useEffect(() => {
    if (!s.replay) return;
    preload([1, 2, 3].map(i => ART(`tour${i}`)));
    const t = setTimeout(endSplash, SPLASH_MS);
    return () => clearTimeout(t);
  }, [s.replay]);
  return (
    <>
      {s.phase !== 'splash' && <Screens />}
      {s.fly && <FlyingBook key={s.fly.id + s.fly.phase} {...s.fly} done={s.book && s.fly.phase === 'opening'} />}
      {s.phase === 'app' && <Amani />}
      {s.phase === 'app' && <Note />}
      {s.phase === 'tour' && <Welcome step={s.step} onStep={step => set({ step })} onDone={endTour} />}
      {(s.phase === 'splash' || s.leaving) && (
        <Splash
          leaving={s.leaving}
          onTap={() => {
            tapped = true;
            endSplash();
          }}
        />
      )}
    </>
  );
}

/** What the old shell (src/js) may call. */
export interface Shell {
  /** Android back: true if the new shell used the press (closed a panel, went back a slide). */
  back(): boolean;
  /** Opens a panel drawn by the new shell. */
  open(panel: Panel): void;
  /** The saved data changed: draw again. */
  refresh(): void;
  /** A notebook page closed: the book flies back to its place. */
  closed(id: number): void;
  /** Opens a notebook as if its cover were tapped (tests, and Load test notebook). */
  openBook(id: number, pg?: number): void;
  /** Recolours the app for the saved theme (cheap when nothing changed). */
  applyTheme(): void;
  /** 'splash', 'tour' or 'app' (tests read it too). */
  phase(): Phase;
  /** Called by the old shell once the notebooks and settings have been read from the phone. */
  loaded(): void;
  /** Goes to what a message was about: 'class:indices/divide', 'book:3', 'school', 'work', 'home'. */
  go(to: string): void;
  /** Resolves when the splash and the welcome tour are over (the update check waits for it). */
  whenApp(): Promise<void>;
  explain(o: unknown): void;
  learn(topic: string, part: string): void;
}


const shell: Shell = {
  back() {
    const s = get();
    if (s.phase === 'splash') return true;
    if (s.phase === 'tour') {
      if (s.step === 0) {
        if (!s.replay) return false;
        endTour(); /* only watching it again: back to Settings, not out of the app */
        return true;
      }
      set({ step: s.step - 1 });
      return true;
    }
    if (amaniBack()) return true; /* her chat, before what lies under it */
    if (s.fly) return true; /* a book is flying: wait for it */
    if (s.book) return false; /* the page's own layers, then it closes (src/js/back.js) */
    if (s.layers.length) {
      pop();
      return true;
    }
    if (s.view !== 'home') {
      set({ view: 'home' });
      return true;
    }
    return false;
  },
  open(panel) {
    push({ kind: panel });
  },
  refresh() {
    if (get().fly?.phase === 'opening') return; /* the page is being drawn under a flying book: the shelf behind is about to go */
    placeAll();
    bump();
  },
  closed: bookClosed,
  openBook: (id, pg) => openBook(id, null, pg),
  applyTheme: apply,
  phase: () => get().phase,
  loaded() {
    if (loaded) return;
    loaded = true;
    apply();
    placeAll();
    bump();
    if (settings().tour !== 1) preload([1, 2, 3].map(i => ART(`tour${i}`)));
    endSplash();
  },
  explain,
  learn(topic, part) {
    leave('school', [{ kind: 'subject' }, { kind: 'topic', what: topic }, ...(part ? [{ kind: 'lesson', what: topic }, { kind: 'part', what: topic, k: part }] as const : [])]);
  },
  whenApp: () => inApp,
  go(to) {
    const [k, v = ''] = to.split(':'), subject = { kind: 'subject' } as const;
    if (k === 'class') {
      const [pack, part] = v.split('/'), c = madeClasses().find(([x]) => x === v)?.[1];
      if (c) leave('school', [subject, { kind: 'topic', what: c.topic }, { kind: 'board', what: `${c.topic}#${pack}`, k: part }]);
    } else if (k === 'book') {
      const id = Number(v);
      if (!data().books.some(b => b.id === id) || get().book) return;
      set({ layers: [] });
      openBook(id, null);
    } else if (k === 'work') leave(get().view, [{ kind: 'packs' }]);
    else if (k === 'again') void toAgain();
    else if (k === 'school') leave('school', [subject]);
    else if (k === 'home') leave('home', []);
  },
};
(window as unknown as { SHELL: Shell }).SHELL = shell;

/* his time at it, for his progress; a class or a revision goes on without a touch */
keepTime(() => ['board', 'quick'].includes(top()?.kind ?? ''), saveSettings);

const host = document.getElementById('shell');
setTextures();
if (host) {
  createRoot(host).render(<App />);
  preload([BOOK]);
  setTimeout(() => {
    minimumPassed = true;
    endSplash();
  }, SPLASH_MS);
}
