import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isoOf } from '@moonshot/core/helpers';
import { equipmentKnown, newDraft, type NewDraft } from '@moonshot/core/editor/create';
import { musclesKnown } from '@moonshot/core/muscles';
import { copyNameFor, draftOfExercise, exerciseFromDraft, findExercise, nameClash, saveChoices, saveHint, savedText, type EditMode } from '@moonshot/core/spellbook/exerciseEdit';
import { saveExercise, updateInWorkout, upcomingOf } from '../src/data/edit';
import { usePlanContext } from '../src/data/PlanContext';
import { setAfterEdit } from '../src/workout/afterEdit';
import { ExerciseFields } from '../src/workout/ExerciseFields';
import { Button } from '../src/ui/Button';
import { Sheet, SwitchRow } from '../src/ui/Sheet';
import { SyncPill } from '../src/ui/SyncPill';
import { useTheme } from '../src/ui/theme';
import { Body } from '../src/ui/Type';

const OFFLINE = 'This needs a connection. Try again when you have signal.';

/**
 * The Spellbook's exercise editor, as the web's (spellbook spec, rules 6 and 9–12): New exercise (from + New on
 * Exercises), Edit (from an exercise's page), and a built-in's Copy, under a name of its own and saved only on Save.
 * Saving an edit asks how: Update “Name” (with "Also update upcoming sessions" when its workout has any) or Save as a
 * new exercise. It saves through the server, with the web's own data layer.
 */
export default function ExerciseEdit() {
  const t = useTheme();
  const router = useRouter();
  const { mode: modeParam, id } = useLocalSearchParams<{ mode: 'new' | 'edit' | 'copy'; id?: string }>();
  const { model, session, reload } = usePlanContext();
  const todayIso = isoOf(new Date());
  const found = useMemo(() => (model && id ? findExercise(model, id) : null), [model, id]);
  const mode: EditMode = modeParam === 'edit' && found ? { kind: 'edit', id: id!, workoutName: found.workout?.name ?? null } : modeParam === 'copy' ? { kind: 'copy' } : { kind: 'new' };
  const [d, setD] = useState<NewDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');
  const [ask, setAsk] = useState<{ count: number; choice: 'update' | 'new'; upcoming: boolean } | null>(null);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!model || (modeParam !== 'new' && !found)) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas, padding: t.space[5] }}>
        <Body tone="muted">{model ? 'This exercise isn’t in your Spellbook any more.' : 'Opening…'}</Body>
      </SafeAreaView>
    );
  }
  // The form as it opens: empty for New (3 × 10, 60 sec rest), else filled from the exercise.
  const draft: NewDraft =
    d ??
    (found && mode.kind !== 'new'
      ? draftOfExercise(found.ex, mode.kind === 'copy' ? copyNameFor(model, found.ex.name) : found.ex.name)
      : { ...newDraft(), ...(equipmentKnown(model) ? { equipment: [] } : {}) });
  const clash = nameClash(model, draft.name, mode);
  const problem = clash || saveHint(draft);
  const exercise = exerciseFromDraft(draft, musclesKnown(model));
  const say = (text: string) => {
    setHint(text);
    AccessibilityInfo.announceForAccessibility(text);
  };
  const done = async (text: string, openId: string | null) => {
    await reload();
    if (openId) setAfterEdit('exercise:' + openId, text);
    else setAfterEdit('spellbook', text);
    if (openId && mode.kind !== 'edit') router.replace({ pathname: '/exercise/[id]', params: { id: openId } });
    else router.back();
  };
  const saveNew = async () => {
    setBusy(true);
    const r = await saveExercise(session.idToken, null, exercise, todayIso);
    setBusy(false);
    if (!r) return say(OFFLINE);
    await done(mode.kind === 'copy' ? savedText.copy(r.name) : mode.kind === 'new' ? savedText.new(r.name) : savedText.edit(r.name), mode.kind === 'new' ? null : r.id);
  };
  const save = async () => {
    if (problem) return say(problem);
    if (mode.kind !== 'edit') return saveNew();
    // Nothing changed: nothing to ask about or save.
    if (JSON.stringify(draft) === JSON.stringify(draftOfExercise(found!.ex, found!.ex.name))) return router.back();
    setBusy(true);
    const count = found!.workout ? (await upcomingOf(session.idToken, found!.workout.id, todayIso))?.count : 0;
    setBusy(false);
    if (count == null) return say(OFFLINE);
    setAsk({ count, choice: 'update', upcoming: true });
  };
  const apply = async () => {
    if (!ask || !found) return;
    if (ask.choice === 'new') {
      setAsk(null);
      return saveNew();
    }
    setBusy(true);
    const ok = found.workout
      ? await updateInWorkout(session.idToken, found.workout.id, found.ex.id!, exercise, ask.upcoming, todayIso)
      : await saveExercise(session.idToken, found.ex.id!, exercise, todayIso);
    setBusy(false);
    setAsk(null);
    if (!ok) return say(OFFLINE);
    await done(savedText.edit(exercise.name), found.ex.id!);
  };
  const q = ask && found ? saveChoices({ exercise: found.ex.name, workoutName: found.workout?.name ?? null, copies: found.workout ? 0 : model.workouts.filter((w) => w.kind === 'lift' && w.exercises.some((n) => n.trim().toLowerCase() === found.ex.name.trim().toLowerCase())).length, count: ask.count }) : null;
  const heading = mode.kind === 'copy' ? 'Copy of ' + (found?.ex.name ?? 'exercise') : mode.kind === 'edit' ? 'Editing exercise' : 'New exercise';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <SyncPill />
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={() => router.back()} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: t.space[3] }}>
          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ Back</Text>
        </Pressable>
        <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, marginTop: t.space[2], marginBottom: t.space[4] }}>
          {heading}
        </Text>
        <ExerciseFields model={model} d={draft} setD={(x) => { setD(x); setHint(''); }} clash={clash} timeReady={!!model.holdReady} />
        {hint || (problem && !clash) ? <Body tone="muted" style={{ marginTop: t.space[4] }}>{hint || problem}</Body> : null}
        <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[5] }}>
          <Button variant="quiet" label="Cancel" onPress={() => router.back()} />
          <View style={{ flex: 1 }}>
            <Button label={mode.kind === 'copy' ? 'Save copy' : mode.kind === 'edit' ? 'Save changes' : 'Save to Spellbook'} busy={busy} disabled={!!problem} onPress={save} />
          </View>
        </View>
      </ScrollView>
      {/* Save's question: how an edit is saved. */}
      <Sheet open={!!q} onClose={() => setAsk(null)} title={q?.title ?? ''}>
        <View accessibilityRole="radiogroup" style={{ gap: t.space[2] }}>
          {q?.options.map((o) => {
            const on = ask?.choice === o.value;
            return (
              <Pressable
                key={o.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => ask && setAsk({ ...ask, choice: o.value })}
                style={{ padding: t.space[3], borderRadius: t.radius.md, borderWidth: on ? 2 : 1, borderColor: on ? t.colors.accent : t.colors.line, backgroundColor: t.colors.surface }}
              >
                <Body bold>{o.title}</Body>
                <Body tone="muted">{o.description}</Body>
                {o.value === 'update' && on && q.upcoming ? (
                  <SwitchRow label={q.upcoming} note="" value={!!ask?.upcoming} onChange={(v) => ask && setAsk({ ...ask, upcoming: v })} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[4] }}>
          <Button variant="quiet" label="Cancel" onPress={() => setAsk(null)} />
          <View style={{ flex: 1 }}>
            <Button label="Save" busy={busy} onPress={apply} />
          </View>
        </View>
      </Sheet>
    </SafeAreaView>
  );
}
