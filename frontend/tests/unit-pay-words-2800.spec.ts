import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { afterPayChange, payNames } from '../src/electricity/pay-change-words';
import { wt } from '../src/water/i18n';

// BILL-WORDS-CLEAR-2800: what is said when the payment details change, and one name for each of them wherever they stand - plain logic, no DOM.
//   npx playwright test -c playwright.unit.config.ts tests/unit-pay-words-2800.spec.ts --workers=1
const said = (o: Partial<Parameters<typeof afterPayChange>[0]>) => afterPayChange({ prints: false, printed: false, app: false, told: false, ...o });
const KEPT = 'חשבון שכבר הופק נשאר כפי שהודפס, ולכן כדאי להודיע למי שעוד לא שילם.';
// RESIDENT-BANK-AS-PRINTED-2810: the residents' app shows a bill with the details that were printed on it
const KEPT_APP = 'חשבון שכבר הופק ממשיך להציג את הפרטים שהודפסו בו, גם באפליקציה, ולכן כדאי להודיע למי שעוד לא שילם.';

test('where the new details appear: only where they are shown', () => {
  expect(said({ prints: true, printed: true, app: true })).toEqual(['הפרטים החדשים יופיעו בחשבונות שיופקו מעכשיו, ובאפליקציה גם בחשבון שעוד לא שולם ולא הודפסו בו פרטי תשלום.', KEPT_APP]);
  expect(said({ prints: true, printed: true })).toEqual(['הפרטים החדשים יופיעו בחשבונות שיופקו מעכשיו.', KEPT]);
  expect(said({ app: true })).toEqual(['הפרטים החדשים יופיעו באפליקציה בכל חשבון שעוד לא שולם ולא הודפסו בו פרטי תשלום.']);
  expect(said({})).toEqual([]);
});

test('the printing is turned on or off in the same save: the bills to come by the new answer, the ones that went out by the old', () => {
  expect(said({ prints: true })).toEqual(['הפרטים החדשים יופיעו בחשבונות שיופקו מעכשיו.']);
  expect(said({ printed: true })).toEqual([KEPT]);
});

test('who is told: every system administrator, only when the setting says so', () => {
  expect(said({ told: true })).toEqual(['הודעה על השינוי תישלח לכל מנהלי המערכת.']);
});

test('one name for each detail: the settings, the electricity bill, the water bill and the page of the resident', () => {
  const names = { payee: 'למי משלמים', bank: 'בנק', branch: 'סניף', account: 'חשבון בנק', link: 'קישור לתשלום', phone: 'טלפון לבירורים' };
  const english = { payee: 'Pay to', bank: 'Bank', branch: 'Branch', account: 'Bank account', link: 'Payment link', phone: 'Phone for questions' };
  expect(payNames()).toMatchObject(names);
  const water = (lang: 'he' | 'en') => ({ payee: wt('payPayee', {}, lang), bank: wt('payBank', {}, lang), branch: wt('payBranch', {}, lang), account: wt('payAccount', {}, lang), link: wt('payLink', {}, lang), phone: wt('payPhone', {}, lang) });
  expect(water('he')).toEqual(names);
  const read = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
  // a word the page of the resident shares with the payments page stands there once: it is read through the name the page uses
  const shared = read('resident/section-payments.ts');
  const resident = read('resident/bills.ts').replace(/PAY_WORDS\.(\w+)/g, (name, key: string) => new RegExp(`^  ${key}: (\\{ he: '[^\\n]*' \\}),`, 'm').exec(shared)?.[1] ?? name);
  const [settings, paper] = [read('i18n/lang/en/i18n/msg/electricity.ts'), read('i18n/lang/en/water/i18n.ts')];
  const printed = /const PAY_HE[^\n]*/.exec(read('electricity/elec-bill-paper.ts'))![0]; // the page itself needs a browser
  for (const k of Object.keys(names) as (keyof typeof names)[]) {
    expect(printed, k).toContain(`${k}: '${names[k]}'`);
    expect(resident, k).toContain(`${k === 'link' ? 'site' : k}: { he: '${names[k]}', en: '${english[k]}' }`);
    expect(settings, k).toContain(`'${names[k]}': '${english[k]}'`);
    expect(paper, k).toContain(`pay${k[0].toUpperCase()}${k.slice(1)}: '${english[k]}'`);
  }
});
