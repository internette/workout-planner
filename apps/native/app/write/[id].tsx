import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, AccessibilityInfo, BackHandler, KeyboardAvoidingView, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { idOf, isoOf, longDay } from '@moonshot/core/helpers';
import { entryHint, type MoodName } from '@moonshot/core/chronicle/afterFinish';
import { isDone } from '@moonshot/core/streak/now';
import { usePlanContext } from '../../src/data/PlanContext';
import { inTime } from '../../src/data/sync';
import { Button } from '../../src/ui/Button';
import { MoodRating, StarRating } from '../../src/ui/Mood';
import { useTheme } from '../../src/ui/theme';
import { Body, Micro } from '../../src/ui/Type';
import { SyncPill } from '../../src/ui/SyncPill';

// The Chronicle's writing page (chronicle spec, rules 2–8). Straight after Finish (rule 6): what was done above "How did
// that feel?", Save entry and Skip for now, both going on to Workout sealed. From a workout (`mode` new): Save entry goes
// to "Written into your Chronicle", and a workout not marked done can be marked done too (rule 4). Changing an entry
// (`mode` edit): "Changing your entry", Save changes, and back to reading it (rule 7). Leaving with something unsaved
// asks first (rule 8).


export default function Write() {
  const t = useTheme();
  const router = useRouter();
  const { id, line, mode } = useLocalSearchParams<{ id: string; line?: string; mode?: 'edit' | 'new' }>();
  const { model, queue, save: saveTicks, patchModel } = usePlanContext();
  const had = model && id && mode === 'edit' ? model.DIARY[id] : null;
  const [mood, setMood] = useState<MoodName | null>(had ? (had.mood as MoodName | null) : null);
  const [rpe, setRpe] = useState(had ? had.rpe : 0);
  const [note, setNote] = useState(had ? had.note || '' : '');
  const [markDone, setMarkDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const at = model && id ? model.entries.find((e) => idOf(e.av) === id) : null;
  const dirtyRef = useRef(false);
  // Android's back with something unsaved asks first too (rule 8).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!dirtyRef.current) return false;
      leaveRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);
  const leaveRef = useRef<() => void>(() => {});
  if (!at || !id || !model) return null;
  const fromFinish = mode !== 'edit' && mode !== 'new';
  const todayIso = isoOf(new Date());
  // Writing about a workout not marked done offers to mark it done too, off to start (rule 4). Not straight after Finish.
  // A ride or run is marked done as it is; a lift has every exercise ticked.
  const offerDone = mode === 'new' && !isDone(model, at.av) && at.iso <= todayIso;
  const list = model.EXV[at.av.exKey] || [];
  const ticked = list.filter((e) => (model.done[id] || []).includes(e.name)).length;
  const doneLabel = at.av.ride
    ? at.av.ride.run
      ? 'Mark this run done'
      : 'Mark this ride done'
    : ticked > 0
      ? 'Mark all ' + list.length + ' exercises done (' + ticked + ' ticked so far)'
      : 'Mark this workout done';
  const [y, m, d] = at.iso.split('-').map(Number);
  const hint = entryHint(mood, rpe);
  const sealed = (wrote: boolean) => router.replace({ pathname: '/sealed/[id]', params: { id, line: line || '', wrote: wrote ? '1' : '', mood: mood || '', rpe: String(rpe || '') } });
  const dirty = had ? mood !== had.mood || rpe !== had.rpe || note !== (had.note || '') : !!mood || !!rpe || !!note.trim();
  dirtyRef.current = dirty;
  // Leaving: changing an entry goes back to reading it; a new one, back where it was started.
  const leave = () =>
    dirty
      ? Alert.alert('Discard your changes?', had ? 'You’ve changed this entry. Leaving now throws those changes away.' : 'This entry isn’t saved yet. Leaving now throws it away.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard changes', style: 'destructive', onPress: () => (fromFinish ? sealed(false) : router.back()) },
        ])
      : fromFinish
        ? sealed(false)
        : router.back();
  leaveRef.current = leave;

  const save = async () => {
    if (hint) return AccessibilityInfo.announceForAccessibility(hint);
    setBusy(true);
    // Kept on the phone first and sent from there (phone-app rule 26).
    const done = offerDone && markDone;
    // Marking a lift done ticks every exercise, saved like any tick; a ride or run is marked done before its entry.
    const ride = done && !!at.av.ride;
    if (done && !ride) saveTicks(id, { names: list.map((e) => e.name), completed: true });
    const out = await inTime(queue(id, { ...(ride ? { rideDone: true } : {}), diary: { mood, rpe: rpe || null, note } }));
    setBusy(false);
    if (out === 'refused') return;
    const entryM = had ? had.m : at.m;
    const entryD = had ? had.d : at.d;
    patchModel((mm) => ({
      ...mm,
      ...(ride ? { rideDone: { ...mm.rideDone, [id]: true } } : {}),
      DIARY: { ...mm.DIARY, [id]: { m: entryM, d: entryD, mood: mood as any, rpe, note, workout: at.av.name } },
    }));
    dirtyRef.current = false;
    if (fromFinish) return sealed(true);
    // Changed: back to reading it. New from a workout: "Written into your Chronicle".
    if (had) return router.back();
    router.replace({ pathname: '/sealed/[id]', params: { id, chronicle: '1', wrote: '1', mood: mood || '', rpe: String(rpe || ''), marked: done ? '1' : '' } });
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
          <SyncPill />
          <View style={{ alignItems: 'center', marginTop: t.space[5] }}>
            {had ? <Micro style={{ marginBottom: t.space[2], textAlign: 'center' }}>Changing your entry</Micro> : line ? <Micro style={{ marginBottom: t.space[2], textAlign: 'center' }}>{line}</Micro> : null}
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
          {offerDone ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[5], minHeight: 48 }}>
              <Body style={{ flex: 1 }}>{doneLabel}</Body>
              <Switch accessibilityLabel={doneLabel} value={markDone} onValueChange={setMarkDone} trackColor={{ true: t.colors.accent, false: t.colors.outline }} thumbColor={t.colors.surface} />
            </View>
          ) : null}
          {hint ? <Body tone="muted" style={{ marginTop: t.space[5], textAlign: 'center' }}>{hint}</Body> : null}
          <View style={{ marginTop: hint ? t.space[2] : t.space[5], gap: t.space[2] }}>
            <Button label={had ? 'Save changes' : 'Save entry'} onPress={save} busy={busy} disabled={busy} />
            {fromFinish ? <Button variant="quiet" label="Skip for now" onPress={skip} /> : <Button variant="quiet" label="Cancel" onPress={leave} />}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
