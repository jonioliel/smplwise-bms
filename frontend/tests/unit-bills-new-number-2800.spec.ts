import { expect, test } from '@playwright/test';
import { askedToConfirm, askedToWithdraw, changedWords, numberWords } from '../src/customer-card/new-number-words';
import { newNumber as n, SAID } from './helpers/new-number-data';

// RESIDENT-BILLS-PHONE-OK-2800: what the office reads about the bills of the days before a new number - plain logic, no DOM.
const plain = (s: string) => s.replace(/[\u2066-\u2069]/g, '');
const NOW = Date.parse('2026-12-23T10:00:00Z');

test('each state has its words, one bill and many', () => {
  const said = (over: Parameters<typeof n>[0]) => numberWords(n(over))!.text;
  expect(said({})).toBe('2 חשבונות מחכים לאישור שזה אותו דייר');
  expect(said({ rule: 'after_week', opens_on: '2026-12-08T08:00:00Z' })).toBe('2 חשבונות ייפתחו ב־08.12.2026');
  expect(said({ state: 'withdrawn', said_by: 'מנהל לדוגמה' })).toBe('2 חשבונות סגורים, האישור הוסר');
  expect(said({ state: 'withdrawn' }), 'a restored backup brought the number: nobody took anything back').toBe('2 חשבונות סגורים עד שיאושר שזה אותו דייר');
  expect(said(SAID)).toBe('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  expect(said({ state: 'open', rule: 'after_week' })).toBe('2 חשבונות נפתחו לבד, שבוע אחרי ההחלפה');
  const one = { bills: { count: 1, first: '2026-10-01', last: '2026-10-31' } };
  for (const over of [{}, { opens_on: '2026-12-08T08:00:00Z' }, { state: 'withdrawn' }, { state: 'withdrawn', said_by: 'מנהל לדוגמה' }, SAID, { state: 'open' }] as const) expect(said({ ...over, ...one })).toMatch(/חשבון אחד/);
});

test('no number was replaced, or no bill is of the days before it: nothing is said', () => {
  expect(numberWords(n({ state: 'none' }))).toBeNull();
  expect(numberWords(n({ bills: { count: 0, first: null, last: null } }))).toBeNull();
});

test('why he may not say it is said in words, and who said it', () => {
  const more = (over: Parameters<typeof n>[0]) => plain(numberWords(n(over))!.more);
  expect(more({})).toBe('');
  expect(more({ may_confirm: false, why_not: 'wrote_the_number' })).toBe('המספר נכתב על ידך, ולכן מנהל אחר מאשר.');
  expect(more({ may_confirm: false, why_not: 'writer_unknown' })).toBe('לא ידוע מי כתב את המספר, ולכן אי אפשר לאשר.');
  expect(more(SAID)).toBe('מנהל לדוגמה, 22.12.2026');
  expect(more({ may_confirm: false }), 'he keeps the bills of one kind only').toBe('רק מי שאחראי על כל החשבונות, חשמל ומים, מאשר.');
  expect(more({ receives_bills: false })).toBe('לא מסומן כמקבל חשבונות, ולכן לא מוצג לו דבר.');
});

test('the question names the numbers, the days and the danger, and in the watch week the inquiries too', () => {
  const ask = (over: Parameters<typeof n>[0]) => plain(askedToConfirm(n(over), NOW).body);
  expect(ask({})).toBe('המספר שנגמר ב־01 הוחלף ב־01.12.2026 במספר שנגמר ב־02. כתב אותו: מנהלת לדוגמה. אחרי האישור יוצגו לו 2 חשבונות, מ־01.10.2026 עד 30.11.2026. אם המספר עבר לאדם אחר, אין לאשר: הוא יראה חשבונות שאינם שלו.');
  expect(ask({ number_before: null, changed_by: null })).toContain('מספר חדש, שנגמר ב־02, נרשם ב־01.12.2026. אחרי האישור');
  expect(ask({ number: null, number_before: null }), 'who may not see the numbers of the residents').toMatch(/^מספר חדש נרשם ב־01\.12\.2026\. כתב אותו: /);
  expect(ask({ changed_at: '2026-12-20T08:00:00Z' })).toContain('גם הפניות הקודמות של הכרטיס ייפתחו לו.');
  expect(ask({ state: 'open' })).toContain('החשבונות כבר מוצגים לו.');
  const later = ask({ receives_bills: false });
  expect(later, 'nothing is shown to who is not marked, and the question does not say it is').toContain('הדייר לא מסומן כמקבל חשבונות. אם יסומן, יוצגו לו 2 חשבונות, מ־01.10.2026 עד 30.11.2026.');
  expect(later).not.toContain('אחרי האישור');
  expect(ask({ receives_bills: false, bills: { count: 1, first: '2026-10-01', last: '2026-10-31' } })).toContain('אם יסומן, יוצג לו חשבון אחד, מ־01.10.2026 עד 31.10.2026.');
  expect(askedToWithdraw(n(SAID), NOW).body).toBe('2 חשבונות מלפני ההחלפה ייסגרו למספר החדש, עד שיאושר שוב.');
  // RESIDENT-BILLS-PHONE-OK-REST-2810: in the week the server closes the earlier inquiries again too, until the week is over
  expect(askedToWithdraw(n({ ...SAID, changed_at: '2026-12-20T08:00:00Z' }), NOW).body)
    .toBe('2 חשבונות מלפני ההחלפה ייסגרו למספר החדש, עד שיאושר שוב. גם הפניות הקודמות של הכרטיס ייסגרו לו, עד 27.12.2026.');
});

// CUSTOMER-NUMBER-CHANGED-2810 (the owner, 24.12): without such a bill the card still says that the number was changed, and when
test('there is no bill of the days before it: the number was changed and when, never a digit of it', () => {
  const none = { bills: { count: 0, first: null, last: null }, number: '77', number_before: '66' };
  const said = (over: Parameters<typeof n>[0]) => changedWords(n({ ...none, ...over }));
  for (const over of [{}, SAID, { state: 'withdrawn' }, { state: 'open' }, { receives_bills: false }] as const) expect(said(over)).toEqual({ label: 'המספר שונה', on: '01.12.2026', text: 'המספר שונה ב־01.12.2026' });
  expect(said({ number_before: null }), 'the log does not say any more that there was another one').toEqual({ label: 'מספר חדש', on: '01.12.2026', text: 'מספר חדש נרשם ב־01.12.2026' });
  expect(said({ changed_at: null })).toEqual({ label: 'המספר שונה', on: 'לא ידוע מתי', text: 'המספר שונה' });
  expect(said({ state: 'none' })).toBeNull();
  expect(said({ number_before: '' }), 'the first number of the card changed nothing').toBeNull();
  expect(changedWords(n()), 'the bills say it').toBeNull();
});
