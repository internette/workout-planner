import { stepWeight, weightStep } from './weightSteps';

// docs/specs/live-workout.md rule 9 (and workout-editor.md, Go heavier): steps are 5 lb, or 10 lb on a machine or
// cable; never below nothing.

describe('weightStep', () => {
  it('is 10 lb on a machine or cable', () => {
    expect(weightStep({ equipment: ['Leg press'] })).toBe(10);
    expect(weightStep({ equipment: ['Cable machine'] })).toBe(10);
    expect(weightStep({ equipment: ['Lat pulldown / row'] })).toBe(10);
  });

  it('is 5 lb for free weights and unknown equipment', () => {
    expect(weightStep({ equipment: ['Dumbbells'] })).toBe(5);
    expect(weightStep({ equipment: null })).toBe(5);
    expect(weightStep({})).toBe(5);
  });
});

describe('stepWeight', () => {
  it('goes up and down a step', () => {
    expect(stepWeight('95', 1, 5)).toBe('100');
    expect(stepWeight('100', -1, 10)).toBe('90');
  });

  it('starts from nothing', () => {
    expect(stepWeight('', 1, 5)).toBe('5');
  });

  it('never goes below nothing, which is no weight', () => {
    expect(stepWeight('5', -1, 5)).toBe('');
    expect(stepWeight('3', -1, 5)).toBe('');
    expect(stepWeight('', -1, 5)).toBe('');
  });

  it('keeps half pounds', () => {
    expect(stepWeight('22.5', 1, 5)).toBe('27.5');
  });
});
