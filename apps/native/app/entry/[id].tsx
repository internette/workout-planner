import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RPE_WORDS, type MoodName } from '@moonshot/core/chronicle/afterFinish';
import { idOf, longDay, monDay } from '@moonshot/core/helpers';
import { WEB_URL } from '../../src/api';
import { usePlanContext } from '../../src/data/PlanContext';
import { Button } from '../../src/ui/Button';
import { Face, StarRating } from '../../src/ui/Mood';
import { SyncPill } from '../../src/ui/SyncPill';
import { useTheme } from '../../src/ui/theme';
import { Body, Micro } from '../../src/ui/Type';

// Reading a Chronicle entry, as the web's entry page has it (chronicle spec, rules 1, 7 and 12): the day and the
// workout, View workout, the mood, the effort with its stars, the notes, Edit (the writing page, changing it) and
// Delete entry, asking first. Deleting needs a connection.

export default function EntryPage() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { model, db, patchModel } = usePlanContext();
  const [problem, setProblem] = useState('');
  const en = model && id ? model.DIARY[id] : null;
  const at = model && id ? model.entries.find((e) => idOf(e.av) === id) : null;
  if (!model || !id) return null;
  if (!en) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas, padding: t.space[5] }}>
        <Back onPress={() => router.back()} />
        <Body tone="muted" style={{ marginTop: t.space[5] }}>This entry isn’t in your Chronicle any more.</Body>
      </SafeAreaView>
    );
  }
  const Y = new Date().getFullYear();
  const date = at ? new Date(at.iso + 'T12:00') : new Date(Y, en.m, en.d);
  const name = en.workout || (at ? at.av.name : '') || 'Workout';
  const colors: Record<MoodName, string> = { Happy: t.colors.accent, Neutral: t.colors.slate, Sad: t.colors.periwinkle, Mad: t.colors.danger };
  const viewWorkout = () => (at ? router.push({ pathname: at.av.ride ? '/ride/[id]' : '/workout/[id]', params: { id } }) : Linking.openURL(WEB_URL + '/calendar'));
  const remove = () =>
    Alert.alert('Delete this entry?', 'Your reflection for ' + monDay(date) + ' will be gone for good.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete entry',
        style: 'destructive',
        onPress: async () => {
          const { error } = await db.from('diary_entries').delete().eq('plan_entry_id', id);
          if (error) return setProblem('Your signal dropped before this could save. Try again in a moment.');
          patchModel((m) => {
            const DIARY = { ...m.DIARY };
            delete DIARY[id];
            return { ...m, DIARY };
          });
          router.back();
        },
      },
    ]);
  const card = { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4] } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }}>
        <SyncPill />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Back onPress={() => router.back()} />
          <Button variant="outline" size="sm" label="✎ Edit" a11y="Edit" onPress={() => router.push({ pathname: '/write/[id]', params: { id, mode: 'edit' } })} />
        </View>
        <Micro style={{ marginTop: t.space[4] }}>{longDay(date)}</Micro>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[1] }}>
          <Text accessibilityRole="header" style={{ flex: 1, color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold }}>
            {name}
          </Text>
          <Button variant="outline" size="sm" label="View workout ›" a11y="View workout" onPress={viewWorkout} />
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3], marginTop: t.space[6] }}>
          <View style={{ ...card, flexGrow: 1, flexBasis: 200, flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
            {en.mood ? (
              <View style={{ width: 44, height: 44, borderRadius: t.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors[en.mood] }}>
                <Face mood={en.mood} size={26} color={t.colors.canvas} />
              </View>
            ) : null}
            <View>
              <Micro style={{ color: t.colors.muted }}>Mood</Micro>
              <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{en.mood || 'Not picked'}</Text>
            </View>
          </View>
          <View style={{ ...card, flexGrow: 1, flexBasis: 200 }}>
            <Micro style={{ color: t.colors.muted }}>Effort</Micro>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[1] }}>
              <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{en.rpe ? RPE_WORDS[Math.max(1, Math.min(5, en.rpe)) - 1] : 'Not picked'}</Text>
              <StarRating value={en.rpe} readOnly />
            </View>
          </View>
        </View>
        <View style={{ ...card, marginTop: t.space[3] }}>
          <Body style={{ fontSize: t.text.lg, lineHeight: t.lineHeight(t.text.lg) }}>{en.note || 'No notes for this one.'}</Body>
        </View>

        {problem ? <Body tone="accent" style={{ marginTop: t.space[4] }}>{problem}</Body> : null}
        <View style={{ marginTop: t.space[7], borderTopWidth: 1, borderTopColor: t.colors.line, paddingTop: t.space[4], alignItems: 'flex-start' }}>
          <Pressable accessibilityRole="button" onPress={remove} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: t.colors.danger, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Delete entry</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Back({ onPress }: { onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center', paddingRight: t.space[3] }}>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ Back</Text>
    </Pressable>
  );
}
