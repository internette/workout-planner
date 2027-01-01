// The design system's tokens for the phone app (React Native), which can't read CSS variables, px strings or
// color-mix. Everything here is worked out from the same tokens the web app uses, so the two can't drift apart:
// change a token once, in its own file, and both follow. Plain TypeScript: no React, CSS or browser here.
//
// In the phone app: `const t = nativeTheme('light', 'pink')`, then `t.colors.accent`, `t.space[4]`, `t.radius.lg`,
// `t.text.lg` and so on. There are no other sizes: use the nearest step, as on the web.

import { alpha as alphaTokens } from '../colors/tokens';
import { paletteFor, type Accent } from '../colors/themes';
import type { ColorName } from '../colors/tokens';
import { durations } from '../motion/tokens';
import { radii, type RadiusName } from '../radii/tokens';
import { space as spaceTokens } from '../spacing/tokens';
import { fontFamilies, fontSizes, fontWeights, leading, tracking } from '../typography/tokens';

export type { Accent, ColorName, RadiusName };
/** The color themes Settings offers (name, label, swatch), and each theme's colors, for the phone's Settings → Color. */
export { ACCENTS, paletteFor } from '../colors/themes';
export type Theme = 'light' | 'dark';

/** "16px" -> 16. */
export const px = (value: string): number => {
  const n = parseFloat(value);
  if (!Number.isFinite(n)) throw new Error(`Not a size: ${value}`);
  return n;
};

/** The see-through ladder as fractions: alpha[3] is 0.25. */
export const alpha = Object.fromEntries(Object.entries(alphaTokens).map(([k, v]) => [k, parseFloat(v.value) / 100])) as Record<
  keyof typeof alphaTokens,
  number
>;

/** "#D63479" at 0.25 -> "rgba(214, 52, 121, 0.25)". */
export const rgba = (hex: string, a: number): string => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error(`Not a hex color: ${hex}`);
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

const WHITE = '#FFFFFF';
const BLACK = '#000000';

/** The see-through colors, worked out as the web's color-mix does (colors/tokens.ts `translucents`, tokens/dark.ts). */
function translucentsFor(theme: Theme, p: Record<ColorName, string>) {
  const dark = theme === 'dark';
  return {
    line: dark ? rgba(WHITE, alpha[1]) : rgba(p.ink, alpha[1]),
    surfaceMuted: dark ? rgba(WHITE, alpha[1]) : rgba(p.surface, alpha[5]),
    surfaceFrosted: rgba(p.surface, alpha[7]),
    shadow: dark ? rgba(BLACK, alpha[5]) : rgba(p.ink, alpha[2]),
    scrim: dark ? rgba(BLACK, alpha[5]) : rgba(p.ink, alpha[4]),
    accentFaint: rgba(p.accent, alpha[3]),
    accentHalf: rgba(p.accent, alpha[5]),
  };
}

/** The shadows (elevation/tokens.ts, and the dark theme's in tokens/dark.ts), as React Native `boxShadow` strings. */
function elevationFor(theme: Theme, p: Record<ColorName, string>) {
  const dark = theme === 'dark';
  const c = (lightStep: 1 | 2, darkStep: 4 | 5) => (dark ? rgba(BLACK, alpha[darkStep]) : rgba(p.ink, alpha[lightStep]));
  return {
    hairline: `0 1px 3px ${c(1, 4)}`,
    raised: `0 4px 14px ${c(1, 4)}`,
    overlay: `0 8px 24px ${c(2, 5)}`,
    bar: `0 -4px 14px ${c(1, 4)}`,
  };
}

const numbers = <K extends string>(tokens: Record<K, { value: string }>) =>
  Object.fromEntries(Object.entries<{ value: string }>(tokens).map(([k, v]) => [k, px(v.value)])) as Record<K, number>;

/** Spacing: space[n] is n × 4. */
export const space = numbers(spaceTokens) as Record<'1' | '2' | '3' | '4' | '5' | '6' | '7', number>;
/** Corner radii. */
export const radius = numbers(radii);
/** The type scale, in px: 12, 14, 16, 20, 22, 32. */
export const text = Object.fromEntries(Object.entries(fontSizes).map(([k, v]) => [k, v.px])) as Record<keyof typeof fontSizes, number>;
/** Font weights, as React Native writes them ("700"). */
export const weight = Object.fromEntries(Object.entries(fontWeights).map(([k, v]) => [k, String(v.value)])) as Record<
  keyof typeof fontWeights,
  '400' | '500' | '600' | '700'
>;
/** Line height for a size, as React Native wants it (in px, not a multiple): lineHeight(text.lg) is 24. */
export const lineHeight = (size: number, kind: keyof typeof leading = 'base') => Math.round(size * leading[kind].value);
/** Letter spacing for a size, in px: the loose tracking of small capitals is 0.1em. */
export const letterSpacing = (size: number, kind: keyof typeof tracking = 'base') => {
  const v = tracking[kind].value;
  return v.endsWith('em') ? Math.round(size * parseFloat(v) * 100) / 100 : parseFloat(v) || 0;
};
/** The two families by name. The phone app loads the fonts themselves. */
export const fonts = {
  heading: fontFamilies.heading.value.split(',')[0].replace(/'/g, '').trim(),
  body: fontFamilies.body.value.split(',')[0].replace(/'/g, '').trim(),
};
/** How long changes take, in milliseconds. */
export const duration = Object.fromEntries(Object.entries(durations).map(([k, v]) => [k, Math.round(parseFloat(v.value) * 1000)])) as Record<
  keyof typeof durations,
  number
>;

/** Everything the phone app draws with, for a theme (light or dark) and color (pink, teal...). */
export function nativeTheme(theme: Theme = 'light', accent: Accent = 'pink') {
  const palette = paletteFor(theme, accent);
  return {
    theme,
    accent,
    colors: { ...palette, ...translucentsFor(theme, palette) },
    elevation: elevationFor(theme, palette),
    space,
    radius,
    text,
    weight,
    lineHeight,
    letterSpacing,
    fonts,
    alpha,
    duration,
  };
}

export type NativeTheme = ReturnType<typeof nativeTheme>;
