/* Small parts shared by the screens: a bottom sheet, a panel with a back arrow, a held/tapped notebook, choice chips. */
import { useRef, type CSSProperties, type ReactNode, type PointerEvent as RPointerEvent } from 'react';
import { Cover, subline } from './covers';
import { Icon } from './icons';
import type { Book } from './legacy';
import { pop } from './state';

export function Sheet({ title, children, label }: { title?: string; label?: string; children: ReactNode }) {
  return (
    <div className="sh-sheetwrap" role="dialog" aria-modal="true" aria-label={label ?? title}>
      <div className="sh-scrim" onClick={pop} />
      <div className="sh-bsheet">
        <div className="sh-grip" aria-hidden="true" />
        {title && <h2 className="sh-sheet-title">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function Panel({ title, children, right, id, onBack = pop }: { title: string; children: ReactNode; right?: ReactNode; id: string; onBack?: () => void }) {
  return (
    <div className="sh-panel" role="dialog" aria-modal="true" aria-labelledby={id}>
      <header className="sh-bar">
        <button className="sh-back" onClick={onBack} aria-label="Back">
          <Icon name="back" size={22} />
        </button>
        <h2 id={id}>{title}</h2>
        {right && <div className="sh-bar-right">{right}</div>}
      </header>
      <div className="sh-scroll">{children}</div>
    </div>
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
      <Cover kind={b.cover} title={b.title} sub={subline(b.meta, b.title)} />
    </button>
  );
}

/** A row in a white card list (Settings, the hold menu). */
export function Row({ icon, title, sub, onClick, danger, tone = 'plain' }: { icon: Parameters<typeof Icon>[0]['name']; title: string; sub?: string; onClick: () => void; danger?: boolean; tone?: 'plain' | 'green' | 'gold' }) {
  return (
    <button className={'sh-row' + (danger ? ' danger' : '')} onClick={onClick}>
      <span className={'sh-row-ic ' + tone}>
        <Icon name={icon} size={18} />
      </span>
      <span className="sh-row-text">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      <Icon name="chevron" size={16} className="sh-row-go" />
    </button>
  );
}
