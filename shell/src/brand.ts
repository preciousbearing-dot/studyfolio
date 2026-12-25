/* The brand (docs/design/brand.md): the four themes, each with a dark one chosen by hand; the letters; the sky over a whole day.
   Only data and sums: theme.ts puts them on the screen. A theme is a ground, an ink, one strong colour and one that answers it;
   the sculptures follow it, `pc` is [cobalt, vermilion] as that theme sees them. */

/** What one theme is made of, light or dark. */
export interface Tones {
  paper: string; raise: string; sunk: string; ink: string; ink2: string; line: string;
  /** The one strong colour, and what stands on it. */
  blue: string; onblue: string;
  /** Buttons that act: ink on paper, paper on ink. */
  act: string; onact: string;
  /** The colour that answers. */
  red: string; good: string;
  /** The notebook's page: ground, lines, margin, his pen. */
  page: string; rule: string; margin: string; pen: string;
  deep: string;
}
export type FaceId = 'paper' | 'adire' | 'harmattan' | 'zobo';
export interface Face {
  id: FaceId;
  name: string;
  about: string;
  light: Tones;
  dark: Tones;
  pc?: readonly [readonly number[], readonly number[]];
}
export const FACES: readonly Face[] = [
  {
    id: 'paper', name: 'Paper', about: 'White, ink and cobalt',
    light: { paper: '#f5f5f3', raise: '#ffffff', sunk: '#e9e9e6', ink: '#131418', ink2: '#5d6068', line: 'rgba(19,20,24,.13)', blue: '#2b3fd0', onblue: '#fff', act: '#131418', onact: '#fff', red: '#cc361d', good: '#1d7a50', page: '#fefefc', rule: '#a9c6e2', margin: '#e39a94', pen: '#1d3a94', deep: '#1b2150' },
    dark: { paper: '#000000', raise: '#141519', sunk: '#202127', ink: '#ffffff', ink2: '#aeb1bb', line: 'rgba(255,255,255,.17)', blue: '#98a6ff', onblue: '#0a0d2e', act: '#ffffff', onact: '#000', red: '#ff7a5e', good: '#58d69a', page: '#08090b', rule: '#26344b', margin: '#7b3f3d', pen: '#cfd8ff', deep: '#161b45' },
  },
  {
    id: 'adire', name: 'Adire', about: 'Indigo cloth and persimmon', pc: [[0.145, 0.19, 0.52], [0.93, 0.45, 0.12]],
    light: { paper: '#e3eaf7', raise: '#f9fbff', sunk: '#d2dcef', ink: '#0c1440', ink2: '#4c5884', line: 'rgba(16,28,92,.17)', blue: '#232f8f', onblue: '#fff', act: '#141d63', onact: '#fff', red: '#b8430a', good: '#176b52', page: '#f8faff', rule: '#9fb7e0', margin: '#e59a6c', pen: '#1a2a86', deep: '#141d63' },
    dark: { paper: '#040819', raise: '#0f1737', sunk: '#1a2450', ink: '#f1f5ff', ink2: '#a5b2d8', line: 'rgba(178,200,255,.2)', blue: '#8fb6ff', onblue: '#04102e', act: '#f1f5ff', onact: '#060b24', red: '#ff9457', good: '#5fdcb0', page: '#070d26', rule: '#23356b', margin: '#8a4a2a', pen: '#c9dcff', deep: '#131c4c' },
  },
  {
    id: 'harmattan', name: 'Harmattan', about: 'Dust, clay and a clear sky', pc: [[0.76, 0.27, 0.11], [0.13, 0.33, 0.72]],
    light: { paper: '#f0dfd3', raise: '#fff9f4', sunk: '#e4cdbd', ink: '#28130b', ink2: '#735446', line: 'rgba(70,30,12,.18)', blue: '#a9360f', onblue: '#fff', act: '#28130b', onact: '#fff', red: '#1f55b5', good: '#3f6b1c', page: '#fffaf5', rule: '#b9cbdd', margin: '#e0937a', pen: '#1d3a94', deep: '#4a1c0c' },
    dark: { paper: '#090402', raise: '#1d100a', sunk: '#2f1c13', ink: '#fff4ec', ink2: '#cbb0a1', line: 'rgba(255,214,188,.19)', blue: '#ff9767', onblue: '#2c0c01', act: '#fff4ec', onact: '#170a05', red: '#8db8ff', good: '#a9d977', page: '#100804', rule: '#3a2a24', margin: '#8a4129', pen: '#ffdcc6', deep: '#3a170b' },
  },
  {
    id: 'zobo', name: 'Zobo', about: 'Hibiscus, blush and marigold', pc: [[0.56, 0.06, 0.27], [0.96, 0.56, 0.1]],
    light: { paper: '#f8e6ec', raise: '#fffbfc', sunk: '#efd0da', ink: '#2b0a1b', ink2: '#775063', line: 'rgba(84,10,46,.16)', blue: '#97104a', onblue: '#fff', act: '#3b0b24', onact: '#fff', red: '#b04600', good: '#1c6f55', page: '#fffbfc', rule: '#d9bccd', margin: '#e78fa8', pen: '#4b1a6b', deep: '#4c0a2b' },
    dark: { paper: '#0a0207', raise: '#200b17', sunk: '#341426', ink: '#fff1f6', ink2: '#d2a9bc', line: 'rgba(255,190,216,.19)', blue: '#ff8fba', onblue: '#34051b', act: '#fff1f6', onact: '#1a0610', red: '#ffb14d', good: '#6cdcb4', page: '#13050d', rule: '#40203a', margin: '#8f2f55', pen: '#ffd3e6', deep: '#450b2a' },
  },
];
export const faceById = (id: unknown): Face => FACES.find(f => f.id === id) ?? FACES[0];

/** The strong colour can be another one than the theme's own: [light, dark, on light, on dark]. */
export const ACCENTS = [
  { id: 'own', name: 'The theme’s own' },
  { id: 'blue', name: 'Cobalt', c: ['#2b3fd0', '#98a6ff', '#fff', '#0a0d2e'] },
  { id: 'red', name: 'Vermilion', c: ['#c02f18', '#ff8c75', '#fff', '#3a0d05'] },
  { id: 'plum', name: 'Plum', c: ['#6b2a63', '#e3a3da', '#fff', '#33102e'] },
  { id: 'ink', name: 'Ink', c: ['#131418', '#f3f3f1', '#fff', '#131418'] },
] as const;
export type AccentId = (typeof ACCENTS)[number]['id'];

/** The letters: the app's voice, and the voice for people and reading. `hello`: the greeting on Home, its size and its spacing. */
export const TYPES = [
  { id: 'editorial', name: 'Editorial', ui: 'Schibsted Grotesk', read: 'Newsreader', hello: '400 33px/1.08', sp: '-.025em' },
  { id: 'studio', name: 'Studio', ui: 'Geist', read: 'Instrument Serif', hello: '400 37px/1.02', sp: '-.02em' },
  { id: 'atelier', name: 'Atelier', ui: 'Instrument Sans', read: 'Fraunces V', hello: '400 32px/1.08', sp: '-.035em' },
  { id: 'poster', name: 'Poster', ui: 'Bricolage Grotesque', read: 'Source Serif 4', hello: '400 32px/1.1', sp: '-.03em' },
  { id: 'signal', name: 'Signal', ui: 'Funnel Display', read: 'Literata', hello: '400 30px/1.12', sp: '-.03em' },
  { id: 'clear', name: 'Clear', ui: 'Hanken Grotesk', read: 'Playfair', hello: '400 33px/1.08', sp: '-.02em' },
] as const;
export type TypeId = (typeof TYPES)[number]['id'];
/** The greeting may have a face of its own. */
export const HELLOS = [
  { id: 'pair', name: 'With the letters', font: '' },
  { id: 'bodoni', name: 'Bodoni', font: 'Bodoni Moda', hello: '400 31px/1.1', sp: '-.02em' },
  { id: 'gloock', name: 'Gloock', font: 'Gloock', hello: '400 30px/1.12', sp: '-.01em' },
  { id: 'fraunces', name: 'Fraunces', font: 'Fraunces V', hello: '400 32px/1.08', sp: '-.035em' },
  { id: 'plain', name: 'Grotesk', font: 'ui', hello: '600 29px/1.08', sp: '-.04em' },
] as const;
export type HelloId = (typeof HELLOS)[number]['id'];
/** And so may the lessons. */
export const READS = [
  { id: 'pair', name: 'With the letters', font: '' },
  { id: 'news', name: 'Newsreader', font: 'Newsreader' },
  { id: 'source', name: 'Source Serif', font: 'Source Serif 4' },
  { id: 'lit', name: 'Literata', font: 'Literata' },
  { id: 'grot', name: 'Grotesk', font: 'ui' },
  { id: 'kalam', name: 'Kalam', font: 'Kalam' },
] as const;
export type ReadId = (typeof READS)[number]['id'];

/** The sky by the clock: [hour, top, low, light, how dark]. Every minute lies between two of them. */
type Hour = readonly [number, string, string, string, number];
const SKY: readonly Hour[] = [
  [0, '#0a0e2b', '#1f2763', '#b9c4ff', 1],
  [3.5, '#0d1233', '#2a2f6e', '#b9c4ff', 1],
  [4.8, '#1c1f55', '#a35a86', '#ffb58a', 0.85],
  [5.7, '#5c62ad', '#ffb48c', '#ffd9a0', 0.3],
  [6.6, '#a8c6f5', '#ffdcae', '#fff0c4', 0],
  [9, '#a9d2fb', '#e6f1fb', '#fff6d6', 0],
  [12.5, '#8fc6fb', '#dceefc', '#ffffff', 0],
  [15.5, '#9ccaf7', '#f7ebd2', '#ffeebc', 0],
  [17.3, '#a9b9ef', '#ffd2a0', '#ffdb94', 0],
  [18.4, '#7a74bd', '#ff9e78', '#ffbd78', 0.25],
  [19.2, '#33336f', '#c0698a', '#ff9f86', 0.8],
  [20.3, '#151a48', '#3c4190', '#c0c9ff', 1],
  [24, '#0a0e2b', '#1f2763', '#b9c4ff', 1],
];
const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export interface Sky { top: string; low: string; light: string; dark: number; x: number }
export function skyAt(h: number): Sky {
  let i = 1;
  while (i < SKY.length - 1 && SKY[i][0] < h) i++;
  const a = SKY[i - 1], b = SKY[i], k = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0])));
  const mix = (p: string, q: string) => { const x = rgb(p), y = rgb(q); return `rgb(${x.map((v, n) => Math.round(v + (y[n] - v) * k))})`; };
  return {
    top: mix(a[1], b[1]), low: mix(a[2], b[2]), light: mix(a[3], b[3]), dark: a[4] + (b[4] - a[4]) * k,
    /* the light crosses from the left at dawn to the right at dusk; the moon does the same through the night */
    x: h >= 5 && h <= 19 ? (h - 5) / 14 : ((h + 24 - 19) % 24) / 10,
  };
}

/** One matrix (for feColorMatrix) turns the sculptures' cobalt into a theme's own colour and their red into its answer, and
 *  leaves white white. Empty for Paper: the pictures are made in its colours. */
export function pictureMatrix(f: Face): string {
  if (!f.pc) return '';
  const src = [[0.25, 0.32, 0.87], [0.89, 0.28, 0.2], [1, 1, 1]], to = [...f.pc, [1, 1, 1]], [a, b, c] = src;
  const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  const inv = [
    [b[1] * c[2] - b[2] * c[1], a[2] * c[1] - a[1] * c[2], a[1] * b[2] - a[2] * b[1]],
    [b[2] * c[0] - b[0] * c[2], a[0] * c[2] - a[2] * c[0], a[2] * b[0] - a[0] * b[2]],
    [b[0] * c[1] - b[1] * c[0], a[1] * c[0] - a[0] * c[1], a[0] * b[1] - a[1] * b[0]],
  ].map(r => r.map(x => x / det));
  return [0, 1, 2].map(k => [0, 1, 2].map(i => inv[i].reduce((s, x, j) => s + x * to[j][k], 0).toFixed(4)).join(' ') + ' 0 0').join(' ') + ' 0 0 0 1 0';
}
