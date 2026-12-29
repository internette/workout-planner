// Going up in weight (docs/specs/coach.md, rules 49 to 51): when a lift steps up in weight, the reps drop and are
// built back up at the new weight before the next step. This spots those lifts from the sets as logged, so the coach
// is told about them and the app can drop a suggestion that would undo the step. Pure: pass in the logged sessions.

export type LoggedSet = { w: number | null; r: number | null };

/** One done session's logged sets for one exercise. */
export type LiftSession = { iso: string; name: string; sets: LoggedSet[] };

export type WeightStep = {
  name: string;
  /** The weight before the step, and the reps done at it. */
  from: number;
  fromReps: number[];
  /** The new weight, and the date it was first done. */
  to: number;
  since: string;
  /** Reps at the new weight in each session since, oldest first. */
  repsSince: number[][];
  /** The reps to get back to: the most done in a set at the old weight. */
  target: number;
  /** Every set of the latest session at the new weight is back to `target`. */
  ready: boolean;
  /** Not ready, and the best reps at the new weight haven't gone up for `STALL_DAYS` (rule 51). */
  stalled: boolean;
};

/** Days without a rep gained at the new weight before a smaller step is allowed. */
export const STALL_DAYS = 21;

const dayNo = (iso: string) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000);

/** The heaviest weight of a session, and the reps of each set done at it. */
function topOf(sets: LoggedSet[]): { w: number; reps: number[] } | null {
  const w = Math.max(0, ...sets.map((s) => s.w ?? 0));
  if (!(w > 0)) return null;
  const reps = sets.filter((s) => s.w === w && s.r != null && s.r > 0).map((s) => s.r as number);
  return reps.length ? { w, reps } : null;
}

/** Each lift whose latest weight is a step up from the one before it, with how the reps are coming back. */
export function weightSteps(sessions: LiftSession[]): WeightStep[] {
  const byName = new Map<string, { iso: string; w: number; reps: number[] }[]>();
  [...sessions]
    .sort((a, b) => a.iso.localeCompare(b.iso))
    .forEach((s) => {
      const top = topOf(s.sets);
      if (!top) return;
      byName.set(s.name, [...(byName.get(s.name) || []), { iso: s.iso, ...top }]);
    });

  const steps: WeightStep[] = [];
  byName.forEach((list, name) => {
    const to = list[list.length - 1].w;
    let k = list.length - 1;
    while (k > 0 && list[k - 1].w === to) k--;
    if (k === 0 || list[k - 1].w >= to) return;
    const before = list[k - 1];
    const since = list.slice(k);
    const target = Math.max(...before.reps);
    const latest = since[since.length - 1].reps;
    const ready = latest.every((r) => r >= target);
    // The last session whose best set beat every one before it at the new weight (or the step up itself).
    let gain = since[0];
    let best = Math.max(...since[0].reps);
    since.slice(1).forEach((x) => {
      const top = Math.max(...x.reps);
      if (top > best) {
        best = top;
        gain = x;
      }
    });
    const stalled = !ready && dayNo(since[since.length - 1].iso) - dayNo(gain.iso) >= STALL_DAYS;
    steps.push({
      name,
      from: before.w,
      fromReps: before.reps,
      to,
      since: since[0].iso,
      repsSince: since.map((x) => x.reps),
      target,
      ready,
      stalled,
    });
  });
  return steps.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * True while a step is building back up and a change to `weight` would undo it (rule 51). Going lighter is let through
 * when the step was too big (best set under half the old reps), or, once stalled, for a smaller step no lower than the
 * old weight.
 */
export function holdsWeight(step: WeightStep, kind: string, weight: number | null = null): boolean {
  if (step.ready) return false;
  if (kind === 'heavier') return true;
  if (kind === 'lighter') {
    const latest = step.repsSince[step.repsSince.length - 1];
    if (Math.max(...latest) * 2 < step.target) return false;
    return !(step.stalled && weight != null && weight >= step.from && weight < step.to);
  }
  return false;
}

/** The "Going up in weight" list for the coach. Empty when there's nothing to say. */
export function weightStepsText(steps: WeightStep[]): string {
  if (!steps.length) return '';
  const reps = (r: number[]) => r.join(', ');
  return [
    '## Going up in weight',
    'Counted in the app from the logged sets. After a step up in weight the reps drop, then build back up at the new weight before the next step: this is progress, not a slump.',
    ...steps.map((s) => {
      const head = `- ${s.name}: ${s.from} lb (${reps(s.fromReps)}) went up to ${s.to} lb on ${s.since}; reps at ${s.to} lb since: ${s.repsSince.map(reps).join(' / ')}.`;
      if (s.ready) return `${head} Ready for the next step: every set is back to ${s.target}.`;
      if (s.stalled)
        return `${head} Stalled: no rep gained at ${s.to} lb in ${STALL_DAYS / 7} weeks or more. A smaller step is the usual fix: lighter to a weight between ${s.from} and ${s.to} lb (never under ${s.from} lb), or keep; never heavier yet.`;
      return `${head} Building back up toward ${s.target} at ${s.to} lb: keep it at ${s.to} lb (more reps or keep, never lighter or heavier yet).`;
    }),
  ].join('\n');
}
