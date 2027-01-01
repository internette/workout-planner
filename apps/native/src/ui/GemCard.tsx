import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from './theme';

// The design system's gem card, drawn for the phone: the soft pink-to-teal wash (the accent, periwinkle and teal at
// the gem tint's strength) on the card's white, for a moment worth marking. Once per screen, as on the web.

export function GemCard({ children, label }: { children: ReactNode; label?: string }) {
  const t = useTheme();
  const c = t.colors as unknown as Record<string, string>;
  const a = 0.15;
  return (
    <View accessibilityLabel={label} style={{ borderRadius: t.radius.lg, overflow: 'hidden', backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline }}>
      <Svg importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="gemTint" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={t.colors.accent} stopOpacity={a} />
            <Stop offset="0.5" stopColor={c.periwinkle} stopOpacity={a} />
            <Stop offset="1" stopColor={c.teal} stopOpacity={a} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#gemTint)" />
      </Svg>
      <View style={{ padding: t.space[4] }}>{children}</View>
    </View>
  );
}

/** The gem itself, filled with the gem gradient, as beside the streak. */
export function GemIcon({ size = 22 }: { size?: number }) {
  const t = useTheme();
  const c = t.colors as unknown as Record<string, string>;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="gemFill" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={t.colors.accent} />
          <Stop offset="0.5" stopColor={c.periwinkle} />
          <Stop offset="1" stopColor={c.teal} />
        </LinearGradient>
      </Defs>
      <Path d="M12 2 L20 8 L17 14 L12 22 L7 14 L4 8 Z" fill="url(#gemFill)" />
      <Path d="M12 2 L12 22 M4 8 L20 8 M4 8 L12 22 M20 8 L12 22" stroke="white" strokeOpacity={0.5} strokeWidth={0.6} fill="none" />
    </Svg>
  );
}
