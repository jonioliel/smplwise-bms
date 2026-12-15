import { test, expect } from '@playwright/test';
import {
  chargeBody, dayOf, emptyForm, kpisOf, looksLikeCardOrAccount, markBody, marksFor, minorOf, moneyText, pagesOf, periodText, refusalOf, validateCharge,
  type ChargeForm,
} from '../src/tenants/payments-logic';

// TENANTS-PAY-2690: the pure rules of the payments screen (src/tenants/payments-logic.ts).
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-payments-2690.spec.ts
// Invented sample data only.

const form = (over: Partial<ChargeForm> = {}): ChargeForm => ({ ...emptyForm('2027-03-01'), title: 'ועד בית מרץ', amount: '250', ...over });

test.describe('TENANTS-PAY-2690 payments logic', () => {
  test('the typed amount becomes an integer of minor units; anything else is refused', () => {
    expect(minorOf('250')).toBe(25000);
    expect(minorOf('250.5')).toBe(25050);
    expect(minorOf('1,250.05')).toBe(125005);
    expect(minorOf(' ₪ 300 ')).toBe(30000);
    for (const bad of ['', '0', '0.00', '-5', '12.345', 'abc', '1e3', '99999999']) expect(minorOf(bad), bad).toBeNull();
    expect(minorOf('1000000')).toBe(100_000_000);
  });

  test('money, periods and days are written in the page language', () => {
    expect(moneyText(25000, 'ILS', 'en')).toContain('250');
    expect(moneyText(25000, 'ILS', 'en')).not.toContain('.00');
    expect(moneyText(25050, 'ILS', 'en')).toContain('250.50');
    expect(moneyText(25000, 'ILS', 'he')).toContain('₪');
    expect(periodText('2027-03', 'en')).toBe('March 2027');
    expect(periodText('2027-03', 'he')).toContain('2027');
    expect(periodText('bad', 'en')).toBe('bad');
    expect(dayOf('2027-03-10')).toBe('10.3.2027');
    expect(dayOf(null)).toBe('');
  });

  test('the counts: every state, the collected share of the expected money', () => {
    const k = kpisOf({ unpaid: 1, late: 2, reported: 1, paid: 3, exempt: 1, total: 8, expected_minor: 175000, collected_minor: 75000 });
    expect(k.counts).toEqual({ unpaid: 1, late: 2, reported: 1, paid: 3, exempt: 1 });
    expect(k.collectedPct).toBe(43);
    expect(kpisOf(null).collectedPct).toBe(0);
  });

  test('a row is never marked to the state it is in; a report may be approved, exempted or sent back', () => {
    expect(marksFor('unpaid')).toEqual(['paid', 'exempt']);
    expect(marksFor('late')).toEqual(['paid', 'exempt']);
    expect(marksFor('reported')).toEqual(['paid', 'exempt', 'unpaid']);
    expect(marksFor('paid')).toEqual(['exempt', 'unpaid']);
    expect(marksFor('exempt')).toEqual(['paid', 'unpaid']);
  });

  test('the new-demand form: required fields, the audience, the https link, and no card or account number in any text', () => {
    expect(validateCharge(form())).toEqual({});
    expect(validateCharge(form({ title: ' ' })).title).toBe('required');
    expect(validateCharge(form({ title: 'x'.repeat(81) })).title).toBe('too_long');
    expect(validateCharge(form({ amount: '12.345' })).amount_minor).toBe('amount');
    expect(validateCharge(form({ due_date: '' })).due_date).toBe('date');
    expect(validateCharge(form({ scope: 'floors', floors: [] })).audience).toBe('audience');
    expect(validateCharge(form({ scope: 'units', units: [] })).audience).toBe('audience');
    expect(validateCharge(form({ kinds: [] })).audience).toBe('audience');
    expect(validateCharge(form({ pay_link: 'javascript:alert(1)' })).pay_link).toBe('link');
    expect(validateCharge(form({ pay_link: 'http://pay.example.test' })).pay_link).toBe('link');
    expect(validateCharge(form({ pay_link: 'https://pay.example.test/b7' })).pay_link).toBeUndefined();
    expect(validateCharge(form({ payee: 'כרטיס 4111 1111 1111 1111' })).payee).toBe('card_like');
    expect(validateCharge(form({ payee: 'IL62 0108 0000 0009 9999 999' })).payee).toBe('card_like');
    expect(validateCharge(form({ payee: 'גזבר הוועד, דירה 9' })).payee).toBeUndefined();
    expect(looksLikeCardOrAccount('אסמכתה 88231')).toBe(false);
    expect(looksLikeCardOrAccount('050-1234567')).toBe(false);
  });

  test('the request body carries the audience rule and no card, bank or standing-order field', () => {
    const all = chargeBody('b1', form());
    expect(all).toEqual({ building_id: 'b1', title: 'ועד בית מרץ', amount_minor: 25000, currency: 'ILS', due_date: '2027-03-01', recurrence: 'once',
      audience: { kinds: ['apartment', 'shop', 'office'] }, payee: '', pay_link: '' });
    expect(chargeBody('b1', form({ scope: 'floors', floors: ['f2'], kinds: ['apartment'] })).audience).toEqual({ floors: ['f2'], kinds: ['apartment'] });
    expect(chargeBody('b1', form({ scope: 'units', units: ['u1', 'u2'] })).audience).toEqual({ units: ['u1', 'u2'] });
    const keys = Object.keys(all).join(' ');
    for (const word of ['card', 'bank', 'account', 'iban', 'standing', 'debit', 'cvv']) expect(keys).not.toContain(word);
  });

  test('the mark body: a paid mark carries the means and the reference, the others neither', () => {
    const row = { period: '2027-03', revision: 4 };
    expect(markBody(row, 'paid', 'transfer', ' 88231 ')).toEqual({ period: '2027-03', action: 'paid', revision: 4, means: 'transfer', reference: '88231' });
    expect(markBody(row, 'paid', '', '')).toEqual({ period: '2027-03', action: 'paid', revision: 4, means: null, reference: null });
    expect(markBody(row, 'exempt', 'cash', 'x')).toEqual({ period: '2027-03', action: 'exempt', revision: 4 });
  });

  test('refusals in the screen words', () => {
    expect(refusalOf(409, 'tenants_charge_moved', {})).toEqual({ key: 'charge_moved' });
    expect(refusalOf(409, 'tenants_charge_closed', {})).toEqual({ key: 'charge_closed' });
    expect(refusalOf(422, 'tenants_means_reference', { fields: ['reference'] })).toEqual({ key: 'means_reference', fields: ['reference'] });
    expect(refusalOf(422, 'validation', { fields: ['reference'], problems: [{ field: 'reference', code: 'card_like' }] })).toEqual({ key: 'card_like', fields: ['reference'] });
    expect(refusalOf(404, 'not_found', null)).toEqual({ key: 'gone' });
    expect(refusalOf(403, 'forbidden', null)).toEqual({ key: 'forbidden' });
    expect(pagesOf(0, 6)).toBe(1);
    expect(pagesOf(13, 6)).toBe(3);
  });
});
