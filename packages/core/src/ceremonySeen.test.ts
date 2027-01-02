import { achDue, bossDue, ceremoniesDue, rankDue, seenOf, type Standing } from "./ceremonySeen";

// Ranks-and-rewards spec, rules 6–10 and 21: each ceremony plays once, the first time it's seen; with nothing kept
// yet, what's there now is recorded quietly.

const now = (p: Partial<Standing> = {}): Standing => ({ rank: 4, fight: null, win: null, unlocks: [3, 7], ...p });

describe("ceremony markers", () => {
  it("records the rank quietly the first time, then plays only a higher one", () => {
    expect(rankDue(null, 4)).toEqual({ keep: 4, play: false });
    expect(rankDue(4, 4)).toEqual({ keep: null, play: false });
    expect(rankDue(4, 3)).toEqual({ keep: null, play: false });
    expect(rankDue(4, 5)).toEqual({ keep: 5, play: true });
  });

  it("plays a boss's win before the boss that appears, each once", () => {
    expect(bossDue(null, 1, 0)).toEqual({ keep: { a: 1, w: 0 }, play: null });
    expect(bossDue({ a: 0, w: -1 }, 1, 0)).toEqual({ keep: { a: 0, w: 0 }, play: "won" });
    expect(bossDue({ a: 0, w: 0 }, 1, 0)).toEqual({ keep: { a: 1, w: 0 }, play: "appear" });
    expect(bossDue({ a: 1, w: 0 }, 1, 0)).toEqual({ keep: null, play: null });
  });

  it("shows achievements earned since the count kept, and follows the count down", () => {
    expect(achDue(null, 5)).toEqual({ keep: 5, from: null });
    expect(achDue(5, 7)).toEqual({ keep: 7, from: 5 });
    expect(achDue(7, 7)).toEqual({ keep: null, from: null });
    expect(achDue(7, 6)).toEqual({ keep: 6, from: null });
  });

  it("lines everything up in order: rank, boss beaten, boss appearing, achievements", () => {
    expect(ceremoniesDue(null, now({ fight: 1 }))).toEqual({ seen: { rank: 4, a: 1, w: -1, ach: 2 }, rank: false, boss: [], achievements: [] });
    const due = ceremoniesDue({ rank: 3, a: 0, w: -1, ach: 1 }, now({ fight: 1, win: 0 }));
    expect(due).toEqual({ seen: { rank: 4, a: 1, w: 0, ach: 2 }, rank: true, boss: ["won", "appear"], achievements: [7] });
    expect(ceremoniesDue(due.seen, now({ fight: 1, win: 0 }))).toEqual({ seen: due.seen, rank: false, boss: [], achievements: [] });
  });

  it("marks everything in a standing as shown, for a workout's own What you earned", () => {
    expect(seenOf(now({ fight: 2, win: 1 }))).toEqual({ rank: 4, a: 2, w: 1, ach: 2 });
  });
});
