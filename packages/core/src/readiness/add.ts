// Add something to get ready for (docs/specs/progress.md, Readiness, rule 22; Suggest signs in docs/specs/coach.md,
// rule 41): the four kinds, what's wrong with what's written so far, and the check it saves. Shared by the web's and
// the phone's Add sheets. No screen code here.

import { SKILLS, type Sign, type SkillId } from '../skills';
import { startingStep, usualReps, weightProblem, type Check, type CheckType, type ReadinessFacts } from './readiness';

/** A quick check being written. */
export interface QuickDraft {
  question: string;
  unit: string;
  target: string;
  lower: boolean;
}

export const blankQuick = (): QuickDraft => ({ question: '', unit: '', target: '', lower: false });

/** Up to four quick checks of your own. */
export const MAX_QUICK = 4;

/** A written quick check as a sign, or null when it isn't finished. */
export function quickSign(q: QuickDraft, i: number): Extract<Sign, { kind: 'check' }> | null {
  const question = q.question.trim();
  const target = q.target.trim() === '' ? NaN : Number(q.target);
  if (!question || !Number.isFinite(target)) return null;
  const unit = q.unit.trim();
  const ask = /\?$/.test(question) ? question : question + '?';
  return {
    kind: 'check',
    id: 'q' + (i + 1),
    title: question.replace(/\?\s*$/, '') + ': ' + (q.lower ? 'down to ' : '') + target + (unit ? ' ' + unit : ''),
    question: ask,
    unit,
    target,
    ...(q.lower ? { lower: true } : {}),
  };
}

export interface AddDraft {
  type: CheckType;
  skill: SkillId;
  /** The lift, for a heavier weight. */
  lift: string;
  /** The weight wanted, as typed. */
  target: string;
  name: string;
  /** A season or event's date. */
  date: string;
  quick: QuickDraft[];
  /** The coach's suggested signs, for a season or event. */
  suggested: Sign[];
}

export interface AddContext {
  today: string;
  /** The heaviest weight logged for each lift with one. */
  bests: Record<string, number>;
  facts: ReadinessFacts;
}

/** The lifts a heavier weight can be for: every lift with a weight logged, by name. */
export const weightChoices = (bests: Record<string, number>) => Object.keys(bests).sort((a, b) => a.localeCompare(b));

/** Where a new skill check starts: "You're on step 3 of 5: slow lowers. We worked that out from your logs." */
export function skillStartLine(skill: SkillId, f: ReadinessFacts): { step: number; line: string } {
  const i = startingStep(skill, f);
  const sk = SKILLS.find((k) => k.id === skill)!;
  return { step: i, line: 'You’re on step ' + (i + 1) + ' of ' + sk.steps.length + ': ' + sk.steps[i].name.toLowerCase() + '. We worked that out from your logs.' };
}

/** Under Ready for: "Your best: 60 lb." and, once above it, what the sign will be. */
export function weightHint(lift: string, target: string, ctx: AddContext): string {
  const best = ctx.bests[lift] ?? 0;
  const reps = usualReps(lift, ctx.facts);
  const n = Number(target);
  return 'Your best: ' + best + ' lb.' + (n > best ? ' Ready when ' + (n - 5) + ' lb × ' + reps + ' feels steady twice in 2 weeks.' : '');
}

/** The signs a season or event, or something of your own, saves: the coach's (for an event), then the quick checks
 * written in full. A quick check left blank is skipped. */
function signsOf(d: AddDraft) {
  const written = d.quick.filter((q) => q.question.trim() || q.target.trim()).map(quickSign);
  const all = [...(d.type === 'event' ? d.suggested : []), ...written.filter((s): s is NonNullable<typeof s> => !!s)].map((s, i) => ({ ...s, id: 's' + (i + 1) }));
  return { written, all };
}

/** What's wrong with the draft, in plain words, or null when it can be saved. */
export function addProblem(d: AddDraft, ctx: AddContext): string | null {
  if (d.type === 'weight') return d.lift ? weightProblem(Number(d.target), ctx.bests[d.lift] ?? 0) : 'Log a lift with a weight first.';
  if (d.type === 'event' || d.type === 'own') {
    const { written, all } = signsOf(d);
    if (!d.name.trim()) return d.type === 'event' ? 'Name it, like Ski season.' : 'Name what you’re getting ready for.';
    if (d.type === 'event' && (!d.date || d.date < ctx.today)) return 'Pick its date, today or later.';
    if (written.some((s) => !s)) return 'Give each quick check a question and where it’s ready.';
    if (!all.length) return d.type === 'event' ? 'Add a quick check, or ask the coach to suggest signs.' : 'Add a quick check.';
  }
  return null;
}

/** The check to save (today is its day), for a draft with no problem. */
export function checkFromDraft(d: AddDraft, ctx: AddContext): Omit<Check, 'id'> {
  const setOn = ctx.today;
  if (d.type === 'skill')
    return { type: 'skill', name: SKILLS.find((k) => k.id === d.skill)?.name ?? '', skill: d.skill, step: startingStep(d.skill, ctx.facts), stepSince: ctx.today, setOn };
  if (d.type === 'weight') return { type: 'weight', name: d.lift, target: Number(d.target), weightStep: 5, reps: usualReps(d.lift, ctx.facts), setOn };
  return { type: d.type, name: d.name.trim(), signs: signsOf(d).all, ...(d.type === 'event' ? { date: d.date } : {}), setOn };
}

// ---- Asking the coach (coach spec, rules 41 to 44) ----

const TROUBLE: Record<string, string> = {
  unfit: 'The coach couldn’t come up with anything here. Try again, or add your own.',
  limit: 'That’s all your coach requests for today. You can add your own instead.',
  off: 'The coach is off for your account.',
  not_configured: 'The coach isn’t set up yet.',
  not_ready: 'The coach isn’t set up yet.',
  refused: 'The coach couldn’t help with this one.',
  busy: 'The coach is busy right now. Try again in a minute.',
  bad_request: 'Give it a name and a date from today on first.',
  signed_out: 'You’ve been signed out. Sign in again to ask the coach.',
};
export const COACH_FAILED = 'Couldn’t reach the coach. Check your connection and try again.';
export const COACH_OFFLINE = 'You’re offline. The coach can help once you’re back online.';

/** What went wrong asking the coach, in plain words, from the server's state. */
export const coachTrouble = (state: unknown): string => TROUBLE[String(state)] ?? COACH_FAILED;

/** "Uses 1 coach request · 3 left today" */
export const requestNote = (left: number | null) => 'Uses 1 coach request' + (left == null ? '' : ' · ' + left + ' left today');
