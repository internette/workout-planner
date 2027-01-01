// What the phone sends for the plan card from Claude or ChatGPT (assistant-plans spec, rules 3–9): look for the newest
// draft, add one to the calendar, keep a program, mark a change as made, or let one go. Anything else is turned away before it reaches the database.

const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;

export type PlanDraftAsk = { do: 'latest' } | { do: 'add'; id: string } | { do: 'discard'; id: string } | { do: 'keep'; id: string } | { do: 'applied'; id: string };

export function readPlanDraft(b: any): PlanDraftAsk | null {
  if (!b || typeof b.do !== 'string') return null;
  if (b.do === 'latest') return { do: 'latest' };
  if ((b.do === 'add' || b.do === 'discard' || b.do === 'keep' || b.do === 'applied') && isId(b.id)) return { do: b.do, id: b.id };
  return null;
}
