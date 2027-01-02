import type { Ctx } from '../planner/store/types';
import { ACHIEVEMENTS, GROUPS, tierColor } from '@moonshot/core/achievements/catalog';
import { achievementsOf, earnedWhen, type TierColor } from '@moonshot/core/achievements/page';
import type { Unlock } from '@moonshot/core/achievements/derive';

/** A tier's colors: its tint behind the star, and the deep shade the star is drawn in. */
const look = (c: TierColor) => ({ tint: `var(--color-${c}-tint)`, deep: c === 'slate' ? 'var(--color-slate)' : `var(--color-${c}-deep)`, fill: `var(--color-${c})` });

// Achievements on screen: the card on Profile, their own page, and the card that shows what a session unlocked. The
// page's families and groups are shared with the phone.
export function achievementVals(ctx: Ctx) {
  const { logic, st, achievements, Y, TODAY_M, TODAY_D } = ctx;
  const { unlocks, counts, total } = achievements;
  const today = Math.round(Date.UTC(Y, TODAY_M, TODAY_D) / 864e5);
  const row = (u: Unlock) => {
    const a = ACHIEVEMENTS[u.ix];
    return { key: a.id, name: a.name, how: a.how, when: earnedWhen(u.day, today), ...look(tierColor(a)) };
  };
  const page = achievementsOf(unlocks, counts, total, today);
  const families = page.families.map((f) => ({
    ...f,
    last: f.last ? { ...f.last, ...look(f.last.color) } : null,
    next: f.next ? { ...f.next, ...look(f.next.color) } : null,
  }));
  // The next tier nearest to done, for Profile (ties go to the smaller goal). Families not started yet don't count.
  const closest = families
    .filter((f) => f.next && f.next.have > 0)
    .sort((a, b) => (b.next!.pct - a.next!.pct) || (a.next!.need - b.next!.need))[0];

  const group = GROUPS.some((g) => g.key === st.achGroup) ? st.achGroup : GROUPS[0].key;
  return {
    isAchievements: st.screen === 'achievements',
    goAchievements: () => logic.nav({ screen: 'achievements', monthOpen: false }),
    achLabel: page.label,
    achPct: page.pct,
    achLatest: unlocks.slice(-3).reverse().map(row),
    achClosest: closest ? { name: closest.next!.name, label: closest.next!.label } : null,
    achGroups: page.groups.map((g) => ({ ...g, on: g.key === group, pick: () => logic.s({ achGroup: g.key }) })),
    achFamilies: families.filter((f) => f.group === group),
    // For the card after a session: how many are earned, and the ones earned since a count already seen.
    achCount: unlocks.length,
    achSince: (seen: number) => unlocks.slice(seen).map(row),
  };
}
