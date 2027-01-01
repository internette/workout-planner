import { readAssistantChanges } from './assistantChangesBody';

describe('what the phone sends for the notice of an assistant’s changes', () => {
  it('takes the week’s list, putting changes away, and one undo', () => {
    expect(readAssistantChanges({ do: 'list', todayIso: '2027-01-01' })).toEqual({ do: 'list', todayIso: '2027-01-01' });
    expect(readAssistantChanges({ do: 'seen', ids: ['a', 'b', 'a'] })).toEqual({ do: 'seen', ids: ['a', 'b'] });
    expect(readAssistantChanges({ do: 'undo', id: 'a', todayIso: '2027-01-01' })).toEqual({ do: 'undo', id: 'a', todayIso: '2027-01-01' });
  });

  it('turns anything else away', () => {
    expect(readAssistantChanges({ do: 'list' })).toBeNull();
    expect(readAssistantChanges({ do: 'seen', ids: [] })).toBeNull();
    expect(readAssistantChanges({ do: 'seen', ids: Array(41).fill('a') })).toBeNull();
    expect(readAssistantChanges({ do: 'undo', id: 'a' })).toBeNull();
    expect(readAssistantChanges({ do: 'delete', id: 'a', todayIso: '2027-01-01' })).toBeNull();
  });
});
