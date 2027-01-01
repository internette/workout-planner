import { createdNotice, dayList, newDays, plannedText } from './newWorkout';

// docs/specs/workout-editor.md rules 21–22: a new workout's days, and what adding it says.

const today = new Date(2027, 0, 1); // a Friday
const base = { picked: null, repeat: false, schedule: true, name: 'Pull day', today, repeatDaysReady: true, has: () => false };

describe('a new workout’s days (workout editor spec, rules 21–22)', () => {
  it('goes on the day it was started on by default, with one day’s notice', () => {
    const d = newDays({ ...base, start: new Date(2027, 0, 5) });
    expect(d.send).toEqual({ dates: ['2027-01-05'], repeatDays: [], done: false });
    expect(d.manyDays).toBe(false);
    expect(d.daysNote).toBe('');
    expect(d.notice('Pull day')).toBe('“Pull day” is on Tue, Jan 5. That day has a quest now.');
    expect(d.scheduleNote).toBe('Puts it on Tuesday, January 5, and keeps it in your Spellbook.');
    expect(d.savedChoicesNote).toBe('Tap one to put it on Tuesday, Jan 5.');
  });

  it('goes on the weekdays picked in the week from it, and names them', () => {
    const d = newDays({ ...base, start: new Date(2027, 0, 5), picked: [4, 2] });
    expect(d.send.dates).toEqual(['2027-01-05', '2027-01-07']);
    expect(d.daysNote).toBe('Tue, Jan 5 · Thu, Jan 7');
    expect(d.scheduleNote).toBe('Puts it on the calendar, and keeps it in your Spellbook.');
    expect(d.notice('Pull day')).toBe('“Pull day” is on Tue, Jan 5 and Thu, Jan 7. Those days have quests now.');
  });

  it('repeats weekly for the weeks chosen, leaving out days that already have it', () => {
    const d = newDays({ ...base, start: new Date(2027, 0, 5), picked: [2], repeat: true, weeks: 4, has: (x) => x.getDate() === 12 });
    expect(d.send.dates).toEqual(['2027-01-05', '2027-01-19', '2027-01-26']);
    expect(d.send.repeatDays).toEqual([2]);
    expect(d.repeatNote).toBe('Every Tuesday, 3 sessions in all. 1 day that already have it are left out.');
    expect(d.notice('Pull day')).toBe('“Pull day” is on every Tuesday for 4 weeks, 3 sessions in all (1 day that already has it left out). Those days have quests now.');
  });

  it('logs a day gone by as done unless switched off, and only on its own day', () => {
    const d = newDays({ ...base, start: new Date(2026, 11, 29), picked: [2, 4] });
    expect(d.pastDay).toBe(true);
    expect(d.showDays).toBe(false);
    expect(d.send).toEqual({ dates: ['2026-12-29'], repeatDays: [], done: true });
    expect(d.savedChoicesNote).toBe('Tap one to put it on Tuesday, Dec 29, 2026, logged as done.');
    expect(newDays({ ...base, start: new Date(2026, 11, 29), logDone: false }).send.done).toBe(false);
  });

  it('saved only goes on no days and says it’s in the Spellbook', () => {
    const d = newDays({ ...base, start: new Date(2027, 0, 5), schedule: false, repeat: true });
    expect(d.send).toEqual({ dates: [], repeatDays: [], done: false });
    expect(d.showDays).toBe(false);
    expect(d.scheduleNote).toBe('Only saved to your Spellbook. You can add it to the calendar any time.');
    expect(d.notice('Pull day 2')).toBe('“Pull day 2” is written into your Spellbook.');
    expect(createdNotice('Row day', false)).toBe('“Row day” is written into your Spellbook.');
  });

  it('says the days plainly, with the year when it’s another one', () => {
    expect(dayList([new Date(2027, 0, 5), new Date(2028, 0, 4)], 2027)).toBe('Tue, Jan 5 and Tue, Jan 4, 2028');
    expect(plannedText({ dates: [1, 2, 3, 4].map((n) => new Date(2027, 0, n)), skipped: 0, repeat: false, days: [], weeks: 12, year: 2027 })).toBe('4 days');
  });
});
