/* The sky over Home: it follows the clock (brand.ts skyAt), and a touch on the sun lets the whole day pass once, back to now.
   It only sets a few variables on the greeting's box, now and then; while nothing plays it costs nothing. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { skyAt } from './brand';
import { bandOf } from './greet';
import { choice, isDark, lookNow } from './theme';

const clock = (): number => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
const ICONS = ['i_moon', 'i_dawn', 'i_sun', 'i_sun', 'i_dusk', 'i_moon'];
const NAMES = ['midnight', 'early morning', 'morning', 'afternoon', 'evening', 'night'];
const DAY_MS = 9000;
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useSky(today: string) {
  const hero = useRef<HTMLDivElement>(null), date = useRef<HTMLSpanElement>(null), playing = useRef(0);
  const [icon, setIcon] = useState(ICONS[bandOf(new Date().getHours())]);
  const paint = (h: number) => {
    const el = hero.current;
    if (!el) return;
    const on = lookNow().sky, night = isDark(choice().mode), k = skyAt(h);
    const v: Record<string, string> = {
      '--s1': k.top, '--s2': k.low, '--s3': k.light, '--sx': `${(6 + k.x * 88).toFixed(1)}%`, '--sd': k.dark.toFixed(2),
      /* in a dark theme the day's sky is held back, so that the page does not glare */
      '--dim': night ? (0.42 + 0.58 * k.dark).toFixed(2) : '1', '--sat': night ? (1.9 - 0.9 * k.dark).toFixed(2) : '1',
    };
    for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    el.classList.toggle('dk', on && (night || k.dark > 0.5));
    el.classList.toggle('lt', on && !night && k.dark <= 0.5);
    (el.querySelector('.sh-sky') as HTMLElement).hidden = !on;
    setIcon(ICONS[bandOf(Math.floor(h) % 24)]);
  };
  /* drawn again with every drawing of Home: he may have changed the theme */
  useLayoutEffect(() => { if (!playing.current) paint(clock()); });
  useEffect(() => {
    const tick = () => { if (!playing.current && !document.hidden) paint(clock()); };
    const t = window.setInterval(tick, 20000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); cancelAnimationFrame(playing.current); playing.current = 0; };
  }, []);
  const stop = () => {
    cancelAnimationFrame(playing.current);
    playing.current = 0;
    paint(clock());
    if (date.current) date.current.textContent = today;
  };
  const play = () => {
    if (playing.current) return stop();
    const from = clock(), t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / DAY_MS);
      if (k >= 1 || !hero.current) return stop();
      /* with "reduce motion" the day passes in six still pictures */
      const h = (from + 24 * (calm ? Math.floor(k * 6) / 6 : k)) % 24;
      paint(h);
      if (date.current) date.current.textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}, ${NAMES[bandOf(Math.floor(h))]}`;
      playing.current = requestAnimationFrame(step);
    };
    playing.current = requestAnimationFrame(step);
  };
  return { hero, date, icon, play };
}
