/** TURNOVER-HOUR-AND-CARD-2800, the hour: what the turnover window asks when a place passes inside a day, and what a person read on the
 * meters. No screen. */
import { expect, test } from '@playwright/test';
import {
  askOf, changed, emptyDays, following, freshChoice, hasLeft, mayApprove, metersToRead, missingOf, needsReason, problemsOf, readingOf, together, typedOf, type Choice,
} from '../src/customer-card/turnover-logic';
import { demoTurnovers } from '../src/customer-card/turnover-demo';

const TODAY = '2026-12-22';
const choice = (more: Partial<Choice> = {}): Choice => ({ ...freshChoice(TODAY), name: 'דוגמה חדשה', ...more });
const noon: Partial<Choice> = { endsOn: '2026-12-12', endsTime: '14:00', startsOn: '2026-12-12', startsTime: '14:00' };
const typed = [{ medium: 'energy' as const, meter_id: 'm-e412', side: 'closing' as const, value: '84210.5' }];

test('without an hour the request is what it always was', () => {
  const ask = askOf(choice(), 'h-1', false);
  expect(Object.keys(ask).sort()).toEqual(['ends_on', 'holding_id', 'next', 'starts_on']);
});

test('an hour goes with its day, and the second of an hour that came twice is said', () => {
  expect(askOf(choice(noon), 'h-1', false)).toMatchObject({ ends_on: '2026-12-12', ends_time: '14:00', starts_on: '2026-12-12', starts_time: '14:00' });
  expect(askOf(choice(noon), 'h-1', false)).not.toHaveProperty('ends_later');
  expect(askOf(choice({ ...noon, endsLater: true, startsLater: true }), 'h-1', false)).toMatchObject({ ends_later: true, starts_later: true });
  expect(askOf(choice(noon), 'h-1', true), 'who left before keeps the moment the server knows').not.toHaveProperty('ends_time');
  expect(askOf(choice({ ...noon, who: 'none' }), 'h-1', false)).not.toHaveProperty('starts_time');
});

test('the next customer starts in the moment the other one leaves, until somebody says otherwise', () => {
  expect(following({ endsOn: '2026-12-12', endsTime: '14:00', endsLater: false })).toEqual({ startsOn: '2026-12-12', startsTime: '14:00', startsLater: false });
  expect(following({ endsOn: '2026-12-31', endsTime: '', endsLater: false })).toEqual({ startsOn: '2027-01-01', startsTime: '', startsLater: false });
  expect([together(choice(noon)), together(choice()), together(choice({ ...noon, startsTime: '15:00' }))]).toEqual([true, true, false]);
});

test('one day is of both only when an hour divides it', () => {
  expect(problemsOf(choice(noon))).toEqual([]);
  expect(problemsOf(choice({ ...noon, startsTime: '13:59' }))).toEqual(['order']);
  expect(problemsOf(choice({ ...noon, startsTime: '' })), 'from midnight he would be there before the other one left').toEqual(['order']);
  expect(problemsOf(choice({ ...noon, endsTime: '' }))).toEqual(['order']);
  expect(problemsOf(choice({ endsOn: '2026-12-12', endsTime: '00:00', startsOn: '2026-12-12' })), 'he had nothing of that day').toEqual([]);
});

test('the time between the two, with its hours', () => {
  expect(emptyDays(choice(noon))).toBeNull();
  expect(emptyDays(choice({ ...noon, startsTime: '16:30' }))).toEqual({ from: '2026-12-12', to: '2026-12-12', days: 1, from_time: '14:00', to_time: '16:30' });
  expect(emptyDays(choice({ ...noon, startsOn: '2026-12-13', startsTime: '' }))).toEqual({ from: '2026-12-12', to: '2026-12-12', days: 1, from_time: '14:00' });
  expect(emptyDays(choice({ endsOn: '2026-12-11', startsOn: '2026-12-12', startsTime: '08:00' }))).toEqual({ from: '2026-12-12', to: '2026-12-12', days: 1, to_time: '08:00' });
});

test('who left today at an hour has left, and the next one starts then', () => {
  const stay = { running: false, ends_on: TODAY, ends_time: '10:00' };
  expect([hasLeft(stay, TODAY), hasLeft({ ...stay, ends_time: null }, TODAY), hasLeft({ ...stay, running: true }, TODAY)]).toEqual([true, false, false]);
  const c = { ...freshChoice(TODAY, TODAY, null, '10:00'), name: 'דוגמה' };
  expect([c.startsOn, c.startsTime, problemsOf(c)]).toEqual([TODAY, '10:00', []]);
  expect(freshChoice(TODAY, '2026-12-12', null, '10:00')).toMatchObject({ endsTime: '10:00', startsOn: TODAY, startsTime: '' });
});

test('another moment forgets what was read then and which of the two hours was meant', () => {
  const c = choice({ ...noon, endsLater: true, startsLater: true, typed: [...typed, { ...typed[0]!, side: 'opening' }] });
  expect(changed(c, { endsTime: '15:00' })).toMatchObject({ endsLater: false, startsLater: true, typed: [{ side: 'opening' }] });
  expect(changed(c, { startsOn: '2026-12-13' })).toMatchObject({ endsLater: true, startsLater: false, typed: [{ side: 'closing' }] });
  expect(changed(c, { name: 'שם אחר', endsTime: '14:00' }).typed).toHaveLength(2);
});

test('a number is read as people write it', () => {
  expect(['84210.5', ' 84,210.5 ', '1,184', '', '0'].map(readingOf)).toEqual(['84210.5', '84210.5', '1184', '', '0']);
  expect(['12,34', '84210,5', '-3', '1.2345', 'abc', '1e5'].map(readingOf), 'a comma that may be a decimal point is not guessed').toEqual([null, null, null, null, null, null]);
});

test('a meter is asked once, and twice when there is time between the two', async () => {
  const demo = demoTurnovers('preview');
  const one = await demo.preview('c2', askOf(choice(noon), 'h412', false));
  expect(metersToRead(one).map((m) => m.key)).toEqual(['energy/m-e412/closing', 'water/m-w412/closing']);
  expect(metersToRead({ ...one, accounts: [...one.accounts, { ...one.accounts[0]!, id: 'a-2' }] }), 'two accounts on one meter').toHaveLength(2);
  const gap = await demo.preview('c2', askOf(choice({ ...noon, startsTime: '16:00' }), 'h412', false));
  expect(metersToRead(gap).map((m) => m.side)).toEqual(['closing', 'opening', 'closing', 'opening']);
  expect(typedOf(typed, one, [{ medium: 'water', id: 'a-w412' }]), 'the account stays behind, and its meter with it').toEqual([]);
  expect(typedOf(typed, one, [{ medium: 'energy', id: 'a-e412' }])).toEqual(typed);
});

test('a reading that is far off needs a reason, beside the approval of what is missing', async () => {
  const demo = demoTurnovers('preview');
  const near = await demo.preview('c2', askOf(choice({ ...noon, typed }), 'h412', false));
  expect([needsReason(near), mayApprove(near, false)]).toEqual([false, true]);
  const far = await demo.preview('c2', askOf(choice({ ...noon, typed: [{ ...typed[0]!, value: '84300' }] }), 'h412', false));
  expect(missingOf(far).map((m) => [m.key, m.differs])).toEqual([['m-e412', true]]);
  expect([mayApprove(far, true), mayApprove(far, true, '  '), mayApprove(far, false, 'המונה הוחלף'), mayApprove(far, true, 'המונה הוחלף')]).toEqual([false, false, false, true]);
});
