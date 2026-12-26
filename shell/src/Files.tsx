/* The Files side of the Library: PDFs and photos he keeps next to his notebooks (past questions, his teacher's notes), and the reader that opens one.
   The files and the drawing of their pages belong to the phone (src/js/papers.js, StudyFolioPapersPlugin.java); here they are only shown. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ART } from './art';
import { askAbout } from './Amani';
import { Icon, type IconName } from './icons';
import { papers, type PaperFile, type PapersApi } from './legacy';
import { pop, push, set, swap } from './state';
import { Sheet } from './ui';

export function useFiles(): [PapersApi | null, PaperFile[]] {
  const [api, setApi] = useState<PapersApi | null>(null), [, turn] = useState(0);
  useEffect(() => {
    let live = true;
    const f = () => turn(n => n + 1);
    void papers().then(a => { if (live) setApi(a); });
    addEventListener('sf-files', f);
    return () => { live = false; removeEventListener('sf-files', f); };
  }, []);
  return [api, api?.list() ?? []];
}
const size = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const about = (f: PaperFile) => (f.kind === 'pdf' ? `PDF, ${f.pages === 1 ? 'one page' : `${f.pages} pages`}` : 'Photo');

function Face({ api, f }: { api: PapersApi; f: PaperFile }) {
  const [url, setUrl] = useState('');
  useEffect(() => { let live = true; api.face(f.id).then(u => { if (live) setUrl(u); }, () => {}); return () => { live = false; }; }, [api, f.id]);
  return <span className="sh-fface">{url ? <img src={url} alt="" /> : <Icon name={f.kind === 'pdf' ? 'page' : 'photo'} size={26} width={1.6} />}{f.kind === 'pdf' && <i>PDF</i>}</span>;
}

export function FilesTab() {
  const [api, l] = useFiles();
  return (
    <div className="sh-files">
      {!l.length ? (
        <div className="sh-empty">
          <img src={ART('i_file')} alt="" />
          <b>Your papers, next to your notebooks</b>
          <p>Keep past questions, a textbook in PDF, or photos of your teacher’s notes. They open here without internet.</p>
          <button className="sh-cta" onClick={() => push({ kind: 'addfile' })}>Add a file</button>
        </div>
      ) : (
        <>
          <button className="sh-dashed" onClick={() => push({ kind: 'addfile' })}><Icon name="plus" size={18} width={2.2} /> Add a file</button>
          {l.map(f => (
            <div key={f.id} className="sh-frow">
              <button className="sh-fopen" onClick={() => push({ kind: 'file', what: f.id })} aria-label={`Open ${f.name}, ${about(f)}`}>
                {api && <Face api={api} f={f} />}
                <span><b>{f.name}</b><small>{about(f)}{f.page ? `, you were on page ${f.page + 1}` : ''}</small></span>
              </button>
              <button className="sh-round" aria-label={`More about ${f.name}`} onClick={() => push({ kind: 'filemenu', what: f.id })}><Icon name="more" size={20} /></button>
            </div>
          ))}
          <p className="sh-note center">Files stay on this phone. They are not part of a saved copy.</p>
        </>
      )}
    </div>
  );
}

export function AddFile() {
  const [say, setSay] = useState(''), [busy, setBusy] = useState(false);
  const kept = (f?: PaperFile | null, s?: string) => { setBusy(false); if (f) set({ layers: [{ kind: 'file', what: f.id }] }); else setSay(s ?? ''); };
  const pick = async () => { setBusy(true); setSay(''); const r = await (await papers()).pick(); kept(r.file, r.say); };
  const photo = async () => { setSay(''); await (await papers()).photo(kept); };
  return (
    <Sheet title="Add a file">
      <div className="sh-menu two">
        <button disabled={busy} onClick={() => void pick()}><Icon name="page" size={22} width={1.8} />{busy ? 'Copying it…' : 'A PDF or a picture'}</button>
        <button disabled={busy} onClick={() => void photo()}><Icon name="photo" size={22} width={1.8} />Take a photo</button>
      </div>
      <p className="sh-note" role="status">{say || 'The app keeps its own copy, in the Library under Files.'}</p>
    </Sheet>
  );
}

export function FileMenu({ id }: { id: string }) {
  const [api, l] = useFiles(), f = l.find(x => x.id === id);
  const [way, setWay] = useState<'' | 'name' | 'drop'>(''), [name, setName] = useState(''), [say, setSay] = useState('');
  if (!api) return null;
  if (!f) return null;
  if (way === 'name') return (
    <Sheet title="Rename">
      <label className="sh-field">Name<input autoFocus value={name} maxLength={80} onChange={e => setName(e.target.value)} /></label>
      <button className="sh-cta" disabled={!name.trim()} onClick={() => { api.rename(id, name); pop(); }}>Save</button>
    </Sheet>
  );
  if (way === 'drop') return (
    <Sheet title="Delete this file?">
      <p className="sh-sheet-text">{f.name} is taken off this phone’s Library. This cannot be undone. The one you added it from stays where it was.</p>
      <div className="sh-two">
        <button className="sh-ghost" onClick={() => setWay('')}>Keep it</button>
        <button className="sh-cta danger" onClick={() => { set({ layers: [] }); void api.drop(id); }}>Delete</button>
      </div>
    </Sheet>
  );
  const acts: [string, IconName, () => void, boolean?][] = [
    ['Open', 'read', () => swap({ kind: 'file', what: id })], ['Rename', 'pen', () => { setName(f.name); setWay('name'); }],
    ['Send', 'upload', () => void api.send(id).then(s => { if (s) setSay(s); else pop(); })], ['Delete', 'trash', () => setWay('drop'), true],
  ];
  return (
    <Sheet title={f.name}>
      <p className="sh-note">{about(f)}, {size(f.bytes)}, added {new Date(f.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</p>
      <div className="sh-menu two">{acts.map(([t, i, go, bad]) => <button key={t} className={bad ? 'danger' : ''} onClick={go}><Icon name={i} size={20} width={1.9} />{t}</button>)}</div>
      {say && <p className="sh-note" role="status">{say}</p>}
    </Sheet>
  );
}

/* ---------- the reader ---------- */
/** One page: its picture is asked for when it comes near the screen, and let go when it is far away (an old phone has little room). */
function Leaf({ api, f, n, w, box, tall, onTall }: { api: PapersApi; f: PaperFile; n: number; w: number; box: HTMLElement | null; tall: number; onTall: (n: number, k: number) => void }) {
  const me = useRef<HTMLDivElement>(null), [near, setNear] = useState(false), [url, setUrl] = useState(''), [say, setSay] = useState('');
  useEffect(() => {
    if (!me.current || !box) return;
    const o = new IntersectionObserver(l => setNear(l[l.length - 1].isIntersecting), { root: box, rootMargin: '80% 0px' });
    o.observe(me.current);
    return () => o.disconnect();
  }, [box]);
  useEffect(() => {
    if (!near) { setUrl(''); return; }
    let live = true;
    const t = setTimeout(() => api.page(f.id, n, w).then(r => { if (live) { setUrl(r.url); setSay(''); onTall(n, r.h / r.w); } }, e => { if (live) setSay(String((e as Error).message)); }), 60);
    return () => { live = false; clearTimeout(t); };
  }, [api, f.id, n, w, near, onTall]);
  return <div ref={me} className="sh-leaf" data-n={n} style={{ aspectRatio: `1 / ${tall}` }}>{url ? <img src={url} alt={`Page ${n + 1}`} draggable={false} /> : <span>{say || n + 1}</span>}</div>;
}

export function FilePage({ id }: { id: string }) {
  const [api, l] = useFiles(), f = l.find(x => x.id === id);
  const [box, setBox] = useState<HTMLDivElement | null>(null), [zoom, setZoom] = useState(1), [at, setAt] = useState(0), [talls, setTalls] = useState<Record<number, number>>({}), [say, setSay] = useState('');
  const keep = useRef<{ x: number; y: number; fx: number; fy: number } | null>(null), began = useRef(false), z = useRef(1);
  z.current = zoom;
  const onTall = useCallback((n: number, k: number) => setTalls(t => (Math.abs((t[n] ?? 0) - k) < 0.001 ? t : { ...t, [n]: k })), []);
  /** Zoom about a place on the screen: what lies there stays there. */
  const to = useCallback((k: number, x: number, y: number) => {
    if (!box) return;
    const n = Math.max(1, Math.min(4, k));
    if (n === z.current) return;
    keep.current = { x, y, fx: (box.scrollLeft + x) / box.scrollWidth, fy: (box.scrollTop + y) / box.scrollHeight };
    z.current = n; setZoom(n);
  }, [box]);
  useLayoutEffect(() => { const k = keep.current; if (!k || !box) return; keep.current = null; box.scrollLeft = k.fx * box.scrollWidth - k.x; box.scrollTop = k.fy * box.scrollHeight - k.y; }, [zoom, box]);
  /* back where he was */
  useLayoutEffect(() => { if (!box || !f || began.current) return; began.current = true; setAt(f.page); const e = box.querySelector<HTMLElement>(`[data-n="${f.page}"]`); if (e && f.page) box.scrollTop = e.offsetTop - 8; }, [box, f]);
  useEffect(() => {
    if (!box) return;
    let d0 = 0, z0 = 1, last = 0, lx = 0, ly = 0, moved = false;
    const far = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), r = () => box.getBoundingClientRect();
    const start = (e: TouchEvent) => { moved = e.touches.length > 1; if (e.touches.length === 2) { d0 = far(e.touches); z0 = z.current; } };
    const move = (e: TouchEvent) => { if (e.touches.length === 2 && d0) { e.preventDefault(); const b = r(); to(z0 * far(e.touches) / d0, (e.touches[0].clientX + e.touches[1].clientX) / 2 - b.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - b.top); } else moved = true; };
    const end = (e: TouchEvent) => {
      if (e.touches.length) return;
      d0 = 0;
      const t = e.changedTouches[0], now = Date.now();
      if (moved) { last = 0; return; }
      if (now - last < 320 && Math.hypot(t.clientX - lx, t.clientY - ly) < 40) { const b = r(); to(z.current > 1.05 ? 1 : 2, t.clientX - b.left, t.clientY - b.top); last = 0; } else { last = now; lx = t.clientX; ly = t.clientY; }
    };
    box.addEventListener('touchstart', start, { passive: true }); box.addEventListener('touchmove', move, { passive: false }); box.addEventListener('touchend', end, { passive: true });
    return () => { box.removeEventListener('touchstart', start); box.removeEventListener('touchmove', move); box.removeEventListener('touchend', end); };
  }, [box, to]);
  const seen = () => {
    if (!box) return;
    const mid = box.scrollTop + box.clientHeight * 0.4;
    let n = 0;
    for (const e of box.querySelectorAll<HTMLElement>('.sh-leaf')) if (e.offsetTop <= mid) n = Number(e.dataset.n);
    if (n !== at) setAt(n);
  };
  useEffect(() => { if (!api || !began.current) return; const t = setTimeout(() => api.at(id, at), 500); return () => clearTimeout(t); }, [api, id, at]);
  if (!api || !f) return null;
  const px = Math.min(2400, Math.round(Math.min(innerWidth, 460) * Math.min(devicePixelRatio || 1, 2.5) * (zoom > 1.3 ? 2 : 1)));
  const solve = async () => { setSay(''); try { await api.hold(id, at); push({ kind: 'questions', what: 'page' }); } catch (e) { setSay(String((e as Error).message)); } };
  const ask = async () => { setSay(''); try { askAbout((await api.page(id, at, 1400)).url); } catch (e) { setSay(String((e as Error).message)); } };
  return (
    <section className="sh-panel sh-reader" role="dialog" aria-modal="true" aria-label={f.name}>
      <header>
        <button className="sh-round" aria-label="Back" onClick={pop}><Icon name="back" size={22} width={2} /></button>
        <div><b>{f.name}</b><small aria-live="polite">{f.kind === 'pdf' ? `Page ${at + 1} of ${f.pages}` : 'Photo'}</small></div>
        <button className="sh-round" aria-label="More" onClick={() => push({ kind: 'filemenu', what: id })}><Icon name="more" size={20} /></button>
      </header>
      <div className="sh-leaves" ref={setBox} onScroll={seen}>
        <div style={{ width: `${zoom * 100}%` }}>{box && Array.from({ length: f.pages }, (_, n) => <Leaf key={n} api={api} f={f} n={n} w={px} box={box} tall={talls[n] ?? talls[0] ?? 1.414} onTall={onTall} />)}</div>
      </div>
      <footer>
        {say && <p className="sh-note" role="status">{say}</p>}
        <button className="sh-cta" onClick={() => void solve()}><Icon name="pen" size={18} width={2} />Solve this page</button>
        <button className="sh-ghost" onClick={() => void ask()}><Icon name="chat" size={18} width={2} />Ask Amani</button>
      </footer>
    </section>
  );
}
