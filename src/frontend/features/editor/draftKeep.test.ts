// Checked against docs/specs/workout-editor.md rule 40: Edit's draft for a workout on the calendar is kept, comes back
// within 12 hours if the app was closed before Save, and isn't kept for a new workout or a saved one.
import { draftToKeep, draftToRestore, KEEP_DRAFT_MS } from './draftKeep';

const editing = {
  screen: 'edit',
  creating: false,
  editTemplate: null,
  editId: 's1',
  editKey: '11-31',
  fields: { 's1|Lat Pulldown': { weight: '75 lb' } },
  month: 'December',
  day: 31,
  pendingNav: 'arsenal',
};
const place = (id: string) => (id === 's1' ? { month: 'December', yOff: 0, day: 31 } : null);

describe('draftToKeep', () => {
  it('keeps the changes of a workout on the calendar, without what only matters this moment', () => {
    const kept = draftToKeep(editing, 1000)!;
    expect(kept).toMatchObject({ entryId: 's1', at: 1000, editKey: '11-31' });
    expect(kept.overlays.fields).toEqual(editing.fields);
    expect(kept.overlays).not.toHaveProperty('pendingNav');
  });

  it('keeps nothing with no changes, on a new workout, on a saved workout, or away from Edit', () => {
    expect(draftToKeep({ ...editing, fields: null }, 0)).toBeNull();
    expect(draftToKeep({ ...editing, creating: true }, 0)).toBeNull();
    expect(draftToKeep({ ...editing, editTemplate: 'w1' }, 0)).toBeNull();
    expect(draftToKeep({ ...editing, screen: 'detail' }, 0)).toBeNull();
  });
});

describe('draftToRestore', () => {
  const kept = draftToKeep(editing, 1000);

  it('opens Edit again on the workout, with the changes, behind its own page', () => {
    const back = draftToRestore(kept, 1000 + 60_000, place)!;
    expect(back.detail).toMatchObject({ screen: 'detail', entryId: 's1', day: 31 });
    expect(back.edit).toMatchObject({ screen: 'edit', editing: true, editId: 's1', editKey: '11-31', fields: editing.fields });
  });

  it('starts fresh after 12 hours, when the workout is gone, or when nothing readable was kept', () => {
    expect(draftToRestore(kept, 1000 + KEEP_DRAFT_MS + 1, place)).toBeNull();
    expect(draftToRestore({ ...kept, entryId: 'gone' }, 2000, place)).toBeNull();
    expect(draftToRestore('junk', 2000, place)).toBeNull();
    expect(draftToRestore(null, 2000, place)).toBeNull();
  });
});
