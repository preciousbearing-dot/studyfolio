/* Appearance: the theme, light or dark, the letters, the sky, and which of its two looks the notebook wears. Everything changes at once,
   on this screen too, so the choice is seen before he leaves it. */
import { useReducer, type CSSProperties } from 'react';
import { ACCENTS, FACES, HELLOS, READS, TYPES, faceById } from './brand';
import { MODES, THEMES, choice, choose, faceVars, isDark, lookNow, setLook, variables, themeById, type LookChoice } from './theme';
import { Chips, Panel } from './ui';

const vars = (v: Record<string, string>) => v as unknown as CSSProperties;

/** A corner of a notebook, small: its bar, a line of his writing and a few keys, in the look it would have. */
function Mini({ old, style }: { old?: boolean; style: CSSProperties }) {
  return (
    <span className={'sh-mini' + (old ? ' was' : '')} style={style} aria-hidden="true">
      <i className="bar" />
      <em>x² − 5x + 6 = 0</em>
      <span className="keys">{[0, 1, 2, 3, 4, 5, 6, 7].map(k => <i key={k} />)}</span>
    </span>
  );
}

export function Appearance({ onClose }: { onClose: () => void }) {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const now = choice(), l = lookNow(), dark = isDark(now.mode);
  const set = (p: Partial<Record<keyof LookChoice, string | number>>) => { setLook(p); again(); };
  const pick = (p: Parameters<typeof choose>[0]) => { choose(p); again(); };
  return (
    <Panel title="Appearance" id="sh-appearance-title" onBack={onClose}>
      <h3 className="sh-h">Theme</h3>
      <div className="sh-faces" role="radiogroup" aria-label="Theme">
        {FACES.map(f => {
          const c = dark ? f.dark : f.light;
          return (
            <button key={f.id} role="radio" aria-checked={f.id === l.face} className={'sh-face' + (f.id === l.face ? ' on' : '')} onClick={() => set({ face: f.id })}>
              <span style={{ background: c.paper, color: c.ink }} aria-hidden="true">
                <em>Aa</em>
                <i style={{ background: c.blue }} />
                <i style={{ background: c.red }} />
                <i style={{ background: c.raise, boxShadow: `inset 0 0 0 1px ${c.line}` }} />
              </span>
              <b>{f.name}</b>
              <small>{f.about}</small>
            </button>
          );
        })}
      </div>

      <h3 className="sh-h">Light or dark</h3>
      <Chips wrap label="Light or dark" items={MODES} value={now.mode} onPick={mode => pick({ mode })} />
      <p className="sh-note">With the day turns dark at seven in the evening and light at six. Auto follows your phone. The page follows the app, or keeps a light or dark of its own: choose it under Page in Aa, in any notebook.</p>

      <h3 className="sh-h">Strong colour</h3>
      <Chips wrap label="Strong colour" items={ACCENTS} value={l.accent} onPick={accent => set({ accent })} />

      <h3 className="sh-h">Letters</h3>
      <div className="sh-types" role="radiogroup" aria-label="Letters">
        {TYPES.map(t => (
          <button key={t.id} role="radio" aria-checked={t.id === l.type} className={'sh-type' + (t.id === l.type ? ' on' : '')} onClick={() => set({ type: t.id })}>
            <b style={{ fontFamily: `"${t.ui}"` }}>{t.name}</b>
            <span style={{ fontFamily: `"${t.read}", Georgia, serif` }}>Good evening.</span>
          </button>
        ))}
      </div>
      <p className="sh-sub">The greeting on Home</p>
      <Chips wrap label="The greeting on Home" items={HELLOS} value={l.hello} onPick={hello => set({ hello })} />
      <p className="sh-sub">Reading a lesson</p>
      <Chips wrap label="Reading a lesson" items={READS} value={l.read} onPick={read => set({ read })} />

      <h3 className="sh-h">The sky on Home</h3>
      <Chips label="The sky on Home" items={[{ id: '1', name: 'Follows the clock' }, { id: '0', name: 'No sky' }]} value={l.sky ? '1' : '0'} onPick={v => set({ sky: +v })} />

      <h3 className="sh-h">Your notebook</h3>
      <div className="sh-looks" role="radiogroup" aria-label="Your notebook">
        <button role="radio" aria-checked={l.nb === 'new'} className={'sh-look' + (l.nb === 'new' ? ' on' : '')} onClick={() => set({ nb: 'new' })}>
          <Mini style={vars(faceVars(faceById(l.face), dark, dark, l.accent))} />
          <b>The new look</b>
        </button>
        <button role="radio" aria-checked={l.nb === 'old'} className={'sh-look' + (l.nb === 'old' ? ' on' : '')} onClick={() => set({ nb: 'old' })}>
          <Mini old style={vars(variables(themeById(now.theme), dark))} />
          <b>As it was</b>
        </button>
      </div>
      <p className="sh-note">Only the dress changes. Every key, tab, colour dot and tool stays in its place, and so does your writing.</p>
      {l.nb === 'old' && (
        <>
          <p className="sh-sub">Its colours</p>
          <Chips wrap label="Its colours" items={THEMES} value={now.theme} onPick={theme => pick({ theme })} />
        </>
      )}
    </Panel>
  );
}
