// What the phone sends for the notice of an assistant's changes (assistant-plans spec, rules 38–44): the week's
// changes, putting some away, or undoing one. Anything else is turned away before it reaches the database.

const isIso = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;

export type AssistantChangesAsk = { do: 'list'; todayIso: string } | { do: 'seen'; ids: string[] } | { do: 'undo'; id: string; todayIso: string };

export function readAssistantChanges(b: any): AssistantChangesAsk | null {
  if (!b || typeof b.do !== 'string') return null;
  if (b.do === 'list') return isIso(b.todayIso) ? { do: 'list', todayIso: b.todayIso } : null;
  if (b.do === 'seen') return Array.isArray(b.ids) && b.ids.length > 0 && b.ids.length <= 40 && b.ids.every(isId) ? { do: 'seen', ids: [...new Set<string>(b.ids)] } : null;
  if (b.do === 'undo') return isId(b.id) && isIso(b.todayIso) ? { do: 'undo', id: b.id, todayIso: b.todayIso } : null;
  return null;
}
