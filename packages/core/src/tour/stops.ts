// The app's tour and the brand-new account's welcome (getting-in spec, rules 6, 8 and 9; calendar spec, rule 11): the
// welcome's three choices, the seven stops with their words, the send-off, and which stop comes next when one isn't
// on screen. The web app and the phone each light up their own things from these ids.

/** What each stop lights up: the Day/Week/Month switch, Add workout, Start a program, and four of the tabs. */
export type TourTarget =
  | "views"
  | "add"
  | "programs"
  | "chronicle"
  | "spellbook"
  | "progress"
  | "profile";

export const TOUR_STOPS: {
  target: TourTarget;
  eyebrow: string;
  title: string;
  body: string;
}[] = [
  {
    target: "views",
    eyebrow: "Your calendar",
    title: "Day, week or month",
    body: "See one day up close, your week, or the whole month. Every day you train gets a quest.",
  },
  {
    target: "add",
    eyebrow: "Plan",
    title: "Put a workout on a day",
    body: "A lift or a ride, once or every week. That day gets a quest.",
  },
  {
    target: "programs",
    eyebrow: "Or follow a program",
    title: "Start a program",
    body: "Ready-made programs fill weeks of your calendar at once.",
  },
  {
    target: "chronicle",
    eyebrow: "Chronicle",
    title: "Write how it felt",
    body: "After a session: a mood, an effort, a sentence. Read it all back later.",
  },
  {
    target: "spellbook",
    eyebrow: "Spellbook",
    title: "Your workouts and exercises",
    body: "Yours and the built-in ones, and programs to follow.",
  },
  {
    target: "progress",
    eyebrow: "Progress",
    title: "How far you’ve come",
    body: "Your streak, this week, and your personal bests.",
  },
  {
    target: "profile",
    eyebrow: "Profile",
    title: "Your rank",
    body: "Every exercise you finish moves it on. Settings are behind the gear.",
  },
];

/** The welcome: 0. The stops: 1 to 7. The send-off: 8. */
export const TOUR_END = TOUR_STOPS.length + 1;

export const tourWelcome = (firstName: string) => ({
  eyebrow: firstName ? "Welcome, " + firstName : "Welcome",
  title: "How would you like to begin?",
  choices: [
    {
      key: "customize" as const,
      title: "Customize your experience",
      meta: "Your name, color, what you train and when.",
    },
    {
      key: "tour" as const,
      title: "Take the tour",
      meta: "Seven stops, about a minute.",
    },
    {
      key: "app" as const,
      title: "Go straight to the app",
      meta: "Start on the defaults.",
    },
  ],
  foot: "Both of these are in Settings later.",
});

/** The send-off: with nothing on the calendar yet, it offers to plan the first workout. */
export const tourSendOff = (fresh: boolean) => ({
  eyebrow: "You’re ready",
  title: "The call is yours to answer",
  body:
    (fresh ? "Plan your first workout and that day gets a quest. " : "") +
    "You can take this tour again from Settings.",
});

/** "Stop 2 of 7", and the stop's button: Next, or Finish on the last. */
export const stopLabel = (step: number) =>
  "Stop " + step + " of " + TOUR_STOPS.length;
export const stopNext = (step: number) =>
  step === TOUR_STOPS.length ? "Finish" : "Next";

/**
 * The next step from `from`, either way, passing over stops whose thing isn't on screen: past the last, the send-off;
 * before the first, the welcome.
 */
export function tourStep(
  from: number,
  dir: 1 | -1,
  shown: (target: TourTarget) => boolean,
): number {
  let n = from + dir;
  while (n >= 1 && n <= TOUR_STOPS.length && !shown(TOUR_STOPS[n - 1].target))
    n += dir;
  return Math.max(0, Math.min(TOUR_END, n));
}

/** A brand-new account: nothing saved, nothing planned. It's welcomed once, and its calendar shows the welcome card. */
export const isFirstRun = (model: {
  workouts: unknown[];
  entries: unknown[];
}) => model.workouts.length === 0 && model.entries.length === 0;

/** The brand-new calendar's card, in place of a rest day. */
export const FIRST_RUN = {
  title: "The call is coming",
  body: "Put your first lift or ride on the calendar, or start a ready-made program. That day gets a quest, and every exercise you finish starts your climb from First spark.",
  plan: "Plan your first workout",
  programs: "Start a program",
};
