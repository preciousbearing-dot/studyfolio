/* Arrange shelves: every notebook floats gently; press one and drag it. The others glide aside to make room, and a
   dashed outline shows where it will land. Each drop is saved at once. Tap a shelf's name to rename it;
   an empty shelf can be taken away. "Recently used" arranges itself, so it is not shown here. */
import { useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { Cover, subline } from './covers';
import { arrange, bookById, look, newShelf, removeShelf, renameShelf, useData } from './data';
import { Icon } from './icons';
import { pop } from './state';
import { Panel } from './ui';

const PER = 4, X0 = 18, GAP = 14, NICHE_TOP = 26, PLATE = 26;

interface Drag {
  id: number;
  /** Where the finger holds the book, from its top-left corner. */
  dx: number;
  dy: number;
  x: number;
  y: number;
  /** Shelf index and place it would land in. */
  t: [number, number];
}

export function Arrange() {
  const d = useData();
  const L = look();
  const inner = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(Math.min(window.innerWidth, 460));
  useLayoutEffect(() => {
    if (inner.current) setWidth(inner.current.clientWidth);
  }, []);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [naming, setNaming] = useState<number | null>(null);
  const [name, setName] = useState('');
  const w = Math.floor((width - 2 * X0 - (PER - 1) * GAP) / PER), h = Math.round(w * 1.367);
  const rowH = NICHE_TOP + h + 12 + 16;

  const shelves = d.shelves.map(s => ({ id: s.id, name: s.name, ids: s.ids.filter(id => bookById(id)) }));
  /* the shelves as they would be if the dragged book were dropped where it is now */
  const rows = (() => {
    if (!drag) return shelves.map(s => s.ids);
    const out = shelves.map(s => s.ids.filter(x => x !== drag.id));
    const [s, i] = drag.t;
    out[s]?.splice(Math.min(i, out[s].length), 0, drag.id);
    return out;
  })();
  const tops: number[] = [];
  let y = 8;
  rows.forEach(r => {
    tops.push(y);
    y += Math.max(1, Math.ceil(r.length / PER)) * rowH + PLATE;
  });
  const total = y + 20;
  const pos = (s: number, i: number) => ({ x: X0 + (i % PER) * (w + GAP), y: tops[s] + Math.floor(i / PER) * rowH + NICHE_TOP });

  const point = (e: RPointerEvent) => {
    const r = inner.current!.getBoundingClientRect();
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  };
  const where = (id: number): [number, number] => {
    for (let s = 0; s < rows.length; s++) {
      const i = rows[s].indexOf(id);
      if (i >= 0) return [s, i];
    }
    return [0, 0];
  };
  const down = (id: number, e: RPointerEvent) => {
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const { px, py } = point(e), [s, i] = where(id), p = pos(s, i);
    navigator.vibrate?.(10);
    setDrag({ id, dx: px - p.x, dy: py - p.y, x: p.x, y: p.y, t: [s, i] });
  };
  const move = (e: RPointerEvent) => {
    if (!drag) return;
    const { px, py } = point(e), x = px - drag.dx, yy = py - drag.dy;
    /* the nearest free place on any shelf */
    let best: [number, number] = drag.t, dist = Infinity;
    rows.forEach((r, s) => {
      const others = r.filter(v => v !== drag.id).length;
      for (let i = 0; i <= others; i++) {
        const p = pos(s, i), dd = Math.hypot(p.x - x, p.y - yy);
        if (dd < dist) { dist = dd; best = [s, i]; }
      }
    });
    setDrag({ ...drag, x, y: yy, t: best });
    /* near the top or bottom edge, the list scrolls by itself */
    const sc = inner.current?.closest('.sh-scroll');
    if (sc) {
      const r = sc.getBoundingClientRect();
      if (e.clientY < r.top + 60) sc.scrollTop -= 10;
      else if (e.clientY > r.bottom - 60) sc.scrollTop += 10;
    }
  };
  const up = () => {
    if (!drag) return;
    arrange(shelves.map((s, i) => ({ id: s.id, ids: rows[i] })));
    setDrag(null);
  };

  const ghost = drag ? pos(...where(drag.id)) : null;
  let n = 0;
  return (
    <Panel title="Arrange shelves" id="sh-arrange-title" right={<button className="sh-pill" onClick={pop}>Done</button>}>
      <div className="sh-tip">
        <Icon name="hand" size={20} width={1.9} />
        <span>Press a notebook and drag it. The others move aside to make room. Tap a shelf’s name to rename it.</span>
      </div>
      <div className="sh-arrange" ref={inner} style={{ height: total }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {shelves.map((s, si) => {
          const count = rows[si].length, lines = Math.max(1, Math.ceil(count / PER));
          return (
            <div key={s.id}>
              {Array.from({ length: lines }, (_, li) => (
                <div key={li}>
                  <div className="sh-niche abs" style={{ top: tops[si] + li * rowH, height: NICHE_TOP + h + 12, background: L.wall.css }} />
                  <div className="sh-plank abs" style={{ top: tops[si] + li * rowH + NICHE_TOP + h + 12, background: L.wood.css }} />
                </div>
              ))}
              {naming === s.id ? (
                <span className="sh-platename" style={{ top: tops[si] + lines * rowH - 24 }}>
                  <input aria-label="Shelf name" value={name} autoFocus maxLength={30} onChange={e => setName(e.target.value)} onBlur={() => { renameShelf(s.id, name); setNaming(null); }} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
                </span>
              ) : (
                <button className="sh-brass abs" style={{ top: tops[si] + lines * rowH - 21 }} aria-label={`${s.name}, rename`} onClick={() => { setNaming(s.id); setName(s.name); }}>
                  {s.name}
                </button>
              )}
              {count === 0 && !drag && (
                <button className="sh-removeshelf" style={{ top: tops[si] + (NICHE_TOP + h) / 2 - 16 }} onClick={() => removeShelf(s.id)}>
                  Remove shelf
                </button>
              )}
            </div>
          );
        })}
        {ghost && <div className="sh-ghost" style={{ left: ghost.x, top: ghost.y, width: w, height: h }} />}
        {rows.flatMap((r, s) =>
          r.map((id, i) => {
            const b = bookById(id)!;
            const lifted = drag?.id === id;
            const p = lifted ? { x: drag.x, y: drag.y } : pos(s, i);
            return (
              <div
                key={id}
                className={'sh-ab' + (lifted ? ' lift' : '')}
                role="button"
                aria-label={`${b.title}, drag to move`}
                style={{ left: p.x, top: p.y, width: w, height: h }}
                onPointerDown={e => down(id, e)}
              >
                <div className="sh-bob" style={{ animationDelay: `${(-(n++ * 0.37) % 2.4).toFixed(2)}s` }}>
                  <Cover kind={b.cover} title={b.title} sub={subline(b.meta)} />
                </div>
              </div>
            );
          }),
        )}
      </div>
      <button className="sh-dashed" onClick={() => { const s = newShelf('New shelf'); setNaming(s.id); setName(s.name); }}>
        <Icon name="plus" size={18} width={2.2} /> New shelf
      </button>
    </Panel>
  );
}
