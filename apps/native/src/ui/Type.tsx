import type { ReactNode } from 'react';
import { Text, type TextStyle } from 'react-native';
import { useTheme } from './theme';

// The web's text styles the phone uses so far, from the design system's type scale (no other sizes).

/** Small capitals, as the web's "micro" text and SectionLabel: "WORKOUT TIMER", "REST", "UP NEXT". */
export function Micro({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const t = useTheme();
  return (
    <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.bold, letterSpacing: t.letterSpacing(t.text.sm, 'loose'), textTransform: 'uppercase', ...style }}>
      {children}
    </Text>
  );
}

/** Body text (14 px) in a tone: ink, slate or muted. */
export function Body({ children, tone = 'ink', bold, style }: { children: ReactNode; tone?: 'ink' | 'slate' | 'muted' | 'accent'; bold?: boolean; style?: TextStyle }) {
  const t = useTheme();
  const color = tone === 'accent' ? t.colors.accentDeep : t.colors[tone];
  return <Text style={{ color, fontSize: t.text.base, fontWeight: bold ? t.weight.semibold : t.weight.regular, fontVariant: ['tabular-nums'], ...style }}>{children}</Text>;
}

/** A subheading (16 px, semibold): an exercise's name. */
export function Subheading({ children, done, style }: { children: ReactNode; done?: boolean; style?: TextStyle }) {
  const t = useTheme();
  return (
    <Text style={{ color: done ? t.colors.muted : t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold, textDecorationLine: done ? 'line-through' : 'none', ...style }}>
      {children}
    </Text>
  );
}
