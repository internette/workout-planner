import { canRepeat, repeatSaved, seriesNote, sessionRepeat } from "./repeat";

// Tue Jan 5 2027; today is Fri Jan 1.
const tue = new Date(2027, 0, 5);
const today = new Date(2027, 0, 1, 15, 30);
const base = {
  start: tue,
  picked: null,
  name: "Pull Day",
  today,
  repeatDaysReady: true,
  has: () => false,
};

describe("Repeat weekly in Edit (workout editor spec, rules 21, 23 and 30)", () => {
  it("repeats on the session’s own weekday for 12 weeks by default, after this one", () => {
    const r = sessionRepeat(base);
    expect(r.days).toEqual([2]);
    expect(r.weeks).toBe(12);
    expect(r.dates).toHaveLength(11);
    expect(r.dates[0]).toBe("2027-01-12");
    expect(r.note).toBe(
      "Adds this workout every Tuesday after this one, 11 more sessions.",
    );
    expect(r.showDays).toBe(true);
  });

  it("repeats on the weekdays picked, for the weeks chosen", () => {
    const r = sessionRepeat({ ...base, picked: [4, 2], weeks: 4 });
    expect(r.days).toEqual([2, 4]);
    expect(r.dates).toEqual([
      "2027-01-07",
      "2027-01-12",
      "2027-01-14",
      "2027-01-19",
      "2027-01-21",
      "2027-01-26",
      "2027-01-28",
    ]);
    expect(r.note).toBe(
      "Adds this workout every Tuesday and Thursday after this one, 7 more sessions.",
    );
  });

  it("leaves out days that already have it", () => {
    const r = sessionRepeat({
      ...base,
      weeks: 4,
      has: (d) => d.getDate() === 12,
    });
    expect(r.dates).toEqual(["2027-01-19", "2027-01-26"]);
  });

  it("keeps a day gone by to its own weekday, and leaves out weeks gone by", () => {
    const r = sessionRepeat({
      ...base,
      start: new Date(2026, 11, 1),
      picked: [2, 4],
      weeks: 4,
    });
    expect(r.days).toEqual([2]);
    expect(r.showDays).toBe(false);
    expect(r.dates).toEqual([]);
    expect(r.note).toBe(
      "The weeks after this one have gone by or already have it.",
    );
  });

  it("keeps one weekday until the database has the repeat days", () => {
    const r = sessionRepeat({
      ...base,
      picked: [2, 4],
      repeatDaysReady: false,
      weeks: 4,
    });
    expect(r.days).toEqual([2]);
    expect(r.showDays).toBe(false);
  });

  it("can’t repeat a session in a weekly series or a program", () => {
    expect(canRepeat({})).toBe(true);
    expect(canRepeat({ series: "s1" })).toBe(false);
    expect(canRepeat({ program: { name: "Splits" } })).toBe(false);
  });

  it("says so once saved, and explains a series", () => {
    expect(repeatSaved([2, 4], 7)).toBe(
      " Repeats every Tuesday and Thursday, 7 more sessions on the calendar.",
    );
    expect(repeatSaved([2], 0)).toBe("");
    expect(seriesNote([2])).toBe(
      "Part of a weekly series: it repeats every Tuesday. To stop the repeats, tap “Weekly series” on this session’s page.",
    );
  });
});
