// A workout's and an exercise's icon in Edit and New workout (workout editor spec, rules 1 and 7–8): which one shows,
// what a change of type does to it, and what Save sends. Both apps share these; each draws the glyphs itself.

import { ICON_KEYS } from "../constants";

/** The icons to pick from, by the key the database stores, in the order they're offered. */
export const ICON_CHOICES = ICON_KEYS;

/** The colors a workout's icon can take, by their design-system names, in the order they're offered (Pink first, as
 * the theme's own color). */
export const ICON_COLOR_KEYS = [
  "accent",
  "periwinkle",
  "teal",
  "slate",
  "peach",
] as const;
export type IconColorKey = (typeof ICON_COLOR_KEYS)[number];

/** A workout's own icon when none was picked: the runner for a run or walk, the bike for a ride, else the dumbbell. */
export const typeIcon = (ride: { run?: boolean } | null | undefined | false) =>
  ride ? (ride.run ? "run" : "bike") : "h";

/** The icon a type brings with it in New workout (rule 1): a stretch the lunge, yoga the lotus; the rest none, so the
 * dumbbell (or a ride's own) shows. */
const TYPE_ICON: Record<string, string | null> = {
  lift: null,
  cycle: null,
  stretch: "lunge",
  yoga: "flower",
  run: null,
};
const OWN_ICONS = ["h", "bike", "lunge", "flower", "run"];

/** The new workout's icon after its type is picked: it follows the type when it was the last type's own (or none),
 * not when it was picked by hand. */
export const iconAfterType = (
  icon: string | null | undefined,
  type: string,
): string | null =>
  icon == null || OWN_ICONS.includes(icon) ? (TYPE_ICON[type] ?? null) : icon;

/** The icon Edit shows: as picked here, else as saved, else the type's own. */
export const shownIcon = (
  picked: string | null | undefined,
  saved: string | null | undefined,
  ride?: { run?: boolean } | null,
) => picked || saved || typeIcon(ride);

/** What Save sends for the icon and its color: only what was picked here and differs from what's saved. */
export function iconEdit(o: {
  picked: string | null;
  pickedColor: string | null;
  saved: string | null;
  savedColor: string | null;
}) {
  return {
    ...(o.picked && o.picked !== o.saved ? { icon: o.picked } : {}),
    ...(o.pickedColor && o.pickedColor !== o.savedColor
      ? { iconColor: o.pickedColor }
      : {}),
  };
}
