import type { HoldState, PlannerState, RestState } from '../planner/store/state';

// A session's clock and its countdowns go together: pausing the clock pauses its rest or timed set where it stands,
// and resuming the clock carries them on from there.

type Clock = { elapsed: number; runningSince: number | null };

/** The moment a rest or timed set counts from: when it was paused, else now. */
export const countAt = (x: { pausedAt?: number | null }) => x.pausedAt ?? Date.now();

const pauseRest = (r: RestState, now: number): RestState => (r.pausedAt ? r : { ...r, pausedAt: now });
const resumeRest = (r: RestState, now: number): RestState =>
  r.pausedAt ? { ...r, pausedAt: null, endsAt: r.endsAt + (now - r.pausedAt) } : r;
const pauseHold = (h: HoldState, now: number): HoldState => (h.pausedAt ? h : { ...h, pausedAt: now });
const resumeHold = (h: HoldState, now: number): HoldState => {
  if (!h.pausedAt) return h;
  const gap = now - h.pausedAt;
  return { ...h, pausedAt: null, endsAt: h.endsAt + gap, ...(h.startsAt ? { startsAt: h.startsAt + gap } : {}) };
};

/** Sets session `id`'s clock, pausing or resuming its rest or timed set with it. */
export function clockPatch(st: Pick<PlannerState, 'workoutTimer' | 'rest' | 'hold'>, id: string, clock: Clock): Partial<PlannerState> {
  const now = Date.now();
  const going = !!clock.runningSince;
  const patch: Partial<PlannerState> = { workoutTimer: Object.assign({}, st.workoutTimer, { [id]: clock }) };
  if (st.rest && st.rest.id === id) patch.rest = going ? resumeRest(st.rest, now) : pauseRest(st.rest, now);
  if (st.hold && st.hold.id === id) patch.hold = going ? resumeHold(st.hold, now) : pauseHold(st.hold, now);
  return patch;
}
