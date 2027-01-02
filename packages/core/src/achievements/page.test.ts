import { ACHIEVEMENTS, FAMILIES, GROUPS } from "./catalog";
import { achievementsOf, earnedWhen, unlockedCard } from "./page";

// docs/specs/profile-and-settings.md, rule 4: the Achievements page.
const TODAY = Math.round(Date.UTC(2027, 0, 6) / 864e5);
const f0 = FAMILIES[0];
const first = (n: number) =>
  Array.from({ length: n }, (_, ix) => ({ ix, day: TODAY - ix }));

describe("the Achievements page (rule 4)", () => {
  it("says how many are earned of all of them", () => {
    const v = achievementsOf(first(2), {}, ACHIEVEMENTS.length, TODAY);
    expect(v.label).toBe("2 of " + ACHIEVEMENTS.length.toLocaleString("en-US"));
  });

  it("gives each family its last tier earned, with when, and the next with how close", () => {
    const v = achievementsOf(
      first(2),
      { [f0.stat]: f0.ladder[2] / 2 },
      ACHIEVEMENTS.length,
      TODAY,
    );
    const f = v.families[0];
    expect(f.label).toBe("2 of " + f0.ladder.length);
    expect(f.last).toMatchObject({
      name: ACHIEVEMENTS[1].name,
      when: "Yesterday",
    });
    expect(f.next).toMatchObject({ name: ACHIEVEMENTS[2].name, pct: 50 });
    expect(f.next!.label).toMatch(/ of /);
  });

  it("never shows 100% before it's earned, and nothing next once every tier is", () => {
    const v = achievementsOf(
      [],
      { [f0.stat]: 10 ** 9 },
      ACHIEVEMENTS.length,
      TODAY,
    );
    expect(v.families[0].next!.pct).toBe(99);
    const all = achievementsOf(
      first(f0.ladder.length),
      {},
      ACHIEVEMENTS.length,
      TODAY,
    );
    expect(all.families[0].next).toBeNull();
  });

  it("counts what's earned in each group", () => {
    const v = achievementsOf(first(3), {}, ACHIEVEMENTS.length, TODAY);
    expect(v.groups.map((g) => g.key)).toEqual(GROUPS.map((g) => g.key));
    expect(v.groups.find((g) => g.key === f0.group)!.earned).toBe(3);
  });

  it("says when: today, yesterday, a date, or from the start", () => {
    expect(earnedWhen(TODAY, TODAY)).toBe("Today");
    expect(earnedWhen(TODAY - 1, TODAY)).toBe("Yesterday");
    expect(earnedWhen(TODAY - 3, TODAY)).toBe("Jan 3");
    expect(earnedWhen(TODAY - 30, TODAY)).toBe("Dec 7, 2026");
    expect(earnedWhen(null, TODAY)).toBe("From the start");
  });
});

// Ranks-and-rewards spec, rule 21c: the card a session's new achievements open from Workout sealed.
describe("the achievements unlocked card", () => {
  it("names one achievement on its own", () => {
    const c = unlockedCard([0]);
    expect(c.title).toBe("Achievement unlocked");
    expect(c.top).toMatchObject({
      name: ACHIEVEMENTS[0].name,
      how: ACHIEVEMENTS[0].how,
    });
    expect(c.rest).toEqual([]);
    expect(c.more).toBe("");
  });
  it("puts the newest up top, lists four more and counts the rest", () => {
    const c = unlockedCard([0, 1, 2, 3, 4, 5, 6]);
    expect(c.title).toBe("7 achievements unlocked");
    expect(c.top?.name).toBe(ACHIEVEMENTS[6].name);
    expect(c.rest.map((r) => r.name)).toEqual(
      [5, 4, 3, 2].map((i) => ACHIEVEMENTS[i].name),
    );
    expect(c.more).toBe("And 2 more.");
  });
});
