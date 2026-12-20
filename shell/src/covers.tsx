/* The notebook covers: nine drawn in code and six made from his textures. The name and subject are always
   written by the app, so they stay sharp at any size (on the shelf, in the pickers and full screen as a book opens). */
import type { CSSProperties } from 'react';
import './covers.css';

export interface CoverInfo {
  id: string;
  name: string;
  about: string;
  /** Made from one of his pictures. */
  photo?: boolean;
}

export const COVERS: readonly CoverInfo[] = [
  { id: 'forest', name: 'Forest linen', about: 'Green linen, brass corners, gold foil' },
  { id: 'midnight', name: 'Midnight leather', about: 'Navy leather, tooled gold border' },
  { id: 'cocoa', name: 'Cocoa suede', about: 'Soft brown, copper band' },
  { id: 'ivory', name: 'Ivory cloth', about: 'Ivory weave, forest spine' },
  { id: 'oxblood', name: 'Oxblood crest', about: 'Deep red, gold crest' },
  { id: 'marble', name: 'Marble ledger', about: 'Marbled paper, leather corners' },
  { id: 'adire', name: 'Adire indigo', about: 'Nigerian indigo resist-dye' },
  { id: 'exercise', name: 'Exercise book', about: 'The school exercise book, refined' },
  { id: 'pure', name: 'Pure', about: 'Matte white, black spine' },
  { id: 'linen', name: 'Linen and brass', about: 'Green linen, antique brass corners', photo: true },
  { id: 'calf', name: 'Navy calf', about: 'Navy leather, gold rules', photo: true },
  { id: 'pebble', name: 'Oxblood pebble', about: 'Oxblood leather, gold crest', photo: true },
  { id: 'marbled', name: 'Marbled boards', about: 'Marbled paper, leather spine', photo: true },
  { id: 'adirecloth', name: 'Adire cloth', about: 'Adire, indigo label', photo: true },
  { id: 'suede', name: 'Stitched suede', about: 'Cocoa suede, saddle stitching', photo: true },
];
export const coverInfo = (id: string): CoverInfo => COVERS.find(c => c.id === id) ?? COVERS[0];

/** His pictures, as CSS variables (absolute addresses, so they work from any stylesheet). */
export const TEXTURES: Record<string, string> = {
  green: 'tex-green', navy: 'tex-navy', oxblood: 'tex-oxblood', marble: 'tex-marble', adire: 'tex-adire', suede: 'tex-suede',
  brass: 'brass-corner', walnut: 'shelf-walnut', wall: 'wall-linen',
};
let texturesSet = false;
export function setTextures(): void {
  if (texturesSet) return;
  texturesSet = true;
  const root = document.documentElement;
  for (const [k, file] of Object.entries(TEXTURES)) root.style.setProperty('--tx-' + k, `url("${new URL(`img/art/${file}.webp`, document.baseURI).href}")`);
}

const CREST = (
  <svg viewBox="0 0 24 24" style={{ width: '60%', height: '60%' }} fill="none" stroke="#D9B56E" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 7C10 5.5 7 5 4 5.5V18c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5.5C17 5 14 5.5 12 7zM12 7v12.5" />
  </svg>
);
const X = ({ c, style }: { c: string; style?: CSSProperties }) => <div className={'x ' + c} style={style} />;

/** The details of each cover (rules, corners, plates), under the title. */
function Details({ kind }: { kind: string }) {
  switch (kind) {
    case 'forest': return <><X c="rule" /><X c="c1" /><X c="c2" /></>;
    case 'midnight': case 'calf': return <><X c="rule" /><X c="orn" /></>;
    case 'cocoa': case 'pure': return <X c="band" />;
    case 'ivory': return <><X c="band" /><X c="line" /></>;
    case 'oxblood': return <div className="x crest">{CREST}</div>;
    case 'pebble': return <><X c="rule" /><div className="x crest">{CREST}</div></>;
    case 'marble': case 'marbled': return <><X c="spine" /><X c="c1" /><X c="c2" /><X c="plate" /></>;
    case 'adire': case 'adirecloth': return <X c="plate" />;
    case 'exercise':
      return <><div className="x head">EXERCISE BOOK</div><X c="label" /><X c="ln" style={{ top: '47cqw' }} /><X c="ln" style={{ top: '64cqw' }} /></>;
    case 'linen': return <><X c="panel" /><X c="br1" /><X c="br2" /></>;
    case 'suede': return <><X c="stitch" /><X c="tag" /></>;
    default: return null;
  }
}

export function Cover({ kind, title = '', sub = '', className = '', style }: { kind: string; title?: string; sub?: string; className?: string; style?: CSSProperties }) {
  const k = coverInfo(kind).id;
  return (
    <div className={`bk cv-${k} ${className}`} style={style} aria-hidden="true">
      <Details kind={k} />
      {title && <div className="t">{title}</div>}
      {sub && <div className="s">{sub}</div>}
    </div>
  );
}

/** The small line under the title: class and subject, as on the canvas ("SS1 · Algebra"). */
export function subline(meta: { sub: string; cls: string }, title: string): string {
  const parts = [meta.cls, meta.sub !== title ? meta.sub : ''].filter(Boolean);
  return parts.join(' · ');
}
