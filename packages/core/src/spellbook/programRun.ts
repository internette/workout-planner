// A running program's sheets on its page (programs spec, rules 10 and 15–22): Change start, Push it back and End
// program, worked out the way the web app's are. The phone draws them from these; saving stays with each app.
import { DOW3, DOWFULL } from "../constants";
import { dayAbbr, fromIso, isoOf, monDay, plural } from "../helpers";
import {
  PUSH_WEEKS,
  pushMoves,
  pushStarts,
  runBlockDates,
  runWeeks,
} from "../programs";
import type { Model, Program, ProgramRun } from "../types";

type Blocks = Program["blocks"];
const dateText = (iso: string) =>
  dayAbbr(fromIso(iso).getDay()) + ", " + monDay(fromIso(iso));
const dayList = (days: number[]) => days.map((d) => dayAbbr(d)).join(", ");
const shift = (iso: string, days: number) => {
  const d = fromIso(iso);
  return isoOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
};

/** Change start: "Jan 10 – Mar 6 · 8 weeks", its blocks' dates when it has more than one, and whether the day changed. */
export function moveSheet(
  blocks: Blocks,
  run: Pick<ProgramRun, "start" | "startBlock">,
  date: string,
) {
  const lands = runBlockDates(blocks, date, run.startBlock);
  const end = isoOf(lands.length ? lands[lands.length - 1].to : fromIso(date));
  return {
    title: "Change when it starts",
    summary:
      monDay(fromIso(date)) +
      " – " +
      monDay(fromIso(end)) +
      " · " +
      plural(runWeeks(blocks, run.startBlock), "week"),
    lands:
      lands.length > 1
        ? lands
            .map((l) => l.name + " " + monDay(l.from) + " – " + monDay(l.to))
            .join(" · ")
        : "",
    note: "Its sessions still ahead move to match. Ones you’ve done, started or written about stay where they are.",
    changed: date !== run.start,
  };
}

/** What Change start says once saved. */
export const movedText = (name: string, date: string, first: string | null) =>
  "“" +
  name +
  "” starts " +
  monDay(fromIso(date)) +
  " now" +
  (first ? ": its next session is " + monDay(fromIso(first)) + "." : ".");

/** End program's question, and what it says once done. */
export const endWords = (name: string) => ({
  title: "End “" + name + "” here?",
  body: "The program stops: its sessions still ahead come off your calendar. Everything you’ve done stays yours.",
  label: "End program",
  done: "“" + name + "” ended. What you did stays yours.",
});

export type PushFrom = "missed" | "today" | "next";
export type PushDay = {
  letter: string;
  label: string;
  icons: { icon: string | null; iconColor: string | null }[];
  flag: boolean;
};

/**
 * Push it back (rules 15–21): how long, where it starts from, this week and the week the first of them lands in as
 * they'll look (a day a workout moved to ringed), how many move and the new end, and what saving says.
 */
export function pushSheet(
  model: Pick<Model, "entries">,
  program: { name: string },
  run: Pick<ProgramRun, "id" | "start" | "end">,
  todayIso: string,
  ask: { from: PushFrom | null; weeks: number },
) {
  const mine = model.entries.filter((e) => e.av.program?.runId === run.id);
  // Still to do: not done. (Whether one was started or written about, the save checks; those stay.)
  const open = mine.filter((e) => e.av.s !== "c");
  const starts = pushStarts(
    run.start,
    todayIso,
    open.filter((e) => e.iso < todayIso).map((e) => e.iso),
  );
  const choices = [
    ...(starts.missed
      ? [
          {
            value: "missed" as const,
            title: "What I missed this week",
            note:
              (open.find((e) => e.iso === starts.missed)?.av.name ||
                "Its workout") +
              " on " +
              dateText(starts.missed) +
              ", and everything after it",
            from: starts.missed,
          },
        ]
      : []),
    {
      value: "today" as const,
      title: "Today",
      note: "Everything still to do from " + dateText(todayIso) + " on",
      from: starts.today,
    },
    {
      value: "next" as const,
      title: "Next week",
      note: "This week stays as it is; the weeks after it are free",
      from: starts.next,
    },
  ];
  const choice = choices.find((c) => c.value === ask.from) || choices[0];
  const weeks = Math.min(
    PUSH_WEEKS.max,
    Math.max(PUSH_WEEKS.min, ask.weeks || 1),
  );
  const weeksText = weeks === 1 ? "a week" : plural(weeks, "week");
  const moves = pushMoves(
    open.map((e) => ({ id: e.av.id, iso: e.iso })),
    choice.from,
    weeks,
  );
  const moved = new Map(moves.map((m) => [m.id, m.to]));
  const after = mine.map((e) => ({
    e,
    iso: moved.get(e.av.id) || e.iso,
    moved: moved.has(e.av.id),
  }));
  const newEnd = shift(run.end, weeks * 7);
  // The run's week that today falls in.
  const days0 = Math.round(
    (fromIso(todayIso).getTime() - fromIso(run.start).getTime()) / 86400000,
  );
  const weekStart = shift(todayIso, -(((days0 % 7) + 7) % 7));
  const weekOf = (k: number): PushDay[] =>
    Array.from({ length: 7 }, (_, i) => {
      const iso = shift(weekStart, k * 7 + i);
      const d = fromIso(iso);
      const here = after.filter((a) => a.iso === iso);
      const names = here
        .map(
          (a) =>
            a.e.av.name +
            (a.moved ? ", moved here" : a.e.av.s === "c" ? ", done" : ""),
        )
        .join(" and ");
      return {
        letter: DOW3[d.getDay()].charAt(0),
        label:
          DOWFULL[d.getDay()] + ", " + monDay(d) + ": " + (names || "free"),
        icons: here.slice(0, 2).map((a) => ({
          icon: a.e.av.icon || null,
          iconColor: a.e.av.iconColor || null,
        })),
        flag: here.some((a) => a.moved),
      };
    });
  const range = (k: number) =>
    monDay(fromIso(shift(weekStart, k * 7))) +
    " – " +
    monDay(fromIso(shift(weekStart, k * 7 + 6)));
  // Another running program with a workout on a day one moves to: said, not moved.
  const landing = new Set(moves.map((m) => m.to));
  const shared = model.entries.filter(
    (e) => e.av.program && e.av.program.runId !== run.id && landing.has(e.iso),
  );
  const first = moves[0] ? mine.find((e) => e.av.id === moves[0].id) : null;
  return {
    title: "Push it back",
    weeks,
    weeksUnit: weeks === 1 ? "week" : "weeks",
    canLess: weeks > PUSH_WEEKS.min,
    canMore: weeks < PUSH_WEEKS.max,
    saveLabel: "Push back " + weeksText,
    choices: choices.map((c) => ({
      value: c.value,
      title: c.title,
      note: c.note,
    })),
    choice: choice.value,
    from: choice.from,
    strips: [
      { key: "this", label: "This week", range: range(0), days: weekOf(0) },
      {
        key: "later",
        label: weeks === 1 ? "Next week" : "In " + plural(weeks, "week"),
        range: range(weeks),
        days: weekOf(weeks),
      },
    ],
    ringNote: "Ringed days have a workout moved there.",
    summary: moves.length
      ? plural(moves.length, "workout") +
        (moves.length === 1 ? " moves " : " move ") +
        weeksText +
        " later."
      : "Nothing left to move from then.",
    detail: moves.length
      ? (first
          ? first.av.name + " is now " + dateText(moves[0].to) + ". "
          : "") +
        "Ends " +
        dateText(newEnd) +
        " instead of " +
        monDay(fromIso(run.end)) +
        "."
      : "",
    shared: shared.length
      ? dayList(
          [...new Set(shared.map((e) => fromIso(e.iso).getDay()))].sort(
            (a, b) => a - b,
          ),
        ) +
        " will also have " +
        [...new Set(shared.map((e) => e.av.program!.name))]
          .map((n) => "“" + n + "”")
          .join(" and ") +
        ", which stays where it is."
      : "",
    canSave: moves.length > 0,
    /** What saving says: the new first workout's day, from what the save moved. */
    savedText: (r: {
      pushId: string | null;
      ids: string[];
      first: string | null;
    }) => {
      if (!r.pushId)
        return (
          "Nothing of “" +
          program.name +
          "” is left to push from then, so nothing moved."
        );
      const next = r.first ? mine.find((e) => e.av.id === r.ids[0]) : null;
      return (
        "“" +
        program.name +
        "” is " +
        weeksText +
        " later now." +
        (next && r.first
          ? " Next up: " + next.av.name + " on " + dateText(r.first) + "."
          : "")
      );
    },
    undoneText: "“" + program.name + "” is back on its days.",
  };
}
