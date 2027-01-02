import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { BossCardWords } from '@moonshot/core/boss/card';
import { useTheme } from '../ui/theme';
import { Body, Micro, Subheading } from '../ui/Type';
import { BossGlyph } from './BossGlyph';

/**
 * The boss being fought, as the web's card (ranks spec, rules 7–12): the boss in its rank's deep shade on that rank's
 * tint, its name, the days left, its HP bar, today's damage and what beating it opens. On the Day view the day's other
 * lines (the streak row) sit at its foot as `children`.
 */
export function BossCard({ b, children }: { b: BossCardWords; children?: ReactNode }) {
  const t = useTheme();
  const c = t.colors as unknown as Record<string, string>;
  const tint = c[b.color + 'Tint'] ?? t.colors.accentTint;
  const deep = b.color === 'slate' ? t.colors.slate : (c[b.color + 'Deep'] ?? t.colors.accentDeep);
  return (
    <View accessibilityLabel={'Boss battle: ' + b.name} style={{ marginTop: t.space[4], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
        <View style={{ width: 52, height: 52, borderRadius: t.radius.md, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
          <BossGlyph k={b.k} fill={deep} size={36} />
        </View>
        <View style={{ flex: 1 }}>
          <Micro>{b.eyebrow}</Micro>
          <Subheading style={{ marginTop: t.space[1] }}>{b.name}</Subheading>
        </View>
        <Text style={{ color: t.colors.slate, fontSize: t.text.sm, backgroundColor: t.colors.mist, borderRadius: t.radius.full, paddingVertical: t.space[1], paddingHorizontal: t.space[3], overflow: 'hidden' }}>{b.daysLabel}</Text>
      </View>
      <View accessibilityRole="progressbar" accessibilityLabel="Boss HP" accessibilityValue={{ min: 0, max: 100, now: b.pct, text: b.hpLabel }} style={{ marginTop: t.space[3], height: 8, borderRadius: t.radius.full, backgroundColor: t.colors.accentTint, overflow: 'hidden' }}>
        <View style={{ width: b.pct + '%', height: '100%', backgroundColor: t.colors.accent, borderRadius: t.radius.full }} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: t.space[3], rowGap: t.space[1], marginTop: t.space[2] }}>
        <Body bold style={{ fontVariant: ['tabular-nums'] }}>{b.hpLabel}</Body>
        <Body tone="muted">{b.note}</Body>
      </View>
      <Body tone="slate" style={{ marginTop: t.space[2] }}>{b.blocked}</Body>
      {children}
    </View>
  );
}
