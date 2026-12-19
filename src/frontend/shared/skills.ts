// The built-in skills a readiness check can follow (docs/specs/progress.md, Readiness, rule 22 and its table): each
// skill's steps, what each step works on, and the signs to move on from it. The last step's signs say it's reached.
// Shared so Progress, the Finish sheet and Move up read the same ladder.
import type { SessionKind } from './trainingStory';

export type SkillId = 'pullup' | 'pushup' | 'splits' | 'handstand';

/** What a workout target asks for: sets of reps (at a weight, when one is set) or sets of a time. */
export interface Dose {
  exercise: string;
  sets: number;
  reps?: number;
  seconds?: number;
  /** Pounds. */
  weight?: number;
}

/**
 * A sign of being ready (rule 20). Each has an id that's unique within its check, so a quick check's answers and a
 * Trial's passes can be kept by it.
 * - `did`: a workout target done in two workouts in the last 14 days.
 * - `often`: done workouts of a kind or body area, `perWeek` times a week, `weeks` weeks in a row. `noun` names one
 *   such workout ("leg day") for the "Add one leg day a week" line.
 * - `streak`: a streak of so many days.
 * - `time`: weeks since the step began.
 * - `check`: a quick check answered in the weekend check-in. Met at `target` or more (or less, when `lower`).
 */
export type Sign =
  | ({ kind: 'did'; id: string } & Dose)
  | { kind: 'often'; id: string; label: string; noun?: string; perWeek: number; weeks: number; areas?: string[]; kinds?: SessionKind[] }
  | { kind: 'streak'; id: string; days: number }
  | { kind: 'time'; id: string; weeks: number }
  | { kind: 'check'; id: string; title: string; question: string; unit: string; target: number; lower?: boolean };

export interface SkillStep {
  /** "Slow lowers", as in "Move up to slow lowers?". */
  name: string;
  /** What the step works on, put into workouts when you move up to it. */
  work: Dose[];
  /** The signs to move on from this step (for the last step: to reach the skill). */
  signs: Sign[];
}

export interface Skill {
  id: SkillId;
  name: string;
  /** The body areas its exercises work, for one the Spellbook doesn't have yet when you move up. */
  areas: string[];
  steps: SkillStep[];
}

const did = (id: string, exercise: string, sets: number, more: { reps?: number; seconds?: number }): Sign => ({ kind: 'did', id, exercise, sets, ...more });
const time = (weeks: number): Sign => ({ kind: 'time', id: 'time', weeks });

export const SKILLS: Skill[] = [
  {
    id: 'pullup',
    name: 'Pull-up',
    areas: ['Back', 'Arms'],
    steps: [
      { name: 'Dead hang', work: [{ exercise: 'Dead Hang', sets: 3, seconds: 20 }], signs: [did('hang', 'Dead Hang', 3, { seconds: 30 }), time(2)] },
      {
        name: 'Scapular pull-ups',
        work: [
          { exercise: 'Scapular Pull-Up', sets: 3, reps: 5 },
          { exercise: 'Hollow Body Hold', sets: 3, seconds: 20 },
        ],
        signs: [did('scap', 'Scapular Pull-Up', 3, { reps: 8 }), did('hollow', 'Hollow Body Hold', 3, { seconds: 30 }), time(3)],
      },
      { name: 'Slow lowers', work: [{ exercise: 'Negative Pull-Up', sets: 3, reps: 3 }], signs: [did('lowers', 'Negative Pull-Up', 3, { reps: 5 }), time(3)] },
      { name: 'Assisted pull-ups', work: [{ exercise: 'Assisted Pull-Up', sets: 3, reps: 5 }], signs: [did('assisted', 'Assisted Pull-Up', 3, { reps: 8 }), time(3)] },
      { name: 'Pull-up', work: [{ exercise: 'Pull-Up', sets: 3, reps: 1 }], signs: [did('pullup', 'Pull-Up', 1, { reps: 1 })] },
    ],
  },
  {
    id: 'pushup',
    name: 'Push-up',
    areas: ['Chest', 'Arms'],
    steps: [
      { name: 'Wall push-ups', work: [{ exercise: 'Wall Push-Up', sets: 3, reps: 10 }], signs: [did('wall', 'Wall Push-Up', 3, { reps: 15 }), time(2)] },
      { name: 'Incline push-ups', work: [{ exercise: 'Incline Push-Up', sets: 3, reps: 8 }], signs: [did('incline', 'Incline Push-Up', 3, { reps: 12 }), time(2)] },
      { name: 'Knee push-ups', work: [{ exercise: 'Knee Push-Up', sets: 3, reps: 8 }], signs: [did('knee', 'Knee Push-Up', 3, { reps: 12 }), time(2)] },
      { name: 'Push-up', work: [{ exercise: 'Push-Up', sets: 3, reps: 3 }], signs: [did('pushup', 'Push-Up', 1, { reps: 1 })] },
    ],
  },
  {
    id: 'splits',
    name: 'Front splits',
    areas: ['Legs'],
    steps: [
      {
        name: 'Open the hips',
        work: [
          { exercise: 'High Lunge Hold', sets: 3, seconds: 30 },
          { exercise: 'Couch Stretch', sets: 2, seconds: 30 },
        ],
        signs: [did('lunge', 'High Lunge Hold', 3, { seconds: 45 }), did('couch', 'Couch Stretch', 2, { seconds: 45 }), time(3)],
      },
      {
        name: 'Get lower',
        work: [{ exercise: 'Split Slide', sets: 2, reps: 8 }],
        signs: [
          did('slides', 'Split Slide', 2, { reps: 10 }),
          { kind: 'check', id: 'low', title: 'Front hip 10 cm from the floor', question: 'In your front split, how far is your front hip from the floor?', unit: 'cm', target: 10, lower: true },
          time(3),
        ],
      },
      {
        name: 'Hold it',
        work: [{ exercise: 'Front Split Hold', sets: 3, seconds: 20 }],
        signs: [
          did('hold', 'Front Split Hold', 3, { seconds: 30 }),
          { kind: 'check', id: 'floor', title: 'Front hip on the floor', question: 'In your front split, how far is your front hip from the floor?', unit: 'cm', target: 0, lower: true },
        ],
      },
    ],
  },
  {
    id: 'handstand',
    name: 'Handstand',
    areas: ['Shoulders', 'Core'],
    steps: [
      { name: 'Plank', work: [{ exercise: 'Forearm Plank', sets: 3, seconds: 30 }], signs: [did('plank', 'Forearm Plank', 3, { seconds: 45 }), time(2)] },
      { name: 'Pike push-ups', work: [{ exercise: 'Pike Push-Up', sets: 3, reps: 6 }], signs: [did('pike', 'Pike Push-Up', 3, { reps: 10 }), time(3)] },
      {
        name: 'Wall handstand',
        work: [{ exercise: 'Chest-to-Wall Handstand', sets: 3, seconds: 15 }],
        signs: [did('wall', 'Chest-to-Wall Handstand', 3, { seconds: 30 }), time(3)],
      },
      {
        name: 'Handstand',
        work: [{ exercise: 'Chest-to-Wall Handstand', sets: 3, seconds: 30 }],
        signs: [{ kind: 'check', id: 'free', title: '10 sec with no wall', question: 'How long can you balance a handstand with no wall?', unit: 'sec', target: 10 }],
      },
    ],
  },
];

export const skillById = (id: string | undefined): Skill | undefined => SKILLS.find((s) => s.id === id);
