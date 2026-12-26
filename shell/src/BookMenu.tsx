/* Hold a notebook: a low sheet with its cover, Open, and a tile for each thing that can be done with it.
   Rename, Change cover, Move to another shelf and Delete open their own sheets; Delete asks first and keeps the
   notebook in Recently deleted for 30 days. */
import { useState } from 'react';
import { COVERS, Cover, subline } from './covers';
import { openBook } from './Fly';
import { Icon, type IconName } from './icons';
import { makePdf, pdfPrefs, safeApi } from './legacy';
import { bookById, changed, moveTo, newShelf, rename, setCover, useData, written } from './data';
import { pop, push, set, swap } from './state';
import { Sheet, Switch } from './ui';

export function BookMenu({ id }: { id: number }) {
  useData();
  const b = bookById(id);
  if (!b) return null;
  const n = written(b);
  const openIt = () => { set({ layers: [] }); openBook(id, document.querySelector(`#shell .sh-view [data-book="${id}"]`)); };
  const acts: { t: string; icon: IconName; go: () => void; danger?: boolean }[] = [
    { t: 'Contents', icon: 'read', go: () => swap({ kind: 'contents', id }) },
    { t: 'Cover', icon: 'brush', go: () => swap({ kind: 'cover', id }) },
    { t: 'Rename', icon: 'pen', go: () => swap({ kind: 'rename', id }) },
    { t: 'Size', icon: 'book', go: () => swap({ kind: 'size', id }) },
    { t: 'Move', icon: 'move', go: () => swap({ kind: 'move', id }) },
    { t: 'Arrange', icon: 'arrange', go: () => swap({ kind: 'arrange' }) },
    { t: 'Save a copy', icon: 'save', go: () => { safeApi()?.exportOne(id); pop(); } },
    { t: 'As PDF', icon: 'read', go: () => swap({ kind: 'pdf', id }) },
    { t: 'Delete', icon: 'trash', go: () => swap({ kind: 'delete', id }), danger: true },
  ];
  return (
    <Sheet label={b.title}>
      <div className="sh-lifted">
        <Cover kind={b.cover} title={b.title} sub={subline(b.meta)} />
        <div>
          <h2>{b.title}</h2>
          <small>{n ? `${n} page${n > 1 ? 's' : ''} written` : 'No writing yet'}, {b.leaves || 40} leaves</small>
          <button className="sh-cta" onClick={openIt}>Open</button>
        </div>
      </div>
      <div className="sh-menu">
        {acts.map(a => (
          <button key={a.t} className={a.danger ? 'danger' : ''} onClick={a.go}>
            <Icon name={a.icon} size={20} width={1.9} />
            {a.t}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** A notebook as a PDF, or on paper: which pages, and with or without the lines (src/js/pdf.js). */
export function PdfSheet({ id }: { id: number }) {
  useData();
  const b = bookById(id), pdf = pdfPrefs();
  const [from, setFrom] = useState('1');
  const [to, setTo] = useState(String(b?.pages.length ?? 1));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (!b) return null;
  const f = parseInt(from, 10), t = parseInt(to, 10), ok = f >= 1 && t >= f && f <= b.pages.length;
  const go = async () => {
    setBusy(true);
    const m = await makePdf({ id, from: f - 1, to: t - 1 });
    setBusy(false);
    if (m) setMsg(m); else pop();
  };
  return (
    <Sheet title="Save as PDF">
      <p className="sh-note">{b.title} has {b.pages.length === 1 ? 'one page' : `${b.pages.length} pages`}. Empty pages are left out.</p>
      <div className="sh-pdfrow">
        <label className="sh-field">From page<input inputMode="numeric" value={from} maxLength={4} onChange={e => setFrom(e.target.value.replace(/\D/g, ''))} /></label>
        <label className="sh-field">To page<input inputMode="numeric" value={to} maxLength={4} onChange={e => setTo(e.target.value.replace(/\D/g, ''))} /></label>
      </div>
      <Switch t="Lines of the notebook" s="Off: your writing on plain white" on={pdf.lines !== 0} onPick={v => { pdf.lines = v ? 1 : 0; changed(); }} />
      {msg && <p className="sh-note" role="alert">{msg}</p>}
      <button className="sh-cta" disabled={!ok || busy} onClick={() => void go()}>{busy ? 'Making it…' : 'Make the PDF'}</button>
      <p className="sh-note">Your phone then asks where to: choose Save as PDF, or a printer.</p>
    </Sheet>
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
