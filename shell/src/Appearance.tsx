/* Appearance: the theme and light or dark mode, with a live preview of a notebook page. */
import { useState } from 'react';
import { MODES, THEMES, choice, choose, isDark, type Mode, type ThemeId } from './theme';

function Preview({ dark }: { dark: boolean }) {
  return (
    <div className={'sh-prev' + (dark ? ' dark' : '')} aria-hidden="true">
      <div className="sh-prev-page">
        <div className="sh-prev-line">Solve for x</div>
        <div className="sh-prev-line">
          <span className="sh-frac big">
            <span>3x</span>
            <i />
            <span>4</span>
          </span>
          &nbsp;+ 2 = 11
        </div>
        <div className="sh-prev-line">
          x = 12 <span className="sh-prev-caret" />
        </div>
      </div>
    </div>
  );
}

export function Appearance({ onClose }: { onClose: () => void }) {
  const [now, setNow] = useState(choice);
  const pick = (next: { theme?: ThemeId; mode?: Mode }) => {
    choose(next);
    setNow(choice());
  };
  const dark = isDark(now.mode);

  return (
    <div className="sh-panel" role="dialog" aria-modal="true" aria-labelledby="sh-appearance-title">
      <header className="sh-bar">
        <button className="sh-back" onClick={onClose} aria-label="Back">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <h2 id="sh-appearance-title">Appearance</h2>
      </header>
      <div className="sh-scroll">
        <Preview dark={dark} />

        <h3 className="sh-h">Theme</h3>
        <div className="sh-themes" role="radiogroup" aria-label="Theme">
          {THEMES.map(t => {
            const L = dark ? t.dark : t.light;
            const on = t.id === now.theme;
            return (
              <button key={t.id} role="radio" aria-checked={on} className={'sh-theme' + (on ? ' on' : '')} onClick={() => pick({ theme: t.id })}>
                <span className="sh-swatch" style={{ background: L.bg, borderColor: L.line }} aria-hidden="true">
                  <i style={{ background: L.primary }} />
                  <i style={{ background: L.accent }} />
                  <i style={{ background: L.surface, borderColor: L.line }} />
                </span>
                <b>{t.name}</b>
                <small>{t.about}</small>
              </button>
            );
          })}
        </div>

        <h3 className="sh-h">Mode</h3>
        <div className="sh-seg" role="radiogroup" aria-label="Light or dark">
          {MODES.map(m => (
            <button key={m.id} role="radio" aria-checked={m.id === now.mode} className={m.id === now.mode ? 'on' : ''} onClick={() => pick({ mode: m.id })}>
              {m.name}
            </button>
          ))}
        </div>
        <p className="sh-note">Auto follows your phone’s own light or dark setting. The page follows the app, or keeps a light or dark of its own: choose it under Page in Aa, in any notebook.</p>
      </div>
    </div>
  );
}
