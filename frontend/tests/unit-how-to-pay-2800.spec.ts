import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { blankHow, HOW_FIELDS, howBody, howFormOf, payLinkOk } from '../src/electricity/how-to-pay';
import { noticeAddress } from '../src/resident/base';

// RESIDENT-BILLS-UI-2800: what the management writes about paying a bill (settings) - plain logic, no DOM.
const SAVED = { ...blankHow(), text: 'בצ׳ק בתיבת ההנהלה', account: '12-0000000', updated_at: '2027-01-11T08:12:00Z', updated_by: 'מנהלת לדוגמה' };

test('the form of a server that has the fields, and of one that does not', () => {
  expect(howFormOf(SAVED)).toEqual({ ...blankHow(), text: 'בצ׳ק בתיבת ההנהלה', account: '12-0000000' });
  expect(howFormOf(undefined)).toBeNull();
  expect(Object.keys(HOW_FIELDS).sort()).toEqual(['account', 'bank', 'branch', 'link', 'payee', 'phone', 'text']);
});

test('only a change is sent, trimmed; a save of the other settings leaves the payment details, and who changed them, alone', () => {
  const form = howFormOf(SAVED)!;
  expect(howBody(form, SAVED)).toEqual({});
  expect(howBody({ ...form, account: ' 12-0000000 ' }, SAVED)).toEqual({});
  expect(howBody({ ...form, account: ' 34-0000000 ' }, SAVED)).toEqual({ how_to_pay: { ...form, account: '34-0000000' } });
  expect(howBody({ ...form, text: '' }, SAVED)).toEqual({ how_to_pay: { ...form, text: '' } });
  expect(howBody(null, undefined)).toEqual({});
});

test('a payment link is an https address of a named site, and what the settings accept the residents\' page shows', () => {
  for (const ok of ['', 'https://pay.example.org', 'https://pay.example.org:8443/ela?building=7', 'https://xn--4dbcagdahymbxekheh6e0a7fei0b.example.org/']) {
    expect(payLinkOk(ok), ok).toBe(true);
    if (ok) expect(noticeAddress(ok), ok).toBe(ok);
  }
  for (const bad of ['http://pay.example.org', 'pay.example.org', 'javascript:alert(1)', 'https://', 'https://localhost/', 'https://bank.example.org@other.example.org/', 'https://a:b@pay.example.org/',
    'https://pay.example.org/ a', 'https://תשלום.example.org/', 'https://pay.example.org/"x', 'https://pay.example.org/{id}', 'https:\\\\pay.example.org', `https://pay.example.org/${'a'.repeat(200)}`]) expect(payLinkOk(bad), bad).toBe(false);
});

test('the settings screen keeps no copy of the rules', () => {
  const src = readFileSync(new URL('../src/electricity/elec-settings.ts', import.meta.url), 'utf8');
  expect(src).toContain("from './how-to-pay'");
  expect(src).not.toMatch(/https:/);
});
