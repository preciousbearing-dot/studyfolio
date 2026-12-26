/* What the new shell is showing. A tiny store so React and the Android back button (via window.SHELL) share it. */
import { useSyncExternalStore } from 'react';

export type Phase = 'splash' | 'tour' | 'app';
export type View = 'home' | 'library' | 'school' | 'classroom';
/** Things drawn over a view. Back closes the top one first. */
export type LayerKind =
  | 'plus' | 'newbook' | 'menu' | 'rename' | 'cover' | 'move' | 'delete'
  | 'arrange' | 'libstyle' | 'settings' | 'appearance' | 'backups' | 'trash' | 'old' | 'addfile' | 'file' | 'filemenu' | 'questions' | 'topic' | 'homebook' | 'exam' | 'lesson' | 'part' | 'board' | 'quick' | 'size' | 'pdf' | 'ai' | 'aikey' | 'memory' | 'packs' | 'set' | 'name' | 'subject' | 'progress' | 'collection' | 'letter' | 'guess' | 'find' | 'contents';
export interface Layer {
  kind: LayerKind;
  /** The notebook it is about (menu, rename, cover, move, delete). */
  id?: number;
  /** For 'file' and 'filemenu': which file. For 'questions': 'page' when they come from a page of a file. For 'aikey': which service. For 'set': which page of Settings. */
  what?: string;
  /** For 'homebook': what to open then (notes, practice, exercise, or 'do:' and a part of the lesson). For 'part' and 'board': which part. For 'quick': which revision ('basic.signs.3'). */
  k?: string;
}
/** Kept for the old contract: SHELL.open('appearance'). */
export type Panel = 'appearance' | 'settings';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** A notebook flying between its place on a shelf and the full screen. */
export interface Fly {
  id: number;
  phase: 'opening' | 'closing';
  from: Rect | null;
}

export interface ShellState {
  phase: Phase;
  /** Welcome tour slide, 0 to 3. */
  step: number;
  /** The splash and the tour are being watched again, asked for in Settings: afterwards he is back where he asked. */
  replay: boolean;
  /** True while the splash fades away. */
  leaving: boolean;
  view: View;
  layers: Layer[];
  /** True while a notebook page is open (drawn by the app core in #app). */
  book: boolean;
  fly: Fly | null;
  /** What to show again when the open notebook closes (a topic of School). */
  after: Layer[] | null;
  /** Bumped whenever the saved data changes, so screens read it again. */
  rev: number;
}

let state: ShellState = { phase: 'splash', step: 0, replay: false, leaving: false, view: 'home', layers: [], book: false, fly: null, after: null, rev: 0 };
const listeners = new Set<() => void>();

export function get(): ShellState {
  return state;
}

export function set(patch: Partial<ShellState>): void {
  state = { ...state, ...patch };
  listeners.forEach(l => l());
}

export const top = (): Layer | undefined => state.layers[state.layers.length - 1];
export const push = (l: Layer): void => set({ layers: [...state.layers, l] });
export const pop = (): void => set({ layers: state.layers.slice(0, -1) });
/** Replaces the top layer (for example the hold menu becomes Rename). */
export const swap = (l: Layer): void => set({ layers: [...state.layers.slice(0, -1), l] });
export const closeAll = (): void => set({ layers: [] });
export const replay = (): void => set({ phase: 'splash', step: 0, replay: true, leaving: false });
export const bump = (): void => set({ rev: state.rev + 1 });

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useShell(): ShellState {
  return useSyncExternalStore(subscribe, get);
}
