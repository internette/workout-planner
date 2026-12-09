import { splitSide } from '@/frontend/shared/sides';

/** The id of the exercise with this name (either side of a Left/Right pair), for opening its page: the Spellbook's
 * own first, then the built-ins, then one only in a workout. Null when there's none. */
export function exerciseIdByName(
  model: { library: { id?: string; name: string }[]; builtins: { id?: string; name: string }[] },
  EX: Record<string, { id?: string; name: string }[] | undefined>,
  name: string,
): string | null {
  const key = splitSide(name).base.trim().toLowerCase();
  const same = (e: { name: string }) => e.name.trim().toLowerCase() === key;
  const hit =
    model.library.find(same) ||
    model.builtins.find(same) ||
    Object.keys(EX)
      .map((w) => (EX[w] || []).find(same))
      .find(Boolean);
  return hit && hit.id ? hit.id : null;
}
