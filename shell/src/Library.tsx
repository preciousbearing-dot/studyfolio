/* Library: notebooks stand cover-out on wooden shelves. "Recently used" arranges itself; the other shelves are his
   (one per subject at first; renamed, added and arranged in Arrange shelves). Tap a book to open it, hold it for more.
   The wall, the wood, the name plates and the spacing are chosen in Library style. */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { ART } from './art';
import { openBook } from './Fly';
import { Icon } from './icons';
import type { Book } from './legacy';
import { bookById, look, recent, useData } from './data';
import { push, useShell } from './state';
import { BookButton } from './ui';

export function ShelfRow({ name, books, count, plate, per, wall, wood, fly, onOpen, onHold, extra }: {
  name: string; books: Book[]; count?: number; plate: string; per: number; wall: string; wood: string; fly?: number;
  onOpen?: (b: Book, el: Element) => void; onHold?: (b: Book) => void; extra?: ReactNode;
}) {
  const rows: Book[][] = [];
  for (let i = 0; i < books.length; i += per) rows.push(books.slice(i, i + per));
  if (!rows.length || (extra && rows[rows.length - 1].length === per)) rows.push([]);
  const label = `${name}, ${count ?? books.length}`;
  return (
    <section className="sh-shelf" aria-label={label}>
      {rows.map((r, i) => (
        <div key={i} className="sh-shelfrow sh-alcove">
          <div className="sh-niche" style={{ background: wall }}>
            <div className="sh-books" style={{ '--per': per } as CSSProperties}>
              {r.map(b => (
                <BookButton key={b.id} b={b} away={fly === b.id} onOpen={el => onOpen?.(b, el)} onHold={onHold ? () => onHold(b) : undefined} />
              ))}
              {i === rows.length - 1 && extra}
            </div>
          </div>
          <div className="sh-plank" style={{ background: wood }}>
            {i === rows.length - 1 && plate !== 'hidden' && <span className={plate === 'carved' ? 'sh-carved' : 'sh-brass'}>{label}</span>}
          </div>
        </div>
      ))}
    </section>
  );
}

export function Library() {
  const d = useData();
  const s = useShell();
  const [tab, setTab] = useState<'books' | 'files'>('books');
  const L = look();
  const open = (b: Book, el: Element) => openBook(b.id, el);
  const hold = (b: Book) => push({ kind: 'menu', id: b.id });
  const rec = recent(L.per);
  const shelves = d.shelves.map(sh => ({ ...sh, books: sh.ids.map(id => bookById(id)).filter((b): b is Book => !!b) })).filter(sh => sh.books.length);
  const newSlot = (
    <button className="sh-newslot" onClick={() => push({ kind: 'newbook' })} aria-label="New notebook">
      <Icon name="plus" size={22} />
      New
    </button>
  );
  return (
    <main className={'sh-view sh-library' + (L.wall.dark ? ' darkwall' : '')} aria-label="Library">
      <div className="sh-top">
        <span>{d.books.length ? `${d.books.length} notebook${d.books.length === 1 ? '' : 's'}` : 'No notebooks yet'}</span>
        <div className="sh-lib-tools">
          {d.books.length > 1 && (
            <button className="sh-round" aria-label="Arrange shelves" onClick={() => push({ kind: 'arrange' })}>
              <Icon name="arrange" />
            </button>
          )}
          <button className="sh-round" aria-label="Library style" onClick={() => push({ kind: 'libstyle' })}>
            <Icon name="brush" size={20} />
          </button>
        </div>
      </div>
      <h1 className="sh-title">Library</h1>
      <div className="sh-tabs" role="tablist" aria-label="Library">
        <button role="tab" aria-selected={tab === 'books'} onClick={() => setTab('books')}>Notebooks</button>
        <button role="tab" aria-selected={tab === 'files'} onClick={() => setTab('files')}>Files</button>
      </div>
      {tab === 'files' ? (
        <div className="sh-empty">
          <img src={ART('i_file')} alt="" />
          <b>Files are coming</b>
          <p>PDFs, past questions and photos of notes will live here, next to your notebooks.</p>
        </div>
      ) : !d.books.length ? (
        <div className="sh-shelves">
          <ShelfRow name="Your first shelf" books={[]} plate={L.plate} per={L.per} wall={L.wall.css} wood={L.wood.css} extra={newSlot} count={0} />
          <p className="sh-note center">Your shelf is empty. Tap + to make your first notebook.</p>
        </div>
      ) : (
        <div className="sh-shelves">
          {rec.length > 0 && <ShelfRow name="Recently used" books={rec} plate={L.plate} per={L.per} wall={L.wall.css} wood={L.wood.css} fly={s.fly?.id} onOpen={open} onHold={hold} />}
          {shelves.map((sh, i) => (
            <ShelfRow key={sh.id} name={sh.name} books={sh.books} plate={L.plate} per={L.per} wall={L.wall.css} wood={L.wood.css} fly={s.fly?.id} onOpen={open} onHold={hold} extra={i === shelves.length - 1 ? newSlot : undefined} />
          ))}
          <p className="sh-note center">Hold a notebook to rename it, change its cover or move it.</p>
        </div>
      )}
    </main>
  );
}
