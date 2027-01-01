import { monDay } from "../helpers";

// Deleting a session from Edit (workout editor spec, rule 34): the question it asks first and the notice once it's
// gone. Shared by the web and the phone so both ask and tell the same way.

export type DeleteQuestion = { title: string; body: string; label: string };

/** "Delete this workout?", naming the session and its day, and saying its Chronicle entry goes too when it has one. */
export function deleteQuestion(
  name: string,
  date: Date,
  written: boolean,
): DeleteQuestion {
  return {
    title: "Delete this workout?",
    body:
      '"' +
      name +
      '" on ' +
      monDay(date) +
      (written
        ? " will be removed from your plan, along with your chronicle entry for it."
        : " will be removed from your plan.") +
      " This can't be undone.",
    label: "Delete workout",
  };
}

/** The Day view's notice once it's gone: "“Pull Day” removed from Jan 5." */
export const removedNotice = (name: string, date: Date) =>
  "“" + name + "” removed from " + monDay(date) + ".";
