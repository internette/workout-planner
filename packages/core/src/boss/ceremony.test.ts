import { RANK_LADDER } from "../constants";
import { BOSS_COUNT, bossName, bossRank } from "./bosses";
import { bossAppearWords, bossColor, bossWonWords } from "./ceremony";
import type { BossFight } from "./derive";

// Ranks-and-rewards spec, rules 6–10: a boss appearing, and a boss beaten with its loot.
const fight = (k: number): BossFight => ({
  k,
  hp: 600 + 25 * k,
  dealt: 0,
  daysLeft: 7,
  escapes: 0,
  lastLeft: 0,
  glassed: false,
  banner: false,
});
const label = (a: string) => (a === "gold" ? "Gold" : "Peach");

describe("a boss appearing", () => {
  it("says its rank, what it stands between and what beating it opens", () => {
    const w = bossAppearWords(fight(0));
    expect(w.name).toBe(bossName(0));
    expect(w.eyebrow).toBe("Boss battle · Rank " + (bossRank(0) + 1));
    expect(w.line).toBe(
      "stands between you and " +
        RANK_LADDER[bossRank(0) + 1].name +
        ". Every set you tick strikes it.",
    );
    expect(w.hp).toBe("600");
    expect(w.days).toBe("7 days");
    expect([w.rewardLabel, w.reward]).toEqual([
      "Unlocks",
      "Rank " + (bossRank(0) + 2),
    ]);
  });
  it("at the top of the ladder, rewards XP instead of a rank", () => {
    const w = bossAppearWords(fight(BOSS_COUNT - 1));
    expect(w.line).toBe(
      "guards the top of the ladder. Every set you tick strikes it.",
    );
    expect([w.rewardLabel, w.reward]).toEqual(["Reward", "+250 XP"]);
    expect(w.color).toBe("gold");
  });
  it("is drawn in its rank's color", () => {
    expect(bossColor(0)).toBe(RANK_LADDER[bossRank(0)].color);
  });
});

describe("a boss beaten", () => {
  const win = { k: 0, days: 3, escapes: 0, day: 0, entryId: "e" };
  it("says how long it took, the bonus and how many are beaten", () => {
    const w = bossWonWords(win, {
      wins: 1,
      rank: 5,
      lunarReady: false,
      themeLabel: label,
    });
    expect(w.title).toBe(bossName(0) + " is defeated");
    expect(w.line).toBe("Beaten in 3 days.");
    expect(w.bonus).toBe("+250 XP");
    expect(w.count).toBe("1 of " + BOSS_COUNT);
    expect(w.next).toBe(
      "You’re now " +
        RANK_LADDER[5].name +
        ". The next boss waits at Rank " +
        (bossRank(1) + 1) +
        ".",
    );
  });
  it("says how often it got away", () => {
    expect(
      bossWonWords(
        { ...win, escapes: 1 },
        { wins: 1, rank: 5, lunarReady: false, themeLabel: label },
      ).line,
    ).toBe("Beaten in 3 days, after it got away once.");
    expect(
      bossWonWords(
        { ...win, escapes: 2 },
        { wins: 1, rank: 5, lunarReady: false, themeLabel: label },
      ).line,
    ).toBe("Beaten in 3 days, after it got away 2 times.");
  });
  it("drops its crest, a color theme for some, and a Lunar Find once charms are set up", () => {
    const loot = bossWonWords(win, {
      wins: 1,
      rank: 5,
      lunarReady: true,
      themeLabel: label,
    }).loot;
    expect(loot.map((l) => l.kind)).toEqual(["crest", "theme", "lunar"]);
    expect(loot[1]).toMatchObject({
      accent: "gold",
      title: "Gold color theme",
    });
    expect(
      bossWonWords(
        { ...win, k: 1 },
        { wins: 2, rank: 10, lunarReady: false, themeLabel: label },
      ).loot.map((l) => l.kind),
    ).toEqual(["crest"]);
  });
  it("after the last boss, says every boss is beaten", () => {
    expect(
      bossWonWords(
        { ...win, k: BOSS_COUNT - 1 },
        {
          wins: BOSS_COUNT,
          rank: RANK_LADDER.length - 1,
          lunarReady: false,
          themeLabel: label,
        },
      ).next,
    ).toBe("Every boss is beaten.");
  });
});
