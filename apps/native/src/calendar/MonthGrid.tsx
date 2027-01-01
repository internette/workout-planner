import { Pressable, Text, View } from 'react-native';
import { DOW1 } from '@moonshot/core/constants';
import type { MonthView } from '@moonshot/core/calendar/week';
import { StatusDot } from '../ui/StatusDot';
import { useTheme } from '../ui/theme';

// The Calendar's Month view, as the web's draws it (calendar spec, rules 18a–22): a grid of days, each with a marker
// that sums up its workouts, the key under it, and the month in two numbers. Tapping a day opens it in the Day view.

export function MonthGrid({ v, label, onPick }: { v: MonthView; label: (iso: string) => string; onPick: (iso: string) => void }) {
  const t = useTheme();
  const rows: MonthView['cells'][] = [];
  for (let i = 0; i < v.cells.length; i += 7) rows.push(v.cells.slice(i, i + 7));
  return (
    <View style={{ marginTop: t.space[5] }}>
      <View style={{ flexDirection: 'row', marginTop: t.space[2] }}>
        {DOW1.map((l, i) => (
          <Text key={i} importantForAccessibility="no" style={{ flex: 1, textAlign: 'center', color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, paddingBottom: t.space[2] }}>
            {l}
          </Text>
        ))}
      </View>
      <View style={{ gap: t.space[1] }}>
        {rows.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: t.space[1] }}>
            {row.map((c, i) =>
              c.blank ? (
                <View key={i} style={{ flex: 1, height: 50 }} />
              ) : (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityState={{ selected: c.picked }}
                  accessibilityLabel={label(c.iso) + ' — ' + c.words}
                  onPress={() => onPick(c.iso)}
                  style={{
                    flex: 1,
                    height: 50,
                    borderRadius: t.radius.md,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: t.space[1],
                    backgroundColor: c.tone === 'selected' ? t.colors.accent : c.tone === 'missed' ? t.colors.surfaceMuted : c.tone === 'planned' ? t.colors.surface : 'transparent',
                    boxShadow: c.tone === 'planned' ? t.elevation.hairline : undefined,
                    borderWidth: c.today && !c.picked ? 1.5 : 0,
                    borderColor: t.colors.accent,
                  }}
                >
                  <Text
                    style={{
                      fontSize: t.text.base,
                      fontWeight: c.has ? t.weight.semibold : t.weight.regular,
                      color: c.picked ? t.colors.surface : c.tone === 'missed' ? t.colors.muted : c.has ? t.colors.ink : t.colors.muted,
                    }}
                  >
                    {c.day}
                  </Text>
                  <StatusDot status={c.dot} selected={c.picked} />
                </Pressable>
              ),
            )}
          </View>
        ))}
      </View>
      {/* The key, under the grid (rule 20a). */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space[3], rowGap: t.space[1], marginTop: t.space[4] }}>
        {v.key.map(([status, name]) => (
          <View key={status} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
            <StatusDot status={status} />
            <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{name}</Text>
          </View>
        ))}
      </View>
      {/* The month in two numbers. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[4], paddingVertical: t.space[3], paddingHorizontal: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline }}>
        <View style={{ width: 20, height: 20, borderRadius: t.radius.full, backgroundColor: t.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: t.colors.surface, fontSize: t.text.sm, fontWeight: t.weight.bold }}>✓</Text>
        </View>
        <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{v.done}</Text>
        <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{v.doneUnit}</Text>
      </View>
    </View>
  );
}
