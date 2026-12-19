// docs/specs/progress.md, Readiness, rule 22 and the table of built-in skills.
import { SKILLS, skillById } from './skills';

describe('the built-in skills (rule 22)', () => {
  it('are Pull-up, Push-up, Front splits and Handstand', () => {
    expect(SKILLS.map((s) => s.name)).toEqual(['Pull-up', 'Push-up', 'Front splits', 'Handstand']);
  });
  it('climb to a pull-up through dead hangs, scapular pull-ups, slow lowers and assisted pull-ups', () => {
    expect(skillById('pullup')!.steps.map((s) => s.name)).toEqual(['Dead hang', 'Scapular pull-ups', 'Slow lowers', 'Assisted pull-ups', 'Pull-up']);
  });
  it('give every step but the last a time on the step, and the last none', () => {
    SKILLS.forEach((sk) => {
      sk.steps.forEach((st, i) => {
        const hasTime = st.signs.some((s) => s.kind === 'time');
        expect(hasTime).toBe(i < sk.steps.length - 1);
      });
    });
  });
  it('give each sign of a step its own id', () => {
    SKILLS.forEach((sk) => sk.steps.forEach((st) => expect(new Set(st.signs.map((s) => s.id)).size).toBe(st.signs.length)));
  });
  it('work each step at a lighter dose than its sign to move on', () => {
    SKILLS.forEach((sk) =>
      sk.steps.forEach((st) =>
        st.signs.forEach((s) => {
          if (s.kind !== 'did') return;
          const w = st.work.find((d) => d.exercise === s.exercise);
          if (!w || st === sk.steps[sk.steps.length - 1]) return;
          expect((w.reps ?? 0) + (w.seconds ?? 0)).toBeLessThan((s.reps ?? 0) + (s.seconds ?? 0));
        }),
      ),
    );
  });
  it('take two to three weeks on a step', () => {
    SKILLS.forEach((sk) => sk.steps.forEach((st) => st.signs.forEach((s) => s.kind === 'time' && expect([2, 3]).toContain(s.weeks))));
  });
});

describe('front splits quick checks', () => {
  it('are in inches, like the rest of the app: 4 in, then on the floor', () => {
    const checks = skillById('splits')!.steps.flatMap((st) => st.signs.filter((x) => x.kind === 'check')) as { unit?: string; target: number }[];
    expect(checks.map((c) => [c.unit, c.target])).toEqual([['in', 4], ['in', 0]]);
  });
});
