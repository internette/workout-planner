import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { watchCard, type WatchStats } from '@moonshot/core/health/watch';
import { useTheme } from '../ui/theme';

/** From your watch, on a finished workout (live-workout spec, rule 41b): heart rate and calories, and when. */
export function WatchCard({ watch }: { watch: WatchStats | null | undefined }) {
  const t = useTheme();
  const c = watchCard(watch);
  if (!c) return null;
  return (
    <View accessibilityLabel={c.title + '. ' + c.stats.map((s) => s.label + ' ' + s.value + ' ' + s.unit).join(', ') + '. ' + c.line} style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], gap: t.space[3], marginTop: t.space[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={t.colors.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
        </Svg>
        <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{c.title}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: t.space[3] }}>
        {c.stats.map((s) => (
          <View key={s.label} style={{ flex: 1, gap: t.space[1] }}>
            <Text style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold }}>
              {s.value}
              <Text style={{ color: t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.medium }}>{s.unit ? ' ' + s.unit : ''}</Text>
            </Text>
            <Text style={{ color: t.colors.slate, fontSize: t.text.sm }}>{s.label}</Text>
          </View>
        ))}
      </View>
      <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{c.line}</Text>
    </View>
  );
}
