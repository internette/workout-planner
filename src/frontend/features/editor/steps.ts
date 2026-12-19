import { digitsOnly, joinSetsReps, joinSetsTime, splitSetsReps, withSec } from '@/frontend/shared/helpers';

// The − and + in an exercise's sheet in Edit (docs/specs/workout-editor.md, rule 9): sets and reps a step of 1, never
// under 1; a timed set's time 5 seconds, never under 5; rest 15 seconds, never below nothing. The weight has its own
// steps (shared/weightSteps.ts).

const num = (text: string, fallback: number) => {
  const n = parseInt(text, 10);
  return isNaN(n) ? fallback : n;
};

/** An exercise's sets ("3 × 8", "3 × 45 sec") with its sets, reps or time a step up (1) or down (-1). */
export const stepSetsText = (sets: string, key: 'sets' | 'reps' | 'time', dir: 1 | -1) => {
  const p = splitSetsReps(sets);
  const timed = !!p.time || /sec/.test(sets || '');
  const count = key === 'sets' ? String(Math.max(1, num(p.sets, 1) + dir)) : p.sets;
  if (timed) return joinSetsTime(count, key === 'time' ? String(Math.max(5, num(p.time, 0) + dir * 5)) : p.time);
  return joinSetsReps(count, key === 'reps' ? String(Math.max(1, num(p.reps, 0) + dir)) : p.reps);
};

/** An exercise's rest ("90 sec") 15 seconds longer (1) or shorter (-1). */
export const stepRestText = (rest: string, dir: 1 | -1) => withSec(String(Math.max(0, num(digitsOnly(rest), 0) + dir * 15)));
