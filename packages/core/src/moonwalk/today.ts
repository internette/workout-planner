// Today's charm on the Calendar's Day view, worked out from the plan (docs/specs/moonwalk.md, rules 11–14): the charm
// in use or the one recommended, whether it can still be changed, the Streak Ward question, and the picker that
// changes it, with what a charm that makes a Find would spend and make. Shared by the web and the phone; each draws
// it and saves it. No screen code here.

import { idOf } from "../helpers";
import { setsIn } from "../session/sets";
import { bossName } from "../boss/bosses";
import type { BossFight } from "../boss/derive";
import type { CharmRow, Model } from "../types";
import { FINDS, PER_SET, SETS, rarityOf, type Rarity } from "./catalog";
import { CHARMS, charmByKey, type Charm } from "./charms";
import { coveredDays, isoOfDayNum, usesByDay, type Use } from "./effects";
import { rng } from "./pouch";
import {
  cantUse,
  recommendations,
  type Day,
  type Kind,
  type Pick,
} from "./recommend";

export interface CharmPick {
  /** The charm picked, or null for the preselected one. */
  key: string | null;
  /** What a Mirror Shard copies, a Alchemist Ring trades or a Wish Star fills. */
  target?: string | null;
  /** The Starbook set a Wish Star looks in. */
  set?: number;
}

export interface CharmDayInput {
  model: Model;
  todayIso: string;
  /** The hour now, 0–23 (Dusk Veil and the like). */
  hour: number;
  fight: BossFight | null;
  /** What today's plan deals the boss. */
  todayPlan: number;
  /** Each planned day up to today, by day number, and whether everything on it is done. */
  days: { n: number; complete: boolean }[];
  /** Days the week's free streak shield covers. */
  shielded: Set<number>;
  /** A set ticked, a clock or a walk started, or a session finished today: the charm is working. */
  started: boolean;
  /** "Let it go" was pressed on today's Streak Ward question. */
  declinedWard: boolean;
  /** The picker, while it's open. */
  pick: CharmPick | null;
  /** A session's exercises, with any changes made to it; the saved workout's when left out. */
  exercisesOf?: (av: Model["entries"][number]["av"]) => { sets: string }[];
}

export interface CharmMade {
  spend: string[];
  findId: number;
  source: "craft" | "wish";
}

/** What Use saves: the charm row, the day it covers, and the Find it makes. */
export interface CharmSpend {
  rowId: string;
  usedFor: string | null;
  made: CharmMade | null;
  /** The notice: "Streak Ward is today’s charm." */
  text: string;
}

export const needsTarget = (c: Charm) =>
  c.effect === "mirror" || c.effect === "ring" || c.effect === "wish";

const dayNumOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
};

export function charmDay(i: CharmDayInput) {
  const { model, todayIso, fight, pick } = i;
  const today = dayNumOf(todayIso);
  const rows: CharmRow[] = model.charms || [];
  const found = model.found || [];
  const satchel = found.filter((r) => !r.spent);
  const held = rows.filter((r) => r.kind === "charm" && !r.used);
  const heldCount = (key: string) => held.filter((r) => r.charm === key).length;
  const uses: Map<number, Use> = usesByDay(model);
  const todayUse = uses.get(today) || null;
  const todayCharm = todayUse ? charmByKey(todayUse.row.charm) || null : null;

  // Missed days, for the Streak Ward and Moon Shift: planned, not finished, and not already covered by a charm or by
  // the week's free streak shield (which goes first, so a ward is only offered for a second miss in a week).
  const finishedOn = new Set(i.days.filter((x) => x.complete).map((x) => x.n));
  const covered = coveredDays(uses, (n) => finishedOn.has(n));
  i.shielded.forEach((n) => covered.add(n));
  const missedDays = i.days
    .filter((x) => !x.complete && x.n < today && !covered.has(x.n))
    .map((x) => x.n);
  const yesterdayMissed = missedDays.includes(today - 1);
  // The streak a ward would keep: finished (or covered) planned days running back from the day before yesterday.
  let streakBefore = 0;
  for (const x of i.days
    .filter((d) => d.n < today - 1)
    .sort((a, b) => b.n - a.n)) {
    if (x.complete) streakBefore++;
    else if (!covered.has(x.n)) break;
  }
  const [y, m, d] = todayIso.split("-").map(Number);
  const weekStart = today - new Date(y, m - 1, d).getDay();
  const missedWeek = missedDays
    .filter((n) => n >= weekStart)
    .sort((a, b) => b - a);

  // Today's plan, for the recommendation.
  const todays = model.entries
    .filter((x) => x.iso === todayIso)
    .map((x) => x.av);
  const kindOf = (av: (typeof todays)[number]): Kind =>
    av.ride
      ? av.ride.run
        ? "run"
        : "ride"
      : av.stretch
        ? "stretch"
        : av.yoga
          ? "yoga"
          : "lift";
  const sessions = todays
    .filter((av) => !av.warmup)
    .map((av) => ({
      kind: kindOf(av),
      sets: av.ride
        ? 0
        : (i.exercisesOf
            ? i.exercisesOf(av)
            : model.EXV[av.exKey] || []
          ).reduce((n, e) => n + setsIn(e), 0),
    }));
  const day: Day = {
    sessions,
    fight: fight
      ? {
          name: bossName(fight.k),
          hpLeft: fight.hp - fight.dealt,
          hp: fight.hp,
          daysLeft: fight.daysLeft,
          glassed: fight.glassed,
          bannered: fight.banner,
        }
      : null,
    planDamage: i.todayPlan,
    yesterdayMissed,
    streakBefore,
    missedThisWeek: missedWeek.length,
    hour: i.hour,
  };
  const monthIso = todayIso.slice(0, 7);
  const windThisMonth = rows.some(
    (r) =>
      r.charm === "second-wind" &&
      r.usedDay &&
      r.usedDay.slice(0, 7) === monthIso,
  );
  const brightOrRare = satchel.some(
    (r) =>
      FINDS[r.findId].rarity === "bright" || FINDS[r.findId].rarity === "rare",
  );
  const tierCount = (k: Rarity) =>
    satchel.filter((r) => FINDS[r.findId].rarity === k).length;
  const ringable = tierCount("common") >= 3 || tierCount("bright") >= 3;
  const stamped = new Set(found.map((r) => r.findId));
  const missingIn = (k: number) =>
    FINDS.slice(k * PER_SET, (k + 1) * PER_SET).filter(
      (f) => f.rarity !== "lunar" && !stamped.has(f.id),
    );
  const wishSets = SETS.map((_, k) => k).filter((k) => missingIn(k).length);
  const why = (c: Charm) =>
    cantUse(c.effect, day, {
      brightOrRare,
      ringable,
      windThisMonth,
      wishable: wishSets.length > 0,
    });

  // The recommendation: the first charm held that's worth using today and can be.
  const recs: Pick[] = recommendations(day).filter(
    (p) => heldCount(p.key) && !why(charmByKey(p.key)!),
  );
  const rec =
    recs.find(
      (p) =>
        !(
          i.declinedWard &&
          (p.key === "streak-ward" || p.key === "second-wind")
        ),
    ) || null;
  const heldKeys = CHARMS.filter((c) => heldCount(c.key)).map((c) => c.key);

  // A charm starts working once today's first set is ticked, a session's clock or walk starts, or one is finished.
  // Until then it can be changed. One that acts right away can't.
  const canChange = !!todayCharm && !todayCharm.now && !i.started;

  // The picker.
  const pickKey = pick
    ? pick.key || rec?.key || heldKeys.find((k) => !why(charmByKey(k)!)) || null
    : null;
  const pickCharm = pickKey ? charmByKey(pickKey)! : null;
  const target = pick ? (pick.target ?? null) : null;
  const wishSet =
    pick && pick.set != null && wishSets.includes(pick.set)
      ? pick.set
      : (wishSets[0] ?? 0);
  // What a charm that makes a Find spends and makes, from the target chosen.
  const made = (c: Charm, rowId: string): CharmMade | null => {
    if (c.effect === "mirror") {
      const fid = target != null ? Number(target) : NaN;
      return Number.isFinite(fid) && satchel.some((r) => r.findId === fid)
        ? { spend: [], findId: fid, source: "craft" }
        : null;
    }
    if (c.effect === "ring") {
      const from: Rarity | null =
        target === "common" || target === "bright" ? target : null;
      if (!from || tierCount(from) < 3) return null;
      const to: Rarity = from === "common" ? "bright" : "rare";
      const pool = FINDS.filter((f) => f.rarity === to);
      const spend = satchel
        .filter((r) => FINDS[r.findId].rarity === from)
        .slice(0, 3)
        .map((r) => r.id);
      return {
        spend,
        findId: pool[Math.floor(rng(rowId + ":ring")() * pool.length)].id,
        source: "craft",
      };
    }
    if (c.effect === "wish") {
      const fid = target != null ? Number(target) : NaN;
      return Number.isFinite(fid) &&
        FINDS[fid] &&
        FINDS[fid].rarity !== "lunar" &&
        !stamped.has(fid)
        ? { spend: [], findId: fid, source: "wish" }
        : null;
    }
    return null;
  };

  /** What using a held charm as today's saves, or null when it can't be used. A Streak Ward and a Second Wind cover
   * yesterday, a Moon Shift the latest day missed this week. */
  const spend = (key: string): CharmSpend | null => {
    const c = charmByKey(key);
    const row = held.find((r) => r.charm === key);
    if (!c || !row || why(c)) return null;
    const usedFor =
      c.effect === "ward" || c.effect === "wind"
        ? isoOfDayNum(today - 1)
        : c.effect === "shift" && missedWeek.length
          ? isoOfDayNum(missedWeek[0])
          : null;
    const m = needsTarget(c) ? made(c, row.id) : null;
    if (needsTarget(c) && !m) return null;
    const inSatchel = needsTarget(c) ? " and it’s in your satchel" : "";
    return {
      rowId: row.id,
      usedFor,
      made: m,
      text:
        c.name +
        " is today’s charm" +
        (m ? ": " + FINDS[m.findId].name + " made" + inSatchel : "") +
        ".",
    };
  };

  const list = heldKeys.map((k) => {
    const c = charmByKey(k)!;
    const r = recs.find((p) => p.key === k);
    const no = why(c);
    return {
      key: k,
      charm: c,
      count: heldCount(k),
      note: no || (r ? r.reason : c.note),
      disabled: !!no,
      recommended: rec?.key === k,
      selected: pickKey === k,
    };
  });
  const targets: { key: string; label: string; on: boolean }[] =
    pickCharm && pickCharm.effect === "mirror"
      ? Array.from(
          new Set(
            satchel
              .filter(
                (r) =>
                  FINDS[r.findId].rarity === "bright" ||
                  FINDS[r.findId].rarity === "rare",
              )
              .map((r) => r.findId),
          ),
        )
          .sort((a, b) => a - b)
          .map((fid) => ({
            key: String(fid),
            label: FINDS[fid].name + " · " + rarityOf(FINDS[fid].rarity).label,
            on: target === String(fid),
          }))
      : pickCharm && pickCharm.effect === "ring"
        ? (["common", "bright"] as Rarity[])
            .filter((k) => tierCount(k) >= 3)
            .map((k) => ({
              key: k,
              label:
                "3 " +
                rarityOf(k).label +
                " → 1 " +
                (k === "common" ? "Bright" : "Rare"),
              on: target === k,
            }))
        : pickCharm && pickCharm.effect === "wish"
          ? missingIn(wishSet).map((f) => ({
              key: String(f.id),
              label: f.name + " · " + rarityOf(f.rarity).label,
              on: target === String(f.id),
            }))
          : [];
  const pickWhy = !pickCharm
    ? "Pick a charm to use."
    : why(pickCharm) ||
      (needsTarget(pickCharm) &&
      !made(pickCharm, held.find((r) => r.charm === pickCharm.key)?.id || "")
        ? "Pick a " +
          (pickCharm.effect === "mirror"
            ? "Find to copy"
            : pickCharm.effect === "ring"
              ? "trade"
              : "Find to fill") +
          " first."
        : "");

  const recCharm = rec ? charmByKey(rec.key)! : null;
  return {
    /** Shown on today, for anyone with a charm in use or held. */
    show: !!todayCharm || heldKeys.length > 0,
    used: todayCharm,
    /** The charm row in use today, for Change (which takes it back off). */
    usedRowId: todayUse ? todayUse.row.id : null,
    canChange,
    rec:
      rec && recCharm
        ? {
            key: rec.key,
            reason: rec.reason,
            charm: recCharm,
            count: heldCount(rec.key),
          }
        : null,
    /** With nothing recommended: why. */
    rest:
      !rec && !sessions.length
        ? "Rest day, save your charm."
        : !rec
          ? "Nothing you hold fits today. You can still pick one."
          : "",
    /** Yesterday missed with a streak worth saving: the card asks first. */
    ward:
      !todayCharm &&
      !!rec &&
      (rec.key === "streak-ward" || rec.key === "second-wind")
        ? { streak: streakBefore, held: heldCount(rec.key) }
        : null,
    /** Use on the recommended charm: save it, or open the picker for one that needs a target. */
    useRec: (): { open: CharmPick } | { save: CharmSpend } | null => {
      if (!rec || !recCharm) return null;
      if (needsTarget(recCharm)) return { open: { key: rec.key } };
      const s = spend(rec.key);
      return s ? { save: s } : null;
    },
    spend,
    picker: {
      key: pickKey,
      name: pickCharm ? pickCharm.name : "",
      list,
      targetLabel: pickCharm
        ? pickCharm.effect === "mirror"
          ? "Find to copy"
          : pickCharm.effect === "ring"
            ? "Trade"
            : pickCharm.effect === "wish"
              ? "Find to fill"
              : ""
        : "",
      targets,
      wishSets:
        pickCharm && pickCharm.effect === "wish"
          ? wishSets.map((k) => ({
              key: SETS[k].key,
              set: k,
              label: SETS[k].name,
              on: k === wishSet,
            }))
          : [],
      /** Why Use can't be pressed yet, or '' when it can. */
      why: pickWhy,
      /** The charm acts right away, so it can't be changed once used. */
      now: !!pickCharm && !!pickCharm.now,
    },
  };
}

export type CharmDay = ReturnType<typeof charmDay>;

/** Planned days up to today and whether each is done, by day number, from the plan alone (for the phone). */
export function plannedDaysOf(
  model: Model,
  todayIso: string,
  isDone: (av: Model["entries"][number]["av"]) => boolean,
) {
  const by = new Map<number, boolean>();
  model.entries.forEach((x) => {
    if (x.iso > todayIso) return;
    const n = dayNumOf(x.iso);
    by.set(n, (by.get(n) ?? true) && isDone(x.av));
  });
  return Array.from(by, ([n, complete]) => ({ n, complete }));
}

/** Whether today's charm is working yet, from the plan alone: a set ticked or a session done today. The phone adds its
 * own clocks and walks. */
export const startedToday = (
  model: Model,
  todayIso: string,
  isDone: (av: Model["entries"][number]["av"]) => boolean,
) =>
  model.entries.some(
    (x) =>
      x.iso === todayIso &&
      (isDone(x.av) || (model.done[idOf(x.av)] || []).length > 0),
  );
