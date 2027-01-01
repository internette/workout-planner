import { noticeText, senderName, sendersOf, whenText } from './assistantNotice';

// docs/specs/assistant-plans.md, rules 41–42: what the notice and the sheet say.

const change = (text: string, source = 'claude') => ({ id: text, source, action: 'x', text, before: null, at: '2026-12-31T10:00:00Z' });

describe('the notice', () => {
  it('says what one change did, after who made it', () => {
    expect(noticeText([change('Logged Leg Day on Tue, Dec 29: 6 sets as planned, 45 min.')])).toBe('Claude logged Leg Day on Tue, Dec 29: 6 sets as planned, 45 min.');
    expect(noticeText([change('Moved Core from Sat, Jan 2 to Thu, Dec 31.', 'chatgpt')])).toBe('ChatGPT moved Core from Sat, Jan 2 to Thu, Dec 31.');
  });

  it('puts the name first when the words don’t start with what it did', () => {
    expect(noticeText([change('This week is a week later now. Next up: Leg Day on Thu, Jan 7.')])).toBe('From Claude: This week is a week later now. Next up: Leg Day on Thu, Jan 7.');
  });

  it('counts several changes', () => {
    expect(noticeText([change('a'), change('b'), change('c')])).toBe('Claude made 3 changes in Moonshot.');
    expect(noticeText([change('a'), change('b', 'chatgpt')])).toBe('Claude and ChatGPT made 2 changes in Moonshot.');
    expect(noticeText([])).toBe('');
  });

  it('names an assistant it can’t tell as Your assistant', () => {
    expect(senderName('assistant')).toBe('Your assistant');
    expect(sendersOf([{ source: 'claude' }, { source: 'claude' }])).toBe('Claude');
  });
});

describe('when a change was made', () => {
  const now = new Date(2026, 11, 31, 16, 0);
  it('says Today, Yesterday, or the day', () => {
    expect(whenText(new Date(2026, 11, 31, 9, 0).toISOString(), now)).toBe('Today');
    expect(whenText(new Date(2026, 11, 30, 23, 0).toISOString(), now)).toBe('Yesterday');
    expect(whenText(new Date(2026, 11, 29, 8, 0).toISOString(), now)).toBe('Tue, Dec 29');
    expect(whenText('not a time', now)).toBe('');
  });
});
