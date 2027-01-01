import { readScanAnswer, SCAN_FAILED } from './scanWords';

// coach spec (From a photo) and live-workout spec rule 32: the coach's answer, or plain words for what went wrong.

const scan = { equipment: ['Cable machine'], what: 'A cable machine', exercises: [] };

it('an answer with the equipment gives it, with the requests left', () => {
  expect(readScanAnswer({ state: 'ok', left: 4, scan }, 'search the Spellbook')).toEqual({ scan, problem: '', left: 4 });
});

it('a blurry photo offers what to do instead', () => {
  expect(readScanAnswer({ state: 'unclear', left: 5 }, 'search the Spellbook').problem).toBe('Couldn’t tell what this is. Try a closer photo, or search the Spellbook.');
});

it('no requests left says so', () => {
  expect(readScanAnswer({ state: 'limit', left: 0 }, 'search the Spellbook')).toEqual({
    scan: null,
    problem: 'That’s all your coach requests for today. You can search the Spellbook instead.',
    left: 0,
  });
});

it('no answer, or one it doesn’t know, is a lost connection', () => {
  expect(readScanAnswer(null, '').problem).toBe(SCAN_FAILED);
  expect(readScanAnswer({ state: 'error' }, '').problem).toBe(SCAN_FAILED);
});
