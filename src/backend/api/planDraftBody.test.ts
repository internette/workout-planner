import { readPlanDraft } from './planDraftBody';

describe('what the phone sends for the plan card', () => {
  it('takes a look, an add or a let-go with the draft’s id', () => {
    expect(readPlanDraft({ do: 'latest' })).toEqual({ do: 'latest' });
    expect(readPlanDraft({ do: 'add', id: 'abc' })).toEqual({ do: 'add', id: 'abc' });
    expect(readPlanDraft({ do: 'discard', id: 'abc', extra: 1 })).toEqual({ do: 'discard', id: 'abc' });
    expect(readPlanDraft({ do: 'keep', id: 'abc' })).toEqual({ do: 'keep', id: 'abc' });
    expect(readPlanDraft({ do: 'applied', id: 'abc' })).toEqual({ do: 'applied', id: 'abc' });
  });

  it('turns anything else away', () => {
    expect(readPlanDraft(null)).toBeNull();
    expect(readPlanDraft({ do: 'add' })).toBeNull();
    expect(readPlanDraft({ do: 'add', id: '' })).toBeNull();
    expect(readPlanDraft({ do: 'add', id: 'x'.repeat(65) })).toBeNull();
    expect(readPlanDraft({ do: 'delete', id: 'abc' })).toBeNull();
  });
});
