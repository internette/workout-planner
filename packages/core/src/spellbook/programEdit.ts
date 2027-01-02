// Editing a program (programs spec, rules 1–2, and Editing a program): its name and notes, each block with its weeks,
// Same every week / Week by week, and its week of workouts (or each of its weeks' workouts), the questions asked before
// something leaves the program, and the Spellbook's workouts to pick from for a day. Shared by the web's editor and the
// phone's; saving stays with each app.
import { DOWFULL } from "../constants";
import { dayAbbr, minText, plural } from "../helpers";
import type { Model, Program, ProgramRun } from "../types";
import { blockLabel, liftsLine } from "./program";

type Block = Program["blocks"][number];
type Workout = Block["workouts"][number];

/** "Take off week 4?": a week by week block's last week leaves with its own workouts. */
export const dropWeekWords = (b: Pick<Block, "weeks">) => ({
  title: "Take off week " + b.weeks + "?",
  body: "Its workouts, with their weights and reps, leave the program.",
  label: "Take it off",
});

/** "Make every week the same?": going back to Same every week keeps week 1's workouts. */
export const sameWeekWords = (b: Pick<Block, "weeks">) => ({
  title: "Make every week the same?",
  body:
    "Every week does week 1’s workouts. Weeks 2" +
    (b.weeks > 2 ? "–" + b.weeks : "") +
    " lose their own weights and reps.",
  label: "Same every week",
});

export const deleteBlockWords = (b: Pick<Block, "name">, i: number) => ({
  title: "Delete " + blockLabel(b, i) + "?",
  body: "Its workouts leave the program. Sessions already on your calendar stay.",
  label: "Delete block",
});

export const deleteProgramWords = (name: string, running: boolean) => ({
  title: "Delete “" + name + "”?",
  body:
    (running
      ? "It ends where it’s running: its sessions still ahead come off your calendar. "
      : "") +
    "Sessions you’ve done stay in your history. A link you shared stops working.",
  label: "Delete program",
  done: "“" + name + "” deleted.",
});

const metaOf = (w: Workout, lifts: boolean) =>
  w.kind === "ride"
    ? "~" + minText(w.minutes)
    : lifts
      ? liftsLine(w.list)
      : plural(w.list.length, "exercise");

/**
 * The editor for one of the person's programs, or null when it isn't theirs. Week by week blocks list each week's
 * workouts by weekday; the others list a week, Sunday first.
 */
export function programEditor(
  model: Pick<Model, "programs" | "programRuns" | "weeksReady">,
  programId: string,
  todayIso: string,
) {
  const p = (model.programs || []).find((x) => x.id === programId);
  if (!p) return null;
  const running = (model.programRuns || []).some(
    (r: ProgramRun) => r.programId === p.id && !r.ended && r.end >= todayIso,
  );
  return {
    id: p.id,
    name: p.name,
    notes: p.notes,
    runningNote: running
      ? "It’s running. Changes to its workouts show in the sessions ahead; new days and blocks apply the next time you start it."
      : "",
    blocks: p.blocks.map((b, i) => ({
      key: b.id,
      heading: "Block " + (i + 1) + " of " + p.blocks.length,
      name: b.name,
      weeks: b.weeks,
      byWeek: b.byWeek,
      canFewer: b.weeks > 1,
      /** Taking a week off a week by week block asks first. */
      fewerAsk: b.weeks > 1 && b.byWeek ? dropWeekWords(b) : null,
      canMore: b.weeks < 52,
      weekModes: model.weeksReady
        ? [
            { value: "same", label: "Same every week" },
            { value: "week", label: "Week by week" },
          ]
        : null,
      /** Back to Same every week asks first when there's more than one week to lose. */
      sameAsk: b.byWeek && b.weeks > 1 ? sameWeekWords(b) : null,
      days: Array.from({ length: 7 }, (_, d) => {
        const ws = b.workouts.filter((w) => w.days.includes(d));
        return {
          key: d,
          day: DOWFULL[d],
          workouts: ws.map((w) => ({
            key: w.id,
            id: w.id,
            name: w.name,
            meta: metaOf(w, false),
            removeLabel: "Take " + w.name + " off " + DOWFULL[d],
          })),
          addText: ws.length ? "Add another" : "Add workout",
          addLabel: "Add a workout on " + DOWFULL[d],
        };
      }),
      weekList: b.byWeek
        ? Array.from({ length: b.weeks }, (_, k) => ({
            key: k + 1,
            label: "Week " + (k + 1),
            workouts: b.workouts
              .filter((w) => w.week === k + 1)
              .flatMap((w) => w.days.map((d) => ({ w, d })))
              .sort((x, y) => x.d - y.d || x.w.name.localeCompare(y.w.name))
              .map(({ w, d }) => ({
                key: w.id + ":" + d,
                id: w.id,
                day: d,
                name: dayAbbr(d) + " · " + w.name,
                meta: metaOf(w, true),
                openLabel: "Edit " + w.name + ", week " + (k + 1),
                removeLabel:
                  "Take " +
                  w.name +
                  " off " +
                  DOWFULL[d] +
                  " in week " +
                  (k + 1),
              })),
          }))
        : null,
      deleteAsk: p.blocks.length > 1 ? deleteBlockWords(b, i) : null,
    })),
    deleteAsk: deleteProgramWords(p.name, running),
  };
}

export type ProgramEditor = NonNullable<ReturnType<typeof programEditor>>;

/**
 * The workouts to put on a day: the person's own, then the built-in ones, each matching the search. `day` null is "Add
 * to every week", which picks its day too.
 */
export function programPicker(
  model: Pick<Model, "workouts" | "builtinWorkouts">,
  day: number | null,
  q: string,
) {
  const k = q.trim().toLowerCase();
  const groups = [
    { label: "Your workouts", items: model.workouts },
    { label: "Built-in", items: model.builtinWorkouts || [] },
  ]
    .map((g) => ({
      label: g.label,
      items: g.items
        .filter((w) => !k || w.name.toLowerCase().includes(k))
        .map((w) => ({
          key: w.id,
          id: w.id,
          name: w.name,
          meta:
            w.kind === "ride"
              ? w.time
              : plural(w.exercises.length, "exercise") + " · " + w.time,
          icon: w.icon,
          iconColor: w.iconColor,
        })),
    }))
    .filter((g) => g.items.length);
  return {
    title: day == null ? "Add to every week" : "Add to " + DOWFULL[day],
    note: "The program gets its own copy: changes to it stay in the program.",
    days:
      day == null
        ? Array.from({ length: 7 }, (_, d) => ({
            value: String(d),
            label: dayAbbr(d),
          }))
        : null,
    groups,
    empty: groups.length ? "" : "No workouts match.",
  };
}

/** What Copy to my programs says once the copy opens in the editor. */
export const copiedText = (name: string) =>
  "“" + name + "” is in your programs now, to change as you like.";
