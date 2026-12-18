/* Library style: the wall behind the books, the shelf wood, the name plates and the spacing, with a live preview.
   Every choice is saved at once; Reset goes back to the classic look. */
import type { CSSProperties } from 'react';
import { Cover } from './covers';
import { DEFAULT_LOOK, PLATES, SPACES, WALLS, WOODS, look, setLook, useData, type LookOption } from './data';
import { Icon } from './icons';
import { pop, swap } from './state';
import { Chips, Panel } from './ui';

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
  const cur = { ...DEFAULT_LOOK, ...d.lib };
  return (
    <Panel title="Library style" id="sh-libstyle-title" right={<button className="sh-link" onClick={() => setLook(DEFAULT_LOOK)}>Reset</button>}>
      <div className="sh-libprev" aria-hidden="true">
        {[0, 1].map(r => (
          <div key={r} className="sh-shelfrow">
            <div className="sh-niche" style={{ background: L.wall.css }}>
              <div className="sh-books" style={{ '--per': L.per } as CSSProperties}>
                {PREVIEW.slice(r * 4, r * 4 + L.per).map(([k, t, s]) => (
                  <div key={t} className="sh-book">
                    <Cover kind={k} title={t} sub={s} />
                  </div>
                ))}
              </div>
            </div>
            <div className="sh-plank" style={{ background: L.wood.css }} />
            {L.plate === 'brass' && <div className="sh-brass">{r ? 'Sciences · 4' : 'Mathematics · 4'}</div>}
            {L.plate === 'carved' && <div className="sh-carved">{r ? 'Sciences · 4' : 'Mathematics · 4'}</div>}
          </div>
        ))}
      </div>
      <h3 className="sh-h">Wall behind the books · {L.wall.name}</h3>
      <Tiles label="Wall" list={WALLS} value={cur.wall} onPick={wall => setLook({ wall })} />
      <h3 className="sh-h">Shelf wood · {L.wood.name}</h3>
      <Tiles label="Shelf wood" list={WOODS} value={cur.wood} onPick={wood => setLook({ wood })} />
      <h3 className="sh-h">Name plates</h3>
      <Chips label="Name plates" items={PLATES} value={L.plate} onPick={plate => setLook({ plate })} />
      <h3 className="sh-h">Spacing</h3>
      <Chips label="Spacing" items={SPACES} value={cur.space} onPick={space => setLook({ space })} />
      {d.books.length > 1 && (
        <button className="sh-linkrow" onClick={() => swap({ kind: 'arrange' })}>
          <Icon name="arrange" size={20} width={1.9} />
          <span>Arrange shelves</span>
          <Icon name="chevron" size={16} />
        </button>
      )}
      <button className="sh-cta big" style={{ marginTop: 22 }} onClick={pop}>Use this look</button>
    </Panel>
  );
}
