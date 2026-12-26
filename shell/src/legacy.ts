/* The app core (src/js/*.js) is a set of classic scripts that share globals: the saved data (DATA), storage,
   the notebook page, backups and updates. This file is the only place the new shell reaches into them,
   so the contract stays small and typed. */
import type { Pic } from './Picture';

/** One page: an engine document (drawn by src/js/nb2.js). The shell only counts its blocks. */
export interface PageDoc {
  order: string[];
}

export interface Book {
  id: number;
  title: string;
  /** One of COVER ids (covers.tsx). */
  cover: string;
  paper: string;
  leaves: number;
  meta: { who: string; sub: string; cls: string; date: string };
  pages: PageDoc[];
  dates: string[];
  /** The page it was left on. */
  last: number;
  engine: 2;
  /** Its pages are the 600-wide ones: nothing on them is moved when it is opened. */
  geo?: 2;
  /** When it was made and last opened (ms). */
  made?: number;
  used?: number;
  /** The subject this notebook is School's own for (0.22.0). */
  home?: string;
  /** The notebook that Quick page writes into. */
  rough?: boolean;
  /** Each page's id, in page order, and what a page has of its own by that id (0.9.1): its paper and title. */
  pids?: string[];
  looks?: Record<string, { paper?: string; title?: string }>;
  /** The sets of questions in it (0.21.0). */
  sets?: Record<string, ExSet>;
  /** Each page's rough sheets, by the page's id (0.9.5). */
  sheets?: Record<string, { sid: string; paper: string; page?: { order?: string[] } }[]>;
}

/** One set of questions in a notebook (src/js/exercise.js). */
export interface ExSet {
  topic: string;
  made?: number;
  /** When it was last submitted for marking. */
  sub?: number;
  qs: unknown[];
}
interface ExerApi {
  want(): void;
  listPages(b: Book, sid: string): number[];
  tally(b: Book, sid: string): { all: number; finished: number; part: number; score: number; fixed: number };
}
export interface Done { k: string; t: string; i: number; n: number; name: string; where: string; stands: string }
export interface Question { t: string; lead?: string; a?: string }
/** A block of a lesson, as engine/lessons.js describes them. */
export type Block =
  | ['p', string] | ['m', ...string[]] | ['list', string[]] | ['slip', string, string, string]
  | ['ex', string, [string, string][], string] | ['ask', string, [string, 0 | 1, string][]]
  | ['pic', { type: string; say: string; data?: unknown }] | ['key', string] | ['table', string[], string[][]] | ['graph', Graph];
export interface Graph { c: number[][]; x: [number, number]; ax: [number, number, number][]; dots?: number[]; say: string }
export interface LessonPart { id: string; t: string; cls: string[]; ex: string[]; goal: string; b: Block[];
  /** Only in a lesson that came as a pack: how many questions its practice has, how many of them are new situations (a test), and ids it had before. */
  n?: number; test?: number; was?: string[] }
/** What a lesson leans on: a part of the basics (k), or an earlier topic (what). */
export interface Need { t: string; k?: string; what?: string }
export interface LessonData { id: string; topic: string; parts: LessonPart[]; needs: Need[];
  /** It came as a pack (src/js/topics.js): which printing, the parts changed since he read them, and what was put right. */
  pack?: boolean; version?: number; changed?: string[]; news?: { list: string[]; put: number } }
/** Topics that come as packs (src/js/topics.js). */
export interface PackInfo { id: string; topic: string; version: number; bytes: number; at: number; newer: boolean }
export interface PackOffer { id?: string; topic?: string; bytes?: number; parts?: number; busy?: boolean; newer?: boolean; more?: boolean; share?: number; off?: boolean }
export interface TopicState { here: boolean; get: string[]; bytes: number; busy: boolean; share: number; off: boolean; exams: string[] }
export interface TopicsApi {
  look(byHand?: boolean): Promise<void>;
  offer(topic: string): Promise<PackOffer | null>;
  states(topics: string[]): Promise<Record<string, TopicState>>;
  getAll(ids: string[]): Promise<string>;
  go(): Promise<void>;
  state(): { left: number; all: number; off: boolean } | null;
  stopAll(): void;
  get(id: string): Promise<string>;
  others(): Promise<string[]>;
  all(): Promise<PackInfo[]>;
  msg(): string;
  clear(): void;
  again(id: string, part: string): void;
  seen(id: string): void;
}
export interface Piece { t: string; b?: boolean; m?: boolean; i?: boolean; sup?: boolean; sub?: boolean; bar?: boolean; of?: Piece[]; open?: string; mat?: Piece[][][]; end?: string }
/** The class maker (src/js/maker.js). */
/** The classes that wait to be made: held is '' while one is being made, else why it waits ('used', 'busy', 'off', or 'stopped' by him). */
export interface MakerLine { q: string[]; now: { key: string; t: string; step: string; share: number; say: string } | null; held: string; wait: number; say: string }
/** His PDFs and photos (src/js/papers.js). */
export interface PaperFile { id: string; name: string; kind: 'pdf' | 'photo'; pages: number; bytes: number; at: number; page: number }
export interface PapersApi {
  list(): PaperFile[];
  pick(): Promise<{ file?: PaperFile; say?: string }>;
  photo(done: (f: PaperFile | null, say?: string) => void): Promise<void>;
  page(id: string, n: number, width: number): Promise<{ url: string; w: number; h: number }>;
  face(id: string): Promise<string>;
  at(id: string, page: number): void;
  rename(id: string, name: string): void;
  drop(id: string): Promise<void>;
  send(id: string): Promise<string>;
  /** The page the questions are read from, once a notebook is chosen. */
  hold(id: string, n: number): Promise<void>;
  wait: Blob | null;
}
let papersModule: PapersApi | undefined;
export async function papers(): Promise<PapersApi> {
  return (papersModule ??= ((await import(/* @vite-ignore */ new URL('js/papers.js', document.baseURI).href)) as { FILEBOX: PapersApi }).FILEBOX);
}
/** Questions asked for in the ordinary way are not read from a page he looked at before. */
export const forgetPage = (): void => { if (papersModule) papersModule.wait = null; };

/** Long work, messages and what is done without asking (src/js/work.js). */
export interface WorkApi {
  set(): { ready?: 0 | 1; day?: 0 | 1; hour?: number };
  auto(): { topics?: 0 | 1; classes?: 0 | 1 };
  /** f is called whenever the phone is online again; what comes back ends it. */
  online(f: () => void): () => void;
  may(): { may: boolean; ask: boolean };
  keeps(): boolean;
  ask(byHand?: boolean): Promise<unknown>;
  remind(): void;
  now(): Promise<boolean>;
}
export const work = (): WorkApi | null => (window as unknown as { WORK?: WorkApi }).WORK ?? null;
/** The classes Amani recorded for the topics (src/js/recorded.js). */
export interface RecordedApi {
  on(f: () => void): () => void;
  has(key: string): boolean;
  state(key: string): { here: boolean; secs: number; bytes: number; busy: boolean; now: boolean; share: number; off: boolean; bad: string } | null;
  pack(id: string): { of: number; left: number; bytes: number; busy: number; share: number; off: boolean; bad: string };
  get(keys: string[]): Promise<boolean>;
  all(id: string): Promise<boolean>;
  drop(id: string): void;
  remove(key: string): Promise<void>;
}
export interface MakerApi {
  on(f: () => void): () => void;
  can(): Promise<string>;
  /** One part: at is its place in the line (-1 not in it); old: made before her pen wrote all she explains. */
  state(key: string): { job: { step: string; share: number; say: string } | null; at: number; of: number; held: string; say: string; msg: string; old: boolean; unheard: boolean; broken: number; looking: boolean };
  /** Listens to classes of before with the Groq key alone: which of them are whole? */
  check(keys: string[]): Promise<void>;
  line(): MakerLine;
  make(pack: string, part: string): Promise<void>;
  all(pack: string): Promise<void>;
  go(): Promise<void>;
  goOn(): Promise<void>;
  drop(key: string): void;
  clear(): void;
  stop(): void;
  remove(key: string): Promise<void>;
}
/** Wrong answers that come back (src/js/comeback.js): Home asks at every start, and gets it without the lessons. */
let backModule: Promise<LessonApi['again']> | null = null;
export const comeback = (): Promise<LessonApi['again']> => (backModule ??= (import(/* @vite-ignore */ new URL('js/comeback.js', document.baseURI).href) as Promise<{ BACK: LessonApi['again'] }>).then(m => m.BACK));
/** The lessons of School (src/js/lesson.js), loaded the first time one is asked for. */
export interface LessonApi {
  /** Is it taught in the Classroom too? */
  board(id: string, part?: string): boolean;
  maker(): Promise<MakerApi>;
  recorded(): Promise<RecordedApi>;
  /** The lessons of a topic of School, by the names they are asked for. */
  all(topic: string): Promise<string[]>;
  topics: TopicsApi;
  load(topic: string): Promise<LessonData>;
  practice(topic: string): Promise<(part: string) => Promise<Question[]>>;
  /** Wrong answers that come back (engine/again.js). */
  again: { KEY: string; TITLE: string; state(): Promise<{ now: number; topics: string[]; next: number; later: number; open: { id: number; sid: string } | null }>; questions(): Promise<Question[]> };
  solved(parts: { n: number; test: boolean; best: { n: number; of: number } | null }[]): { done: number; of: number; all: boolean };
  idOf(what: string): Promise<string>;
  key(id: string, part: string): string;
  pieces(text: string): Piece[];
  plain(text: string): string;
  show(host: HTMLElement, line: string, size: number, room: number): void;
  /** The facts of a picture → the drawing, or why there is none. */
  picture(type: string, data: unknown): Pic | { why: string };
}
/** Tests against the clock (src/js/examroom.js), loaded when one is asked for. */
export interface ExamApi {
  KEY: string;
  SIZES: [string, string, number][];
  EXAMS: string[];
  spent(seconds: number): string;
  result(set: unknown): { right: number; after: number; of: number };
  topics(o: { cls: string; exam: string }): Promise<string[]>;
  make(o: { cls: string; exam: string; size: string }): Promise<{ qs: Question[]; mins: number }>;
  open(): { id: number; sid: string } | null;
}
let examModule: Promise<ExamApi> | null = null;
export const examroom = (): Promise<ExamApi> => (examModule ??= (import(/* @vite-ignore */ new URL('js/examroom.js', document.baseURI).href) as Promise<{ EXAMROOM: ExamApi }>).then(m => m.EXAMROOM));
/** One notebook for each subject (src/js/study.js). */
interface StudyApi {
  SIZES: number[];
  home(sub: string): Book | undefined;
  setHome(b: Book, sub: string): void;
  used(b: Book): number;
  room(b: Book): number;
  history(b: Book, topic: string): Done[];
  enter(b: Book, topic: string, kind: string | undefined, sub: string): number;
  look(sheet: string): void;
  practise(b: Book, topic: string, sub: string, key: string, qs: () => Question[], part?: string, exam?: { mins: number; calc?: boolean; name?: string }): number;
  best(...keys: string[]): { n: number; of: number } | null;
}
export const study = (): StudyApi | undefined => (window as unknown as { STUDY?: StudyApi }).STUDY;
export const exer = (): ExerApi | undefined => (window as unknown as { EXER?: ExerApi }).EXER;

export interface Shelf {
  id: number;
  name: string;
  ids: number[];
}

export interface LibLook {
  wall: string;
  wood: string;
  plate: string;
  space: string;
  /** 1 once he has chosen something himself. */
  chosen?: number;
}

/** The saved settings and library (DATA in src/js/model.js). */
export interface SavedData {
  books: Book[];
  shelves: Shelf[];
  uid: number;
  /** Where the handle of the page's tools stands. */
  desk?: { side: string; y: number };
  /** 'forest' | 'midnight' | 'cocoa' | 'pure'; before 0.6.0 it was 'ivory' | 'midnight' | 'library'. */
  theme?: string;
  /** 'light' | 'dark' | 'auto' (added in 0.6.0). */
  mode?: string;
  /** The brand's look: theme, letters, which look the notebook wears (theme.ts lookNow cleans it). */
  look?: Record<string, string | number | undefined>;
  /** The page's own light or dark, apart from the app (STYLE-07, 0.9.0): 'app' | 'light' | 'dark'. */
  pagelook?: string;
  /** 0: no words are offered on the ABC tab. */
  words?: 0 | 1;
  /** 1 once the welcome tour has been finished or skipped (added in 0.6.0). */
  tour?: number;
  /** The guided tour of a notebook: 1 owed to a new student, 2 seen. */
  guide?: number;
  /** The writing font, for example "'Kalam'". */
  hand?: string;
  /** InkHand: pen strokes over the writing (src/js/inkpen.js). on 1 = chosen; the rest is the virtual hand. */
  ink?: { on?: number; skin?: string; hand?: number; size?: number; left?: number; rate?: number; way?: string; speed?: string };
  /** The calculator (src/js/calc.js); the shell only picks its design (spec tools.md TD-11). */
  calc?: { skin?: string; [k: string]: unknown };
  /** Rough paper: the paper of a new sheet, and how wide it opens. */
  rgpaper?: string;
  rgw?: number;
  /** Amani: when she speaks up, her bubble, who answers, how she teaches, where her icon stands (src/js/amani.js cleans it). */
  amani?: { x?: number; y?: number; bub?: string; often?: string; [k: string]: unknown };
  /** How new shapes are drawn. */
  shapes?: { free?: boolean; unit?: string; size?: string; names?: string; finger?: string; [k: string]: unknown };
  /** Turning a page: 'curl' | 'off'. */
  flip?: string;
  fs: number;
  /** The student's first name, for the greetings. */
  name: string;
  trash: { at: number; book: Book }[];
  lastExport: number;
  lib: LibLook;
}

export interface SafeState {
  msg: string;
  busy: boolean;
  backups: { key: string; at: number; books: { id: number; title: string; pages: number }[] }[] | null;
}

export interface SafeApi {
  exportAll(): void;
  sendAll(): void;
  exportOne(id: number): void;
  importCopy(): void;
  remindLater(): void;
  showBackups(): Promise<void>;
  restoreBackup(key: string, id: number): void;
  untrash(id: number): void;
  purge(id: number): void;
  trash(id: number): void;
  exportOld(): void;
  bringOld(): void;
  /** When the old notebooks are deleted (ms), or 0 when there are none. */
  oldUntil(): number;
  remindBackup(): boolean;
  niceDate(t: number): string;
  hasWriting(books: Book[]): boolean;
  clear(): void;
  /** 'test' in the test app. */
  channel(): string;
  keySpeed(): { n: number; median: number; p95: number };
  loadTestBook(): Promise<void>;
  loadStressBook(): Promise<void>;
}

/** One AI service on the keys screen (src/js/ai.js AI.list). */
export interface AiService {
  id: string;
  name: string;
  has: boolean;
  /** The last four characters of its key. */
  end?: string;
  testing: boolean;
  test?: { ok: boolean; say: string; model?: string; firstMs?: number; models?: number };
  /** Questions sent today, and left today when that is known. */
  today?: number;
  left?: number;
  restingUntil?: number;
}

export interface AiApi {
  ready: Promise<void>;
  can(): boolean;
  lost(): boolean;
  list(): AiService[];
  on(f: () => void): () => void;
  setKey(id: string, key: string): Promise<{ ok: boolean; say: string }>;
  removeKey(id: string): Promise<void>;
  test(id: string): Promise<{ ok: boolean; say: string }>;
}

export interface UpdateState {
  info: { version: string } | null;
  msg: string;
  checking: boolean;
}

/* These are top-level consts and functions of the classic scripts. They are shared by every classic script by name,
   but consts are not properties of window, so they are read by name here (the bundler leaves free names alone). */
declare const DATA: SavedData | undefined;
declare const SAFE: SafeState | undefined;
declare const SAFE_API: SafeApi | undefined;
declare const UP: UpdateState | undefined;
declare const APP_VERSION: string | undefined;
declare function emptyDoc(): PageDoc;
declare function today(): string;
declare function openBook(id: number, pg?: number): boolean;
declare function checkUpdate(byHand: boolean): void;
declare function showUpdate(): void;

interface LegacyWindow {
  /** Saves DATA 200 ms later (src/js/store.js). */
  save?: () => void;
}
const w = window as unknown as LegacyWindow;

const blank: SavedData = { books: [], shelves: [], uid: 1, fs: 18, name: '', trash: [], lastExport: 0, lib: { wall: 'classic', wood: 'classic', plate: 'brass', space: 'roomy' } };

/** The saved data, or an empty library before the core has started (or in isolation). */
export function data(): SavedData {
  return typeof DATA === 'undefined' ? blank : DATA;
}
/** The part the theme code reads and writes. */
export const settings = data;

export function saveSettings(): void {
  w.save?.();
}
export const save = saveSettings;

export const safe = (): SafeState => (typeof SAFE === 'undefined' ? { msg: '', busy: false, backups: null } : SAFE);
export const safeApi = (): SafeApi | null => (typeof SAFE_API === 'undefined' ? null : SAFE_API);
export const update = (): UpdateState => (typeof UP === 'undefined' ? { info: null, msg: '', checking: false } : UP);
export const version = (): string => (typeof APP_VERSION === 'undefined' ? '' : APP_VERSION);
export const newPage = (): PageDoc => (typeof emptyDoc === 'function' ? emptyDoc() : { order: [] });
export const todayText = (): string => (typeof today === 'function' ? today() : new Date().toLocaleDateString('en-GB'));
export const open = (id: number, pg?: number): boolean => (typeof openBook === 'function' ? openBook(id, pg) : false);
let lessonModule: Promise<LessonApi> | undefined;
export function lessons(): Promise<LessonApi> {
  lessonModule ??= (import(/* @vite-ignore */ new URL('js/lesson.js', document.baseURI).href) as Promise<{ LESSONS: LessonApi }>).then(m => m.LESSONS);
  lessonModule.catch(() => { lessonModule = undefined; });
  return lessonModule;
}
/** The board of the Classroom (src/js/room.js). */
export interface BoardData { t: string; s: [string, ...unknown[][]][] }
export interface BoardState { board: number; step: number; boards: number; steps: number; playing: boolean; over: boolean; text: string; title: string;
  /** The revision she has just asked about ('basic.signs.3'), or ''. */
  ask: string }
export interface BoardPlayer {
  play(): void; pause(): void; next(): void; prev(): void; go(board: number, step?: number): void;
  rate(v: number): void; mute(v: boolean): void; redraw(): void; end(): void;
}
/** When every piece of a part is said and written, and her recording of it. */
export interface BoardTake { take: { end: number }; /** null: the sound has still to be fetched (src/js/voices.js) */ src: string | null; bytes?: number; /** things that move on the board (showsOf in engine/boards.js) */ shows?: object[] }
export interface VoicesLeft { of: number; n: number; bytes: number; busy: boolean; share: number; off: boolean }
export interface Revision { part: string; n: number; t: string; of: string }
export interface BoardApi {
  /** part: for a class made on this phone, which is kept by itself. */
  load(id: string, part?: string): Promise<Record<string, BoardData[]>>;
  minutes(id: string): Promise<Record<string, number>>;
  take(id: string, part: string): Promise<BoardTake | null>;
  /** Fetches the sound of a class that comes with the app, and says where it is. */
  voice(id: string, part: string): Promise<string | null>;
  voices: { left(id: string): Promise<VoicesLeft>; all(id: string): Promise<void>; go(): Promise<void> };
  create(host: HTMLElement, list: BoardData[], o: { say(s: BoardState): void; ask?(id: string): void; named?(id: string): string } & Partial<BoardTake>): BoardPlayer;
  /** What 'basic.signs.3' is: a part of the basics and one of its boards. */
  revision(id: string): Revision | null;
  revise(id: string): Promise<(Revision & { list: BoardData[] } & Partial<BoardTake>) | null>;
}
let boardModule: Promise<BoardApi> | undefined;
export function boards(): Promise<BoardApi> {
  boardModule ??= (import(/* @vite-ignore */ new URL('js/room.js', document.baseURI).href) as Promise<{ ROOM: BoardApi }>).then(m => m.ROOM);
  boardModule.catch(() => { boardModule = undefined; });
  return boardModule;
}
/* ---- Amani (src/js/amani.js) ---- */
export interface AmaniSet { mem: 'on' | 'off'; often: string; bub: 'think' | 'speech'; model: string; mode: string; chr: string; lang: string; len: string; way: string; x: number; y: number }
/** What a touch does: `do` and what it needs. */
export interface Act { do: string; to?: string; id?: number | string; pg?: number; topic?: string; [k: string]: unknown }
export type Reply = [string, Act?];
export interface Look { k: 'page' | 'topic' | 'none'; title: string; sub: string; topic: string; question: string; id?: number; pg?: number; what?: string; part?: string }
export type Told = { k: 'p'; t: string } | { k: 'list'; l: string[] } | { k: 'work'; l: [string, string][]; marks?: string[] };
export interface Note { id: number; k: string; t: string; at: number; by: 'you' | 'amani'; topic?: string }
export interface MemoryList { on: boolean; notes: Note[]; facts: string[] }
export type Msg = { r: 'u'; t: string; pic?: string }
  | { r: 'a'; trace: string[]; parts: Told[]; cards: (Act & { t: string; s: string; pic: string })[]; next: Reply[]; by: string; busy?: boolean; fresh?: boolean; tone?: string; kept?: { id: number; t: string }[] };
export interface Talk { id: number; at: number; title: string; about: string; msgs: Msg[] }
export interface Where { kind: string; what?: string; k?: string; t?: string; light?: boolean }
export interface Say { id: string; say: string; acts: [string, Act | null][] }
export interface ModelLine { id: string; service: string; sees: boolean; resting: boolean }
export interface AmaniApi extends Pick<LessonApi, 'pieces' | 'show' | 'plain'> {
  set(): AmaniSet;
  put(k: string, v: string | number): void;
  on(f: () => void): () => void;
  count(): number;
  state(): string;
  talk(): Talk | null;
  look(): Look | null;
  lookAt(k: Look | null): void;
  places(at: Where): Look[];
  start(): Reply[];
  /** Sends his words (and a picture). What the shell must do then, or null when it is a matter of the talk. */
  send(t: string, o?: { pic?: string; topics?: string[] }): Promise<Act | null>;
  explain(o: unknown): Promise<void>;
  act(a: Act, words: string): Act | null;
  stop(): void;
  fresh(): void;
  talks(): Promise<(Pick<Talk, 'id' | 'at' | 'title' | 'about'> & { sum: string })[]>;
  openTalk(id: number): Promise<void>;
  dropTalk(id: number): Promise<void>;
  speak(at: Where, force?: boolean): Promise<Say | null>;
  told(id: string): void;
  slip(): Say | null;
  slipDone(): void;
  names: Record<'chr' | 'lang' | 'len' | 'way' | 'mode', [string, string, ...unknown[]][]>;
  modelName(id: string): string;
  service(id: string): [string, string];
  models(): Promise<{ can: boolean; list: ModelLine[] }>;
  /** What she remembers. An empty answer of add and edit: it cannot be kept. */
  memory: { list(): Promise<MemoryList>; kinds: Record<string, string>; add(t: string): Promise<Note | null>; edit(id: number, t: string): Promise<boolean>; forget(id: number): Promise<void>; forgetAll(): Promise<void> };
  /** Lets him take or choose a photo and frame it. '' when it began, 'key' or 'none' when no service can read a picture. */
  photo(camera: boolean, cb: (url: string) => void): Promise<string>;
  hold(): void;
  point(): void;
}
let amaniModule: Promise<AmaniApi> | undefined;
export function amani(): Promise<AmaniApi> {
  amaniModule ??= (import(/* @vite-ignore */ new URL('js/amani.js', document.baseURI).href) as Promise<{ AMANI: AmaniApi }>).then(m => m.AMANI);
  amaniModule.catch(() => { amaniModule = undefined; });
  return amaniModule;
}
declare const S: { kb: boolean; panel: boolean; pnav: boolean; sheet: unknown; desk?: boolean; draw?: boolean; kit?: unknown; calc?: string | null };
declare function closeBook(): void;
/** The open notebook, for the place of her icon: something lies over it, how high the keys are, where the tools' handle stands. */
export function pageNow(): { away: boolean; keys: number; calc: boolean } {
  const h = (q: string) => (document.querySelector(q) as HTMLElement | null)?.offsetHeight ?? 0;
  return { away: !!(S.panel || S.pnav || S.sheet || S.desk || S.draw || S.kit || S.kb && document.querySelector('#figline .fgbar')) || document.documentElement.hasAttribute('data-wide'), keys: S.kb ? h('#app #kb') + h('#app .tools') + h('#app #figline') : 0, calc: S.calc === 'open' };
}
export const leaveBook = (): void => closeBook();
/** The photo being framed: back closes that first. */
export const snapBack = (): boolean => (window as unknown as { SNAP?: { back(): boolean } }).SNAP?.back() ?? false;
let aiModule: Promise<AiApi> | undefined;
/** The AI services, loaded the first time they are asked for. */
export function ai(): Promise<AiApi> {
  aiModule ??= (import(/* @vite-ignore */ new URL('js/ai.js', document.baseURI).href) as Promise<{ AI: AiApi }>).then(async m => {
    await m.AI.ready;
    return m.AI;
  });
  aiModule.catch(() => { aiModule = undefined; });
  return aiModule;
}
declare const NativeClip: { read(): Promise<{ text?: string }> } | null | undefined;
/** What is on the phone's clipboard, or '' (in a plain browser too). */
export async function clipboardText(): Promise<string> {
  try {
    return (typeof NativeClip === 'undefined' || !NativeClip ? '' : (await NativeClip.read()).text) ?? '';
  } catch {
    return '';
  }
}
export function checkForUpdate(): void {
  if (typeof checkUpdate === 'function') checkUpdate(true);
}
export function showTheUpdate(): void {
  if (typeof showUpdate === 'function') showUpdate();
}

/* ---- a notebook as a PDF (src/js/pdf.js) ---- */
export function pdfPrefs(): { lines?: 0 | 1 } {
  const d = data() as unknown as { pdf?: { lines?: 0 | 1 } };
  if (!d.pdf || typeof d.pdf !== 'object') d.pdf = {};
  return d.pdf;
}
/** What to tell him, or '' when all went well. */
export async function makePdf(o: { id: number; from: number; to: number }): Promise<string> {
  try { return await ((await import(/* @vite-ignore */ new URL('js/pdf.js', document.baseURI).href)) as { make(x: typeof o): Promise<string> }).make(o); } catch { return 'The PDF could not be made. Close the app, open it and try again.'; }
}
