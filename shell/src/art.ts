/* Artwork, made by Precious for StudyFolio (see docs/design/ART.md). Paths are relative to index.html. */
export const BOOK = 'img/art/book.webp';
export const DESK = 'img/art/desk.webp';
export const HAND = 'img/art/hand.webp';
export const SHELF = 'img/art/books.webp';

/** Starts loading pictures early, so they are ready when their screen opens. */
export function preload(paths: readonly string[]): void {
  for (const p of paths) {
    const img = new Image();
    img.decoding = 'async';
    img.src = p;
  }
}

/** The brand's sculptures (made with Blender: docs/design/new-look-2). The theme colours them with `filter: var(--pf)`. */
export const ART = (name: string): string => `img/brand/${name}.webp`;
