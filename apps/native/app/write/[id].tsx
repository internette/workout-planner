import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, AccessibilityInfo, KeyboardAvoidingView, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { idOf, longDay } from '@moonshot/core/helpers';
import { entryHint, type MoodName } from '@moonshot/core/chronicle/afterFinish';
import { diarySave } from '@moonshot/core/plan/sessionSaves';
import { usePlanContext } from '../../src/data/PlanContext';
import { sendSave } from '../../src/data/sessions';
import { Button } from '../../src/ui/Button';
import { MoodRating, StarRating } from '../../src/ui/Mood';
import { useTheme } from '../../src/ui/theme';
import { Body, Micro } from '../../src/ui/Type';

// The Chronicle's writing page straight after Finish (chronicle spec, rules 2 and 6): what was done above "How did that
// feel?", the mood, how hard it felt, notes, Save entry and Skip for now. Both go on to Workout sealed.

const SIGNAL = 'Your signal dropped before this could save. Try again in a moment.';

export default function Write() {
  const t = useTheme();
  const router = useRouter();
  const { id, line } = useLocalSearchParams<{ id: string; line?: string }>();
  const { model, db, patchModel } = usePlanContext();
  const [mood, setMood] = useState<MoodName | null>(null);
  const [rpe, setRpe] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const at = model && id ? model.entries.find((e) => idOf(e.av) === id) : null;
  if (!at || !id) return null;
  const [y, m, d] = at.iso.split('-').map(Number);
  const hint = entryHint(mood, rpe);
  const sealed = (wrote: boolean) => router.replace({ pathname: '/sealed/[id]', params: { id, line: line || '', wrote: wrote ? '1' : '', mood: mood || '', rpe: String(rpe || '') } });
  const dirty = !!mood || !!rpe || !!note.trim();

  const save = async () => {
    if (hint) return AccessibilityInfo.announceForAccessibility(hint);
    setBusy(true);
    try {
      await sendSave(db, diarySave(id, { mood, rpe: rpe || null, note }));
      patchModel((mm) => ({ ...mm, DIARY: { ...mm.DIARY, [id]: { m: m - 1, d, mood: mood as any, rpe, note, workout: at.av.name } } }));
      sealed(true);
    } catch {
      setError(SIGNAL);
    } finally {
      setBusy(false);
    }
  };
  // Skip for now with something written asks first (rule 8).
  const skip = () =>
    dirty
      ? Alert.alert('Discard your changes?', 'This entry isn’t saved yet. Leaving now throws it away.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard changes', style: 'destructive', onPress: () => sealed(false) },
        ])
      : sealed(false);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', marginTop: t.space[5] }}>
            {line ? <Micro style={{ marginBottom: t.space[2], textAlign: 'center' }}>{line}</Micro> : null}
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, textAlign: 'center' }}>
              How did that feel? <Text style={{ color: t.colors.periwinkle }}>✦</Text>
            </Text>
            <Text style={{ marginTop: t.space[2], fontSize: t.text.lg, fontWeight: t.weight.medium, color: t.colors.muted, textAlign: 'center' }}>
              <Text style={{ color: t.colors.ink, fontWeight: t.weight.semibold }}>{at.av.name}</Text>
              {' · ' + longDay(new Date(y, m - 1, d))}
            </Text>
          </View>
          <View style={{ marginTop: t.space[7] }}>
            <MoodRating value={mood} onChange={setMood} />
          </View>
          <Body tone="slate" bold style={{ marginTop: t.space[7], fontSize: t.text.lg }}>How hard did it feel?</Body>
          <View style={{ marginTop: t.space[2] }}>
            <StarRating value={rpe} onChange={setRpe} />
          </View>
          <Body tone="slate" bold style={{ marginTop: t.space[7], marginBottom: t.space[3], fontSize: t.text.lg }}>Notes (optional)</Body>
          <TextInput
            accessibilityLabel="Notes"
            multiline
            numberOfLines={5}
            value={note}
            onChangeText={setNote}
            placeholder="Energy, soreness, what worked, what didn't…"
            placeholderTextColor={t.colors.muted}
            style={{ minHeight: 120, textAlignVertical: 'top', borderWidth: 1, borderColor: t.colors.outline, borderRadius: t.radius.md, padding: t.space[3], color: t.colors.ink, fontSize: t.text.lg, backgroundColor: t.colors.surface }}
          />
          {hint ? <Body tone="muted" style={{ marginTop: t.space[5], textAlign: 'center' }}>{hint}</Body> : null}
          {error ? <Body tone="accent" style={{ marginTop: t.space[3], textAlign: 'center' }}>{error}</Body> : null}
          <View style={{ marginTop: hint ? t.space[2] : t.space[5], gap: t.space[2] }}>
            <Button label="Save entry" onPress={save} busy={busy} disabled={busy} />
            <Button variant="quiet" label="Skip for now" onPress={skip} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
