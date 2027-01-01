// What the notice about an assistant's changes says (docs/specs/assistant-plans.md, rules 41–42). Pure, so it can be
// tested; AssistantChanges.tsx shows it.

import type { AssistantChange } from '@/frontend/data/planner/assistantChanges';
import { MON3 } from '@/frontend/shared/constants';

const NAMES: Record<string, string> = { claude: 'Claude', chatgpt: 'ChatGPT' };
/** "Claude", "ChatGPT", or "Your assistant" when the connector couldn't tell. */
export const senderName = (source: string) => NAMES[source] ?? 'Your assistant';

/** Who made these changes: one name, or both joined. */
export function sendersOf(list: Pick<AssistantChange, 'source'>[]): string {
  const names = [...new Set(list.map((c) => senderName(c.source)))];
  return names.length > 2 ? 'Your assistants' : names.join(' and ');
}

// The connector's words start with what it did ("Logged Leg Day…"); those read on after the name.
const VERBS = /^(Logged|Moved|Wrote|Changed|Made|Added|Saved|Took) /;

/** The notice for the changes not seen yet (newest first): what one did, or how many there are. */
export function noticeText(fresh: AssistantChange[]): string {
  if (!fresh.length) return '';
  if (fresh.length > 1) return `${sendersOf(fresh)} made ${fresh.length} changes in Moonshot.`;
  const c = fresh[0];
  const who = senderName(c.source);
  return VERBS.test(c.text) ? `${who} ${c.text.charAt(0).toLowerCase()}${c.text.slice(1)}` : `From ${who}: ${c.text}`;
}

/** When a change was made, by the person's own clock: "Today", "Yesterday" or "Tue, Dec 29". */
export function whenText(at: string, now: Date): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  const day = (x: Date) => Math.round(new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime() / 86_400_000);
  const ago = day(now) - day(d);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]}, ${MON3[d.getMonth()]} ${d.getDate()}`;
}
