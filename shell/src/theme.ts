/* The app's look. The brand's four themes (brand.ts), each light and dark, colour everything. The notebook has two looks with a
   switch (his word, 25 December 2026): the new one wears the brand, and "as it was" keeps the colours it had before, with its own
   four themes (Forest, Midnight, Cocoa, Pure), which is what THEMES below is now for.
   apply() turns the choice into CSS variables. The old names stay (--bg, --card, --forest = the strong colour, --rule = a thin
   line, --line = the page's ruled lines), because every style sheet of the app draws with them. */
import { ACCENTS, HELLOS, READS, TYPES, faceById, pictureMatrix, type AccentId, type Face, type FaceId, type HelloId, type ReadId, type TypeId } from './brand';
import { saveSettings, settings } from './legacy';

export type ThemeId = 'forest' | 'midnight' | 'cocoa' | 'pure';
/** 'day': dark from seven in the evening to six in the morning. 'auto': as the phone is set. */
export type Mode = 'light' | 'dark' | 'day' | 'auto';
/** The page's own light or dark (spec STYLE-07, D-31): 'app' follows the app's mode. */
export type PageLook = 'app' | 'light' | 'dark';

interface Look {
  bg: string;
  surface: string;
  chip: string;
  text: string;
  muted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  line: string;
}

export interface Theme {
  id: ThemeId;
  name: string;
  about: string;
  light: Look;
  dark: Look;
  /** The page colour at night (dark mode). */
  night: string;
}

/* The same values as the design canvas (Appearance and Themes artboards). */
export const THEMES: readonly Theme[] = [
  {
    id: 'forest', name: 'Forest', about: 'Green, ivory, brass', night: '#16211D',
    light: { bg: '#F6F1E7', surface: '#FFFDF8', chip: '#EAE2D2', text: '#1C2622', muted: '#5B6661', primary: '#153C32', onPrimary: '#F6F1E7', accent: '#A9803A', line: '#DDD3C1' },
    dark: { bg: '#0C1A16', surface: '#13261F', chip: '#1C3029', text: '#EEE8DC', muted: '#A3ADA7', primary: '#D3B47A', onPrimary: '#0C1A16', accent: '#D3B47A', line: '#24392F' },
  },
  {
    id: 'midnight', name: 'Midnight', about: 'Navy, gold', night: '#141C2A',
    light: { bg: '#F2F0EB', surface: '#FFFFFF', chip: '#E4E1DA', text: '#121A27', muted: '#586070', primary: '#14223A', onPrimary: '#F3EBDD', accent: '#9C7A36', line: '#D9D5CC' },
    dark: { bg: '#0A111E', surface: '#121C2D', chip: '#1B273A', text: '#EDE7DB', muted: '#A2AAB8', primary: '#D6B472', onPrimary: '#0A111E', accent: '#D6B472', line: '#22304A' },
  },
  {
    id: 'cocoa', name: 'Cocoa', about: 'Warm brown, copper', night: '#221A15',
    light: { bg: '#F6EEE4', surface: '#FFFAF3', chip: '#EBDDCC', text: '#2A1A13', muted: '#6C584C', primary: '#4A2A1E', onPrimary: '#F8EDE1', accent: '#A85F33', line: '#E0D0BE' },
    dark: { bg: '#17100C', surface: '#221813', chip: '#2F221B', text: '#F3E7DA', muted: '#B8A596', primary: '#DB956A', onPrimary: '#17100C', accent: '#DB956A', line: '#3A2A22' },
  },
  {
    id: 'pure', name: 'Pure', about: 'Brilliant white, true black', night: '#1D1D1D',
    light: { bg: '#FFFFFF', surface: '#F7F7F5', chip: '#EEEEEB', text: '#111111', muted: '#62625D', primary: '#111111', onPrimary: '#FFFFFF', accent: '#111111', line: '#E3E3E0' },
    dark: { bg: '#161616', surface: '#222222', chip: '#2C2C2C', text: '#F5F5F2', muted: '#A3A39E', primary: '#F5F5F2', onPrimary: '#161616', accent: '#F5F5F2', line: '#303030' },
  },
];

export const MODES: readonly { id: Mode; name: string }[] = [
  { id: 'light', name: 'Light' },
  { id: 'dark', name: 'Dark' },
  { id: 'day', name: 'With the day' },
  { id: 'auto', name: 'Auto' },
];

const isTheme = (v: unknown): v is ThemeId => THEMES.some(t => t.id === v);
const isMode = (v: unknown): v is Mode => MODES.some(m => m.id === v);

/** The saved choice. Settings from before 0.6.0 are turned into the nearest new theme once, and saved. */
export function choice(): { theme: ThemeId; mode: Mode } {
  const d = settings();
  if (!isMode(d.mode) || !isTheme(d.theme)) {
    /* 0.5 had three themes: ivory (light), midnight (dark) and library (dark green). */
    const old: Record<string, { theme: ThemeId; mode: Mode }> = {
      ivory: { theme: 'forest', mode: 'light' },
      midnight: { theme: 'midnight', mode: 'dark' },
      library: { theme: 'forest', mode: 'dark' },
    };
    const next = old[d.theme ?? ''] ?? {
      theme: isTheme(d.theme) ? d.theme : 'forest',
      mode: isMode(d.mode) ? d.mode : 'light',
    };
    if ('theme' in d || 'mode' in d) {
      d.theme = next.theme;
      d.mode = next.mode;
    }
    return next;
  }
  return { theme: d.theme, mode: d.mode };
}

/** The page's look from the saved settings ('app' for anything unknown). */
export function pageLook(): PageLook {
  const v = settings().pagelook;
  return v === 'light' || v === 'dark' ? v : 'app';
}

/** Is the page drawn dark? With 'app' it follows the app's mode; otherwise the page's own choice, whatever the app's mode. */
export function pageDark(look: PageLook, appDark: boolean): boolean {
  return look === 'app' ? appDark : look === 'dark';
}

const darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

/** Is it dark outside? */
export const isNight = (d = new Date()): boolean => d.getHours() >= 19 || d.getHours() < 6;

export function isDark(mode: Mode): boolean {
  return mode === 'dark' || (mode === 'day' && isNight()) || (mode === 'auto' && !!darkQuery?.matches);
}

export function themeById(id: ThemeId): Theme {
  return THEMES.find(t => t.id === id) ?? THEMES[0];
}

/** The CSS variables for one theme and look. The page keeps its familiar blue lines in light mode. The page's own variables
 *  (paper, ink, lines, margin) follow `page`, which is the page's own light or dark (STYLE-07); everything else follows `dark`. */
export function variables(theme: Theme, dark: boolean, page: boolean = dark): Record<string, string> {
  const L = dark ? theme.dark : theme.light;
  return {
    '--bg': L.bg,
    '--card': L.surface,
    '--chipbg': L.chip,
    '--fg': L.text,
    '--mute': L.muted,
    '--forest': L.primary,
    '--onp': L.onPrimary,
    '--brass': L.accent,
    '--rule': L.line,
    '--bar': dark ? L.surface : L.primary,
    '--onbar': dark ? L.text : L.onPrimary,
    '--key': dark ? L.chip : L.surface,
    '--keyalt': dark ? L.bg : L.chip,
    '--paper': page ? theme.night : '#fcfbf7',
    '--ink': page ? '#DCE6F2' : '#1f2b57',
    '--line': page ? 'rgba(150,180,215,.22)' : '#9cc6da',
    '--margin': page ? 'rgba(231,150,150,.35)' : '#d98c99',
  };
}

/* ---- the look he has chosen ---- */
export interface LookChoice {
  face: FaceId;
  accent: AccentId;
  type: TypeId;
  hello: HelloId;
  read: ReadId;
  /** The notebook: the new look, or as it was. */
  nb: 'new' | 'old';
  /** Its keyboard: in the colours of the theme, or the Night Dial, which is the same in every theme and in both looks. */
  keys: 'theme' | 'dial';
  /** The sky over Home. */
  sky: boolean;
}
const one = <T extends string>(list: readonly { id: T }[], v: unknown): T => (list.find(x => x.id === v) ?? list[0]).id;
export function lookNow(): LookChoice {
  const l = settings().look ?? {};
  return {
    face: faceById(l.face).id, accent: one(ACCENTS, l.accent), type: one(TYPES, l.type), hello: one(HELLOS, l.hello), read: one(READS, l.read),
    nb: l.nb === 'old' ? 'old' : 'new', keys: l.keys === 'dial' ? 'dial' : 'theme', sky: l.sky !== 0,
  };
}
/** Saves a part of it and dresses the app at once. */
export function setLook(p: Partial<Record<keyof LookChoice, string | number>>): void {
  const d = settings();
  d.look = { ...(d.look ?? {}), ...p };
  apply();
  saveSettings();
}

/** The variables of the brand: `dark` for the app, `page` for the page's own light or dark (STYLE-07). */
export function faceVars(f: Face, dark: boolean, page: boolean, accent: AccentId = 'own'): Record<string, string> {
  const c = dark ? f.dark : f.light, p = page ? f.dark : f.light;
  const a = ACCENTS.find(x => x.id === accent), own = !a || !('c' in a);
  const blue = own ? c.blue : a.c[dark ? 1 : 0], onblue = own ? c.onblue : a.c[dark ? 3 : 2];
  return {
    '--bg': c.paper, '--card': c.raise, '--chipbg': c.sunk, '--fg': c.ink, '--mute': c.ink2, '--forest': blue, '--onp': onblue, '--brass': blue, '--rule': c.line,
    '--bar': c.raise, '--onbar': c.ink, '--key': c.raise, '--keyalt': c.sunk,
    '--act': c.act, '--onact': c.onact, '--red': c.red, '--bad': dark ? '#ff8f7d' : '#bf2e1a', '--onbad': dark ? '#2a0a04' : '#fff', '--good': c.good, '--sunk': c.sunk, '--deep': c.deep,
    '--paper': p.page, '--ink': p.pen, '--line': p.rule, '--margin': p.margin,
  };
}
function letterVars(l: LookChoice): Record<string, string> {
  const t = TYPES.find(x => x.id === l.type) ?? TYPES[0], h = HELLOS.find(x => x.id === l.hello) ?? HELLOS[0], r = READS.find(x => x.id === l.read) ?? READS[0];
  const font = (f: string) => (f === 'ui' ? t.ui : f);
  return {
    '--uif': `"${t.ui}"`, '--readf': `"${t.read}"`, '--letters': `"${font(r.font) || t.read}"`,
    '--hello': `${'hello' in h ? h.hello : t.hello} "${font(h.font) || t.read}", Georgia, serif`, '--hellos': 'sp' in h ? h.sp : t.sp,
  };
}

/* what belongs to the open notebook, wherever it stands on the screen: these keep the old colours in the old look */
const NOTEBOOK = ['#app', '#fpop', '#nbnote', '#snap', '.sh-fly-paper'].join(',');
const css = (vars: Record<string, string>) => Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';');
let sheet: HTMLStyleElement | null = null;
let matrix: SVGElement | null = null;
let applied = '';

/** Dresses the app in the saved choice. Cheap when nothing changed, so the app core calls it on every draw. */
export function apply(): void {
  const { theme, mode } = choice(), l = lookNow();
  const dark = isDark(mode);
  const page = pageDark(pageLook(), dark);
  const key = [theme, dark, page, l.face, l.accent, l.type, l.hello, l.read, l.nb, l.keys].join('/');
  if (key === applied) return;
  applied = key;
  const root = document.documentElement, face = faceById(l.face);
  if (!sheet) {
    sheet = document.createElement('style');
    sheet.id = 'sf-look';
    document.head.append(sheet);
    /* the sculptures are made once, in cobalt and vermilion; this turns them into the theme's two colours */
    const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;width:0;height:0';
    box.innerHTML = '<filter id="sf-pics" color-interpolation-filters="sRGB"><feColorMatrix type="matrix"/></filter>';
    document.body.append(box);
    matrix = box.querySelector('feColorMatrix');
  }
  const m = pictureMatrix(face);
  if (m) matrix?.setAttribute('values', m);
  const old = l.nb === 'old';
  sheet.textContent = `:root{${css({ ...faceVars(face, dark, page, l.accent), ...letterVars(l), '--pf': m ? 'url(#sf-pics)' : 'none' })}}`
    + (old ? `:root :is(${NOTEBOOK}){${css(variables(themeById(theme), dark, page))}}` : '');
  root.style.colorScheme = dark ? 'dark' : 'light';
  root.dataset.skin = l.nb;
  root.dataset.dial = l.keys === 'dial' ? '1' : '0';
  root.dataset.theme = old ? theme : 'brand';
  root.toggleAttribute('data-dark', dark);
  /* the page's own dark (STYLE-07): the page's CSS goes by this, the rest of the app by data-dark */
  root.toggleAttribute('data-pdark', page);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', (dark ? face.dark : face.light).paper);
}

/** Saves a new theme (of the old look) or mode and recolours at once. */
export function choose(next: { theme?: ThemeId; mode?: Mode }): void {
  const d = settings();
  const now = choice();
  d.theme = next.theme ?? now.theme;
  d.mode = next.mode ?? now.mode;
  apply();
  saveSettings();
}

/* When the phone switches between light and dark, Auto follows it; With the day follows the clock. */
darkQuery?.addEventListener('change', apply);
setInterval(() => { if (!document.hidden) apply(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });
