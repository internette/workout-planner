import { RANK_LADDER } from "../constants";
import { BOSS_COUNT, bossRank } from "./bosses";
import type { BossFight } from "./derive";
import { bossColor, bossTrophies, crestLine, wornCrest } from "./trophies";

// docs/specs/profile-and-settings.md, rule 4: the Bosses page.
const fight = (k: number, daysLeft: number) =>
  ({ k, daysLeft, hp: 600, dealt: 0, escapes: 0 }) as unknown as BossFight;

describe("the Bosses page (rule 4)", () => {
  it("says how many are beaten and shows two rows of four to start", () => {
    const v = bossTrophies(null, [], 0);
    expect(v.count).toBe("0 of " + BOSS_COUNT + " beaten");
    expect(v.trophies).toHaveLength(8);
    expect(v.trophies[0]).toMatchObject({
      k: 0,
      won: false,
      fighting: false,
      label: "Rank " + (bossRank(0) + 1),
    });
  });

  it("names a beaten boss without “The” and rings the one being fought", () => {
    const v = bossTrophies(fight(1, 3), [0], bossRank(1));
    expect(v.trophies[0]).toMatchObject({
      won: true,
      label: expect.not.stringMatching(/^The /),
    });
    expect(v.trophies[1].fighting).toBe(true);
    expect(v.next).toEqual({
      label: "Fighting now",
      value: expect.any(String),
      aside: "3 days left",
    });
    expect(bossTrophies(fight(1, 1), [0], bossRank(1)).next?.aside).toBe(
      "Last day",
    );
  });

  it("says where the next boss is, and how many ranks away", () => {
    const v = bossTrophies(null, [], 2);
    expect(v.next).toEqual({
      label: "Next boss",
      value:
        "Rank " + (bossRank(0) + 1) + " · " + RANK_LADDER[bossRank(0)].name,
      aside: bossRank(0) - 2 + " ranks away",
    });
  });

  it("shows more rows as more are beaten, and nothing next once all are", () => {
    const seven = [0, 1, 2, 3, 4, 5, 6];
    expect(bossTrophies(null, seven, bossRank(7) - 1).trophies).toHaveLength(
      12,
    );
    const all = Array.from({ length: BOSS_COUNT }, (_, k) => k);
    expect(bossTrophies(null, all, RANK_LADDER.length - 1).next).toBeNull();
  });

  it("draws each in its rank's color, the last in gold", () => {
    expect(bossColor(0)).toBe(RANK_LADDER[bossRank(0)].color);
    expect(bossColor(BOSS_COUNT - 1)).toBe("gold");
  });

  it("wears a crest only while its boss is beaten", () => {
    expect(wornCrest(1, [0, 1])).toBe(1);
    expect(wornCrest(3, [0, 1])).toBeNull();
    expect(wornCrest("1", [1])).toBeNull();
    expect(crestLine(null)).toBe(
      "Tap a boss you’ve beaten to wear its crest on your profile picture.",
    );
    expect(crestLine(1)).toMatch(
      /^Wearing the (?!The )\S.* crest on your profile picture\. Tap it again to take it off\.$/,
    );
  });
});
