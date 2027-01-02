import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, BackHandler, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isoOf, minText, toMinutes } from '@moonshot/core/helpers';
import { countProblem } from '@moonshot/core/editor/list';
import { changesWorkout, editOf, nameTaken } from '@moonshot/core/editor/save';
import type { WorkoutKind } from '@moonshot/core/editor/save';
import { kindOf, liftTypeChoices, rideTypeChip, rideTypeChoices, typeChip, WARMUP_NOTE } from '@moonshot/core/editor/kind';
import { rideEdit } from '@moonshot/core/editor/ride';
import { iconEdit, shownIcon } from '@moonshot/core/editor/icon';
import { DEFAULT_ZONE } from '@moonshot/core/planDraft';
import { programOfWorkout } from '@moonshot/core/programs';
import {
  WORKOUT_SAVE_TITLE,
  workoutCopyName,
  workoutCopyNameError,
  workoutEditEyebrow,
  workoutSaveBody,
  workoutSavedText,
  workoutSaveOptions,
  workoutUpcomingLabel,
} from '@moonshot/core/spellbook/workoutSave';
import type { Exercise } from '@moonshot/core/types';
import { usePlanContext } from '../src/data/PlanContext';
import { saveWorkout, upcomingOf } from '../src/data/edit';
import { setAfterEdit } from '../src/workout/afterEdit';
import { Button } from '../src/ui/Button';
import { Sheet, SwitchRow } from '../src/ui/Sheet';
import { SyncPill } from '../src/ui/SyncPill';
import { useTheme } from '../src/ui/theme';
import { Body, Micro } from '../src/ui/Type';
import { ExerciseEditor } from '../src/workout/ExerciseEditor';
import { IconPicker } from '../src/ui/WorkoutIcon';
import { RidePlanCard } from '../src/workout/RideFields';
import { takeAddTo } from '../src/workout/addTo';
import { Notice } from '../src/spellbook/Page';

// Edit for a saved workout, opened from its Spellbook page or from a program (workout editor spec, rule 32; programs
// spec, rule 9), as the web's editor has it for a saved workout: no date, ticks, repeat, copy or delete. Its name,
// icon, kind and warm-up, each exercise with its pencil, + Add exercise and notes, or a ride's plan. Save asks
// Update this workout (with "Also update upcoming sessions" when there are any) or Save as a new workout (named for
// you, and the name can change). It needs a connection, as on the web. Then back to where it was opened, saying so.

type Figures = { dist: string | null; elev: string | null; hrs: string | null; mins: string | null; zone: string | null; run: boolean | null };
const NO_RIDE: Figures = { dist: null, elev: null, hrs: null, mins: null, zone: null, run: null };
const OFFLINE = 'This needs a connection. Try again when you have signal.';

export default function TemplateEdit() {
  const t = useTheme();
  const router = useRouter();
  // `from`: the page it was opened from, which gets the notice once saved: the workout's page (default), a
  // program's page, or the program editor.
  const { id, from } = useLocalSearchParams<{ id: string; from?: 'program' | 'programEdit' }>();
  const { model, session, sync, reload } = usePlanContext();
  const w = model && id ? model.workouts.find((x) => x.id === id) || null : null;
  const saved = useMemo(() => (model && w ? model.EX[w.name] || [] : []), [model, w]);
  const todayIso = isoOf(new Date());

  const [list, setList] = useState<Exercise[] | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [kind, setKind] = useState<WorkoutKind | null>(null);
  const [warmup, setWarmup] = useState<boolean | null>(null);
  const [retype, setRetype] = useState(false);
  const [icon, setIcon] = useState<string | null>(null);
  const [iconColor, setIconColor] = useState<string | null>(null);
  const [iconsOpen, setIconsOpen] = useState(false);
  const [ride, setRide] = useState<Figures>(NO_RIDE);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');
  // From an exercise's + Add (phone-app rule 58): "“Face Pull” added to “Pull Day”. Save to keep it."
  const [added, setAdded] = useState('');
  const [leaving, setLeaving] = useState(false);
  // Save's question: the choice, the switch for upcoming sessions (with their count), and the new workout's name.
  const [ask, setAsk] = useState<{ choice: 'update' | 'new'; count: number; upcoming: boolean; copyName: string } | null>(null);

  useEffect(() => {
    if (w && list === null) {
      // Opened from an exercise's + Add: the exercise goes in at the end, not saved until Save.
      const add = takeAddTo(w.id);
      setList(add ? saved.concat(add.items) : saved);
      if (add) {
        setAdded(add.notice);
        AccessibilityInfo.announceForAccessibility(add.notice);
      }
      setName(w.name);
      setNotes(w.notes || '');
    }
  }, [w]); // eslint-disable-line react-hooks/exhaustive-deps

  const savedRide = w?.ride || null;
  const rideRun = ride.run ?? !!savedRide?.run;
  // A saved workout keeps a ride's length in minutes; Edit shows it as hours and minutes.
  const savedHrs = w && savedRide && w.minutes ? String(Math.floor(w.minutes / 60) || '') : '';
  const savedMins = w && savedRide && w.minutes ? String(w.minutes % 60 || '') : '';
  const planNow = {
    dist: ride.dist ?? savedRide?.dist ?? '',
    elev: ride.elev ?? savedRide?.elev ?? '',
    hrs: ride.hrs ?? savedHrs,
    mins: ride.mins ?? savedMins,
    zone: ride.zone ?? savedRide?.zone ?? DEFAULT_ZONE,
  };
  const edit = useMemo(() => {
    if (!model || !w || !list) return null;
    const base = editOf({
      entryId: '',
      workoutId: w.id,
      before: saved,
      now: list,
      minutes: w.minutes || 40,
      quick: !!w.warmup || !!w.stretch || !!w.yoga,
      name: { was: w.name, now: name || '' },
      notes: { was: w.notes || '', now: notes || '' },
      kind: {
        saved: { kind: kindOf(w), warmup: !!w.warmup },
        now: { kind: kind ?? kindOf(w), warmup: warmup ?? !!w.warmup },
        ready: { warmup: !!model.warmupReady, stretch: !!model.stretchReady, yoga: !!model.yogaReady },
      },
    });
    const rides = savedRide
      ? rideEdit({
          saved: { dist: '', elev: '', hrs: '', mins: '', zone: savedRide.zone || '' },
          plan: { ...planNow, zone: ride.zone ?? '' },
          run: rideRun,
          planEdited: [ride.dist, ride.elev, ride.hrs, ride.mins, ride.zone, ride.run].some((x) => x !== null),
          actual: { dist: '', elev: '', hrs: '', mins: '' },
          actualEdited: false,
          runReady: !!model.runReady,
        }).ride
      : null;
    return { ...base, ...iconEdit({ picked: icon, pickedColor: iconColor, saved: w.icon ?? null, savedColor: w.iconColor ?? null }), ride: rides, actual: null };
  }, [model, w, list, saved, name, notes, kind, warmup, icon, iconColor, ride]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = !!edit && changesWorkout(edit);

  const leave = () => (dirty ? setLeaving(true) : router.back());
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => sub.remove();
  });

  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!id) return <Redirect href="/spellbook" />;
  if (!model || !w || !list || !edit) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas, padding: t.space[5] }}>
        <Body tone="muted">{model ? 'This workout isn’t in your Spellbook any more.' : 'Opening your workout…'}</Body>
      </SafeAreaView>
    );
  }

  const say = (text: string) => text && AccessibilityInfo.announceForAccessibility(text);
  const nameError = nameTaken(model.workouts, name || '', w.name, w.id);
  const inProgram = programOfWorkout(model, w.id);
  const chip = savedRide ? rideTypeChip(rideRun) : typeChip(kind ?? kindOf(w));
  const planMin = toMinutes(planNow.hrs, planNow.mins);
  const sessions = model.entries.filter((x) => x.av.name === w.name).length;

  const save = async () => {
    const problem = nameError || (!(name || '').trim() ? 'Name this workout to save it.' : '') || (!list.length && !savedRide ? 'Add at least one exercise to save it.' : '') || countProblem(list);
    if (problem) {
      setHint(problem);
      say(problem);
      return;
    }
    setHint('');
    if (!changesWorkout(edit)) return router.back();
    // Asked every time, so Save as a new workout is always there; the switch shows only with upcoming sessions.
    setBusy(true);
    const r = await upcomingOf(session.idToken, w.id, todayIso);
    setBusy(false);
    if (!r) {
      setHint(OFFLINE);
      say(OFFLINE);
      return;
    }
    setAsk({ choice: 'update', count: r.count, upcoming: true, copyName: workoutCopyName(edit.name || '', w.name, model.workouts) });
  };
  const copyError = ask && ask.choice === 'new' ? workoutCopyNameError(ask.copyName, model.workouts) : '';
  const apply = async () => {
    if (!ask || copyError || busy) return;
    const isNew = ask.choice === 'new';
    const copyName = ask.copyName.trim();
    setBusy(true);
    setHint('');
    const r = await saveWorkout(session.idToken, isNew ? { ...edit, name: copyName } : edit, ask.choice, ask.upcoming, todayIso);
    if (r) await reload();
    setBusy(false);
    if (!r) return setHint(OFFLINE);
    setAsk(null);
    const text = workoutSavedText(r.created ? copyName : edit.name || w.name, r.created, !!inProgram);
    // A new workout from its page opens in the original's place; anything else goes back to where Edit was opened.
    if (r.created && !inProgram && !from) {
      setAfterEdit('template:' + r.workoutId, text);
      router.replace({ pathname: '/template/[id]', params: { id: r.workoutId } });
      return;
    }
    setAfterEdit(from && inProgram ? from + ':' + inProgram.program.id : 'template:' + w.id, text);
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <SyncPill />
        <Pressable accessibilityRole="button" accessibilityLabel={'Back to ' + w.name} onPress={leave} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: t.space[3] }}>
          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ {w.name}</Text>
        </Pressable>
        <Notice text={added} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3], marginTop: t.space[5] }}>
          <IconPicker
            icon={shownIcon(icon, w.icon, savedRide ? { run: rideRun } : null)}
            color={iconColor ?? w.iconColor}
            open={iconsOpen}
            onToggle={() => setIconsOpen(!iconsOpen)}
            onPick={(k) => {
              setIcon(k);
              setIconsOpen(false);
            }}
            onColor={setIconColor}
            label="Choose workout icon"
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Micro>{workoutEditEyebrow(model, w.id)}</Micro>
            <TextInput
              accessibilityLabel="Workout name"
              value={name || ''}
              onChangeText={setName}
              placeholder="Name this workout"
              placeholderTextColor={t.colors.muted}
              style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, minHeight: 48, borderBottomWidth: 1, borderBottomColor: nameError ? t.colors.danger : t.colors.line, marginTop: t.space[1] }}
            />
            {nameError ? <Text style={{ color: t.colors.danger, fontSize: t.text.sm, marginTop: t.space[1] }}>{nameError}</Text> : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 48, marginTop: t.space[4], borderBottomWidth: 1, borderBottomColor: t.colors.line }}>
          {savedRide ? planMin ? <Body tone="muted">{minText(planMin)}</Body> : null : edit.durationMinutes || w.time ? <Body tone="muted">{'~' + (edit.durationMinutes || w.minutes) + ' min'}</Body> : null}
          {(savedRide ? model.runReady : model.stretchReady || model.yogaReady) ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Type: ' + chip.label + '. Change it'}
              onPress={() => setRetype(true)}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3], marginLeft: 'auto', borderRadius: t.radius.full, borderWidth: 1, borderColor: t.colors.line }}
            >
              <Body tone="slate">{chip.label}</Body>
            </Pressable>
          ) : null}
        </View>

        {model.warmupReady && !savedRide ? (
          <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, paddingHorizontal: t.space[4], paddingBottom: t.space[3], marginTop: t.space[4] }}>
            <SwitchRow label="Warm-up" note={WARMUP_NOTE} value={warmup ?? !!w.warmup} onChange={setWarmup} />
          </View>
        ) : null}

        {savedRide ? (
          <RidePlanCard
            word={rideRun ? 'run' : 'ride'}
            v={planNow}
            zone={planNow.zone}
            onChange={(f) => setRide({ ...ride, dist: f.dist, elev: f.elev, hrs: f.hrs, mins: f.mins })}
            onZone={(z) => setRide({ ...ride, zone: z })}
          />
        ) : (
          <ExerciseEditor
            model={model}
            list={list}
            onList={setList}
            isNew={(e) => !e.id || !saved.some((x) => x.id === e.id)}
            entryId={null}
            workoutName={name ?? ''}
            todayIso={todayIso}
            online={!(sync.pill && sync.pill.tone === 'offline')}
            idToken={session.idToken}
          />
        )}

        <Micro style={{ marginTop: t.space[6] }}>Workout notes</Micro>
        <TextInput
          accessibilityLabel="Workout notes"
          value={notes || ''}
          onChangeText={setNotes}
          multiline
          placeholder="Cues, targets, anything to remember…"
          placeholderTextColor={t.colors.muted}
          style={{ color: t.colors.ink, fontSize: t.text.base, minHeight: 88, textAlignVertical: 'top', backgroundColor: t.colors.surface, borderColor: t.colors.line, borderWidth: 1, borderRadius: t.radius.md, padding: t.space[3], marginTop: t.space[2] }}
        />

        {hint && !ask ? <Body tone="muted" style={{ marginTop: t.space[5] }}>{hint}</Body> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
          <Button variant="quiet" label="Cancel" onPress={leave} />
          <View style={{ flex: 1 }}>
            <Button label={busy && !ask ? 'Saving…' : 'Save changes'} busy={busy && !ask} onPress={() => void save()} />
          </View>
        </View>
      </ScrollView>

      <Sheet open={retype} onClose={() => setRetype(false)} title="What kind of workout?">
        {(savedRide ? rideTypeChoices : liftTypeChoices)({ stretch: !!model.stretchReady, yoga: !!model.yogaReady, run: !!model.runReady }).map((c) => {
          const on = savedRide ? c.value === (rideRun ? 'run' : 'cycle') : c.kind !== null && c.kind === (kind ?? kindOf(w));
          return (
            <Pressable
              key={c.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: !c.can }}
              disabled={!c.can}
              onPress={() => {
                if (savedRide) setRide({ ...ride, run: c.value === 'run' });
                else if (c.kind) setKind(c.kind);
                setRetype(false);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 44, padding: t.space[3], marginTop: t.space[2], borderRadius: t.radius.md, borderWidth: on ? 2 : 1, borderColor: on ? t.colors.accent : t.colors.line, opacity: c.can ? 1 : 0.55 }}
            >
              <View style={{ flex: 1 }}>
                <Body bold>{c.title}</Body>
                <Body tone="muted" style={{ fontSize: t.text.sm }}>
                  {c.note}
                </Body>
              </View>
            </Pressable>
          );
        })}
      </Sheet>

      <Sheet open={!!ask} onClose={() => setAsk(null)} title={WORKOUT_SAVE_TITLE}>
        {ask ? (
          <View>
            <Body tone="slate" style={{ marginTop: t.space[2] }}>{workoutSaveBody(w.name)}</Body>
            <View accessibilityRole="radiogroup" accessibilityLabel="How to save your changes" style={{ gap: t.space[3], marginTop: t.space[4] }}>
              {workoutSaveOptions(w.name, sessions).map((o) => {
                const on = ask.choice === o.value;
                return (
                  <View key={o.value} style={{ borderRadius: t.radius.md, borderWidth: on ? 2 : 1, borderColor: on ? t.colors.accent : t.colors.line }}>
                    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setAsk({ ...ask, choice: o.value })} style={{ minHeight: 44, padding: t.space[3] }}>
                      <Body bold>{o.title}</Body>
                      <Body tone="muted" style={{ marginTop: t.space[1] }}>{o.description}</Body>
                    </Pressable>
                    {on && o.value === 'update' && ask.count > 0 ? (
                      <View style={{ paddingHorizontal: t.space[3], paddingBottom: t.space[2] }}>
                        <SwitchRow label={workoutUpcomingLabel(ask.count)} note="" value={ask.upcoming} onChange={(v) => setAsk({ ...ask, upcoming: v })} />
                      </View>
                    ) : null}
                    {on && o.value === 'new' ? (
                      <View style={{ paddingHorizontal: t.space[3], paddingBottom: t.space[3] }}>
                        <TextInput
                          accessibilityLabel="New workout name"
                          value={ask.copyName}
                          onChangeText={(v) => setAsk({ ...ask, copyName: v })}
                          placeholder="Name the new workout"
                          placeholderTextColor={t.colors.muted}
                          style={{ color: t.colors.ink, fontSize: t.text.base, minHeight: 48, backgroundColor: t.colors.surface, borderColor: copyError ? t.colors.danger : t.colors.line, borderWidth: 1, borderRadius: t.radius.md, paddingHorizontal: t.space[3] }}
                        />
                        {copyError ? <Text style={{ color: t.colors.danger, fontSize: t.text.sm, marginTop: t.space[1] }}>{copyError}</Text> : null}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
            {hint ? <Body tone="muted" style={{ marginTop: t.space[3] }}>{hint}</Body> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
              <Button variant="quiet" label="Cancel" onPress={() => setAsk(null)} />
              <View style={{ flex: 1 }}>
                <Button label="Save" busy={busy} disabled={!!copyError} onPress={() => void apply()} />
              </View>
            </View>
          </View>
        ) : null}
      </Sheet>

      {/* Cancel is the same as Back: it asks first if anything would be lost. Closing it means stay. */}
      <Sheet open={leaving} onClose={() => setLeaving(false)} title="Keep your changes?">
        <Body tone="slate" style={{ marginTop: t.space[2] }}>{"You've edited this workout. Save what you changed, or leave it as it was."}</Body>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
          <Button
            variant="quiet"
            tone="danger"
            label="Discard changes"
            onPress={() => {
              setLeaving(false);
              router.back();
            }}
          />
          <View style={{ flex: 1 }}>
            <Button
              label="Save changes"
              onPress={() => {
                setLeaving(false);
                void save();
              }}
            />
          </View>
        </View>
      </Sheet>
    </SafeAreaView>
  );
}
