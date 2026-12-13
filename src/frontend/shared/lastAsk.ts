import { plural } from '@/frontend/shared/helpers';
import type { LastOffer } from './lastNumbers';

/** How many lifts the question lists before "Show N more". */
export const LAST_SHOWN = 3;

/**
 * "Pick up where you left off?" as a screen shows it: the lifts that were different last time (the first few, until
 * "Show more"), with "Use my last numbers" and "Keep the plan's". Closing it adds nothing: the workout or program can be picked again.
 */
export const lastAskVals = (
  offers: LastOffer[],
  o: {
    program: boolean;
    more: boolean;
    showMore: () => void;
    use: () => void;
    keep: () => void;
    close: () => void;
    busy: boolean;
  },
) => {
  const hidden = o.more ? 0 : Math.max(0, offers.length - LAST_SHOWN);
  return {
    title: 'Pick up where you left off?',
    note: o.program
      ? plural(offers.length, 'lift') +
        ' in this program ' +
        (offers.length === 1 ? 'was' : 'were') +
        ' different last time. Start from what you did?'
      : 'Last time you did ' +
        (offers.length === 1 ? 'this one' : 'these') +
        ' a little differently. Start from what you did?',
    rows: offers.slice(0, offers.length - hidden).map((x) => ({
      name: x.name,
      plan: 'Plan ' + x.plan,
      last: 'Last time ' + x.last,
    })),
    moreLabel: hidden ? 'Show ' + hidden + ' more' : '',
    showMore: o.showMore,
    use: o.use,
    keep: o.keep,
    close: o.close,
    busy: o.busy,
    busyLabel: o.program ? 'Starting…' : 'Adding…',
  };
};

export type LastAskVals = ReturnType<typeof lastAskVals>;
