/* Opening and closing a notebook. Tap: the book lifts off its shelf, flies to fill the screen and its cover swings
   open on the spine to show the page. Back: the cover swings shut and the book shrinks into the exact place it came
   from. With "reduce motion" on the phone, both become a short fade. */
import { useLayoutEffect, useState, type CSSProperties } from 'react';
import { Cover, subline } from './covers';
import { bookById } from './data';
import { open } from './legacy';
import { get, set, type Layer, type Rect } from './state';

export const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** When the page is shown under the opened cover, and when the closing book has settled. */
export const OPEN_MS = reduced ? 120 : 1150;
export const CLOSE_MS = reduced ? 180 : 1080;
const FADE_MS = 260;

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
  set({ fly: { id, phase: 'opening', from: rectOf(from) } });
  timer = window.setTimeout(() => {
    if (!open(id, pg)) return set({ fly: null });
    set({ book: true, layers: [] });
    timer = window.setTimeout(() => set({ fly: null }), FADE_MS);
  }, OPEN_MS);
}

/** Called by the app core when a notebook page closes. */
/** Where an element is on the screen now. */
export const placeOf = (el: Element | null | undefined): Rect | null => rectOf(el);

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
  const style = {
    '--x': `${slot ? slot.x : full.x + full.w / 2 - 47}px`,
    '--y': `${slot ? slot.y : full.y + full.h / 2 - 64}px`,
    '--w': `${slot ? slot.w : 94}px`,
    '--h': `${slot ? slot.h : 128}px`,
    '--fx': `${full.x}px`,
    '--fw': `${full.w}px`,
    '--fh': `${full.h}px`,
  } as CSSProperties;
  /* closed with the phone on its side (EDGE-30): the shelves turn upright meanwhile, so there is no place to fly to yet */
  const kind = reduced || !slot || (phase === 'closing' && document.documentElement.hasAttribute('data-wide')) ? ' fade' : '';
  return (
    <div className={'sh-flylayer' + (done ? ' out' : '')} aria-hidden="true">
      {phase === 'opening' && <div className="sh-dim" />}
      <div className={`sh-fly ${phase}${kind}`} style={style}>
        <div className={'sh-fly-paper paper-' + paper} style={{ '--k': full.w / 360 } as CSSProperties} />
        <div className="sh-fly-lid">
          <Cover kind={b.cover} title={b.title} sub={subline(b.meta, b.title)} />
        </div>
      </div>
    </div>
  );
}
