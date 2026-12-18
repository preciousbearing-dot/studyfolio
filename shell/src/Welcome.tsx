/* The welcome tour: three pictures with a short line each. Swipe or tap Next; Skip or Get started ends it. */
import { useLayoutEffect, useRef, useState } from 'react';
import { SCENES, SCENE_H, SCENE_W } from './Scenes';

export const SLIDES = [
  {
    title: 'Think clearly. Learn deeply.',
    text: 'All your exercise books, on your phone. Fractions, powers and roots sit neatly on the blue lines, just like on paper.',
  },
  {
    title: 'Work through every idea.',
    text: 'Keyboards made for maths and science, a hand that writes with you, and a check on every line of your working.',
  },
  {
    title: 'Keep knowledge within reach.',
    text: 'Every notebook, lesson and past question in one place. Your work stays on your phone.',
  },
] as const;

/** Scales the 390 x 520 picture to cover the space above the sheet, cropping evenly at the sides. */
function useCover() {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ s: 1, x: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const s = Math.max(w / SCENE_W, h / SCENE_H);
      setFit({ s, x: (w - SCENE_W * s) / 2 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, fit };
}

export function Welcome({ step, onStep, onDone }: { step: number; onStep: (n: number) => void; onDone: () => void }) {
  const { ref, fit } = useCover();
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const last = step === SLIDES.length - 1;
  const Scene = SCENES[step];
  const slide = SLIDES[step];

  const next = () => (last ? onDone() : onStep(step + 1));

  return (
    <div
      className="sh-tour"
      onPointerDown={e => {
        swipe.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={e => {
        const s = swipe.current;
        swipe.current = null;
        if (!s) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        if (dx < 0 && !last) onStep(step + 1);
        if (dx > 0 && step > 0) onStep(step - 1);
      }}
      onPointerCancel={() => {
        swipe.current = null;
      }}
    >
      <div className="sh-hero" ref={ref} aria-hidden="true">
        <div
          key={step}
          className="sh-scene"
          style={{ width: SCENE_W, height: SCENE_H, transform: `translate(${fit.x}px,0) scale(${fit.s})` }}
        >
          <Scene />
        </div>
      </div>
      {!last && (
        <button className="sh-skip" onClick={onDone}>
          Skip
        </button>
      )}
      <section className="sh-sheet" aria-live="polite">
        <h1 key={'h' + step} className="sh-up">{slide.title}</h1>
        <p key={'p' + step} className="sh-up2">{slide.text}</p>
        <div className="sh-sheet-foot">
          <div className="sh-dots" role="img" aria-label={`Step ${step + 1} of ${SLIDES.length}`}>
            {SLIDES.map((_, i) => (
              <i key={i} className={i === step ? 'on' : ''} />
            ))}
          </div>
          <button className="sh-next" onClick={next}>
            {last ? 'Get started' : 'Next'}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </div>
      </section>
    </div>
  );
}
