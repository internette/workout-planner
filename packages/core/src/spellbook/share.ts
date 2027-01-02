// Sharing a program behind a link (programs spec, rules 30–31): the words of the Share sheet, what the link shows and
// the name it's shown under. The web's dialog and the phone's sheet both use these; saving the link stays with each app.
import { MON3 } from "../constants";
import { plural } from "../helpers";
import { programWeeks, type SharedProgram } from "../sharedProgram";

/** A program's link, as the person keeps it: its id, the name on it, how often it was opened and when it was shared. */
export interface MyShare {
  id: string;
  name: string;
  opens: number;
  updatedAt: string;
}

/** Where a link opens, from the app's address. */
export const shareLink = (origin: string, id: string) =>
  origin.replace(/\/+$/, "") + "/p/" + id;

export const shareTitle = (name: string) => "Share " + name;

/**
 * What to call the person on a link: the name they chose in the app, else their sign-in's (not when it's only their
 * email, as Apple can hide the name), else the part of the email before the @.
 */
export function nameToShow(
  user: { name?: string | null; email?: string | null } | null,
  chosen?: string | null,
): string {
  const signIn = user?.name && user.name !== user.email ? user.name.trim() : "";
  return chosen?.trim() || signIn || user?.email?.split("@")[0] || "You";
}

/** What the link will show: notes only when included, the name only when shown. */
export function sharedCopy(
  program: SharedProgram,
  o: { notes: boolean; by: string | null },
): SharedProgram {
  return {
    ...program,
    by: o.by,
    workouts: o.notes
      ? program.workouts
      : program.workouts.map((w) => ({ ...w, notes: "" })),
  };
}

/** The line at the top of the form: what a new link holds, or that updating it shows the program as it is now. */
export function shareIntro(
  program: SharedProgram,
  asRan: boolean,
  shared: boolean,
): string {
  if (shared) return "The link will show the program as it is now.";
  return (
    "Its " +
    (program.blocks.length > 1 ? program.blocks.length + " blocks, " : "") +
    programWeeks(program) +
    " weeks and their workouts, " +
    (asRan ? "as you ran them" : "as they are now") +
    ". Your history, diary and moods stay private."
  );
}

export const SHARE_NAME_LABEL = "Name on the link";
export const SHARE_EMPTY = "It has no workouts yet. Add some first.";
export const SHARE_NOTES = {
  label: "Include workout notes",
  note: "Your notes on each workout, as you wrote them.",
};
export const SHARE_SHOW_NAME = {
  label: "Show my name",
  note: "Off, it says “Shared from Moonshot”.",
};
export const SHARE_STOPPED =
  "Sharing stopped. That link doesn’t open anything now.";
export const SHARE_LINK_NOTE =
  "It shows the program as it was when you shared it. Changing it doesn’t change the link until you update it.";
export const SHARE_PDF_NOTE =
  "Or as a file, to print or send: every block and workout, with the name and notes above.";
export const PDF_FAILED = "Couldn’t make the PDF. Try again in a moment.";
export const pdfButton = (busy: boolean) =>
  busy ? "Making PDF…" : "Save as PDF";
export const SHARE_FAILED = "Couldn’t share it. Try again in a moment.";
export const STOP_FAILED = "Couldn’t stop sharing. Try again in a moment.";
export const shareButton = (shared: boolean) =>
  shared ? "Update link" : "Create link";
export const shareReady = (name: string) =>
  "Link ready. Anyone with it can see “" + name + "”.";

/** "“Push Pull”, shared Jan 2 · opened 3 times", on the local calendar. */
export function sharedLine(share: MyShare): string {
  const d = new Date(share.updatedAt);
  return (
    "“" +
    share.name +
    "”, shared " +
    MON3[d.getMonth()] +
    " " +
    d.getDate() +
    " · opened " +
    plural(share.opens, "time")
  );
}
