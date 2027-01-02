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
import { charmTable, madeText, pickedText } from '@moonshot/core/moonwalk/charmTable';
import { rng } from '@moonshot/core/moonwalk/pouch';
import { charmDay } from '@moonshot/core/moonwalk/today';

const colorOf = (c: Charm) => ({
  tint: `var(--color-${c.color}-tint)`,
  deep: c.color === 'slate' ? 'var(--color-slate)' : `var(--color-${c.color}-deep)`,
  fill: `var(--color-${c.color})`,
});
export { costText, spendFor } from '@moonshot/core/moonwalk/charmTable';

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

  // The Charm Table (words and rules from core; colors drawn here, saving by the web's data layer).
  const table = charmTable({ found, charms: rows, bossWins, entries: model ? model.entries : [], ready, todayName: todayCharm ? todayCharm.name : null });
  const look = (color: Charm['color']) => colorOf({ color } as Charm);
  const rarityLook = (k: Rarity) => {
    const c = RARITIES.find((r) => r.key === k)!.color;
    return { fill: `var(--color-${c})`, deep: c === 'slate' ? 'var(--color-slate)' : `var(--color-${c}-deep)` };
  };
  const craft = (key: string) => () => {
    const c = charmByKey(key)!;
    const plan = table.craftPlan(key);
    // Pressed while it can't be made (the button stays focusable): say what's missing.
    if ('why' in plan) return logic.s({ announce: plan.why });
    void logic.saveOnce('craft', () => db.craftCharm(key, plan.spend.finds, plan.spend.charms), { notice: { text: madeText(c.name), screen: 'charms' }, announce: madeText(c.name) });
  };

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
    ctSatchel: table.satchel.map((r) => ({ ...r, ...rarityLook(r.key) })),
    ctGroups: table.groups.map((g) => ({ ...g, rows: g.rows.map((r) => ({ ...r, craft: craft(r.key), busy: logic.busy('craft'), ...look(r.color) })) })),
    ctPicksLeft: table.picksLeft,
    ctPicks: table.picks.map((c) => ({
      key: c.key,
      name: c.name,
      what: c.what,
      cost: c.cost,
      pick: () =>
        logic.s({
          confirm: {
            kind: 'recipePick',
            ...c.ask,
            safe: true,
            then: () => logic.saveOnce('recipe', () => db.pickRecipe(c.key), { notice: { text: pickedText(c.name), screen: 'charms' }, announce: pickedText(c.name) }),
          },
        }),
      ...look(c.color),
    })),
    ctLocked: table.locked,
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
