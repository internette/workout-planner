import type { CharmRow, FoundRow } from "../types";
import { FINDS, PER_SET } from "./catalog";
import { charmByKey } from "./charms";
import {
  charmTable,
  costText,
  madeText,
  pickedText,
  spendFor,
} from "./charmTable";

// docs/specs/moonwalk.md, rules 11–12: 20 charms crafted at the Charm Table by spending satchel Finds; no recipe is
// known at the start; Everyday recipes are found whole, Hidden ones in 3 pages, and a Legendary one is picked each
// time a Starbook set is finished.

const common = (n: number, from = 0): FoundRow[] =>
  Array.from({ length: n }, (_, i) => ({
    id: "c" + (from + i),
    slot: i,
    findId: i % 16,
    source: "glimmer",
    entryId: null,
    at: "2026-12-01T10:00:00Z",
    spent: false,
  }));
const bright = (n: number): FoundRow[] =>
  Array.from({ length: n }, (_, i) => ({
    id: "b" + i,
    slot: i,
    findId: 16,
    source: "glimmer",
    entryId: null,
    at: "2026-12-01T10:00:00Z",
    spent: false,
  }));
const recipe = (charm: string): CharmRow => ({
  id: "r-" + charm,
  kind: "recipe",
  charm,
  at: "2026-12-01",
  used: false,
  usedDay: null,
  usedEntry: null,
  usedFor: null,
});
const charm = (key: string, id = "h-" + key): CharmRow => ({
  id,
  kind: "charm",
  charm: key,
  at: "2026-12-01",
  used: false,
  usedDay: null,
  usedEntry: null,
  usedFor: null,
});
const table = (
  found: FoundRow[],
  charms: CharmRow[] = [],
  todayName: string | null = null,
) =>
  charmTable({
    found,
    charms,
    bossWins: [],
    entries: [],
    ready: true,
    todayName,
  });

describe("costs", () => {
  it("says what a recipe asks for, charms first, then a set’s Commons, then each rarity", () => {
    expect(costText(charmByKey("moon-shift")!.cost)).toBe("5 Common, 1 Bright");
    expect(costText(charmByKey("dusk-veil")!.cost)).toBe(
      "4 Lantern Street Common, 4 Dawn Meadow Common, 2 Bright",
    );
    expect(costText(charmByKey("sun-draught")!.cost)).toBe(
      "Twin Moon, 4 Bright, 2 Rare",
    );
  });

  it("spends the oldest satchel Finds and held charms, or says what’s missing", () => {
    const s = spendFor(
      charmByKey("moon-shift")!.cost,
      [...common(6), ...bright(1)],
      [],
    );
    expect(s).toEqual({
      finds: ["c0", "c1", "c2", "c3", "c4", "b0"],
      charms: [],
      missing: [],
    });
    expect(
      spendFor(charmByKey("sun-draught")!.cost, bright(2), []).missing,
    ).toEqual(["2 more Bright", "2 more Rare", "a Twin Moon"]);
  });
});

describe("the Charm Table (rules 11–12)", () => {
  it("knows no recipe at the start: every one is still a surprise, and Legendary ones are locked", () => {
    const v = table([]);
    expect(v.intro).toBe(
      "Craft one-time charms from the Finds in your satchel. Crafting never takes a page out of your Starbook. No charm used today yet.",
    );
    expect(v.satchel.map((r) => r.n)).toEqual([0, 0, 0, 0]);
    const [everyday, hidden, legendary] = v.groups;
    expect(
      everyday.rows.every(
        (r) =>
          r.name === "???" &&
          r.what === "Turns up in pouches and glimmers" &&
          !r.canCraft,
      ),
    ).toBe(true);
    expect(hidden.rows[0].what).toBe(
      "Rare glimmers, long walks and bosses drop pages",
    );
    expect(legendary.rows).toEqual([]);
    expect(v.locked).toBe(
      "Locked. Finish a Starbook set to pick one · Wayfarer 0/27.",
    );
    expect(v.picks).toEqual([]);
  });

  it("counts the satchel by rarity, leaving out what’s been spent", () => {
    const v = table([
      ...common(3),
      ...bright(2),
      { ...common(1, 9)[0], spent: true },
    ]);
    expect(v.satchel.map((r) => [r.label, r.n])).toEqual([
      ["Common", 3],
      ["Bright", 2],
      ["Rare", 0],
      ["Lunar", 0],
    ]);
  });

  it("lets a known recipe be crafted once the satchel holds its cost, and says what’s missing before", () => {
    const picked = [recipe("lure-lantern")];
    const short = table(common(3), picked);
    const row = short.groups[0].rows.find((r) => r.key === "lure-lantern")!;
    expect(row).toMatchObject({
      name: "Lure Lantern",
      known: true,
      cost: "5 Common",
      canCraft: false,
      need: "Need 2 more Common.",
    });
    expect(short.craftPlan("lure-lantern")).toEqual({
      why: "Need 2 more Common.",
    });
    const enough = table(common(5), picked);
    expect(
      enough.groups[0].rows.find((r) => r.key === "lure-lantern")!.canCraft,
    ).toBe(true);
    expect(enough.craftPlan("lure-lantern")).toEqual({
      spend: { finds: ["c0", "c1", "c2", "c3", "c4"], charms: [] },
    });
    expect(madeText("Lure Lantern")).toBe("Made a Lure Lantern.");
  });

  it("holds at most 2 Streak Wards", () => {
    const v = table(
      [
        ...common(20),
        ...bright(6),
        { ...common(1)[0], id: "rare", findId: 22 },
      ],
      [
        recipe("streak-ward"),
        charm("streak-ward", "w1"),
        charm("streak-ward", "w2"),
      ],
    );
    const row = v.groups[1].rows.find((r) => r.key === "streak-ward")!;
    expect(row).toMatchObject({
      held: 2,
      canCraft: false,
      need: "You hold 2, the most.",
    });
  });

  it("offers a Legendary pick for each Starbook set finished, asking first", () => {
    const wayfarer: FoundRow[] = FINDS.slice(0, PER_SET).map((f, i) => ({
      id: "w" + i,
      slot: i,
      findId: f.id,
      source: "glimmer",
      entryId: null,
      at: "2026-12-01T10:00:00Z",
      spent: false,
    }));
    const v = table(wayfarer);
    expect(v.picksLeft).toBe(1);
    expect(v.picksLabel).toBe("1 pick");
    expect(v.picks).toHaveLength(6);
    expect(v.picks[0].ask).toEqual({
      title: "Pick the Sun Draught recipe?",
      body: "+50% XP on every workout today. Crafting it costs Twin Moon, 4 Bright, 2 Rare. A pick can’t be changed later.",
      label: "Pick Sun Draught",
      cancelLabel: "Not yet",
    });
    expect(v.locked).toBe("Pick one above.");
    const after = table(wayfarer, [recipe("sun-draught")]);
    expect(after.picks).toEqual([]);
    expect(after.groups[2].rows.map((r) => r.key)).toEqual(["sun-draught"]);
    expect(pickedText("Sun Draught")).toBe(
      "The Sun Draught recipe is on your table.",
    );
  });

  it("says today’s charm in its intro", () => {
    expect(
      table([], [], "Wide Net").intro.endsWith("Wide Net is today’s charm."),
    ).toBe(true);
  });
});
