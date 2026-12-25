/* Opening and closing a notebook. Tap: the book lifts off its shelf and grows into the page while its cover swings open
   on the spine. Back: the same, the other way, into the exact place it came from. With "reduce motion" on the phone, both
   become a short fade.
   It must never stutter, on any phone, so there are three rules. (1) Only transform and opacity move: the phone's graphics
   chip carries the book, and nothing is laid out or painted again on the way. (2) The real page is drawn under the flying
   book just after it has left, so it is there when the book lands: a long page makes the book wait open, never jerk.
   (3) The cover is painted once, at the size it has on the shelf, and only grown. */
import { useLayoutEffect, useState, type CSSProperties } from 'react';
import { Cover, subline } from './covers';
import { bookById } from './data';
import { open } from './legacy';
import { get, set, type Layer, type Rect } from './state';

export const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** How long the book is in the air: to the page, and back to its shelf. */
export const OPEN_MS = reduced ? 120 : 460;
export const CLOSE_MS = reduced ? 180 : 430;
const FADE_MS = reduced ? 120 : 150;

const rectOf = (el: Element | Rect | null | undefined): Rect | null => {
  if (!el) return null;
  if (!(el instanceof Element)) return el;
  const r = el.getBoundingClientRect();
  return r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
};

let timer = 0;
/** Opens a notebook from the element that was tapped (its cover), at a page or where it was left. */
export function openBook(id: number, from?: Element | Rect | null, pg?: number, after?: Layer[]): void {
  if (get().fly || get().book || !bookById(id)) return;
  clearTimeout(timer);
  if (after) {
    /* from a topic of School: at once, and back to it on closing */
    if (open(id, pg)) set({ book: true, layers: [], after });
    return;
  }
  const start = performance.now();
  set({ fly: { id, phase: 'opening', from: rectOf(from) } });
  /* two frames on, the book is in the hands of the graphics chip: the page can be drawn without holding it up */
  afterFrames(2, () => {
    if (!open(id, pg)) return set({ fly: null });
    timer = window.setTimeout(() => {
      set({ book: true, layers: [] });
      timer = window.setTimeout(() => set({ fly: null }), FADE_MS);
    }, Math.max(0, OPEN_MS - (performance.now() - start)));
  });
}
/** After n drawn frames, or a moment later where nothing is being drawn. */
function afterFrames(n: number, then: () => void): void {
  let left = n, done = false;
  const go = () => { if (!done) { done = true; clearTimeout(late); then(); } };
  const late = window.setTimeout(go, 120);
  const step = () => (--left < 0 ? go() : requestAnimationFrame(step));
  step();
}

/** Where an element is on the screen now. */
export const placeOf = (el: Element | null | undefined): Rect | null => rectOf(el);

/** Called by the app core when a notebook page closes. */
export function bookClosed(id: number): void {
  clearTimeout(timer);
  const after = get().after;
  if (after) return set({ book: false, layers: after, after: null, fly: null });
  set({ book: false, fly: bookById(id) ? { id, phase: 'closing', from: null } : null });
  timer = window.setTimeout(() => set({ fly: null }), CLOSE_MS);
}

/** The full-screen frame the book flies into (the app is at most 460 px wide, centred). */
function screenRect(): Rect {
  const w = Math.min(window.innerWidth, 460);
  return { x: (window.innerWidth - w) / 2, y: 0, w, h: window.innerHeight };
}

export function FlyingBook({ id, phase, from, done }: { id: number; phase: 'opening' | 'closing'; from: Rect | null; done?: boolean }) {
  const b = bookById(id);
  /* closing: the place to fly back to is measured once the shelf is drawn again */
  const [to, setTo] = useState<Rect | null>(from);
  const [shown, setShown] = useState(phase === 'opening');
  useLayoutEffect(() => {
    if (phase !== 'closing') return;
    const el = document.querySelector(`#shell [data-book="${id}"]`);
    setTo(rectOf(el));
    setShown(true);
  }, [phase, id]);
  if (!b || !shown) return null;
  const full = screenRect();
  const paper = b.looks?.[b.pids?.[b.last] ?? '']?.paper ?? b.paper;   /* the page he is opening or leaving */
  const slot = to ?? from;
  const at = slot ?? { x: full.x + full.w / 2 - 47, y: full.y + full.h / 2 - 64, w: 94, h: 128 };
  /* the paper is as large as the screen and starts small; the cover is as large as on the shelf and grows */
  const style = {
    '--x': `${at.x}px`, '--y': `${at.y}px`, '--w': `${at.w}px`, '--h': `${at.h}px`,
    '--fx': `${full.x}px`, '--fw': `${full.w}px`, '--fh': `${full.h}px`,
    '--sx': at.w / full.w, '--sy': at.h / full.h, '--gx': full.w / at.w, '--gy': full.h / at.h,
    '--k': full.w / 360,
  } as CSSProperties;
  /* closed with the phone on its side (EDGE-30): the shelves turn upright meanwhile, so there is no place to fly to yet */
  const kind = reduced || !slot || (phase === 'closing' && document.documentElement.hasAttribute('data-wide')) ? ' fade' : '';
  return (
    <div className={'sh-flylayer' + (done ? ' out' : '')} aria-hidden="true">
      <div className={'sh-dim ' + phase} />
      <div className={`sh-fly ${phase}${kind}`} style={style}>
        <div className={'sh-fly-paper paper-' + paper} />
        <div className="sh-fly-lid">
          <div className="sh-fly-board">
            <Cover kind={b.cover} title={b.title} sub={subline(b.meta, b.title)} />
          </div>
        </div>
      </div>
    </div>
  );
}
