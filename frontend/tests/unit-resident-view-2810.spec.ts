import { expect, test } from '@playwright/test';
import type { ResidentViewPerson } from '../src/customer-card/resident-view';
import { en as english } from '../src/i18n/lang/en/i18n/msg/customer-card';
import type { BillRow } from '../src/resident/api';
import { askedText, billState, differenceText, hiddenText, moneyTexts, moreUnbilledText, noneText, periodText, seeing, seesLine, settlesText, shortName, sinceText, waitingText, whyText, withoutText, withoutUseText } from '../src/customer-card/resident-view-words';
import { day } from '../src/customer-card/words';
import { askedOf, isNil, moneyNotes, sumText } from '../src/resident/bills-logic';
import { fill } from '../src/resident/text';
import { FAMILY, SUMS, appBill, cardView, personView } from './helpers/resident-view-data';

// CUSTOMER-CARD-RESIDENT-VIEW-2810: the words of what a resident sees, by the server's answer alone.
const some = (count: number) => ({ count, first: '2026-10-01', last: '2026-11-30' });
const person = (over: Partial<ResidentViewPerson> = {}) => personView({ id: 'c', name: 'דנה', view: over });

test('the line of a row says the one thing that decides', () => {
  const said = (over: Partial<ResidentViewPerson>, until = '') => { const { text, tone } = seesLine(person(over), until); return `${tone}: ${text}`; };
  expect(said({ app: true, bills: some(1) })).toBe('ok: רואה חשבון אחד');
  expect(said({ app: true, bills: some(12) })).toBe('ok: רואה 12 חשבונות');
  expect(said({ app: true, bills: some(2), until: '2026-11-30' })).toBe('ok: רואה 2 חשבונות, עד 30.11.2026');
  expect(said({ app: true, bills: some(2) }, '2026-12-31'), 'a mark with a last day').toBe('ok: רואה 2 חשבונות, עד 31.12.2026');
  expect(said({ why: ['not_marked', 'no_app', 'no_bills'] })).toBe('calm: לא מסומן כמקבל חשבונות');
  expect(said({ why: ['no_number'], bills: some(1) })).toBe('warn: לא רואה: אין מספר טלפון');
  expect(said({ why: ['no_app'], bills: some(1) })).toBe('calm: עוד לא התחבר, חשבון אחד מחכה לו');
  expect(said({ why: ['no_app', 'no_bills'] })).toBe('calm: עוד לא התחבר לאפליקציה');
  expect(said({ why: ['no_app', 'new_number'], waiting: some(2) })).toBe('warn: לא רואה: 2 חשבונות מחכים לאישור');
  expect(said({ app: true, why: ['new_number'], bills: some(1), waiting: some(1) })).toBe('warn: רואה חשבון אחד, ואחד מחכה לאישור');
  expect(said({ app: true, why: ['new_number'], bills: some(3), waiting: some(2) })).toBe('warn: רואה 3 חשבונות, ו־2 מחכים לאישור');
  expect(said({ app: true, why: ['no_unit'] })).toMatch(/^warn: לא רואה: לא ידוע של איזו יחידה/);
  expect(said({ app: true, why: ['no_days'] })).toMatch(/^warn: לא רואה: לא רשום ממתי/);
  expect(said({ app: true, why: ['other_days'] })).toBe('calm: אין עדיין חשבון מהתקופה שלו');
  expect(said({ app: true, why: ['no_bills'] })).toBe('calm: אין עדיין חשבונות');
  expect(said({ why: ['left'] })).toBe('calm: עזב, ולא רואה חשבונות');
  expect(said({ why: ['not_yet', 'not_marked'], starts_on: '2027-01-01' })).toBe('calm: נכנס ב־01.01.2027, ועוד לא רואה חשבונות');
});

test('a bill says its days and its difference as the app does', () => {
  expect(periodText({ start: '2026-11-01', end: '2026-11-30' })).toBe('נובמבר 2026');
  expect(periodText({ start: '2028-02-01', end: '2028-02-29' })).toBe('פברואר 2028');
  expect(periodText({ start: '2026-11-01', end: '2026-11-12' }), 'a part of a month is never said as the month').toBe('01.11.2026 עד 12.11.2026');
  expect(periodText({ start: '2026-11-12', end: '2026-11-30', start_time: '14:30' })).toBe('12.11.2026 בשעה 14:30 עד 30.11.2026');
  expect(periodText({ start: '2026-11-01', end: '2026-11-30', end_time: '14:30' })).toBe('01.11.2026 עד 30.11.2026 בשעה 14:30');
  expect(periodText({ start: '2026-11-12', end: '2026-11-12' })).toBe('12.11.2026');
  const gap = (difference: string) => differenceText({ corrected: { number: '1', paid_total: '10.00', paid_on: '2026-12-01', difference, settles: null } }).replace(/\u00a0/g, ' '); // METERS-WIDTH-2820: the shekel sign stays beside its amount, as in the app
  expect([gap('-12.40'), gap('7.00'), gap('0.00'), differenceText({ corrected: null })]).toEqual(['להחזר 12.40 ₪', 'להשלמה 7.00 ₪', 'אין הפרש', '']);
  const settles = { he: 'מסדירים רק את ההפרש', en: 'only the difference', ar: '', ru: '' };
  const to_pay = { corrected: { number: '1', paid_total: '10.00', paid_on: '2026-12-01', difference: '-12.40', settles } };
  expect([settlesText(to_pay), differenceText(to_pay)], 'the sum is said once').toEqual(['מסדירים רק את ההפרש', '']);
  expect([settlesText({ corrected: null }), settlesText({ corrected: { ...to_pay.corrected, settles: null } })]).toEqual(['', '']);
});

test('RESIDENT-VIEW-SUMS-2830: the sum is what the app asks for, with the lines that it says beside it', () => {
  const b = (over: object) => appBill({ id: 'b', month: '2026-11', total: '100.00', left: '100.00', ...over });
  const keys = (over: object) => moneyTexts(b(over)).map((n) => n.key);
  const sum = (over: object) => askedText(b(over)).replace(/\s/g, ' ');
  expect([sum({}), keys({})]).toEqual(['100.00 ₪', []]);
  expect([sum({ credit: '10.00', left: '90.00' }), keys({ credit: '10.00', left: '90.00' })]).toEqual(['90.00 ₪', ['credit']]);
  const part = { received: '40.00', received_on: '2026-12-09', left: '60.00' };
  expect([sum(part), keys(part)]).toEqual(['60.00 ₪', ['part']]);
  expect(keys({ received: '0.00', payment_cancelled: true })).toEqual(['taken-back']);
  expect([sum({ ...part, state: 'paid', left: null }), keys({ ...part, state: 'paid', left: null })], 'a paid bill says its own sum').toEqual(['100.00 ₪', []]);
  expect(billState(b({ left: '0.00' }), '2026-12-22').text, 'nothing is left of it').toBe('אין מה לשלם');
});

test('RESIDENT-VIEW-SUMS-2830: the office and the residents\' page, two bundles, say the same sum and the same lines', () => {
  const plain = (t: string) => t.replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\s/g, ' ');
  // a day is written as in each of the two: the office has 09.12.2026
  const page = (b: BillRow) => ({ sum: plain(sumText('he', askedOf(b))), nil: isNil(b), notes: moneyNotes(b, { say: (w, vars) => fill(w.he, vars), money: (s) => sumText('he', s), day }).map((n) => ({ ...n, text: plain(n.text) })) });
  const office = (b: BillRow) => ({ sum: plain(askedText(b)), nil: billState(b, '2026-12-22').text === 'אין מה לשלם', notes: moneyTexts(b).map((n) => ({ ...n, text: plain(n.text) })) });
  const more = [{ total: '1234.5', left: '1234.5' }, { credit: '100.00', left: '0.00' }, { credit: '10.00', received: '30.00', received_on: '2026-12-09', left: '60.00', payment_cancelled: true },
    { credit: '10.00', received: '0.00', left: '90.00' }, { state: 'paid' as const, left: null, received: '100.00', received_on: '2026-12-09', credit: '10.00' }, { total: '-12.40', left: null }];
  const all = [...SUMS.one!.bills!.items, ...more.map((o, i) => appBill({ id: `x${i}`, month: '2026-11', total: '100.00', ...o }))];
  for (const b of all) expect(office(b), b.id).toEqual(page(b));
  // the English of the lines is the page's English
  const en: Record<string, string> = {};
  for (const b of all) moneyNotes(b, { say: (w) => { en[w.he] = w.en; return w.he; }, money: (s) => s, day: (d) => d });
  expect(Object.keys(en)).toHaveLength(3);
  for (const [he, words] of Object.entries(en)) expect((english as Record<string, string>)[he], he).toBe(words);
});

test('the periods without a bill that have no line here are counted', () => {
  expect([-1, 0, 1, 4].map(moreUnbilledText)).toEqual(['', '', 'ועוד תקופה אחת בלי חשבון.', 'ועוד 4 תקופות בלי חשבון.']);
});

test('whoever keeps one kind of bills is told which kind it is, and what is not here', () => {
  const said = (count: number, kinds: ('electricity' | 'water')[], without: ('electricity' | 'water')[]) => seesLine(person({ app: true, bills: some(count) }), '', { kinds, without, app_on: true }).text;
  expect(said(2, ['electricity'], ['water'])).toBe('רואה 2 חשבונות חשמל');
  expect(said(1, ['electricity'], ['water'])).toBe('רואה חשבון חשמל אחד');
  expect(said(1, ['water'], ['electricity'])).toBe('רואה חשבון מים אחד');
  expect(said(3, ['electricity'], []), 'an installation without water').toBe('רואה 3 חשבונות');
  expect(withoutText({ without: ['water'] })).toBe('חשבונות המים וצריכת המים אינם פתוחים לך, ולכן אינם כאן.');
  expect(withoutText({ without: ['electricity'] })).toBe('חשבונות החשמל וצריכת החשמל אינם פתוחים לך, ולכן אינם כאן.');
  expect(withoutText({ without: [] })).toBe('');
});

test('nobody is told that there are no bills when only one kind is his to see', () => {
  const view = { kinds: ['electricity' as const], without: ['water' as const], app_on: true };
  const says = (p: ReturnType<typeof person>) => seesLine(p, '', view).text;
  expect(says(person({ app: true }))).toBe('אין עדיין חשבונות חשמל');
  expect(says(person({ app: true, why: ['no_bills'] }))).toBe('אין עדיין חשבונות חשמל');
  expect(says(person({ app: true, why: ['other_days'] }))).toBe('אין עדיין חשבון חשמל מהתקופה שלו');
  expect(says(person({ why: ['no_app'], bills: some(2) }))).toBe('עוד לא התחבר, 2 חשבונות חשמל מחכים לו');
  expect(says(person({ app: true, why: ['new_number'], waiting: some(1) }))).toBe('לא רואה: חשבון חשמל אחד מחכה לאישור');
  expect(noneText('electricity')).toBe('אין חשבונות חשמל באפליקציה שלו.');
  expect(noneText()).toBe('אין חשבונות באפליקציה שלו.');
  expect(whyText('no_bills', person(), 'water')).toBe('עוד לא הופק חשבון מים ללקוח הזה.');
  expect(whyText('other_days', person(), 'electricity')).toContain('אין עדיין חשבון חשמל מהימים של הדייר');
  expect(whyText('not_marked', person({ with_mark: some(2) }), 'electricity')).toContain('יראה 2 חשבונות חשמל, מ־');
  expect(waitingText(person({ waiting: some(2) }), 'water')).toContain('2 חשבונות מים מחכים');
  expect(seeing({ ...cardView([]), ...view })).toBe('אף אחד עוד לא רואה חשבונות חשמל');
  expect(seeing({ ...cardView(FAMILY), ...view })).toBe('2 מהם רואים חשבונות חשמל');
});

test('while the app is closed nobody is said to see anything', () => {
  const closed = { kinds: [], without: [], app_on: false };
  const his = person({ app: true, since: '2026-03-01', bills: some(3) });
  expect(seesLine(his, '', closed)).toEqual({ text: 'יראה 3 חשבונות כשהאפליקציה תיפתח', tone: 'calm' });
  expect(seesLine({ ...his, why: ['new_number'], waiting: some(1) }, '', closed).text).toBe('יראה 3 חשבונות, ואחד מחכה לאישור');
  expect(sinceText(his, false)).toBe('יראה חשבונות מ־01.03.2026');
  expect(seeing(cardView(FAMILY, { app_on: false }))).toBe('אפליקציית הדיירים סגורה');
});

test('consumption that is not the reader’s to see is named', () => {
  expect(withoutUseText({ kinds: ['electricity', 'water'], usage_kinds: ['electricity'] })).toBe('צריכת המים אינה פתוחה לך, ולכן אינה כאן.');
  expect(withoutUseText({ kinds: ['electricity', 'water'], usage_kinds: [] })).toBe('הצריכה שלו אינה פתוחה לך, ולכן אינה כאן.');
  expect(withoutUseText({ kinds: ['electricity'], usage_kinds: ['electricity'] })).toBe('');
});

test('a long name in the title of the panel keeps its beginning', () => {
  expect(shortName('נועה ברקת')).toBe('נועה ברקת');
  expect(shortName('אלכסנדרה-מרגריטה ויסנייבסקה-קובלצ׳יק (משמרת לילה)')).toBe('אלכסנדרה-מרגריטה ויסנ…');
  expect(shortName('Bartholomew Fitzgerald Montgomery')).toBe('Bartholomew Fitzgeral…');
});

test('every reason has a sentence of its own, and the mark says what it would open', () => {
  const p = person({ with_mark: some(3), starts_on: '2027-01-01' });
  const all = (['left', 'not_yet', 'not_marked', 'no_number', 'no_app', 'no_bills', 'no_days', 'no_unit', 'other_days'] as const).map((w) => whyText(w, p));
  expect(new Set(all).size).toBe(9);
  expect(whyText('not_marked', p)).toContain('אחרי הסימון יראה 3 חשבונות, מ־01.10.2026 עד 30.11.2026');
  expect(whyText('not_marked', person({ with_mark: some(1) }))).toContain('יראה חשבון אחד');
  expect(whyText('not_marked', person({ with_mark: { count: 0, first: null, last: null } }))).toContain('אין כרגע חשבון להציג לו');
  expect(waitingText(person({ waiting: some(1), opens_on: '2026-12-29T08:00:00Z' }))).toBe('חשבון אחד ייפתח ב־29.12.2026');
  expect(waitingText(person({ waiting: some(2) }))).toContain('2 חשבונות מחכים עד שמנהל הדיירים יאשר');
});

test('the line over the panel, the count of a phone, and the bills that nobody is shown', () => {
  expect(sinceText(person())).toBe('כרגע לא מוצג לו דבר');
  expect(sinceText(person({ app: true, since: '2026-10-01' }))).toBe('רואה חשבונות מ־01.10.2026');
  expect(sinceText(person({ since: '2026-10-01' })), 'he is not connected yet').toBe('יראה חשבונות מ־01.10.2026');
  expect(sinceText(person({ app: true, since: '2026-10-01', until: '2026-11-30' }))).toBe('רואה חשבונות של הימים 01.10.2026 עד 30.11.2026');
  expect(seeing(cardView(FAMILY)), 'whoever is not connected does not see').toBe('2 מהם רואים חשבונות');
  expect(seeing(cardView(FAMILY.slice(0, 1)))).toBe('אחד מהם רואה חשבונות');
  expect(seeing(cardView([]))).toBe('אף אחד עוד לא רואה חשבונות');
  const h = { kind: 'electricity' as const, customer_id: 'e', customer_number: '1', customer_name: 'n', reason: 'no_place' as const, meters: [] };
  expect(hiddenText([{ ...h, bills: 1 }])).toContain('עוד חשבון אחד');
  expect(hiddenText([{ ...h, bills: 1 }, { ...h, bills: 2 }])).toContain('עוד 3 חשבונות');
});

test('the state of a bill is what the app says of it', () => {
  const at = (over: object) => billState(appBill({ id: 'b', month: '2026-11', total: '1.00', ...over }), '2026-12-22').text;
  expect(at({})).toBe('לתשלום');
  expect(at({ due_on: '2026-12-21' })).toBe('באיחור');
  expect(at({ due_on: '2026-12-22' })).toBe('לתשלום');
  expect(at({ state: 'paid' })).toBe('שולם');
  expect(at({ state: 'corrected_after_payment', due_on: null })).toBe('תוקן אחרי שסומן כשולם');
  expect(at({ total: '0.00' }), 'nothing was used').toBe('אין מה לשלם');
  expect(at({ total: '-12.40', due_on: '2026-01-01' }), 'the bill gives money back').toBe('אין מה לשלם');
  expect(at({ report: { state: 'waiting', on: '2026-12-20' } })).toBe('דיווח ששילם');
  expect(at({ report: { state: 'declined', on: '2026-12-20' } })).toBe('לתשלום');
});
