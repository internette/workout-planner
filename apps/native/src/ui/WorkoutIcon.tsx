import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { paletteFor } from "@moonshot/design-system/native";
import { ICON_NAMES, ICON_COLOR_NAMES } from "@moonshot/core/constants";
import { ICON_CHOICES } from "@moonshot/core/editor/icon";
import { iconColorHexes, iconColorKey, iconDrawColor } from "./iconColor";
import { useTheme } from "./theme";
import { Micro } from "./Type";

// A workout's or exercise's icon, drawn for the phone as the design system draws it on the web (icons/glyphs.tsx:
// Dumbbell, DumbbellUpright, DumbbellSmall, Bike, LotusFlower, Lunge, Runner, on the 24 × 24 canvas with round strokes),
// and the web's IconPicker: the icon on its accent-tint tile with a pencil, which opens the icons (and for a workout,
// its colors) under it.

const LIGHT = paletteFor("light", "pink");

function glyph(name: string, color: string): ReactNode {
  const head = (cx: number, cy: number) => (
    <Circle cx={cx} cy={cy} r={2} fill={color} stroke="none" />
  );
  switch (name) {
    case "v":
      return (
        <>
          <Line x1="12" y1="6" x2="12" y2="18" />
          <Line x1="9" y1="4" x2="15" y2="4" />
          <Line x1="9" y1="20" x2="15" y2="20" />
          <Line x1="9" y1="7" x2="15" y2="7" />
          <Line x1="9" y1="17" x2="15" y2="17" />
        </>
      );
    case "d":
      return (
        <>
          <Line x1="9" y1="12" x2="15" y2="12" />
          <Line x1="6" y1="9" x2="6" y2="15" />
          <Line x1="18" y1="9" x2="18" y2="15" />
        </>
      );
    case "bike":
      return (
        <>
          <Circle cx="6" cy="17" r="3.4" />
          <Circle cx="18" cy="17" r="3.4" />
          <Path d="M6 17l5-8h5l2 8" />
          <Path d="M10 9h4" />
        </>
      );
    case "flower":
      return (
        <>
          <Path d="M12 4c-2.6 3-2.6 7 0 10 2.6-3 2.6-7 0-10z" />
          <Path d="M12 14c-4-.5-7-3-8-6.5 3.5.3 6.5 2.5 8 6.5" />
          <Path d="M12 14c4-.5 7-3 8-6.5-3.5.3-6.5 2.5-8 6.5" />
          <Path d="M5 18.5c4.5 1.6 9.5 1.6 14 0" />
        </>
      );
    case "lunge":
      return (
        <>
          {head(11, 3.8)}
          <Path d="M11 7.5v7" />
          <Path d="M11 14.5l5 1.3v5" />
          <Path d="M11 14.5 5 20" />
          <Path d="M11 9l4.5 2.5" />
        </>
      );
    case "run":
      return (
        <>
          {head(15, 3.6)}
          <Path d="M13.6 7.4 11 13" />
          <Path d="M11 13l4.2 2.2-.8 5" />
          <Path d="M11 13l-2.6 3.6L4.5 17" />
          <Path d="M13 9.2l3.3 1.8 2.2-2" />
          <Path d="M13 9.2 9.6 9.8 8 12.5" />
        </>
      );
    default:
      return (
        <>
          <Line x1="6" y1="12" x2="18" y2="12" />
          <Line x1="4" y1="9" x2="4" y2="15" />
          <Line x1="20" y1="9" x2="20" y2="15" />
          <Line x1="7" y1="9" x2="7" y2="15" />
          <Line x1="17" y1="9" x2="17" y2="15" />
        </>
      );
  }
}

/** The icon by its saved key (an unknown key is the dumbbell), in a color. Decorative: label what holds it. */
export function WorkoutIcon({
  name,
  size = 20,
  color,
}: {
  name: string;
  size?: number;
  color: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {glyph(name, color)}
    </Svg>
  );
}

/** A saved icon color drawn in the theme now (the accent when none). */
export function useIconColor(hex: string | null | undefined) {
  const t = useTheme();
  return iconDrawColor(
    hex,
    LIGHT,
    t.colors as unknown as Record<string, string>,
  );
}

/** The icon on its tile, with the pencil that says it can be changed; pressing it opens the choices under it. */
export function IconPicker({
  icon,
  color,
  open,
  onToggle,
  onPick,
  onColor,
  label,
  size = "md",
}: {
  icon: string;
  /** The saved hex of a workout's icon color, null for none; left out for an exercise, which has no color. */
  color?: string | null;
  open: boolean;
  onToggle: () => void;
  onPick: (icon: string) => void;
  onColor?: (hex: string) => void;
  /** Names the tile, e.g. "Choose workout icon". */
  label: string;
  size?: "sm" | "md";
}) {
  const t = useTheme();
  const draw = useIconColor(color);
  const tile = size === "sm" ? 44 : 46;
  const picked = iconColorKey(color, LIGHT) ?? "accent";
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={{ width: tile, height: tile }}
      >
        <View
          style={{
            width: tile,
            height: tile,
            borderRadius: size === "sm" ? t.radius.sm : t.radius.md,
            backgroundColor: t.colors.accentTint,
            borderWidth: 2,
            borderColor: t.colors.surface,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <WorkoutIcon
            name={icon}
            size={size === "sm" ? 20 : 22}
            color={draw}
          />
        </View>
        <View
          style={{
            position: "absolute",
            right: -5,
            bottom: -5,
            width: 20,
            height: 20,
            borderRadius: t.radius.full,
            backgroundColor: t.colors.accent,
            borderWidth: 2,
            borderColor: t.colors.surface,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg
            width={10}
            height={10}
            viewBox="0 0 24 24"
            fill="none"
            stroke={t.colors.surface}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="M12 20h9" />
            <Path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
          </Svg>
        </View>
      </Pressable>
      {open ? (
        <IconChoices
          icon={icon}
          color={color}
          draw={draw}
          picked={picked}
          onPick={onPick}
          onColor={onColor}
        />
      ) : null}
    </View>
  );
}

function IconChoices({
  icon,
  color,
  draw,
  picked,
  onPick,
  onColor,
}: {
  icon: string;
  color?: string | null;
  draw: string;
  picked: string;
  onPick: (icon: string) => void;
  onColor?: (hex: string) => void;
}) {
  const t = useTheme();
  return (
    <View
      style={{
        marginTop: t.space[3],
        padding: t.space[3],
        backgroundColor: t.colors.surface,
        borderRadius: t.radius.lg,
        borderWidth: 1,
        borderColor: t.colors.line,
        width: 238,
      }}
    >
      <Micro>Icon</Micro>
      <IconGrid
        icon={icon}
        draw={draw}
        onPick={onPick}
        label={color !== undefined ? "Workout icon" : "Icon"}
      />
      {onColor ? (
        <>
          <Micro style={{ marginTop: t.space[3] }}>Color</Micro>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Icon color"
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: t.space[1],
              marginTop: t.space[1],
            }}
          >
            {iconColorHexes(LIGHT).map((c, i) => {
              const on = c.key === picked;
              const swatch = (t.colors as unknown as Record<string, string>)[
                c.key
              ];
              return (
                <Pressable
                  key={c.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={ICON_COLOR_NAMES[i]}
                  onPress={() => onColor(c.hex)}
                  style={{
                    width: 44,
                    height: 44,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: t.radius.sm + 2,
                      borderWidth: on ? 2 : 0,
                      borderColor: swatch,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: t.radius.sm,
                        backgroundColor: swatch,
                      }}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
    </View>
  );
}

/** The icons to pick from, in a grid of tiles; the picked one on the accent tint with an accent ring (the design
 * system's IconChoiceGroup). */
export function IconGrid({
  icon,
  draw,
  onPick,
  label = "Icon",
}: {
  icon: string;
  draw?: string;
  onPick: (icon: string) => void;
  label?: string;
}) {
  const t = useTheme();
  const ink = draw ?? t.colors.accent;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: t.space[2],
        marginTop: t.space[2],
      }}
    >
      {ICON_CHOICES.map((k) => {
        const on = k === icon;
        return (
          <Pressable
            key={k}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={ICON_NAMES[k] + " icon"}
            onPress={() => onPick(k)}
            style={{
              width: 48,
              height: 48,
              borderRadius: t.radius.md,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: on ? t.colors.accentTint : t.colors.canvas,
              borderWidth: on ? 2 : 0,
              borderColor: t.colors.accent,
            }}
          >
            <WorkoutIcon name={k} size={20} color={ink} />
          </Pressable>
        );
      })}
    </View>
  );
}
