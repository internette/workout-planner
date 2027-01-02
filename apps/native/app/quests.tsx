import { Redirect, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { isoOf } from '@moonshot/core/helpers';
import { NO_QUESTS, NO_WEEK_QUESTS, questsPage } from '@moonshot/core/profile/quests';
import { usePlanContext } from '../src/data/PlanContext';
import { Card, SpellbookPage } from '../src/spellbook/Page';
import { useTheme } from '../src/ui/theme';
import { Body, Micro } from '../src/ui/Type';

/**
 * Quests, from Profile's Quests row, as the web app has it (profile spec, rule 3): this week's quests, each opening its
 * day on the Calendar, and Quests cleared all time, with its bar and the five quests cleared most.
 */
export default function Quests() {
  const t = useTheme();
  const router = useRouter();
  const { model, session } = usePlanContext();
  const v = useMemo(() => (model ? questsPage(model, isoOf(new Date())) : null), [model]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title="Quests">
        <Body tone="muted" style={{ marginTop: t.space[4] }}>
          Loading…
        </Body>
      </SpellbookPage>
    );
  }
  const c = t.colors as unknown as Record<string, string>;
  const line = { borderBottomWidth: 1, borderBottomColor: t.colors.line };
  return (
    <SpellbookPage eyebrow="" title="Quests">
      <Card title="This week's quests" aside={v.week.length ? v.weekLabel : undefined}>
        {!v.week.length ? (
          <Body tone="muted" bold style={{ marginTop: t.space[2] }}>
            {NO_WEEK_QUESTS}
          </Body>
        ) : null}
        <View style={{ marginTop: t.space[2] }}>
          {v.week.map((q, i) => (
            <Pressable
              key={q.iso}
              accessibilityRole="button"
              accessibilityLabel={q.aria}
              onPress={() => router.navigate({ pathname: '/home', params: { day: q.iso } })}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 44, paddingVertical: t.space[2], backgroundColor: pressed ? t.colors.mist : 'transparent', ...(i < v.week.length - 1 ? line : {}) })}
            >
              {/* Cleared: a filled mark with a tick. */}
              <View style={{ width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: q.done ? t.colors.accent : 'transparent' }}>
                {q.done ? (
                  <Svg width={10} height={10} viewBox="0 0 24 24">
                    <Path d="M5 12.5 10 17.5 19 7" stroke={t.colors.surface} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </Svg>
                ) : null}
              </View>
              <Micro style={{ width: 44, color: t.colors.muted }}>{q.day}</Micro>
              <Text style={{ flex: 1, minWidth: 0, color: q.done ? t.colors.accentDeep : t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.medium }}>{q.name}</Text>
              <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>›</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Card title="Quests cleared" aside={v.hasQuests ? 'All time · ' + v.clearedLabel : 'All time'}>
        {!v.hasQuests ? (
          <Body tone="muted" bold style={{ marginTop: t.space[2] }}>
            {NO_QUESTS}
          </Body>
        ) : (
          <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: v.clearedPct }} style={{ height: 8, borderRadius: 4, backgroundColor: t.colors.mist, marginTop: t.space[2], overflow: 'hidden' }}>
            <View style={{ width: v.clearedPct + '%', height: 8, borderRadius: 4, backgroundColor: t.colors.accent }} />
          </View>
        )}
        <View style={{ marginTop: t.space[3] }}>
          {v.stats.map((q, i) => (
            <View key={q.name} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingVertical: t.space[2], ...(i < v.stats.length - 1 ? line : {}) }}>
              <Svg width={12} height={12} viewBox="0 0 12 12">
                <Path d="M6 0.5 11.5 6 6 11.5 0.5 6Z" fill={c[q.tone] || t.colors.accent} />
              </Svg>
              <Body bold style={{ flex: 1, minWidth: 0 }}>
                {q.name}
              </Body>
              <Body tone="slate" bold>
                {q.count}
              </Body>
            </View>
          ))}
        </View>
      </Card>
    </SpellbookPage>
  );
}
