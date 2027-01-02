import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, BackHandler, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DOW3 } from '@moonshot/core/constants';
import { fromIso, isoOf, minText, toMinutes } from '@moonshot/core/helpers';
import { countProblem } from '@moonshot/core/editor/list';
import { nameTaken, type WorkoutKind } from '@moonshot/core/editor/save';
import { liftTypeChoices, rideTypeChip, typeChip, WARMUP_NOTE, type TypeValue } from '@moonshot/core/editor/kind';
import { newRide } from '@moonshot/core/editor/ride';
import { DEFAULT_ZONE } from '@moonshot/core/planDraft';
import { RidePlanCard, type Figures } from '../src/workout/RideFields';
import { editedMinutes } from '@moonshot/core/editor/length';
import { newDays } from '@moonshot/core/editor/newWorkout';
import { REPEAT_WEEKS, toggleDay } from '@moonshot/core/schedule';
import { spellbookLists } from '@moonshot/core/spellbook/lists';
import type { Exercise } from '@moonshot/core/types';
import { usePlanContext } from '../src/data/PlanContext';
import { createNew } from '../src/data/edit';
import { Button } from '../src/ui/Button';
import { DateField } from '../src/ui/DateField';
import { SegmentedControl } from '../src/ui/SegmentedControl';
import { Sheet, SwitchRow } from '../src/ui/Sheet';
import { SyncPill } from '../src/ui/SyncPill';
import { useTheme } from '../src/ui/theme';
import { Body, Micro } from '../src/ui/Type';
import { ScheduleSheet } from '../src/spellbook/ScheduleSheet';
import { setAfterEdit } from '../src/workout/afterEdit';
import { ExerciseEditor } from '../src/workout/ExerciseEditor';
import { IconPicker } from '../src/ui/WorkoutIcon';
import { iconAfterType } from '@moonshot/core/editor/icon';
import { takeAddTo } from '../src/workout/addTo';
import { Notice } from '../src/spellbook/Page';

// New workout, as the web's (workout editor spec, rules 1–6, 21–22 and 42): "What kind of workout?" first (Lifting,
// Cycling, Stretching, Yoga or Run/Walk; a ride or run has its plan instead of exercises), and
// from a calendar day "Or one from your Spellbook". Then the editor: its name, the date, its length and type chip,
// Warm-up, Add to calendar with the weekdays, Repeat weekly and Log it as done, the exercises, notes, and Save. It
// saves through the server with the web's own saving and needs a connection, as on the web (rule 39).

const SIGNAL = 'Your signal dropped before this could save. Try again in a moment.';
const WEEKS = [...REPEAT_WEEKS].reverse().map(String);

export default function NewWorkout() {
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ day?: string; from?: string; add?: string }>();
  const fromSpellbook = params.from === 'spellbook';
  const { model, session, sync, reload } = usePlanContext();
  const todayIso = isoOf(new Date());
  // The type picked on "What kind of workout?"; its kind for a lift, and whether it's a ride (a run or walk is one too).
  const [type, setType] = useState<TypeValue | null>(null);
  const kind: WorkoutKind | null = !type ? null : type === 'stretch' || type === 'yoga' ? type : 'main';
  const isRide = type === 'cycle' || type === 'run';
  // A ride's plan (rule 42): its figures and target effort.
  const [plan, setPlan] = useState<Figures>({ dist: '', elev: '', hrs: '', mins: '' });
  const [zone, setZone] = useState<string>(DEFAULT_ZONE);
  // Its icon and color (rules 1 and 8): the type sets the icon unless one was picked by hand; null shows the dumbbell.
  const [icon, setIcon] = useState<string | null>(null);
  const [iconColor, setIconColor] = useState<string | null>(null);
  const [iconsOpen, setIconsOpen] = useState(false);
  const pickType = (v: TypeValue) => {
    setType(v);
    setIcon(iconAfterType(icon, v));
  };
  const [retype, setRetype] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState(params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day) ? params.day : todayIso);
  const [schedule, setSchedule] = useState(!fromSpellbook);
  const [picked, setPicked] = useState<number[] | null>(null);
  const [repeat, setRepeat] = useState(false);
  const [weeks, setWeeks] = useState<number | undefined>(undefined);
  const [logDone, setLogDone] = useState<boolean | undefined>(undefined);
  const [warmup, setWarmup] = useState(false);
  const [list, setList] = useState<Exercise[]>([]);
  const [notes, setNotes] = useState('');
  const [hint, setHint] = useState('');
  // From an exercise's + Add (phone-app rule 58): a lift with the exercise in it, saying so.
  const [added, setAdded] = useState('');
  useEffect(() => {
    const add = params.add ? takeAddTo('new') : null;
    if (!add) return;
    pickType('lift');
    setList(add.items);
    setAdded(add.notice);
    AccessibilityInfo.announceForAccessibility(add.notice);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // A saved workout to put on the calendar instead: picked from the list, or the one with the name typed.
  const [scheduling, setScheduling] = useState<string | null>(null);

  const days = useMemo(
    () =>
      model
        ? newDays({
            start: fromIso(date),
            picked,
            repeat,
            weeks,
            logDone,
            schedule,
            name: name.trim(),
            today: new Date(),
            repeatDaysReady: !!model.repeatDaysReady,
            has: (d, n) => model.entries.some((x) => x.iso === isoOf(d) && x.av.name === n),
          })
        : null,
    [model, date, picked, repeat, weeks, logDone, schedule, name],
  );
  const typed = !!(name.trim() || list.length || notes.trim() || plan.dist || plan.elev || plan.hrs || plan.mins);
  const leave = () => (kind && typed ? setLeaving(true) : router.back());
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => sub.remove();
  });

  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!model || !days) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas, padding: t.space[5] }}>
        <Body tone="muted">Opening…</Body>
      </SafeAreaView>
    );
  }

  const say = (text: string) => text && AccessibilityInfo.announceForAccessibility(text);
  const backLabel = fromSpellbook ? 'Spellbook' : 'Calendar';
  const quick = warmup || kind === 'stretch' || kind === 'yoga';
  const minutes = editedMinutes({ before: [], now: list, baseMin: 0, fresh: true, quick });
  // Rule 6: a name a saved workout already has. From the calendar, that saved workout can go on the day instead.
  const clash = nameTaken(model.workouts, name, '', '');
  const clashWith = clash ? model.workouts.find((w) => w.name.trim().toLowerCase() === name.trim().toLowerCase()) || null : null;

  const save = async () => {
    const problem =
      (!name.trim() ? 'Name this workout to save it.' : '') ||
      clash ||
      (!list.length && !isRide ? 'Add at least one exercise to save it.' : '') ||
      countProblem(list) ||
      (schedule && !days.dates.length ? 'Pick a day.' : '');
    if (problem) {
      setHint(problem);
      say(problem);
      return;
    }
    setHint('');
    setBusy(true);
    const r = await createNew(
      session.idToken,
      {
        name: name.trim(),
        ...(isRide ? newRide({ plan: { ...plan, zone }, run: type === 'run', runReady: !!model.runReady }) : { isRide: false, durationMinutes: minutes, ride: null }),
        icon,
        iconColor,
        exercises: isRide ? [] : list.map(({ id: _id, ...e }) => e as Exercise),
        dates: days.send.dates,
        repeatDays: days.send.repeatDays,
        done: days.send.done,
        notes,
        warmup: model.warmupReady && !isRide ? warmup : undefined,
        stretch: kind === 'stretch',
        yoga: kind === 'yoga',
      },
      todayIso,
    );
    setBusy(false);
    if (!r) {
      setHint(SIGNAL);
      say(SIGNAL);
      return;
    }
    await reload();
    // On the calendar: the day it went on first, saying so. Saved only: its own page in the Spellbook.
    if (days.send.dates.length) {
      setAfterEdit('home', days.notice(r.name));
      router.dismissTo({ pathname: '/home', params: { day: days.send.dates[0] } });
    } else {
      setAfterEdit('template:' + r.workoutId, days.notice(r.name));
      router.replace({ pathname: '/template/[id]', params: { id: r.workoutId } });
    }
  };

  const chip = isRide ? rideTypeChip(type === 'run') : typeChip(kind || 'main');
  const planMin = toMinutes(plan.hrs, plan.mins);
  const dayChoices = !fromSpellbook ? spellbookLists(model, 'workouts', { q: '', areas: [], equipment: [], kind: 'all' }, '', todayIso) : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <SyncPill />
        <Pressable accessibilityRole="button" accessibilityLabel={'Back to ' + backLabel} onPress={kind ? leave : () => router.back()} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: t.space[3] }}>
          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ {backLabel}</Text>
        </Pressable>

        {!kind ? (
          <>
            <Micro style={{ marginTop: t.space[4] }}>New workout</Micro>
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, marginTop: t.space[1] }}>
              What kind of workout?
            </Text>
            <TypeChoices
              ready={{ stretch: !!model.stretchReady, yoga: !!model.yogaReady, run: !!model.runReady }}
              onPick={pickType}
            />
            {dayChoices && dayChoices.workouts.some((g) => g.items.length) ? (
              <>
                <Micro style={{ marginTop: t.space[7] }}>Or one from your Spellbook</Micro>
                <Body tone="muted" style={{ marginTop: t.space[1] }}>
                  {days.savedChoicesNote}
                </Body>
                {days.pastDay ? <SwitchRow label="Log it as done" note="" value={days.logDone} onChange={setLogDone} /> : null}
                {dayChoices.workouts.map((g, gi) =>
                  g.items.length ? (
                    <View key={gi} style={{ marginTop: t.space[4], gap: t.space[2] }}>
                      {g.label ? <Micro>{g.label}</Micro> : null}
                      {g.items.map((w) => (
                        <Pressable
                          key={w.id}
                          accessibilityRole="button"
                          accessibilityLabel={'Add ' + w.name}
                          onPress={() => setScheduling(w.id)}
                          style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: t.space[3], padding: t.space[3], backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline }}
                        >
                          <View style={{ flex: 1 }}>
                            <Body bold>{w.name}</Body>
                            <Body tone="muted">{w.typeLabel + (w.meta ? ' · ' + w.meta : '')}</Body>
                          </View>
                          <Body tone="accent" bold>
                            +
                          </Body>
                        </Pressable>
                      ))}
                    </View>
                  ) : null,
                )}
              </>
            ) : null}
          </>
        ) : (
          <>
            <Notice text={added} />
            {/* The workout's icon and color picker beside its name (rule 8), as in Edit. */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3], marginTop: t.space[5] }}>
              <IconPicker
                icon={icon || 'h'}
                color={iconColor}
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
                <Micro>New workout</Micro>
                <TextInput
                  accessibilityLabel="Workout name"
                  value={name}
                  onChangeText={setName}
                  placeholder="Name this workout"
                  placeholderTextColor={t.colors.muted}
                  style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, minHeight: 48, borderBottomWidth: 1, borderBottomColor: clash ? t.colors.danger : t.colors.line, marginTop: t.space[1] }}
                />
                {clash ? <Text style={{ color: t.colors.danger, fontSize: t.text.sm, marginTop: t.space[1] }}>{clash}</Text> : null}
              </View>
            </View>
            {clashWith && schedule && !fromSpellbook ? (
              <View style={{ marginTop: t.space[3], alignSelf: 'flex-start' }}>
                <Button variant="outline" label={'Schedule your saved “' + clashWith.name + '” instead'} onPress={() => setScheduling(clashWith.id)} />
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[4], borderBottomWidth: 1, borderBottomColor: t.colors.line, minHeight: 48 }}>
              {schedule ? (
                <>
                  <Body tone="slate" bold>
                    {days.manyDays ? 'From' : 'Date'}
                  </Body>
                  <DateField label={days.manyDays ? 'Starting' : 'Date'} value={date} onChange={setDate} />
                </>
              ) : null}
              <Body tone="muted">{isRide ? (planMin ? minText(planMin) : 'No length set') : list.length ? '~' + minutes + ' min' : 'No length set'}</Body>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={'Type: ' + chip.label + '. Change it'}
                onPress={() => setRetype(true)}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3], marginLeft: 'auto', borderRadius: t.radius.full, borderWidth: 1, borderColor: t.colors.line }}
              >
                <Body tone="slate">{chip.label}</Body>
              </Pressable>
            </View>

            {model.warmupReady && !isRide ? (
              <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, paddingHorizontal: t.space[4], paddingBottom: t.space[3], marginTop: t.space[4] }}>
                <SwitchRow label="Warm-up" note={WARMUP_NOTE} value={warmup} onChange={setWarmup} />
              </View>
            ) : null}

            <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, paddingHorizontal: t.space[4], paddingBottom: t.space[3], marginTop: t.space[4] }}>
              <SwitchRow
                label="Add to calendar"
                note={days.scheduleNote}
                value={schedule}
                onChange={(on) => {
                  setSchedule(on);
                  if (!on) setRepeat(false);
                }}
              />
              {days.showDays ? (
                <>
                  <Text importantForAccessibility="no" style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginTop: t.space[4] }}>
                    ON
                  </Text>
                  <View accessibilityLabel="Days it goes on" style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[2] }}>
                    {DOW3.map((d, i) => {
                      const on = days.days.includes(i);
                      return (
                        <Pressable
                          key={d}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          accessibilityLabel={d}
                          onPress={() => setPicked(toggleDay(days.days, i))}
                          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.colors.accent : t.colors.surface, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.outline }}
                        >
                          <Text style={{ color: on ? t.colors.surface : t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{d.charAt(0)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}
              {days.daysNote ? <Body tone="muted" style={{ marginTop: t.space[2] }}>{days.daysNote}</Body> : null}
              {schedule && days.pastDay ? (
                <View style={{ borderTopWidth: 1, borderTopColor: t.colors.line, marginTop: t.space[4] }}>
                  <SwitchRow label="Log it as done" note="" value={days.logDone} onChange={setLogDone} />
                </View>
              ) : null}
              {schedule ? (
                <View style={{ borderTopWidth: 1, borderTopColor: t.colors.line, marginTop: t.space[4] }}>
                  <SwitchRow label="Repeat weekly" note={repeat ? days.repeatNote : ''} value={repeat} onChange={setRepeat} />
                  {repeat ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[3] }}>
                      <Body tone="muted">For</Body>
                      <View style={{ flex: 1 }}>
                        <SegmentedControl label="Weeks to repeat for" options={WEEKS} value={String(days.weeks)} onChange={(w) => setWeeks(Number(w))} />
                      </View>
                      <Body tone="muted">weeks</Body>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>

            {isRide ? (
              <RidePlanCard word={type === 'run' ? 'run' : 'ride'} v={plan} zone={zone} onChange={setPlan} onZone={setZone} />
            ) : (
              <ExerciseEditor
                model={model}
                list={list}
                onList={setList}
                isNew={() => false}
                entryId={null}
                workoutName={name}
                todayIso={todayIso}
                online={!(sync.pill && sync.pill.tone === 'offline')}
                idToken={session.idToken}
              />
            )}

            <Micro style={{ marginTop: t.space[6] }}>Workout notes</Micro>
            <TextInput
              accessibilityLabel="Workout notes"
              value={notes}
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
                <Button label={busy ? 'Saving…' : schedule ? 'Save workout' : 'Save to Spellbook'} busy={busy} onPress={() => void save()} />
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* The type chip: a new workout can still become any type (rule 2). */}
      <Sheet open={retype} onClose={() => setRetype(false)} title="What kind of workout?">
        <TypeChoices
          ready={{ stretch: !!model.stretchReady, yoga: !!model.yogaReady, run: !!model.runReady }}
          current={type}
          onPick={(v) => {
            pickType(v);
            setRetype(false);
          }}
        />
      </Sheet>

      {scheduling ? (
        <ScheduleSheet
          model={model}
          id={scheduling}
          open
          startIso={date}
          onClose={() => setScheduling(null)}
          idToken={session.idToken}
          onAdded={(text, day) => {
            setScheduling(null);
            void reload();
            setAfterEdit('home', text);
            router.dismissTo({ pathname: '/home', params: { day } });
          }}
        />
      ) : null}

      {/* Cancel is the same as Back: it asks first if anything would be lost. Closing it means stay. */}
      <Sheet open={leaving} onClose={() => setLeaving(false)} title="Keep this workout?">
        <Body tone="slate" style={{ marginTop: t.space[2] }}>
          {"You've started a new workout. Save it, or leave without it."}
        </Body>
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
              label="Save workout"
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

/** "What kind of workout?": each type its name over what it's for. A new workout can be any of them. */
function TypeChoices({ ready, current, onPick }: { ready: { stretch: boolean; yoga: boolean; run: boolean }; current?: TypeValue | null; onPick: (v: TypeValue) => void }) {
  const t = useTheme();
  const picking = current !== undefined;
  return (
    <View style={{ gap: t.space[2], marginTop: t.space[4] }}>
      {liftTypeChoices(ready).map((c) => {
        const on = !!current && c.value === current;
        return (
          <Pressable
            key={c.value}
            accessibilityRole={picking ? 'radio' : 'button'}
            accessibilityState={picking ? { checked: on } : undefined}
            onPress={() => onPick(c.value)}
            style={{ minHeight: 56, padding: t.space[3], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, borderWidth: on ? 2 : 1, borderColor: on ? t.colors.accent : t.colors.line }}
          >
            <Body bold>{c.title}</Body>
            <Body tone="muted" style={{ fontSize: t.text.sm, marginTop: t.space[1] }}>
              {c.note}
            </Body>
          </Pressable>
        );
      })}
    </View>
  );
}
