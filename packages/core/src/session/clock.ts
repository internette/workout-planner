// A session's clock and its countdowns go together: pausing the clock pauses its rest or timed set where it stands,
// and resuming the clock carries them on from there.

/** A session's clock: the seconds run so far, and since when it's been running (null while paused). */
export type Clock = { elapsed: number; runningSince: number | null };

/** A rest counting down between sets: for which session, after which exercise, and when it ends. */
export interface RestState {
  id: string;
  after: string;
  endsAt: number;
  total: number;
  /** When it was paused with its session's clock; none while it counts down. */
  pausedAt?: number | null;
}

/** A timed set counting down (a plank, a dead hang): for which session, which exercise, and when it ends. */
export interface HoldState {
  id: string;
  name: string;
  /** When its time starts counting: a few seconds after "Start set", to get into position. Older saved ones have none. */
  startsAt?: number;
  endsAt: number;
  total: number;
  /** When it was paused with its session's clock; none while it counts down. */
  pausedAt?: number | null;
}

/** The part of the live workout's state the clock works on. */
export type ClockState = { workoutTimer?: Record<string, Clock>; rest?: RestState | null; hold?: HoldState | null };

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
export function clockPatch(st: ClockState, id: string, clock: Clock): ClockState {
  const now = Date.now();
  const going = !!clock.runningSince;
  const patch: ClockState = { workoutTimer: Object.assign({}, st.workoutTimer, { [id]: clock }) };
  if (st.rest && st.rest.id === id) patch.rest = going ? resumeRest(st.rest, now) : pauseRest(st.rest, now);
  if (st.hold && st.hold.id === id) patch.hold = going ? resumeHold(st.hold, now) : pauseHold(st.hold, now);
  return patch;
}
