/* Hold a notebook: it lifts out of the shelf, the screen behind blurs, and its actions appear.
   Rename, Change cover, Move to another shelf and Delete open their own sheets; Delete asks first and keeps the
   notebook in Recently deleted for 30 days. */
import { useState } from 'react';
import { COVERS, Cover, subline } from './covers';
import { openBook } from './Fly';
import { Icon, type IconName } from './icons';
import { safeApi } from './legacy';
import { bookById, moveTo, newShelf, rename, setCover, useData, written } from './data';
import { pop, push, set, swap } from './state';
import { openContents } from './Topic';
import { Sheet } from './ui';

export function BookMenu({ id }: { id: number }) {
  useData();
  const b = bookById(id);
  if (!b) return null;
  const n = written(b);
  const acts: { t: string; icon: IconName; go: () => void; danger?: boolean }[] = [
    { t: 'Open', icon: 'open', go: () => { set({ layers: [] }); openBook(id, document.querySelector(`#shell .sh-view [data-book="${id}"]`)); } },
    { t: 'Contents', icon: 'arrange', go: () => openContents(id) },
    { t: 'Size', icon: 'book', go: () => swap({ kind: 'size', id }) },
    { t: 'Rename', icon: 'pen', go: () => swap({ kind: 'rename', id }) },
    { t: 'Change cover', icon: 'cover', go: () => swap({ kind: 'cover', id }) },
    { t: 'Move to another shelf', icon: 'move', go: () => swap({ kind: 'move', id }) },
    { t: 'Arrange shelves', icon: 'arrange', go: () => swap({ kind: 'arrange' }) },
    { t: 'Save a copy', icon: 'save', go: () => { safeApi()?.exportOne(id); pop(); } },
    { t: 'Delete', icon: 'trash', go: () => swap({ kind: 'delete', id }), danger: true },
  ];
  return (
    <div className="sh-menuwrap" role="dialog" aria-modal="true" aria-label={b.title}>
      <div className="sh-scrim blur" onClick={pop} />
      <div className="sh-lifted">
        <Cover kind={b.cover} title={b.title} sub={subline(b.meta, b.title)} />
        <b>{b.title}</b>
        <small>{n ? `${n} page${n > 1 ? 's' : ''} written` : 'No writing yet'} · {b.leaves || 40} leaves</small>
      </div>
      <div className="sh-menu">
        {acts.map(a => (
          <button key={a.t} className={a.danger ? 'danger' : ''} onClick={a.go}>
            <Icon name={a.icon} size={20} width={1.9} />
            {a.t}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RenameSheet({ id }: { id: number }) {
  const b = bookById(id);
  const [name, setName] = useState(b?.title ?? '');
  if (!b) return null;
  const done = () => {
    rename(id, name);
    pop();
  };
  return (
    <Sheet title="Rename notebook">
      <label className="sh-field">
        <input aria-label="New name" value={name} maxLength={80} autoFocus onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && done()} />
      </label>
      <p className="sh-sheet-text small">The name shows on the cover and on the shelf.</p>
      <div className="sh-two">
        <button className="sh-ghost" onClick={pop}>Cancel</button>
        <button className="sh-cta" disabled={!name.trim()} onClick={done}>Save name</button>
      </div>
    </Sheet>
  );
}

export function CoverPicker({ value, onPick }: { value: string; onPick: (id: string) => void }) {
  return (
    <div className="sh-covergrid" role="radiogroup" aria-label="Cover">
      {COVERS.map(c => (
        <button key={c.id} role="radio" aria-checked={c.id === value} aria-label={c.name} className={'sh-covpick' + (c.id === value ? ' on' : '')} onClick={() => onPick(c.id)}>
          <Cover kind={c.id} />
        </button>
      ))}
    </div>
  );
}

export function CoverSheet({ id }: { id: number }) {
  const b = useData().books.find(x => x.id === id);
  if (!b) return null;
  return (
    <Sheet title="Change cover">
      <CoverPicker value={b.cover} onPick={c => setCover(id, c)} />
      <p className="sh-sheet-text small">{COVERS.find(c => c.id === b.cover)?.name}. The name stays the same.</p>
      <button className="sh-cta" onClick={pop}>Done</button>
    </Sheet>
  );
}

export function MoveSheet({ id }: { id: number }) {
  const d = useData();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const here = d.shelves.find(s => s.ids.includes(id))?.id;
  return (
    <Sheet title="Move to another shelf">
      <div className="sh-list">
        {d.shelves.map(s => (
          <button key={s.id} className={'sh-listrow' + (s.id === here ? ' on' : '')} onClick={() => { moveTo(id, s.id); pop(); }}>
            <span>{s.name}</span>
            <small>{s.id === here ? 'Here now' : `${s.ids.length} notebook${s.ids.length === 1 ? '' : 's'}`}</small>
          </button>
        ))}
      </div>
      {naming ? (
        <div className="sh-two">
          <label className="sh-field grow">
            <input aria-label="Name of the new shelf" placeholder="For example: WAEC revision" value={name} maxLength={30} autoFocus onChange={e => setName(e.target.value)} />
          </label>
          <button className="sh-cta small" disabled={!name.trim()} onClick={() => { const s = newShelf(name); moveTo(id, s.id); pop(); }}>Move</button>
        </div>
      ) : (
        <button className="sh-dashed" onClick={() => setNaming(true)}>
          <Icon name="plus" size={18} width={2.2} /> New shelf
        </button>
      )}
    </Sheet>
  );
}

export function DeleteSheet({ id }: { id: number }) {
  const b = bookById(id);
  if (!b) return null;
  return (
    <Sheet title={`Delete “${b.title}”?`}>
      <p className="sh-sheet-text">It goes to Recently deleted (in Settings) and can be brought back for 30 days.</p>
      <div className="sh-two">
        <button className="sh-ghost" onClick={pop}>Keep it</button>
        <button className="sh-cta danger" onClick={() => { safeApi()?.trash(id); set({ layers: [] }); }}>Delete</button>
      </div>
      <button className="sh-link block" onClick={() => { safeApi()?.exportOne(id); }}>Save a copy of it first</button>
    </Sheet>
  );
}

export const openMenu = (id: number) => push({ kind: 'menu', id });
