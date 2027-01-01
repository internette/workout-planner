import type { Ctx } from '../planner/store/types';
import { idOf, isoOf } from '@moonshot/core/helpers';
import { exerciseIdByName as exerciseIdOf } from '@moonshot/core/spellbook/exerciseId';
import { coachNumbers, type CoachMuscle as CoreMuscle } from '@moonshot/core/coach/numbers';

// The coach's numbers on The numbers page, counted by @moonshot/core/coach/numbers (shared with the phone app) from
// what's already loaded, so they're always up to date and never use a coach request. Here a lift gets its way to its
// exercise page.

export function coachVals(ctx: Ctx) {
  const { logic, st, instList, isDoneEntry, ENTRIES, nowDate } = ctx;
  // Counted only while Progress is open, where the numbers show.
  if (st.screen !== 'summary') return { coach: null };
  const c = coachNumbers({
    entries: logic.model.entries,
    exercisesOf: (av) => instList(av.exKey, idOf(av)),
    isDone: isDoneEntry,
    done: st.done || {},
    setLog: st.setLog || {},
    diary: ENTRIES as Record<string, { rpe?: number | null }>,
    catalog: [...(logic.model.library || []), ...(logic.model.builtins || [])],
    today: isoOf(nowDate),
  });
  return {
    coach: {
      ...c,
      lifts: c.lifts.map((l) => {
        const id = exerciseIdOf(logic.model, ctx.EX, l.name);
        return { ...l, open: id ? () => logic.nav({ screen: 'exercise', exerciseId: id, historyAll: false }) : null };
      }),
    },
  };
}

export type CoachVals = ReturnType<typeof coachVals>;
export type CoachMuscle = CoreMuscle;
