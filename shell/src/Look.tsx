/* The pages of Settings that dress the app: Look (theme, light, colour, the sky), Letters, and the notebook's two looks. Everything
   changes at once, on the page itself too, so a choice is seen before he leaves it. */
import { useReducer, type CSSProperties } from 'react';
import { ACCENTS, FACES, HELLOS, READS, TYPES, faceById } from './brand';
import { MODES, THEMES, choice, choose, faceVars, isDark, lookNow, setLook, variables, themeById, type LookChoice } from './theme';
import { Chips, Op, Switch } from './ui';

const vars = (v: Record<string, string>) => v as unknown as CSSProperties;
function useLook() {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const now = choice(), l = lookNow();
  return {
    now, l, dark: isDark(now.mode),
    set: (p: Partial<Record<keyof LookChoice, string | number>>) => { setLook(p); again(); },
    pick: (p: Parameters<typeof choose>[0]) => { choose(p); again(); },
  };
}

export function LookPage() {
  const { now, l, dark, set, pick } = useLook();
  const face = faceById(l.face);
  return (
    <>
      <Op t="Theme" s="Each has its own light and its own dark">
        <div className="sh-faces" role="radiogroup" aria-label="Theme">
          {FACES.map(f => (
            <button key={f.id} role="radio" aria-checked={f.id === l.face} className={'sh-face' + (f.id === l.face ? ' on' : '')} onClick={() => set({ face: f.id })}>
              <span aria-hidden="true">
                {[f.light, f.dark].map((c, i) => (
                  <span key={i} style={{ background: c.paper, color: c.ink }}>
                    <em>Aa</em>
                    <i style={{ background: c.blue }} />
                    <i style={{ background: c.red }} />
                  </span>
                ))}
              </span>
              <b>{f.name}</b>
              <small>{f.about}</small>
            </button>
          ))}
        </div>
      </Op>
      <Op t="Light" s="With the day: dark from seven in the evening, light from six in the morning. Auto follows your phone">
        <Chips wrap label="Light or dark" items={MODES} value={now.mode} onPick={mode => pick({ mode })} />
      </Op>
      <Op t="Strong colour">
        <div className="sh-dabs" role="radiogroup" aria-label="Strong colour">
          {ACCENTS.map(a => (
            <button key={a.id} role="radio" aria-checked={a.id === l.accent} onClick={() => set({ accent: a.id })}>
              <i style={{ background: 'c' in a ? a.c[dark ? 1 : 0] : (dark ? face.dark : face.light).blue }} />
              {a.name}
            </button>
          ))}
        </div>
      </Op>
      <Switch t="The sky on Home" s="Early morning to midnight, by the clock of your phone" on={l.sky} onPick={v => set({ sky: v ? 1 : 0 })} />
    </>
  );
}

export function LettersPage() {
  const { l, set } = useLook();
  return (
    <>
      <Op t="The app speaks in">
        <div className="sh-types" role="radiogroup" aria-label="Letters">
          {TYPES.map(t => (
            <button key={t.id} role="radio" aria-checked={t.id === l.type} className={'sh-type' + (t.id === l.type ? ' on' : '')} onClick={() => set({ type: t.id })}>
              <b style={{ fontFamily: `"${t.ui}"` }}>{t.name}</b>
              <span style={{ fontFamily: `"${t.read}", Georgia, serif` }}>Good evening.</span>
            </button>
          ))}
        </div>
      </Op>
      <Op t="The greeting on Home">
        <p className="sh-sayhello" aria-hidden="true">Good evening, <i>you</i>.</p>
        <Chips wrap label="The greeting on Home" items={HELLOS} value={l.hello} onPick={hello => set({ hello })} />
      </Op>
      <Op t="Reading a lesson">
        <p className="sh-sayread" aria-hidden="true">When a product of two brackets is 0, one of the brackets is 0.</p>
        <Chips wrap label="Reading a lesson" items={READS} value={l.read} onPick={read => set({ read })} />
      </Op>
    </>
  );
}

/** A corner of a notebook, small: its bar, a line of his writing and a few keys, in the look it would have. */
function Mini({ old, night, style }: { old?: boolean; night?: boolean; style: CSSProperties }) {
  return (
    <span className={'sh-mini' + (old ? ' was' : '') + (night ? ' night' : '')} style={style} aria-hidden="true">
      <i className="bar" />
      <em>x² − 5x + 6 = 0</em>
      <span className="keys">{[0, 1, 2, 3, 4, 5, 6, 7].map(k => <i key={k} />)}</span>
    </span>
  );
}
/** Which of its two looks the notebook wears. */
export function NotebookLook() {
  const { now, l, dark, set, pick } = useLook();
  return (
    <>
      <Op t="The look of the notebook" s="The same page, size, keys and places. Only the dress changes">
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
      </Op>
      <Op t="The keyboard" s="Every key stays in its place. The Night Dial is the same in every theme">
        <div className="sh-looks" role="radiogroup" aria-label="The keyboard">
          {(['theme', 'dial'] as const).map(k => (
            <button key={k} role="radio" aria-checked={l.keys === k} className={'sh-look' + (l.keys === k ? ' on' : '')} onClick={() => set({ keys: k })}>
              <Mini old={l.nb === 'old'} night={k === 'dial'} style={vars(l.nb === 'old' ? variables(themeById(now.theme), dark) : faceVars(faceById(l.face), dark, dark, l.accent))} />
              <b>{k === 'dial' ? 'The Night Dial' : 'In your theme'}</b>
            </button>
          ))}
        </div>
      </Op>
      {l.nb === 'old' && (
        <Op t="Its colours">
          <Chips wrap label="Its colours" items={THEMES} value={now.theme} onPick={theme => pick({ theme })} />
        </Op>
      )}
    </>
  );
}
