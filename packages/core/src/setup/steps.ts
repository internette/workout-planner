// "Customize your experience" (getting-in spec, rule 7): its five questions, what each offers, and the send-off. The
// web app's screen and the phone's both draw from these. Saving the answers and starting the program stay with each app.

import { DOW3, DOWFULL, EQUIPMENT, MON3 } from "../constants";
import { kitChip } from "../equipment";
import { isoOf, plural, questSeed } from "../helpers";
import type { Model, Profile } from "../types";
import type { Suggestion } from "./suggest";

/** Where they are in it and what they've said so far. `A` is the app's color name. */
export interface SetupDraft<A extends string = string> {
  /** 0 to 4 the questions, 5 the send-off. */
  step: number;
  name: string;
  accent: A;
  /** The color before they started, put back if they leave with the defaults. */
  was: A;
  trains: Profile["trains"];
  /** Null until they've said; empty is bodyweight only. */
  kit: string[] | null;
  days: number[];
  minutes: number;
  start: string;
  /** What starting the suggested program put on the calendar, for the send-off. */
  started: { name: string; count: number; first: string | null } | null;
}

export const SETUP_STEPS = 5;

/** Each question's eyebrow, question and line under it. Step 4 has two: with a program to suggest, and without. */
export const SETUP_PAGES = [
  {
    eyebrow: "First transformation",
    title: "Who answers the call?",
    lead: "Your name goes on your rank and your Chronicle. Your color is the one your magic shows in.",
  },
  {
    eyebrow: "Your magic",
    title: "What will you train?",
    lead: "Pick all that fit. You can do any of them later too.",
  },
  {
    eyebrow: "Your tools",
    title: "What do you have on hand?",
    lead: "So the program Moonshot suggests is one you can actually do.",
  },
  {
    eyebrow: "Your rhythm",
    title: "When does training fit?",
    lead: "So your first program fits your week.",
  },
  {
    eyebrow: "Your first program",
    title: "Here’s where to begin",
    lead: "Picked for what you have and your week. It goes on your calendar from the day you choose.",
  },
] as const;
export const SETUP_NONE = {
  eyebrow: "Your first quest",
  title: "Start with one workout",
};

// What they might have, in a few words each: the equipment each stands for. "Just me" is bodyweight only, and a full
// gym is all of it.
export const SETUP_KIT: { label: string; items: string[] }[] = [
  { label: "Just me", items: [] },
  { label: "Resistance bands", items: ["Resistance band"] },
  { label: "Dumbbells", items: ["Dumbbells"] },
  { label: "Kettlebell", items: ["Kettlebell"] },
  { label: "Barbell", items: ["Barbell", "Weight plate"] },
  { label: "Bench", items: ["Bench"] },
  { label: "Pull-up bar", items: ["Pull-up bar"] },
  { label: "A full gym", items: EQUIPMENT },
];
export const SETUP_TRAINS: {
  value: Profile["trains"][number];
  title: string;
  line: string;
}[] = [
  { value: "lift", title: "Lifting", line: "Sets, reps and weight." },
  { value: "ride", title: "Cycling", line: "Distance, time and effort." },
  { value: "stretch", title: "Stretching", line: "Warm-ups and mobility." },
  { value: "yoga", title: "Yoga", line: "Flows and holds." },
  {
    value: "run",
    title: "Run/Walk",
    line: "Distance, time and effort, on foot.",
  },
];
export const SETUP_MINUTES = [20, 30, 45, 60];
export const minutesText = (n: number) => (n === 60 ? "1 hour" : n + " min");

/** A new draft, from what they said last time, or the defaults. */
export function newSetup<A extends string>(
  profile: Profile | null,
  signInName: string,
  accent: A,
  today: Date,
): SetupDraft<A> {
  return {
    step: 0,
    name: profile?.name || signInName,
    accent,
    was: accent,
    trains: profile?.trains.length ? profile.trains : ["lift"],
    kit: profile?.equipment ?? null,
    days: profile?.days.length ? profile.days : [1, 3, 5],
    minutes: profile?.minutes ?? 45,
    // Programs run Sunday to Saturday, so a first week begins on a Sunday: today if it is one, else the next.
    start: isoOf(
      new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + ((7 - today.getDay()) % 7),
      ),
    ),
    started: null,
  };
}

/** What they've said, as the profile it saves. */
export const setupProfile = (d: SetupDraft): Profile => ({
  name: d.name.trim() || null,
  trains: d.trains,
  equipment: d.kit,
  days: d.days,
  minutes: d.minutes,
});

/** What they train, each with whether it's picked. Run/Walk once the database can save it. */
export const trainChoices = (d: SetupDraft, runReady: boolean) =>
  SETUP_TRAINS.filter((t) => t.value !== "run" || runReady).map((t) => ({
    ...t,
    on: d.trains.includes(t.value),
  }));
/** Picks or unpicks one, kept in the list's order. */
export const toggleTrain = (
  d: SetupDraft,
  value: Profile["trains"][number],
): Profile["trains"] =>
  d.trains.includes(value)
    ? d.trains.filter((x) => x !== value)
    : SETUP_TRAINS.map((x) => x.value).filter(
        (x) => x === value || d.trains.includes(x),
      );

/** What they have, each with whether it's picked: all of its equipment is in, or "Just me" with none. */
export const kitChoices = (d: SetupDraft) =>
  SETUP_KIT.map((k) => ({
    label: k.label,
    on:
      d.kit != null &&
      (k.items.length
        ? k.items.every((x) => d.kit!.includes(x))
        : !d.kit.length),
  }));
/** Picks or unpicks one: "Just me" clears the rest; the others add or take off their equipment. */
export function toggleKit(d: SetupDraft, label: string): string[] {
  const k = SETUP_KIT.find((x) => x.label === label)!;
  if (!k.items.length) return [];
  const on = kitChoices(d).find((x) => x.label === label)!.on;
  return on
    ? (d.kit || []).filter((x) => !k.items.includes(x))
    : EQUIPMENT.filter((x) => k.items.includes(x) || (d.kit || []).includes(x));
}

export { toggleDay } from "../schedule";

/** "3 days a week, about 45 minutes each." */
export const rhythmText = (d: SetupDraft) =>
  plural(d.days.length, "day") +
  " a week, about " +
  (d.minutes === 60 ? "an hour" : d.minutes + " minutes") +
  " each.";

/** The suggested program's card: its name, weeks and days, what it needs, and its week day by day. */
export function suggestionCard(s: Suggestion) {
  return {
    name: s.program.name,
    meta: [
      plural(s.program.weeks, "week"),
      plural(s.days, "day") + " a week",
      "~" + s.minutes + " min",
    ].join(" · "),
    kit: kitChip({ need: s.need, complete: true }) ?? "",
    strip: s.week.map((w, day) => ({
      letter: DOW3[day].charAt(0),
      label: DOWFULL[day] + ": " + (w ? w.name : "Rest"),
      icon: w ? w.icon || "h" : null,
    })),
  };
}

/** Why nothing ready-made: they don't lift (every built-in program is lifting), or none fits what they have. */
export const noSuggestionText = (d: SetupDraft) =>
  d.trains.includes("lift")
    ? "None of the ready-made programs fits what you have yet. Plan a workout of your own, and repeat it weekly if it works."
    : "The ready-made programs are all lifting for now. Plan a ride, a run, a stretch or a flow on any day.";

/** The send-off: their name and rank, what's on the calendar, and the first quest when a program started. */
export function setupFinale(
  d: SetupDraft,
  rankName: string,
  nextRank: string,
  model: Pick<Model, "entries" | "EXV">,
  /** The calendar's month number for a date, for the quest of a first day the plan hasn't loaded yet. */
  monthOf?: (d: Date) => number,
) {
  const first = d.started?.first ?? null;
  const entry = first
    ? model.entries.find((e) => e.iso === first && e.av.program)
    : null;
  const at = first ? new Date(first + "T12:00:00") : null;
  const list = entry ? model.EXV[entry.av.exKey] || [] : [];
  return {
    name: (d.name.trim() || "You") + ", " + rankName,
    line:
      (d.started?.count
        ? (d.started.count === 1
            ? "1 session is"
            : d.started.count + " sessions are") + " on your calendar. "
        : "Plan a workout and that day gets a quest. ") +
      (nextRank
        ? "Every exercise you finish moves you toward " + nextRank + "."
        : ""),
    firstQuest:
      at && (entry || monthOf)
        ? {
            when:
              "Your first quest · " +
              DOWFULL[at.getDay()].slice(0, 3) +
              ", " +
              MON3[at.getMonth()] +
              " " +
              at.getDate(),
            title: (entry
              ? questSeed(entry.d, entry.m)
              : questSeed(at.getDate(), monthOf!(at))
            ).title,
            line: entry
              ? [entry.av.name, plural(list.length, "exercise"), entry.av.time]
                  .filter(Boolean)
                  .join(" · ")
              : d.started!.name,
          }
        : null,
  };
}

/** The Calendar's notice once the program is on it. */
export const setupBeginsText = (
  started: NonNullable<SetupDraft["started"]>,
  first: Date,
) =>
  "“" +
  started.name +
  "” begins: " +
  plural(started.count, "session") +
  " on your calendar from " +
  MON3[first.getMonth()] +
  " " +
  first.getDate() +
  ".";
