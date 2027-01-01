import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { exLine, idOf, isoOf } from '@moonshot/core/helpers';
import { countProblem, moveTo, putBack, takeOut, type TakenOut } from '@moonshot/core/editor/list';
import { changesWorkout, editOf, nameTaken, otherThanWeight, planQuestion, sessionQuestion, weightChanges, type SaveQuestion } from '@moonshot/core/editor/save';
import { lastTimeLine } from '@moonshot/core/session/setLog';
import { withLive } from '@moonshot/core/session/sheet';
import type { Exercise } from '@moonshot/core/types';
import { usePlanContext } from '../../src/data/PlanContext';
import { planScope, saveEdit, saveToSpellbook, sessionScope } from '../../src/data/edit';
import { REFUSED } from '../../src/data/sync';
import { setAfterEdit } from '../../src/workout/afterEdit';
import { forgetDraft, keepDraft, takeDraft } from '../../src/workout/editDraft';
import { DRAFT_BACK } from '@moonshot/core/editor/keepDraft';
import { editWaiting, PHONE_SAVED, UNSYNCED } from '@moonshot/core/editor/onPhone';
import { Button } from '../../src/ui/Button';
import { DateField } from '../../src/ui/DateField';
import { Sheet, SwitchRow } from '../../src/ui/Sheet';
import { kindOf, liftTypeChoices, typeChip, WARMUP_NOTE } from '@moonshot/core/editor/kind';
import { COPY_NOTE, copiedText, copyDays, copySaveLabel, copyWeek, toggleDay } from '@moonshot/core/editor/copy';
import { copyAskVals } from '@moonshot/core/lastAsk';
import { sessionOffers } from '@moonshot/core/lastNumbers';
import { shortDay } from '@moonshot/core/helpers';
import type { WorkoutKind } from '@moonshot/core/editor/save';
import { SyncPill } from '../../src/ui/SyncPill';
import { useTheme } from '../../src/ui/theme';
import { Body, Micro } from '../../src/ui/Type';
import { EditExerciseSheet } from '../../src/workout/EditExerciseSheet';
import { AddExerciseSheet } from '../../src/workout/AddExerciseSheet';
import { setPick } from '../../src/workout/pick';
import { addTo, areasOf, browsedText } from '@moonshot/core/editor/add';

// Edit for a workout on the calendar, as the web's editor (workout editor spec): its name, its date, each exercise
// with its pencil (the exercise's sheet), moving them, taking one out with Undo, Add exercise from the Spellbook, and
// notes; then Save, which asks how far a change to the workout goes (rules 30–33): Only this workout or This one and
// the saved workout, or This workout and later ones in a program. Each is kept on the phone first and shown at once,
// then sent (rules 35–38), as the web does; copying to other days saves through the server and needs a connection.
// Repeating weekly, a ride's plan, areas, muscles and the icon are still on the web for now.

const SIGNAL = 'Your signal dropped before this could save. Try again in a moment.';

export default function Edit() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { model, session, sync, liveOf, setLive, reload, saveEdit: keepEdit, hasWaitingList } = usePlanContext();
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
  const [split, setSplit] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [undo, setUndo] = useState<{ text: string; taken: TakenOut } | null>(null);
  const [ask, setAsk] = useState<{ q: SaveQuestion; choice: 'new' | 'update'; run: (mode: 'new' | 'update') => Promise<void> } | null>(null);
  const [leaving, setLeaving] = useState(false);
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
  // Back from "Browse the full Spellbook" with an exercise added: says so until the next change.
  const [browsed, setBrowsed] = useState('');
  // Opened again on a draft kept from before the app was closed: says so until dismissed.
  const [draftBack, setDraftBack] = useState(false);
  const listNow = useRef<Exercise[]>([]);
  listNow.current = list || [];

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
        setDraftBack(true);
        AccessibilityInfo.announceForAccessibility(DRAFT_BACK);
      }
    }
  }, [av]); // eslint-disable-line react-hooks/exhaustive-deps

  const minutes = av ? parseInt(String(av.time || ''), 10) || 40 : 40;
  const edit = useMemo(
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
  const dirty = !!edit && (changesWorkout(edit) || !!edit.moveTo);

  // The draft is kept on the phone as it's made (rule 40), and forgotten once saved, discarded or left.
  const sub = session.user?.sub || '';
  const left = useRef(false);
  useEffect(() => {
    if (!sub || !id || list === null || left.current) return;
    if (!dirty) {
      forgetDraft(sub);
      return;
    }
    const d = { entryId: id, at: Date.now(), list, name, notes, date, kind, warmup, copyOn, copyPicked };
    const timer = setTimeout(() => !left.current && keepDraft(sub, d), 300);
    return () => clearTimeout(timer);
  }, [sub, id, dirty, list, name, notes, date, kind, warmup, copyOn, copyPicked]);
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
  // "Browse the full Spellbook": the Spellbook picks for this workout, then comes back with the exercise in it.
  const browse = () => {
    setAdding(false);
    setPick({
      title: name ?? '',
      names: () => listNow.current.map((e) => e.name),
      areas: areasOf(listNow.current),
      onPick: (e) => {
        const before = listNow.current;
        const r = addTo(before, e);
        if (!r) return;
        setList(r.list);
        const text = browsedText(e.name, r.list.length - before.length);
        setBrowsed(text);
        say(text);
      },
    });
    router.push({ pathname: '/spellbook', params: { pick: '1' } });
  };
  // Saved: today's changes from the exercise's sheet are in the workout now, so the set card follows what was saved.
  // Back to the workout, with the notice saying so.
  const done = async (text: string, fresh = true) => {
    if (s) setLive(id, { ...s, liveEx: {}, saved: {} });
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
    await done('Changes saved.' + copiedText(copyNow.current?.dates || [], !!copyNow.current?.changes.length));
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
    const problem = nameError || (!(name || '').trim() ? 'Name this workout to save it.' : '') || (!list.length ? 'Add at least one exercise to save it.' : '') || countProblem(list);
    if (problem) {
      setHint(problem);
      say(problem);
      return;
    }
    setHint('');
    // Copying with logged sets that differ from the plan asks first whether the copies use them.
    if (copyOffers.length && copyUse === null) return setCopyAsk({ more: false });
    copyNow.current = copyTo.length ? { dates: copyTo, changes: copyUse ? copyOffers.map((o) => ({ name: o.name, sets: o.sets, weight: o.weight })) : [] } : null;
    const onPhone = !copyTo.length;
    if (!changesWorkout(edit)) return copyTo.length ? send('plain') : edit.moveTo ? keep(false) : router.back();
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

  const remove = (names: string[], text: string) => {
    const out = takeOut(list, names);
    setList(out.list);
    setOpen(null);
    setUndo({ text, taken: out.taken });
    say(text);
  };
  const move = (name: string, to: number) => {
    const m = moveTo(list, name, to);
    setList(m.list);
    say(m.announce);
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
        <Micro style={{ marginTop: t.space[4] }}>Editing workout</Micro>
        <TextInput
          accessibilityLabel="Workout name"
          value={name || ''}
          onChangeText={setName}
          placeholder="Name this workout"
          placeholderTextColor={t.colors.muted}
          style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, minHeight: 48, borderBottomWidth: 1, borderBottomColor: nameError ? t.colors.danger : t.colors.line, marginTop: t.space[1] }}
        />
        {nameError ? <Text style={{ color: t.colors.danger, fontSize: t.text.sm, marginTop: t.space[1] }}>{nameError}</Text> : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[4], borderBottomWidth: 1, borderBottomColor: t.colors.line }}>
          <Body tone="slate" bold>
            Date
          </Body>
          <DateField label="Date" value={date || at.iso} onChange={setDate} />
          {edit.durationMinutes || av.time ? <Body tone="muted">{'~' + (edit.durationMinutes || minutes) + ' min'}</Body> : null}
          {model.stretchReady || model.yogaReady ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Type: ' + typeChip(kind ?? kindOf(av)).label + '. Change it'}
              onPress={() => setRetype(true)}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3], marginLeft: 'auto', borderRadius: t.radius.full, borderWidth: 1, borderColor: t.colors.line }}
            >
              <Body tone="slate">{typeChip(kind ?? kindOf(av)).label}</Body>
            </Pressable>
          ) : null}
        </View>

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
        {model.warmupReady ? (
          <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, paddingHorizontal: t.space[4], paddingBottom: t.space[3], marginTop: t.space[4] }}>
            <SwitchRow label="Warm-up" note={WARMUP_NOTE} value={warmup ?? !!av.warmup} onChange={setWarmup} />
          </View>
        ) : null}

        {list.map((e, ix) => (
          <View key={e.name} style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[3], marginTop: t.space[3], flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
            <View style={{ gap: 0 }}>
              <Arrow label={'Move ' + e.name + ' up, ' + (ix + 1) + ' of ' + list.length} glyph="↑" off={ix === 0} onPress={() => move(e.name, ix - 1)} />
              <Arrow label={'Move ' + e.name + ' down, ' + (ix + 1) + ' of ' + list.length} glyph="↓" off={ix === list.length - 1} onPress={() => move(e.name, ix + 1)} />
            </View>
            <View style={{ flex: 1 }}>
              <Body bold>{e.name}</Body>
              {!e.id || !saved.some((x) => x.id === e.id) ? <Body tone="accent">New</Body> : null}
              <Body tone="muted" style={{ marginTop: t.space[1] }}>{exLine(e, true)}</Body>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={'Change ' + e.name} onPress={() => setOpen(e.name)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg }}>✎</Text>
            </Pressable>
          </View>
        ))}

        {browsed ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[4], backgroundColor: t.colors.surface, borderColor: t.colors.accent, borderWidth: 1, borderRadius: t.radius.md, paddingLeft: t.space[3] }}>
            <Body style={{ flex: 1 }}>{browsed}</Body>
            <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={() => setBrowsed('')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Body tone="muted">✕</Body>
            </Pressable>
          </View>
        ) : null}

        {/* Just taken out of the list: says so, with a way to put it back. */}
        {undo ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[4], backgroundColor: t.colors.surface, borderColor: t.colors.accent, borderWidth: 1, borderRadius: t.radius.md, paddingLeft: t.space[3] }}>
            <Body style={{ flex: 1 }}>{undo.text}</Body>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setList(putBack(list, undo.taken));
                setUndo(null);
                say('Put back.');
              }}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[2] }}
            >
              <Body tone="accent" bold>
                Undo
              </Body>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={() => setUndo(null)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Body tone="muted">✕</Body>
            </Pressable>
          </View>
        ) : null}

        <View style={{ marginTop: t.space[4] }}>
          <Button variant="outline" size="lg" label="+ Add exercise" a11y="Add exercise" onPress={() => setAdding(true)} />
        </View>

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
      </ScrollView>

      {open ? (
        <EditExerciseSheet
          list={list}
          name={open}
          timeReady={!!model.holdReady}
          lastTime={lastTimeLine(model.entries, model.setLog, id, open, todayIso)}
          split={split[open]}
          onCancel={() => setOpen(null)}
          onSave={(next, sp) => {
            setList(next);
            if (sp !== undefined) setSplit({ ...split, [open]: sp });
            setOpen(null);
          }}
          onRemove={remove}
        />
      ) : null}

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
        {liftTypeChoices({ stretch: !!model.stretchReady, yoga: !!model.yogaReady, run: !!model.runReady }).map((c) => {
          const on = c.kind !== null && c.kind === (kind ?? kindOf(av));
          return (
            <Pressable
              key={c.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: !c.can }}
              disabled={!c.can}
              onPress={() => {
                if (c.kind) setKind(c.kind);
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
      {adding ? <AddExerciseSheet
          model={model}
          list={list}
          timeReady={!!model.holdReady}
          workoutName={name ?? ''}
          online={!(sync.pill && sync.pill.tone === 'offline')}
          idToken={session.idToken}
          onAdd={setList}
          onFresh={async (fresh) => !!(await saveToSpellbook(session.idToken, fresh, todayIso))}
          onBrowse={browse}
          onClose={() => setAdding(false)}
        /> : null}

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

function Arrow({ label, glyph, off, onPress }: { label: string; glyph: string; off: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={onPress} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : 1 }}>
      <Text style={{ color: t.colors.slate, fontSize: t.text.lg }}>{glyph}</Text>
    </Pressable>
  );
}
