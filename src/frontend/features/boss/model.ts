import { RANKS } from '@/frontend/shared/constants';
import { plural } from '@moonshot/core/helpers';
import type { Ctx } from '../planner/store/types';
import { ACCENTS } from '@moonshot/design-system/colors';
import { FINDS, PER_SET, SETS } from '@moonshot/core/moonwalk/catalog';
import { BOSS_COUNT, BOSS_DAYS, BOSS_XP, bossName, bossRank } from '@moonshot/core/boss/bosses';
import { THEME_LOOT } from './loot';

// Boss battles on screen: the fight's card (Day view and the session), the ceremonies when one appears and when it
// falls, and the trophies on Profile.
export function bossVals(ctx: Ctx) {
  const { bossFight: f, bossWins, bossBlocks, bossTodayPlan, derivedRank, st, mi, selDay, TODAY_M, TODAY_D, logic } = ctx;
  // The Lunar Find a win drops (see charmModel), named only where Moonwalk's charms are set up.
  const lunarReady = !!logic.model && logic.model.charmsReady && logic.model.moonwalkReady;
  const gemOf = (k: number) => (bossRank(k) === RANKS.length - 1 ? 'var(--color-gold)' : RANKS[bossRank(k)].gem);
  // A trophy is drawn in the deep shade its rank's pill uses for text, on that rank's tint: most bright gems are under
  // 3:1 on a light tile, and the deep shade is 4.7:1 or more.
  const trophyLookOf = (k: number) =>
    bossRank(k) === RANKS.length - 1
      ? { tint: 'var(--color-gold-tint)', deep: 'var(--color-gold-deep)' }
      : { tint: RANKS[bossRank(k)].pill.background, deep: RANKS[bossRank(k)].pill.color };
  const unlocks = (k: number) => RANKS[bossRank(k) + 1]?.name ?? '';
  const onToday = mi === TODAY_M && selDay === TODAY_D;
  const card = f
    ? {
        k: f.k,
        name: bossName(f.k),
        // Drawn as the trophies are, its rank's deep shade on that rank's tint: the bright gem is ~2:1 on a white card.
        ...trophyLookOf(f.k),
        eyebrow: f.escapes && f.dealt === 0 ? 'Rematch' : 'Boss battle',
        hpLeft: f.hp - f.dealt,
        hp: f.hp,
        hpLabel: (f.hp - f.dealt).toLocaleString('en-US') + ' / ' + f.hp.toLocaleString('en-US') + ' HP',
        pct: Math.round(((f.hp - f.dealt) / f.hp) * 100),
        daysLabel: f.daysLeft === 1 ? 'Last day' : f.daysLeft + ' days left',
        // A boss that got away says so until the rematch has been hit.
        note:
          f.escapes && f.dealt === 0
            ? 'It slipped away at ' + f.lastLeft + ' HP. The rematch is on, and every set you tick still hits it.'
            : bossTodayPlan > 0
              ? 'Today’s plan deals about ' + bossTodayPlan + '.'
              : 'Every set you tick hits it for 10.',
        // Held back: the XP for the next rank is already there.
        blocked: bossBlocks ? 'Beat it to reach ' + unlocks(f.k) + '.' : unlocks(f.k) ? 'Beat it to unlock ' + unlocks(f.k) + '.' : 'The last boss.',
      }
    : null;
  const lastWin = bossWins.length ? bossWins[bossWins.length - 1] : null;
  // Boss loot, listed on the Victory screen: the crest, a color theme for some, and the Lunar Find.
  const lootOf = (k: number) => {
    const theme = THEME_LOOT.find((x) => x.k === k);
    const themeLabel = theme ? ACCENTS.find((a) => a.name === theme.accent)?.label : undefined;
    const lunar = FINDS[(k % SETS.length) * PER_SET + PER_SET - 1];
    return [
      { kind: 'crest' as const, title: bossName(k).replace(/^The /, '') + ' crest', note: 'Wear it on your profile picture, from the Bosses card.' },
      ...(theme && themeLabel ? [{ kind: 'theme' as const, accent: theme.accent, title: themeLabel + ' color theme', note: 'In Settings, under Color.' }] : []),
      ...(lunarReady && lunar ? [{ kind: 'lunar' as const, title: lunar.name, note: 'A Lunar Find, stamped in your Starbook.' }] : []),
    ];
  };
  const nextK = bossWins.length;
  return {
    bossCard: card,
    bossOnDay: !!card && (st.screen === 'day' || st.screen === 'rest') && onToday,
    bossOnSession: !!card && st.screen === 'detail' && onToday,
    // For the ceremonies (BossBattle, in Planner.tsx), each played once.
    bossAppearKey: f ? f.k : null,
    bossAppear: f
      ? {
          k: f.k,
          name: bossName(f.k),
          gem: gemOf(f.k),
          eyebrow: 'Boss battle · Rank ' + (bossRank(f.k) + 1),
          line: unlocks(f.k)
            ? 'stands between you and ' + unlocks(f.k) + '. Every set you tick strikes it.'
            : 'guards the top of the ladder. Every set you tick strikes it.',
          hp: f.hp,
          days: plural(BOSS_DAYS, 'day'),
          reward: unlocks(f.k) ? 'Rank ' + (bossRank(f.k) + 2) : '+' + BOSS_XP + ' XP',
          rewardLabel: unlocks(f.k) ? 'Unlocks' : 'Reward',
        }
      : null,
    bossWinKey: lastWin ? lastWin.k : null,
    bossWon: lastWin
      ? {
          k: lastWin.k,
          name: bossName(lastWin.k),
          line:
            'Beaten in ' +
            plural(lastWin.days, 'day') +
            (lastWin.escapes ? ', after it got away ' + (lastWin.escapes === 1 ? 'once' : lastWin.escapes + ' times') : '') +
            '.',
          bonus: '+' + BOSS_XP + ' XP',
          loot: lootOf(lastWin.k),
          ...trophyLookOf(lastWin.k),
          count: bossWins.length + ' of ' + BOSS_COUNT,
          next:
            nextK < BOSS_COUNT
              ? 'You’re now ' + RANKS[derivedRank].name + '. The next boss waits at Rank ' + (bossRank(nextK) + 1) + '.'
              : 'Every boss is beaten.',
        }
      : null,
    bossWonKs: bossWins.map((w) => w.k),
    // Every beaten boss's crest, drawn as its trophy is, for the profile picture's badge.
    bossCrests: bossWins.map((w) => ({ k: w.k, name: bossName(w.k), ...trophyLookOf(w.k) })),
    bossesLabel: bossWins.length + ' of ' + BOSS_COUNT + ' beaten',
    // The Bosses page, from the Profile's Bosses row.
    isBosses: st.screen === 'bosses',
    goBosses: () => logic.nav({ screen: 'bosses', monthOpen: false }),
    bossFightingName: f ? bossName(f.k) : null,
    bossTrophies: Array.from({ length: BOSS_COUNT }, (_, k) => {
      const won = bossWins.some((w) => w.k === k);
      return { k, won, fighting: !!f && f.k === k, label: won ? bossName(k).replace(/^The /, '') : 'Rank ' + (bossRank(k) + 1), ...trophyLookOf(k) };
    }).slice(0, Math.min(BOSS_COUNT, Math.max(8, Math.ceil((nextK + 2) / 4) * 4))),
    bossNext: f
      ? { label: 'Fighting now', value: bossName(f.k), aside: card?.daysLabel ?? '' }
      : nextK < BOSS_COUNT
        ? {
            label: 'Next boss',
            value: 'Rank ' + (bossRank(nextK) + 1) + ' · ' + RANKS[bossRank(nextK)].name,
            aside: plural(bossRank(nextK) - derivedRank, 'rank') + ' away',
          }
        : null,
  };
}
