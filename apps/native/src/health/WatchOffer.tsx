import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { watchMatch, watchOffer, type WatchStats, type WatchWorkout } from '@moonshot/core/health/watch';
import type { Entry } from '@moonshot/core/types';
import { setSetting, settingsNow, useSettings } from '../data/settings';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';
import { watchStats, watchWorkouts } from './healthConnect';

/**
 * Your watch recorded a run, on a planned Run/Walk or Cycling session for today that isn't done (phone-app spec, rule
 * 69): the watch workout nearest the plan's length, with Use it for this run and Not this one.
 */
export function WatchOffer({ av, todayIso, taken, onUse }: { av: Entry; todayIso: string; taken: string[]; onUse: (w: WatchWorkout, stats: WatchStats | null) => Promise<void> }) {
  const t = useTheme();
  const { healthOn, watchSkipped } = useSettings();
  const [workouts, setWorkouts] = useState<WatchWorkout[]>([]);
  const [stats, setStats] = useState<{ id: string; w: WatchStats | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const planned = !!av.ride && av.s !== 'c';

  useEffect(() => {
    if (!healthOn || !planned) return;
    let gone = false;
    const from = new Date(todayIso + 'T00:00:00').getTime();
    void watchWorkouts(from, Date.now()).then((ws) => {
      if (!gone) setWorkouts(ws);
    });
    return () => {
      gone = true;
    };
  }, [healthOn, planned, todayIso]);

  const match = healthOn ? watchMatch(av, todayIso, workouts, [...taken, ...watchSkipped]) : null;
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

  if (!match) return null;
  const hr = stats && stats.id === match.id ? stats.w : null;
  const o = watchOffer(av, match, hr && hr.avgHr != null ? { avg: hr.avgHr } : null, todayIso);
  const use = async () => {
    setBusy(true);
    await onUse(match, hr);
    setBusy(false);
  };
  const skip = () => setSetting('watchSkipped', [...settingsNow().watchSkipped, match.id]);
  return (
    <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], gap: t.space[3], marginTop: t.space[4] }}>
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
          <Button variant="outline" size="sm" label={o.use} busy={busy} onPress={use} />
        </View>
        <Button variant="quiet" size="sm" label={o.skip} onPress={skip} disabled={busy} />
      </View>
    </View>
  );
}
