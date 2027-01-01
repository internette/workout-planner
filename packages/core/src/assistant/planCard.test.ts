import type { PlanDraft, PlanWorkout } from '../planDraft';
import { addedNotice, askUrl, cardTitle, changeWith, draftKind, planMeta, planTag, planWeeks, reviewLine, senderName } from './planCard';

const lift = (date: string, name = 'Legs', more: Partial<PlanWorkout> = {}): PlanWorkout => ({
  date,
  name,
  kind: 'lift',
  exercises: [
    { name: 'Squat', sets: 3, reps: 8 },
    { name: 'Lunge', sets: 3, reps: 10 },
  ],
  ...more,
});
const draft = (more: Partial<PlanDraft> = {}, workouts: PlanWorkout[] = [lift('2026-12-21'), lift('2026-12-23', 'Pull'), lift('2026-12-28')]): PlanDraft => ({
  id: 'd1',
  source: 'claude',
  title: 'Ski prep',
  summary: null,
  plan: { workouts },
  created_at: '2026-12-20T10:00:00Z',
  ...more,
});

describe('the plan card from an assistant', () => {
  it('says who sent what', () => {
    expect(cardTitle(draft())).toBe('Claude sent you a new program');
    expect(cardTitle(draft({ source: 'assistant' }))).toBe('Your assistant sent you a new program');
    expect(cardTitle(draft({ plan: { workouts: [], change: { kind: 'heavier', workout: null, exercise: 'Squat', text: '' } } }))).toBe('Claude suggested a change');
    expect(senderName('chatgpt')).toBe('ChatGPT');
  });

  it('sends changes back to whoever sent it, or the first assistant on offer', () => {
    expect(changeWith({ source: 'chatgpt' }, ['claude', 'chatgpt'])).toBe('chatgpt');
    expect(changeWith({ source: 'chatgpt' }, ['claude'])).toBe('claude');
    expect(changeWith({ source: 'assistant' }, ['chatgpt'])).toBe('chatgpt');
    expect(askUrl(draft(), ['claude'])).toBe('https://claude.ai/new?q=' + encodeURIComponent('In Moonshot, change my plan “Ski prep”: '));
  });

  it('lists the plan by week, Sunday to Saturday', () => {
    const weeks = planWeeks(draft().plan.workouts);
    expect(weeks.map((w) => [w.label, w.list.length])).toEqual([
      ['Week 1 · from Sun, Dec 20', 2],
      ['Week 2 · from Sun, Dec 27', 1],
    ]);
  });

  it('describes each workout and the plan', () => {
    expect(planMeta(lift('2026-12-21', 'Legs', { minutes: 45 }))).toBe('2 exercises · ~45 min');
    expect(planMeta({ date: '2026-12-21', name: 'Easy run', kind: 'run', minutes: 30, ride: { miles: 3, zone: 'Endurance' } })).toBe('Run/Walk · 30 min · 3 mi · Endurance');
    expect(planTag(lift('2026-12-21', 'Hips', { stretch: true }))).toBe('Stretch');
    expect(reviewLine(draft())).toBe('3 workouts, Mon, Dec 21 to Mon, Dec 28. Nothing is on your calendar until you add it.');
    expect(addedNotice(draft().plan.workouts)).toBe('Your new program is on the calendar: 3 workouts, starting Mon, Dec 21.');
  });

  it('tells a plan of workouts from a program or a change', () => {
    expect(draftKind(draft())).toBe('plan');
    expect(draftKind(draft({ plan: { workouts: [], change: { kind: 'heavier', workout: null, exercise: 'Squat', text: '' } } }))).toBe('change');
    expect(draftKind(draft({ plan: { workouts: [], program: { name: 'Ski' } as never } }))).toBe('program');
    expect(draftKind(draft({}, []))).toBe('empty');
  });
});
