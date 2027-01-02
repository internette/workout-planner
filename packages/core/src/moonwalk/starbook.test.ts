import { FINDS, PER_SET, SETS } from "./catalog";
import { setOfFind, starbookPage } from "./starbook";

// docs/specs/moonwalk.md, rules 7–8: 324 Finds in 12 sets of 27; each Find stamps the Starbook for good, and copies
// are counted.

const f = (findId: number) => ({ findId });

describe("the Starbook (rules 7–8)", () => {
  it("starts empty: 0 of 324, the first set open, every tile not found yet", () => {
    const v = starbookPage([], 0);
    expect(v.label).toBe("0 of 324");
    expect(v.intro).toBe(
      "0 of 324 found. Finds turn up on Run/Walk and Cycling sessions with Moonwalk on.",
    );
    expect(v.sets).toHaveLength(12);
    expect(v.sets[0]).toMatchObject({ label: "Wayfarer", on: true, have: 0 });
    expect(v.tiles).toHaveLength(PER_SET);
    expect(v.tiles[0]).toMatchObject({
      name: "Not found yet",
      found: false,
      copies: 0,
      aria: "Not found yet, Common",
    });
    expect(v.rarities.map((r) => r.per)).toEqual([16, 6, 4, 1]);
  });

  it("stamps each Find once however many copies, and says how many copies on its tile", () => {
    const first = FINDS[0];
    const v = starbookPage([f(0), f(0), f(0), f(1)], 0);
    expect(v.label).toBe("2 of 324");
    expect(v.setLabel).toBe("2 of 27");
    expect(v.sets[0].have).toBe(2);
    expect(v.tiles[0]).toMatchObject({
      name: first.name,
      found: true,
      copies: 3,
      aria: first.name + ", Common, 3 copies",
    });
    expect(v.pct).toBeCloseTo((2 / 324) * 100);
  });

  it("opens the set asked for, keeping to the sets there are", () => {
    const inSet3 = PER_SET * 3;
    const v = starbookPage([f(inSet3)], 3);
    expect(v.setName).toBe(SETS[3].name);
    expect(v.sets[3]).toMatchObject({ on: true, have: 1 });
    expect(v.tiles[0].found).toBe(true);
    expect(starbookPage([], 99).set).toBe(11);
    expect(starbookPage([], -1).set).toBe(0);
  });

  it("lists the last three found, newest first, and says which set a Find is in", () => {
    const v = starbookPage([f(0), f(27), f(54), f(81)], 0);
    expect(v.latest.map((t) => t.setName)).toEqual([
      SETS[3].name,
      SETS[2].name,
      SETS[1].name,
    ]);
    expect(setOfFind(54)).toBe(2);
  });

  it('opens the first set for a Find it does not know', () => {
    expect(setOfFind(-1)).toBe(0);
    expect(setOfFind(FINDS.length)).toBe(0);
  });
});
