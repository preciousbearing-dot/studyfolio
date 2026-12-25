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
  brass: 'brass-corner', walnut: 'shelf-walnut', wall: 'wall-linen', grain: 'grain',   /* the cloth's grain, drawn once: worked out by a filter at every size it made each cover dear */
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
      return <><div className="x head">EXERCISE BOOK</div><X c="card0" /><X c="ln" style={{ top: '47cqw' }} /><X c="ln" style={{ top: '64cqw' }} /></>;
    case 'linen': return <><X c="panel" /><X c="br1" /><X c="br2" /></>;
    case 'suede': return <><X c="stitch" /><X c="cband" /></>;
    default: return null;
  }
}

/* On these covers the title has room for one line only (the small line stands right under it): a longer one is set smaller, and only a very
   long one is cut. [width of the title's place, its full size], in hundredths of the cover's width. */
const ONE: Record<string, [number, number]> = {
  forest: [66, 12], cocoa: [76, 11.5], ivory: [56, 12], marble: [46, 9.5], marbled: [46, 9.5], exercise: [66, 9.5], linen: [68, 11.5], pebble: [80, 12], suede: [75, 11.5],
};
function oneLine(k: string, title: string): CSSProperties | undefined {
  const o = ONE[k];
  if (!o) return undefined;
  const size = Math.max(6, Math.min(o[1], o[0] / (title.length * 0.56)));
  return { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontSize: `${size.toFixed(2)}cqw`, lineHeight: `${(o[1] * 1.08).toFixed(2)}cqw` };
}

/** A notebook: its cover, on the block of its pages. `flat`: the cover alone (it is on its way to being open). */
export function Cover({ kind, title = '', sub = '', flat }: { kind: string; title?: string; sub?: string; flat?: boolean }) {
  const k = coverInfo(kind).id;
  const cover = (
    <div className={`bk cv-${k}`} aria-hidden="true">
      <Details kind={k} />
      {title && <div className="t" style={oneLine(k, title)} data-long={title.split(' ').some(w => w.length > 10) || undefined}>{title}</div>}
      {sub && <div className="s">{sub}</div>}
    </div>
  );
  return flat ? cover : <span className="vb">{cover}</span>;
}

/** The small line under the title: the class. (The subject stands on the shelf's plate; both together did not fit a label.) */
export const subline = (meta: { cls: string }): string => meta.cls;
