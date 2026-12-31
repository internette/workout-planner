// docs/specs/assistant-plans.md, "Saving as the person" (rule 23): the app's data layer uses the page's own Supabase
// client, unless the server has put another one in scope for the work under way.

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
const { supabase, setClientScope } = require('./supabase');

describe('the data layer’s client', () => {
  it('is the page’s own when nothing is in scope', () => {
    expect(typeof supabase.from).toBe('function');
    expect(supabase.from('workouts')).toBeTruthy();
  });

  it('is the one in scope while there is one, and the page’s own again after', () => {
    const calls: string[] = [];
    const other = { from: (t: string) => (calls.push(t), 'other') };
    let current: unknown = other;
    setClientScope({ getStore: () => current as any });
    expect(supabase.from('plan_entries')).toBe('other');
    current = undefined;
    expect(supabase.from('plan_entries')).not.toBe('other');
    expect(calls).toEqual(['plan_entries']);
  });
});
