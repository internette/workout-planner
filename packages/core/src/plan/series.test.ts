import { rowFinished, seriesRepeats, seriesRowsToEnd, seriesWords } from "./series";

// Weekly series on a workout's page: when it repeats, and what End series takes off the calendar.

describe("a weekly series", () => {
  it("says when it repeats, from its own days or the session's day", () => {
    expect(seriesRepeats([4, 1], "2027-01-04")).toBe("Repeats every Monday and Thursday.");
    expect(seriesRepeats([], "2027-01-04")).toBe("Repeats every Monday.");
    expect(seriesRepeats(null, "2027-01-05")).toBe("Repeats every Tuesday.");
    expect(seriesWords.title).toBe("End this weekly series?");
  });

  it("ends only the repeats still ahead on its own weekdays, untouched", () => {
    const rows = [
      { id: "past", scheduled_date: "2027-01-04" },
      { id: "today", scheduled_date: "2027-01-11" },
      { id: "ahead", scheduled_date: "2027-01-18" },
      { id: "otherDay", scheduled_date: "2027-01-19" },
      { id: "ticked", scheduled_date: "2027-01-25", done_exercises: ["Squat"] },
      { id: "done", scheduled_date: "2027-02-01", status: "completed" },
      { id: "timed", scheduled_date: "2027-02-08", actual_minutes: 30 },
    ];
    const gone = seriesRowsToEnd(rows, "2027-01-04", "2027-01-11", [1]).map((r) => r.id);
    expect(gone).toEqual(["today", "ahead"]);
    expect(seriesRowsToEnd(rows, "2027-01-04", "2027-01-11", []).map((r) => r.id)).toEqual(["today", "ahead"]);
    expect(rowFinished({ id: "x", scheduled_date: "2027-01-01", actual_minutes: 0 })).toBe(true);
  });
});
