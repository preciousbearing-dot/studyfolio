/* The welcome tour, in the brand's own pictures: three with a short line each, then Amani asks his name and class. Swipe or touch Next;
   Skip ends it. Both answers can be left out, and changed later in Settings. */
import { useRef, useState } from 'react';
import { Face } from './Amani';
import { ART } from './art';
import { CLASSES } from './data';
import { data } from './legacy';

export const SLIDES = [
  { title: 'Think clearly. Learn deeply.', text: 'All your exercise books, on your phone. Fractions, powers and roots sit on the blue lines, as on paper.' },
  { title: 'Work through every idea.', text: 'Keys made for maths, a hand that writes with you, and a check on every line of your working.' },
  { title: 'Keep it within reach.', text: 'Notebooks, lessons and classes in one place. Your work stays on this phone.' },
  { title: 'I am Amani. What do I call you?', text: '' },
] as const;

type Who = { name?: string; cls?: string };
export function Welcome({ step, onStep, onDone }: { step: number; onStep: (n: number) => void; onDone: () => void }) {
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [name, setName] = useState(() => data().name ?? ''), [cls, setCls] = useState(() => (data() as Who).cls ?? 'SS1');
  const last = step === SLIDES.length - 1, slide = SLIDES[step];
  const next = () => {
    if (!last) return onStep(step + 1);
    const d = data() as Who;
    d.name = name.trim().slice(0, 40);
    d.cls = cls;
    onDone();
  };
  return (
    <div
      className="sh-tour" data-n={step}
      onPointerDown={e => { swipe.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={e => {
        const s = swipe.current;
        swipe.current = null;
        if (!s) return;
        const dx = e.clientX - s.x, dy = e.clientY - s.y;
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        if (dx < 0 && !last) onStep(step + 1);
        if (dx > 0 && step > 0) onStep(step - 1);
      }}
      onPointerCancel={() => { swipe.current = null; }}
    >
      <div className="sh-tourpic" aria-hidden="true">
        {[1, 2, 3].map(i => <img key={i} src={ART(`tour${i}`)} alt="" draggable={false} className={step === i - 1 ? 'on' : step > i - 1 ? 'was' : ''} />)}
        {last && <div className="sh-tourface"><Face n={150} /></div>}
      </div>
      {!last && <button className="sh-skip" onClick={onDone}>Skip</button>}
      <form className="sh-tourtext" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
        <div aria-live="polite">
          <h1 key={'h' + step} className="sh-up">{slide.title}</h1>
          {slide.text && <p key={'p' + step} className="sh-up2">{slide.text}</p>}
        </div>
        {last && (
          <div className="sh-up2">
            <input aria-label="Your name" placeholder="Your name" value={name} maxLength={40} autoComplete="off" enterKeyHint="done" onChange={e => setName(e.target.value)} />
            <div className="sh-chips" role="radiogroup" aria-label="Your class">
              {CLASSES.filter(c => /^SS/.test(c)).map(c => <button type="button" key={c} role="radio" aria-checked={c === cls} className={'sh-chip' + (c === cls ? ' on' : '')} onClick={() => setCls(c)}>{c}</button>)}
            </div>
          </div>
        )}
      </form>
      <div className="sh-tourfoot">
        <div className="sh-dots" role="img" aria-label={`Step ${step + 1} of ${SLIDES.length}`}>{SLIDES.map((_, i) => <i key={i} className={i === step ? 'on' : ''} />)}</div>
        <button className="sh-next" onClick={next}>{last ? 'Begin' : 'Next'}</button>
      </div>
    </div>
  );
}
