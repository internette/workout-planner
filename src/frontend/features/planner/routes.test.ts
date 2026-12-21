import { COACH_PATH, NUMBERS_PATH, TAB_PATHS, pathForScreen, screenForPath } from './routes';

// docs/specs/progress.md (Where you find it) and coach.md: the Coach page folded into Progress, and its old address
// opens Progress.

describe('screenForPath', () => {
  it('opens Progress at its own address', () => {
    expect(screenForPath(TAB_PATHS.progress)).toBe('summary');
  });

  it('opens Progress at the old Coach page address', () => {
    expect(screenForPath(COACH_PATH)).toBe('summary');
  });
});

describe('The numbers (progress spec, How it works)', () => {
  it('has its own address under Progress, which opens it again', () => {
    expect(pathForScreen('numbers')).toBe('/progress/numbers');
    expect(screenForPath(NUMBERS_PATH)).toBe('numbers');
  });
});
