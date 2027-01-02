import type { HostInstance } from 'react-native';
import type { TourTarget } from '@moonshot/core/tour/stops';

// What each tour stop lights up (phone-app spec, rule 56): the Calendar's switch, its Add workout or Plan your first
// workout, Start a program and four tabs each hand over their view here while they're on screen.

const spots = new Map<TourTarget, HostInstance>();

/** A ref for the thing a stop lights up: `ref={spotRef('views')}`. */
export const spotRef = (target: TourTarget) => {
  let mine: HostInstance | null = null;
  return (node: HostInstance | null) => {
    if (node) spots.set(target, (mine = node));
    else if (mine && spots.get(target) === mine) spots.delete(target);
  };
};

/** Whether a stop's thing is on screen now. */
export const hasSpot = (target: TourTarget) => spots.has(target);

export type SpotRect = { x: number; y: number; width: number; height: number };

/** Where a stop's thing is, in the window, or null when it isn't there. */
export const measureSpot = (target: TourTarget) =>
  new Promise<SpotRect | null>((resolve) => {
    const node = spots.get(target);
    if (!node) return resolve(null);
    node.measureInWindow((x, y, width, height) => resolve(width || height ? { x, y, width, height } : null));
  });
