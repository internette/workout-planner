// The coach's program wizard (coach spec, "The program wizard", rules 21 to 40): its steps and their order, where the
// answers start, the summary's rows, the look-over's lines and the words the web app and the phone both show.

import { EQUIPMENT } from "../equipmentList";
import {
  cleanAnswers,
  crossName,
  type CrossKind,
  type DraftWorkout,
  type Experience,
  type Goal,
  type ProgramAnswers,
  type ProgramDraft,
  type Stretching,
} from "../programDraft";
import { fromYourTraining, type TrainingStory } from "../trainingStory";

/** The goals step's id (rule 45), between step 1 and step 2 when there are goals on Progress. */
export const GOALS_STEP = 10;

export const WIZARD_DAY = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export const WIZARD_LETTER = ["S", "M", "T", "W", "T", "F", "S"];
const MONTH = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const GOAL_TEXT: Record<Goal, [string, string]> = {
  strength: ["Get stronger", "Heavier weights, fewer reps"],
  muscle: ["Build muscle", "More sets, moderate weight"],
  mobility: ["Splits and mobility", "Flexibility work most days"],
  fitness: ["Feel fitter overall", "A bit of everything"],
};
export const EXPERIENCE_OPTIONS: { value: Experience; label: string }[] = [
  { value: "new", label: "New to it" },
  { value: "months", label: "A few months" },
  { value: "years", label: "Over a year" },
];
export const CROSS_TEXT: Record<CrossKind, string> = {
  climbing: "Climbing",
  running: "Running",
  cycling: "Cycling",
  swimming: "Swimming",
  yoga: "Yoga",
  sport: "A sport",
};
export const STRETCH_TEXT: Record<Stretching, [string, string]> = {
  none: ["None", ""],
  after: [
    "A cool-down after each workout",
    "About 10 minutes, on the muscles you just worked",
  ],
  own_days: ["Days of their own", "Longer sessions, like a splits workout"],
};
/** Free weights the heaviest dumbbell applies to. */
export const CAPPED = ["Dumbbells", "Kettlebell"];

/** What the screen says when the coach can't write (by the server's state), and when something else went wrong. */
export const WIZARD_PROBLEMS: Record<string, string> = {
  limit:
    "No coach requests left today. Try again tomorrow, or build it yourself.",
  off: "The coach is off for your account, so it can’t write programs. You can build one yourself.",
  not_configured:
    "The coach isn’t set up, so it can’t write programs. You can build one yourself.",
  not_ready:
    "The coach isn’t set up yet, so it can’t write programs. You can build one yourself.",
  refused: "The coach couldn’t help with this one. Try changing an answer.",
  busy: "The coach is busy right now. Try again in a minute.",
  signed_out: "You’ve been signed out. Sign in again to build a program.",
};
export const WIZARD_TRY_AGAIN =
  "That didn’t go through. Try again in a moment.";
export const CHANGE_LEAD =
  "The coach changes only what you ask and keeps the rest. Small changes, like a weight or one exercise, you can make in Edit after saving.";

/** "Uses 1 coach request · 3 left today", or that none are left. */
export const coachLeft = (n: number | null) =>
  n == null
    ? ""
    : n === 0
      ? "No coach requests left today"
      : "Uses 1 coach request · " + n + " left today";

/** Where the wizard starts: the last answers given, else what Customize your experience knows. */
export function startingAnswers(
  last: ProgramAnswers | null | undefined,
  profile: {
    days?: number[] | null;
    minutes?: number | null;
    equipment?: string[] | null;
    trains?: string[] | null;
  } | null,
): ProgramAnswers {
  if (last) return cleanAnswers(last);
  return cleanAnswers({
    days: profile?.days ?? undefined,
    minutes: profile?.minutes ?? undefined,
    equipment: profile?.equipment ?? EQUIPMENT,
    goals: profile?.trains?.includes("stretch")
      ? ["strength", "mobility"]
      : ["strength"],
    warmup: true,
    stretching: "after",
  });
}

/** "From my training"'s line on the start choice (rule 36). */
export const fromTrainingLine = (story: TrainingStory) =>
  "The coach looks at all " +
  story.done +
  " workouts you’ve done" +
  (story.since ? " since " + MONTH[+story.since.slice(5, 7) - 1] : "") +
  " and recommends a program.";
export const freshLine = (hasGoals: boolean) =>
  hasGoals ? "Answer seven questions." : "Answer six questions.";

/**
 * The steps in order: the six (with the goals step after step 1 when there are goals), or, from the training, only
 * the goals, equipment and the summary (rules 21, 38 and 45).
 */
export const wizardFlow = (fromTraining: boolean, hasGoals: boolean) =>
  fromTraining
    ? [...(hasGoals ? [GOALS_STEP] : []), 3, 6]
    : [1, ...(hasGoals ? [GOALS_STEP] : []), 2, 3, 4, 5, 6];

/** Whether a step's Next is on: a goal picked, a day picked, each other training with its days. */
export const canNext = (step: number, a: ProgramAnswers) =>
  step === 1
    ? a.goals.length > 0
    : step === 2
      ? a.days.length > 0
      : step === 4
        ? a.cross.every((c) => c.days.length > 0)
        : true;

/** Step 6's rows: what each step said, and the step to go back to. */
export function summaryRows(
  a: ProgramAnswers,
  hasGoals: boolean,
): [string, string, number][] {
  const d3 = (d: number) => WIZARD_DAY[d].slice(0, 3);
  const days = a.days.map(d3).join(", ");
  const kit = !a.equipment.length
    ? "Just me (bodyweight only)"
    : a.equipment.length === EQUIPMENT.length
      ? "A full gym"
      : a.equipment.join(", ") +
        (a.heaviestLb != null ? " · dumbbells to " + a.heaviestLb + " lb" : "");
  const exp =
    EXPERIENCE_OPTIONS.find((o) => o.value === a.experience)?.label ?? "";
  return [
    [
      "For",
      a.goals.map((g) => GOAL_TEXT[g][0]).join(", ") +
        " · " +
        exp.toLowerCase(),
      1,
    ],
    ...(hasGoals
      ? [
          [
            "Goals",
            a.progressGoals.map((g) => g.name).join(", ") || "None",
            GOALS_STEP,
          ] as [string, string, number],
        ]
      : []),
    ["When", days + " · " + a.minutes + " min · " + a.weeks + " weeks", 2],
    ["Equipment", kit, 3],
    [
      "Also training",
      a.cross.length
        ? a.cross
            .map(
              (c) =>
                crossName(c) +
                " " +
                c.days.map(d3).join(", ") +
                (c.hard ? ", hard" : ""),
            )
            .join("; ")
        : "Nothing else",
      4,
    ],
    [
      "Extras",
      (a.warmup ? "Warm-up first" : "No warm-up") +
        " · " +
        STRETCH_TEXT[a.stretching][0].toLowerCase() +
        (a.easyOn.length
          ? " · go easy on " + a.easyOn.join(", ").toLowerCase()
          : ""),
      5,
    ],
  ];
}

/** What kind of day a draft day is, for its icon on the week strip: a wizard icon key, or "" for rest. */
export function draftDayIcon(ws: DraftWorkout[]): string {
  const main = ws.filter((w) => !w.warmup);
  if (!main.length) return "";
  if (main.some((w) => w.kind === "run")) return "run";
  if (main.some((w) => w.kind === "ride")) return "bike";
  if (main.some((w) => w.yoga)) return "flower";
  if (main.every((w) => w.stretch)) return "lunge";
  return "h";
}

/** A block's heading on the look-over: "Build · weeks 1–4", and "Week by week" or "Same every week", and its climb. */
export function blockLines(d: ProgramDraft, bi: number) {
  const blk = d.blocks[bi];
  const startWeek = d.blocks.slice(0, bi).reduce((s, x) => s + x.weeks, 1);
  const endWeek = startWeek + blk.weeks - 1;
  return {
    title:
      blk.name +
      " · " +
      (startWeek === endWeek
        ? "week " + startWeek
        : "weeks " + startWeek + "–" + endWeek),
    kind: blk.by_week ? "Week by week" : "Same every week",
    climb:
      blk.by_week && blk.climb_lb
        ? "Weights go up " +
          blk.climb_lb +
          " lb " +
          (blk.climb_every > 1
            ? "every " + blk.climb_every + " weeks"
            : "every week") +
          "."
        : "",
  };
}

/** A workout's line in a block: " · Mon, Thu · 45 min · warm-up". */
export function workoutMeta(d: ProgramDraft, bi: number, w: DraftWorkout) {
  const days = d.blocks[bi].days
    .filter((x) => x.workouts.includes(w.name))
    .map((x) => WIZARD_DAY[x.day].slice(0, 3))
    .join(", ");
  return (
    " · " +
    days +
    " · " +
    w.minutes +
    " min" +
    (w.warmup ? " · warm-up" : w.stretch ? " · stretch" : "")
  );
}

/** The look-over's From your training (rule 40), as its lines. */
export function fromTrainingRows(d: ProgramDraft, story: TrainingStory) {
  const f = fromYourTraining(d, story);
  return [
    f.heavier.length
      ? "Starts where you are: " +
        f.heavier.map((x) => x.name + " " + x.to + " lb").join(", ")
      : "",
    f.newOnes.length ? "New to you: " + f.newOnes.join(", ") : "",
    f.leftOut.length
      ? "Left out for now, since it rarely fit your weeks: " +
        f.leftOut.join(", ")
      : "",
    f.kept
      ? "Kept " +
        f.kept +
        (f.kept === 1 ? " exercise you do often" : " exercises you do often")
      : "",
  ].filter(Boolean);
}
