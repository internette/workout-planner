import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { watchMatch, watchOffer, watchOthers, type WatchStats, type WatchWorkout } from '@moonshot/core/health/watch';
import type { Entry } from '@moonshot/core/types';
import { setSetting, settingsNow, useSettings } from '../data/settings';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';
import { Micro } from '../ui/Type';
import { watchStats } from './healthConnect';
import { useWatchToday } from './useWatchToday';

/**
 * What the watch recorded today, on today's Run/Walk or Cycling session (phone-app spec, rules 69–70). Before it's
 * done: Your watch recorded a run, the watch workout nearest the plan's length, with Use it for this run and Not this
 * one. Under it: Also on your watch today, the day's other runs, walks and rides, each with + Add.
 */
export function WatchOffer({ av, todayIso, taken, onUse, onAdd }: { av: Entry; todayIso: string; taken: string[]; onUse: (w: WatchWorkout, stats: WatchStats | null) => Promise<void>; onAdd: (w: WatchWorkout) => Promise<void> }) {
  const t = useTheme();
  const { watchSkipped, watchAdded } = useSettings();
  const [stats, setStats] = useState<{ id: string; w: WatchStats | null } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const workouts = useWatchToday(todayIso, !!av.ride);
  const used = [...taken, ...watchAdded];

  const match = av.s === 'c' ? null : watchMatch(av, todayIso, workouts, [...used, ...watchSkipped]);
  useEffect(() => {
    if (!match || (stats && stats.id === match.id)) return;
    let gone = false;
    void watchStats(match.start, match.end, match.id).then((w) => {
      if (!gone) setStats({ id: match.id, w });
    });
    return () => {
      gone = true;
    };
  }, [match && match.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const others = watchOthers(todayIso, workouts, match ? [...used, match.id] : used);
  if (!match && !others.length) return null;

  const hr = match && stats && stats.id === match.id ? stats.w : null;
  const o = match ? watchOffer(av, match, hr && hr.avgHr != null ? { avg: hr.avgHr } : null, todayIso) : null;
  const run = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    await fn();
    setBusy(null);
  };
  const card = { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], gap: t.space[3], marginTop: t.space[4] } as const;
  return (
    <>
      {match && o ? (
        <View style={card}>
          <View style={{ gap: t.space[1] }}>
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{o.title}</Text>
            <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{o.line}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: t.space[3] }}>
            {o.stats.map((s) => (
              <View key={s.label} style={{ flex: 1, gap: t.space[1] }}>
                <Text style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
                  {s.value}
                  <Text style={{ color: t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.medium }}>{s.unit ? ' ' + s.unit : ''}</Text>
                </Text>
                <Text style={{ color: t.colors.slate, fontSize: t.text.sm }}>{s.label}</Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: t.space[2], flexWrap: 'wrap' }}>
            <View style={{ flex: 1, minWidth: 160 }}>
              <Button variant="outline" size="sm" label={o.use} busy={busy === match.id} onPress={() => void run(match.id, () => onUse(match, hr))} />
            </View>
            <Button variant="quiet" size="sm" label={o.skip} onPress={() => setSetting('watchSkipped', [...settingsNow().watchSkipped, match.id])} disabled={!!busy} />
          </View>
        </View>
      ) : null}
      {others.length ? (
        <View style={{ marginTop: t.space[5] }}>
          <Micro style={{ color: t.colors.slate }}>Also on your watch today</Micro>
          <View style={{ ...card, marginTop: t.space[2], paddingVertical: t.space[2] }}>
            {others.map((r) => {
              const w = workouts.find((x) => x.id === r.id)!;
              return (
                <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 56 }}>
                  <View style={{ flex: 1, gap: t.space[1] }}>
                    <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{r.title}</Text>
                    <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{r.meta}</Text>
                  </View>
                  <Button variant="outline" size="sm" label="+ Add" a11y={'Add ' + r.title + ' to today'} busy={busy === r.id} disabled={!!busy && busy !== r.id} onPress={() => void run(r.id, () => onAdd(w))} />
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </>
  );
}
