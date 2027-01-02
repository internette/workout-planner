// Charms on screen: today's charm on the day view (recommended and preselected, changeable until it starts working),
// the picker that changes it, the Charm Table under Profile where charms are crafted, and the My charms card.
import type { Ctx } from '../planner/store/types';
import { idOf } from '@moonshot/core/helpers';
import * as db from '@/frontend/data/plannerData';
import type { FoundRow } from '@moonshot/core/types';
import { FINDS, PER_SET, RARITIES, SETS, type Rarity } from '@moonshot/core/moonwalk/catalog';
import { CHARMS, GROUPS, MAX_WARDS, PAGES, TIERS, charmByKey, type Charm, type Cost } from '@moonshot/core/moonwalk/charms';
import { isoOfDayNum, usesByDay } from '@moonshot/core/moonwalk/effects';
import { recipeState } from '@moonshot/core/moonwalk/recipes';
import { rng } from '@moonshot/core/moonwalk/pouch';
import { charmDay } from '@moonshot/core/moonwalk/today';

const colorOf = (c: Charm) => ({
  tint: `var(--color-${c.color}-tint)`,
  deep: c.color === 'slate' ? 'var(--color-slate)' : `var(--color-${c.color}-deep)`,
  fill: `var(--color-${c.color})`,
});
const setIxOf = (key: string) => SETS.findIndex((s) => s.key === key);

/** What a cost asks for, in words: "3 Common, 1 Bright" or "Twin Moon, 4 Bright, 2 Rare". */
export function costText(cost: Cost) {
  const parts: string[] = [];
  (cost.charms || []).forEach((k) => parts.push(charmByKey(k)!.name));
  (cost.setCommons || []).forEach((s) => parts.push(s.n + ' ' + SETS[setIxOf(s.set)].name + ' Common'));
  RARITIES.forEach((r) => {
    const n = cost.finds?.[r.key];
    if (n) parts.push(n + ' ' + r.label);
  });
  return parts.join(', ');
}

/**
 * The satchel rows and held charms a cost would spend, oldest first, or what's still missing. A set's Commons are
 * taken first, so the plain Commons come from what's left.
 */
export function spendFor(cost: Cost, satchel: FoundRow[], held: { id: string; charm: string }[]) {
  const taken = new Set<string>();
  const missing: string[] = [];
  const takeRows = (n: number, ok: (r: FoundRow) => boolean, label: string) => {
    const rows = satchel.filter((r) => !taken.has(r.id) && ok(r)).slice(0, n);
    rows.forEach((r) => taken.add(r.id));
    if (rows.length < n) missing.push(n - rows.length + ' more ' + label);
  };
  (cost.setCommons || []).forEach((s) => {
    const k = setIxOf(s.set);
    takeRows(s.n, (r) => FINDS[r.findId].set === k && FINDS[r.findId].rarity === 'common', SETS[k].name + ' Common');
  });
  RARITIES.forEach((r) => {
    const n = cost.finds?.[r.key];
    if (n) takeRows(n, (row) => FINDS[row.findId].rarity === r.key, r.label);
  });
  const charms: string[] = [];
  (cost.charms || []).forEach((k) => {
    const row = held.find((h) => h.charm === k && !charms.includes(h.id));
    if (row) charms.push(row.id);
    else missing.push('a ' + charmByKey(k)!.name);
  });
  return { finds: Array.from(taken), charms, missing };
}

export function charmVals(ctx: Ctx) {
  const { logic, st, Y, TODAY_M, TODAY_D, mi, selDay, bossFight, bossWins, plannedByDay, dayComplete, bossTodayPlan, instList, isDoneEntry, shieldedDays } = ctx;
  const model = logic.model;
  const ready = !!model && model.charmsReady && model.moonwalkReady;
  const dayNum = (m: number, d: number) => Math.round(Date.UTC(Y, m, d) / 864e5);
  const today = dayNum(TODAY_M, TODAY_D);
  const todayIso = isoOfDayNum(today);
  const rows = (model && model.charms) || [];
  const found = (model && model.found) || [];
  const satchel = found.filter((r) => !r.spent);
  const held = rows.filter((r) => r.kind === 'charm' && !r.used);
  const heldCount = (key: string) => held.filter((r) => r.charm === key).length;
  const uses = usesByDay(model);
  const todayUse = uses.get(today) || null;
  const todayCharm = todayUse ? charmByKey(todayUse.row.charm) || null : null;

  // What can turn up recipes: the Finds picked up, the bosses beaten and the sets finished.
  const recipes = recipeState(found, rows, bossWins, model ? model.entries : []);

  // Today's charm and its picker: the rules are shared with the phone (core moonwalk/today.ts).
  const keyNum = (k: string) => {
    const [m, d] = k.split('|').map(Number);
    return dayNum(m, d);
  };
  const todays = model ? model.entries.filter((x) => x.m === TODAY_M && x.d === TODAY_D).map((x) => x.av) : [];
  const pick = st.charmPick || null;
  const cd = model
    ? charmDay({
        model,
        todayIso,
        hour: new Date().getHours(),
        fight: bossFight,
        todayPlan: bossTodayPlan,
        days: Object.keys(plannedByDay).map((k) => ({ n: keyNum(k), complete: !!dayComplete[k] })),
        shielded: shieldedDays,
        // A charm starts working once today's first set is ticked, a session's clock or walk starts, or one is finished.
        started: todays.some(
          (av) => isDoneEntry(av) || ((st.done || {})[idOf(av)] || []).length > 0 || !!(st.workoutTimer || {})[idOf(av)] || !!(st.moonwalk || {})[av.id],
        ),
        declinedWard: st.charmSkip === todayIso,
        pick,
        exercisesOf: (av) => instList(av.exKey, idOf(av)),
      })
    : null;
  const rec = cd?.rec ?? null;
  const heldKeys = CHARMS.filter((c) => heldCount(c.key)).map((c) => c.key);
  const canChange = !!cd?.canChange;
  const pickCharm = cd?.picker.key ? charmByKey(cd.picker.key)! : null;
  const setPick = (patch: Partial<NonNullable<typeof pick>>) => logic.s({ charmPick: { ...(pick || { key: null }), ...patch } });
  // Uses a held charm as today's.
  const spendCharm = (key: string) => {
    const sp = cd?.spend(key);
    if (!sp) return;
    void logic.saveOnce(
      'charm',
      () => (sp.made ? db.applyMakingCharm(sp.rowId, todayIso, sp.made.spend, sp.made.findId, sp.made.source) : db.applyCharm(sp.rowId, todayIso, sp.usedFor)),
      { charmPick: null, notice: { text: sp.text, screen: st.screen }, announce: sp.text },
    );
  };
  const pickerList = (cd?.picker.list ?? []).map((x) => ({
    key: x.key,
    name: x.charm.name,
    count: x.count,
    what: x.charm.what,
    note: x.note,
    disabled: x.disabled,
    recommended: x.recommended,
    selected: x.selected,
    choose: () => setPick({ key: x.key, target: null }),
    ...colorOf(x.charm),
  }));
  const targets = (cd?.picker.targets ?? []).map((x) => ({ ...x, choose: () => setPick({ target: x.key }) }));
  const tierCount = (k: Rarity) => satchel.filter((r) => FINDS[r.findId].rarity === k).length;
  const stamped = new Set(found.map((r) => r.findId));

  // The Charm Table.
  const satchelCounts = RARITIES.map((r) => ({ key: r.key, label: r.label, n: tierCount(r.key), fill: `var(--color-${r.color})`, deep: r.color === 'slate' ? 'var(--color-slate)' : `var(--color-${r.color}-deep)` }));
  const wards = heldCount('streak-ward');
  const craftable = (c: Charm) => spendFor(c.cost, satchel, held);
  const recipeRow = (c: Charm) => {
    const known = recipes.known.has(c.key);
    const pages = recipes.pages[c.key] || 0;
    const s = craftable(c);
    const full = c.effect === 'ward' && wards >= MAX_WARDS;
    return {
      key: c.key,
      known,
      // A Hidden charm with no pages yet, or an Everyday one not found, is still a surprise.
      name: known || pages ? c.name : '???',
      what: known ? c.what : c.tier === 'hidden' ? (pages ? 'Recipe · ' + pages + ' of ' + PAGES + ' pages' : 'Rare glimmers, long walks and bosses drop pages') : 'Turns up in pouches and glimmers',
      cost: known ? costText(c.cost) : '',
      held: heldCount(c.key),
      pagePct: (pages / PAGES) * 100,
      pages,
      canCraft: known && !s.missing.length && !full && ready,
      need: full ? 'You hold ' + MAX_WARDS + ', the most.' : known && s.missing.length ? 'Need ' + s.missing.join(', ') + '.' : '',
      craft: () => {
        const sp = craftable(c);
        // Pressed while it can't be made (the button stays focusable): say what's missing.
        if (!known || !ready || sp.missing.length || full)
          return logic.s({ announce: full ? 'You hold ' + MAX_WARDS + ', the most.' : sp.missing.length ? 'Need ' + sp.missing.join(', ') + '.' : '' });
        void logic.saveOnce('craft', () => db.craftCharm(c.key, sp.finds, sp.charms), { notice: { text: 'Made a ' + c.name + '.', screen: 'charms' }, announce: 'Made a ' + c.name + '.' });
      },
      busy: logic.busy('craft'),
      ...colorOf(c),
    };
  };
  const legendary = CHARMS.filter((c) => c.tier === 'legendary');
  // The set closest to finished, for "Finish a set to pick one".
  const closest = SETS.map((s, k) => ({ name: s.name, have: FINDS.slice(k * PER_SET, (k + 1) * PER_SET).filter((f) => stamped.has(f.id)).length }))
    .filter((s) => s.have < PER_SET)
    .sort((a, b) => b.have - a.have)[0];

  // Boss loot: each boss beaten drops a Lunar (and a Rare with a Trophy Banner), saved once on the session that won.
  const loot = ready
    ? bossWins.flatMap((w) => {
        const set = w.k % SETS.length;
        const want = [{ findId: set * PER_SET + PER_SET - 1, slot: w.k }];
        if (w.banner) want.push({ findId: set * PER_SET + PER_SET - 2 - Math.floor(rng('banner' + w.k)() * 4), slot: 100 + w.k });
        return want
          .filter((x) => !found.some((r) => r.source === 'boss' && r.entryId === w.entryId && r.slot === x.slot))
          .map((x) => ({ ...x, entryId: w.entryId }));
      })
    : [];

  const onToday = mi === TODAY_M && selDay === TODAY_D;
  const tierOf = (c: Charm) => TIERS.find((t) => t.key === c.tier)!.label;
  const cpWhy = cd ? cd.picker.why : 'Pick a charm to use.';
  return {
    charmsReady: ready,
    // Today's charm on the day view.
    tcShow: ready && onToday && (st.screen === 'day' || st.screen === 'rest') && (!!todayCharm || heldKeys.length > 0),
    tcUsed: todayCharm
      ? { key: todayCharm.key, name: todayCharm.name, what: todayCharm.what, note: todayCharm.note, ...colorOf(todayCharm) }
      : null,
    tcCanChange: canChange,
    tcChange: () =>
      todayUse && canChange
        ? logic.saveOnce('charm', () => db.unapplyCharm(todayUse.row.id), { charmPick: { key: todayUse.row.charm, target: null } })
        : undefined,
    tcRec: rec ? { key: rec.key, reason: rec.reason, name: rec.charm.name, what: rec.charm.what, count: rec.count, ...colorOf(rec.charm) } : null,
    tcRest: cd?.rest ?? '',
    // Yesterday missed with a streak worth saving: the card asks first.
    tcWard: cd?.ward ?? null,
    tcWardNo: () => logic.s({ charmSkip: todayIso }),
    tcUse: () => {
      const r = cd?.useRec();
      if (r && 'open' in r) setPick(r.open);
      else if (r && rec) spendCharm(rec.key);
    },
    tcOpen: () => logic.s({ charmPick: { key: null, target: null } }),
    tcBusy: logic.busy('charm'),

    // The picker.
    cpOpen: !!pick && ready,
    cpClose: () => logic.s({ charmPick: null }),
    cpList: pickerList,
    cpKey: cd?.picker.key ?? null,
    cpName: pickCharm ? pickCharm.name : '',
    cpTargetLabel: cd?.picker.targetLabel ?? '',
    cpTargets: targets,
    cpWishSets: (cd?.picker.wishSets ?? []).map((x) => ({ key: x.key, label: x.label, on: x.on, choose: () => setPick({ set: x.set, target: null }) })),
    cpCanUse: !cpWhy,
    // Why "Use" can't be pressed yet, said beside it (the button stays focusable, so it can be read).
    cpWhy,
    cpUse: () => {
      if (cpWhy) return logic.s({ announce: cpWhy });
      if (cd?.picker.key) spendCharm(cd.picker.key);
    },
    cpNow: !!pickCharm && !!pickCharm.now,

    // The Charm Table.
    isCharms: st.screen === 'charms',
    goCharms: () => logic.nav({ screen: 'charms', monthOpen: false }),
    ctSatchel: satchelCounts,
    ctGroups: TIERS.map((t) => ({
      key: t.key,
      label: t.label,
      rows: CHARMS.filter((c) => c.tier === t.key && (t.key !== 'legendary' || recipes.known.has(c.key))).map(recipeRow),
    })),
    ctPicksLeft: recipes.picksLeft,
    ctPicks: recipes.picksLeft
      ? legendary
          .filter((c) => !recipes.known.has(c.key))
          .map((c) => ({ key: c.key, name: c.name, what: c.what, cost: costText(c.cost), // A pick is for good, so it asks first (the quiet answer is the main button).
            pick: () =>
              logic.s({
                confirm: {
                  kind: 'recipePick',
                  title: 'Pick the ' + c.name + ' recipe?',
                  body:
                    c.what + '. Crafting it costs ' + costText(c.cost) + '. A pick can’t be changed later' +
                    (recipes.picksLeft > 1 ? '; you’ll have ' + (recipes.picksLeft - 1) + ' more to make.' : '.'),
                  label: 'Pick ' + c.name,
                  cancelLabel: 'Not yet',
                  safe: true,
                  then: () => logic.saveOnce('recipe', () => db.pickRecipe(c.key), { notice: { text: 'The ' + c.name + ' recipe is on your table.', screen: 'charms' }, announce: 'The ' + c.name + ' recipe is on your table.' }),
                },
              }), ...colorOf(c) }))
      : [],
    ctLocked: legendary.every((c) => recipes.known.has(c.key))
      ? ''
      : recipes.picksLeft
        ? 'Pick one above.'
        : 'Locked. Finish a Starbook set to pick one' + (closest ? ' · ' + closest.name + ' ' + closest.have + '/' + PER_SET : '') + '.',
    ctToday: todayCharm ? todayCharm.name + ' is today’s charm.' : 'No charm used today yet.',

    // My charms, on Profile.
    mcHeld: heldKeys.map((k) => {
      const c = charmByKey(k)!;
      return { key: k, name: c.name, what: c.what, count: heldCount(k), tier: tierOf(c), group: GROUPS.find((g) => g.key === c.group)!.label, ...colorOf(c) };
    }),
    mcKnown: recipes.known.size + ' of ' + CHARMS.length + ' recipes',
    mcToday: todayCharm ? 'Today: ' + todayCharm.name : '',

    // For useCharmLoot: boss loot still to save.
    charmLootKey: loot.length ? loot.map((x) => x.entryId + ':' + x.slot).join(',') : '',
    charmLootSave: () =>
      logic.saveOnce('bossLoot', async () => {
        const by = new Map<string, { findId: number; slot: number }[]>();
        loot.forEach((x) => by.set(x.entryId, [...(by.get(x.entryId) || []), { findId: x.findId, slot: x.slot }]));
        for (const [entryId, list] of Array.from(by.entries())) await db.saveBossLoot(entryId, list);
      }),
  };
}
