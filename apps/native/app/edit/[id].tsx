import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { idOf, isoOf, minText, toMinutes } from '@moonshot/core/helpers';
import { canTick, ticksToSave, toggleTick } from '@moonshot/core/editor/ticks';
import { canRepeat, repeatSaved, seriesNote, sessionRepeat } from '@moonshot/core/editor/repeat';
import { DOW3 } from '@moonshot/core/constants';
import { REPEAT_WEEKS, toggleDay as toggleWeekday } from '@moonshot/core/schedule';
import { SegmentedControl } from '../../src/ui/SegmentedControl';
import { countProblem } from '@moonshot/core/editor/list';
import { changesWorkout, editOf, nameTaken, otherThanWeight, planQuestion, sessionQuestion, weightChanges, type SaveQuestion } from '@moonshot/core/editor/save';
import { withLive } from '@moonshot/core/session/sheet';
import type { Exercise } from '@moonshot/core/types';
import { usePlanContext } from '../../src/data/PlanContext';
import { planScope, saveEdit, sessionScope } from '../../src/data/edit';
import { REFUSED } from '../../src/data/sync';
import { setAfterEdit } from '../../src/workout/afterEdit';
import { forgetDraft, keepDraft, takeDraft } from '../../src/workout/editDraft';
import { deleteQuestion, removedNotice } from '@moonshot/core/editor/deleteSession';
import { DRAFT_BACK } from '@moonshot/core/editor/keepDraft';
import { editWaiting, PHONE_SAVED, UNSYNCED } from '@moonshot/core/editor/onPhone';
import { Button } from '../../src/ui/Button';
import { DateField } from '../../src/ui/DateField';
import { Sheet, SwitchRow } from '../../src/ui/Sheet';
import { kindOf, liftTypeChoices, rideTypeChip, rideTypeChoices, typeChip, WARMUP_NOTE } from '@moonshot/core/editor/kind';
import { rideEdit, rideLockNote, ridePlanOpen } from '@moonshot/core/editor/ride';
import { DEFAULT_ZONE } from '@moonshot/core/planDraft';
import type { RideDraft } from '@moonshot/core/editor/keepDraft';
import { RideActualCard, RidePlanCard, RidePlanFixed } from '../../src/workout/RideFields';
import { COPY_NOTE, copiedText, copyDays, copySaveLabel, copyWeek, toggleDay } from '@moonshot/core/editor/copy';
import { copyAskVals } from '@moonshot/core/lastAsk';
import { sessionOffers } from '@moonshot/core/lastNumbers';
import { shortDay } from '@moonshot/core/helpers';
import type { WorkoutKind } from '@moonshot/core/editor/save';
import { SyncPill } from '../../src/ui/SyncPill';
import { useTheme } from '../../src/ui/theme';
import { Body, Micro } from '../../src/ui/Type';
import { ExerciseEditor } from '../../src/workout/ExerciseEditor';
import { IconPicker } from '../../src/ui/WorkoutIcon';
import { iconEdit, shownIcon } from '@moonshot/core/editor/icon';

// Edit for a workout on the calendar, as the web's editor (workout editor spec): its name, its date, each exercise
// with its pencil (the exercise's sheet), moving them, taking one out with Undo, Add exercise from the Spellbook, and
// notes; then Save, which asks how far a change to the workout goes (rules 30–33): Only this workout or This one and
// the saved workout, or This workout and later ones in a program. Each is kept on the phone first and shown at once,
// then sent (rules 35–38), as the web does; copying to other days saves through the server and needs a connection.
// Ticks are part of the edit until Save (rule 41). Delete this session asks first, then needs a connection (rule 34).
// Repeat weekly saves through the server, so it needs a connection (rule 39). The workout's icon and color are picked
// on the tile beside its name. A ride or run/walk has its plan (while open) or what was ridden instead of exercises
// (rules 42–45; phone-app spec, rule 49).

const NO_RIDE: RideDraft = { dist: null, elev: null, hrs: null, mins: null, zone: null, run: null, aDist: null, aElev: null, aHrs: null, aMins: null };
const WEEKS = [...REPEAT_WEEKS].reverse().map(String);
const SIGNAL = 'Your signal dropped before this could save. Try again in a moment.';

export default function Edit() {
  const t = useTheme();
  const router = useRouter();
  const { id, pick } = useLocalSearchParams<{ id: string; pick?: string }>();
  const { model, db, session, sync, liveOf, setLive, reload, save: saveTicks, saveEdit: keepEdit, hasWaitingList } = usePlanContext();
  const at = model && id ? model.entries.find((e) => idOf(e.av) === id) : null;
  const av = at ? at.av : null;
  const saved = useMemo(() => (model && av ? model.EXV[av.exKey] || [] : []), [model, av]);
  const s = id ? liveOf(id) : null;
  // Edit starts from today's changes made in the exercise's sheet, so they're saved with it.
  const start = useMemo(() => (s ? withLive(saved, s) : saved), [saved, s]);
  const todayIso = isoOf(new Date());

  const [list, setList] = useState<Exercise[] | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ q: SaveQuestion; choice: 'new' | 'update'; run: (mode: 'new' | 'update') => Promise<void> } | null>(null);
  const [leaving, setLeaving] = useState(false);
  // Exercises ticked off here (rule 41): part of the edit until Save; null until a tick is touched.
  const [ticked, setTicked] = useState<string[] | null>(null);
  // Repeat weekly (rules 21, 23 and 30): the switch, the weekdays and the weeks. Needs a connection (rule 39).
  const [repeat, setRepeat] = useState(false);
  const [repeatPicked, setRepeatPicked] = useState<number[] | null>(null);
  const [repeatWeeks, setRepeatWeeks] = useState<number | undefined>(undefined);
  const repeats = useMemo(
    () =>
      model && av && at && canRepeat(av)
        ? sessionRepeat({
            start: new Date(Number(at.iso.slice(0, 4)), Number(at.iso.slice(5, 7)) - 1, Number(at.iso.slice(8, 10))),
            picked: repeatPicked,
            weeks: repeatWeeks,
            name: av.name,
            today: new Date(),
            repeatDaysReady: !!model.repeatDaysReady,
            has: (d, n) => model.entries.some((x) => x.iso === isoOf(d) && x.av.name === n),
          })
        : null,
    [model, av, at, repeatPicked, repeatWeeks],
  );
  // Delete this session (rule 34): asks first, then needs a connection.
  const [deleting, setDeleting] = useState(false);
  const [deleteHint, setDeleteHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');
  // Its kind and whether it's a warm-up (rules 2–3): drafts until Save. The type chip opens "What kind of workout?".
  const [kind, setKind] = useState<WorkoutKind | null>(null);
  const [warmup, setWarmup] = useState<boolean | null>(null);
  const [retype, setRetype] = useState(false);
  // Copy to other days (rule 24): the switch, the days picked, the week shown, and "Copy with what you did?" on Save.
  const [copyOn, setCopyOn] = useState(false);
  const [copyPicked, setCopyPicked] = useState<string[]>([]);
  const [copyWeekAt, setCopyWeekAt] = useState(0);
  const [copyAsk, setCopyAsk] = useState<{ more: boolean } | null>(null);
  const copyNow = useRef<{ dates: string[]; changes: { name: string; sets: string; weight: string }[] } | null>(null);
  // The workout's icon and its color (rules 7–8), as picked here; null while as saved. The tile opens the choices.
  const [icon, setIcon] = useState<string | null>(null);
  const [iconColor, setIconColor] = useState<string | null>(null);
  const [iconsOpen, setIconsOpen] = useState(false);
  // A ride's plan and what was ridden (rules 42–44): each field null while as saved.
  const [ride, setRide] = useState<RideDraft>(NO_RIDE);
  // Opened again on a draft kept from before the app was closed: says so until dismissed.
  const [draftBack, setDraftBack] = useState(false);

  useEffect(() => {
    if (av && list === null) {
      // A draft kept from before the app was closed (rule 40) comes back as it was.
      const d = id ? takeDraft(id) : null;
      setList(d ? d.list : start);
      setName(d && d.name !== null ? d.name : av.name);
      setNotes(d && d.notes !== null ? d.notes : av.notes || '');
      setDate(d && d.date !== null ? d.date : at!.iso);
      if (d) {
        setKind(d.kind);
        setWarmup(d.warmup);
        setCopyOn(d.copyOn);
        setCopyPicked(d.copyPicked);
        setTicked(d.ticked ?? null);
        setIcon(d.icon ?? null);
        setIconColor(d.iconColor ?? null);
        if (d.ride) setRide(d.ride);
        setDraftBack(true);
        AccessibilityInfo.announceForAccessibility(DRAFT_BACK);
      }
    }
  }, [av]); // eslint-disable-line react-hooks/exhaustive-deps

  const minutes = av ? parseInt(String(av.time || ''), 10) || 40 : 40;
  const base = useMemo(
    () =>
      av && list && at
        ? editOf({
            entryId: idOf(av),
            workoutId: av.workoutId,
            before: saved,
            now: list,
            minutes,
            quick: !!av.warmup || !!av.stretch || !!av.yoga,
            moveTo: date && date !== at.iso ? date : undefined,
            name: { was: av.name, now: name || '' },
            notes: { was: av.notes || '', now: notes || '' },
            kind: {
              saved: { kind: kindOf(av), warmup: !!av.warmup },
              now: { kind: kind ?? kindOf(av), warmup: warmup ?? !!av.warmup },
              ready: { warmup: !!model?.warmupReady, stretch: !!model?.stretchReady, yoga: !!model?.yogaReady },
            },
          })
        : null,
    [av, at, list, saved, minutes, date, name, notes, kind, warmup, model],
  );
  // A ride's plan, as changed here over what's saved, and what was ridden.
  const savedRide = av?.ride || null;
  const actualSaved = av?.actual || null;
  const rideRun = ride.run ?? !!savedRide?.run;
  const planNow = {
    dist: ride.dist ?? savedRide?.dist ?? '',
    elev: ride.elev ?? savedRide?.elev ?? '',
    hrs: ride.hrs ?? savedRide?.hrs ?? '',
    mins: ride.mins ?? savedRide?.mins ?? '',
    zone: ride.zone ?? savedRide?.zone ?? DEFAULT_ZONE,
  };
  const actualNow = {
    dist: ride.aDist ?? actualSaved?.dist ?? '',
    elev: ride.aElev ?? actualSaved?.elev ?? '',
    hrs: ride.aHrs ?? actualSaved?.hrs ?? '',
    mins: ride.aMins ?? actualSaved?.mins ?? '',
  };
  const rides = savedRide
    ? rideEdit({
        saved: { dist: '', elev: '', hrs: '', mins: '', zone: savedRide.zone || '' },
        plan: { ...planNow, zone: ride.zone ?? '' },
        run: rideRun,
        planEdited: [ride.dist, ride.elev, ride.hrs, ride.mins, ride.zone, ride.run].some((x) => x !== null),
        actual: actualNow,
        actualEdited: [ride.aDist, ride.aElev, ride.aHrs, ride.aMins].some((x) => x !== null),
        runReady: !!model?.runReady,
      })
    : { ride: null, actual: null };
  // Repeat weekly goes with the edit as its dates and weekdays, as the web's does.
  const withIcon = base ? { ...base, ...iconEdit({ picked: icon, pickedColor: iconColor, saved: av?.icon ?? null, savedColor: av?.iconColor ?? null }), ...rides } : null;
  const edit = withIcon && repeat && repeats && repeats.dates.length ? { ...withIcon, repeatDates: repeats.dates, repeatDays: repeats.days } : withIcon;
  const doneNow = id ? (s ? s.done : (model?.done[id] ?? [])) : [];
  const ticksChanged = ticked !== null && (ticked.length !== doneNow.length || ticked.some((n) => !doneNow.includes(n)));
  const dirty = !!edit && (changesWorkout(edit) || !!edit.moveTo || !!edit.actual || ticksChanged || edit.repeatDates.length > 0);

  // The draft is kept on the phone as it's made (rule 40), and forgotten once saved, discarded or left.
  const sub = session.user?.sub || '';
  const left = useRef(false);
  useEffect(() => {
    if (!sub || !id || list === null || left.current) return;
    if (!dirty) {
      forgetDraft(sub);
      return;
    }
    const d = { entryId: id, at: Date.now(), list, name, notes, date, kind, warmup, copyOn, copyPicked, ticked, icon, iconColor, ride };
    const timer = setTimeout(() => !left.current && keepDraft(sub, d), 300);
    return () => clearTimeout(timer);
  }, [sub, id, dirty, list, name, notes, date, kind, warmup, copyOn, copyPicked, ticked, icon, iconColor, ride]);
  useEffect(
    () => () => {
      left.current = true;
      if (sub) forgetDraft(sub);
    },
    [sub],
  );
  const nameError = model && av ? nameTaken(model.workouts, name || '', av.name, av.workoutId) : '';

  const leave = () => (dirty ? setLeaving(true) : router.back());
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => sub.remove();
  });

  if (!id) return <Redirect href="/home" />;
  if (!model || !av || !at || !list || !edit) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas, padding: t.space[5] }}>
        <Body tone="muted">{model ? 'This workout isn’t on your calendar any more.' : 'Opening your workout…'}</Body>
      </SafeAreaView>
    );
  }

  const say = (text: string) => text && AccessibilityInfo.announceForAccessibility(text);
  // A ride's plan can change until it's done or its day has gone by (rule 43); then what was ridden fills in.
  const rideWord = rideRun ? 'run' : 'ride';
  const finishedRide = !!av.actual && toMinutes(av.actual.hrs, av.actual.mins) > 0;
  const rideDone = av.s === 'c' || finishedRide;
  const past = at.iso < todayIso;
  const planOpen = ridePlanOpen({ done: rideDone, past });
  const planMin = toMinutes(planNow.hrs, planNow.mins);
  const chip = savedRide ? rideTypeChip(rideRun) : typeChip(kind ?? kindOf(av));
  // Deleting the session, once asked: its Chronicle entry goes with it, as on the web. Then the Day view it was on,
  // past the workout page, which is gone now, with "“Pull Day” removed from Jan 5.".
  const atDate = new Date(Number(at.iso.slice(0, 4)), Number(at.iso.slice(5, 7)) - 1, Number(at.iso.slice(8, 10)));
  const question = deleteQuestion(av.name, atDate, !!model.DIARY[id]);
  const removeSession = async () => {
    setBusy(true);
    setDeleteHint('');
    const a = await db.from('diary_entries').delete().eq('plan_entry_id', id);
    const b = a.error ? a : await db.from('plan_entries').delete().eq('id', id);
    setBusy(false);
    if (b.error) return setDeleteHint(SIGNAL);
    setDeleting(false);
    left.current = true;
    if (sub) forgetDraft(sub);
    setAfterEdit('home', removedNotice(av.name, atDate));
    router.dismissTo({ pathname: '/home', params: { day: at.iso } });
    void reload();
  };
  // Saved: today's changes from the exercise's sheet are in the workout now, so the set card follows what was saved.
  // Back to the workout, with the notice saying so.
  // Ticks changed here are saved with it, as the workout page saves them (shown at once, then sent).
  const finished = !!av.actual && toMinutes(av.actual.hrs, av.actual.mins) > 0;
  const done = async (text: string, fresh = true) => {
    const tk = ticksChanged ? ticksToSave(ticked, list, finished) : null;
    if (tk) void saveTicks(id, tk);
    if (s) setLive(id, { ...s, liveEx: {}, saved: {}, ...(tk ? { done: tk.names } : {}) });
    if (fresh) await reload();
    setAfterEdit(id, text);
    router.back();
  };
  // Copying to other days still needs a connection, so it saves through the server as it is (rule 39).
  const send = async (mode: 'plain' | 'session' | 'update', plan: { runId: string; weights: ReturnType<typeof weightChanges> } | null = null) => {
    setBusy(true);
    const ok = await saveEdit(session.idToken, edit, mode, todayIso, plan, copyNow.current);
    setBusy(false);
    if (!ok) {
      setHint(SIGNAL);
      return;
    }
    setAsk(null);
    await done('Changes saved.' + repeatSaved(edit.repeatDays || [], edit.repeatDates.length) + copiedText(copyNow.current?.dates || [], !!copyNow.current?.changes.length));
  };
  // Everything else is kept on the phone first and shown at once, then sent (rules 35–38): `withList` for Only this
  // workout, `toWorkout` for the saved workout or the program's later ones, neither for the session's own date.
  const keep = async (withList: boolean, toWorkout?: { carry?: { runId: string; weights: ReturnType<typeof weightChanges> } }) => {
    if (toWorkout && hasWaitingList(id)) {
      setHint(UNSYNCED);
      say(UNSYNCED);
      return;
    }
    setBusy(true);
    const out = await keepEdit(id, editWaiting({ edit, list, todayIso, withList, toWorkout }));
    setBusy(false);
    if (out === 'refused') {
      setHint(REFUSED);
      return;
    }
    setAsk(null);
    await done(out === 'saved' ? 'Changes saved.' : PHONE_SAVED, false);
  };

  const copyTo = copyOn ? copyDays(copyPicked, at.iso) : [];
  const copyOffers = copyTo.length ? sessionOffers(list, (s && s.setLog) || model.setLog[id]) : [];
  const save = async (copyUse: boolean | null = null) => {
    const problem = nameError || (!(name || '').trim() ? 'Name this workout to save it.' : '') || (!list.length && !savedRide ? 'Add at least one exercise to save it.' : '') || countProblem(list);
    if (problem) {
      setHint(problem);
      say(problem);
      return;
    }
    setHint('');
    // Copying with logged sets that differ from the plan asks first whether the copies use them.
    if (copyOffers.length && copyUse === null) return setCopyAsk({ more: false });
    copyNow.current = copyTo.length ? { dates: copyTo, changes: copyUse ? copyOffers.map((o) => ({ name: o.name, sets: o.sets, weight: o.weight })) : [] } : null;
    const onPhone = !copyTo.length && !edit.repeatDates.length;
    if (!changesWorkout(edit)) return copyTo.length || edit.repeatDates.length ? send('plain') : edit.moveTo || edit.actual ? keep(false) : ticksChanged ? done('Changes saved.', false) : router.back();
    const workoutName = av.name;
    const plan = av.program;
    if (plan && plan.runId) {
      const weights = weightChanges(saved, list);
      setBusy(true);
      // The counts come from the server; with a weak signal the question still opens, with plainer wording.
      const scope = weights.length ? await planScope(session.idToken, plan.runId, id, todayIso, weights) : null;
      setBusy(false);
      const q = planQuestion({ workoutName, planName: plan.name, weights, scope, otherChange: otherThanWeight(edit) });
      setAsk({
        q,
        choice: q.choice,
        run: (mode) =>
          onPhone
            ? mode === 'new'
              ? keep(true)
              : keep(false, { carry: { runId: plan.runId, weights } })
            : mode === 'new'
              ? send('session')
              : send('update', { runId: plan.runId, weights }),
      });
      return;
    }
    setBusy(true);
    const scope = await sessionScope(session.idToken, av.workoutId, id, todayIso);
    setBusy(false);
    const others = model.entries.filter((x) => x.av.workoutId === av.workoutId && idOf(x.av) !== id).length;
    const q = sessionQuestion(workoutName, scope ? scope.others : others, scope ? scope.upcoming : 0);
    setAsk({ q, choice: q.choice, run: (mode) => (onPhone ? (mode === 'new' ? keep(true) : keep(false, {})) : send(mode === 'new' ? 'session' : 'update')) });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <SyncPill />
        <Pressable accessibilityRole="button" accessibilityLabel={'Back to ' + av.name} onPress={leave} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: t.space[3] }}>
          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ {av.name}</Text>
        </Pressable>
        {draftBack ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[4], backgroundColor: t.colors.surface, borderColor: t.colors.accent, borderWidth: 1, borderRadius: t.radius.md, paddingLeft: t.space[3] }}>
            <Body style={{ flex: 1 }}>{DRAFT_BACK}</Body>
            <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={() => setDraftBack(false)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Body tone="muted">✕</Body>
            </Pressable>
          </View>
        ) : null}
        {/* The workout's icon and color picker beside its name (rule 8), as the web's editor top. */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3], marginTop: t.space[5] }}>
          <IconPicker
            icon={shownIcon(icon, av.icon, av.ride)}
            color={iconColor ?? av.iconColor}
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
            <Micro>Editing workout</Micro>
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

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[4], borderBottomWidth: 1, borderBottomColor: t.colors.line }}>
          <Body tone="slate" bold>
            Date
          </Body>
          <DateField label="Date" value={date || at.iso} onChange={setDate} />
          {savedRide ? (
            planMin ? <Body tone="muted">{minText(planMin)}</Body> : null
          ) : edit.durationMinutes || av.time ? (
            <Body tone="muted">{'~' + (edit.durationMinutes || minutes) + ' min'}</Body>
          ) : null}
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

        {/* A session in a weekly series says when it repeats; any other (not in a program) can be set repeating. */}
        {av.series ? (
          <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], marginTop: t.space[4] }}>
            <Body tone="muted">{seriesNote(av.seriesDays && av.seriesDays.length ? av.seriesDays : [new Date(at.iso + 'T12:00').getDay()])}</Body>
          </View>
        ) : null}
        {repeats ? (
          <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, paddingHorizontal: t.space[4], paddingBottom: t.space[3], marginTop: t.space[4] }}>
            <SwitchRow label="Repeat weekly" note={repeat ? repeats.note : ''} value={repeat} onChange={setRepeat} />
            {repeat ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[3] }}>
                  <Body tone="muted">For</Body>
                  <View style={{ flex: 1 }}>
                    <SegmentedControl label="Weeks to repeat for" options={WEEKS} value={String(repeats.weeks)} onChange={(w) => setRepeatWeeks(Number(w))} />
                  </View>
                  <Body tone="muted">weeks</Body>
                </View>
                {repeats.showDays ? (
                  <>
                    <Text importantForAccessibility="no" style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginTop: t.space[4] }}>
                      ON
                    </Text>
                    <View accessibilityLabel="Days it goes on" style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[2] }}>
                      {DOW3.map((d, i) => {
                        const on = repeats.days.includes(i);
                        return (
                          <Pressable
                            key={d}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: on }}
                            accessibilityLabel={d}
                            onPress={() => setRepeatPicked(toggleWeekday(repeats.days, i))}
                            style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.colors.accent : t.colors.surface, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.outline }}
                          >
                            <Text style={{ color: on ? t.colors.surface : t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{d.charAt(0)}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                ) : null}
              </>
            ) : null}
          </View>
        ) : null}

        {/* Copy to other days: a week strip from this session's week on. Picks in other weeks are kept. */}
        <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, paddingHorizontal: t.space[4], paddingBottom: t.space[3], marginTop: t.space[4] }}>
          <SwitchRow label="Copy to other days" note={COPY_NOTE} value={copyOn} onChange={setCopyOn} />
          {copyOn ? (() => {
            const w = copyWeek({ ownIso: at.iso, week: copyWeekAt, picked: copyPicked, todayIso, workoutName: av.name, onDay: (iso) => model.entries.filter((x) => x.iso === iso && idOf(x.av) !== id).map((x) => x.av) });
            return (
              <View style={{ marginTop: t.space[3] }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Previous week" onPress={() => setCopyWeekAt(copyWeekAt - 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Body tone="accent" bold>‹</Body>
                  </Pressable>
                  <Body bold style={{ flex: 1, textAlign: 'center' }}>{w.range}</Body>
                  <Pressable accessibilityRole="button" accessibilityLabel="Next week" onPress={() => setCopyWeekAt(copyWeekAt + 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Body tone="accent" bold>›</Body>
                  </Pressable>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[2] }}>
                  {w.days.map((d) => (
                    <Pressable
                      key={d.iso}
                      accessibilityRole="checkbox"
                      accessibilityLabel={d.aria}
                      accessibilityState={{ checked: d.on, disabled: d.disabled }}
                      disabled={d.disabled}
                      onPress={() => setCopyPicked(toggleDay(copyPicked, d.iso))}
                      style={{ width: 44, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: t.radius.md, borderWidth: d.today ? 1.5 : 0, borderColor: t.colors.accent, backgroundColor: d.on ? t.colors.accent : d.own ? t.colors.mist : 'transparent' }}
                    >
                      <Text style={{ color: d.on ? t.colors.surface : t.colors.muted, fontSize: t.text.sm }}>{d.letter}</Text>
                      <Text style={{ color: d.on ? t.colors.surface : t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{d.num}</Text>
                      <View style={{ flexDirection: 'row', gap: 2, height: 6 }}>
                        {d.dots.map((dot, i) => (
                          <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: d.on ? t.colors.surface : dot === 'calm' ? t.colors.teal : t.colors.accent }} />
                        ))}
                      </View>
                    </Pressable>
                  ))}
                </View>
                {w.pickedNote ? <Body tone="muted" style={{ marginTop: t.space[2], fontSize: t.text.sm }}>{w.pickedNote}</Body> : null}
                {w.picks.map((p) => (
                  <View key={p.iso} style={{ marginTop: t.space[2] }}>
                    <Body bold>{p.day}</Body>
                    <Body tone="muted" style={{ fontSize: t.text.sm }}>{p.detail}</Body>
                  </View>
                ))}
              </View>
            );
          })() : null}
        </View>

        {/* Whether it's a warm-up, whatever its kind: a workout, a stretch or yoga can each be one. */}
        {model.warmupReady && !savedRide ? (
          <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, paddingHorizontal: t.space[4], paddingBottom: t.space[3], marginTop: t.space[4] }}>
            <SwitchRow label="Warm-up" note={WARMUP_NOTE} value={warmup ?? !!av.warmup} onChange={setWarmup} />
          </View>
        ) : null}

        {savedRide ? (
          planOpen ? (
            <RidePlanCard
              word={rideWord}
              v={planNow}
              zone={planNow.zone}
              onChange={(f) => setRide({ ...ride, dist: f.dist, elev: f.elev, hrs: f.hrs, mins: f.mins })}
              onZone={(z) => setRide({ ...ride, zone: z })}
            />
          ) : (
            <>
              <RidePlanFixed word={rideWord} lockNote={rideLockNote(rideDone, past, rideWord)} plan={{ dist: planNow.dist, elev: planNow.elev, minutes: planMin, zone: planNow.zone }} />
              <RideActualCard
                word={rideWord}
                done={rideDone}
                plan={{ dist: planNow.dist, elev: planNow.elev, minutes: planMin }}
                v={actualNow}
                onChange={(f) => setRide({ ...ride, aDist: f.dist, aElev: f.elev, aHrs: f.hrs, aMins: f.mins })}
              />
            </>
          )
        ) : null}
        {savedRide ? null : <ExerciseEditor
          startPick={pick || null}
          model={model}
          list={list}
          onList={setList}
          isNew={(e) => !e.id || !saved.some((x) => x.id === e.id)}
          entryId={id}
          workoutName={name ?? ''}
          todayIso={todayIso}
          online={!(sync.pill && sync.pill.tone === 'offline')}
          idToken={session.idToken}
          ticks={
            canTick(at.iso, todayIso)
              ? {
                  done: ticked ?? doneNow,
                  onToggle: (n) => {
                    const next = toggleTick(ticked ?? doneNow, n, list.length);
                    setTicked(next.names);
                    say(next.announce);
                  },
                }
              : undefined
          }
        />}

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

        {hint ? <Body tone="muted" style={{ marginTop: t.space[5] }}>{hint}</Body> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
          <Button variant="quiet" label="Cancel" onPress={leave} />
          <View style={{ flex: 1 }}>
            <Button label={busy ? 'Saving…' : copyTo.length ? copySaveLabel(copyTo) : 'Update workout'} busy={busy} onPress={() => save()} />
          </View>
        </View>
        {/* Apart from Cancel and Save, so it isn't next to the button you mean. A red action is red text. */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setDeleteHint('');
            setDeleting(true);
          }}
          style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: t.space[4] }}
        >
          <Text style={{ color: t.colors.danger, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Delete this session</Text>
        </Pressable>
      </ScrollView>

      {copyAsk ? (() => {
        const v = copyAskVals(copyOffers, {
          day: shortDay(new Date(Number(at.iso.slice(0, 4)), Number(at.iso.slice(5, 7)) - 1, Number(at.iso.slice(8, 10)))),
          more: copyAsk.more,
          showMore: () => setCopyAsk({ more: true }),
          use: () => {
            setCopyAsk(null);
            void save(true);
          },
          keep: () => {
            setCopyAsk(null);
            void save(false);
          },
          close: () => setCopyAsk(null),
          busy,
        });
        return (
          <Sheet open onClose={v.close} title={v.title}>
            <Body tone="muted" style={{ marginTop: t.space[2] }}>{v.note}</Body>
            {v.rows.map((r) => (
              <View key={r.name} style={{ marginTop: t.space[3] }}>
                <Body bold>{r.name}</Body>
                <Body tone="muted" style={{ fontSize: t.text.sm }}>{r.plan}</Body>
                <Body style={{ fontSize: t.text.sm }}>{r.last}</Body>
              </View>
            ))}
            {v.moreLabel ? (
              <Pressable accessibilityRole="button" onPress={v.showMore} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
                <Body tone="accent" bold>{v.moreLabel}</Body>
              </Pressable>
            ) : null}
            <View style={{ gap: t.space[2], marginTop: t.space[4] }}>
              <Button label={v.useLabel} onPress={v.use} />
              <Button variant="outline" label={v.keepLabel} onPress={v.keep} />
            </View>
          </Sheet>
        );
      })() : null}
      <Sheet open={retype} onClose={() => setRetype(false)} title="What kind of workout?">
        {(savedRide ? rideTypeChoices : liftTypeChoices)({ stretch: !!model.stretchReady, yoga: !!model.yogaReady, run: !!model.runReady }).map((c) => {
          const on = savedRide ? c.value === (rideRun ? 'run' : 'cycle') : c.kind !== null && c.kind === (kind ?? kindOf(av));
          return (
            <Pressable
              key={c.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: !c.can }}
              disabled={!c.can}
              onPress={() => {
                if (savedRide) setRide({ ...ride, run: c.value === 'run' ? true : false });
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
      <Sheet open={!!ask} onClose={() => setAsk(null)} title="How should this change be saved?">
        {ask ? (
          <View>
            <Body tone="slate" style={{ marginTop: t.space[2] }}>{ask.q.body}</Body>
            <View accessibilityRole="radiogroup" accessibilityLabel="How to save your changes" style={{ gap: t.space[3], marginTop: t.space[4] }}>
              {ask.q.options.map((o) => {
                const on = ask.choice === o.value;
                return (
                  <Pressable
                    key={o.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    onPress={() => setAsk({ ...ask, choice: o.value })}
                    style={{ minHeight: 44, borderRadius: t.radius.md, borderWidth: on ? 2 : 1, borderColor: on ? t.colors.accent : t.colors.line, padding: t.space[3] }}
                  >
                    <Body bold>{o.title}</Body>
                    <Body tone="muted" style={{ marginTop: t.space[1] }}>{o.description}</Body>
                  </Pressable>
                );
              })}
            </View>
            {hint === SIGNAL || hint === UNSYNCED || hint === REFUSED ? <Body tone="muted" style={{ marginTop: t.space[3] }}>{hint}</Body> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
              <Button variant="quiet" label="Cancel" onPress={() => setAsk(null)} />
              <View style={{ flex: 1 }}>
                <Button label="Save" busy={busy} onPress={() => void ask.run(ask.choice)} />
              </View>
            </View>
          </View>
        ) : null}
      </Sheet>

      <Sheet open={deleting} onClose={() => setDeleting(false)} title={question.title}>
        <Body tone="slate" style={{ marginTop: t.space[2] }}>{question.body}</Body>
        {deleteHint ? <Body tone="muted" style={{ marginTop: t.space[3] }}>{deleteHint}</Body> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
          <Button variant="quiet" label="Cancel" onPress={() => setDeleting(false)} />
          <View style={{ flex: 1 }}>
            <Button tone="danger" label={question.label} busy={busy} onPress={() => void removeSession()} />
          </View>
        </View>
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
