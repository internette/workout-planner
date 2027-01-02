// Start program (programs spec, rules 11–14 and the Last numbers rules): the day it starts, the block it starts at, the
// days it shares with another running program (move onto the free days, or do both), what it will add, and the lifts
// that were different last time. Worked out the way the web app's sheet is; the phone draws its own from this too.
// Saving stays with each app.
import { DOW3, DOWFULL } from "../constants";
import { dayAbbr, fromIso, isoOf, monDay, plural } from "../helpers";
import { lastOffers, programLifts, type LastOffer } from "../lastNumbers";
import {
  blockDays,
  blockOnDays,
  blockSessions,
  runBlockDates,
  runPlace,
  runWeeks,
} from "../programs";
import type { Model, Program, ProgramRun } from "../types";
import { BUILTIN, blockLabel, shownBuiltin } from "./program";

const dayList = (days: number[]) => days.map((d) => dayAbbr(d)).join(", ");

type StartWorkout = {
  id: string;
  name: string;
  icon: string | null;
  iconColor: string | null;
  days: number[];
  week: number | null;
};
type StartBlock = { name: string; weeks: number; workouts: StartWorkout[] };

/** What the person has picked so far: the day, the block, and on shared days, the days it moves to or both. */
export type StartAsk = {
  date: string;
  block: number;
  days?: number[];
  both?: boolean;
};

/** A running program's weekdays on and after `iso` (or its start, if later): each day's workouts, in the block it's at then. */
export function daysThen(p: Program, r: ProgramRun, iso: string) {
  const at = runPlace(
    p.blocks,
    r.start,
    r.startBlock,
    iso > r.start ? iso : r.start,
    r.pushes,
  );
  const map = new Map<number, Program["blocks"][number]["workouts"]>();
  for (const b of at ? [p.blocks[at.block]] : p.blocks)
    for (const w of b.workouts.filter(
      (x) => x.week == null || x.week === (at?.week ?? 1),
    ))
      for (const d of w.days)
        if (!(map.get(d) || []).some((x) => x.name === w.name))
          map.set(d, [...(map.get(d) || []), w]);
  return map;
}

/** The day Start program offers first: the coming Sunday. */
export const firstStartDay = (today: Date) =>
  isoOf(
    new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + (7 - today.getDay()),
    ),
  );

/**
 * Start program's sheet for one of the person's programs or a built-in one (`programId` is a built-in's "builtin:" id),
 * or null when there's no such program. `send` is what starting it saves: the day, the block, and the days it moves to
 * (null when it stays on its own days).
 */
export function startSheet(
  model: Pick<
    Model,
    | "programs"
    | "programRuns"
    | "entries"
    | "setLog"
    | "builtinPrograms"
    | "builtinWorkouts"
  >,
  programId: string,
  todayIso: string,
  ask: StartAsk,
) {
  const catalog = model.builtinWorkouts || [];
  const own = (model.programs || []).find((p) => p.id === programId) || null;
  const builtin = programId.startsWith(BUILTIN)
    ? (model.builtinPrograms || []).find((p) => BUILTIN + p.id === programId) ||
      null
    : null;
  const shown = builtin ? shownBuiltin(builtin, catalog) : null;
  const startable = own
    ? { name: own.name, blocks: own.blocks as StartBlock[] }
    : shown
      ? { name: shown.name, blocks: shown.blocks as StartBlock[] }
      : null;
  if (!startable) return null;
  const live = (r: ProgramRun) => !r.ended && r.end >= todayIso;
  const base = startable.blocks;
  const block = Math.min(ask.block, Math.max(0, base.length - 1));
  const date = ask.date < todayIso ? todayIso : ask.date;
  const end0 = isoOf(
    runBlockDates(base, date, block).slice(-1)[0]?.to ?? fromIso(date),
  );
  // Other programs running at the same time, and the weekdays they have then.
  const overlap = (model.programs || [])
    .filter((p) => p.id !== own?.id)
    .flatMap((p) =>
      (model.programRuns || [])
        .filter((r) => r.programId === p.id && live(r))
        .map((r) => ({ p, r })),
    )
    .filter(({ r }) => r.start <= end0 && r.end >= date);
  const others = overlap.map(({ p, r }) => ({ p, days: daysThen(p, r, date) }));
  const busy = new Set(others.flatMap((o) => [...o.days.keys()]));
  // Its own weekdays, in the block it starts at, and how many it needs in its busiest week.
  const ownDays = [
    ...new Set(base[block]?.workouts.flatMap((w) => w.days) ?? []),
  ].sort((a, b) => a - b);
  const needs = Math.max(0, ...base.slice(block).map((b) => blockDays(b)));
  const shared = ownDays.filter((d) => busy.has(d));
  // Shared days: it moves to the free days (enough of them to fit, keeping its own days when there aren't), unless the
  // person keeps both.
  const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => !busy.has(d));
  const suggested =
    free.length >= needs
      ? free
      : [...free, ...ownDays.filter((d) => busy.has(d))]
          .slice(0, Math.max(needs, free.length))
          .sort((a, b) => a - b);
  const chosen = ask.days ?? suggested;
  const moving = shared.length > 0 && !ask.both;
  const fits = chosen.length >= needs;
  const blocks =
    moving && fits
      ? base.map((b) => ({ ...b, workouts: blockOnDays(b.workouts, chosen) }))
      : base;
  const lands = runBlockDates(blocks, date, block);
  const end = isoOf(lands.length ? lands[lands.length - 1].to : fromIso(date));
  const sessions = blocks
    .slice(block)
    .reduce((n, b) => n + blockSessions(b), 0);
  const newDays = new Set(blocks[block]?.workouts.flatMap((w) => w.days) ?? []);
  const stillShared = [...newDays]
    .filter((d) => busy.has(d))
    .sort((a, b) => a - b);
  const names = overlap.map(({ p }) => "“" + p.name + "”").join(" and ");
  const shortNames = overlap.map(({ p }) => p.name).join(" and ");
  // Its lifts as they'd run from that block, and the ones that were different last time. A built-in one's come from
  // the catalog's workouts.
  const liftBlocks = own
    ? own.blocks
    : (shown?.blocks || []).map((b) => ({
        workouts: b.workouts.map((w) => ({
          week: w.week,
          list: catalog.find((c) => c.name === w.name)?.list || [],
        })),
      }));
  const offers: LastOffer[] = lastOffers(
    programLifts(liftBlocks, block),
    model.entries,
    model.setLog,
    todayIso,
  );
  const emptyNote = sessions
    ? ""
    : "Add workouts to it first: it has nothing to put on the calendar.";
  const daysNote =
    shared.length && !fits
      ? "It needs " +
        plural(needs, "day") +
        " a week: pick " +
        (needs - chosen.length) +
        " more."
      : "";
  return {
    title: "Start " + startable.name,
    name: startable.name,
    builtin: !own,
    date,
    min: todayIso,
    blocks:
      base.length > 1
        ? base.map((b, i) => ({ value: String(i), label: blockLabel(b, i) }))
        : null,
    block,
    summary:
      monDay(fromIso(date)) +
      " – " +
      monDay(fromIso(end)) +
      " · " +
      plural(runWeeks(blocks, block), "week") +
      ", " +
      plural(sessions, "session"),
    lands:
      lands.length > 1
        ? lands
            .map((l) => l.name + " " + monDay(l.from) + " – " + monDay(l.to))
            .join(" · ")
        : "",
    // No shared days: it just says the other runs then too.
    overlap:
      overlap.length && !shared.length
        ? names +
          (overlap.length > 1 ? " run" : " runs") +
          " then too, on other days."
        : "",
    // Its week with theirs, once another runs then: each day's workouts, a shared day ringed.
    week: overlap.length
      ? Array.from({ length: 7 }, (_, d) => {
          const mine =
            blocks[block]?.workouts.filter((w) => w.days.includes(d)) ?? [];
          const theirs = others.flatMap((o) => o.days.get(d) ?? []);
          const all = [...theirs, ...mine];
          return {
            letter: DOW3[d].charAt(0),
            label:
              DOWFULL[d] +
              ": " +
              (all.length ? all.map((w) => w.name).join(" and ") : "rest"),
            icons: all
              .slice(0, 2)
              .map((w) => ({ icon: w.icon, iconColor: w.iconColor })),
            flag: mine.length > 0 && theirs.length > 0,
          };
        })
      : null,
    weekNote: overlap.length
      ? "Your week with " +
        shortNames +
        (stillShared.length ? ". Ringed days have both." : ".")
      : "",
    // On the days it shares: move it, or do both.
    clash: shared.length
      ? {
          title:
            dayList(shared) +
            (shared.length > 1 ? " are" : " is") +
            " taken by " +
            shortNames,
          value: (moving ? "move" : "both") as "move" | "both",
          moveTitle: "Use the free days",
          moveNote: own
            ? "Moves “" +
              own.name +
              "” onto the days you pick, for this run and the next."
            : "Your copy goes on the days you pick.",
          bothTitle: "Do both on those days",
          bothNote: "Two workouts on " + dayList(shared) + ".",
          days: chosen,
          daysNote: !fits
            ? daysNote
            : moving && stillShared.length
              ? "Only " +
                plural(free.length, "day") +
                (free.length === 1 ? " is" : " are") +
                " free, so " +
                dayList(stillShared) +
                " still " +
                (stillShared.length > 1 ? "have" : "has") +
                " both."
              : "",
          daysNoteTone: (fits ? "muted" : "danger") as "muted" | "danger",
        }
      : null,
    canStart: sessions > 0 && (!moving || fits),
    emptyNote,
    /** Why it can't start yet, said aloud when Start program is pressed anyway. */
    whyNot: !sessions ? emptyNote : moving && !fits ? daysNote : "",
    offers,
    send: { programId, date, block, days: moving ? chosen : null },
    /** What it says once started, from the first session's day and how many went on. */
    doneText: (count: number, first: string | null, withLast: boolean) =>
      "“" +
      startable.name +
      "” begins: " +
      plural(count, "session") +
      " on your calendar from " +
      monDay(fromIso(first || date)) +
      (withLast ? ", starting from your last numbers ✨" : "."),
  };
}

export type StartSheet = NonNullable<ReturnType<typeof startSheet>>;
