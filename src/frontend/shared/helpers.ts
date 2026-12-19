import { DOW3, DOWFULL, EDIT_OVERLAYS, MON3, MONTHS, QUESTS } from './constants';
import { kitOfAll } from './equipment';
import type { PlannerState, Screen } from '@/frontend/features/planner/store/state';

// Months are counted from January of the current year and carry on past it: 12 is next January, -1 last December.
// new Date(year, m, d) already reads them that way. mod12 turns one back into a place in MONTHS, and monthPatch into
// the state that shows it (a month name, plus how many years away from this one).
export const mod12 = (m: number) => ((m % 12) + 12) % 12;
export const monthPatch = (m: number) => ({ month: MONTHS[mod12(m)], yOff: Math.floor(m / 12) });

// An ISO date ("2026-09-28") as a month counted from January of `year` (as above) and a day of that month.
export const isoMonthDay = (iso: string, year: number) => {
  const [y, mo, d] = String(iso).split('-').map(Number);
  return { m: (y - year) * 12 + mo - 1, d };
};
// The weekday (0 = Sunday) of an ISO date, in local time.
export const isoWeekday = (iso: string) => {
  const [y, mo, d] = String(iso).split('-').map(Number);
  return new Date(y, mo - 1, d).getDay();
};

// The weekdays a weekly series repeats on: the ones stored with it, or for a series from before they were stored, the
// one most of its sessions (ISO dates) fall on.
export const seriesWeekdays = (stored: number[] | null | undefined, isos: string[]): number[] => {
  if (stored && stored.length) return [...stored].sort((a, b) => a - b);
  if (!isos.length) return [];
  const counts = [0, 0, 0, 0, 0, 0, 0];
  isos.forEach((iso) => counts[isoWeekday(iso)]++);
  return [counts.indexOf(Math.max(...counts))];
};

// Dates as the app writes them. Each takes a Date; the caller adds a year when it isn't this one.
// "Mon"
/** A weekday as "Mon", by its number (0 is Sunday). */
export const dayAbbr = (d: number) => DOW3[d].charAt(0) + DOW3[d].slice(1).toLowerCase();
export const dayShort = (date: Date) => dayAbbr(date.getDay());
// "Sep 28"
export const monDay = (date: Date) => MON3[date.getMonth()] + ' ' + date.getDate();
// "Mon, Sep 28"
export const shortDay = (date: Date) => dayShort(date) + ', ' + monDay(date);
// "Monday, September 28"
export const longDay = (date: Date) => DOWFULL[date.getDay()] + ', ' + MONTHS[date.getMonth()] + ' ' + date.getDate();

// The editor opened on a new, blank workout; `extra` says where it was started from and anything it starts with.
export const newWorkoutPatch = (extra: Partial<PlannerState> = {}): Partial<PlannerState> => ({
  ...EDIT_OVERLAYS, screen: 'edit', editing: false, creating: true, addOpen: false, newName: '', newType: null, ...extra,
});
// The editor opened on a saved workout.
export const editTemplatePatch = (id: string, extra: Partial<PlannerState> = {}): Partial<PlannerState> => ({
  ...EDIT_OVERLAYS, screen: 'edit', editing: true, creating: false, editTemplate: id, editId: null, addOpen: false, leaveOpen: false,
  ...extra,
});

const questFor = (seed: number) => QUESTS[Math.abs(Math.round(seed)) % QUESTS.length];
export const questSeed = (day: number, month: number) => questFor(day * 3 + month);
export const idOf = (av: { id?: string } | null | undefined): string => (av && av.id) || 'unknown';
// Durations. Hours and minutes as typed (either may be blank) to minutes, and minutes back to the two boxes, each
// left blank when it's zero.
export const toMinutes = (hrs: string | number | null | undefined, mins: string | number | null | undefined) => Number(hrs || 0) * 60 + Number(mins || 0);
export const splitMinutes = (minutes: number) => ({
  hrs: Math.floor(minutes / 60) ? String(Math.floor(minutes / 60)) : '',
  mins: minutes % 60 ? String(minutes % 60) : '',
});
// "45 min", "1 h", "1 h 30 min".
export const minText = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
};
// Seconds to a stopwatch readout: "12:34", or "1:02:34" past an hour.
export const formatElapsed = (totalSec: number) => {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad2 = n => String(n).padStart(2, '0');
  return (h ? h + ':' + pad2(m) : String(m)) + ':' + pad2(s);
};
// An exercise in one line: "4 × 8 · 95 lb", "3 × 12 · bodyweight", "3 × 12 · 20 lb · Medium band", or just "3 sets"
// when there's no weight to show — never a dangling "· —". With rest: "… · 90 sec rest".
export const exLine = (e: { sets?: string; weight?: string; band?: string; rest?: string }, withRest = false): string =>
  [
    e.sets && e.sets !== '—' ? e.sets : '',
    e.weight && e.weight !== '—' ? (e.weight === 'body' ? 'bodyweight' : e.weight) : '',
    e.band || '',
    withRest && e.rest && e.rest !== '—' ? e.rest + ' rest' : '',
  ]
    .filter(Boolean)
    // Each part stays on one line ("4 × 8", "95 lb"); a line only breaks between parts.
    .map((part) => part.replace(/ /g, '\u00a0'))
    .join(' · ');
export const isoOf = (dt: Date) => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2,'0') + '-' + String(dt.getDate()).padStart(2,'0');
/** A date from an ISO day ("2026-12-09"), in local time. */
export const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
/** "Dec 9" from "2026-12-09". */
export const isoDay = (iso: string) => MON3[Number(iso.slice(5, 7)) - 1] + ' ' + Number(iso.slice(8, 10));
/** The Sunday after `today` (a week on, when today is Sunday). */
export const nextSunday = (today: Date) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + (7 - today.getDay()));
/** The Saturday (YYYY-MM-DD) of the weekend today is in, or null on a weekday. */
export function weekendOf(todayIso: string): string | null {
  const d = new Date(todayIso + 'T00:00:00Z');
  const wd = d.getUTCDay();
  if (wd !== 6 && wd !== 0) return null;
  if (wd === 0) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// "1 entry" vs "3 entries" (or exercise/exercises, session/sessions, ...) without repeating the count === 1 check
// at every call site. Pass the plural form only when it isn't just the singular plus "s".
export const plural = (n: number, singular: string, pluralForm = '') => n + ' ' + (n === 1 ? singular : pluralForm || singular + 's');

// Sets of a held exercise (a plank, a dead hang) are timed: "3 × 45 sec", seconds in place of reps.
const TIMED = /^(\d*)\s*[×xX*]\s*(\d*)\s*sec\b/i;
/** Whether an exercise's sets are timed ("3 × 45 sec") rather than counted in reps. */
export const isTimed = (text: string | null | undefined) => TIMED.test((text || '').trim());
// An exercise's sets and reps are two separate inputs on screen, but one field everywhere else: the database column,
// the "4 × 8" shown in lists, and data/planner/convert.ts's own parser all expect one string. These two convert at the
// edges, so the rest of the app never has to know the box was split in two.
export const splitSetsReps = (text: string | null | undefined) => {
  const t = (text || '').trim();
  if (!t || t === '—') return { sets: '', reps: '', time: '' };
  // A timed set ("3 × 45 sec"): the time in place of the reps. Its boxes can be cleared while editing ("× sec").
  const timed = t.match(TIMED);
  if (timed) return { sets: timed[1], reps: '', time: timed[2] };
  const both = t.match(/^(\d+)\s*[×xX*]\s*(\d+)/);
  if (both) return { sets: both[1], reps: both[2], time: '' };
  // Reps with the sets cleared while editing ("× 8"): keep the reps.
  const repsOnly = t.match(/^[×xX*]\s*(\d+)/);
  if (repsOnly) return { sets: '', reps: repsOnly[1], time: '' };
  const setsOnly = t.match(/^(\d+)/);
  return { sets: setsOnly ? setsOnly[1] : '', reps: '', time: '' };
};
// An exercise needs at least one set of at least one rep.
export const countsOk = (sets: string | number | null | undefined, reps: string | number | null | undefined) => Number(sets) >= 1 && Number(reps) >= 1;
/** A held exercise named with its hold, as the catalog wrote them before holds had their own time ("Forearm Plank
 * (30 sec)", "Pigeon Pose (30 sec each side)"): the seconds, or 0. */
export const holdInName = (name: string | null | undefined) => {
  const m = /\((\d+)\s*sec\b/i.exec(name || '');
  return m ? Number(m[1]) : 0;
};
/** At least one set of at least one rep, or for a timed set, at least one set of at least one second. A hold named
 * with its time (see holdInName) needs only its sets. */
export const setsRepsOk = (text: string | null | undefined, name?: string | null) => {
  const p = splitSetsReps(text);
  return isTimed(text) ? countsOk(p.sets, p.time) : holdInName(name) ? Number(p.sets) >= 1 : countsOk(p.sets, p.reps);
};
export const joinSetsReps = (sets: string | null | undefined, reps: string | null | undefined) => {
  const s = (sets || '').trim();
  const r = (reps || '').trim();
  // Sets alone read as the database gives them back ("2 sets"), so a rep typed and then cleared doesn't leave a bare "2".
  return s && r ? s + ' × ' + r : s ? plural(Number(s), 'set') : r ? '× ' + r : '';
};
/** Sets as the exercise editor's boxes hold them: sets and reps, or for timed sets, sets and time (`time` is there only
 * when they're timed). */
export const setsDraft = (text: string | null | undefined): { sets: string; reps: string; time?: string } => {
  const p = splitSetsReps(text);
  return isTimed(text) ? { sets: p.sets, reps: '', time: p.time } : { sets: p.sets, reps: p.reps };
};
/** Timed sets as one field: "3 × 45 sec". With a box cleared it stays timed ("3 × sec", "× 45 sec"). */
export const joinSetsTime = (sets: string | null | undefined, time: string | null | undefined) => {
  const s = (sets || '').trim();
  const t = (time || '').trim();
  return (s ? s + ' ' : '') + '× ' + (t ? t + ' ' : '') + 'sec';
};

// Digits only, for a field that should never hold anything else (sets, reps, and the number inside "90 sec").
export const digitsOnly = (text: string | null | undefined) => (text || '').replace(/[^0-9]/g, '');

// Rest is a plain number of seconds everywhere else ("90 sec" in the database, in lists, in the export), but the
// box itself only needs the number (digitsOnly). This puts the unit back, the same way sets/reps do.
export const withSec = (digits: string | null | undefined) => (digits ? digits + ' sec' : '');

// A number that may have a decimal point (weight, in pounds), nothing else.
export const numericOnly = (text: string | null | undefined) => (text || '').replace(/[^0-9.]/g, '');
// Weight is always pounds now; the box holds the bare number and this puts the unit back for storage/display.
export const withLb = (digits: string | null | undefined) => (digits ? digits + ' lb' : '');

// Whether the exercise editor holds a change to the exercise it opened with.
export const exerciseDraftDirty = st =>
  st.screen === 'exerciseEdit' && !!st.exDraft && !!st.exDraftOrig && JSON.stringify(st.exDraft) !== JSON.stringify(st.exDraftOrig);

// Whether the create/edit workout screen has anything typed or toggled that a plain screen change would throw away.
// Only meaningful while actually on that screen: these same keys can be left over (never cleared) after an old visit,
// so a caller must also check the screen is 'edit' before treating this as "there's a draft in the way".
export const workoutDraftDirty = st => !!(
  st.renames || st.fields || st.removed || st.newName ||
  st.rDist || st.rElev || st.rHrs || st.rMins ||
  st.aDist || st.aElev || st.aHrs || st.aMins ||
  st.repeat || st.icons || st.iconColors || st.exIcons || st.notes || st.rZone || st.rRun != null || st.editDone || st.exOrder || st.exRenames || st.workoutKinds || st.warmups ||
  (st.copyOn && st.copyDates && st.copyDates.length) ||
  // A session moved to another day in the editor.
  (st.editKey && st.editKey !== (MONTHS.indexOf(st.month) + 12 * (st.yOff || 0)) + '-' + st.day) ||
  (st.extra && Object.keys(st.extra).some(k => (st.extra[k] || []).length))
);

// A confirmation shown at the top of one screen (and read out), e.g. after a save or a delete. It belongs to that
// screen: moving to another clears it.
export const noticePatch = (text: string, screen: Screen) => ({ notice: { text, screen }, announce: text });

// Hours and minutes typed into a duration: 90 minutes is 1 h 30, not cut to 59. Returns the two boxes' new text, or
// null when there's nothing to roll over.
export const rollMinutes = (hrs: string | null | undefined, mins: string | null | undefined) => {
  const m = Number(mins || 0);
  if (m < 60) return null;
  return { hrs: String(Number(hrs || 0) + Math.floor(m / 60)), mins: String(m % 60) };
};

// "You'll need" for a workout or session: what its exercises need, or that it's bodyweight only. Bodyweight only when
// every exercise is known to need nothing; with some unknown, what's known, and with nothing known, null (no line).
export const needsLine = (list: { equipment?: string[] | null; weight?: string }[] | null | undefined) => {
  const { need, complete } = kitOfAll(list || []);
  return need.length ? need.join(' · ') : complete && (list || []).length ? 'Nothing: it’s all bodyweight.' : null;
};
