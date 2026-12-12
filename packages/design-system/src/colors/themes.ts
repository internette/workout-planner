// The color themes: the same app in teal, periwinkle, slate, coral, gold or peach instead of pink, each with a light and a dark
// version. Chosen in Profile → Settings → Color, and applied as <html data-accent="teal"> (with data-theme="dark" for
// the dark version). Pink needs nothing here: it's the default light palette and Plum dusk.
//
// Light: pink and slate are the palette colors themselves. Teal, periwinkle and coral are deepened just enough that
// white text on them is 4.5:1, and their hover goes a step darker, as pink's does. Accent text uses each color's deep
// shade (5:1 or more on white and tint).
// Dark: the page and cards lean toward the color, the accent is brightened, and text on it is the card color.
// Text on the theme color is surface in every theme: white in light, the card color in dark.
//
// As in the palette, a value can name a color instead of repeating its hex: the slate theme's accent is the slate
// text color, some light tints and deep shades are the brand's, and in dark, text on the accent is the card color.
import { colorValues, cssColor, cssVarName, resolveColors, type ColorName } from './tokens';
import { darkColors } from './dark';

export type Accent = 'pink' | 'teal' | 'periwinkle' | 'slate' | 'coral' | 'gold' | 'peach';

type Light = { accent: string; hover: string; deep: string; tint: string; canvas: string; mist: string };
type Dark = Light & {
  surface: string;
  ink: string;
  slate: string;
  textMuted: string;
  outline: string;
};

const LIGHT: Record<Exclude<Accent, 'pink'>, Light> = {
  teal: { accent: '#24808F', hover: '#1F6D79', deep: '#276B76', tint: 'tealTint', canvas: '#F1F9FA', mist: '#EAF2F4' },
  periwinkle: { accent: '#5B73BC', hover: '#4963B3', deep: 'periwinkleDeep', tint: 'periwinkleTint', canvas: '#F4F5FB', mist: '#EDEFF7' },
  slate: { accent: 'slate', hover: '#505A77', deep: 'accentHover', tint: 'slateTint', canvas: '#F5F5F8', mist: '#EEEFF3' },
  coral: { accent: '#C84E43', hover: '#BA4136', deep: '#A4502C', tint: '#FDEDE6', canvas: '#FDF5F1', mist: '#F6EEEA' },
  // Gold and peach are boss loot in the app: their swatches stay locked until a boss is beaten.
  gold: { accent: '#946A10', hover: '#85600E', deep: 'goldDeep', tint: 'goldTint', canvas: '#FCF8EF', mist: '#F5F0E4' },
  peach: { accent: '#B5532F', hover: '#A44A29', deep: 'peachDeep', tint: 'peachTint', canvas: '#FDF6F2', mist: '#F6EFEA' },
};

const DARK: Record<Exclude<Accent, 'pink'>, Dark> = {
  teal: {
    canvas: '#10191C', surface: '#192629', mist: '#22343A', accent: '#5CC8D8', hover: '#7AD3E0', deep: '#7FD6E3', tint: '#173A41',
    ink: '#E6F0F2', slate: '#BBCBCF', textMuted: '#A2B3B7', outline: '#7F9499',
  },
  periwinkle: {
    canvas: '#14162A', surface: '#1D2038', mist: '#272B47', accent: '#9AAAF0', hover: '#B0BDF4', deep: '#AEBBF5', tint: '#2B3260',
    ink: '#ECEEF8', slate: '#C0C5DC', textMuted: '#A9AEC7', outline: '#858AA7',
  },
  slate: {
    canvas: '#15171C', surface: '#1E2128', mist: '#282C35', accent: '#B3BCD6', hover: '#C6CDE1', deep: '#C3CBE2', tint: '#333A4B',
    ink: '#ECEEF3', slate: '#C3C7D2', textMuted: '#A9AEBB', outline: '#878C99',
  },
  coral: {
    canvas: '#1D1614', surface: '#281F1C', mist: '#342925', accent: '#F4AE93', hover: '#F7BEA7', deep: 'accentHover', tint: '#48302A',
    ink: '#F4EAE6', slate: '#D4C6C1', textMuted: '#B9A9A3', outline: '#95857F',
  },
  gold: {
    canvas: '#1C1810', surface: '#272116', mist: '#332B1D', accent: '#E8BA5C', hover: '#EEC87A', deep: '#EFCB82', tint: '#3E3220',
    ink: '#F4EEE2', slate: '#D3C8B4', textMuted: '#B8AD98', outline: '#958A76',
  },
  peach: {
    canvas: '#1E1612', surface: '#2A1F1A', mist: '#362923', accent: '#F7B088', hover: '#F9C0A0', deep: '#F9C3A5', tint: '#4A3126',
    ink: '#F5EAE4', slate: '#D6C5BC', textMuted: '#BBA89F', outline: '#97857C',
  },
};


// A theme's color fills the accent tokens: the accent, its hover, its deep shade and its tint.
const accentVars = (t: Light) => ({
  accent: t.accent,
  accentHover: t.hover,
  accentDeep: t.deep,
  accentTint: t.tint,
  canvas: t.canvas,
  mist: t.mist,
});

// What a dark color theme changes on top of Plum dusk, besides the accent.
const darkVars = (d: Dark) => ({
  ...accentVars(d),
  surface: d.surface,
  slateTint: d.mist,
  ink: d.ink,
  slate: d.slate,
  muted: d.textMuted,
  outline: d.outline,
});

/** Every palette color as a hex value, for a color theme in light or dark: for what can't read CSS variables, such
 * as the lock-screen artwork drawn in a worker, and for checking contrast. */
export function paletteFor(theme: 'light' | 'dark', accent: Accent): Record<ColorName, string> {
  const over = accent === 'pink' ? {} : theme === 'dark' ? darkVars(DARK[accent]) : accentVars(LIGHT[accent]);
  return resolveColors({ ...colorValues, ...(theme === 'dark' ? darkColors : {}), ...over } as Record<ColorName, string>);
}

const ACCENT_LABELS: Record<Accent, string> = { pink: 'Pink', teal: 'Teal', periwinkle: 'Periwinkle', slate: 'Slate', coral: 'Coral', gold: 'Gold', peach: 'Peach' };

/** The color themes, each with its light accent as a swatch. */
export const ACCENTS: { name: Accent; label: string; swatch: string }[] = (Object.keys(ACCENT_LABELS) as Accent[]).map((name) => ({
  name,
  label: ACCENT_LABELS[name],
  swatch: paletteFor('light', name).accent,
}));

/** Each theme's page color, for the browser's own bars (<meta name="theme-color">). */
export const PAGE_COLORS = Object.fromEntries(
  ACCENTS.map(({ name }) => [name, { light: paletteFor('light', name).canvas, dark: paletteFor('dark', name).canvas }]),
) as Record<Accent, { light: string; dark: string }>;

/** Each theme's raised-surface color (white in light, the card color in dark), for the phone's bars while the tab bar
 * is on screen: the tab bar is drawn in it, so the strip under it matches. */
export const BAR_COLORS = Object.fromEntries(
  ACCENTS.map(({ name }) => [name, { light: paletteFor('light', name).surface, dark: paletteFor('dark', name).surface }]),
) as Record<Accent, { light: string; dark: string }>;

const block = (selector: string, values: Record<string, string>) =>
  selector + '{' + Object.entries(values).map(([k, v]) => `${cssVarName(k)}:${cssColor(v)}`).join(';') + '}';

/** Every color theme as CSS, for ColorVariables. Each light block overrides the accent and page tint; each dark
 * block overrides Plum dusk's surfaces and text too. */
export const accentThemeCss = (Object.keys(LIGHT) as Exclude<Accent, 'pink'>[])
  .map((name) => {
    const l = LIGHT[name];
    const d = DARK[name];
    return (
      block(`[data-accent="${name}"]`, accentVars(l)) +
      block(`[data-accent="${name}"][data-theme="dark"]`, darkVars(d))
    );
  })
  .join('');
