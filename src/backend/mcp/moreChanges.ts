import { checkTitle, MAX_CHECKS, signsOf, weightProblem, type Check } from '@/frontend/features/progress/readiness';
import { MON3 } from '@/frontend/shared/constants';
import { isoAdd, nextWeek, restOfWeek } from '@/frontend/shared/lighterWeek';
import { PUSH_WEEKS, pushMoves, pushStarts } from '@/frontend/shared/programs';
import { SKILLS, type Sign } from '@/frontend/shared/skills';
import { weekPushPlan } from '@/frontend/shared/weekPush';
import { dayName } from './changes';
import type { Picture } from './picture';

// The second set of changes the assistant can make straight away: pushing a program or a week back, a lighter week,
// and readiness checks, each worked out the way the app's own sheets work it out. Nothing here saves: each returns
// what to save, or a problem in plain words. docs/specs/assistant-plans.md, rules 32–37.

const key = (n: string) => n.trim().toLowerCase();
const weeksText = (n: number) => (n === 1 ? 'a week' : `${n} weeks`);
const shortDay = (iso: string) => `${MON3[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
/** "Dec 28 – Jan 3", "Jan 4–10". */
export const rangeName = (from: string, to: string) =>
  from.slice(0, 7) === to.slice(0, 7) ? `${shortDay(from)}–${Number(to.slice(8, 10))}` : `${shortDay(from)} – ${shortDay(to)}`;
/** The Sunday a day's week starts on, as the Calendar's weeks do. */
const sundayOf = (iso: string) => isoAdd(iso, -new Date(iso + 'T00:00:00Z').getUTCDay());

function weeksOf(n: unknown): number | string {
  if (n == null) return 1;
  return Number.isInteger(n) && (n as number) >= PUSH_WEEKS.min && (n as number) <= PUSH_WEEKS.max ? (n as number) : 'weeks must be 1 to 4.';
}

// ---- Push a program back (rule 32) ----

export type ProgramPushArgs = { program: string; from?: 'missed' | 'today' | 'next_week'; weeks?: number };
export type ProgramPushPlan = {
  runId: string;
  name: string;
  from: string;
  weeks: number;
  /** What to say once saved, from the workouts that really moved. */
  textFor: (ids: string[], first: string | null) => string;
};

export function planProgramPush(pic: Picture, a: ProgramPushArgs): ProgramPushPlan | string {
  const today = pic.todayIso;
  const weeks = weeksOf(a.weeks);
  if (typeof weeks === 'string') return weeks;
  if (!pic.model.programsReady) return "Programs aren't set up in Moonshot yet.";
  const running = pic.model.programRuns.filter((r) => !r.ended && r.end >= today);
  if (!running.length) return 'No program is running just now.';
  const run = running.filter((r) => key(r.name) === key(a.program ?? '')).sort((x, y) => (x.start < y.start ? 1 : -1))[0];
  if (!run) return `No running program is called "${a.program}". Running: ${running.map((r) => r.name).join(', ')}.`;
  const mine = pic.model.entries.filter((e) => e.av.program?.runId === run.id);
  // Still to do: not done. Whether one was started or written about, the save checks; those stay.
  const open = mine.filter((e) => e.av.s !== 'c');
  const starts = pushStarts(run.start, today, open.filter((e) => e.iso < today).map((e) => e.iso));
  const pick = a.from ?? (starts.missed ? 'missed' : 'today');
  if (pick === 'missed' && !starts.missed) return `None of "${run.name}" was missed in the last six days. It can be pushed from today or from its next week.`;
  const from = pick === 'missed' ? starts.missed! : pick === 'next_week' ? starts.next : starts.today;
  if (!pushMoves(open.map((e) => ({ id: e.av.id, iso: e.iso })), from, weeks).length)
    return `Nothing of "${run.name}" is left to push from ${dayName(from)}, so nothing would move.`;
  const end = isoAdd(run.end, weeks * 7);
  return {
    runId: run.id,
    name: run.name,
    from,
    weeks,
    textFor: (ids, first) => {
      const next = first ? mine.find((e) => e.av.id === ids[0]) : null;
      return `“${run.name}” is ${weeksText(weeks)} later now, and ends ${dayName(end)}.` + (next && first ? ` Next up: ${next.av.name} on ${dayName(first)}.` : '');
    },
  };
}

// ---- Push a week back (rule 33) ----

export type WeekPushArgs = { week: string; weeks?: number };
export type WeekPushPlan = {
  plan: ReturnType<typeof weekPushPlan>;
  weeks: number;
  textFor: (first: string | null) => string;
};

export function planWeekPush(pic: Picture, a: WeekPushArgs): WeekPushPlan | string {
  const weeks = weeksOf(a.weeks);
  if (typeof weeks === 'string') return weeks;
  const start = sundayOf(a.week);
  const end = isoAdd(start, 6);
  if (end < pic.todayIso) return `The week of ${rangeName(start, end)} has gone by. A week can be pushed back from this week on.`;
  const entries = pic.model.entries
    .filter((e) => e.iso >= start && e.iso <= end)
    .map((e) => ({ id: e.av.id, iso: e.iso, name: e.av.name, done: pic.ctx.isDoneEntry(e.av), runId: e.av.program?.runId || null, repeat: !!e.av.series }));
  if (!entries.some((e) => !e.done)) return `Nothing in the week of ${rangeName(start, end)} is still to do, so nothing would move.`;
  const plan = weekPushPlan(entries, start, weeks);
  const thisWeek = start <= pic.todayIso;
  return {
    plan,
    weeks,
    textFor: (first) => {
      const next = first ? plan.moves.find((m) => m.to === first) : null;
      return `${thisWeek ? 'This week' : `The week of ${rangeName(start, end)}`} is ${weeksText(weeks)} later now.` + (next ? ` Next up: ${next.name} on ${dayName(next.to)}.` : '');
    },
  };
}

// ---- A lighter week (rule 34) ----

export type LighterArgs = { week?: 'this' | 'next'; how?: 'full' | 'sets' };
export type LighterRange = { from: string; to: string; mode: 'full' | 'sets' };

/** Which days: the rest of this week or next week (Monday to Sunday). `taken`: lighter weeks already taken. */
export function planLighter(todayIso: string, a: LighterArgs, taken: { from: string; to: string }[]): LighterRange | string {
  const r = a.week === 'this' ? restOfWeek(todayIso) : nextWeek(todayIso);
  if (taken.some((m) => m.from <= r.to && r.from <= m.to)) return `${rangeName(r.from, r.to)} is already a lighter week.`;
  return { ...r, mode: a.how === 'sets' ? 'sets' : 'full' };
}

export const lighterText = (r: LighterRange, count: number) =>
  `Made ${rangeName(r.from, r.to)} a lighter week: ${count} ${count === 1 ? 'workout' : 'workouts'}, lifts one set fewer${r.mode === 'full' ? ' at about two-thirds the weight' : ''}. The week after is back to the plan.`;

// ---- Readiness checks (rules 35–37) ----

type QuickArg = { question: string; target: number; unit?: string; lower_is_better?: boolean };
export type AddCheckArgs = {
  kind: 'skill' | 'weight' | 'event' | 'own';
  skill?: string;
  exercise?: string;
  weight_lb?: number;
  name?: string;
  date?: string;
  quick_checks?: QuickArg[];
};

/** A quick check as the app's Add sheet writes one. */
function quickSign(q: QuickArg, i: number): Extract<Sign, { kind: 'check' }> | null {
  const question = String(q?.question ?? '').trim();
  const target = Number(q?.target);
  if (!question || !Number.isFinite(target)) return null;
  const unit = String(q.unit ?? '').trim();
  return {
    kind: 'check',
    id: 's' + (i + 1),
    title: question.replace(/\?\s*$/, '') + ': ' + (q.lower_is_better ? 'down to ' : '') + target + (unit ? ' ' + unit : ''),
    question: /\?$/.test(question) ? question : question + '?',
    unit,
    target,
    ...(q.lower_is_better ? { lower: true } : {}),
  };
}

const checksOf = (pic: Picture): Check[] | null => pic.checks;

export function planAddCheck(pic: Picture, a: AddCheckArgs): { check: Omit<Check, 'id'>; text: string } | string {
  const today = pic.todayIso;
  const checks = checksOf(pic);
  if (!checks) return "Readiness checks can't be read just now, so nothing was added.";
  if (checks.length >= MAX_CHECKS) return `There are already ${MAX_CHECKS} readiness checks, the most Progress holds. One has to go first.`;
  const v = pic.progress();
  const base = { setOn: today };
  if (a.kind === 'skill') {
    const sk = SKILLS.find((k) => key(k.name) === key(a.skill ?? '') || k.id === a.skill);
    if (!sk) return `The skills are ${SKILLS.map((k) => k.name).join(', ')}.`;
    if (checks.some((c) => c.type === 'skill' && c.skill === sk.id)) return `${sk.name} is already on Progress.`;
    const start = v.skillStart(sk.id);
    return {
      check: { ...base, type: 'skill', name: sk.name, skill: sk.id, step: start.step, stepSince: today },
      text: `Added ${sk.name} to Readiness. They're on step ${start.step + 1} of ${start.count}: ${start.name.charAt(0).toLowerCase() + start.name.slice(1)}, worked out from their logs.`,
    };
  }
  if (a.kind === 'weight') {
    const lift = v.weightChoices.find((n) => key(n) === key(a.exercise ?? ''));
    if (!lift) return `A heavier-weight check needs a lift they've logged a weight for${v.weightChoices.length ? `: ${v.weightChoices.join(', ')}` : ''}.`;
    const target = Number(a.weight_lb);
    const bad = weightProblem(target, v.weightBest(lift));
    if (bad) return bad;
    return { check: { ...base, type: 'weight', name: lift, target, weightStep: 5, reps: v.weightReps(lift) }, text: `Added ${lift} ${target} lb to Readiness.` };
  }
  if (a.kind === 'event' || a.kind === 'own') {
    const name = String(a.name ?? '').trim();
    if (!name) return a.kind === 'event' ? 'Name it, like Ski season.' : 'Name what they are getting ready for.';
    if (a.kind === 'event' && (!a.date || a.date < today)) return 'An event needs its date, today or later.';
    const list = a.quick_checks ?? [];
    if (!list.length || list.length > 4) return 'Give it one to four quick checks.';
    const signs = list.map(quickSign);
    if (signs.some((s) => !s)) return 'Each quick check needs a question and where it counts as ready.';
    return {
      check: { ...base, type: a.kind, name, signs: signs as Sign[], ...(a.kind === 'event' ? { date: a.date } : {}) },
      text: `Added ${name} to Readiness${a.kind === 'event' ? ` for ${dayName(a.date!)}` : ''}, with ${list.length} quick ${list.length === 1 ? 'check' : 'checks'}.`,
    };
  }
  return 'kind must be skill, weight, event or own.';
}

/** The check called `name`: by its name or its title on Progress ("Pull-up: slow lowers"). */
function checkCalled(pic: Picture, name: string): Check | string {
  const checks = checksOf(pic);
  if (!checks) return "Readiness checks can't be read just now.";
  if (!checks.length) return 'There are no readiness checks on Progress.';
  const c = checks.find((x) => key(x.name) === key(name) || key(checkTitle(x)) === key(name));
  return c ?? `No readiness check is called "${name}". On Progress: ${checks.map(checkTitle).join(', ')}.`;
}

export type AnswerArgs = { check: string; question?: string; value: number };
export type AnswerPlan = { checkId: string; signId: string; answer: { on: string; value: number }; before: Check['answers']; text: string };

export function planAnswer(pic: Picture, a: AnswerArgs): AnswerPlan | string {
  const c = checkCalled(pic, a.check);
  if (typeof c === 'string') return c;
  if (!Number.isFinite(a.value)) return 'value must be a number.';
  const quick = signsOf(c).filter((s): s is Extract<Sign, { kind: 'check' }> => s.kind === 'check');
  if (!quick.length) return `${checkTitle(c)} has no quick checks: its signs come from the logs.`;
  const q = a.question ? key(a.question) : '';
  const hits = q ? quick.filter((s) => key(s.question).includes(q) || key(s.title).includes(q) || q.includes(key(s.question).replace(/\?$/, ''))) : quick;
  if (hits.length !== 1) return `Which quick check of ${checkTitle(c)}? ${quick.map((s) => `"${s.question}"`).join(' or ')}`;
  const s = hits[0];
  return {
    checkId: c.id,
    signId: s.id,
    answer: { on: pic.todayIso, value: a.value },
    before: c.answers ?? {},
    text: `Saved ${a.value}${s.unit ? ' ' + s.unit : ''} for "${s.question}" on ${checkTitle(c)} (ready at ${s.lower ? 'or under ' : ''}${s.target}${s.unit ? ' ' + s.unit : ''}).`,
  };
}

export function planRemoveCheck(pic: Picture, a: { check: string }): { checkId: string; text: string } | string {
  const c = checkCalled(pic, a.check);
  if (typeof c === 'string') return c;
  return { checkId: c.id, text: `Took ${checkTitle(c)} off Readiness.` };
}
