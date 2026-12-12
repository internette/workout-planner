// The app's look: light (the default) or dark, in pink (the default) or one of six other colors (gold and peach are boss loot). Chosen in Profile →
// Settings and remembered in this browser. Applied as <html data-theme="dark"> and <html data-accent="teal">, which
// switch the color, shadow and hover tokens.
import { ACCENTS, BAR_COLORS, PAGE_COLORS, type Accent } from './colors/themes';

export type Theme = 'light' | 'dark';
export type { Accent };

export const THEME_KEY = 'moonshot.theme';
export const ACCENT_KEY = 'moonshot.accent';
// The browser chrome (address bar, status bar) takes the page color of each theme.
const PAGE: Record<Accent, Record<Theme, string>> = PAGE_COLORS;

/** What the phone's own bars match: the page, or the phone tab bar while it's on screen. Android paints the strip
 * under an installed app (behind the gesture handle) in the same color as the status bar, so matching the tab bar
 * turns the top bar that color too. */
export type BarColor = 'page' | 'tab-bar';

/** The color for <meta name="theme-color">, for a look and what the bars match. */
export function chromeColor(theme: Theme, accent: Accent, bars: BarColor): string {
  return (bars === 'tab-bar' ? BAR_COLORS : PAGE)[accent][theme];
}

let bars: BarColor = 'page';
const paintChrome = (theme: Theme, accent: Accent) =>
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', chromeColor(theme, accent, bars));

/** Makes the phone's bars match the page or the tab bar, in the saved look. The tab bar sets it while it's shown. */
export function setBarColor(next: BarColor) {
  bars = next;
  paintChrome(savedTheme(), savedAccent());
}

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // Storage blocked: it still applies for this visit.
  }
};

export function savedTheme(): Theme {
  return read(THEME_KEY) === 'dark' ? 'dark' : 'light';
}

export function savedAccent(): Accent {
  const a = read(ACCENT_KEY);
  return ACCENTS.some((x) => x.name === a) ? (a as Accent) : 'pink';
}

/** Applies a look to the page now, without saving it. */
export function applyLook(theme: Theme, accent: Accent) {
  const root = document.documentElement;
  if (theme === 'dark') root.dataset.theme = 'dark';
  else delete root.dataset.theme;
  if (accent !== 'pink') root.dataset.accent = accent;
  else delete root.dataset.accent;
  paintChrome(theme, accent);
}

/** Saves light or dark for this browser and applies it. */
export function setTheme(theme: Theme) {
  write(THEME_KEY, theme === 'dark' ? 'dark' : null);
  applyLook(theme, savedAccent());
}

/** Saves the color for this browser and applies it. */
export function setAccent(accent: Accent) {
  write(ACCENT_KEY, accent === 'pink' ? null : accent);
  applyLook(savedTheme(), accent);
}

// Runs in <head> before the page draws, so the saved look never flashes the default first. Kept as a string: it's
// inlined into the root layout.
export const themeScript = `(function(){try{var P=${JSON.stringify(PAGE)};var t=localStorage.getItem('${THEME_KEY}')==='dark'?'dark':'light';var a=localStorage.getItem('${ACCENT_KEY}');if(!P[a])a='pink';var r=document.documentElement;if(t==='dark')r.dataset.theme='dark';if(a!=='pink')r.dataset.accent=a;if(t!=='light'||a!=='pink')document.addEventListener('DOMContentLoaded',function(){var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',P[a][t])})}catch(e){}})()`;
