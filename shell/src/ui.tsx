/* Small parts shared by the screens: a bottom sheet, a panel with a back arrow, a held/tapped notebook, choice chips. */
import { useState, useRef, type CSSProperties, type ReactNode, type PointerEvent as RPointerEvent } from 'react';
import { ART, moving } from './art';
import { Cover, subline } from './covers';
import { Icon } from './icons';
import type { Book } from './legacy';
import { pop } from './state';

export function Sheet({ title, children, label }: { title?: ReactNode; label?: string; children: ReactNode }) {
  return (
    <div className="sh-sheetwrap" role="dialog" aria-modal="true" aria-label={label ?? (typeof title === 'string' ? title : undefined)}>
      <div className="sh-scrim" onClick={pop} />
      <div className="sh-bsheet">
        <div className="sh-grip" aria-hidden="true" />
        {title && <h2 className="sh-sheet-title">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

/** The same sculpture, moving once as its page opens. It lies over the still one, so nothing is missing if it cannot be shown. */
function Moves({ src }: { src: string }) {
  const m = moving(src), [t] = useState(() => Date.now()), [ok, setOk] = useState(true);
  return m && ok && !matchMedia('(prefers-reduced-motion: reduce)').matches ? <img className="mv" src={`${m}?${t}`} alt="" onError={() => setOk(false)} /> : null;
}
/** A page of its own over a tab: a round way back, a big title (with its sculpture, or under a picture), and what it holds. */
export function Panel({ title, children, right, id, onBack = pop, pic, hero, over, mid, foot }: {
  title: string; children: ReactNode; right?: ReactNode; id: string; onBack?: () => void;
  /** A sculpture beside the title. */ pic?: string;
  /** A picture across the top; the page is a sheet that lies over its lower edge. */ hero?: string;
  /** A line above the title. */ over?: ReactNode;
  /** Beside the way back. */ mid?: ReactNode;
  /** On the picture, instead of under it. */ foot?: boolean;
}) {
  const head = (
    <div className={'sh-head' + (pic ? ' pic' : '')}>
      {over && <p className="sh-over0">{over}</p>}
      {pic && <img src={ART(pic)} alt="" />}
      <h2 id={id}>{title}</h2>
    </div>
  );
  return (
    <div className="sh-panel" role="dialog" aria-modal="true" aria-labelledby={id}>
      <div className={'sh-scroll' + (hero ? ' hero' : '')}>
        <header className={'sh-bar' + (mid ? ' dashed' : '')}>
          <button className="sh-back" onClick={onBack} aria-label="Back">
            <Icon name="back" size={20} width={2} />
          </button>
          {mid ?? <span className="sh-mid" />}
          {right && <div className="sh-bar-right">{right}</div>}
        </header>
        {hero ? (
          <>
            <div className="sh-heropic"><img src={hero} alt="" /><Moves src={hero} />{foot && head}</div>
            <div className="sh-overpic">{!foot && head}{children}</div>
          </>
        ) : <>{head}{children}</>}
      </div>
    </div>
  );
}

/** One matter of a page of settings: its name, a word about it, and the choice. */
export function Op({ t, s, children }: { t: string; s?: string; children: ReactNode }) {
  return <section className="sh-op"><b>{t}</b>{s && <small>{s}</small>}{children}</section>;
}

/** Two or three things to choose between, side by side: a drop of ink moves to the one chosen. */
export function Seg<T extends string>({ items, value, onPick, label }: { items: readonly { id: T; name: string }[]; value: string; onPick: (v: T) => void; label: string }) {
  const at = Math.max(0, items.findIndex(i => i.id === value));
  return (
    <div className="sh-seg" role="radiogroup" aria-label={label} style={{ '--n': items.length, '--at': at } as CSSProperties}>
      {items.map(i => <button key={i.id} role="radio" aria-checked={i.id === value} onClick={() => onPick(i.id)}>{i.name}</button>)}
    </div>
  );
}

/** On or off. */
export function Switch({ t, s, on, onPick }: { t: string; s?: string; on: boolean; onPick: (v: boolean) => void }) {
  return (
    <div className="sh-row still">
      <span className="sh-row-text"><b>{t}</b>{s && <small>{s}</small>}</span>
      <button className="sh-sw" role="switch" aria-checked={on} aria-label={t} onClick={() => onPick(!on)} />
    </div>
  );
}

/** How far something has come: a ring that fills round what stands in it; with no share yet, a piece of it goes round. */
export function Ring({ share, size = 46, children }: { share: number; size?: number; children?: ReactNode }) {
  const r = size / 2 - 2.5;
  return (
    <span className={'sh-ring' + (share > 0 ? '' : ' turn')} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true"><circle cx={size / 2} cy={size / 2} r={r} /><circle cx={size / 2} cy={size / 2} r={r} pathLength={100} strokeDasharray={`${share > 0 ? Math.max(3, Math.min(100, share * 100)) : 22} 100`} /></svg>
      <span>{children}</span>
    </span>
  );
}

export function Chips<T extends string>({ items, value, onPick, label, wrap }: { items: readonly { id: T; name: string }[]; value: string; onPick: (v: T) => void; label: string; wrap?: boolean }) {
  return (
    <div className={'sh-chips' + (wrap ? ' wrap' : '')} role="radiogroup" aria-label={label}>
      {items.map(i => (
        <button key={i.id} role="radio" aria-checked={i.id === value} className={'sh-chip' + (i.id === value ? ' on' : '')} onClick={() => onPick(i.id)}>
          {i.name}
        </button>
      ))}
    </div>
  );
}

const HOLD_MS = 480;
/** A notebook cover that opens on a tap and shows its menu when held. */
export function BookButton({ b, onOpen, onHold, away, style, className = '' }: { b: Book; onOpen: (el: Element) => void; onHold?: () => void; away?: boolean; style?: CSSProperties; className?: string }) {
  const t = useRef(0);
  const held = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const down = (e: RPointerEvent) => {
    held.current = false;
    start.current = { x: e.clientX, y: e.clientY };
    if (!onHold) return;
    t.current = window.setTimeout(() => {
      held.current = true;
      navigator.vibrate?.(12);
      onHold();
    }, HOLD_MS);
  };
  const cancel = () => clearTimeout(t.current);
  const move = (e: RPointerEvent) => {
    const s = start.current;
    if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) cancel();
  };
  return (
    <button
      className={'sh-book ' + className + (away ? ' away' : '')}
      style={style}
      data-book={b.id}
      aria-label={`${b.title}. Tap to open, hold for more.`}
      onPointerDown={down}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onPointerMove={move}
      onContextMenu={e => e.preventDefault()}
      onClick={e => {
        if (held.current) return;
        onOpen(e.currentTarget);
      }}
    >
      <Cover kind={b.cover} title={b.title} sub={subline(b.meta)} />
    </button>
  );
}

/** A row with a hair of a line above it: a name, a word about it, and what stands at its end (an arrow, if nothing else). */
export function Row({ title, sub, onClick, danger, pic, end, className = '', dot }: { title: string; sub?: string; onClick: () => void; danger?: boolean; pic?: string; end?: ReactNode; className?: string; dot?: '' | 'on' | 'bad' }) {
  return (
    <button className={'sh-row' + (danger ? ' danger' : '') + (className ? ' ' + className : '')} onClick={onClick}>
      {pic && <img src={pic} alt="" loading="lazy" />}
      {dot !== undefined && <i className={'sh-dot ' + dot} aria-hidden="true" />}
      <span className="sh-row-text">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      {end === undefined ? <Icon name="chevron" size={18} className="sh-row-go" /> : end}
    </button>
  );
}
