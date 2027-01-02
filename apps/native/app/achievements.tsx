import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { isoOf } from '@moonshot/core/helpers';
import { ACHIEVEMENTS_INTRO, ALL_EARNED, achievementsPage, type AchievementFamily, type TierColor } from '@moonshot/core/achievements/page';
import { usePlanContext } from '../src/data/PlanContext';
import { Card, SpellbookPage } from '../src/spellbook/Page';
import { useTheme } from '../src/ui/theme';
import { Body } from '../src/ui/Type';

/**
 * Achievements, from Profile's Achievements row, as the web app has it (profile spec, rule 4): "188 of 2,000 earned",
 * a chip for each group with how many are earned in it, and for the group picked a card per family: the tier last
 * earned with when, and the next one with how close it is (or "Every one earned.").
 */
export default function Achievements() {
  const t = useTheme();
  const { model, session } = usePlanContext();
  const v = useMemo(() => (model ? achievementsPage(model, isoOf(new Date())) : null), [model]);
  const [group, setGroup] = useState<string | null>(null);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title="Achievements">
        <Body tone="muted" style={{ marginTop: t.space[4] }}>
          Loading…
        </Body>
      </SpellbookPage>
    );
  }
  const picked = group ?? v.groups[0].key;
  const c = t.colors as unknown as Record<string, string>;
  // A tier's badge: a soft star in its color on that color's tint; the next one to earn is an outline on grey.
  const badge = (color: TierColor, earned: boolean) => (
    <View style={{ width: 44, height: 44, borderRadius: t.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: earned ? (c[color + 'Tint'] ?? t.colors.accentTint) : t.colors.mist }}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Polygon
          points="12,3.2 14.6,8.9 20.8,9.6 16.2,13.8 17.5,19.9 12,16.8 6.5,19.9 7.8,13.8 3.2,9.6 9.4,8.9"
          fill={earned ? (c[color] ?? t.colors.accent) : 'none'}
          stroke={earned ? (color === 'slate' ? t.colors.slate : (c[color + 'Deep'] ?? t.colors.accentDeep)) : t.colors.outline}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
  const family = (f: AchievementFamily) => (
    <Card key={f.key} title={f.title} aside={f.label}>
      {f.last ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[2] }}>
          {badge(f.last.color, true)}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{f.last.name}</Text>
            <Body tone="muted">{f.last.how}</Body>
          </View>
          <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{f.last.when}</Text>
        </View>
      ) : null}
      {f.next ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[3] }}>
          {badge(f.next.color, false)}
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.space[2] }}>
              <Body bold style={{ flexShrink: 1 }}>
                {f.next.name}
              </Body>
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{f.next.label}</Text>
            </View>
            <Body tone="muted">{f.next.how}</Body>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: f.next.pct }} style={{ height: 8, borderRadius: 4, backgroundColor: t.colors.mist, marginTop: t.space[2], overflow: 'hidden' }}>
              <View style={{ width: f.next.pct + '%', height: 8, borderRadius: 4, backgroundColor: t.colors.accent }} />
            </View>
          </View>
        </View>
      ) : (
        <Body tone="muted" style={{ marginTop: t.space[2] }}>
          {ALL_EARNED}
        </Body>
      )}
    </Card>
  );
  return (
    <SpellbookPage eyebrow="" title="Achievements">
      <Body tone="muted" style={{ marginTop: t.space[1] }}>
        {ACHIEVEMENTS_INTRO(v.label)}
      </Body>
      <View accessibilityRole="radiogroup" accessibilityLabel="Kind of achievement" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[4] }}>
        {v.groups.map((g) => {
          const on = g.key === picked;
          return (
            <Pressable
              key={g.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => setGroup(g.key)}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3], borderRadius: t.radius.full, borderWidth: on ? 2 : 1, borderColor: on ? t.colors.accent : t.colors.line, backgroundColor: t.colors.surface }}
            >
              <Text style={{ color: on ? t.colors.accentDeep : t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{g.label + ' · ' + g.earned}</Text>
            </Pressable>
          );
        })}
      </View>
      {v.families.filter((f) => f.group === picked).map(family)}
    </SpellbookPage>
  );
}
