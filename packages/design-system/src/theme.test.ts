import { chromeColor } from './theme';
import { paletteFor } from './colors/themes';

// Getting in spec, Installing 13: the phone's bars are the page color, or the tab bar's color while it shows.
describe("the phone's bar color", () => {
  it('is the page color by default, in every look', () => {
    expect(chromeColor('light', 'pink', 'page')).toBe(paletteFor('light', 'pink').canvas);
    expect(chromeColor('dark', 'teal', 'page')).toBe(paletteFor('dark', 'teal').canvas);
  });

  it("is the tab bar's color while the tab bar shows: white in light", () => {
    expect(chromeColor('light', 'pink', 'tab-bar').toUpperCase()).toBe('#FFFFFF');
    expect(chromeColor('light', 'gold', 'tab-bar').toUpperCase()).toBe('#FFFFFF');
  });

  it("is the card color in dark, which each dark theme sets", () => {
    expect(chromeColor('dark', 'pink', 'tab-bar')).toBe(paletteFor('dark', 'pink').surface);
    expect(chromeColor('dark', 'periwinkle', 'tab-bar')).toBe(paletteFor('dark', 'periwinkle').surface);
    expect(chromeColor('dark', 'pink', 'tab-bar')).not.toBe(chromeColor('dark', 'pink', 'page'));
  });
});
