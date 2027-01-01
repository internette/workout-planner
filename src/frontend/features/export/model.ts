import { idOf, plural } from '@moonshot/core/helpers';
import { MON3 } from '@moonshot/core/constants';
import { saveFile } from '@/frontend/shared/saveFile';
import type { Ctx } from '../planner/store/types';
import { backupJson, exportName, workoutsCsv, type ExportInput } from '@moonshot/core/export/exportData';

// Profile → Settings → Your data: download the spreadsheet or the backup (see exportData.ts).
export function exportVals(ctx: Ctx) {
  const { logic, st, ENTRIES, isDoneEntry, actualMinutes, distOf, nameOf, RPE_WORDS, bestByEx, instList, isoToday } = ctx;
  // Made only when a button is pressed: it walks every session.
  const input = (): ExportInput => ({
    model: logic.model,
    todayIso: isoToday,
    exercisesOf: (av) => instList(av.exKey, idOf(av)),
    done: st.done || {},
    setLog: st.setLog || {},
    diary: ENTRIES,
    isDone: isDoneEntry,
    minutesOf: actualMinutes,
    distanceOf: distOf,
    nameOf,
    effortWords: RPE_WORDS,
    bests: bestByEx,
  });
  // "142 workouts since Sep 2026", or nothing done yet. Counted from the entries alone, so it's cheap every render.
  const past = logic.model.entries.filter((x) => x.iso <= isoToday && isDoneEntry(x.av));
  const first = past[0];
  const exportSummary = first
    ? plural(past.length, 'workout') + ' since ' + MON3[Number(first.iso.slice(5, 7)) - 1] + ' ' + first.iso.slice(0, 4)
    : 'No workouts done yet';
  return {
    exportSummary,
    exportSpreadsheet: async () => {
      const csv = workoutsCsv(input());
      await saveFile(new File([csv], exportName('workouts', isoToday), { type: 'text/csv' }), 'Moonshot workouts');
    },
    exportBackup: async () => {
      const json = backupJson(input(), new Date());
      await saveFile(new File([json], exportName('backup', isoToday), { type: 'application/json' }), 'Moonshot backup');
    },
  };
}
