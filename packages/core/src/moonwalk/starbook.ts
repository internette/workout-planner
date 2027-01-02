// The Starbook, from the Profile (docs/specs/moonwalk.md, Finds and the Starbook): Moonwalk's 324 Finds, a set at a
// time, each found one with how many copies, the ones not found yet as "Not found yet". Shared by the web app and the
// phone; each draws its own art from the rarity here.

import {
  FINDS,
  FIND_COUNT,
  PER_SET,
  RARITIES,
  SETS,
  rarityOf,
  type Rarity,
} from "./catalog";

export const STARBOOK_TITLE = "Starbook";
export const starbookIntro = (label: string) =>
  label +
  " found. Finds turn up on Run/Walk and Cycling sessions with Moonwalk on.";

export interface StarbookTile {
  key: string;
  name: string;
  rarity: Rarity;
  rarityLabel: string;
  found: boolean;
  copies: number;
  /** What a screen reader says for the tile. */
  aria: string;
}

const copiesOf = (found: { findId: number }[]) => {
  const copies = new Map<number, number>();
  found.forEach((r) => copies.set(r.findId, (copies.get(r.findId) || 0) + 1));
  return copies;
};

/** The set a Find is in: where See in Starbook opens. */
export const setOfFind = (findId: number) => FINDS[findId]?.set ?? 0;

/** The Starbook with set `set` open (the first, when out of range). */
export function starbookPage(found: { findId: number }[], set: number) {
  const copies = copiesOf(found);
  const stamped = copies.size;
  const setIx = Math.min(SETS.length - 1, Math.max(0, set || 0));
  const setFinds = FINDS.slice(setIx * PER_SET, (setIx + 1) * PER_SET);
  const tile = (fid: number): StarbookTile => {
    const f = FINDS[fid];
    const n = copies.get(fid) || 0;
    const rarityLabel = rarityOf(f.rarity).label;
    return {
      key: String(fid),
      name: n ? f.name : "Not found yet",
      rarity: f.rarity,
      rarityLabel,
      found: n > 0,
      copies: n,
      aria: n
        ? f.name + ", " + rarityLabel + (n > 1 ? ", " + n + " copies" : "")
        : "Not found yet, " + rarityLabel,
    };
  };
  const label = stamped + " of " + FIND_COUNT;
  return {
    label,
    intro: starbookIntro(label),
    pct: (stamped / FIND_COUNT) * 100,
    sets: SETS.map((s, k) => ({
      key: s.key,
      label: s.name,
      on: k === setIx,
      have: FINDS.slice(k * PER_SET, (k + 1) * PER_SET).filter((f) =>
        copies.has(f.id),
      ).length,
    })),
    set: setIx,
    setName: SETS[setIx].name,
    setHint: SETS[setIx].hint,
    setLabel:
      setFinds.filter((f) => copies.has(f.id)).length + " of " + PER_SET,
    tiles: setFinds.map((f) => tile(f.id)),
    rarities: RARITIES.map((r) => ({
      key: r.key,
      label: r.label,
      per: r.perSet,
    })),
    /** The last three found, newest first. */
    latest: found
      .slice(-3)
      .reverse()
      .map((r, i) => ({
        ...tile(r.findId),
        key: r.findId + "-" + i,
        setName: SETS[FINDS[r.findId].set].name,
      })),
  };
}
