/* What the new shell is showing. A tiny store so React and the Android back button (via window.SHELL) share it. */
import { useSyncExternalStore } from 'react';

export type Phase = 'splash' | 'tour' | 'app';
export type Panel = 'appearance' | null;

export interface ShellState {
  phase: Phase;
  /** Welcome tour slide, 0 to 2. */
  step: number;
  /** A full-screen panel drawn by the new shell over the old screens. */
  panel: Panel;
  /** True while the splash fades away. */
  leaving: boolean;
}

let state: ShellState = { phase: 'splash', step: 0, panel: null, leaving: false };
const listeners = new Set<() => void>();

export function get(): ShellState {
  return state;
}

export function set(patch: Partial<ShellState>): void {
  state = { ...state, ...patch };
  listeners.forEach(l => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useShell(): ShellState {
  return useSyncExternalStore(subscribe, get);
}
