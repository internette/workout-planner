// The program wizard (docs/specs/coach.md, "The program wizard"): what the person answered, the program the coach
// wrote back, and the checks the app holds that program to (rule 28). Shared by the server, which asks the coach and
// checks its answer, and the screens, which show the draft and save it as an ordinary program.

import { EQUIPMENT } from './equipmentList';
import { CLIMBING_MUSCLES, isClimbing } from './muscleBalance';
import { musclesOf } from './muscles';

export const GOALS = ['strength', 'muscle', 'mobility', 'fitness'] as const;
export type Goal = (typeof GOALS)[number];
export const EXPERIENCE = ['new', 'months', 'years'] as const;
export type Experience = (typeof EXPERIENCE)[number];
export const CROSS = ['climbing', 'running', 'cycling', 'swimming', 'yoga', 'sport'] as const;
export type CrossKind = (typeof CROSS)[number];
export const STRETCHING = ['none', 'after', 'own_days'] as const;
export type Stretching = (typeof STRETCHING)[number];
export const MINUTES = [30, 45, 60, 75] as const;
export const WEEKS = [4, 6, 8, 12] as const;
export const EASY_ON = ['Knees', 'Lower back', 'Shoulders', 'Wrists'] as const;

/** Something else they train, planned around. Days are weekdays, 0 = Sunday. */
export interface CrossTraining {
  what: CrossKind;
  /** The sport's name, for "A sport". */
  sport?: string;
  days: number[];
  hard: boolean;
  /** Put it on the calendar with the program, as a workout of its own. */
  onCalendar: boolean;
}

export const PROGRAM_GOAL_KINDS = ['skill', 'weight', 'event', 'own'] as const;
export type ProgramGoalKind = (typeof PROGRAM_GOAL_KINDS)[number];

/**
 * A goal from Progress's Readiness card the program should include (docs/specs/coach.md, rules 45 to 48). The screen
 * works it out from the check; the server tells it to the coach and checks the first block holds its exercises.
 */
export interface ProgramGoal {
  /** The check's id on Progress. */
  id: string;
  kind: ProgramGoalKind;
  /** As Progress shows it: "Pull-up: slow lowers", "Lat Pulldown 70 lb", "Ski season". */
  name: string;
  /** Exercises the first block must hold (Spellbook names); empty when there's nothing the app can look for. */
  exercises: string[];
  /** On at least this many training days a week: 2 for a skill, 1 for the rest. */
  perWeek: number;
  /** What it needs, in a line for the coach: "On scapular pull-ups: Scapular Pull-Up 3 × 5, Hollow Body Hold 3 × 20 sec." */
  detail: string;
  /** YYYY-MM-DD, for a season or event. */
  date?: string;
}

/** The wizard's six steps. */
export interface ProgramAnswers {
  goals: Goal[];
  experience: Experience;
  /** Training days, 0 = Sunday. */
  days: number[];
  minutes: number;
  weeks: number;
  /** From the app's equipment list; empty is "Just me", bodyweight only. */
  equipment: string[];
  /** The heaviest dumbbell they have, in pounds, if they said. */
  heaviestLb: number | null;
  cross: CrossTraining[];
  warmup: boolean;
  stretching: Stretching;
  /** The listed areas and up to three of their own, a few words each. */
  easyOn: string[];
  /** Anything else for the coach. */
  note: string;
  /** The goals from Progress to include (rule 45); empty when none were picked or there were none. */
  progressGoals: ProgramGoal[];
  /** From my training: what the app counted in every workout done, as lines for the coach; '' when starting fresh. */
  fromTraining: string;
}

export interface DraftExercise {
  name: string;
  sets: number;
  /** Reps a set, or null for a timed set. */
  reps: number | null;
  /** Seconds a set, for a timed set (a hold, a stretch); null otherwise. */
  hold_seconds: number | null;
  /** Pounds; null for bodyweight, a band, or a weight the coach can't know. */
  weight_lb: number | null;
  rest_seconds: number;
  /** Done one side at a time. */
  each_side: boolean;
  /** Not in their Spellbook: saved there when the program is kept. */
  new: boolean;
  /** For a new exercise: what it needs (from the equipment list; empty is bodyweight) and the areas it works. */
  equipment: string[];
  areas: string[];
}

export interface DraftWorkout {
  /** Unique within the draft; blocks refer to workouts by it. */
  name: string;
  kind: 'lift' | 'ride' | 'run';
  warmup: boolean;
  stretch: boolean;
  yoga: boolean;
  /** Cross training put on the calendar: it has no exercises, and goes only on that training's own days. */
  cross: boolean;
  minutes: number;
  notes: string;
  exercises: DraftExercise[];
}

export interface DraftBlock {
  name: string;
  weeks: number;
  /** Week by week: weighted lifts go up `climb_lb` every `climb_every` weeks (each week gets its own copy). */
  by_week: boolean;
  climb_lb: number;
  climb_every: number;
  /** What goes on each weekday, by workout name. A day can hold a warm-up, a main workout and a stretch. */
  days: { day: number; workouts: string[] }[];
}

export interface ProgramDraft {
  name: string;
  /** The coach's reasons, a sentence or two, for the look-over. */
  summary: string;
  workouts: DraftWorkout[];
  blocks: DraftBlock[];
}

/** An exercise the person already has: their own or a built-in, as the server reads their Spellbook. */
export interface CatalogExercise {
  name: string;
  areas: string[];
  muscles?: string[] | null;
  /** What it needs; empty is bodyweight, null or missing is not known. */
  equipment?: string[] | null;
}

/** Change something's quick picks (rule 33): what the button says, and what the coach is asked. */
export const CHANGE_PICKS: { label: string; ask: string }[] = [
  { label: 'Shorter workouts', ask: 'Make each workout shorter, about 15 minutes less, keeping the main lifts.' },
  { label: 'One day fewer', ask: 'Train one day fewer each week, keeping the other days as they are.' },
  { label: 'Easier to start', ask: 'Make the first weeks easier: fewer sets and lighter weights to start.' },
  { label: 'More splits work', ask: 'Add more splits and hip mobility work.' },
];

/** What Change something sends the coach: the picked quick picks, then the person's own words; empty if neither. */
export function changeAsk(picked: string[], own: string): string {
  const asks = CHANGE_PICKS.filter((c) => picked.includes(c.label)).map((c) => c.ask);
  const words = own.trim();
  return [...asks, words].filter(Boolean).join(' ').slice(0, DRAFT_LIMITS.note);
}

export const DRAFT_LIMITS = { name: 60, summary: 400, notes: 300, workouts: 24, exercises: 14, blocks: 4, note: 300, own: 3, ownWords: 40, fromTraining: 2000, goals: 6, goalExercises: 4, goalDetail: 300 };

const isInt = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const uniq = <T,>(xs: T[]) => Array.from(new Set(xs));
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Cleans the wizard's answers as the screen sent them: unknown values dropped, numbers kept to the choices on screen,
 * and a sensible default for anything missing, so a stale or tampered request can't reach the coach as nonsense.
 */
export function cleanAnswers(raw: unknown): ProgramAnswers {
  const a = (raw ?? {}) as Record<string, any>;
  const days = (v: unknown) => uniq((Array.isArray(v) ? v : []).filter((d) => isInt(d, 0, 6))).sort((x, y) => x - y);
  const goals = uniq((Array.isArray(a.goals) ? a.goals : []).filter((g: unknown) => GOALS.includes(g as Goal))).slice(0, 2) as Goal[];
  const custom = (Array.isArray(a.easyOn) ? a.easyOn : [])
    .map((x: unknown) => text(x, DRAFT_LIMITS.ownWords))
    .filter((x: string) => x && !EASY_ON.includes(x as (typeof EASY_ON)[number]));
  const listed = EASY_ON.filter((x) => Array.isArray(a.easyOn) && a.easyOn.includes(x));
  return {
    goals: goals.length ? goals : ['fitness'],
    experience: EXPERIENCE.includes(a.experience) ? a.experience : 'new',
    days: days(a.days).length ? days(a.days) : [1, 3, 5],
    minutes: MINUTES.includes(a.minutes) ? a.minutes : 45,
    weeks: WEEKS.includes(a.weeks) ? a.weeks : 4,
    equipment: EQUIPMENT.filter((x) => Array.isArray(a.equipment) && a.equipment.includes(x)),
    heaviestLb: isInt(a.heaviestLb, 1, 300) ? a.heaviestLb : null,
    cross: (Array.isArray(a.cross) ? a.cross : [])
      .filter((c: any) => CROSS.includes(c?.what))
      .slice(0, CROSS.length)
      .map((c: any): CrossTraining => ({
        what: c.what,
        ...(c.what === 'sport' ? { sport: text(c.sport, DRAFT_LIMITS.ownWords) || 'A sport' } : {}),
        days: days(c.days),
        hard: c.hard === true,
        onCalendar: c.onCalendar === true,
      })),
    warmup: a.warmup !== false,
    stretching: STRETCHING.includes(a.stretching) ? a.stretching : 'after',
    easyOn: [...listed, ...custom.slice(0, DRAFT_LIMITS.own)],
    note: text(a.note, DRAFT_LIMITS.note),
    progressGoals: cleanGoals(a.progressGoals),
    fromTraining: text(a.fromTraining, DRAFT_LIMITS.fromTraining),
  };
}

/** The picked goals as the screen sent them: known kinds, short text, a few exercises each, no repeats. */
function cleanGoals(raw: unknown): ProgramGoal[] {
  const seen = new Set<string>();
  return (Array.isArray(raw) ? raw : [])
    .map((g: any): ProgramGoal | null => {
      const id = text(g?.id, 60);
      const name = text(g?.name, DRAFT_LIMITS.name);
      if (!id || !name || seen.has(id) || !PROGRAM_GOAL_KINDS.includes(g?.kind)) return null;
      seen.add(id);
      const exercises = uniq((Array.isArray(g.exercises) ? g.exercises : []).map((x: unknown) => text(x, DRAFT_LIMITS.name)).filter(Boolean)).slice(0, DRAFT_LIMITS.goalExercises) as string[];
      const date = typeof g.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.date) ? g.date : undefined;
      return { id, kind: g.kind, name, exercises, perWeek: g.perWeek === 2 ? 2 : 1, detail: text(g.detail, DRAFT_LIMITS.goalDetail), ...(date ? { date } : {}) };
    })
    .filter((g): g is ProgramGoal => !!g)
    .slice(0, DRAFT_LIMITS.goals);
}

/** The cross training's name as a workout and in the coach's brief: "Climbing", "Soccer". */
export const crossName = (c: CrossTraining) =>
  c.what === 'sport' ? c.sport || 'A sport' : c.what[0].toUpperCase() + c.what.slice(1);

const lower = (s: string) => s.trim().toLowerCase();
/** Free weights the heaviest dumbbell caps. */
const CAPPED = ['Dumbbells', 'Kettlebell'];
const LEGS = ['Quads', 'Hamstrings', 'Glutes', 'Calves'];

/**
 * Checks a program as the coach sent it against the answers and the Spellbook, and returns a clean copy (exercise names
 * as the Spellbook spells them, `new` set by the app, not the coach) or the problems, worded for the coach to fix.
 * `assistant`: a program an outside assistant sent (assistant-plans spec, rule 45). Only its shape is checked: there are
 * no wizard answers, so equipment, days, length, warm-ups, stretching, cross training and goals aren't held to any.
 */
export function checkProgram(
  raw: unknown,
  answers: ProgramAnswers,
  catalog: CatalogExercise[],
  { assistant = false }: { assistant?: boolean } = {},
): { draft: ProgramDraft } | { problems: string[] } {
  const problems: string[] = [];
  const r = (raw ?? {}) as Record<string, any>;
  const name = text(r.name, DRAFT_LIMITS.name);
  if (!name) problems.push('name is missing.');
  const known = new Map(catalog.map((e) => [lower(e.name), e]));
  const have = new Set(answers.equipment);
  const fits = (need: string[] | null | undefined) => assistant || need == null || need.every((x) => have.has(x));

  // Workouts
  const list: any[] = Array.isArray(r.workouts) ? r.workouts : [];
  if (!list.length) problems.push('workouts must be a list with at least one workout.');
  if (list.length > DRAFT_LIMITS.workouts) problems.push(`A program can have at most ${DRAFT_LIMITS.workouts} workouts.`);
  const workouts: DraftWorkout[] = [];
  const byName = new Map<string, DraftWorkout>();
  list.slice(0, DRAFT_LIMITS.workouts).forEach((w, i) => {
    const wName = text(w?.name, DRAFT_LIMITS.name);
    const at = `Workout "${wName || i + 1}"`;
    if (!wName) return void problems.push(`workouts[${i}].name is missing.`);
    if (byName.has(lower(wName))) problems.push(`${at} is listed twice; workout names must be unique.`);
    const kind = w?.kind === 'ride' || w?.kind === 'run' ? w.kind : 'lift';
    const cross = !assistant && w?.cross === true;
    const minutes = isInt(w?.minutes, 5, 240) ? w.minutes : 0;
    if (!minutes) problems.push(`${at}: minutes must be a whole number from 5 to 240.`);
    const exList: any[] = Array.isArray(w?.exercises) ? w.exercises : [];
    if (!cross && kind === 'lift' && !exList.length) problems.push(`${at} has no exercises.`);
    if (cross && exList.length) problems.push(`${at} is cross training put on the calendar, so it has no exercises.`);
    if (exList.length > DRAFT_LIMITS.exercises) problems.push(`${at} has more than ${DRAFT_LIMITS.exercises} exercises.`);
    const exercises: DraftExercise[] = [];
    exList.slice(0, DRAFT_LIMITS.exercises).forEach((x) => {
      const asked = text(x?.name, DRAFT_LIMITS.name);
      if (!asked) return void problems.push(`${at}: an exercise has no name.`);
      const mine = known.get(lower(asked));
      const eName = mine ? mine.name : asked;
      const ex = `${at}, ${eName}`;
      const equipment = mine ? mine.equipment ?? null : EQUIPMENT.filter((e) => Array.isArray(x?.equipment) && x.equipment.includes(e));
      if (!fits(equipment)) problems.push(`${ex} needs ${(equipment || []).filter((e) => !have.has(e)).join(', ')}, which they don't have.`);
      const sets = isInt(x?.sets, 1, 10) ? x.sets : 0;
      if (!sets) problems.push(`${ex}: sets must be 1 to 10.`);
      const reps = isInt(x?.reps, 1, 50) ? x.reps : null;
      const hold = isInt(x?.hold_seconds, 5, 600) ? x.hold_seconds : null;
      if ((reps == null) === (hold == null)) problems.push(`${ex}: give either reps (1 to 50) or hold_seconds (5 to 600), not both.`);
      let weight = typeof x?.weight_lb === 'number' && x.weight_lb > 0 && x.weight_lb <= 1000 ? Math.round(x.weight_lb * 2) / 2 : null;
      if (!assistant && !have.size && weight != null) problems.push(`${ex}: they have no equipment, so no weights.`);
      const capped = (equipment || []).length > 0 && (equipment || []).every((e) => CAPPED.includes(e));
      if (weight != null && answers.heaviestLb != null && capped && weight > answers.heaviestLb)
        problems.push(`${ex}: ${weight} lb is over their heaviest dumbbell (${answers.heaviestLb} lb).`);
      if (!assistant && !have.size) weight = null;
      exercises.push({
        name: eName,
        sets,
        reps,
        hold_seconds: hold,
        weight_lb: weight,
        rest_seconds: isInt(x?.rest_seconds, 0, 300) ? x.rest_seconds : 60,
        each_side: x?.each_side === true,
        new: !mine,
        equipment: equipment || [],
        areas: mine ? mine.areas : (Array.isArray(x?.areas) ? x.areas : []).filter((a: unknown) => typeof a === 'string').slice(0, 6),
      });
    });
    const workout: DraftWorkout = {
      name: wName,
      kind,
      warmup: w?.warmup === true,
      stretch: w?.stretch === true,
      yoga: w?.yoga === true,
      cross,
      minutes,
      notes: text(w?.notes, DRAFT_LIMITS.notes),
      exercises,
    };
    if (!assistant && workout.warmup && !answers.warmup) problems.push(`${at} is a warm-up, but they asked for no warm-ups.`);
    if (!assistant && workout.stretch && answers.stretching === 'none') problems.push(`${at} is a stretch, but they asked for no stretching.`);
    workouts.push(workout);
    byName.set(lower(wName), workout);
  });

  // Blocks
  const blockList: any[] = Array.isArray(r.blocks) ? r.blocks : [];
  if (!blockList.length || blockList.length > DRAFT_LIMITS.blocks) problems.push(`blocks must be a list of 1 to ${DRAFT_LIMITS.blocks} blocks.`);
  const crossDays = new Map<number, CrossTraining[]>();
  answers.cross.forEach((c) => c.days.forEach((d) => crossDays.set(d, [...(crossDays.get(d) || []), c])));
  const used = new Set<string>();
  const blocks: DraftBlock[] = blockList.slice(0, DRAFT_LIMITS.blocks).map((b, i) => {
    const bName = text(b?.name, 40) || `Block ${i + 1}`;
    const at = `Block "${bName}"`;
    const weeks = isInt(b?.weeks, 1, 12) ? b.weeks : 0;
    if (!weeks) problems.push(`${at}: weeks must be 1 to 12.`);
    const by_week = b?.by_week === true;
    const climb_lb = by_week && isInt(b?.climb_lb, 0, 20) ? b.climb_lb : 0;
    const climb_every = by_week && isInt(b?.climb_every, 1, 4) ? b.climb_every : 1;
    const seen = new Set<number>();
    const days: DraftBlock['days'] = [];
    (Array.isArray(b?.days) ? b.days : []).forEach((d: any) => {
      if (!isInt(d?.day, 0, 6)) return void problems.push(`${at}: day must be 0 (Sunday) to 6 (Saturday).`);
      if (seen.has(d.day)) return void problems.push(`${at}: ${DAY[d.day]} is listed twice.`);
      seen.add(d.day);
      const names: string[] = [];
      (Array.isArray(d.workouts) ? d.workouts : []).forEach((n: unknown) => {
        const w = typeof n === 'string' ? byName.get(lower(n)) : undefined;
        if (!w) return void problems.push(`${at}, ${DAY[d.day]}: "${String(n)}" isn't one of the workouts.`);
        names.push(w.name);
        used.add(w.name);
      });
      if (names.length) days.push({ day: d.day, workouts: names });
    });
    days.sort((x, y) => x.day - y.day);
    if (!assistant) checkDays(at, days, byName, answers, crossDays, problems);
    return { name: bName, weeks, by_week, climb_lb, climb_every, days };
  });
  const total = blocks.reduce((s, b) => s + b.weeks, 0);
  if (!assistant && blocks.length && total !== answers.weeks) problems.push(`The blocks add up to ${total} weeks; they asked for ${answers.weeks}.`);
  workouts.filter((w) => !used.has(w.name)).forEach((w) => problems.push(`Workout "${w.name}" isn't on any day.`));

  if (!assistant && blocks[0]) checkGoals(blocks[0], byName, answers, known, fits, problems);

  if (problems.length) return { problems: uniq(problems) };
  return { draft: { name, summary: text(r.summary, DRAFT_LIMITS.summary), workouts, blocks } };
}

/**
 * The picked goals against the first block (rule 47): each exercise a goal needs is on at least its days a week (no
 * more than the block trains), unless the equipment picked doesn't allow it.
 */
function checkGoals(
  block: DraftBlock,
  byName: Map<string, DraftWorkout>,
  answers: ProgramAnswers,
  known: Map<string, CatalogExercise>,
  fits: (need: string[] | null | undefined) => boolean,
  problems: string[],
) {
  const training = block.days.filter((d) => d.workouts.some((n) => !byName.get(lower(n))?.cross)).length;
  answers.progressGoals.forEach((g) =>
    g.exercises.forEach((ex) => {
      const mine = known.get(lower(ex));
      if (mine && !fits(mine.equipment)) return;
      const need = Math.min(g.perWeek, Math.max(1, training));
      const on = block.days.filter((d) => d.workouts.some((n) => byName.get(lower(n))?.exercises.some((e) => lower(e.name) === lower(ex)))).length;
      if (on < need)
        problems.push(
          `Goal "${g.name}": ${mine?.name ?? ex} must be in block "${block.name}" on at least ${need === 1 ? 'one day' : need + ' days'} a week (it's on ${on}).`,
        );
    }),
  );
}

/** A block's week against the answers: days, cross training, warm-ups, stretching, length, and climbing and legs rules. */
function checkDays(
  at: string,
  days: DraftBlock['days'],
  byName: Map<string, DraftWorkout>,
  answers: ProgramAnswers,
  crossDays: Map<number, CrossTraining[]>,
  problems: string[],
) {
  const asked = new Set(answers.days);
  const get = (n: string) => byName.get(lower(n))!;
  const training = days.filter((d) => d.workouts.some((n) => !get(n).cross));
  if (training.length > answers.days.length)
    problems.push(`${at} trains ${training.length} days a week; they asked for ${answers.days.length}.`);
  const climbOn = (d: number) => (crossDays.get(d) || []).filter((c) => c.what === 'climbing');
  const hardLegsDay = (d: number) => (crossDays.get(d) || []).some((c) => c.hard && (c.what === 'running' || c.what === 'cycling'));

  days.forEach(({ day, workouts }) => {
    const ws = workouts.map(get);
    const where = `${at}, ${DAY[day]}`;
    const own = ws.filter((w) => !w.cross);
    if (own.length && !asked.has(day)) problems.push(`${where} isn't one of their training days.`);
    ws.filter((w) => w.cross).forEach((w) => {
      const match = (crossDays.get(day) || []).find((c) => c.onCalendar && lower(crossName(c)) === lower(w.name));
      if (!match) problems.push(`${where}: "${w.name}" is cross training, which only goes on its own days when they asked for it on the calendar.`);
    });
    if (!own.length) return;
    const main = own.filter((w) => !w.warmup && !w.stretch);
    const stretchDay = !main.length && own.some((w) => w.stretch);
    if (answers.warmup && main.length && !own.some((w) => w.warmup)) problems.push(`${where} needs a warm-up workout; they asked for one.`);
    if (answers.stretching === 'after' && main.length && !own.some((w) => w.stretch))
      problems.push(`${where} needs a stretch workout as a cool-down; they asked for one after each workout.`);
    const minutes = own.reduce((s, w) => s + w.minutes, 0);
    if (minutes > answers.minutes + 15) problems.push(`${where} adds up to ${minutes} minutes; they asked for about ${answers.minutes}.`);
    if (stretchDay) return;

    // Climbing days and the day before a hard one: no back, biceps or grip work outside warm-ups.
    const next = (day + 1) % 7;
    const climbing = climbOn(day).length > 0 || climbOn(next).some((c) => c.hard) || ws.some((w) => w.cross && isClimbing(w.name));
    if (climbing)
      main.forEach((w) =>
        w.exercises.forEach((e) => {
          if (musclesOf(e).some((m) => CLIMBING_MUSCLES.includes(m)))
            problems.push(`${where}, ${e.name}: no back, biceps or grip work on a climbing day or the day before hard climbing.`);
        }),
      );
    // The day before a hard run or ride: no leg lifting.
    if (hardLegsDay(next))
      main.forEach((w) =>
        w.exercises.forEach((e) => {
          if (e.weight_lb != null && musclesOf(e).some((m) => LEGS.includes(m)))
            problems.push(`${where}, ${e.name}: no heavy leg work the day before a hard run or ride.`);
        }),
      );
  });
  if (answers.stretching === 'own_days' && !days.some((d) => d.workouts.map(get).every((w) => w.stretch || w.warmup) && d.workouts.some((n) => get(n).stretch)))
    problems.push(`${at} needs at least one day of its own for stretching; they asked for that.`);
}

/** The answers as plain lines for the coach. */
export function describeAnswers(a: ProgramAnswers): string {
  const GOAL: Record<Goal, string> = { strength: 'get stronger', muscle: 'build muscle', mobility: 'splits and mobility', fitness: 'feel fitter overall' };
  const EXP: Record<Experience, string> = { new: 'new to training', months: 'a few months of training', years: 'over a year of training' };
  const STR: Record<Stretching, string> = { none: 'no stretching', after: 'a stretch workout as a cool-down on each training day', own_days: 'stretching on days of its own (on their training days)' };
  const dayList = (ds: number[]) => ds.map((d) => DAY[d]).join(', ') || 'no set days';
  return [
    `Goals: ${a.goals.map((g) => GOAL[g]).join(' and ')}. Experience: ${EXP[a.experience]}.`,
    `Training days: ${dayList(a.days)} (${a.days.length} a week). About ${a.minutes} minutes a day, warm-up and stretching included. ${a.weeks} weeks in all.`,
    a.equipment.length
      ? `Equipment: ${a.equipment.join(', ')}.${a.heaviestLb != null ? ` Heaviest dumbbell or kettlebell: ${a.heaviestLb} lb.` : ''}`
      : 'Equipment: none. Bodyweight only, no weights.',
    a.cross.length
      ? 'Also trains: ' +
        a.cross.map((c) => `${crossName(c)} on ${dayList(c.days)}, ${c.hard ? 'hard' : 'easy'}${c.onCalendar ? ' (put it on the calendar as its own workout)' : ' (not on the calendar)'}`).join('; ') +
        '.'
      : 'No other training.',
    `Warm-up: ${a.warmup ? 'a warm-up workout of 5 to 10 minutes on each training day' : 'none'}. Stretching: ${STR[a.stretching]}.`,
    a.easyOn.length ? `Go easy on: ${a.easyOn.join(', ')}.` : 'Nothing to go easy on.',
    a.progressGoals.length
      ? 'Goals from their Progress page to build in:\n' +
        a.progressGoals
          .map((g) => {
            const days = g.perWeek === 2 ? 'on at least 2 training days a week' : 'at least once a week';
            const need = g.exercises.length ? ` Put ${g.exercises.join(', ')} in the first block ${days}.` : '';
            return `- ${g.name}${g.date ? ` (by ${g.date})` : ''}: ${g.detail}${need}`;
          })
          .join('\n')
      : '',
    a.note ? `Their note: ${a.note}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
