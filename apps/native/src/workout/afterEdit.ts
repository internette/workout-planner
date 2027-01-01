// The notice the workout page shows once Edit has saved (workout editor spec, rules 36 and 24): "Changes saved." or,
// when it hasn't reached the server yet, "Saved on your phone. It’ll sync when you have signal.". Edit sets it just
// before going back, and the workout page takes it once when it's in front again.

let current: { id: string; text: string } | null = null;

export const setAfterEdit = (id: string, text: string) => {
  current = { id, text };
};

/** The notice for this workout, once: taking it clears it. */
export const takeAfterEdit = (id: string) => {
  if (!current || current.id !== id) return null;
  const text = current.text;
  current = null;
  return text;
};
