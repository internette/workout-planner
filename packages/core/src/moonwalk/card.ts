// The Moonwalk card on a Run/Walk or Cycling session (moonwalk spec, rules 1–6 and 13): the glimmers around you, the
// stars in the pouch, what the pouch holds once it opens, and the card's words. Shared by the web's card and the
// phone's; each app does its own GPS, keeping and saving.

import { bossStage } from "../boss/derive";
import { plural } from "../helpers";
import { replayFrom } from "../profile/summary";
import type { Model } from "../types";
import { FINDS, rarityOf, type Moment } from "./catalog";
import type { Effect } from "./charms";
import {
  COMPASS_M,
  NET_REACH_M,
  REACH_M,
  glimmerDay,
  glimmersNear,
  metersTo,
} from "./glimmers";
import { drawPouch } from "./pouch";
import { MAX_STARS, milesText, starsOf, toNextStar, type Track } from "./track";

// What glimmers are drawn from: only what stays the same along the way, so they don't move mid-walk.
// A Dusk Veil today lets night and dawn sets turn up whatever the hour.
const glimmerMoment = (t: Track, fx: Effect | null, now: Date): Moment => ({
  hour: now.getHours(),
  month: now.getMonth(),
  miles: 0,
  ride: t.ride,
  newShare: 0,
  bossFight: !!t.boss,
  veil: fx === "veil",
});

/** The glimmers around the session's last fix that are still there today (`gone`: picked up already). A Lure
 * Lantern today doubles them, and `ring` looks further out (for a Star Compass). */
export function glimmersFor(
  t: Track,
  fx: Effect | null,
  gone: Set<string>,
  ring?: number,
  now = new Date(),
) {
  if (!t.last) return [];
  const day = glimmerDay(now);
  return glimmersNear(t.last.lat, t.last.lon, day, glimmerMoment(t, fx, now), {
    lure: fx === "lure",
    ring,
  }).filter((g) => !gone.has(g.key));
}

/** How close to walk to a glimmer to collect it: further with a Wide Net today. */
export const reachOf = (fx: Effect | null) =>
  fx === "net" ? NET_REACH_M : REACH_M;

/** The glimmers close enough to pick up now: none while the fix is rough (over 40 m). */
export function glimmersInReach(
  t: Track,
  fx: Effect | null,
  gone: Set<string>,
  now = new Date(),
) {
  const here = t.last;
  if (!here || here.acc > 40) return [];
  return glimmersFor(t, fx, gone, undefined, now).filter(
    (g) => metersTo(here, g) <= reachOf(fx),
  );
}

/** Stars in a session's pouch: a Seed Star today adds 2. */
export const pouchStars = (t: Track, fx: Effect | null) =>
  Math.min(MAX_STARS, starsOf(t) + (fx === "seed" ? 2 : 0));

/** What a finished session's pouch holds: its Finds, and which are new to the Starbook. */
export function pouchOf(
  id: string,
  t: Track,
  found: { findId: number }[],
  bossFight: boolean,
  fx: Effect | null = null,
  now = new Date(),
) {
  const m: Moment = {
    hour: now.getHours(),
    month: now.getMonth(),
    miles: t.miles,
    ride: t.ride,
    newShare: t.miles ? t.newMiles / t.miles : 0,
    bossFight,
    veil: fx === "veil",
  };
  const ids = drawPouch(id, pouchStars(t, fx), m, fx === "lucky");
  const had = new Set(found.map((r) => r.findId));
  return ids.map((fid) => {
    const isNew = !had.has(fid);
    had.add(fid);
    return { id: fid, isNew };
  });
}

// Which way a spot is from here, in words: north, northeast and so on.
const WAYS = [
  "north",
  "northeast",
  "east",
  "southeast",
  "south",
  "southwest",
  "west",
  "northwest",
];
export function compassWay(
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
) {
  const dy = to.lat - from.lat;
  const dx = (to.lon - from.lon) * Math.cos((from.lat * Math.PI) / 180);
  const deg = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
  return WAYS[Math.round(deg / 45) % 8];
}

/** Today's charm, said on the card. */
export const charmNote = (fx: Effect | null) =>
  fx === "lure"
    ? "Lure Lantern: twice the glimmers today."
    : fx === "net"
      ? "Wide Net: collect from 80 m away today."
      : fx === "veil"
        ? "Dusk Veil: Lantern Street and Dawn Meadow turn up today."
        : fx === "seed"
          ? "Seed Star: today’s pouch starts with 2 stars."
          : fx === "lucky"
            ? "Lucky Pebble: today’s pouch holds a Bright or better."
            : "";

/** The card while collecting: where it stands, the glimmers around you (nearest first), a Star Compass's Rare one,
 * and its words. */
export function collecting(o: {
  track: Track;
  fx: Effect | null;
  gone: Set<string>;
  clock: "none" | "paused" | "running";
  now?: Date;
}) {
  const { track, fx, gone } = o;
  const now = o.now || new Date();
  const here = track.last && !track.error ? track.last : null;
  const glimmers = here
    ? glimmersFor(track, fx, gone, undefined, now)
        .map((g) => ({ ...g, m: metersTo(here, g) }))
        .sort((a, b) => a.m - b.m)
    : [];
  const nearest = glimmers[0];
  const compass =
    here && fx === "compass"
      ? glimmersFor(track, fx, gone, 3, now)
          .filter((g) => g.rarity === "rare")
          .map((g) => ({ ...g, m: metersTo(here, g) }))
          .filter((g) => g.m <= COMPASS_M)
          .sort((a, b) => a.m - b.m)[0] || null
      : null;
  const next = toNextStar(track);
  return {
    here,
    glimmers,
    compass,
    map: here
      ? {
          lat: here.lat,
          lon: here.lon,
          glimmers: glimmers
            .concat(
              compass && !glimmers.some((g) => g.key === compass.key)
                ? [compass]
                : [],
            )
            .map((g) => ({
              key: g.key,
              lat: g.lat,
              lon: g.lon,
              color: rarityOf(g.rarity).color,
              rarity: rarityOf(g.rarity).label,
              target: !!compass && g.key === compass.key,
            })),
        }
      : null,
    status: track.error
      ? track.error
      : o.clock === "none"
        ? "Starts when you start the timer."
        : o.clock === "paused"
          ? "Paused with the timer."
          : !track.last
            ? "Finding where you are…"
            : "Collecting. Keep this screen open to count every step.",
    nearby: !here
      ? ""
      : glimmers.length
        ? plural(glimmers.length, "glimmer") +
          " nearby. The nearest, " +
          rarityOf(nearest.rarity).label +
          ", is " +
          Math.round(nearest.m) +
          " m away."
        : "No glimmers left nearby today. The pouch still fills as you go.",
    compassLine:
      fx !== "compass" || !here
        ? ""
        : compass
          ? "Star Compass: a Rare glimmer is " +
            Math.round(compass.m) +
            " m to the " +
            compassWay(here, compass) +
            "."
          : "Star Compass: no Rare glimmer within half a mile here. Keep going and it will look again.",
    charmNote: charmNote(fx),
    miles: milesText(track.miles),
    stars: pouchStars(track, fx),
    next:
      next == null
        ? "The pouch is full"
        : milesText(next) + " mi to the next star",
    newMiles:
      track.newMiles >= 0.01
        ? milesText(track.newMiles) + " mi on new streets, counted double"
        : "",
  };
}

/** The card before collecting starts. */
export const startNote = (ride: boolean) =>
  "Collect Finds for your Starbook as you " +
  (ride ? "ride" : "go") +
  ". Walk up to the glimmers on the map to pick them up, and GPS fills a pouch with stars, " +
  (ride ? "a star every mile" : "a star every quarter mile") +
  ", that opens when you finish. Keep Moonshot open on screen as you go: if the phone locks, GPS pauses and the miles stop. Your route and location are never saved.";

/** How often a star goes in the pouch. */
export const perStar = (ride: boolean) =>
  ride ? "A star every mile" : "A star every quarter mile";

/** A finished session whose pouch didn't save. */
export const unopenedNote = (stars: number) =>
  "Your pouch didn’t open when you finished. Its " +
  stars +
  " " +
  (stars === 1 ? "star is" : "stars are") +
  " still here.";

/** Stop collecting: null when there's nothing to lose (it just stops), else what it asks. */
export function stopQuestion(track: Track, stars: number) {
  if (stars === 0 && track.miles < 0.01) return null;
  const miles = milesText(track.miles) + " mi";
  return {
    title: "Stop collecting?",
    body:
      (stars
        ? "The " +
          plural(stars, "star") +
          " in your pouch and the " +
          miles +
          " so far go."
        : "The " + miles + " so far won’t count.") +
      " Finds you’ve picked up stay in your Starbook.",
    label: "Stop collecting",
    cancelLabel: "Keep collecting",
  };
}

/** The pouch, opened: its title and the line under it. */
export function pouchWords(p: {
  finds: { isNew: boolean }[];
  miles: number;
  ride: boolean;
}) {
  return {
    title: p.finds.length ? "Your pouch opened" : "No stars this time",
    note: p.finds.length
      ? milesText(p.miles) +
        " mi · " +
        plural(p.finds.length, "star") +
        " · " +
        p.finds.filter((f) => f.isNew).length +
        " new to the Starbook"
      : "Stars start at " +
        (p.ride ? "a mile" : "a quarter mile") +
        ", so a little longer opens your first.",
  };
}

/** "You found …", for a glimmer just picked up. */
export const justFoundOf = (findId: number, isNew: boolean) => ({
  name: FINDS[findId].name,
  rarity: FINDS[findId].rarity,
  rarityLabel: rarityOf(FINDS[findId].rarity).label,
  isNew,
  line:
    rarityOf(FINDS[findId].rarity).label +
    " · " +
    (isNew ? "New to your Starbook" : "A copy for your satchel"),
});

// What's kept on the device, per account (moonwalk spec, rules 3 and 15): the squares earlier sessions passed through,
// and the glimmers picked up today.

/** The most squares kept: about 2,000 miles of streets. The oldest go first. */
export const MAX_CELLS = 20000;
/** Once a session is finished, the squares it passed through are familiar from then on. */
export const rememberInto = (known: string[], cells: string[]) =>
  Array.from(new Set(known.concat(cells))).slice(-MAX_CELLS);

export type TakenGlimmers = { day: number; keys: string[] };
/** The glimmers picked up today: yesterday's don't count. */
export const takenOn = (kept: TakenGlimmers | null, day: number) =>
  new Set(kept && kept.day === day ? kept.keys : []);
/** One more picked up today. */
export const withTaken = (
  kept: TakenGlimmers | null,
  day: number,
  key: string,
): TakenGlimmers => ({
  day,
  keys: Array.from(takenOn(kept, day)).concat([key]),
});

/** The rows a pouch saves, one per Find, and a glimmer's: each by its number, so one saved twice is kept once. */
export const FINDS_CONFLICT = "plan_entry_id,source,slot";
export const pouchRows = (entryId: string, findIds: number[]) =>
  findIds.map((find_id, slot) => ({
    plan_entry_id: entryId,
    find_id,
    source: "pouch",
    slot,
  }));
export const glimmerRow = (entryId: string, findId: number, slot: number) => ({
  plan_entry_id: entryId,
  find_id: findId,
  source: "glimmer",
  slot,
});

/** Whether a boss fight is on today, for the Comet Field set and the track (moonwalk spec, rule 7). */
export const bossFightOn = (model: Model, todayIso: string) => !!bossStage(replayFrom(model, todayIso)).bossFight;
