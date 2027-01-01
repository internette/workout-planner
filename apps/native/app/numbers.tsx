import { Redirect, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isoOf } from '@moonshot/core/helpers';
import { numbersPage } from '@moonshot/core/progress/numbers';
import { coachNumbersIn } from '@moonshot/core/coach/numbers';
import { exerciseIdByName } from '@moonshot/core/spellbook/exerciseId';
import { WEB_URL } from '../src/api';
import { usePlanContext } from '../src/data/PlanContext';
import { Effort, Lifts, Muscles, PastCheckIns } from '../src/progress/CoachNumbers';
import { Card } from '../src/spellbook/Page';
import { SyncPill } from '../src/ui/SyncPill';
import { useTheme } from '../src/ui/theme';

/**
 * The numbers, Progress's own page, as the web's (progress spec, How it works and rules 36–38): Personal bests and All
 * time (with Sessions per week and this month) first, then Lifts, What you stuck with, Muscles, Effort, How it feels
 * and Past check-ins, as the web orders them. Back says "Progress".
 */
export default function Numbers() {
  const t = useTheme();
  const router = useRouter();
  const { model, session, db, reload } = usePlanContext();
  const [pick, setPick] = useState<number | null>(null);
  const todayIso = isoOf(new Date());
  const v = useMemo(() => (model ? numbersPage(model, todayIso, pick) : null), [model, todayIso, pick]);
  const coach = useMemo(() => (model ? coachNumbersIn(model, todayIso) : null), [model, todayIso]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  const moodColor = { Happy: t.colors.accent, Neutral: t.colors.slate, Sad: t.colors.periwinkle, Mad: t.colors.danger };
  const muted = { color: t.colors.muted, fontSize: t.text.base, fontWeight: t.weight.semibold } as const;
  const rowLine = (i: number) => ({ borderTopWidth: i ? 1 : 0, borderTopColor: t.colors.line });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }}>
        <SyncPill />
        <Pressable accessibilityRole="button" accessibilityLabel="Back to Progress" onPress={() => (router.canGoBack() ? router.back() : router.navigate('/progress'))} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: t.space[3] }}>
          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ Progress</Text>
        </Pressable>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, marginTop: t.space[2] }}>
          The numbers
        </Text>
        <Text style={{ color: t.colors.slate, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base), marginTop: t.space[2] }}>
          Your bests, your all-time numbers and what’s behind your weekly check-in, counted from your workouts.
        </Text>

        {v ? (
          <>
            <Card title="Personal bests" aside="All time">
              {!v.records.length ? <Text style={muted}>Tick off an exercise with a weight, or finish a ride, and your bests show up here.</Text> : null}
              {v.records.map((r, i) => {
                const inner = (
                  <>
                    <Text style={{ flex: 1, minWidth: 0, color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{r.name}</Text>
                    <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.bold }}>{r.value}</Text>
                    {r.exerciseId ? <Text importantForAccessibility="no" style={{ color: t.colors.accentDeep, fontSize: t.text.lg }}>›</Text> : null}
                  </>
                );
                const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[3], minHeight: 48, paddingVertical: t.space[2], ...rowLine(i) };
                return r.exerciseId ? (
                  <Pressable key={r.name} accessibilityRole="button" accessibilityLabel={'Open ' + r.name + ', ' + r.value} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: r.exerciseId as string } })} style={style}>
                    {inner}
                  </Pressable>
                ) : (
                  <View key={r.name} style={style}>
                    {inner}
                  </View>
                );
              })}
            </Card>

            <Card title="All time">
              <View style={{ flexDirection: 'row', gap: t.space[3] }}>
                {v.allTime.map((s) => (
                  <View key={s.label} style={{ flex: 1, minWidth: 0, justifyContent: 'space-between', gap: t.space[1] }}>
                    <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>{s.label.toUpperCase()}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space[1] }}>
                      <Text style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>{s.value}</Text>
                      <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.medium }}>{s.unit}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Sessions per week: a bar for each of the last eight weeks; picking one lists its sessions. */}
              <View style={{ marginTop: t.space[5], paddingTop: t.space[4], borderTopWidth: 1, borderTopColor: t.colors.line }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <Text accessibilityRole="header" style={{ flex: 1, color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>
                    SESSIONS PER WEEK
                  </Text>
                  <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{v.chartRange}</Text>
                </View>
                {v.caption ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[2] }}>{v.caption}</Text> : null}
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 160, marginTop: t.space[3] }}>
                  {v.bars.map((b, i) => (
                    <Pressable
                      key={i}
                      accessibilityRole="button"
                      accessibilityLabel={b.aria}
                      accessibilityState={{ selected: b.on }}
                      onPress={() => setPick(i)}
                      style={{ flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: t.space[1], justifyContent: 'flex-end', alignItems: 'center', gap: t.space[1] }}
                    >
                      <Text style={{ color: b.on ? t.colors.accentDeep : t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.bold }}>{b.count}</Text>
                      <View style={{ width: '100%', height: b.height, borderRadius: t.radius.xs, backgroundColor: b.on ? t.colors.accent : t.colors.accentTint }} />
                      <Text style={{ height: 36, textAlign: 'center', color: b.on ? t.colors.accentDeep : t.colors.muted, fontSize: t.text.sm, fontWeight: b.on ? t.weight.bold : t.weight.medium }}>{b.week}</Text>
                    </Pressable>
                  ))}
                </View>
                {v.picked ? (
                  <View style={{ gap: t.space[2], marginTop: t.space[4], paddingTop: t.space[4], borderTopWidth: 1, borderTopColor: t.colors.line }}>
                    {v.picked.sessions.map((s) => (
                      <Pressable
                        key={s.id}
                        accessibilityRole="button"
                        accessibilityLabel={s.day + ', ' + s.name + ', ' + s.status}
                        onPress={() => (s.ride ? Linking.openURL(WEB_URL + '/calendar') : router.push({ pathname: '/workout/[id]', params: { id: s.id } }))}
                        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 48, paddingHorizontal: t.space[3], borderRadius: t.radius.md, backgroundColor: pressed ? t.colors.mist : t.colors.canvas })}
                      >
                        <Text style={{ width: 56, color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{s.day}</Text>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{s.name}</Text>
                          {s.kind ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{s.kind}</Text> : null}
                        </View>
                        <View style={{ paddingVertical: 2, paddingHorizontal: t.space[2], borderRadius: t.radius.full, backgroundColor: s.tone === 'accent' ? t.colors.accentTint : s.tone === 'quiet' ? t.colors.surface : t.colors.mist }}>
                          <Text style={{ color: s.tone === 'accent' ? t.colors.accentDeep : t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{s.status}</Text>
                        </View>
                      </Pressable>
                    ))}
                    {v.picked.empty ? <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>A rest week. Nothing was planned.</Text> : null}
                  </View>
                ) : null}
              </View>

              {/* This month on the calendar. */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={v.month.label + ', ' + v.month.meta}
                onPress={() => router.navigate({ pathname: '/home', params: { day: todayIso, view: 'Month' } })}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 60, marginTop: t.space[4], borderTopWidth: 1, borderTopColor: t.colors.line, backgroundColor: pressed ? t.colors.mist : 'transparent' })}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{v.month.label}</Text>
                  <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{v.month.meta}</Text>
                </View>
                <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.xl }}>›</Text>
              </Pressable>
            </Card>

            {/* The coach's numbers: Lifts here, Muscles and Effort after What you stuck with, Past check-ins last. */}
            {coach ? (
              <Lifts
                c={coach}
                openLift={(l) => {
                  const id = model ? exerciseIdByName(model, model.EX, l.name) : null;
                  return id ? () => router.push({ pathname: '/exercise/[id]', params: { id } }) : null;
                }}
              />
            ) : null}

            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginTop: t.space[6] }}>
              WHAT YOU STUCK WITH
            </Text>
            <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, paddingHorizontal: t.space[4], paddingVertical: t.space[2], marginTop: t.space[2] }}>
              {v.stuckWith.length ? (
                v.stuckWith.map((x, i) => (
                  <View key={x.name} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: t.space[3], rowGap: t.space[1], paddingVertical: t.space[3], ...rowLine(i) }}>
                    <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{x.name}</Text>
                    <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{x.line}</Text>
                  </View>
                ))
              ) : (
                <Text style={{ color: t.colors.muted, fontSize: t.text.base, paddingVertical: t.space[2] }}>Something new you keep up for three weeks shows up here.</Text>
              )}
            </View>

            {coach && model ? (
              <>
                <Muscles c={coach} model={model} todayIso={todayIso} idToken={session.idToken} reload={reload} />
                <Effort c={coach} db={db} todayIso={todayIso} idToken={session.idToken} reload={reload} />
              </>
            ) : null}

            <Card title="How it feels" aside="All time">
              {!v.moods.length ? <Text style={muted}>Write about a session in the Chronicle and your moods gather here.</Text> : null}
              <View style={{ gap: t.space[3], marginTop: t.space[3] }}>
                {v.moods.map((m) => (
                  <View key={m.name} accessible accessibilityLabel={m.name + ', ' + m.pct + '%'} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
                    <View style={{ width: 10, height: 10, borderRadius: t.radius.full, backgroundColor: moodColor[m.name] }} />
                    <Text style={{ width: 66, color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{m.name}</Text>
                    <View style={{ flex: 1, height: 8, borderRadius: t.radius.full, backgroundColor: t.colors.mist, overflow: 'hidden' }}>
                      <View style={{ width: (m.pct + '%') as `${number}%`, height: '100%', backgroundColor: moodColor[m.name] }} />
                    </View>
                    <Text style={{ width: 40, textAlign: 'right', color: t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{m.pct + '%'}</Text>
                  </View>
                ))}
              </View>
            </Card>

            <PastCheckIns idToken={session.idToken} todayIso={todayIso} />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
