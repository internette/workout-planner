import { ICON_COLOR_KEYS, type IconColorKey } from "@moonshot/core/editor/icon";

// A workout's icon color is saved as the light pink theme's hex for that color (as the web saves it). Drawn, it follows
// the theme: the saved hex is found among those colors by name, and that name's color in the theme now is used, as the
// web's themed() does.

/** The saved hex for each icon color, from the light pink theme's colors. */
export const iconColorHexes = (light: Record<string, string>) =>
  ICON_COLOR_KEYS.map((k) => ({ key: k, hex: light[k] }));

/** Which icon color a saved hex is, or null for none (or one not on the list). */
export function iconColorKey(
  hex: string | null | undefined,
  light: Record<string, string>,
): IconColorKey | null {
  if (!hex) return null;
  return (
    ICON_COLOR_KEYS.find(
      (k) => (light[k] || "").toUpperCase() === hex.toUpperCase(),
    ) ?? null
  );
}

/** The color to draw an icon in: the saved color's name in the theme now, a color not on the list as it is, else the
 * theme's accent. */
export function iconDrawColor(
  hex: string | null | undefined,
  light: Record<string, string>,
  now: Record<string, string>,
) {
  if (!hex) return now.accent;
  const k = iconColorKey(hex, light);
  return k ? now[k] : hex;
}
