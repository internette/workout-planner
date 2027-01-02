// "Customize your experience": who they are and their color, what they train, what they have, when training fits, and
// a first program picked from that, then a send-off. Offered with the tour when a new account first opens the app, and
// from Settings any time. The answers are saved as their profile once they choose how to begin; the color, like the
// one in Settings, is kept on this device and changes as they pick it.
import { savedAccent, setAccent, type Accent } from '@moonshot/design-system/theme';
import { RANKS } from '@/frontend/shared/constants';
import { isoOf, monthPatch, noticePatch, fromIso } from '@/frontend/shared/helpers';
import { iconSvg } from '@/frontend/shared/icons';
import {
  SETUP_MINUTES,
  SETUP_STEPS,
  kitChoices,
  minutesText,
  newSetup as newDraft,
  noSuggestionText,
  rhythmText,
  setupBeginsText,
  setupFinale,
  setupProfile,
  suggestionCard,
  toggleDay,
  toggleKit,
  toggleTrain,
  trainChoices,
  type SetupDraft as CoreDraft,
} from '@moonshot/core/setup/steps';
import * as db from '@/frontend/data/plannerData';
import type { Profile } from '@moonshot/core/types';
import type { Ctx } from '../planner/store/types';
import { suggestProgram } from '@moonshot/core/setup/suggest';
import { vendorOn } from '@/shared/vendors';

export type SetupDraft = CoreDraft<Accent>;
export { SETUP_STEPS };

/** A new draft, from what they said last time, or the defaults. */
export const newSetup = (profile: Profile | null, signInName: string): SetupDraft => newDraft(profile, signInName, savedAccent(), new Date());

export function setupVals(ctx: Ctx) {
  const { logic, st, Y, derivedRank, bossWins } = ctx;
  const d = st.setup;
  if (!d) return { setup: null };
  const model = logic.model;
  const todayIso = isoOf(new Date());
  const set = (patch: Partial<SetupDraft>) => logic.s({ setup: { ...d, ...patch } });
  const go = (step: number) => set({ step });
  const profile: Profile = setupProfile(d);
  const catalog = model.builtinWorkouts || [];
  const suggestion = d.step >= 3 ? suggestProgram(profile, model.builtinPrograms || [], catalog) : null;
  const rank = RANKS[derivedRank] ?? RANKS[0];
  const nextRank = RANKS[derivedRank + 1]?.name ?? '';

  // Saves what they said (once the profiles migration has run), and starts the suggested program if they chose it.
  const finish = (how: 'start' | 'plan' | 'later') =>
    logic.saveOnce(
      'setup',
      async () => {
        if (model.profileReady) await db.saveProfile(profile);
        if (how !== 'start' || !suggestion) return null;
        const id = await db.copyBuiltinProgram(suggestion.program, catalog);
        const own = (await db.loadModel(new Date())).programs.find((p) => p.id === id)!;
        const start = d.start < todayIso ? todayIso : d.start;
        const r = await db.startProgram(own, start, 0, todayIso, { name: own.name, snapshot: db.programSnapshot(own, { notes: true, by: null }) });
        return { name: own.name, count: r.count, first: r.first };
      },
      (started: SetupDraft['started']) => (how === 'plan' ? { setup: null } : { setup: { ...d, step: SETUP_STEPS, started } }),
    );

  // The send-off: their name and rank, and the first quest (the first session the program put on).
  const first = d.started?.first ? fromIso(d.started.first) : null;
  const finale = setupFinale(d, rank.name, nextRank, model, (at) => (at.getFullYear() - Y) * 12 + at.getMonth());

  return {
    setup: {
      step: d.step,
      steps: SETUP_STEPS,
      busy: logic.busy('setup'),
      back: d.step > 0 && d.step < SETUP_STEPS ? () => go(d.step - 1) : null,
      // Leaves the questions with nothing saved: the color goes back to what it was, and the send-off follows.
      useDefaults: () => {
        setAccent(d.was);
        set({ step: SETUP_STEPS, accent: d.was, started: null });
      },
      next: () => go(d.step + 1),

      // 0: who they are, and their color
      name: d.name,
      setName: (e: { target: { value: string } }) => set({ name: e.target.value }),
      rankName: rank.name,
      accent: d.accent,
      // Gold and peach are boss loot: only offered once their boss is beaten.
      bossWonKs: bossWins.map((w) => w.k),
      setAccent: (a: string) => {
        setAccent(a as Accent);
        set({ accent: a as Accent });
      },
      canNameNext: !!d.name.trim(),

      // 1: what they train
      // Run/Walk once the database can save it.
      trains: trainChoices(d, !!model.runReady).map((t) => ({ ...t, toggle: () => set({ trains: toggleTrain(d, t.value) }) })),
      canTrainsNext: d.trains.length > 0,

      // 2: what they have
      kit: kitChoices(d).map((k) => ({ ...k, toggle: () => set({ kit: toggleKit(d, k.label) }) })),
      canKitNext: d.kit != null,

      // 3: when training fits
      days: d.days,
      toggleDay: (day: number) => set({ days: toggleDay(d.days, day) }),
      minutes: String(d.minutes),
      minuteOptions: SETUP_MINUTES.map((m) => ({ value: String(m), label: minutesText(m) })),
      setMinutes: (v: string) => set({ minutes: Number(v) }),
      rhythm: rhythmText(d),
      canDaysNext: d.days.length > 0,

      // 4: where to begin
      suggestion: suggestion
        ? {
            ...suggestionCard(suggestion),
            strip: suggestionCard(suggestion).strip.map((x) => ({ letter: x.letter, label: x.label, svg: x.icon ? iconSvg(x.icon) : null })),
            start: d.start,
            min: todayIso,
            setStart: (e: { target: { value: string } }) => set({ start: e.target.value || todayIso }),
          }
        : null,
      // Why nothing ready-made: they don't lift (every built-in program is lifting), or none fits what they have.
      noSuggestion: noSuggestionText(d),
      startProgram: () => finish('start'),
      planOne: () => {
        logic.s({ setup: null });
        logic.renderVals().goNewWorkout();
        finish('plan');
      },
      later: () => finish('later'),
      // No ready-made program fits: the coach can write one (docs/specs/coach.md, "Where you find it").
      withCoach: !suggestion && vendorOn('coach')
        ? () => {
            logic.s({ setup: null, programBuild: { from: 'arsenal', step: 'wizard' } });
            finish('plan');
          }
        : null,

      // 5: the send-off
      finaleName: finale.name,
      finaleLine: finale.line,
      firstQuest: finale.firstQuest,
      takeTour: () => {
        logic.s({ setup: null, screen: 'day', ...monthPatch(new Date().getMonth()), day: new Date().getDate(), seg: 'Day', monthOpen: false, creating: false, tour: 1 });
      },
      toCalendar: () => {
        // With a program started, its first week; otherwise today.
        const at = first ?? new Date();
        logic.s({
          setup: null,
          screen: 'day',
          seg: first ? 'Week' : 'Day',
          ...monthPatch((at.getFullYear() - Y) * 12 + at.getMonth()),
          day: at.getDate(),
          monthOpen: false,
          creating: false,
          ...(d.started?.count ? noticePatch(setupBeginsText(d.started, at), 'day') : {}),
        });
      },
    },
  };
}
