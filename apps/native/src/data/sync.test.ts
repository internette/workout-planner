import { REFUSED, SyncQueue, type Senders } from './sync';

// docs/specs/getting-in.md rules 15–21 and phone-app.md rule 26: saves kept on the phone with no signal, sent in
// order when it's back, never twice over.

const offline = () => Promise.reject(new Error('Network request failed'));

function setup(over: Partial<Senders> = {}) {
  const sent: string[] = [];
  const kept: any[] = [];
  const refused: string[] = [];
  const send: Senders = {
    ticks: async (id) => void sent.push('ticks ' + id),
    swap: async (id) => void sent.push('swap ' + id),
    patch: async (id) => void sent.push('patch ' + id),
    template: async (id) => void sent.push('template ' + id),
    rideDone: async (id) => void sent.push('rideDone ' + id),
    finish: async (id) => void sent.push('finish ' + id),
    diary: async (id) => void sent.push('diary ' + id),
    planSpread: async () => ({ e9: { Row: { weight: '45 lb' } } }),
    applySpread: async (s) => void sent.push('spread ' + JSON.stringify(s.targets)),
    ...over,
  };
  const q = new SyncQueue(send, { keep: (k) => kept.push(k), changed: () => {}, refused: (m) => refused.push(m), signedOut: () => false });
  return { q, sent, kept, refused, send };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('sends a save straight away when it can', async () => {
  const { q, sent } = setup();
  expect(await q.saveTicks('a', { names: ['Row'], completed: false })).toBe('saved');
  expect(sent).toEqual(['ticks a']);
  expect(q.count).toBe(0);
});

it('keeps a save that can’t get through, shows it waiting, and keeps it on the phone', async () => {
  const { q, kept } = setup({ ticks: offline, finish: offline });
  expect(await q.saveTicks('a', { names: ['Row'], completed: false })).toBe('kept');
  expect(await q.queue('a', { finish: { ride: false, minutes: 40 } })).toBe('kept');
  expect(q.count).toBe(2);
  expect(q.offline).toBe(true);
  expect(kept[kept.length - 1].waiting.a.finish.minutes).toBe(40);
});

it('sends what waited in order once the connection is back, then says Saved', async () => {
  let up = false;
  const s = setup();
  const { q, sent } = setup({
    ticks: (id, t) => (up ? s.send.ticks(id, t).then(() => void sent.push('ticks ' + id)) : offline()),
    finish: (id, f) => (up ? Promise.resolve(void sent.push('finish ' + id)) : offline()),
  });
  await q.saveTicks('a', { names: ['Row'], completed: true });
  await q.queue('a', { finish: { ride: false, minutes: 40 } });
  up = true;
  await q.flush();
  expect(sent).toEqual(['ticks a', 'finish a']);
  expect(q.count).toBe(0);
  expect(q.justSaved()).toBe(true);
});

it('tries again on its own after 5 seconds', async () => {
  let up = false;
  const { q, sent } = setup({ ticks: (id) => (up ? Promise.resolve(void sent.push('ticks ' + id)) : offline()) });
  await q.saveTicks('a', { names: [], completed: false });
  up = true;
  await jest.advanceTimersByTimeAsync(5000);
  expect(sent).toEqual(['ticks a']);
});

it('a save the database refuses stops waiting and says so', async () => {
  const { q, refused } = setup({ diary: () => Promise.reject(new Error('permission denied')) });
  expect(await q.queue('a', { diary: { mood: null, rpe: 3, note: '' } })).toBe('refused');
  expect(refused).toEqual([REFUSED]);
  expect(q.count).toBe(0);
});

it('later workouts: works out the numbers once and keeps them, so sending again never moves them twice', async () => {
  let calls = 0;
  let up = true;
  const { q, sent } = setup({
    planSpread: async () => (calls++, { e9: { Row: { weight: '45 lb' } } }),
    applySpread: (s) => (up ? Promise.resolve(void sent.push('spread ' + JSON.stringify(s.targets))) : offline()),
  });
  up = false;
  await q.queue('a', { spread: [{ runId: 'r', entryId: 'a', todayIso: '2027-01-01', sets: [] }] });
  expect(q.waiting.a.spread![0].targets).toEqual({ e9: { Row: { weight: '45 lb' } } });
  up = true;
  await q.flush();
  expect(calls).toBe(1);
  expect(sent).toEqual(['spread {"e9":{"Row":{"weight":"45 lb"}}}']);
});

it('picks up what was kept when the app opens again', async () => {
  const { q, sent } = setup();
  q.restore({ unsaved: { a: { names: ['Row'], completed: false } }, waiting: { a: { diary: { mood: 'Strong', rpe: 4, note: '' } } } });
  await q.flush();
  expect(sent).toEqual(['ticks a', 'diary a']);
});

// docs/specs/workout-editor.md rules 35–38 and phone-app.md rule 44: Edit's Save on a weak signal.
const edit = { entryId: 'a', workoutId: 'w', exercises: { update: [], removeIds: [], add: [] }, repeatDates: [] };
const row = { name: 'Row', sets: '3 × 10', weight: '40 lb', rest: '90 sec', i: '', areas: [] };

it('Edit: sends the list, then the session’s own columns, then the workout, then later workouts, counting the edit once', async () => {
  let up = false;
  const { q, sent } = setup({
    swap: (id) => (up ? Promise.resolve(void sent.push('swap ' + id)) : offline()),
    patch: (id) => (up ? Promise.resolve(void sent.push('patch ' + id)) : offline()),
    template: (id) => (up ? Promise.resolve(void sent.push('template ' + id)) : offline()),
  });
  expect(
    await q.queue('a', {
      swap: [row],
      patch: { workout: { name: 'Pull' }, entry: {} },
      template: { edit, todayIso: '2027-01-01', list: [row], workout: {} },
      spread: [{ runId: 'r', entryId: 'a', todayIso: '2027-01-01', weights: [{ name: 'Row', weight: '45 lb', from: '40 lb' }] }],
    }),
  ).toBe('kept');
  expect(q.count).toBe(2);
  expect(q.hasWaitingList('a')).toBe(true);
  up = true;
  await q.flush();
  expect(sent).toEqual(['swap a', 'patch a', 'template a', 'spread {"e9":{"Row":{"weight":"45 lb"}}}']);
  expect(q.count).toBe(0);
  expect(q.hasWaitingList('a')).toBe(false);
});

it('Edit: a newer change to the same session adds its columns to one still waiting (last change wins)', async () => {
  const { q, kept } = setup({ patch: offline });
  await q.queue('a', { patch: { workout: { name: 'Pull' }, entry: { scheduled_date: '2027-01-04' } } });
  await q.queue('a', { patch: { workout: { notes: 'Slow' }, entry: { scheduled_date: '2027-01-05' } } });
  expect(q.count).toBe(1);
  expect(kept[kept.length - 1].waiting.a.patch).toEqual({ workout: { name: 'Pull', notes: 'Slow' }, entry: { scheduled_date: '2027-01-05' } });
});

it('sends a ride marked done from its entry before the entry itself (chronicle spec, rule 4)', async () => {
  let up = false;
  const { q, sent } = setup({
    rideDone: (id) => (up ? Promise.resolve(void sent.push('rideDone ' + id)) : offline()),
    diary: (id) => (up ? Promise.resolve(void sent.push('diary ' + id)) : offline()),
  });
  expect(await q.queue('r', { rideDone: true, diary: { mood: null, rpe: 6, note: '' } })).toBe('kept');
  expect(q.count).toBe(2);
  up = true;
  await q.flush();
  expect(sent).toEqual(['rideDone r', 'diary r']);
  expect(q.count).toBe(0);
});
