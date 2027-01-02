import { useEffect, useState } from "react";
import {
  rememberInto,
  takenOn,
  withTaken,
  type TakenGlimmers,
} from "@moonshot/core/moonwalk/card";
import type { Track } from "@moonshot/core/moonwalk/track";
import { keep, readKept } from "../data/store";

// What Moonwalk keeps on the phone, per account, as the web keeps it in the browser (moonwalk spec, rules 3–5 and
// 15): the sessions being collected, the map squares earlier sessions passed through (hashed), and the glimmers picked
// up today. Glimmers that didn't save yet wait with their session and go again with the next fix or the pouch.

export type Pending = { findId: number; slot: number };
type State = {
  tracks: Record<string, Track>;
  pending: Record<string, Pending[]>;
  cells: string[];
  taken: TakenGlimmers | null;
};

const empty = (): State => ({
  tracks: {},
  pending: {},
  cells: [],
  taken: null,
});
let account = "";
let state: State = empty();
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();

const fileOf = (sub: string) =>
  "moonshot-moonwalk-" + sub.replace(/[^A-Za-z0-9_-]/g, "_");
const looksKept = (v: any): v is State =>
  !!v &&
  typeof v === "object" &&
  v.tracks &&
  typeof v.tracks === "object" &&
  Array.isArray(v.cells);

/** Reads what's kept for this account, once. */
export function loadMoonwalk(sub: string) {
  if (sub === account && loaded) return loaded;
  account = sub;
  state = empty();
  loaded = readKept(fileOf(sub)).then((v) => {
    if (account !== sub) return;
    if (looksKept(v)) state = { ...empty(), ...v, pending: v.pending || {} };
    listeners.forEach((f) => f());
  });
  return loaded;
}

const change = (next: State) => {
  state = next;
  if (account) void keep(fileOf(account), state);
  listeners.forEach((f) => f());
};

export const moonwalkNow = () => state;

/** Re-renders when what's kept changes. */
export function useMoonwalkState(sub: string) {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    listeners.add(f);
    if (sub) void loadMoonwalk(sub);
    return () => {
      listeners.delete(f);
    };
  }, [sub]);
  return state;
}

export const setTrack = (id: string, t: Track | null) => {
  const { [id]: _gone, ...rest } = state.tracks;
  change({ ...state, tracks: t ? { ...rest, [id]: t } : rest });
};

/** A track gone for good (stopped, or its pouch saved): its squares are familiar from then on when it was walked. */
export const dropTrack = (id: string, remember: boolean) => {
  const t = state.tracks[id];
  const { [id]: _gone, ...tracks } = state.tracks;
  const { [id]: _p, ...pending } = state.pending;
  change({
    ...state,
    tracks,
    pending,
    cells: remember && t ? rememberInto(state.cells, t.cells) : state.cells,
  });
};

export const knownCells = () => new Set(state.cells);
export const takenToday = (day: number) => takenOn(state.taken, day);
export const takeGlimmer = (day: number, key: string) =>
  change({ ...state, taken: withTaken(state.taken, day, key) });

export const addPending = (id: string, p: Pending) =>
  change({
    ...state,
    pending: { ...state.pending, [id]: (state.pending[id] || []).concat([p]) },
  });
export const clearPending = (id: string, sent: Pending[]) =>
  change({
    ...state,
    pending: {
      ...state.pending,
      [id]: (state.pending[id] || []).filter(
        (p) => !sent.some((x) => x.slot === p.slot),
      ),
    },
  });
