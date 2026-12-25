/* The library: notebooks, shelves, the rough-work notebook and the library's look.
   Everything is kept in the saved data (DATA, see legacy.ts); every change is saved and redraws the screens. */
import { data, newPage, save, todayText, type Book, type SavedData, type Shelf } from './legacy';
import { bump, useShell } from './state';

export const SUBJECTS = ['Mathematics', 'Further Maths', 'Physics', 'Chemistry', 'Biology', 'English'] as const;
export const CLASSES = ['SS1', 'SS2', 'SS3'] as const;
export const PAPERS = [
  { id: 'ruled', name: 'Ruled' },
  { id: 'grid', name: 'Squared' },
  { id: 'graph', name: 'Graph' },
  { id: 'dotted', name: 'Dotted' },
  { id: 'blank', name: 'Plain' },
] as const;
export const ROUGH = 'Rough work';
const OTHER = 'Other';

/** Re-reads the data whenever it changes. */
export function useData(): SavedData {
  useShell();
  return data();
}

/** Saves, and redraws every screen. */
export function changed(): void {
  placeAll();
  save();
  bump();
}

const nextId = (): number => data().uid++;
export const bookById = (id: number | undefined): Book | undefined => data().books.find(b => b.id === id);
export const written = (b: Book): number => b.pages.filter(p => p && Array.isArray(p.order) && p.order.length).length;

/** The shelf for a subject (made when it is first needed). */
function shelfNamed(name: string): Shelf {
  const d = data();
  let s = d.shelves.find(x => x.name === name);
  if (!s) {
    s = { id: nextId(), name, ids: [] };
    d.shelves.push(s);
  }
  return s;
}
const shelfNameFor = (b: Book): string => (b.rough ? OTHER : b.meta.sub || OTHER);

/** Every notebook on exactly one shelf, in order; notebooks that are gone are taken off. Safe to call often. */
export function placeAll(): void {
  const d = data();
  if (!Array.isArray(d.shelves)) d.shelves = [];
  const live = new Set(d.books.map(b => b.id)), seen = new Set<number>();
  for (const s of d.shelves) {
    s.ids = s.ids.filter(id => live.has(id) && !seen.has(id));
    s.ids.forEach(id => seen.add(id));
  }
  for (const b of d.books) if (!seen.has(b.id)) shelfNamed(shelfNameFor(b)).ids.unshift(b.id);
}

export interface NewBook {
  title: string;
  cover: string;
  sub: string;
  cls: string;
  paper: string;
  /** The Rough work notebook (Quick page): kept on the Other shelf. */
  rough?: boolean;
  /** Its size; a leaf is two pages. */
  leaves?: number;
}
export function createBook(n: NewBook): Book {
  const d = data();
  const now = Date.now();
  const b: Book = {
    id: nextId(), title: n.title.trim().slice(0, 80) || n.sub, cover: n.cover, paper: n.paper, leaves: n.leaves ?? 40,
    meta: { who: d.name, sub: n.sub, cls: n.cls, date: todayText() }, pages: [newPage()], dates: [todayText()], last: 0, engine: 2, geo: 2,
    made: now, used: now, ...(n.rough ? { rough: true } : {}),
  };
  d.books.unshift(b);
  shelfNamed(shelfNameFor(b)).ids.unshift(b.id);
  changed();
  return b;
}

/** Has the last page been used: writing on it or on its rough paper, or a title of its own (PAGE-13)? */
export function lastUsed(b: Book): boolean {
  const i = b.pages.length - 1;
  const pid = b.pids?.[i] ?? String(i);
  return !!b.pages[i]?.order?.length || !!b.looks?.[pid]?.title || !!b.sheets?.[pid]?.some(s => s.page?.order?.length);
}

/** Quick page: a fresh page at the end of the "Rough work" notebook (made the first time). Returns the notebook and page. */
export function quickPage(): { id: number; pg: number } {
  const d = data();
  let b = d.books.find(x => x.rough);
  if (!b) b = createBook({ title: ROUGH, cover: 'exercise', sub: 'Mathematics', cls: '', paper: 'ruled', rough: true });
  if (lastUsed(b)) {
    b.pages.push(newPage());
    b.dates.push(todayText());
  }
  changed();
  return { id: b.id, pg: b.pages.length - 1 };
}

/** The notebooks opened most recently, newest first. */
export function recent(n: number): Book[] {
  return data().books.filter(b => b.used).sort((a, b) => (b.used ?? 0) - (a.used ?? 0)).slice(0, n);
}

export function rename(id: number, title: string): void {
  const b = bookById(id);
  if (!b || !title.trim()) return;
  b.title = title.trim().slice(0, 80);
  changed();
}
export function setCover(id: number, cover: string): void {
  const b = bookById(id);
  if (!b) return;
  b.cover = cover;
  changed();
}
export function moveTo(id: number, shelfId: number): void {
  const d = data();
  for (const s of d.shelves) s.ids = s.ids.filter(x => x !== id);
  d.shelves.find(s => s.id === shelfId)?.ids.unshift(id);
  changed();
}
export function newShelf(name: string): Shelf {
  const s = { id: nextId(), name: name.trim().slice(0, 30) || 'New shelf', ids: [] };
  data().shelves.push(s);
  changed();
  return s;
}
export function renameShelf(id: number, name: string): void {
  const s = data().shelves.find(x => x.id === id);
  if (!s || !name.trim()) return;
  s.name = name.trim().slice(0, 30);
  changed();
}
/** Only an empty shelf can be taken away. */
export function removeShelf(id: number): void {
  const d = data();
  d.shelves = d.shelves.filter(s => s.id !== id || s.ids.length > 0);
  changed();
}
/** Arrange shelves: the new order of every shelf at once. */
export function arrange(rows: { id: number; ids: number[] }[]): void {
  const d = data();
  for (const r of rows) {
    const s = d.shelves.find(x => x.id === r.id);
    if (s) s.ids = r.ids.slice();
  }
  changed();
}

/* ---------- the library's look ---------- */
export interface LookOption {
  id: string;
  name: string;
  css: string;
  dark?: boolean;
}
/* light from a lamp above, on the walls of the brand */
const LAMP = 'radial-gradient(95% 78% at 50% -4%,rgba(255,232,190,.62),rgba(255,214,150,.12) 55%,transparent 75%)';
export const WALLS: readonly LookOption[] = [
  { id: 'walnut', name: 'Walnut', css: `${LAMP},linear-gradient(rgba(38,22,10,.3),rgba(20,10,4,.5)),var(--tx-walnut) center/480px`, dark: true },
  { id: 'plaster', name: 'Plaster', css: 'linear-gradient(#e6e2da,#cfc9be)' },
  { id: 'classic', name: 'Classic', css: 'linear-gradient(180deg,#E9DFCC,#F1E9DA 55%,#EDE3D1)' },
  { id: 'linen', name: 'Linen', css: 'var(--tx-wall) center/cover' },
  { id: 'paper', name: 'Paper', css: '#FBF8F1' },
  { id: 'forest', name: 'Green linen', css: 'var(--tx-green) center/260px', dark: true },
  { id: 'navy', name: 'Navy leather', css: 'var(--tx-navy) center/260px', dark: true },
  { id: 'suede', name: 'Cocoa suede', css: 'var(--tx-suede) center/260px', dark: true },
  { id: 'oxblood', name: 'Oxblood', css: 'var(--tx-oxblood) center/260px', dark: true },
  { id: 'marble', name: 'Marbled', css: 'var(--tx-marble) center/300px', dark: true },
  { id: 'adire', name: 'Adire', css: 'var(--tx-adire) center/220px', dark: true },
  { id: 'night', name: 'Night', css: 'linear-gradient(180deg,#1A2622,#22302B)', dark: true },
];
export const WOODS: readonly LookOption[] = [
  { id: 'walnut', name: 'Walnut', css: 'linear-gradient(rgba(255,226,180,.62),rgba(255,214,160,.16) 14%,rgba(0,0,0,.28)),var(--tx-walnut) center/300px' },
  { id: 'classic', name: 'Classic', css: 'linear-gradient(180deg,#B07A4A 0,#8E5C34 30%,#6E4426 100%)' },
  { id: 'white', name: 'White', css: 'linear-gradient(#fff,#e2e2de 40%,#c4c4bf)' },
  { id: 'oak', name: 'Light oak', css: 'linear-gradient(180deg,#E6C796,#C9A06A 40%,#A98049)' },
  { id: 'ebony', name: 'Ebony', css: 'linear-gradient(180deg,#54443A,#30251F 40%,#1E1612)', dark: true },
];
export const PLATES = [
  { id: 'brass', name: 'Brass' },
  { id: 'carved', name: 'Carved' },
  { id: 'hidden', name: 'Hidden' },
] as const;
export const SPACES = [
  { id: 'wide', name: '2', per: 2 },
  { id: 'roomy', name: '3', per: 3 },
  { id: 'cosy', name: '4', per: 4 },
] as const;
export const DEFAULT_LOOK = { wall: 'walnut', wood: 'walnut', plate: 'brass', space: 'roomy' };

/** What he chose. Until 0.31 every library was saved with the classic wall and wood, chosen or not: those get the walnut. */
export function libNow(): typeof DEFAULT_LOOK {
  const l = { ...DEFAULT_LOOK, ...(data().lib || {}) };
  return !data().lib?.chosen && l.wall === 'classic' && l.wood === 'classic' ? { ...l, wall: DEFAULT_LOOK.wall, wood: DEFAULT_LOOK.wood } : l;
}
export function look(): { wall: LookOption; wood: LookOption; plate: string; per: number } {
  const L = libNow();
  return {
    wall: WALLS.find(w => w.id === L.wall) ?? WALLS[0],
    wood: WOODS.find(w => w.id === L.wood) ?? WOODS[0],
    plate: PLATES.some(p => p.id === L.plate) ? L.plate : 'brass',
    per: (SPACES.find(s => s.id === L.space) ?? SPACES[0]).per,
  };
}
export function setLook(next: Partial<typeof DEFAULT_LOOK>): void {
  const d = data();
  d.lib = { ...libNow(), ...next, chosen: 1 };
  changed();
}
