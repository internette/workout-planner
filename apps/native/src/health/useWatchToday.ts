import { useEffect, useState } from 'react';
import type { WatchWorkout } from '@moonshot/core/health/watch';
import { useSettings } from '../data/settings';
import { watchWorkouts } from './healthConnect';

/** The watch's workouts so far today, read from Health Connect while it's connected (phone-app spec, rules 69–70). */
export function useWatchToday(todayIso: string, on: boolean): WatchWorkout[] {
  const { healthOn } = useSettings();
  const [workouts, setWorkouts] = useState<WatchWorkout[]>([]);
  useEffect(() => {
    if (!healthOn || !on) return;
    let gone = false;
    void watchWorkouts(new Date(todayIso + 'T00:00:00').getTime(), Date.now()).then((ws) => {
      if (!gone) setWorkouts(ws);
    });
    return () => {
      gone = true;
    };
  }, [healthOn, on, todayIso]);
  return healthOn && on ? workouts : [];
}
