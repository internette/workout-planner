import { paletteFor } from '../colors/themes';
import { fontSizes } from '../typography/tokens';
import { alpha, duration, fonts, letterSpacing, lineHeight, nativeTheme, px, radius, rgba, space, text, weight } from './index';

// The phone app's tokens are the web's tokens, in numbers and plain colors (AGENTS.md: use the design system's
// color, spacing, radius and type tokens; no new font sizes).

describe('numbers from the tokens', () => {
  it('keeps spacing on the 4px grid', () => {
    expect(space).toEqual({ 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 7: 28 });
  });
  it('keeps the radii', () => {
    expect(radius).toEqual({ xs: 8, sm: 12, md: 16, lg: 20, xl: 24, full: 999 });
  });
  it('has only the type scale: 12, 14, 16, 20, 22 and 32', () => {
    expect(Object.values(text)).toEqual([12, 14, 16, 20, 22, 32]);
    expect(Object.keys(text)).toEqual(Object.keys(fontSizes));
  });
  it('writes weights as React Native does', () => {
    expect(weight).toEqual({ regular: '400', medium: '500', semibold: '600', bold: '700' });
  });
  it('turns leading and tracking into px', () => {
    expect(lineHeight(16)).toBe(24);
    expect(lineHeight(20, 'tight')).toBe(24);
    expect(letterSpacing(12, 'loose')).toBe(1.2);
    expect(letterSpacing(14)).toBe(0);
  });
  it('names the two families and the durations', () => {
    expect(fonts).toEqual({ heading: 'Space Grotesk', body: 'IBM Plex Sans' });
    expect(duration).toEqual({ state: 150, bar: 350 });
  });
  it('has the see-through ladder as fractions', () => {
    expect(alpha).toEqual({ 1: 0.06, 2: 0.15, 3: 0.25, 4: 0.4, 5: 0.55, 6: 0.7, 7: 0.85 });
  });
  it('reads sizes and colors, and refuses what it cannot', () => {
    expect(px('28px')).toBe(28);
    expect(() => px('var(--space-1)')).toThrow();
    expect(rgba('#D63479', 0.25)).toBe('rgba(214, 52, 121, 0.25)');
    expect(rgba('#fff', 1)).toBe('rgba(255, 255, 255, 1)');
    expect(() => rgba('accent', 1)).toThrow();
  });
});

describe('nativeTheme', () => {
  const accents = ['pink', 'teal', 'periwinkle', 'slate', 'coral', 'gold', 'peach'] as const;

  it('uses the same palette as the web for every theme and color', () => {
    for (const theme of ['light', 'dark'] as const)
      for (const accent of accents) {
        const t = nativeTheme(theme, accent);
        const palette = paletteFor(theme, accent);
        for (const [name, hex] of Object.entries(palette)) expect(t.colors[name as keyof typeof palette]).toBe(hex);
      }
  });

  it('has only plain colors, nothing the phone cannot read', () => {
    for (const theme of ['light', 'dark'] as const)
      for (const accent of accents) {
        const t = nativeTheme(theme, accent);
        for (const c of Object.values(t.colors)) expect(c).toMatch(/^(#[0-9A-Fa-f]{6}|rgba\(\d+, \d+, \d+, [\d.]+\))$/);
        for (const s of Object.values(t.elevation)) expect(s).not.toMatch(/var\(|color-mix/);
      }
  });

  it('works out the see-through colors as the web does', () => {
    const light = nativeTheme('light', 'pink');
    expect(light.colors.line).toBe(rgba(light.colors.ink, 0.06));
    expect(light.colors.scrim).toBe(rgba(light.colors.ink, 0.4));
    expect(light.colors.accentHalf).toBe(rgba(light.colors.accent, 0.55));
    const dark = nativeTheme('dark', 'pink');
    expect(dark.colors.line).toBe('rgba(255, 255, 255, 0.06)');
    expect(dark.colors.scrim).toBe('rgba(0, 0, 0, 0.55)');
  });

  it('casts ink shadows in light and black ones in dark', () => {
    expect(nativeTheme('light').elevation.raised).toBe(`0 4px 14px ${rgba(nativeTheme('light').colors.ink, 0.06)}`);
    expect(nativeTheme('dark').elevation.overlay).toBe('0 8px 24px rgba(0, 0, 0, 0.55)');
  });

  it('defaults to light pink', () => {
    expect(nativeTheme().colors.accent).toBe('#D63479');
  });
});
