import { usePathname, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ACCENTS } from '@moonshot/design-system/native';
import { unlockedCard } from '@moonshot/core/achievements/page';
import { bossCeremoniesOf } from '@moonshot/core/boss/ceremony';
import { ceremoniesDue, standingOf } from '@moonshot/core/ceremonySeen';
import { rankUpWords } from '@moonshot/core/earnedBetween';
import { isoOf } from '@moonshot/core/helpers';
import { AchievementUnlock } from '../achievements/AchievementUnlock';
import { BossBattle } from '../boss/BossBattle';
import { keepSeen, readSeen } from '../data/ceremonySeen';
import { usePlanContext } from '../data/PlanContext';
import { Celebration } from '../ui/Celebration';
import { useTheme } from '../ui/theme';

type Show = { kind: 'rank'; ix: number } | { kind: 'won' } | { kind: 'appear' } | { kind: 'achievements'; ixs: number[] };

/**
 * Ceremonies away from Workout sealed (ranks-and-rewards spec, rules 6–10, 21 and 22): a new rank, a boss beaten or
 * appearing, and achievements reached play wherever you are, once each, as the web's do. They wait during a workout,
 * on the writing page and Workout sealed after Finish (which lists what that workout earned), and while the plan
 * showing is the one kept on the phone. With nothing kept yet, what's there now is recorded quietly.
 */
export function CeremonyHost() {
  const t = useTheme();
  const router = useRouter();
  const path = usePathname();
  const { model, session, workoutLive, fromPhone } = usePlanContext();
  const sub = session.user?.sub || '';
  const waits = workoutLive || fromPhone || !session.signedIn || path.startsWith('/sealed') || path.startsWith('/write') || path === '/sign-in';
  const [shows, setShows] = useState<Show[]>([]);
  const todayIso = isoOf(new Date());
  // Worked out again only when it could play: it replays the saved workouts.
  const standing = useMemo(() => (model && !waits ? standingOf(model, todayIso) : null), [model, waits, todayIso]);

  useEffect(() => {
    if (!standing || !sub || shows.length) return;
    let on = true;
    void readSeen(sub).then((seen) => {
      if (!on) return;
      const due = ceremoniesDue(seen, standing);
      if (!seen || JSON.stringify(seen) !== JSON.stringify(due.seen)) keepSeen(sub, due.seen);
      const next: Show[] = [
        ...(due.rank ? [{ kind: 'rank' as const, ix: standing.rank }] : []),
        ...due.boss.map((b) => ({ kind: b })),
        ...(due.achievements.length ? [{ kind: 'achievements' as const, ixs: due.achievements }] : []),
      ];
      if (next.length) setShows(next);
    });
    return () => {
      on = false;
    };
  }, [standing, sub, shows.length]);

  const show = shows[0] ?? null;
  const boss = useMemo(
    () => (model && show && (show.kind === 'won' || show.kind === 'appear') ? bossCeremoniesOf(model, todayIso, (a) => ACCENTS.find((x) => x.name === a)?.label) : null),
    [model, show, todayIso],
  );
  const close = () => setShows((all) => all.slice(1));
  const rankUp = show && show.kind === 'rank' ? rankUpWords(show.ix) : null;
  const colors = t.colors as unknown as Record<string, string>;
  const gem = rankUp ? (rankUp.color === 'gem' ? t.colors.accent : (colors[rankUp.color] ?? t.colors.accent)) : t.colors.accent;

  return (
    <>
      {rankUp ? <Celebration open eyebrow={rankUp.eyebrow} title={rankUp.title} detail={rankUp.detail} gem={gem} onClose={close} /> : null}
      <BossBattle appear={show?.kind === 'appear' ? (boss?.appear ?? null) : null} won={show?.kind === 'won' ? (boss?.won ?? null) : null} onClose={close} />
      <AchievementUnlock
        card={show?.kind === 'achievements' ? unlockedCard(show.ixs) : null}
        onClose={close}
        onSeeAll={() => {
          close();
          router.push('/achievements');
        }}
      />
    </>
  );
}
