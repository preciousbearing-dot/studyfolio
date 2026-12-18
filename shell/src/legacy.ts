/* The old shell (src/js/*.js) is a set of classic scripts that share globals.
   This file is the only place the new shell reaches into them, so the contract stays small and typed. */

/** The saved settings the new shell reads and writes (a part of the old DATA object). */
export interface SavedSettings {
  /** 'forest' | 'midnight' | 'cocoa' | 'pure'; before 0.6.0 it was 'ivory' | 'midnight' | 'library'. */
  theme?: string;
  /** 'light' | 'dark' | 'auto' (added in 0.6.0). */
  mode?: string;
  /** 1 once the welcome tour has been finished or skipped (added in 0.6.0). */
  tour?: number;
  /** The writing font, for example "'Kalam'". */
  hand?: string;
}

/* DATA is a top-level const in src/js/model.js. Such a const is shared by every classic script by name,
   but it is not a property of window, so it is read by name here (the bundler leaves free names alone). */
declare const DATA: SavedSettings | undefined;

interface LegacyWindow {
  /** Saves DATA 200 ms later (src/js/store.js). */
  save?: () => void;
}

const w = window as unknown as LegacyWindow;

/** The saved settings, or an empty object before the old shell has started. */
export function settings(): SavedSettings {
  return typeof DATA === 'undefined' ? {} : DATA;
}

export function saveSettings(): void {
  w.save?.();
}
