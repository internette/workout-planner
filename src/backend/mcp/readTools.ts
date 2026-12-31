import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { vendorOn } from '@/shared/vendors';
import { checkInFor, checkRowsFor, planRowsFor } from './rows';
import { calendarView, checkInView, chronicleView, historyView, isIso, isoPlus, MAX_CALENDAR_DAYS, programsView, progressView, workoutView } from './views';

// The connector's reading tools: everything Moonshot shows the person, worked out the way the app works it out.
// Reading never changes anything. docs/specs/assistant-plans.md, "What the assistant can read". Server only.

const today = {
  type: 'string',
  description: "The person's own date today, YYYY-MM-DD, where they are. Always send it: Moonshot's server runs on UTC, a day ahead of the Americas every evening.",
};
const range = (what: string) => ({
  from: { type: 'string', description: `First day, YYYY-MM-DD. Leave out for ${what}.` },
  to: { type: 'string', description: `Last day, YYYY-MM-DD, at most ${MAX_CALENDAR_DAYS} days after from.` },
});
const read = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export const READ_TOOLS = [
  {
    name: 'get_calendar',
    title: 'Read the calendar',
    description:
      "The person's calendar for a range of days, as Moonshot shows it: each workout on each day with its kind, its program and week, its status (Done, Partly done, Missed, In progress, Planned), each exercise's plan, what was ticked and each set as logged, the time it took, and the days a streak shield covered. Days with nothing planned are left out (they're rest days).",
    inputSchema: { type: 'object', additionalProperties: false, properties: { today, ...range('this week (Sunday to Saturday)') } },
    annotations: read,
  },
  {
    name: 'get_workout',
    title: 'Read a workout',
    description: 'One workout from the Spellbook by name (their own first, then the built-in ones): its kind, length, target areas, notes, and each exercise with its plan ("3 × 8 · 45 lb · 90 sec rest"), or a ride or run plan.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['name'], properties: { name: { type: 'string' }, today } },
    annotations: read,
  },
  {
    name: 'get_exercise_history',
    title: "Read an exercise's history",
    description:
      'Every session an exercise was logged in, newest first, as its History page shows it: the sets as logged ("45 × 8, 45 × 8, 40 × 6"; each side on its own), the heaviest set, the best ever, and Last time. Either side counts as the exercise.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['exercise'], properties: { exercise: { type: 'string' }, today } },
    annotations: read,
  },
  {
    name: 'get_programs',
    title: 'Read programs',
    description:
      'Their programs (blocks, weeks, which workouts fall on which weekdays) and every run of one: when it started and ends, whether it is running, complete, finished or ended early, where they are in it now, and sessions done of those planned. Also lists the built-in programs.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { today } },
    annotations: read,
  },
  {
    name: 'get_chronicle',
    title: 'Read Chronicle entries',
    description: 'Their Chronicle (training diary) entries for a range of days, newest first: the workout, its day, mood (Happy, Neutral, Sad, Mad), effort (Easy, Steady, Solid, Hard, All out) and notes.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { today, ...range('the last 30 days') } },
    annotations: read,
  },
  {
    name: 'get_progress',
    title: 'Read progress',
    description:
      'What the Progress and Profile pages show: the streak, longest streak and this week\'s streak shield, this week (done, partly, not done, to go), sessions per week for the last 8 weeks, all-time totals, personal bests, rank and XP, the boss fight, achievements, what they stuck with, and their readiness checks with each sign.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { today } },
    annotations: read,
  },
  {
    name: 'get_coach_checkin',
    title: "Read the coach's check-in",
    description: "This week's check-in from Moonshot's own coach, if there is one: its headline, summary and suggestions. Says so when the coach is switched off.",
    inputSchema: { type: 'object', additionalProperties: false, properties: { today } },
    annotations: read,
  },
] as const;

export const READ_TOOL_NAMES: ReadonlySet<string> = new Set(READ_TOOLS.map((t) => t.name));

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> };
const reply = (value: Record<string, unknown>): ToolResult => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 1) }], structuredContent: value });
const problem = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true });

/** The day a tool works from: the person's own when sent, else the server's. */
export const todayOf = (args: any) => (isIso(args?.today) ? args.today : new Date().toISOString().slice(0, 10));

/** The week (Sunday to Saturday) `iso` is in. */
const sundayOf = (iso: string) => isoPlus(iso, -new Date(iso + 'T00:00:00Z').getUTCDay());
/** The Monday of the week `iso` is in: how the coach's check-ins are kept. */
const mondayOf = (iso: string) => isoPlus(iso, -((new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7));

/** A range from the arguments, or the problem with it. */
export function rangeOf(args: any, fallback: [string, string]): [string, string] | string {
  if (args?.from != null && !isIso(args.from)) return 'from must be a date, YYYY-MM-DD.';
  if (args?.to != null && !isIso(args.to)) return 'to must be a date, YYYY-MM-DD.';
  const from: string = args?.from ?? (args?.to ? isoPlus(args.to, -(MAX_CALENDAR_DAYS - 1)) : fallback[0]);
  const to: string = args?.to ?? (args?.from ? isoPlus(from, 6) : fallback[1]);
  if (to < from) return 'to is before from.';
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 >= MAX_CALENDAR_DAYS) return `Ask for at most ${MAX_CALENDAR_DAYS} days at a time.`;
  return [from, to];
}

/** Runs one reading tool for the verified person. */
export async function runReadTool(db: SupabaseClient, sub: string, name: string, args: any): Promise<ToolResult> {
  const day = todayOf(args);
  if (name === 'get_coach_checkin') return reply(checkInView(vendorOn('coach') ? await checkInFor(db, sub, mondayOf(day)) : null, vendorOn('coach')));

  let span: [string, string] | null = null;
  if (name === 'get_calendar' || name === 'get_chronicle') {
    const r = rangeOf(args, name === 'get_calendar' ? [sundayOf(day), isoPlus(sundayOf(day), 6)] : [isoPlus(day, -29), day]);
    if (typeof r === 'string') return problem(r);
    span = r;
  }
  const label = name === 'get_workout' ? 'name' : name === 'get_exercise_history' ? 'exercise' : '';
  if (label && (typeof args?.[label] !== 'string' || !args[label].trim())) return problem(`${label} is missing.`);

  const [rows, checkRows] = await Promise.all([planRowsFor(db, sub), name === 'get_progress' ? checkRowsFor(db, sub) : Promise.resolve(null)]);
  // Loaded only when a reading tool runs: it brings the app's own planner code with it.
  const { picture } = await import('./picture');
  const pic = picture(rows, day, checkRows);
  if (name === 'get_calendar') return reply(calendarView(pic, span![0], span![1]));
  if (name === 'get_chronicle') return reply(chronicleView(pic, span![0], span![1]));
  if (name === 'get_workout') return reply(workoutView(pic, args.name));
  if (name === 'get_exercise_history') return reply(historyView(pic, args.exercise));
  if (name === 'get_programs') return reply(programsView(pic));
  return reply(progressView(pic));
}
