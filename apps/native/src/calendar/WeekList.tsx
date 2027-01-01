import { Pressable, Text, View } from 'react-native';
import type { WeekRow, WeekView } from '@moonshot/core/calendar/week';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';

// The Calendar's Week view, as the web's draws it (calendar spec, rules 13–18): the week's programs, a row per workout
// with how it went on its right, rest days as one quiet line (Add on today and days ahead), the week's two actions at
// its end, Week sealed, or Nothing planned this week yet.

type Workout = Extract<WeekRow, { kind: 'workout' }>;

export function WeekList({
  v,
  onOpen,
  onAdd,
  onPush,
  onSave,
  onSeeWeek,
  addLabel,
}: {
  v: WeekView;
  onOpen: (row: Workout) => void;
  onAdd: (iso: string) => void;
  onPush: () => void;
  onSave: () => void;
  onSeeWeek: () => void;
  /** The empty week's button: "Add workout on Wed 6". */
  addLabel: string;
}) {
  const t = useTheme();
  const micro = (tone: string) => ({ color: tone, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }) as const;
  return (
    <View style={{ marginTop: t.space[5] }}>
      {/* Each program in the week, once, with where the week falls in it (rule 15). */}
      {v.programs.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginBottom: t.space[2] }}>
          {v.programs.map((p) => (
            <View key={p} style={{ backgroundColor: t.colors.mist, borderRadius: t.radius.full, paddingHorizontal: t.space[2], paddingVertical: 2 }}>
              <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{p}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ gap: t.space[2] }}>
        {v.rows.map((r, i) =>
          r.kind === 'rest' ? (
            // A rest day is one quiet line, its date and "Rest": the week's workouts get the room.
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 44, marginTop: t.space[3] }}>
              <Text accessibilityRole="header" style={micro(r.today ? t.colors.accentDeep : t.colors.muted)}>{r.label}</Text>
              <View style={{ flex: 1, height: 1, backgroundColor: t.colors.line }} />
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{r.days > 1 ? 'Rest days' : 'Rest day'}</Text>
              {r.addIso ? (
                <Pressable accessibilityRole="button" accessibilityLabel={'Add workout on ' + r.label.replace(' · TODAY', '')} onPress={() => onAdd(r.addIso!)} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}>
                  <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>+ Add</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View key={i}>
              {r.showLabel ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.space[4], marginBottom: t.space[2] }}>
                  <Text accessibilityRole="header" style={micro(r.today ? t.colors.accentDeep : t.colors.muted)}>{r.label}</Text>
                  {/* A miss a streak shield covers says so by its date (rule 15a). */}
                  {r.shielded ? (
                    <View style={{ backgroundColor: t.colors.mist, borderRadius: t.radius.full, paddingHorizontal: t.space[2], paddingVertical: 2 }}>
                      <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>⛉ Shield used</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={[r.label.replace(' · ', ', ') + ': ' + r.name, r.program ? r.program + ', ' + r.place : '', r.typeLabel, r.meta, r.done ? 'completed' : r.dot === 'partly' ? 'partly done' : r.dot === 'missed' ? (r.shielded ? 'not done, shield used' : 'not done') : 'planned']
                  .filter(Boolean)
                  .join(', ')}
                onPress={() => onOpen(r)}
                style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3], paddingVertical: t.space[3], paddingHorizontal: t.space[4], minHeight: 48 }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={micro(t.colors.muted)}>{r.typeLabel.toUpperCase()}</Text>
                  <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{r.name}</Text>
                  {r.meta ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{r.meta}</Text> : null}
                </View>
                {r.status ? (
                  <View style={{ backgroundColor: r.done ? t.colors.accentTint : t.colors.mist, borderRadius: t.radius.full, paddingHorizontal: t.space[2], paddingVertical: 2 }}>
                    <Text style={{ color: r.done ? t.colors.accentDeep : t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{r.status}</Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
          ),
        )}
      </View>

      {/* The week's actions, at its end (rule 15b): list rows with a chevron, as they open a page. */}
      {v.canPush || v.canSave ? (
        <View style={{ marginTop: t.space[5], gap: t.space[2] }}>
          {v.canPush ? <ActionRow title="Push this week back" meta="Move what's still to do to later weeks" onPress={onPush} /> : null}
          {v.canSave ? <ActionRow title="Save as program" meta="Keep this week's workouts as a new program" onPress={onSave} /> : null}
        </View>
      ) : null}

      {v.sealed ? (
        <View style={{ marginTop: t.space[4], padding: t.space[6], borderRadius: t.radius.lg, backgroundColor: t.colors.accentTint, alignItems: 'center' }}>
          <View style={{ width: 56, height: 56, borderRadius: t.radius.full, backgroundColor: t.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: t.colors.surface, fontSize: t.text.xl, fontWeight: t.weight.bold }}>✓</Text>
          </View>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, marginTop: t.space[4] }}>
            Week sealed
          </Text>
          <Text style={{ color: t.colors.slate, fontSize: t.text.base, textAlign: 'center', marginTop: t.space[2], lineHeight: t.lineHeight(t.text.base) }}>{v.sealed.note}</Text>
          {v.sealed.thisWeek ? (
            <View style={{ marginTop: t.space[4] }}>
              <Button variant="outline" size="sm" label="See your week" onPress={onSeeWeek} />
            </View>
          ) : null}
        </View>
      ) : null}

      {v.empty ? (
        <View style={{ marginTop: t.space[7], padding: t.space[6], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline, alignItems: 'center', gap: t.space[3] }}>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, textAlign: 'center' }}>
            Nothing planned this week yet
          </Text>
          <Text style={{ color: t.colors.slate, fontSize: t.text.base, textAlign: 'center', lineHeight: t.lineHeight(t.text.base) }}>
            No sessions scheduled this week. Add one and that day gets a quest. The editor lets you pick any day.
          </Text>
          <Button variant="outline" size="sm" label={'+ ' + addLabel} onPress={() => onAdd('')} />
        </View>
      ) : null}
    </View>
  );
}

function ActionRow({ title, meta, onPress }: { title: string; meta: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title + ', ' + meta}
      onPress={onPress}
      style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingVertical: t.space[3], paddingHorizontal: t.space[4], minHeight: 48 }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{title}</Text>
        <Text style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: 2 }}>{meta}</Text>
      </View>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg }}>›</Text>
    </Pressable>
  );
}
