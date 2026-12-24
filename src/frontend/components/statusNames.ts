import type { DayStatus } from '@moonshot/design-system/status-dot';

/** The key under the calendar: each status with its name, short enough to fit a phone's line or two. (A day's own
 * name says it in full: "completed", "partly done, 1 of 2 exercises done".) */
export const STATUS_NAMES: [DayStatus, string][] = [
  ['planned', 'Planned'],
  ['done', 'Done'],
  ['partly', 'Partly'],
  ['missed', 'Not done'],
  ['shielded', 'Shield used'],
  ['rest', 'Rest'],
];
