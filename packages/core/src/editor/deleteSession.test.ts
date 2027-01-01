import { deleteQuestion, removedNotice } from "./deleteSession";

const jan5 = new Date(2027, 0, 5);

describe("deleting a session (workout editor spec, rule 34)", () => {
  it("asks first, naming the workout and its day", () => {
    expect(deleteQuestion("Pull Day", jan5, false)).toEqual({
      title: "Delete this workout?",
      body: '"Pull Day" on Jan 5 will be removed from your plan. This can\'t be undone.',
      label: "Delete workout",
    });
  });

  it("says its Chronicle entry goes too when it has one", () => {
    expect(deleteQuestion("Pull Day", jan5, true).body).toBe(
      '"Pull Day" on Jan 5 will be removed from your plan, along with your chronicle entry for it. This can\'t be undone.',
    );
  });

  it("tells the Day view it was removed", () => {
    expect(removedNotice("Pull Day", jan5)).toBe(
      "“Pull Day” removed from Jan 5.",
    );
  });
});
