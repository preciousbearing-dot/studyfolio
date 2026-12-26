/* Library style: the wall behind the books, the shelf wood, the name plates and the spacing, with a live preview.
   Every choice is saved at once; Reset goes back to the classic look. */
import type { CSSProperties } from 'react';
import { Cover } from './covers';
import { DEFAULT_LOOK, PLATES, SPACES, WALLS, WOODS, libNow, look, setLook, useData, type LookOption } from './data';
import { pop, swap } from './state';
import { Chips, Op, Panel, Row } from './ui';

const PREVIEW = [
  ['forest', 'Mathematics', 'SS1'], ['linen', 'Geometry', 'SS1'], ['adirecloth', 'WAEC', '2027'], ['ivory', 'Statistics', 'SS2'],
  ['pebble', 'Physics', 'SS1'], ['suede', 'Chemistry', 'SS1'], ['calf', 'Further', 'SS2'], ['exercise', 'Rough', 'Pages'],
];

function Tiles({ list, value, onPick, label }: { list: readonly LookOption[]; value: string; onPick: (id: string) => void; label: string }) {
  return (
    <div className="sh-tiles" role="radiogroup" aria-label={label}>
      {list.map(o => (
        <button key={o.id} role="radio" aria-checked={o.id === value} className={'sh-tile' + (o.id === value ? ' on' : '')} onClick={() => onPick(o.id)}>
          <i style={{ background: o.css }} />
          {o.name}
        </button>
      ))}
    </div>
  );
}

export function LibStyle() {
  const d = useData();
  const L = look();
  const cur = libNow();
  return (
    <Panel title="Library style" id="sh-libstyle-title" right={<button className="sh-link" onClick={() => setLook(DEFAULT_LOOK)}>Reset</button>}>
      <div className="sh-libprev" aria-hidden="true">
        {[0, 1].map(r => (
          <div key={r} className="sh-shelfrow sh-alcove" data-per={L.per}>
            <div className="sh-niche" style={{ background: L.wall.css }}>
              <div className="sh-books" style={{ '--per': L.per } as CSSProperties}>
                {PREVIEW.slice(r * 4, r * 4 + L.per).map(([k, t, s]) => (
                  <div key={t} className="sh-book">
                    <Cover kind={k} title={t} sub={s} />
                  </div>
                ))}
              </div>
            </div>
            <div className="sh-plank" style={{ background: L.wood.css }}>
              {L.plate !== 'hidden' && <span className={L.plate === 'carved' ? 'sh-carved' : 'sh-brass'}>{r ? 'Sciences' : 'Mathematics'}</span>}
            </div>
          </div>
        ))}
      </div>
      <Op t="Wall"><Tiles label="Wall" list={WALLS} value={L.wall.id} onPick={wall => setLook({ wall })} /></Op>
      <Op t="Shelf"><Tiles label="Shelf wood" list={WOODS} value={L.wood.id} onPick={wood => setLook({ wood })} /></Op>
      <Op t="Name plates"><Chips label="Name plates" items={PLATES} value={L.plate} onPick={plate => setLook({ plate })} /></Op>
      <Op t="Books on a shelf"><Chips label="Spacing" items={SPACES} value={cur.space} onPick={space => setLook({ space })} /></Op>
      {d.books.length > 1 && (
        <div className="sh-group"><Row title="Arrange shelves" sub="Drag a notebook to another place" onClick={() => swap({ kind: 'arrange' })} /></div>
      )}
      <button className="sh-cta big" style={{ marginTop: 22 }} onClick={pop}>Use this look</button>
    </Panel>
  );
}
