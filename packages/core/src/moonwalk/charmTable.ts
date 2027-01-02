// The Charm Table, from the Profile (docs/specs/moonwalk.md, Charms): what's in the satchel, every recipe found so far
// to craft from it, and a Legendary recipe to pick after finishing a Starbook set. Shared by the web app and the phone;
// each draws its own art from the color names here and saves in its own way.

import type { CharmRow, Entry, FoundRow } from "../types";
import { FINDS, PER_SET, RARITIES, SETS } from "./catalog";
import {
  CHARMS,
  MAX_WARDS,
  PAGES,
  TIERS,
  charmByKey,
  type Charm,
  type Cost,
  type Tier,
} from "./charms";
import { recipeState } from "./recipes";

const setIxOf = (key: string) => SETS.findIndex((s) => s.key === key);

/** What a cost asks for, in words: "3 Common, 1 Bright" or "Twin Moon, 4 Bright, 2 Rare". */
export function costText(cost: Cost) {
  const parts: string[] = [];
  (cost.charms || []).forEach((k) => parts.push(charmByKey(k)!.name));
  (cost.setCommons || []).forEach((s) =>
    parts.push(s.n + " " + SETS[setIxOf(s.set)].name + " Common"),
  );
  RARITIES.forEach((r) => {
    const n = cost.finds?.[r.key];
    if (n) parts.push(n + " " + r.label);
  });
  return parts.join(", ");
}

/**
 * The satchel rows and held charms a cost would spend, oldest first, or what's still missing. A set's Commons are
 * taken first, so the plain Commons come from what's left.
 */
export function spendFor(
  cost: Cost,
  satchel: FoundRow[],
  held: { id: string; charm: string }[],
) {
  const taken = new Set<string>();
  const missing: string[] = [];
  const takeRows = (n: number, ok: (r: FoundRow) => boolean, label: string) => {
    const rows = satchel.filter((r) => !taken.has(r.id) && ok(r)).slice(0, n);
    rows.forEach((r) => taken.add(r.id));
    if (rows.length < n) missing.push(n - rows.length + " more " + label);
  };
  (cost.setCommons || []).forEach((s) => {
    const k = setIxOf(s.set);
    takeRows(
      s.n,
      (r) => FINDS[r.findId].set === k && FINDS[r.findId].rarity === "common",
      SETS[k].name + " Common",
    );
  });
  RARITIES.forEach((r) => {
    const n = cost.finds?.[r.key];
    if (n) takeRows(n, (row) => FINDS[row.findId].rarity === r.key, r.label);
  });
  const charms: string[] = [];
  (cost.charms || []).forEach((k) => {
    const row = held.find((h) => h.charm === k && !charms.includes(h.id));
    if (row) charms.push(row.id);
    else missing.push("a " + charmByKey(k)!.name);
  });
  return { finds: Array.from(taken), charms, missing };
}

export const CHARM_TABLE_TITLE = "Charm Table";
export const charmTableIntro = (today: string) =>
  "Craft one-time charms from the Finds in your satchel. Crafting never takes a page out of your Starbook. " +
  today;
export const PICK_INTRO =
  "You finished a Starbook set. Pick one recipe to keep for good.";
export const madeText = (name: string) => "Made a " + name + ".";
export const pickedText = (name: string) =>
  "The " + name + " recipe is on your table.";

export interface RecipeRow {
  key: string;
  known: boolean;
  name: string;
  what: string;
  cost: string;
  held: number;
  pagePct: number;
  pages: number;
  canCraft: boolean;
  need: string;
  color: Charm["color"];
}

export interface CharmTableInput {
  found: FoundRow[];
  charms: CharmRow[];
  bossWins: { k: number; day: number }[];
  entries: { av: Entry }[];
  /** Whether charms can be crafted yet (both Moonwalk migrations have run). */
  ready: boolean;
  /** Today's charm, when one is in use. */
  todayName: string | null;
}

export function charmTable(o: CharmTableInput) {
  const satchel = o.found.filter((r) => !r.spent);
  const held = o.charms.filter((r) => r.kind === "charm" && !r.used);
  const heldCount = (key: string) => held.filter((r) => r.charm === key).length;
  const recipes = recipeState(o.found, o.charms, o.bossWins, o.entries);
  const stamped = new Set(o.found.map((r) => r.findId));
  const wards = heldCount("streak-ward");

  /** What crafting `c` would spend, or why it can't be made now (said when its button is pressed). */
  const craftPlan = (
    c: Charm,
  ): { spend: { finds: string[]; charms: string[] } } | { why: string } => {
    const s = spendFor(c.cost, satchel, held);
    const full = c.effect === "ward" && wards >= MAX_WARDS;
    if (!recipes.known.has(c.key) || !o.ready || s.missing.length || full)
      return {
        why: full
          ? "You hold " + MAX_WARDS + ", the most."
          : s.missing.length
            ? "Need " + s.missing.join(", ") + "."
            : "",
      };
    return { spend: { finds: s.finds, charms: s.charms } };
  };
  const recipeRow = (c: Charm): RecipeRow => {
    const known = recipes.known.has(c.key);
    const pages = recipes.pages[c.key] || 0;
    const s = spendFor(c.cost, satchel, held);
    const full = c.effect === "ward" && wards >= MAX_WARDS;
    return {
      key: c.key,
      known,
      // A Hidden charm with no pages yet, or an Everyday one not found, is still a surprise.
      name: known || pages ? c.name : "???",
      what: known
        ? c.what
        : c.tier === "hidden"
          ? pages
            ? "Recipe · " + pages + " of " + PAGES + " pages"
            : "Rare glimmers, long walks and bosses drop pages"
          : "Turns up in pouches and glimmers",
      cost: known ? costText(c.cost) : "",
      held: heldCount(c.key),
      pagePct: (pages / PAGES) * 100,
      pages,
      canCraft: known && !s.missing.length && !full && o.ready,
      need: full
        ? "You hold " + MAX_WARDS + ", the most."
        : known && s.missing.length
          ? "Need " + s.missing.join(", ") + "."
          : "",
      color: c.color,
    };
  };
  const legendary = CHARMS.filter((c) => c.tier === "legendary");
  // The set closest to finished, for "Finish a set to pick one".
  const closest = SETS.map((s, k) => ({
    name: s.name,
    have: FINDS.slice(k * PER_SET, (k + 1) * PER_SET).filter((f) =>
      stamped.has(f.id),
    ).length,
  }))
    .filter((s) => s.have < PER_SET)
    .sort((a, b) => b.have - a.have)[0];
  return {
    intro: charmTableIntro(
      o.todayName
        ? o.todayName + " is today’s charm."
        : "No charm used today yet.",
    ),
    satchel: RARITIES.map((r) => ({
      key: r.key,
      label: r.label,
      n: satchel.filter((x) => FINDS[x.findId].rarity === r.key).length,
    })),
    groups: TIERS.map((t) => ({
      key: t.key as Tier,
      label: t.label,
      rows: CHARMS.filter(
        (c) =>
          c.tier === t.key &&
          (t.key !== "legendary" || recipes.known.has(c.key)),
      ).map(recipeRow),
    })),
    picksLeft: recipes.picksLeft,
    picksLabel:
      recipes.picksLeft === 1 ? "1 pick" : recipes.picksLeft + " picks",
    // A pick is for good, so it asks first (the quiet answer is the main button).
    picks: recipes.picksLeft
      ? legendary
          .filter((c) => !recipes.known.has(c.key))
          .map((c) => ({
            key: c.key,
            name: c.name,
            what: c.what,
            cost: costText(c.cost),
            color: c.color,
            ask: {
              title: "Pick the " + c.name + " recipe?",
              body:
                c.what +
                ". Crafting it costs " +
                costText(c.cost) +
                ". A pick can’t be changed later" +
                (recipes.picksLeft > 1
                  ? "; you’ll have " +
                    (recipes.picksLeft - 1) +
                    " more to make."
                  : "."),
              label: "Pick " + c.name,
              cancelLabel: "Not yet",
            },
          }))
      : [],
    locked: legendary.every((c) => recipes.known.has(c.key))
      ? ""
      : recipes.picksLeft
        ? "Pick one above."
        : "Locked. Finish a Starbook set to pick one" +
          (closest
            ? " · " + closest.name + " " + closest.have + "/" + PER_SET
            : "") +
          ".",
    craftPlan: (key: string) => {
      const c = charmByKey(key);
      return c ? craftPlan(c) : { why: "" };
    },
  };
}
