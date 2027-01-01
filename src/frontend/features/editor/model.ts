import { programPlace } from '@moonshot/core/programs';
import { stepRestText, stepSetsText } from '@moonshot/core/editor/steps';
import { DOW1, DOWFULL, EDIT_OVERLAYS, ICON_COLOR_NAMES, ICON_COLORS, LIFT_MINUTES, MONTHS, NEW_WORKOUT_CLEARED, RIDE_MINUTES } from '@/frontend/shared/constants';
import { digitsOnly, exLine, holdInName, idOf, isTimed, isoOf, joinSetsReps, joinSetsTime, longDay, minText, mod12, monDay, monthPatch, needsLine, noticePatch, numericOnly, plural, rollMinutes, setsRepsOk, shortDay, splitSetsReps, toMinutes, withLb, withSec, workoutDraftDirty } from '@/frontend/shared/helpers';
import { iconOptions, iconSvg, typeIcon } from '@/frontend/shared/icons';
import { DEFAULT_WEEKS, dayNames, pickedDays, planDays, toggleDay } from '@moonshot/core/schedule';
import * as db from '@/frontend/data/plannerData';
import { themed } from '@moonshot/design-system/colors';
import type { Ctx } from '../planner/store/types';
import { setsIn, withStart } from '@moonshot/core/session/sets';
import { setsFor } from '../session/sets';
import { swapFor } from '../session/swap';
import { muscleChoice, musclesKnown } from '@moonshot/core/muscles';
import { doneLine, lastTimeLine, planSet } from '@moonshot/core/session/setLog';
import { lastOffers, sessionOffers, type LastOffer } from '@moonshot/core/lastNumbers';
import { copyAskVals, lastAskVals } from '@moonshot/core/lastAsk';
import { bestIn } from '@moonshot/core/session/bests';
import { editedMinutes, setChangeMinutes } from './length';
import { kindOf } from '@/frontend/components/KindTag';
import { DEFAULT_ZONE } from '@moonshot/core/planDraft';
import { stepWeight, weightStep } from '@moonshot/core/weightSteps';
import { areaToggles, draftBand, draftWeighted, plainExercise, DRAFT_CLEARED, draftClash, draftHint, draftItem, draftOpened, draftReady, equipmentKnown, equipmentToggles } from '@moonshot/core/exerciseDraft';
import { forWorkout, oneSided, otherSide, pairName, splitSide, withSide } from '@moonshot/core/sides';
import { programOfWorkout } from '@moonshot/core/programs';
import { bandLevelOf, bandWeight, takesWeight, usesBand, type BandLevel } from '@moonshot/core/bands';
import type { BuiltinWorkout, WorkoutSummary } from '@moonshot/core/types';

// Create / edit workout screen: ride plan, exercise list, icons, date picker, save and delete.
export function editVals(ctx: Ctx) {
  const {
    logic,
    creating,
    st,
    isCycleView,
    runView,
    ridePlanOpen,
    rideDone,
    ridePast,
    rDist,
    rElev,
    plannedMin,
    savedRide,
    rHrs,
    rMins,
    aDist,
    aElev,
    aHrs,
    aMins,
    ridePct,
    picked,
    notesVal,
    listKey,
    libraryFor,
    owned,
    added,
    gone,
    wIcon,
    wColor,
    wColorSet,
    selName,
    selRide,
    selAct,
    baseName,
    baseKey,
    mi,
    selDay,
    srcAct,
    pickerCells,
    Y,
    relM,
    EXV,
    selList,
    selDate,
    doneSet,
    doneNames,
    TODAY_M,
    TODAY_D,
    DIARY,
    pickM,
    tplMode,
  } = ctx;
  const sets = setsFor(ctx);
  // Today's workout on its page: the exercise list's pencils (rule 30), and which exercise is on the set card.
  const liveEdit =
    st.screen === 'detail' && !creating && !tplMode && !isCycleView && !selRide && !!selAct && mi * 100 + selDay === ctx.TK
      ? (() => {
          const finished = ctx.actualMinutes(selAct) > 0 || ctx.doneSel;
          const n = finished ? null : sets.nextSet(listKey);
          return { finished, card: n ? n.e.name : '' };
        })()
      : null;
  const swapper = swapFor(ctx);
  // A program's workout for one of its weeks says which: "Build, week 2 of 3".
  const tplProgram = tplMode && st.editTemplate ? programOfWorkout(logic.model, st.editTemplate) : null;
  const tplWeek =
    tplProgram && tplProgram.workout.week
      ? programPlace({
          block: tplProgram.program.blocks.length > 1 ? tplProgram.block.name : '',
          week: tplProgram.workout.week,
          weeks: tplProgram.block.weeks,
        })
      : '';
  // Another year than this one says which, next to the date.
  const yearNote = Math.floor(mi / 12) ? ', ' + selDate.getFullYear() : '';
  // Where each nav item actually goes, so a guarded nav click can land there after "Discard" or "Save changes" —
  // exactly what pressing that nav item would have done, including the "come back here" history entry the ones
  // through logic.nav() push (Calendar deliberately doesn't: it always starts fresh from today).
  const navHistory = () => (st.hist || []).concat([{
    screen: st.screen, month: st.month, yOff: st.yOff, day: st.day, seg: st.seg,
    diaryFrom: st.diaryFrom, diaryEdit: st.diaryEdit, creating: st.creating,
  }]);
  const NAV_DESTINATIONS = {
    day: { screen: 'day', ...monthPatch(TODAY_M), day: TODAY_D, monthOpen: false, seg: 'Day', creating: false },
    diaryList: { screen: 'diaryList', monthOpen: false, hist: navHistory() },
    arsenal: { screen: 'arsenal', monthOpen: false, hist: navHistory() },
    summary: { screen: 'summary', monthOpen: false, hist: navHistory() },
    profile: { screen: 'profile', monthOpen: false, hist: navHistory() },
  };
  // Workout names are unique among saved workouts (ignoring case): the app looks workouts up by name, and two with
  // one name used to be merged into one. The name being typed, and the saved workout that already has it, if any.
  const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const typedName = creating ? st.newName || '' : (st.renames || {})[baseName] || '';
  const nameClash =
    typedName.trim() && (creating || !sameName(typedName, baseName))
      ? logic.model.workouts.find((w) => sameName(w.name, typedName) && (creating || w.id !== (selAct && selAct.workoutId))) ||
        null
      : null;
  const todayIso = ctx.isoToday;
  // A day that has gone by: whatever is put on it is most likely already done, so it's logged as done unless
  // switched off (as in the Spellbook's "Add to calendar").
  const pastDay = isoOf(new Date(Y, mi, selDay)) < todayIso;
  const logDoneOn = pastDay && st.logDone !== false;
  // An exercise's icon picked in this editor (not yet saved), kept per workout like its other fields.
  const iconPick = (name) => (st.exIcons || {})[listKey + '|' + name];
  // The days it goes on: the weekdays picked from this day (its own, unless others were), for the week from it or,
  // repeating, for the weeks chosen. Days gone by and days that already have this workout are left out.
  const startDate = new Date(Y, mi, selDay);
  // Until the repeat-days migration has run, a weekly series keeps just the one weekday it's started on.
  const oneRepeatDay = !logic.model.repeatDaysReady && !!st.repeat;
  const repeatDays = pickedDays(st.repeatDays, startDate, pastDay || oneRepeatDay);
  const repeatWeeks = st.repeatWeeks || DEFAULT_WEEKS;
  const planFor = (name, repeat = !!st.repeat) =>
    planDays({
      start: startDate,
      days: repeatDays,
      repeat,
      weeks: repeatWeeks,
      today: new Date(Y, TODAY_M, TODAY_D),
      has: (d) => logic.model.entries.some((x) => x.m === relM(d) && x.d === d.getDate() && x.av.name === name),
    });
  // A session's repeats: the plan from its day, without the session itself.
  const repeatsAfter = (name) => planFor(name, true).dates.filter((d) => d.getTime() !== startDate.getTime());
  // "Tue, Sep 29, Thu, Oct 1 and Sat, Oct 3".
  const dayList = (dates: Date[]) => {
    const each = dates.map((d) => shortDay(d) + (d.getFullYear() !== Y ? ', ' + d.getFullYear() : ''));
    return each.length > 1 ? each.slice(0, -1).join(', ') + ' and ' + each[each.length - 1] : each[0] || '';
  };
  // What adding them does, said the same way before and after saving.
  const plannedText = (dates: Date[], skipped: number) =>
    (st.repeat
      ? 'every ' + dayNames(repeatDays) + ' for ' + repeatWeeks + ' weeks, ' + plural(dates.length, 'session') + ' in all'
      : dates.length > 3
        ? plural(dates.length, 'day')
        : dayList(dates)) +
    (skipped ? ' (' + plural(skipped, 'day') + ' that already ' + (skipped === 1 ? 'has' : 'have') + ' it left out)' : '');
  // A new workout needs a name, and a lifting one at least one exercise, before it can be saved: an empty
  // "Untitled workout" used to land in the Spellbook with one tap.
  // The same holds when editing: a saved workout or session can't be left without a name, or a lift without exercises.
  const needsName = !(selName || '').trim();
  const needsExercise = (creating ? st.newType !== 'cycle' : !selRide) && selList.length === 0;
  // A lift's length follows its exercises: about ten minutes each, at least twenty. An edit moves it by the
  // exercises added or taken out, so a length set by hand keeps its difference.
  const exDelta = creating ? 0 : selList.length - (EXV[baseKey] || []).length;
  const baseMin = parseInt(digitsOnly(String((selAct && selAct.time) || '')), 10) || LIFT_MINUTES;
  // More or fewer sets of an exercise move it too: each set about 40 seconds of work plus its rest.
  const setDeltaMin = creating ? 0 : setChangeMinutes(EXV[baseKey] || [], selList);
  // What kind of workout it is (lifts only, once the migrations have added the kinds): a plain one, a stretch or yoga.
  // It's chosen with the workout's type when it's made (Lifting, Stretching or Yoga) and kept after. And, whatever its
  // kind, whether it's a warm-up: a switch of its own in the editor, a draft value until Save.
  const { warmupReady, stretchReady, yogaReady, runReady } = logic.model;
  const lift = creating ? st.newType !== 'cycle' : !selRide;
  // What a ride's plan is called in the editor's notes: a run (or walk) or a ride.
  const rideWord = runView ? 'run' : 'ride';
  const kindShown = (stretchReady || yogaReady) && lift;
  const savedKind = creating || !srcAct ? 'main' : srcAct.stretch ? 'stretch' : srcAct.yoga ? 'yoga' : 'main';
  const workoutKind = kindShown ? ((st.workoutKinds || {})[listKey] ?? savedKind) : 'main';
  const stretchOn = workoutKind === 'stretch';
  const yogaOn = workoutKind === 'yoga';
  const kindChanged = !creating && kindShown && workoutKind !== savedKind;
  const warmupShown = warmupReady && lift;
  const warmupOn = warmupShown && ((st.warmups || {})[listKey] ?? (!creating && !!(srcAct && srcAct.warmup)));
  const warmupChanged = !creating && warmupShown && warmupOn !== !!(srcAct && srcAct.warmup);
  const lengthChanged = exDelta !== 0 || Math.round(setDeltaMin) !== 0 || kindChanged || warmupChanged;
  // A warm-up's, a stretch's or a yoga flow's length is a fresh estimate from its exercises (they're quick ones), as is a workout's
  // that stopped being one.
  const estMin = editedMinutes({
    before: EXV[baseKey] || [],
    now: selList,
    baseMin,
    fresh: creating || kindChanged || warmupChanged || warmupOn || stretchOn || yogaOn,
    quick: warmupOn || stretchOn || yogaOn,
  });
  const saving = logic.busy('workout');
  // Every exercise needs at least one set of at least one rep (a held one, at least one set).
  const badCounts = selRide ? null : selList.find((e) => !setsRepsOk(e.sets, e.name));
  // A new exercise's name must be new where it's going: among the person's exercises and the built-ins in the Spellbook
  // (saving one there would otherwise overwrite the old one), or among this workout's exercises in the editor (a
  // workout keeps track of its exercises by name).
  // In the editor a sided copy ("Pallof Press · Left") stands for its exercise, so a new "Pallof Press" clashes with it.
  const clash = draftClash(
    st,
    st.screen === 'arsenal' ? logic.model.library.concat(logic.model.builtins) : selList.map((e) => ({ ...e, name: splitSide(e.name).base })),
  );
  const draftNameError = !clash
    ? ''
    : st.screen === 'arsenal'
      ? (clash.builtin ? 'There’s a built-in exercise called “' : 'You already have an exercise called “') +
        clash.name +
        '”. Give this one another name.'
      : '“' + clash.name + '” is already in this workout.';
  // The "From Spellbook" list: narrowed to the workout's target areas (say so, and one tap shows everything),
  // searchable, and it stays open so several exercises can be added in a row.
  const pickQ = (st.pickQ || '').trim().toLowerCase();
  // Narrowed to the areas the workout had when the list was opened, so adding one doesn't shrink the list
  // under you (in a new workout, the first add used to narrow it to that one exercise's areas).
  const pickAreas = st.pickAreas || picked;
  const narrowToAreas = pickAreas.length > 0 && !st.pickAll;
  const PICK_LIMIT = 25;
  // Gives an exercise in the workout a new name, keeping everything the editor holds for it under its name: its
  // edits, tick, icon and place. A saved one keeps its row (saved as a rename); one added in this visit is just renamed.
  const relabel = (from: string, to: string): Record<string, any> => {
    if (from === to) return {};
    const move = (map, prefix = listKey + '|') =>
      map && map[prefix + from] !== undefined
        ? Object.fromEntries(Object.entries(map).map(([k, v]) => [k === prefix + from ? prefix + to : k, v]))
        : map;
    const saved = owned.find((x) => x.name === from && x.id);
    const orig = saved ? (EXV[baseKey] || []).find((x) => x.id === saved.id)?.name ?? from : null;
    return {
      ...(saved
        ? { exRenames: Object.assign({}, st.exRenames, { [listKey]: Object.assign({}, (st.exRenames || {})[listKey], { [orig as string]: to }) }) }
        : { extra: Object.assign({}, st.extra, { [listKey]: added.map((x) => (x.name === from ? Object.assign({}, x, { name: to }) : x)) }) }),
      fields: move(st.fields),
      exIcons: move(st.exIcons),
      exExpanded: move(st.exExpanded),
      editDone: st.editDone ? st.editDone.map((n) => (n === from ? to : n)) : st.editDone,
      exOpen: null,
    };
  };
  // Puts exercises into the workout. One taken out earlier in this edit comes back as its saved row rather than as a
  // second copy (a workout keeps its exercises by name); with `asGiven` (a new exercise just filled in) it comes back
  // with the values given, otherwise as it was saved. Anything else is added, without edits left from an earlier copy
  // of the same name. `base` is a patch already made in the same step (a relabel), built on. Adding clears any "Undo"
  // still on offer, which would otherwise undo the add too.
  const putIn = (items: any[], base: Record<string, any> = {}, asGiven = false) => {
    const extraNow = base.extra?.[listKey] ?? added;
    const goneNow: string[] = base.removed?.[listKey] ?? gone;
    const back = items.filter((x) => goneNow.includes(x.name) && owned.some((o) => o.name === x.name));
    const fresh = items.filter((x) => !back.includes(x));
    const fields = Object.assign({}, base.fields ?? st.fields);
    fresh.forEach((x) => delete fields[listKey + '|' + x.name]);
    if (asGiven)
      back.forEach((x) => {
        fields[listKey + '|' + x.name] = { sets: x.sets, weight: x.weight, rest: x.rest, areas: x.areas, ...(x.band !== undefined ? { band: x.band } : {}) };
      });
    return {
      ...base,
      extra: Object.assign({}, st.extra, base.extra, { [listKey]: extraNow.concat(fresh) }),
      removed: Object.assign({}, st.removed, base.removed, { [listKey]: goneNow.filter((n) => !items.some((x) => x.name === n)) }),
      fields,
      undoRemove: null,
    };
  };
  // Takes exercises out of the workout. One added in this visit is simply dropped, so nothing of it is saved; a saved
  // one is marked to be removed on Save. Either way "Undo" puts things back as they were.
  const takeOut = (names: string[], text: string) => {
    const mine = names.filter((n) => added.some((x) => x.name === n));
    logic.s({
      extra: Object.assign({}, st.extra, { [listKey]: added.filter((x) => !mine.includes(x.name)) }),
      removed: Object.assign({}, st.removed, { [listKey]: gone.concat(names.filter((n) => !mine.includes(n))) }),
      exOpen: null,
      undoRemove: { key: listKey, text, prev: { extra: st.extra, removed: st.removed } },
      announce: text,
    });
  };
  // What the add panel says it just did: the new rows land in the list above it, often out of sight.
  const addedPatch = (text: string) => ({ announce: text, addNote: { key: listKey, text } });
  const pickable = libraryFor()
    .filter((e) => !narrowToAreas || (e.areas || []).some((a) => pickAreas.includes(a)))
    .filter((e) => !pickQ || e.name.toLowerCase().includes(pickQ))
    .sort((a, b) => a.name.localeCompare(b.name));
  const areaWords = (list) =>
    list.length === 1 ? list[0] : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  // "Pick up where you left off?": a lift's last numbers, where they differ from its plan. Not for a ride, nor for a
  // workout logged as done on a day gone by (that's what was done, not a plan).
  const liftsOf = (w: WorkoutSummary | BuiltinWorkout, builtinOne: boolean) =>
    w.kind === 'ride' ? [] : builtinOne ? (w as BuiltinWorkout).list || [] : logic.model.EX[w.name] || [];
  const offersOf = (w: WorkoutSummary | BuiltinWorkout, builtinOne: boolean) =>
    logDoneOn ? [] : lastOffers(liftsOf(w, builtinOne), logic.model.entries, st.setLog, isoOf(new Date()));
  // Puts a workout on this day; with `offers`, on a copy of its own that starts from them.
  const addChoice = (w: WorkoutSummary | BuiltinWorkout, builtinOne: boolean, offers: LastOffer[]) =>
    logic.saveOnce(
      'workout',
      () =>
        (builtinOne ? db.ownCopyOfBuiltin(w as BuiltinWorkout).then((c) => c.workoutId) : Promise.resolve(w.id))
          .then((id) => (offers.length ? db.copyWithNumbers(id, offers) : id))
          .then((id) =>
            db.scheduleWorkout(
              id,
              [isoOf(new Date(Y, mi, selDay))],
              [],
              logDoneOn ? { exercises: w.kind === 'ride' ? [] : w.exercises } : undefined,
            ),
          ),
      (r) =>
        Object.assign(
          { screen: 'day', seg: 'Day', lastAsk: null, ...NEW_WORKOUT_CLEARED },
          EDIT_OVERLAYS,
          {
            hist: (st.hist || []).slice(0, -1),
            ...noticePatch(
              '“' + w.name + '” ' + (builtinOne ? 'saved to your workouts and ' : '') +
                (logDoneOn ? 'logged as done on ' : 'added to ') + monDay(selDate) +
                (offers.length ? ', starting from your last numbers ✨' : '.'),
              'day',
            ),
          },
          r && r.entryId ? { entryId: r.entryId } : {},
        ),
    );
  // "Or one from your Spellbook": the person's own workouts, then the built-in ones they don't have yet (theirs by that
  // name is already listed), grouped as the Spellbook groups them. Picking one puts it on this day; a built-in one is
  // saved to their workouts first, since a session needs a workout of their own.
  const choiceOf = (w: WorkoutSummary | BuiltinWorkout, builtinOne: boolean) => ({
      name: w.name,
      warmup: !!w.warmup && !builtinOne,
      stretch: !!w.stretch && !builtinOne,
      yoga: !!w.yoga && !builtinOne,
      svg: iconSvg(w.icon || typeIcon(w.kind === 'ride' && (w.ride || {})), w.iconColor || undefined),
      meta:
        (w.kind === 'ride'
          ? [w.ride?.run ? 'Run/Walk' : 'Ride', w.ride && w.ride.dist ? w.ride.dist + ' mi' : '', w.time].filter(Boolean).join(' · ')
          : plural(w.exercises.length, 'exercise') + ' · ' + w.time) +
        // Already on this day: tapping it adds a second one, so say so first.
        (logic.model.entries.some((x) => x.m === mi && x.d === selDay && x.av.name === w.name) ? ' · Already on this day' : ''),
      pick: () => {
        const offers = offersOf(w, builtinOne);
        if (offers.length) logic.s({ lastAsk: { from: 'day', name: w.name, builtin: builtinOne, more: false } });
        else addChoice(w, builtinOne, []);
      },
  });
  const ownNames = new Set(logic.model.workouts.map((w) => w.name.trim().toLowerCase()));
  const builtinChoices = (logic.model.builtinWorkouts || []).filter((w) => !ownNames.has(w.name.trim().toLowerCase()));
  const savedChoiceGroups: { label: string; items: ReturnType<typeof choiceOf>[] }[] = [];
  if (logic.model.workouts.length)
    savedChoiceGroups.push({
      label: builtinChoices.length ? 'Your workouts' : '',
      items: logic.model.workouts.map((w) => choiceOf(w, false)),
    });
  builtinChoices.forEach((w) => {
    const label = 'Built-in · ' + w.category;
    let g = savedChoiceGroups.find((x) => x.label === label);
    if (!g) savedChoiceGroups.push((g = { label, items: [] }));
    g.items.push(choiceOf(w, true));
  });
  // Creating for the calendar: the days it would go on, and whether that's more than the one it was started on.
  const createPlan = planFor((st.newName || '').trim());
  const manyDays =
    creating &&
    st.schedule !== false &&
    (!!st.repeat || createPlan.dates.length !== 1 || createPlan.dates[0].getTime() !== startDate.getTime());
  // The series' own days, not this session's date (which may have just been moved in this editor).
  const seriesDayNames = dayNames(selAct && selAct.seriesDays && selAct.seriesDays.length ? selAct.seriesDays : [selDate.getDay()]);
  // "Copy to other days", on a session being edited: a week strip from the session's own week on, to pick days from.
  // Copies go on any day but the session's own, days gone by too, and are saved with the edit (so they have it).
  const copyable = !creating && !tplMode && !!selAct && !!st.editing;
  const ownIso = isoOf(new Date(Y, mi, selDay));
  const isoDate = (iso: string) => {
    const [y, mo, d] = iso.split('-').map(Number);
    return new Date(y, mo - 1, d);
  };
  const copyTo = copyable && st.copyOn ? [...new Set(st.copyDates || [])].filter((d) => d !== ownIso).sort() : [];
  // "Copy with what you did?": the lifts whose logged sets in this session differ from the plan as edited here.
  const copyOffers = copyTo.length ? sessionOffers(selList, (st.setLog || {})[listKey]) : [];
  const copyAnswered = !!st.copyAsk && st.copyAsk.use != null;
  const copyChanges = copyOffers.length && st.copyAsk && st.copyAsk.use ? copyOffers : [];
  // "Sat, Nov 14", "Sat, Nov 14 and Mon, Nov 16", "Sat, Nov 14, Mon, Nov 16 and Tue, Nov 17".
  const copyList = (() => {
    const days = copyTo.map((d) => shortDay(isoDate(d)));
    return days.length < 2 ? days.join('') : days.slice(0, -1).join(', ') + ' and ' + days[days.length - 1];
  })();
  const copyVals = (() => {
    if (!copyable) return null;
    const week = st.copyWeek || 0;
    const own = new Date(Y, mi, selDay);
    const first = new Date(own.getFullYear(), own.getMonth(), own.getDate() - own.getDay() + 7 * week);
    const last = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 6);
    const picked = st.copyDates || [];
    // What else is on a day: every session but this one (which may be moving).
    const onDay = (iso: string) => logic.model.entries.filter((x) => x.iso === iso && x.av.id !== selAct!.id).map((x) => x.av);
    const toggle = (iso: string) =>
      logic.s({ copyDates: picked.includes(iso) ? picked.filter((d) => d !== iso) : picked.concat(iso), copyAsk: null });
    return {
      on: !!st.copyOn,
      setOn: (on: boolean) => logic.s({ copyOn: on, copyAsk: null }),
      note: 'Each copy is this workout as you’ve edited it, ready to start.',
      range:
        monDay(first) + ' – ' + (first.getMonth() === last.getMonth() ? String(last.getDate()) : monDay(last)),
      // How many days are picked, and how many of them are in weeks not shown, so picks made in another week aren't lost.
      pickedNote: (() => {
        if (!copyTo.length) return '';
        const from = isoOf(first);
        const to = isoOf(last);
        const away = copyTo.filter((d) => d < from || d > to).length;
        return plural(copyTo.length, 'day') + ' picked' + (away ? ' · ' + away + ' in other ' + (away === 1 ? 'week' : 'weeks') : '');
      })(),
      prev: () => logic.s({ copyWeek: week - 1 }),
      next: () => logic.s({ copyWeek: week + 1 }),
      days: Array.from({ length: 7 }, (_, i) => {
        const dt = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
        const iso = isoOf(dt);
        const others = onDay(iso);
        const isOwn = iso === ownIso;
        const on = !isOwn && picked.includes(iso);
        return {
          letter: DOW1[dt.getDay()],
          num: dt.getDate(),
          own: isOwn,
          disabled: isOwn,
          on,
          today: iso === todayIso,
          // A dot for each workout already on it: teal for a stretch or yoga, pink for the rest.
          dots: others.map((a) => (a.stretch || a.yoga ? 'calm' : 'work')),
          aria:
            longDay(dt) +
            (isOwn ? ', this session' : '') +
            (others.length ? ', ' + plural(others.length, 'workout') + ' on it' : ''),
          toggle: isOwn ? undefined : () => toggle(iso),
        };
      }),
      picks: copyTo.map((iso) => {
        const others = onDay(iso);
        const twice = others.some((a) => sameName(a.name, baseName));
        return {
          day: shortDay(isoDate(iso)),
          detail: twice
            ? 'It’s already on that day, so it would be there twice.'
            : others.length
              ? 'With ' + others.map((a) => a.name).join(', ')
              : 'Nothing else on it',
        };
      }),
    };
  })();

  return {
    nameError: nameClash ? 'You already have a workout called “' + nameClash.name + '”. Give this one another name.' : '',
    saveBlocked: !!nameClash || needsName || needsExercise || !!badCounts || saving,
    saveHint: nameClash
      ? ''
      : badCounts
        ? '“' + badCounts.name + (isTimed(badCounts.sets) ? '” needs at least 1 set and a time.' : holdInName(badCounts.name) ? '” needs at least 1 set.' : '” needs at least 1 set and 1 rep.')
        : needsName && needsExercise
          ? 'Name it and add an exercise to save it.'
          : needsName
            ? 'Name this workout to save it.'
            : needsExercise
              ? 'Add at least one exercise to save it.'
              : '',
    // Creating one for the calendar under a name that's taken: most likely the saved one was meant.
    canUseSaved: !!nameClash && creating && st.schedule !== false,
    useSavedLabel: nameClash ? 'Schedule your saved “' + nameClash.name + '” instead' : '',
    useSaved: () => {
      if (!nameClash) return;
      const dates = planFor(nameClash.name).dates;
      const first = dates[0] || startDate;
      logic.saveOnce(
        'workout',
        () => db.scheduleWorkout(nameClash.id, dates.map(isoOf), st.repeat ? repeatDays : []),
        (r) =>
          Object.assign(
            { screen: 'day', ...monthPatch(relM(first)), day: first.getDate() },
            NEW_WORKOUT_CLEARED,
            EDIT_OVERLAYS,
            { extra: Object.assign({}, st.extra, { __draft: [] }) },
            r && r.entryId ? { entryId: r.entryId } : {},
          ),
      );
    },
    // Or skip building one: put a saved workout on this day, straight from the calendar.
    hasSavedChoices:
      creating && st.newFrom === 'calendar' && logic.model.workouts.length + (logic.model.builtinWorkouts || []).length > 0,
    savedChoicesNote:
      'Tap one to put it on ' + DOWFULL[selDate.getDay()] + ', ' + monDay(selDate) + yearNote +
      (logDoneOn ? ', logged as done.' : '.'),
    showLogDone: pastDay && creating && st.schedule !== false,
    logDoneOn,
    setLogDone: (on) => logic.s({ logDone: !!on }),
    savedChoiceGroups,
    // "Pick up where you left off?" for the workout picked from the Spellbook list.
    dayLastAsk: (() => {
      const ask = st.lastAsk;
      if (!ask || ask.from !== 'day') return null;
      const w = ask.builtin
        ? (logic.model.builtinWorkouts || []).find((x) => x.name === ask.name)
        : logic.model.workouts.find((x) => x.name === ask.name);
      if (!w) return null;
      const offers = offersOf(w, !!ask.builtin);
      return lastAskVals(offers, {
        program: false,
        more: !!ask.more,
        showMore: () => logic.s({ lastAsk: { ...ask, more: true } }),
        use: () => addChoice(w, !!ask.builtin, offers),
        keep: () => addChoice(w, !!ask.builtin, []),
        close: () => logic.s({ lastAsk: null }),
        busy: logic.busy('workout'),
      });
    })(),
    // The type picked on "What kind of workout?": lifting, cycling, stretching, yoga or run/walk. For a new workout it
    // sets whether it's a ride (a run or walk is one too), its kind, and its icon (the type's own, unless one was
    // chosen). For one being edited, its kind: a lift can become a stretch or yoga and back, and a ride a run or walk
    // and back, but a lift can't become a ride, which has a plan instead of exercises.
    typeChoices: (() => {
      type T = 'lift' | 'cycle' | 'stretch' | 'yoga' | 'run';
      const cur: T = !lift ? (runView ? 'run' : 'cycle') : stretchOn ? 'stretch' : yogaOn ? 'yoga' : 'lift';
      const DEFAULT_ICON = { lift: null, cycle: null, stretch: 'lunge', yoga: 'flower', run: null };
      const ridden = (t: T) => t === 'cycle' || t === 'run';
      const pick = (t: T) => {
        const kind = t === 'stretch' || t === 'yoga' ? t : 'main';
        const icon = (st.icons || {})[listKey];
        // Its icon follows the type when it was the last type's own (or none), not when it was picked by hand.
        const ownIcon = icon == null || ['h', 'bike', 'lunge', 'flower', 'run'].includes(icon);
        logic.s({
          ...(creating ? { newType: ridden(t) ? 'cycle' : 'lift' } : {}),
          workoutKinds: Object.assign({}, st.workoutKinds, { [listKey]: kind }),
          rRun: ridden(t) ? t === 'run' : null,
          ...(creating && ownIcon ? { icons: Object.assign({}, st.icons, { [listKey]: DEFAULT_ICON[t] }) } : {}),
          retype: false,
        });
      };
      const can = (t: T) => (creating ? true : srcAct && srcAct.ride ? ridden(t) : !ridden(t));
      return {
        // Chosen already, when coming back to change it: the one it is now.
        selected: creating && !st.newType ? null : cur,
        stretch: logic.model.stretchReady,
        yoga: logic.model.yogaReady,
        run: runReady,
        can: { lift: can('lift'), cycle: can('cycle'), stretch: can('stretch'), yoga: can('yoga'), run: can('run') },
        pick,
      };
    })(),
    // The type chip beside its length goes back to "What kind of workout?" to change it; Back returns to the editor.
    retyping: !!st.retype,
    openRetype: () => logic.s({ retype: true }),
    closeRetype: () => logic.s({ retype: false }),
    needsType: st.screen === 'edit' && ((creating && !st.newType) || !!st.retype),
    rideLockNote: rideDone ? 'Done · the plan stays as it was' : ridePast ? 'Past ' + rideWord + ' · the plan stays as it was' : '',
    rideWord,
    ridePlanEdit: isCycleView && (creating || ridePlanOpen),
    ridePlanStatic: isCycleView && !creating && !ridePlanOpen,
    planDistText: rDist ? rDist + ' mi' : '—',
    planElevText: rElev ? rElev + ' ft' : '—',
    planDurText: plannedMin
      ? minText(plannedMin)
      : '—',
    isLift: !isCycleView,
    rideDistance: rDist,
    rideElev: rElev,
    rideZone: st.rZone || (savedRide && savedRide.zone) || DEFAULT_ZONE,
    rideHours: rHrs,
    rideMins: rMins,
    setDistance: (e) => logic.s({ rDist: numericOnly(e.target.value) }),
    setElev: (e) => logic.s({ rElev: digitsOnly(e.target.value) }),
    actDistance: aDist,
    actElev: aElev,
    actHours: aHrs,
    actMins: aMins,
    setActDistance: (e) => logic.s({ aDist: numericOnly(e.target.value) }),
    setActElev: (e) => logic.s({ aElev: digitsOnly(e.target.value) }),
    setActHours: (e) => logic.s({ aHrs: digitsOnly(e.target.value).slice(0, 2) }),
    setActMins: (e) => {
      const v = digitsOnly(e.target.value).slice(0, 2);
      logic.s({ aMins: v });
    },
    rollActMins: () => {
      const r = rollMinutes(aHrs, aMins);
      if (r) logic.s({ aHrs: r.hrs, aMins: r.mins });
    },
    plannedDist: rDist ? 'Planned ' + rDist + ' mi' : 'No planned distance',
    plannedElev: rElev ? 'Planned ' + rElev + ' ft' : 'No planned elevation',
    plannedDur: plannedMin
      ? 'Planned ' + minText(plannedMin)
      : 'No planned duration',
    plannedDistPh: rDist || '0',
    plannedElevPh: rElev || '0',
    ridePctLabel: ridePct != null ? ridePct + '% of plan' : rideDone ? 'Completed' : 'Not started',
    rideBarPct: ridePct == null ? 0 : Math.min(100, ridePct),
    rideNote:
      ridePct == null
        ? runView
          ? 'Enter how far you went — a partial run still counts.'
          : 'Enter what you rode — a partial ride still counts.'
        : ridePct >= 100
          ? runView
            ? 'Full distance covered. Plan met.'
            : 'Full route ridden. Plan met.'
          : ridePct + '% of the planned distance. The rest stays on the plan.',
    rideMet: ridePct != null && ridePct >= 100,
    setHours: (e) => logic.s({ rHrs: digitsOnly(e.target.value).slice(0, 2) }),
    setMins: (e) => {
      const v = digitsOnly(e.target.value).slice(0, 2);
      logic.s({ rMins: v });
    },
    rollMins: () => {
      const r = rollMinutes(rHrs, rMins);
      if (r) logic.s({ rHrs: r.hrs, rMins: r.mins });
    },
    setRideZone: (zone) => logic.s({ rZone: zone }),
    // No longer picked by hand: a workout's target areas are whatever its exercises target, combined.
    hasTargetAreas: picked.length > 0,
    targetAreaPills: picked,
    addOpen: !!st.addOpen,
    addLib: st.addMode !== 'new' && st.addMode !== 'photo',
    addNew: st.addMode === 'new',
    addPhoto: st.addMode === 'photo',
    openAdd: () => logic.s({ addOpen: true, addMode: 'lib', pickQ: '', pickAll: false, pickAreas: picked, addNote: null }),
    closeAdd: () => logic.s({ addOpen: false, addNote: null }),
    addMode: (st.addMode === 'new' || st.addMode === 'photo' ? st.addMode : 'lib') as 'lib' | 'new' | 'photo',
    // "Create new" starts with real values (3 × 10, 60 sec rest), as in the Spellbook; weight starts empty.
    setAddMode: (mode: 'lib' | 'new' | 'photo') =>
      logic.s(mode === 'new' ? { addMode: mode, ...draftOpened(st) } : { addMode: mode }),
    // "From a photo": what the panel needs to show exercises for a piece of equipment and add the ones ticked. The
    // photo, the coach's answer and the ticks live in the panel itself (PhotoAdd.tsx); only adding touches the workout.
    photoAdd: {
      // The workout's own areas: results start on the first, and the coach puts it first.
      areas: picked,
      workoutName: (selName || '').trim(),
      // Exercises that could still go in, for picking equipment without a photo.
      addable: () => libraryFor(),
      // Already in this workout (by its name without a side), so it's left out of the results.
      inWorkout: (name: string) => selList.some((x) => splitSide(x.name).base.toLowerCase() === name.trim().toLowerCase()),
      // Puts the ticked ones in, each side for one done a side at a time. A Spellbook one goes in as it is there; a new
      // one with 3 × 10 and 60 sec rest, and is saved to the Spellbook too.
      add: (picks: { name: string; areas: string[]; muscles: string[]; equipment: string[] }[]) => {
        const lib = libraryFor();
        const items: any[] = [];
        const fresh: any[] = [];
        const names: string[] = [];
        picks.forEach((p) => {
          const hit = lib.find((e) => e.name.toLowerCase() === p.name.trim().toLowerCase());
          if (hit) {
            items.push(...forWorkout(hit));
            names.push(hit.name);
            return;
          }
          if (selList.some((x) => splitSide(x.name).base.toLowerCase() === p.name.trim().toLowerCase())) return;
          const item = {
            name: p.name.trim(),
            sets: '3 × 10',
            weight: '—',
            rest: '60 sec',
            i: 'h',
            areas: p.areas,
            ...(equipmentKnown(logic.model) ? { equipment: p.equipment } : {}),
            ...(musclesKnown(logic.model) ? { muscles: p.muscles.length ? p.muscles : null } : {}),
          };
          fresh.push(item);
          items.push(...forWorkout(item));
          names.push(item.name);
        });
        if (!items.length) return;
        logic.s({ ...putIn(items), ...addedPatch(names.length === 1 ? names[0] + ' added.' : plural(names.length, 'exercise') + ' added.') });
        if (fresh.length) logic.save(() => Promise.all(fresh.map((e) => db.createLibraryExercise(e))), {}, true);
      },
    },
    // "Browse the full Spellbook": opens the real Spellbook, remembering this workout so "Add to workout" there puts
    // the exercise here and comes back. The names already in it let the Spellbook mark those "In workout".
    // It arrives narrowed to this workout's target areas, like the short list here; the person's own filter comes
    // back when picking ends.
    browseArsenal: () =>
      logic.nav({
        screen: 'arsenal',
        arsenalView: 'exercises',
        addOpen: false,
        monthOpen: false,
        arsenalAreas: picked.length ? picked : st.arsenalAreas || [],
        arsenalPick: {
          key: listKey,
          names: selList.map((e) => e.name),
          title: selName,
          prevAreas: st.arsenalAreas || [],
        },
      }),
    // Says what the list below is narrowed to, e.g. "Showing exercises for Chest, Arms and Shoulders", with a way out.
    libraryFilterNote: narrowToAreas ? 'Showing exercises for ' + areaWords(pickAreas) + '.' : '',
    libraryShowAll: () => logic.s({ pickAll: true }),
    libraryCanNarrow: pickAreas.length > 0 && !!st.pickAll,
    libraryNarrowLabel: 'Only ' + areaWords(pickAreas),
    libraryNarrow: () => logic.s({ pickAll: false }),
    pickQuery: st.pickQ || '',
    setPickQuery: (e) => logic.s({ pickQ: e.target.value }),
    clearPickQuery: () => logic.s({ pickQ: '' }),
    libraryEmpty: pickable.length === 0,
    // Searched for one that isn't there: make it, under that name.
    createFromSearch:
      pickQ && pickable.length === 0
        ? {
            label: 'Create “' + (st.pickQ || '').trim() + '”',
            go: () => logic.s({ addMode: 'new', ...draftOpened(st), dName: st.dName || (st.pickQ || '').trim() }),
          }
        : null,
    libraryEmptyNote: pickQ
      ? 'No exercises match “' + (st.pickQ || '').trim() + '”' + (narrowToAreas ? ' for ' + areaWords(pickAreas) + '.' : '.')
      : 'Everything that fits is already in this workout.',
    // Read out as the search narrows the list (the list itself changes silently).
    libraryAnnounce: !pickQ
      ? ''
      : pickable.length
        ? plural(pickable.length, 'exercise') + ' found.'
        : 'No exercises match “' + (st.pickQ || '').trim() + '”' + (narrowToAreas ? ' for ' + areaWords(pickAreas) + '.' : '.'),
    libraryMore: pickable.length > PICK_LIMIT ? plural(pickable.length - PICK_LIMIT, 'more exercise') + ' — search to find one.' : '',
    library: pickable.slice(0, PICK_LIMIT).map((e) => {
      const same = selList.filter((x) => splitSide(x.name).base === e.name);
      // Already in it once: one done a side at a time can be added again for its other side, said by name.
      const firstSide = same.length ? splitSide(same[0].name).side : null;
      const missing = same.length ? (firstSide ? otherSide(firstSide) : 'Right') : null;
      const line = exLine(e);
      return {
        name: e.name,
        builtin: !!e.builtin,
        detail: missing
          ? 'In this workout · ' + missing.toLowerCase() + ' side missing'
          : oneSided(e.name)
            ? 'Each side' + (line ? ' · ' + line : '')
            : line,
        addAria: missing ? 'Add the ' + missing.toLowerCase() + ' side of ' + e.name : 'Add ' + e.name + ' to workout',
        // Same as the Spellbook: the row opens the exercise, "+" adds it. Back returns here with this panel still open.
        // An exercise only drafted in this visit has no saved page yet, so it can only be added.
        open: e.id ? () => logic.nav({ screen: 'exercise', exerciseId: e.id }) : null,
        // Adding keeps the list open for the next one; the added exercise leaves the list and joins the workout above.
        add: () => {
          // Twice at most, once for each side, and only for one done a side at a time. (A second tap before the list
          // updates sets the same state again.)
          if (same.length >= 2 || (same.length && !oneSided(e.name))) return;
          if (!same.length) {
            const both = forWorkout(e);
            return logic.s({
              ...putIn(both),
              ...addedPatch(e.name + (both.length > 1 ? ' added for the left and right sides.' : ' added.')),
            });
          }
          // Already in it: this one is for the other side. The first is labeled Left if it has no side yet, and the
          // new one goes right after it, with the same sets, weight and rest.
          const first = same[0];
          const firstName = firstSide ? first.name : withSide(e.name, 'Left');
          const newName = withSide(e.name, missing!);
          const relabeled = relabel(first.name, firstName);
          const copy = Object.assign({}, first, { name: newName, id: undefined });
          const order = selList.map((x) => (x.name === first.name ? firstName : x.name));
          order.splice(order.indexOf(firstName) + 1, 0, newName);
          logic.s({
            ...putIn([copy], relabeled),
            exOrder: Object.assign({}, st.exOrder, { [listKey]: order }),
            ...addedPatch(e.name + ' added for the ' + missing!.toLowerCase() + ' side.'),
          });
        },
      };
    }),
    addNote: st.addNote && st.addNote.key === listKey ? st.addNote.text : '',
    // Just taken out: says so under the list, with a way to put it back.
    undoNote: st.undoRemove && st.undoRemove.key === listKey ? st.undoRemove.text : '',
    undoRemove: () => st.undoRemove && logic.s({ ...st.undoRemove.prev, undoRemove: null, announce: 'Put back.' }),
    dismissUndo: () => logic.s({ undoRemove: null }),
    draftName: st.dName || '',
    draftSets: st.dSets || '',
    draftReps: st.dReps || '',
    draftWeight: st.dWeight || '',
    draftRest: st.dRest || '',
    setName: (e) => logic.s({ dName: e.target.value }),
    setSets: (e) => logic.s({ dSets: digitsOnly(e.target.value) }),
    setReps: (e) => logic.s({ dReps: digitsOnly(e.target.value) }),
    // Reps or a time for each set, once the time can be saved.
    draftTime: logic.model.holdReady
      ? {
          on: st.dTime !== undefined,
          value: st.dTime || '',
          onSwitch: (on: boolean) => logic.s({ dTime: on ? st.dTime || '30' : undefined }),
          onChange: (e) => logic.s({ dTime: digitsOnly(e.target.value) }),
        }
      : null,
    setWeight: (e) => logic.s({ dWeight: numericOnly(e.target.value) }),
    draftBand: draftBand(st, logic.model, (patch) => logic.s(patch)),
    draftWeighted: draftWeighted(st, logic.model),
    setRest: (e) => logic.s({ dRest: digitsOnly(e.target.value) }),
    draftAreas: areaToggles(st.dAreas || [], (dAreas) => logic.s({ dAreas })),
    // The muscles under each area picked, once the database can keep them; guessed from the name until picked.
    draftMuscles: musclesKnown(logic.model)
      ? muscleChoice(st.dName || '', st.dAreas || [], st.dMuscles, (dMuscles) => logic.s({ dMuscles }))
      : null,
    // A new exercise's equipment: one row that opens to the picker, as in the exercise editor. Only once the database
    // has equipment at all.
    draftEquipment: !equipmentKnown(logic.model)
      ? null
      : {
          open: !!st.dEquipOpen,
          toggle: () => logic.s({ dEquipOpen: !st.dEquipOpen }),
          summary: (st.dEquip || []).length ? st.dEquip.join(', ') : 'Bodyweight',
          groups: equipmentToggles(st.dEquip || [], (dEquip) => logic.s({ dEquip })),
        },
    iconGrid: {
      value: st.dIcon || 'h',
      onChange: (name) => logic.s({ dIcon: name }),
      options: iconOptions(),
    },
    draftNameError,
    commitDisabled: !draftReady(st, clash),
    // Why the button is off, when it is (a name clash says so on the field itself).
    draftHint: clash ? '' : draftHint(st),
    // "Each side": guessed from the name as it's typed, until it's switched by hand.
    draftSided: st.dSided ?? oneSided(st.dName || ''),
    setDraftSided: (on: boolean) => logic.s({ dSided: !!on }),
    // Like adding from the list: in it goes (for both sides, if it's done on each side), and the panel stays open on
    // the list for the next one.
    commitNew: () => {
      if (!draftReady(st, clash)) return;
      const item = draftItem(st, logic.model);
      const both = forWorkout(item, st.dSided ?? oneSided(item.name));
      logic.s({
        ...putIn(both, {}, true),
        addMode: 'lib',
        ...DRAFT_CLEARED,
        ...addedPatch(item.name + (both.length > 1 ? ' added for the left and right sides.' : ' added.')),
      });
    },
    iconsOpen: !!st.iconsOpen,
    toggleIcons: () => logic.s({ iconsOpen: !st.iconsOpen }),
    workoutIcoSvg: iconSvg(wIcon, wColorSet),
    workoutIconGrid: {
      value: wIcon,
      onChange: (name) => logic.s({ icons: Object.assign({}, st.icons, { [listKey]: name }) }),
      options: iconOptions(wColorSet),
    },
    iconColors: {
      value: wColor,
      onChange: (c) => logic.s({ iconColors: Object.assign({}, st.iconColors, { [listKey]: c }) }),
      options: ICON_COLORS.map((c, i) => ({ value: c, label: ICON_COLOR_NAMES[i], color: themed(c) })),
    },
    eName: selName,
    eNotes: notesVal,
    setNotes: (e) => logic.s({ notes: Object.assign({}, st.notes, { [listKey]: e.target.value }) }),
    areaPills: selRide ? [selRide.zone || DEFAULT_ZONE] : picked,
    needs: selRide ? null : needsLine(selList),
    inSeries: !!(selAct && selAct.series),
    // A program's session repeats as the program does: a weekly series on top would double it up.
    canRepeat: !tplMode && !(selAct && (selAct.series || selAct.program)),
    copy: copyVals,
    // Asked by Save when copying a session whose logged sets differ from its plan; the answer saves.
    copyAsk:
      copyOffers.length && st.copyAsk && !copyAnswered
        ? copyAskVals(copyOffers, {
            day: (() => {
              const own = selAct && logic.model.entries.find((x) => x.av.id === selAct.id);
              return own ? shortDay(isoDate(own.iso)) : '';
            })(),
            more: !!st.copyAsk.more,
            showMore: () => logic.s({ copyAsk: { ...st.copyAsk, more: true } }),
            use: () => {
              logic.s({ copyAsk: { ...st.copyAsk, use: true } });
              logic.renderVals().saveWorkout();
            },
            keep: () => {
              logic.s({ copyAsk: { ...st.copyAsk, use: false } });
              logic.renderVals().saveWorkout();
            },
            close: () => logic.s({ copyAsk: null }),
            busy: logic.busy('workout'),
          })
        : null,
    // The program a session is part of, and where in it, opening the program.
    eProgram:
      !creating && selAct && selAct.program
        ? {
            label: selAct.program.name + ' · ' + programPlace(selAct.program),
            open: selAct.program.programId
              ? (() => {
                  const id = selAct.program.programId;
                  return () => logic.nav({ screen: 'program', programId: id, programOpenBlocks: {}, programStart: null, programShareOpen: false });
                })()
              : null,
          }
        : null,
    // The series' own day, not this session's date (which may have just been moved in this editor).
    seriesNote:
      'Part of a weekly series: it repeats every ' +
      seriesDayNames +
      '. To stop the repeats, tap “Weekly series” on this session’s page.',
    // The Weekly series chip opens a panel saying when it repeats, with End series in it (which still asks first).
    seriesOpen: !!st.seriesOpen,
    toggleSeries: () => logic.s({ seriesOpen: !st.seriesOpen }),
    closeSeries: () => logic.s({ seriesOpen: false }),
    seriesRepeats: 'Repeats every ' + seriesDayNames + '.',
    endSeries: () => {
      const sid = selAct && selAct.series;
      if (!sid) return;
      return logic.s({
        seriesOpen: false,
        confirm: {
          kind: 'series',
          sid,
          days: (selAct && selAct.seriesDays) || [],
          title: 'End this weekly series?',
          body:
            'Its repeats still ahead come off the calendar. This one, past ones, and any you’ve started or written about stay.',
          label: 'End series',
        },
      });
    },
    eNamePlaceholder: creating,
    eNameStatic: !creating,
    setNewName: (e) => logic.s({ newName: e.target.value }),
    // Enter in the name field does nothing. Focus stays put: blurring it would leave focus on the page itself, where
    // a screen reader loses its place and the next Escape leaves the editor.
    commitOnEnter: (e) => {
      if (e.key === 'Enter') e.preventDefault();
    },
    setEditName: (e) => logic.s({ renames: Object.assign({}, st.renames, { [baseName]: e.target.value }) }),
    eEyebrow: tplWeek ? 'Editing · ' + tplWeek : tplMode ? 'Editing saved workout' : st.editing ? 'Editing workout' : 'New workout',
    eSaveLabel: saving
      ? 'Saving…'
      : tplMode
        ? 'Save changes'
        : st.editing
        ? copyTo.length
          ? 'Save and copy to ' + plural(copyTo.length, 'day')
          : 'Update workout'
        : creating && st.schedule === false
          ? 'Save to Spellbook'
          : 'Save workout',
    // Cancel is the same as Back everywhere: it asks first if anything would be lost. Deleting a session is its own
    // button, apart from Cancel, so one can't be mistaken for the other.
    footerSecondary: () => (workoutDraftDirty(st) ? logic.s({ leaveOpen: true }) : logic.back()),
    canDeleteSession: !creating && !tplMode,
    deleteSession: () =>
      logic.s({
        confirm: {
          kind: 'workout',
          title: 'Delete this workout?',
          body:
            '"' +
            selName +
            '" on ' +
            monDay(selDate) +
            (DIARY[idOf(srcAct)]
              ? ' will be removed from your plan, along with your chronicle entry for it.'
              : ' will be removed from your plan.') +
            " This can't be undone.",
          label: 'Delete workout',
        },
      }),
    // The "leave?" question says what's at stake: a workout not saved yet, or changes to one that is.
    leaveTitle: creating ? 'Keep this workout?' : 'Keep your changes?',
    leaveBody: creating
      ? "You've started a new workout. Save it, or discard it."
      : "You've edited this workout. Save what you changed, or leave it as it was.",
    leaveDiscardLabel: creating ? 'Discard workout' : 'Discard changes',
    leaveSaveLabel: creating ? 'Save workout' : 'Save changes',
    leaveOpen: !!st.leaveOpen,
    tryLeave: () => {
      if (!workoutDraftDirty(st)) return logic.back();
      logic.s({ leaveOpen: true });
    },
    // Closing the dialog without choosing (Escape, the X, clicking outside) means "changed my mind, stay here" —
    // never treated as "discard", so a stray dismissal can't lose anything.
    stayHere: () => logic.s({ leaveOpen: false, pendingNav: null }),
    dateOpen: !!st.dateOpen,
    // Opens on the month of the workout's date; its arrows only change what the picker shows.
    toggleDate: () => logic.s({ dateOpen: !st.dateOpen, pickM: null, pickFocus: null }),
    pickMonthName: MONTHS[mod12(pickM)] + (Math.floor(pickM / 12) ? ' ' + new Date(Y, pickM, 1).getFullYear() : ''),
    pickPrevMonth: () => logic.s({ pickM: pickM - 1 }),
    pickNextMonth: () => logic.s({ pickM: pickM + 1 }),
    pickerCells,
    saveLeave: () => {
      logic.s({ leaveOpen: false });
      logic.renderVals().saveWorkout();
    },
    saveWorkout: () => {
      // Pressed while it can't save (it stays focusable, so it can say why): what's missing is read out.
      if (nameClash || needsName || needsExercise || badCounts) {
        const why = logic.renderVals();
        return logic.s({ leaveOpen: false, pendingNav: null, announce: why.nameError || why.saveHint || '' });
      }
      if (saving) return;
      const cleared = EDIT_OVERLAYS;
      if (!creating) {
        // Copying with logged sets that differ from the plan: Save asks which numbers the copies get first.
        if (copyOffers.length && !copyAnswered) return logic.s({ copyAsk: { more: false, use: null } });
        // Its saved exercises, under any new names given here (owned, from derive).
        const byName = (n) => owned.find((e) => e.name === n);
        // Added in this visit and still in it: one taken out again isn't saved.
        const kept = added.filter((a) => gone.indexOf(a.name) === -1);
        const prefix = listKey + '|';
        const update = Object.keys(st.fields || {})
          .filter((k) => k.indexOf(prefix) === 0)
          .map((k) => ({ ex: byName(k.slice(prefix.length)), patch: st.fields[k] }))
          .filter((u) => u.ex && u.ex.id)
          .map((u) => ({
            id: u.ex.id,
            patch: Object.assign(
              {},
              u.patch,
              iconPick(u.ex.name) ? { i: iconPick(u.ex.name) } : {},
            ),
          }));
        // Renamed here (labeled Left when the other side was added): saved as a new name, unless it was taken out.
        Object.entries((st.exRenames || {})[listKey] || {}).forEach(([, to]) => {
          const ex = byName(to);
          if (!ex || !ex.id || gone.indexOf(to) !== -1) return;
          const u = update.find((x) => x.id === ex.id);
          if (u) u.patch = Object.assign({}, u.patch, { name: to });
          else update.push({ id: ex.id, patch: { name: to } });
        });
        Object.keys(st.exIcons || {})
          .filter((k) => k.indexOf(prefix) === 0)
          .forEach((k) => {
            const ex = byName(k.slice(prefix.length));
            if (ex && ex.id && !update.some((u) => u.id === ex.id)) update.push({ id: ex.id, patch: { i: st.exIcons[k] } });
          });
        const moved = st.editKey && st.editKey !== mi + '-' + selDay;
        const actualEdited = st.aDist != null || st.aElev != null || st.aHrs != null || st.aMins != null;
        const newName = ((st.renames || {})[baseName] || '').trim();
        const notes = (st.notes || {})[listKey];
        const rideEdited = !!selRide && [st.rDist, st.rElev, st.rHrs, st.rMins, st.rZone, st.rRun].some((v) => v != null);
        // Exercises ticked in the editor. A finished session stays completed while ticks change; otherwise it's done
        // once all are ticked.
        const ticked = st.editDone ? st.editDone.filter((n) => selList.some((e) => e.name === n)) : null;
        // The copies, once the edit is saved: of the workout the session is on by then, so they have the edit.
        const saveCopies = (r?) => (copyTo.length ? db.copySession(selAct.id, copyTo, copyChanges).then(() => r) : Promise.resolve(r));
        const saveTicks = (r?) =>
          (ticked
            ? db.setExercisesDone(
                selAct.id,
                ticked,
                (selList.length > 0 && ticked.length === selList.length) || !!ctx.actualMinutes(selAct),
              )
            : Promise.resolve()
          ).then(() => r);
        // Dragged into a new order: the whole list's names go with the save, in that order.
        const reordered =
          selList.map((e) => e.name).join('\n') !==
          owned
            .concat(added)
            .filter((e) => gone.indexOf(e.name) === -1)
            .map((e) => e.name)
            .join('\n');
        const edit = {
          entryId: selAct.id,
          workoutId: selAct.workoutId,
          name: newName && newName !== baseName ? newName : undefined,
          icon: (st.icons || {})[listKey],
          iconColor: (st.iconColors || {})[listKey],
          notes: notes != null && notes !== (selAct.notes || '') ? notes : undefined,
          ride: rideEdited
            ? {
                dist: rDist,
                elev: rElev,
                zone: st.rZone || selRide.zone || DEFAULT_ZONE,
                minutes: plannedMin,
                ...(runReady ? { run: runView } : {}),
              }
            : null,
          moveTo: moved ? isoOf(new Date(Y, mi, selDay)) : undefined,
          actual:
            selRide && actualEdited
              ? { dist: aDist, elev: aElev, minutes: toMinutes(aHrs, aMins) }
              : null,
          exercises: {
            update,
            removeIds: gone
              .map((n) => byName(n))
              .filter((e) => e && e.id)
              .map((e) => e.id),
            // As the editor shows them: with any edits made after adding (sets, weight, a band level) and icon picked.
            add: kept.map((a) => {
              const shown = selList.find((x) => x.name === a.name) || a;
              return plainExercise(iconPick(shown.name) ? { ...shown, i: iconPick(shown.name) } : shown);
            }),
            order: reordered ? selList.map((e) => e.name) : undefined,
          },
          repeatDates: st.repeat && !selAct.series ? repeatsAfter(baseName).map(isoOf) : [],
          repeatDays: st.repeat && !selAct.series ? repeatDays : [],
          // Only a flag the database has: without the stretches migration there's no stretch to clear.
          warmup: warmupChanged ? warmupOn : undefined,
          stretch: kindChanged && stretchReady ? stretchOn : undefined,
          yoga: kindChanged && yogaReady ? yogaOn : undefined,
          durationMinutes: !selRide && lengthChanged ? estMin : undefined,
        };
        // Normally back to the workout's own detail screen; if a nav click was waiting on this save, go there instead.
        // Either way this session stays the selected one, even if it moved to a day that already had a workout.
        // Back where the editor was opened from: its own history entry is left behind with it.
        const after = Object.assign(
          st.pendingNav ? NAV_DESTINATIONS[st.pendingNav] : { screen: 'detail', hist: (st.hist || []).slice(0, -1) },
          cleared,
          { entryId: selAct.id, tplConfirm: null },
          // Today's changes from the exercise sheet are in the saved workout now (Edit started from them): the set
          // card follows what was saved.
          {
            setSaved: Object.fromEntries(Object.entries(st.setSaved || {}).filter(([k]) => k.indexOf(listKey + '|') !== 0)),
            liveEx: Object.fromEntries(Object.entries(st.liveEx || {}).filter(([k]) => k.indexOf(listKey + '|') !== 0)),
          },
          st.pendingNav
            ? {}
            : noticePatch(
                'Changes saved.' +
                  (edit.repeatDates.length
                    ? ' Repeats every ' + dayNames(repeatDays) + ', ' +
                      plural(edit.repeatDates.length, 'more session') + ' on the calendar.'
                    : '') +
                  (copyTo.length ? ' Copied to ' + copyList + (copyChanges.length ? ' with what you did.' : '.') : ''),
                'detail',
              ),
        );
        // The date, the ride you logged and repeating belong to this session. Anything else changes the workout,
        // which other sessions (and the Spellbook) share.
        const changesWorkout =
          edit.name !== undefined ||
          edit.icon !== undefined ||
          edit.iconColor !== undefined ||
          edit.notes !== undefined ||
          !!edit.ride ||
          update.length > 0 ||
          edit.exercises.removeIds.length > 0 ||
          kept.length > 0 ||
          reordered ||
          kindChanged ||
          warmupChanged;
        // "Only this workout", and a change to the session's date or ride logged: kept on the phone first and shown at
        // once, then sent, so a weak signal doesn't lose it (workout editor spec, rules 35–38). The session goes onto a
        // copy of its own with exactly the list shown, as a swap does, so saving it again is always right. Copying to
        // other days and repeating still need the connection, as before.
        const onPhone = !copyTo.length && !edit.repeatDates.length;
        const phoneTicks = () => {
          const completed = (names: string[]) => (selList.length > 0 && names.length === selList.length) || !!ctx.actualMinutes(selAct);
          if (ticked) return { names: ticked, completed: completed(ticked) };
          // An exercise renamed here keeps its tick under its new name.
          const was: string[] = (st.done || {})[listKey] || [];
          const to: Record<string, string> = {};
          update.forEach((u) => {
            const from = (EXV[baseKey] || []).find((x) => x.id === u.id)?.name;
            const now = (u.patch as any).name || byName(from)?.name;
            if (from && now && now !== from) to[from] = now;
          });
          Object.entries((st.exRenames || {})[listKey] || {}).forEach(([from, now]) => (to[from] = now as string));
          if (!was.some((n) => to[n])) return null;
          const names = was.map((n) => to[n] || n);
          return { names, completed: completed(names) };
        };
        const shown = () => selList.map((e) => (iconPick(e.name) ? { ...e, i: iconPick(e.name) } : e));
        // `withList`: Only this workout (the session's own copy, with the list shown). `toWorkout`: the choice that
        // changes the workout itself, with the weights to carry to a program's later workouts (`carry`).
        const saveOnPhone = (withList: boolean, toWorkout?: { carry?: { runId: string; weights: any[] } }) => {
          // A change still waiting shows this session on a list that's only on this phone: the workout itself can be
          // changed once that has synced (Only this workout works either way).
          if (toWorkout && logic.hasWaitingList(selAct.id))
            return logic.fail(new Error('Your last change to this workout hasn’t synced yet. Save this as “Only this workout”, or try again once it has.'));
          const t = phoneTicks();
          const onEntry = db.entryPatch(edit);
          const carry = toWorkout?.carry;
          return logic.saveOnPhone(
            'workout',
            selAct.id,
            {
              ...(withList ? { swap: shown() } : {}),
              ...(withList || Object.keys(onEntry).length ? { patch: { workout: withList ? db.workoutPatch(edit) : {}, entry: onEntry } } : {}),
              ...(toWorkout ? { template: { edit, todayIso, list: shown(), workout: db.workoutPatch(edit) } } : {}),
              ...(carry && carry.weights.length
                ? { spread: [{ runId: carry.runId, entryId: selAct.id, todayIso, weights: carry.weights }] }
                : {}),
              ...(t ? { ticks: t } : {}),
            },
            after,
          );
        };
        // The question's counts come from the server; with a weak signal it still opens, with plainer wording.
        const scopeOr = <T,>(read: Promise<T>, fallback: T) => read.catch((e) => (logic.isUnreachable(e) ? fallback : Promise.reject(e)));
        // A saved workout, edited from the Spellbook: saved the way the Spellbook always has, asking whether sessions
        // still ahead should follow (or saving it as a new workout). Then back to the saved workout's page.
        if (tplMode) {
          const id = selAct.workoutId;
          const tplEdit = Object.assign({}, edit, { entryId: '', moveTo: undefined, actual: null, repeatDates: [] });
          // A program's own workout goes back to its program's page instead.
          const inProgram = programOfWorkout(logic.model, id);
          const backScreen = inProgram ? ('program' as const) : ('template' as const);
          const back = Object.assign({}, cleared, {
            screen: backScreen,
            templateId: inProgram ? null : id,
            programId: inProgram ? inProgram.program.id : st.programId,
            editTemplate: null,
            editing: false,
            tplConfirm: null,
            hist: (st.hist || []).slice(0, -1),
          });
          if (!changesWorkout) return logic.s(back);
          // "Save as a new workout" is named in the dialog: the name typed here if it's new, else "<name> (copy)".
          const taken = (n) => logic.model.workouts.some((w) => sameName(w.name, n));
          let copyName = (edit.name || '').trim();
          if (!copyName || taken(copyName)) {
            copyName = baseName + ' (copy)';
            for (let n = 2; taken(copyName); n++) copyName = baseName + ' (copy ' + n + ')';
          }
          const apply = (mode, updateUpcoming, name) =>
            logic.saveOnce(
              'workout',
              () =>
                db.updateWorkoutTemplate(mode === 'new' && name ? Object.assign({}, tplEdit, { name }) : tplEdit, {
                  mode,
                  updateUpcoming,
                  todayIso,
                }),
              (r) =>
                Object.assign(
                  {},
                  back,
                  r && r.created
                    ? inProgram
                      ? noticePatch('“' + (name || copyName) + '” saved as a new workout in your Spellbook.', backScreen)
                      : { templateId: r.workoutId, ...noticePatch('“' + (name || copyName) + '” saved as a new workout.', 'template') }
                    : noticePatch('“' + (edit.name || baseName) + '” saved.', backScreen),
                ),
            );
          // Asked every time, so "Save as a new workout" is always there; the upcoming switch shows only when
          // there are upcoming sessions.
          return db
            .countUpcoming(id, todayIso)
            .then((count) =>
              logic.s({
                tplConfirm: {
                  count,
                  name: baseName,
                  sessions: logic.model.entries.filter((x) => x.av.name === baseName).length,
                  choice: 'update',
                  upcoming: true,
                  copyName,
                  apply,
                },
              }),
            )
            .catch((e) => logic.fail(e));
        }
        if (!changesWorkout)
          return onPhone ? saveOnPhone(false) : logic.saveOnce('workout', () => db.updateWorkout(edit).then(saveTicks).then(saveCopies), after);
        const workoutName = baseName;
        // A session of a program's run: the choice is this session or the rest of the plan. Weights changed here move
        // every later workout in the plan that has the same exercise by as much; any other change goes to this workout's later
        // sessions, as for a saved workout. Done sessions, and those before this one, keep what they had.
        const plan = selAct.program;
        if (plan && plan.runId) {
          const weights = Object.keys(st.fields || {})
            .filter((k) => k.indexOf(prefix) === 0 && st.fields[k] && st.fields[k].weight != null)
            .map((k) => ({ ex: byName(k.slice(prefix.length)), weight: String(st.fields[k].weight) }))
            .filter((u) => u.ex && u.ex.id && u.weight !== (u.ex.weight || ''))
            .map((u) => ({ name: u.ex.name, weight: u.weight, from: u.ex.weight || '' }));
          const otherChange =
            edit.name !== undefined ||
            edit.icon !== undefined ||
            edit.iconColor !== undefined ||
            edit.notes !== undefined ||
            !!edit.ride ||
            // The opened exercises carry all their fields, so only the ones that differ count.
            update.some((u) => {
              const ex = owned.find((e) => e.id === u.id) || {};
              return Object.keys(u.patch).some((f) => f !== 'weight' && JSON.stringify(u.patch[f] ?? '') !== JSON.stringify(ex[f] ?? ''));
            }) ||
            edit.exercises.removeIds.length > 0 ||
            kept.length > 0 ||
            reordered ||
            kindChanged ||
            warmupChanged;
          return (weights.length ? scopeOr(db.planWeightScope(plan.runId, selAct.id, todayIso, weights), null) : Promise.resolve(null))
            .then((scope) => {
              const names = weights.map((w) => splitSide(w.name).base).filter((n, i, a) => a.indexOf(n) === i);
              const one = weights.length === 1 || names.length === 1;
              // "goes up 5 lb": each later week moves by as much, so a heavier week stays heavier (rule 31).
              const by = db.weightStep(weights[0]);
              const moves = by && by.step ? ' goes ' + (by.step > 0 ? 'up ' : 'down ') + Math.abs(by.step) + ' ' + by.unit : ' goes to ' + weights[0].weight;
              const later =
                scope && scope.count
                  ? (one
                      ? names[0] + moves + ' in the ' + plural(scope.count, 'later workout') +
                        ' that ' + (scope.count === 1 ? 'has' : 'have') + ' it'
                      : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] +
                        ' each move by as much as you changed them in the ' + plural(scope.count, 'later workout') + ' that ' +
                        (scope.count === 1 ? 'has' : 'have') + ' them') +
                    (scope.last ? ', through ' + monDay(new Date(scope.last + 'T00:00')) : '') + '.'
                  : '';
              const description = later
                ? later +
                  (otherChange ? ' Your other changes go to the later “' + workoutName + '” sessions.' : '') +
                  ' Done workouts keep ' + (otherChange ? 'the old version.' : 'their weights.')
                : 'Changes the later “' + workoutName + '” sessions too. Done ones keep the old version.';
              logic.s({
                tplConfirm: {
                  name: workoutName,
                  count: 0,
                  choice: scope && scope.count ? 'update' : 'new',
                  upcoming: true,
                  body: '“' + workoutName + '” is part of ' + plan.name + '.',
                  options: [
                    { value: 'new', title: 'Only this workout', description: 'The rest of the plan stays as it is.' },
                    { value: 'update', title: 'This workout and later ones', description },
                  ],
                  apply: (mode) =>
                    onPhone
                      ? mode === 'new'
                        ? saveOnPhone(true)
                        : saveOnPhone(false, { carry: { runId: plan.runId, weights } })
                      : logic.saveOnce(
                          'workout',
                          () =>
                            db
                              .updateWorkoutTemplate(edit, {
                                mode: mode === 'new' ? 'session' : 'update',
                                updateUpcoming: true,
                                todayIso,
                              })
                              .then((r) =>
                                mode === 'new' ? r : db.spreadPlanWeights(plan.runId, selAct.id, todayIso, weights).then(() => r),
                              )
                              .then(saveTicks)
                              .then(saveCopies),
                          after,
                        ),
                },
              });
            })
            .catch((e) => logic.fail(e));
        }
        // The workout is shared with the Spellbook, and maybe with other sessions: ask whether the change is for this
        // session only, or for the saved workout too (and the sessions still ahead). Asked even when this is its only
        // session, since changing what was lifted today shouldn't quietly rewrite the saved workout. Past and
        // completed sessions keep the old version either way.
        // With a weak signal: the other sessions on the calendar here, without counting which are still ahead.
        const othersHere = logic.model.entries.filter((x) => x.av.workoutId === selAct.workoutId && x.av.id !== selAct.id).length;
        return scopeOr(db.sessionScope(selAct.workoutId, selAct.id, todayIso), { others: othersHere, upcoming: 0 })
          .then(({ others, upcoming }) => {
            logic.s({
              tplConfirm: {
                name: workoutName,
                count: 0,
                choice: 'new',
                upcoming: true,
                body: others
                  ? '“' + workoutName + '” has ' + plural(others, 'other session') + '.'
                  : '“' + workoutName + '” is also saved in your Spellbook.',
                options: [
                  {
                    value: 'new',
                    title: 'Only this workout',
                    description: others
                      ? 'The saved workout and its other sessions stay as they are.'
                      : 'The saved workout stays as it is.',
                  },
                  {
                    value: 'update',
                    title: 'This one and the saved workout',
                    description: others
                      ? (upcoming ? 'Also changes the ' + plural(upcoming, 'upcoming session') + '. ' : '') +
                        'Past and completed sessions keep the old version.'
                      : 'Changes “' + workoutName + '” in your Spellbook too.',
                  },
                ],
                apply: (mode) =>
                  onPhone
                    ? saveOnPhone(mode === 'new', mode === 'new' ? undefined : {})
                    : logic.saveOnce(
                        'workout',
                        () =>
                          db
                            .updateWorkoutTemplate(edit, {
                              mode: mode === 'new' ? 'session' : 'update',
                              updateUpcoming: true,
                              todayIso,
                            })
                            .then(saveTicks)
                            .then(saveCopies),
                        after,
                      ),
              },
            });
          })
          .catch((e) => logic.fail(e));
      }
      const nm = (st.newName || '').trim();
      const isRide = st.newType === 'cycle';
      // A workout is saved on its own; it only gets a session on the calendar when "Add to calendar" is on.
      const scheduled = st.schedule !== false;
      const plan = planFor(nm);
      const first = plan.dates[0] || startDate;
      return logic.saveOnce(
        'workout',
        () =>
          db.createWorkout({
            name: nm,
            isRide,
            durationMinutes: isRide ? plannedMin || RIDE_MINUTES : estMin,
            ride: isRide
              ? { dist: st.rDist || '', elev: st.rElev || '', zone: st.rZone || DEFAULT_ZONE, ...(runReady ? { run: runView } : {}) }
              : null,
            icon: (st.icons || {}).__draft || null,
            iconColor: (st.iconColors || {}).__draft || null,
            notes: notesVal,
            exercises: selList.map((e) => plainExercise(iconPick(e.name) ? { ...e, i: iconPick(e.name) } : e)),
            dates: scheduled ? plan.dates.map(isoOf) : [],
            repeatDays: scheduled && st.repeat ? repeatDays : [],
            done: scheduled && logDoneOn,
            warmup: warmupOn,
            stretch: stretchOn,
            yoga: yogaOn,
          }),
        // Normally: saved only goes back to the Spellbook's workouts, where it now is; scheduled goes to the day it
        // was put on. If a nav click was waiting on this save, go there instead — that's what was actually asked
        // for. Either way this is leaving "creating" behind, so those fields always get reset, not just by default.
        // A scheduled workout opens on its new session, which matters when that day already had a workout.
        (r) =>
          Object.assign(
            st.pendingNav
              ? NAV_DESTINATIONS[st.pendingNav]
              : Object.assign(
                  // Saved only: its own page, so it's right there (not somewhere down the Spellbook's list).
                  scheduled
                    ? { screen: 'day', ...monthPatch(relM(first)), day: first.getDate() }
                    : { screen: 'template', templateId: r.workoutId, arsenalView: 'workouts' },
                  // Scheduled: back where it started, the new-workout screen's history entry gone too. Saved only:
                  // its page takes that entry's place, so Back returns to where "New workout" was pressed.
                  scheduled ? { hist: (st.hist || []).slice(0, -1) } : {},
                ),
            NEW_WORKOUT_CLEARED,
            cleared,
            r && r.entryId ? { entryId: r.entryId } : {},
            // And it says so.
            st.pendingNav
              ? {}
              : scheduled
                ? noticePatch(
                    '“' +
                      r.name +
                      '” is on ' + plannedText(plan.dates, plan.skipped) + '. ' + (plan.dates.length > 1 ? 'Those days have quests now.' : 'That day has a quest now.'),
                    'day',
                  )
                : noticePatch('“' + r.name + '” is written into your Spellbook.', 'template'),
          ),
      );
    },
    discardLeave: () => {
      const cleared = Object.assign(
        {
          leaveOpen: false,
          creating: false,
          newType: null,
          newName: '',
          extra: Object.assign({}, st.extra, { __draft: [] }),
        },
        EDIT_OVERLAYS,
      );
      // A nav item was waiting on this: go there, same as if the draft had never been in the way. Otherwise this is
      // the in-screen Back arrow, which just steps back one screen as it always has.
      if (st.pendingNav) return logic.s(Object.assign(cleared, NAV_DESTINATIONS[st.pendingNav]));
      logic.s(cleared);
      logic.back();
    },
    // Going on more than one day, the date is where they start from.
    eDate: (manyDays ? 'From ' : '') + shortDay(selDate) + yearNote,
    // A warm-up says so on its page, beside the date.
    eKind: creating ? null : kindOf(srcAct),
    eDateAria: (manyDays ? 'Starting ' : '') + longDay(selDate) + yearNote,
    // Once finished, how long it actually took; before that, the plan.
    eTime:
      selAct && ctx.actualMinutes(selAct)
        ? 'Took ' + ctx.minText(ctx.actualMinutes(selAct))
        : isCycleView && plannedMin && (creating || st.rHrs != null || st.rMins != null)
          ? ctx.minText(plannedMin)
          : creating
          ? selList.length && st.newType !== 'cycle'
            ? '~' + estMin + ' min'
            : 'No length set'
          : !selRide && lengthChanged
            ? '~' + estMin + ' min'
            : (selAct && selAct.time) || '~50 min',
    // The workout's type, beside its length: what was picked when it was made, named as "What kind of workout?" names it.
    editType: !lift
      ? runView
        ? { label: 'Run/Walk', icon: 'run' }
        : { label: 'Cycling', icon: 'bike' }
      : stretchOn
        ? { label: 'Stretching', icon: 'lunge' }
        : yogaOn
          ? { label: 'Yoga', icon: 'flower' }
          : { label: 'Lifting', icon: 'h' },
    warmupShown,
    warmupOn,
    setWarmup: (on) => logic.s({ warmups: Object.assign({}, st.warmups, { [listKey]: !!on }) }),
    setRepeat: (on) => logic.s({ repeat: !!on }),
    repeatOn: !!st.repeat,
    repeatWeeks,
    setRepeatWeeks: (w) => logic.s({ repeatWeeks: w }),
    // The weekdays it goes on. Creating, they're picked whether or not it repeats; a session picks them to repeat on.
    // A day gone by only has its own.
    showRepeatDays: !pastDay && !oneRepeatDay && (creating ? st.schedule !== false : !!st.repeat),
    repeatDays,
    toggleRepeatDay: (d) => logic.s({ repeatDays: toggleDay(repeatDays, d) }),
    // Creating without repeating, and not just the one day: which days those are.
    daysNote: creating && !st.repeat && manyDays ? createPlan.dates.map((d) => shortDay(d)).join(' · ') : '',
    // Said from the dates it would add: weeks gone by, and days that already have it, are left out.
    repeatNote: creating
      ? 'Every ' + dayNames(repeatDays) + ', ' + plural(createPlan.dates.length, 'session') + ' in all.' +
        (createPlan.skipped ? ' ' + plural(createPlan.skipped, 'day') + ' that already have it are left out.' : '')
      : (() => {
          const n = repeatsAfter(baseName).length;
          return n
            ? 'Adds this workout every ' + dayNames(repeatDays) + ' after this one, ' + plural(n, 'more session') + '.'
            : 'The weeks after this one have gone by or already have it.';
        })(),
    // Creating: whether the new workout also goes on the calendar. Editing a session is always on the calendar.
    isCreating: creating,
    scheduleOn: creating ? st.schedule !== false : true,
    showDate: !tplMode && (!creating || st.schedule !== false),
    setSchedule: (on) => logic.s({ schedule: !!on, repeat: on ? st.repeat : false }),
    scheduleNote:
      st.schedule === false
        ? 'Only saved to your Spellbook. You can add it to the calendar any time.'
        : manyDays
          ? 'Puts it on the calendar, and keeps it in your Spellbook.'
          : 'Puts it on ' + longDay(createPlan.dates[0] || selDate) + yearNote + ', and keeps it in your Spellbook.',
    exercises: selList.map((e, ix) => {
      const cur = iconPick(e.name) || e.i;
      // A click picks and closes the picker; the arrow keys move the pick and leave it open.
      const pickIcon = (v, via) =>
        logic.s({
          exIcons: Object.assign({}, st.exIcons, { [listKey + '|' + e.name]: v }),
          ...(via === 'arrow' ? {} : { exOpen: null }),
        });
      // Its other side, when both are in the workout: the two keep the same sets, weight and rest unless "Same for both
      // sides" is switched off, so one change is made once.
      const pair = pairName(e.name);
      const partnerEx = pair ? selList.find((x) => x.name === pair) : undefined;
      const partner = partnerEx ? pair : null;
      const splitKey = listKey + '|' + splitSide(e.name).base;
      // Until switched by hand: the same while the two sides match, so sides saved with different weights stay so.
      const matching = !!partnerEx && (['sets', 'weight', 'rest', 'band'] as const).every((k) => (e[k] ?? '') === (partnerEx[k] ?? ''));
      const split = (st.sideSplit || {})[splitKey];
      const synced = !!partner && (split === undefined ? matching : !split);
      const withFields = (fields, name, patch) =>
        Object.assign({}, fields, { [listKey + '|' + name]: Object.assign({}, (fields || {})[listKey + '|' + name], patch) });
      const setField = (k) => (ev) => {
        const fields = withFields(st.fields, e.name, { [k]: ev.target.value });
        logic.s({ fields: synced ? withFields(fields, partner, { [k]: ev.target.value }) : fields });
      };
      // Sets and reps are two boxes on screen, but still one "4 × 8" field everywhere else (the row's stored
      // value, "detail" below, and the database). Split it to show two boxes; each one writes the whole string
      // back, filling in the other box's current value.
      const setsParts = splitSetsReps(e.sets);
      const timed = isTimed(e.sets);
      const setSets = setField('sets');
      const setWeight = setField('weight');
      const setBand = setField('band');
      const setRest = setField('rest');
      const setAreas = setField('areas');
      const setMuscles = setField('muscles');
      const exAreas = e.areas || [];
      const n = selList.length;
      // Moves this exercise to another place in the list (dragged by its handle, or moved with the arrow keys on it).
      const moveTo = (to) => {
        to = Math.max(0, Math.min(n - 1, to));
        if (to === ix) return;
        const names = selList.map((x) => x.name).filter((x) => x !== e.name);
        names.splice(to, 0, e.name);
        logic.s({
          exOrder: Object.assign({}, st.exOrder, { [listKey]: names }),
          exOpen: null,
          announce: e.name + ' moved to ' + (to + 1) + ' of ' + n + '.',
        });
      };
      return {
        name: e.name,
        moveTo,
        moveAria: 'Move ' + e.name + ', ' + (ix + 1) + ' of ' + n,
        sets: setsParts.sets,
        reps: setsParts.reps,
        weight: numericOnly(e.weight),
        rest: digitsOnly(e.rest),
        setSets: (ev) =>
          setSets({
            target: {
              value: timed
                ? joinSetsTime(digitsOnly(ev.target.value), setsParts.time)
                : joinSetsReps(digitsOnly(ev.target.value), setsParts.reps),
            },
          }),
        // Reps or a time for each set, once the time can be saved. Switched over, it starts from a usual amount.
        time: logic.model.holdReady
          ? {
              on: timed,
              value: setsParts.time,
              onSwitch: (on: boolean) =>
                on !== timed && setSets({ target: { value: on ? joinSetsTime(setsParts.sets, '30') : joinSetsReps(setsParts.sets, '10') } }),
              onChange: (ev) => setSets({ target: { value: joinSetsTime(setsParts.sets, digitsOnly(ev.target.value)) } }),
            }
          : null,
        // Before then, a hold keeps the time in its name, and has sets only.
        noReps: timed,
        setReps: (ev) => setSets({ target: { value: joinSetsReps(setsParts.sets, digitsOnly(ev.target.value)) } }),
        setWeight: (ev) => setWeight({ target: { value: withLb(numericOnly(ev.target.value)) } }),
        // Done with a band: its level. Pounds for anything done with other equipment, or that already has a weight.
        band: usesBand(e)
          ? { level: bandLevelOf(e.band), onLevel: (l: BandLevel | null) => setBand({ target: { value: l ? bandWeight(l) : '' } }) }
          : null,
        weighted: takesWeight(e) || /\d/.test(e.weight || ''),
        // − and + beside its weight, a step at a time: anything that takes pounds, except a timed hold.
        weightStep: (takesWeight(e) || /\d/.test(e.weight || '')) && !timed ? (() => {
          const step = weightStep(e);
          const bump = (dir: 1 | -1) => setWeight({ target: { value: withLb(stepWeight(numericOnly(e.weight), dir, step)) } });
          return { step, name: e.name, less: () => bump(-1), more: () => bump(1) };
        })() : null,
        // Closed, with a weight, the row shows it between − and +, so its line leaves the weight out.
        detailNoWeight: exLine({ ...e, weight: '' }, true),
        // Opened: the sets logged for it in the latest session before this one, to raise the plan from.
        lastTime: lastTimeLine(logic.model.entries, st.setLog, listKey, e.name, isoOf(new Date())),
        setRest: (ev) => setRest({ target: { value: withSec(digitsOnly(ev.target.value)) } }),
        areas: areaToggles(exAreas, (value) => setAreas({ target: { value } })),
        muscles:
          e.muscles === undefined
            ? null
            : muscleChoice(e.name, exAreas, e.muscles, (value) => setMuscles({ target: { value } })),
        icoSvg: iconSvg(cur),
        // On a session's page, with sets logged, what they were after the plan: "… · did 40 × 8, 35 × 8".
        // On today's session, its weight and reps as its next set will go (saved with "Save set", or carried on), not the plan's.
        detail: [
          exLine(st.screen === 'detail' && !creating && !tplMode && !isCycleView && mi * 100 + selDay === ctx.TK && !doneSet[e.name] ? withStart(e, sets.startOf(listKey, e)) : e, true),
          st.screen === 'detail' ? doneLine(((st.setLog || {})[listKey] || {})[e.name]) : '',
          // The exercise on the set card has its pencil there, not here (rule 30).
          liveEdit && liveEdit.card === e.name ? 'on the card above' : '',
        ]
          .filter(Boolean)
          .join(' · '),
        // Today's workout: the pencil opens the exercise's sheet (its sets still to do), or, finished, its done sets
        // to fix what was logged (rule 30). None on the set card's exercise, nor a finished timed one.
        edit: (() => {
          if (!liveEdit || liveEdit.card === e.name) return null;
          const base = splitSide(e.name).base + (splitSide(e.name).side ? ' (' + splitSide(e.name).side + ')' : '');
          if (doneSet[e.name])
            return !isTimed(e.sets) && sets.logOf(listKey, e.name).length
              ? { open: () => sets.openLogFix(listKey, e), aria: 'Fix the sets done of ' + base }
              : null;
          if (liveEdit.finished) return null;
          const plan = planSet(e);
          return isTimed(e.sets) || plan.w != null || plan.r != null ? { open: () => sets.openDraft(listKey, e), aria: 'Change ' + base } : null;
        })(),
        // A new best among those sets, against every session before this one (session/bests.ts).
        bestNote:
          st.screen === 'detail' && bestIn(((st.setLog || {})[listKey] || {})[e.name], ctx.setsExcept(listKey)[e.name]) ? 'New best' : '',
        // Ticked off: its name is struck through and muted.
        nameDone: !!doneSet[e.name],
        isDone: !!doneSet[e.name],
        // Ticking off belongs to a session on the calendar, not to a workout being built or a saved one.
        showTick: !creating && !tplMode && mi * 100 + selDay <= ctx.TK,
        // Sets, one at a time, on today's session: how far through them it is. "Done set" is on the progress card.
        ...(() => {
          const of = setsIn(e);
          const count = doneSet[e.name] ? of : Math.min(sets.setsDoneOf(listKey, e.name), of - 1);
          return {
            showSets:
              st.screen === 'detail' && !creating && !tplMode && !isCycleView && mi * 100 + selDay === ctx.TK && !doneSet[e.name],
            setPips: Array.from({ length: of }, (_, i) => i < count),
            setsLabel: of > 1 ? 'Set ' + (count + 1) + ' of ' + of : 'One set',
          };
        })(),
        // A session gone by: tapped, the exercise opens to fill in what its sets were (each from the plan, or as
        // logged), with − and + for each weight and reps, then "Save sets", which ticks it off too.
        pastLog:
          st.screen === 'detail' && !creating && !tplMode && !isCycleView && mi * 100 + selDay < ctx.TK && !isTimed(e.sets)
            ? (() => {
                const d = sets.pastOf(listKey, e.name);
                const plan = planSet(e);
                const field = (i: number, key: 'w' | 'r', value: string) => ({
                  value,
                  onChange: (text: string) => sets.typePast(i, key, text),
                  less: () => sets.stepPast(e, i, key, -1),
                  more: () => sets.stepPast(e, i, key, 1),
                  label: 'Set ' + (i + 1) + (key === 'w' ? ' weight in pounds' : ' reps'),
                  lessAria: key === 'w' ? 'Lighter' : 'One rep fewer',
                  moreAria: key === 'w' ? 'Heavier' : 'One rep more',
                });
                return {
                  toggle: () => sets.openPast(listKey, e),
                  isOpen: !!d,
                  toggleAria: (d ? 'Close ' : 'Log sets of ') + e.name,
                  rows: d
                    ? d.sets.map((x, i) => ({
                        label: 'Set ' + (i + 1),
                        weight: plan.w != null ? field(i, 'w', x.w) : null,
                        reps: plan.r != null ? field(i, 'r', x.r) : null,
                      }))
                    : [],
                  save: sets.savePast,
                  cancel: sets.cancelPast,
                };
              })()
            : null,
        // One line per exercise, with the pencil; the pencil opens its sheet, the same sheet as during a workout
        // (workout-editor spec, rule 7). Its changes go into the edit as they're made; Cancel puts back what the edit
        // held when the sheet opened, and Save keeps them for Save at the top.
        expanded: !!(st.exExpanded || {})[listKey + '|' + e.name],
        toggleExpand: () =>
          logic.s({
            exExpanded: { [listKey + '|' + e.name]: true },
            exSheetSnap: { fields: st.fields || null, exIcons: st.exIcons || null, sideSplit: st.sideSplit || null },
          }),
        sheetSave: () => logic.s({ exExpanded: null, exSheetSnap: null }),
        sheetCancel: () => {
          const snap = logic.state.exSheetSnap;
          logic.s({ exExpanded: null, exSheetSnap: null, ...(snap ? { fields: snap.fields, exIcons: snap.exIcons, sideSplit: snap.sideSplit } : {}) });
        },
        editAria: 'Change ' + e.name,
        // The sheet's − and + for reps, sets, rest and a timed set's time (rule 9).
        steps: {
          sets: (dir: 1 | -1) => setSets({ target: { value: stepSetsText(e.sets, 'sets', dir) } }),
          reps: (dir: 1 | -1) => setSets({ target: { value: stepSetsText(e.sets, 'reps', dir) } }),
          time: (dir: 1 | -1) => setSets({ target: { value: stepSetsText(e.sets, 'time', dir) } }),
          rest: (dir: 1 | -1) => setRest({ target: { value: stepRestText(e.rest, dir) } }),
        },
        iconAria: 'Choose icon for ' + e.name,
        removeAria: partner ? 'Remove ' + splitSide(e.name).base + ', both sides' : 'Remove ' + e.name,
        // One name either way; aria-pressed says whether it's done.
        doneAria: 'Mark ' + e.name + ' done',
        toggleDone: () => {
          const nowDone = !doneSet[e.name];
          const names = nowDone ? doneNames.concat([e.name]) : doneNames.filter((n) => n !== e.name);
          const tot = selList.length;
          const announce = e.name + (nowDone ? ' marked done' : ' unmarked') + '. ' + names.length + ' of ' + tot + ' done.';
          // In the editor, ticks are saved with the rest of the edit, so Cancel and "Discard" leave them as they were.
          if (st.screen === 'edit') return logic.s({ editDone: names, announce });
          // On a session's page: ticked off today or on a day gone by, its sets still to do are logged as they'd go;
          // unticked, its logged sets go. Either way it says so, with "Undo".
          if (st.screen === 'detail' && !creating && nowDone && mi * 100 + selDay <= ctx.TK) return sets.completeAll(listKey, e.name);
          if (st.screen === 'detail' && !creating && !nowDone) return sets.clearAll(listKey, e.name);
          // On the session page a tick counts at once. A finished session stays completed while ticks change;
          // otherwise it's done once all are ticked.
          // Unticked, its sets start again from the first, and what they were goes with them.
          const { [e.name]: _cleared, ...logLeft } = (st.setLog || {})[listKey] || {};
          logic.s({
            done: Object.assign({}, st.done, { [listKey]: names }),
            announce,
            ...(nowDone
              ? {}
              : {
                  setsDone: Object.assign({}, st.setsDone, { [listKey]: Object.assign({}, (st.setsDone || {})[listKey], { [e.name]: 0 }) }),
                  setLog: Object.assign({}, st.setLog, { [listKey]: logLeft }),
                }),
          });
          if (!creating)
            logic.saveTicks(listKey, names, (tot > 0 && names.length === tot) || !!(selAct && ctx.actualMinutes(selAct)), nowDone ? undefined : logLeft);
        },
        // Today's session, not done yet: swapped for another exercise, for today (both sides of one done on each).
        swap: st.screen === 'detail' && swapper.canSwap(e.name) ? () => swapper.open(e.name) : null,
        swapAria: 'Swap ' + splitSide(e.name).base + ' for another exercise',
        // One done on each side comes out with its other side, unless just this side is asked for.
        remove: () =>
          partner
            ? takeOut([e.name, partner], 'Removed ' + splitSide(e.name).base + ', both sides.')
            : takeOut([e.name], 'Removed ' + e.name + '.'),
        removeSideLabel: partner ? 'Remove ' + splitSide(e.name).side!.toLowerCase() + ' side only' : '',
        removeSide: () => takeOut([e.name], 'Removed ' + splitSide(e.name).base + ', ' + splitSide(e.name).side!.toLowerCase() + ' side.'),
        removeLabel: partner ? 'Remove both sides' : 'Remove',
        // "Same for both sides": switched back on, the other side takes this one's sets, weight, band and rest.
        showSync: !!partner,
        synced,
        setSynced: (on: boolean) =>
          logic.s({
            sideSplit: Object.assign({}, st.sideSplit, { [splitKey]: !on }),
            ...(on && partner
              ? { fields: withFields(st.fields, partner, { sets: e.sets, weight: e.weight, rest: e.rest, ...(e.band !== undefined ? { band: e.band } : {}) }) }
              : {}),
          }),
        // Added while editing a saved workout or session: not in it until Save.
        isNew: !creating && added.some((a) => a.name === e.name),
        open: st.exOpen === e.name,
        toggle: () => logic.s({ exOpen: st.exOpen === e.name ? null : e.name }),
        close: () => logic.state.exOpen === e.name && logic.s({ exOpen: null }),
        // The same icons as the exercise forms offer.
        icons: { value: cur, onChange: pickIcon, options: iconOptions() },
      };
    }),
  };
}
