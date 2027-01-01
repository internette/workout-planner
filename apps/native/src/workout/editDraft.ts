import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { idOf } from '@moonshot/core/helpers';
import { phoneDraftBack, type PhoneDraft } from '@moonshot/core/editor/keepDraft';
import type { Model } from '@moonshot/core/types';
import { keptName } from '../data/kept';
import { forget, keep, readKept } from '../data/store';

// Edit's draft, kept on the phone as it's made (workout editor spec, rule 40; phone-app spec, rule 44): if Android
// closes the app before Save, opening it again within 12 hours goes back to Edit for that workout with the changes.
// The file is per account (and forgotten on signing out, with the rest of what's kept). Edit writes it as the draft
// changes and forgets it once saved, discarded or left; the Day view looks for it once, when the app opens.

const nameOf = (sub: string) => keptName(sub, 'editDraft');

export const keepDraft = (sub: string, d: PhoneDraft) => keep(nameOf(sub), d);
export const forgetDraft = (sub: string) => forget(nameOf(sub));

// The draft found when the app opened, waiting for Edit to pick it up.
let waiting: PhoneDraft | null = null;
/** The draft for this workout, once: taking it clears it. */
export const takeDraft = (entryId: string) => {
  if (!waiting || waiting.entryId !== entryId) return null;
  const d = waiting;
  waiting = null;
  return d;
};

let looked = false;

/** Once per app opening, when the plan is there: a kept draft still worth having opens its workout, then Edit on top
 * (so Back goes to the workout). One too old, or for a session that's gone, is forgotten. */
export function useDraftBack(sub: string, model: Model | null) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  useEffect(() => {
    if (looked || !sub || !model) return;
    looked = true;
    readKept(nameOf(sub)).then((kept) => {
      if (!kept) return;
      const d = phoneDraftBack(kept, Date.now(), (id) => model.entries.some((e) => idOf(e.av) === id));
      if (!d) return forgetDraft(sub);
      waiting = d;
      routerRef.current.push({ pathname: '/workout/[id]', params: { id: d.entryId } });
      routerRef.current.push({ pathname: '/edit/[id]', params: { id: d.entryId } });
    });
  }, [sub, model]);
}
