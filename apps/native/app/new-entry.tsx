import { Redirect, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isoOf } from '@moonshot/core/helpers';
import { sessionsToWrite } from '@moonshot/core/chronicle/pick';
import { usePlanContext } from '../src/data/PlanContext';
import { SyncPill } from '../src/ui/SyncPill';
import { useTheme } from '../src/ui/theme';

const KIND = (r: { warmup: boolean; stretch: boolean; yoga: boolean }) =>
  [r.warmup && 'Warm-up', r.stretch ? 'Stretching' : r.yoga ? 'Yoga' : null].filter(Boolean).join(' · ');

/**
 * Which session are you writing about? (chronicle spec, rule 3), from the Chronicle's + New, as the web app has it:
 * the last 60 days' sessions with no entry yet, grouped This week, Last week, Earlier, each group one card of rows.
 * Picking one opens the writing page for it, with Mark this workout done for a lift not marked done.
 */
export default function NewEntry() {
  const t = useTheme();
  const router = useRouter();
  const { model, session, liveOf } = usePlanContext();
  const todayIso = isoOf(new Date());
  const liveId = useMemo(() => (model ? (model.entries.find((e) => e.iso === todayIso && !!liveOf(e.av.id)?.clock)?.av.id ?? null) : null), [model, todayIso, liveOf]);
  const v = useMemo(() => (model ? sessionsToWrite(model, todayIso, liveId) : null), [model, todayIso, liveId]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }}>
        <SyncPill />
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: t.space[3] }}>
          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ Chronicle</Text>
        </Pressable>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
          Which session are you writing about?
        </Text>
        <Text style={{ color: t.colors.slate, fontSize: t.text.base, marginTop: t.space[2], lineHeight: t.lineHeight(t.text.base) }}>
          Pick a session from the last 60 days. Ones you&apos;ve already written about aren&apos;t listed.
        </Text>

        {v
          ? v.groups.map((g) => (
              <View key={g.label} style={{ marginTop: t.space[5] }}>
                <Text accessibilityRole="header" style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginBottom: t.space[2] }}>
                  {g.label.toUpperCase()}
                </Text>
                <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, overflow: 'hidden' }}>
                  {g.rows.map((r, i) => {
                    const kind = KIND(r);
                    return (
                      <Pressable
                        key={r.id}
                        accessibilityRole="button"
                        accessibilityLabel={[r.dayTop + ' ' + r.dayBottom, kind, r.name, r.meta, r.status].filter(Boolean).join(', ')}
                        onPress={() => router.push({ pathname: '/write/[id]', params: { id: r.id, mode: 'new' } })}
                        style={({ pressed }) => ({
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: t.space[3],
                          minHeight: 60,
                          paddingVertical: t.space[3],
                          paddingHorizontal: t.space[4],
                          borderTopWidth: i ? 1 : 0,
                          borderTopColor: t.colors.line,
                          backgroundColor: pressed ? t.colors.mist : 'transparent',
                        })}
                      >
                        <View style={{ width: 52 }}>
                          <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{r.dayTop}</Text>
                          <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{r.dayBottom}</Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          {kind ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{kind}</Text> : null}
                          <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{r.name}</Text>
                          <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{r.meta}</Text>
                        </View>
                        {/* Done in the accent tint; anything not done in grey. */}
                        <View style={{ paddingHorizontal: t.space[2], paddingVertical: 2, borderRadius: t.radius.full, backgroundColor: r.done ? t.colors.accentTint : t.colors.mist }}>
                          <Text style={{ color: r.done ? t.colors.accentDeep : t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{r.status}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))
          : null}
        {v && !v.groups.length ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[4] }}>{v.none}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
