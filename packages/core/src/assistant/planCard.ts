// The plan card from Claude or ChatGPT (assistant-plans spec, rules 3–9): what it says, the plan by week, and the
// messages that ask the assistant for changes. Shared by the web's Calendar card and the phone's, so both say the same.

import { plural } from '../helpers';
import { shortDate, type PlanDraft, type PlanWorkout } from '../planDraft';
import type { Suggestion } from '../coach/checkIn';

export type Who = 'claude' | 'chatgpt';

export const ASSISTANTS: Record<
  Who,
  {
    name: string;
    /** A new chat with the message typed in. */
    chat: (message: string) => string;
    change: (title: string) => string;
    changeProgram: (name: string) => string;
    changeChange: (what: string) => string;
  }
> = {
  claude: {
    name: 'Claude',
    chat: (m) => `https://claude.ai/new?q=${encodeURIComponent(m)}`,
    change: (title) => `In Moonshot, change my plan “${title}”: `,
    changeProgram: (name) => `In Moonshot, change my program “${name}”: `,
    changeChange: (what) => `In Moonshot, change your suggestion for ${what}: `,
  },
  chatgpt: {
    name: 'ChatGPT',
    chat: (m) => `https://chatgpt.com/?q=${encodeURIComponent(m)}`,
    change: (title) => `In Moonshot, change my plan “${title}”. Ask me what I’d like to change.`,
    changeProgram: (name) => `In Moonshot, change my program “${name}”. Ask me what I’d like to change.`,
    changeChange: (what) => `In Moonshot, change your suggestion for ${what}. Ask me what I’d like to change.`,
  },
};

/** What to call whoever sent a plan: the connector records 'claude', 'chatgpt', or 'assistant' when it can't tell. */
export const senderName = (source: string) => (source === 'claude' || source === 'chatgpt' ? ASSISTANTS[source].name : 'Your assistant');

/** Changes go back to whoever sent the plan, or else the first assistant on offer. */
export const changeWith = (d: Pick<PlanDraft, 'source'>, available: Who[]): Who =>
  (d.source === 'claude' || d.source === 'chatgpt') && available.includes(d.source) ? d.source : available[0] ?? 'claude';

/** A change to upcoming workouts an assistant sent (rule 49). */
export const changeOf = (d: PlanDraft): Suggestion | null => d.plan?.change ?? null;
/** What a change is about, for the message to the assistant: the exercise, or the workout to move or add to. */
export const changeAbout = (s: Suggestion) => (s.kind === 'move_day' || s.kind === 'add' ? s.workout ?? 'my workout' : s.exercise ?? 'my workout');

/** The chat that Ask … for changes opens, with its message typed in. */
export function askUrl(d: PlanDraft, available: Who[]): string {
  const who = changeWith(d, available);
  const a = ASSISTANTS[who];
  const p = d.plan?.program;
  const c = changeOf(d);
  return a.chat(p ? a.changeProgram(p.name) : c ? a.changeChange(changeAbout(c)) : a.change(d.title));
}

export const countLabel = (n: number) => plural(n, 'workout');

/** "Mon, Sep 28 to Wed, Oct 7", or "on Tue, Sep 29" when it's all one day. */
export const span = (w: PlanWorkout[]) => {
  const first = w[0].date;
  const last = w[w.length - 1].date;
  return first === last ? `on ${shortDate(first)}` : `${shortDate(first)} to ${shortDate(last)}`;
};

/** The review's line under the title: "6 workouts, Mon, Sep 28 to Wed, Oct 7. Nothing is on your calendar until you add it." */
export const reviewLine = (d: PlanDraft) =>
  `${d.summary ? d.summary + ' ' : ''}${countLabel(d.plan.workouts.length)}, ${span(d.plan.workouts)}. Nothing is on your calendar until you add it.`;

/** The plan by week (Sunday to Saturday, as everywhere else in the app). */
export function planWeeks(workouts: PlanWorkout[]): { start: string; label: string; list: PlanWorkout[] }[] {
  const weekOf = (iso: string) => {
    const d = new Date(iso + 'T12:00:00');
    d.setDate(d.getDate() - d.getDay());
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const weeks: { start: string; label: string; list: PlanWorkout[] }[] = [];
  for (const w of workouts) {
    const start = weekOf(w.date);
    const last = weeks[weeks.length - 1];
    if (last && last.start === start) last.list.push(w);
    else weeks.push({ start, label: `Week ${weeks.length + 1} · from ${shortDate(start)}`, list: [w] });
  }
  return weeks;
}

/** "Warm-up", "Stretch" or "Yoga" before a workout's name, or nothing. */
export const planTag = (w: PlanWorkout) => (w.warmup ? 'Warm-up' : w.stretch ? 'Stretch' : w.yoga ? 'Yoga' : '');
/** The workout's icon. */
export const planIcon = (w: PlanWorkout) => (w.kind === 'run' ? 'run' : w.kind === 'ride' ? 'bike' : w.stretch ? 'lunge' : w.yoga ? 'flower' : 'h');
/** "5 exercises · ~45 min", or "Run/Walk · 30 min · 3 mi · Endurance". */
export const planMeta = (w: PlanWorkout) => {
  if (w.kind === 'ride' || w.kind === 'run')
    return [w.kind === 'run' ? 'Run/Walk' : '', w.minutes ? `${w.minutes} min` : '', w.ride?.miles ? `${w.ride.miles} mi` : '', w.ride?.zone ?? ''].filter(Boolean).join(' · ');
  const n = w.exercises?.length ?? 0;
  return [plural(n, 'exercise'), w.minutes ? `~${w.minutes} min` : ''].filter(Boolean).join(' · ');
};

/** After Add: "Your new program is on the calendar: 6 workouts, starting Mon, Dec 21." */
export const addedNotice = (w: PlanWorkout[]) => `Your new program is on the calendar: ${countLabel(w.length)}, starting ${shortDate(w[0].date)}.`;

/** The card's title for a plan of workouts, a program or a change. */
export const cardTitle = (d: PlanDraft) =>
  d.plan?.change ? `${senderName(d.source)} suggested a change` : `${senderName(d.source)} sent you ${d.plan?.program ? 'a program' : 'a new program'}`;

/** What a draft holds: dated workouts, a whole program (rule 45) or a change to upcoming workouts (rule 49). */
export const draftKind = (d: PlanDraft): 'plan' | 'program' | 'change' | 'empty' =>
  d.plan?.change ? 'change' : d.plan?.program ? 'program' : d.plan?.workouts?.length ? 'plan' : 'empty';
