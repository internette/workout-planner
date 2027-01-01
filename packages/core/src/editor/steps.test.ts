import { stepRestText, stepSetsText } from './steps';

// docs/specs/workout-editor.md, rule 9: the − and + in an exercise's sheet.
describe("the − and + in an exercise's sheet in Edit", () => {
  it('moves sets by one, never under one', () => {
    expect(stepSetsText('3 × 8', 'sets', 1)).toBe('4 × 8');
    expect(stepSetsText('1 × 8', 'sets', -1)).toBe('1 × 8');
  });
  it('moves reps by one, never under one', () => {
    expect(stepSetsText('3 × 8', 'reps', 1)).toBe('3 × 9');
    expect(stepSetsText('3 × 1', 'reps', -1)).toBe('3 × 1');
  });
  it("moves a timed set's time by 5 seconds, never under 5", () => {
    expect(stepSetsText('3 × 45 sec', 'time', 1)).toBe('3 × 50 sec');
    expect(stepSetsText('3 × 5 sec', 'time', -1)).toBe('3 × 5 sec');
    expect(stepSetsText('3 × 45 sec', 'sets', -1)).toBe('2 × 45 sec');
  });
  it('moves rest by 15 seconds, never below nothing', () => {
    expect(stepRestText('90 sec', 1)).toBe('105 sec');
    expect(stepRestText('10 sec', -1)).toBe('0 sec');
    expect(stepRestText('', 1)).toBe('15 sec');
  });
});
