import { HOME_OF, homeLabel } from './constants';

// Back from a page opened from a link (nothing before it) goes to its section's own page, and says which.
// docs/specs/progress.md, Where you find it: The numbers' Back returns to Progress.
describe('Back with nothing before it', () => {
  it('goes from The numbers to Progress, and says so', () => {
    expect(HOME_OF.numbers).toBe('summary');
    expect(homeLabel('numbers')).toBe('Progress');
  });
  it('names the other sections, and the calendar otherwise', () => {
    expect(homeLabel('template')).toBe('Spellbook');
    expect(homeLabel('diary')).toBe('Chronicle');
    expect(homeLabel('settings')).toBe('Profile');
    expect(homeLabel('detail')).toBe('Calendar');
  });
});
