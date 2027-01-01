// Your data (profile spec, rule 11) from the plan alone, for screens without the web's derive stages, such as the
// phone's Settings: what the spreadsheet and backup are made from, and the line under the buttons.

import { MON3 } from '../constants';
import { idOf, numericOnly, plural, toMinutes } from '../helpers';
import { RPE_WORDS } from '../chronicle/afterFinish';
import { heaviest } from '../session/setLog';
import { isDone } from '../streak/now';
import type { Model } from '../types';
import type { ExportInput } from './exportData';

/** The bests as the web counts them: the heaviest set logged in each session up to today, else the weight a ticked
 * exercise had in that session. */
function bestsOf(model: Model, todayIso: string): Record<string, number> {
  const best: Record<string, number> = {};
  model.entries.forEach((x) => {
    if (x.iso > todayIso || x.av.ride) return;
    const id = idOf(x.av);
    const ticked = model.done[id] || [];
    const logged = model.setLog[id] || {};
    (model.EXV[x.av.exKey] || []).forEach((e) => {
      const most = heaviest(logged[e.name]);
      if (!ticked.includes(e.name) && most == null) return;
      const w = most != null ? most : parseFloat(numericOnly(String(e.weight)));
      if (!isNaN(w) && w > (best[e.name] || 0)) best[e.name] = w;
    });
  });
  return best;
}

export function exportInputFrom(model: Model, todayIso: string): ExportInput {
  const done = (av: Parameters<ExportInput['isDone']>[0]) => isDone(model, av);
  return {
    model,
    todayIso,
    exercisesOf: (av) => model.EXV[av.exKey] || [],
    done: model.done,
    setLog: model.setLog,
    diary: model.DIARY,
    isDone: done,
    minutesOf: (av) => (av.actual ? toMinutes(av.actual.hrs, av.actual.mins) : 0),
    distanceOf: (av) => (av.ride && done(av) && av.actual && av.actual.dist ? av.actual.dist : av.ride ? av.ride.dist : ''),
    nameOf: (n) => n,
    effortWords: RPE_WORDS,
    bests: bestsOf(model, todayIso),
  };
}

/** Under the buttons: "142 workouts since Sep 2026", or "No workouts done yet". */
export function exportSummary(model: Model, todayIso: string): string {
  const past = model.entries.filter((x) => x.iso <= todayIso && isDone(model, x.av));
  const first = past[0];
  return first ? plural(past.length, 'workout') + ' since ' + MON3[Number(first.iso.slice(5, 7)) - 1] + ' ' + first.iso.slice(0, 4) : 'No workouts done yet';
}
