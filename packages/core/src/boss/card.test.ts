import { RANK_LADDER } from "../constants";
import { bossRank } from "./bosses";
import { bossCardWords, bossHit, bossHitText } from "./card";
import type { BossFight } from "./derive";

// docs/specs/ranks-and-rewards.md, rules 7–12: the fight's card on the Day view and the session page.

const fight = (x: Partial<BossFight> = {}): BossFight => ({
  k: 0,
  hp: 600,
  dealt: 120,
  daysLeft: 4,
  escapes: 0,
  lastLeft: 0,
  glassed: false,
  banner: false,
  ...x,
});

describe("the boss card", () => {
  it("shows nothing with no fight on", () => {
    expect(bossCardWords(null, false, 0)).toBeNull();
  });

  it("gives the HP left, the days left and today’s damage", () => {
    const c = bossCardWords(fight(), false, 80)!;
    expect(c.name).toBe("The Hollow Moon");
    expect(c.eyebrow).toBe("Boss battle");
    expect(c.hpLabel).toBe("480 / 600 HP");
    expect(c.pct).toBe(80);
    expect(c.daysLabel).toBe("4 days left");
    expect(c.note).toBe("Today’s plan deals about 80.");
  });

  it("says Last day on the seventh day, and what a tick does with nothing planned", () => {
    const c = bossCardWords(fight({ daysLeft: 1 }), false, 0)!;
    expect(c.daysLabel).toBe("Last day");
    expect(c.note).toBe("Every set you tick hits it for 10.");
  });

  it("says it slipped away until the rematch has been hit (rule 9)", () => {
    const c = bossCardWords(
      fight({ dealt: 0, escapes: 1, lastLeft: 120 }),
      false,
      80,
    )!;
    expect(c.eyebrow).toBe("Rematch");
    expect(c.note).toBe(
      "It slipped away at 120 HP. The rematch is on, and every set you tick still hits it.",
    );
    expect(
      bossCardWords(fight({ dealt: 10, escapes: 1, lastLeft: 120 }), false, 0)!
        .eyebrow,
    ).toBe("Boss battle");
  });

  it("says which rank beating it reaches while it blocks, else unlocks (rule 7)", () => {
    const next = RANK_LADDER[bossRank(0) + 1].name;
    expect(bossCardWords(fight(), true, 0)!.blocked).toBe(
      "Beat it to reach " + next + ".",
    );
    expect(bossCardWords(fight(), false, 0)!.blocked).toBe(
      "Beat it to unlock " + next + ".",
    );
  });

  it("is drawn in its own rank’s color, and the last boss in gold (rule 12)", () => {
    expect(bossCardWords(fight(), false, 0)!.color).toBe(
      RANK_LADDER[bossRank(0)].color,
    );
    const last = Math.floor(RANK_LADDER.length / 5) - 1;
    const c = bossCardWords(fight({ k: last }), false, 0)!;
    expect(c.color).toBe("gold");
    expect(c.blocked).toBe("The last boss.");
  });
});

// docs/specs/ranks-and-rewards.md, rule 11: on the session page, each tick hits the boss.
describe("a tick's hit on the session page", () => {
  it("shows how much HP a tick took", () => {
    expect(bossHit(480, 440)).toBe(40);
    expect(bossHitText(40, "440 / 600 HP")).toBe("40 damage. 440 / 600 HP");
  });
  it("shows nothing on the first look, when a tick is undone, or with no boss", () => {
    expect(bossHit(null, 480)).toBeNull();
    expect(bossHit(440, 480)).toBeNull();
    expect(bossHit(480, 480)).toBeNull();
    expect(bossHit(480, null)).toBeNull();
  });
});
