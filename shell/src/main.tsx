/* StudyFolio's new shell. It draws over the old screens (src/js) in #shell and, for now, owns:
   the splash, the welcome tour, the Appearance panel and the theme colours.
   The old shell talks to it through window.SHELL (see the Shell interface below). */
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './shell.css';
import { Appearance } from './Appearance';
import { BOOK, DESK, HAND, SHELF, preload } from './art';
import { saveSettings, settings } from './legacy';
import { Splash } from './Splash';
import { get, set, useShell, type Panel, type Phase } from './state';
import { apply } from './theme';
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
  const next: Phase = settings().tour === 1 ? 'app' : 'tour';
  set({ phase: next, step: 0, leaving: true });
  if (next === 'app') appReady();
  setTimeout(() => set({ leaving: false }), FADE_MS);
}

function endTour(): void {
  settings().tour = 1;
  saveSettings();
  set({ phase: 'app', step: 0 });
  appReady();
}

function App() {
  const s = useShell();
  /* index.html shows a plain dark cover (#boot) until this first draw, so nothing else flashes first. */
  useEffect(() => document.getElementById('boot')?.remove(), []);
  return (
    <>
      {s.phase === 'tour' && <Welcome step={s.step} onStep={step => set({ step })} onDone={endTour} />}
      {s.panel === 'appearance' && <Appearance onClose={() => set({ panel: null })} />}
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
  open(panel: Exclude<Panel, null>): void;
  /** Recolours the app for the saved theme (cheap when nothing changed). */
  applyTheme(): void;
  /** 'splash', 'tour' or 'app' (tests read it too). */
  phase(): Phase;
  /** Called by the old shell once the notebooks and settings have been read from the phone. */
  loaded(): void;
  /** Resolves when the splash and the welcome tour are over (the update check waits for it). */
  whenApp(): Promise<void>;
}


const shell: Shell = {
  back() {
    const s = get();
    if (s.panel) {
      set({ panel: null });
      return true;
    }
    if (s.phase === 'splash') return true;
    if (s.phase === 'tour' && s.step > 0) {
      set({ step: s.step - 1 });
      return true;
    }
    return false;
  },
  open(panel) {
    set({ panel });
  },
  applyTheme: apply,
  phase: () => get().phase,
  loaded() {
    if (loaded) return;
    loaded = true;
    apply();
    if (settings().tour !== 1) preload([DESK, HAND, SHELF]);
    endSplash();
  },
  whenApp: () => inApp,
};
(window as unknown as { SHELL: Shell }).SHELL = shell;

const host = document.getElementById('shell');
if (host) {
  createRoot(host).render(<App />);
  preload([BOOK]);
  setTimeout(() => {
    minimumPassed = true;
    endSplash();
  }, SPLASH_MS);
}
