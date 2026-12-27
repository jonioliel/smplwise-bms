import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  chargeBody, dayOf, dueWindow, emptyForm, kpisOf, looksLikeCardOrAccount, markBody, marksFor, minorOf, moneyText, notesOf, pagesOf, periodText, refusalOf,
  refusedText, validateCharge, type ChargeForm,
} from '../src/tenants/payments-logic';

// The card / IBAN vectors the server's test reads too (one rule on both sides; security review of 2026-12-15).
const HERE = path.dirname(fileURLToPath(import.meta.url));
type Vector = { case: string; text: string };
const VECTORS = JSON.parse(readFileSync(path.join(HERE, '..', '..', 'contracts', 'fixtures', 'tenants_payments_card_vectors.json'), 'utf8')) as Record<string, Vector[] & string[]>;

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
    expect(validateCharge(form({ payee: 'IL62 0108 0000 0009 9999 999' })).payee).toBeUndefined();
    expect(validateCharge(form({ title: 'IL62 0108 0000 0009 9999 999' })).title).toBe('card_like');
    expect(validateCharge(form({ payee: 'גזבר הוועד, דירה 9' })).payee).toBeUndefined();
    expect(looksLikeCardOrAccount('אסמכתה 88231')).toBe(false);
    expect(looksLikeCardOrAccount('050-1234567')).toBe(false);
  });

  test('the shared card / IBAN vectors: the same answer as the server, field by field', () => {
    for (const v of VECTORS.card) for (const field of ['title', 'reference', 'payee'] as const) expect(refusedText(field, v.text), `${field}: ${v.case}`).toBe(true);
    for (const v of VECTORS.card_all_only) {
      expect(refusedText('reference', v.text), v.case).toBe(true);
      expect(refusedText('title', v.text), v.case).toBe(true);
      expect(refusedText('payee', v.text), v.case).toBe(false);
    }
    for (const v of VECTORS.iban) {
      expect(refusedText('reference', v.text), v.case).toBe(true);
      expect(refusedText('title', v.text), v.case).toBe(true);
      expect(refusedText('payee', v.text), `the committee's own account: ${v.case}`).toBe(false);
    }
    for (const v of VECTORS.clean) for (const field of ['title', 'reference', 'payee'] as const) expect(refusedText(field, v.text), `${field}: ${v.case}`).toBe(false);
    for (const v of VECTORS.clean_payee) expect(refusedText('payee', v.text), v.case).toBe(false);
    expect(VECTORS.card.length + VECTORS.card_all_only.length + VECTORS.iban.length).toBeGreaterThanOrEqual(34);
  });

  test('the payment link: one https address of a named host, no look-alike, no card number', () => {
    for (const link of VECTORS.link_ok) expect(validateCharge(form({ pay_link: link })).pay_link, link).toBeUndefined();
    for (const link of VECTORS.link_bad) expect(validateCharge(form({ pay_link: link })).pay_link, link).toBe('link');
    for (const link of VECTORS.link_card) expect(validateCharge(form({ pay_link: link })).pay_link, link).toBe('card_like');
  });

  test('the due date window: a monthly demand a month back to a year ahead, a one-off a year either way', () => {
    expect(dueWindow('monthly', '2027-03-01')).toEqual(['2027-02-01', '2028-03-01']);
    expect(dueWindow('once', '2027-03-31')).toEqual(['2026-03-31', '2028-03-31']);
    expect(dueWindow('monthly', '2027-03-31')).toEqual(['2027-02-28', '2028-03-31']);
    const on = '2027-03-01';
    expect(validateCharge(form({ recurrence: 'monthly', due_date: '2027-01-31' }), on).due_date).toBe('date_window');
    expect(validateCharge(form({ recurrence: 'monthly', due_date: '2028-03-02' }), on).due_date).toBe('date_window');
    expect(validateCharge(form({ recurrence: 'monthly', due_date: '2027-02-01' }), on).due_date).toBeUndefined();
    expect(validateCharge(form({ recurrence: 'once', due_date: '2026-02-28' }), on).due_date).toBe('date_window');
    expect(validateCharge(form({ recurrence: 'once', due_date: '2026-03-01' }), on).due_date).toBeUndefined();
    expect(validateCharge(form({ recurrence: 'once', due_date: '9999-12-31' }), on).due_date).toBe('date_window');
    expect(validateCharge(form({ recurrence: 'monthly', due_date: '2016-03-10' })).due_date, 'no window without a today').toBeUndefined();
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
    expect(refusalOf(409, 'tenants_charge_has_payments', {})).toEqual({ key: 'has_payments' });
    expect(refusalOf(409, 'tenants_charge_already_opened', null)).toEqual({ key: 'already_opened' }); // PAYMENT-ASK-ONCE-2820
    expect(refusalOf(409, 'tenants_charge_same_now', null)).toEqual({ key: 'same_now' });
    expect(refusalOf(422, 'validation', { fields: ['due_date'], problems: [{ field: 'due_date', code: 'date_window' }] })).toEqual({ key: 'date_window', fields: ['due_date'] });
    expect(refusalOf(422, 'validation', { fields: ['pay_link'], problems: [{ field: 'pay_link', code: 'https_link' }] })).toEqual({ key: 'link', fields: ['pay_link'] });
    expect(refusalOf(404, 'not_found', null)).toEqual({ key: 'gone' });
    expect(refusalOf(403, 'forbidden', null)).toEqual({ key: 'forbidden' });
    expect(pagesOf(0, 6)).toBe(1);
    expect(pagesOf(13, 6)).toBe(3);
  });
});

// TENANTS-ANSWERS-B-2690 Q14: the residents' "I paid" notes of a row, for the treasurer's unit panel
test('the "I paid" notes of a row: in reporting order, empty and missing ones left out', () => {
  expect(notesOf({ reporters: [{ note: 'שילמתי בהעברה' }, { note: '' }, {}, { note: '  ביט ביום ראשון ' }] })).toEqual(['שילמתי בהעברה', 'ביט ביום ראשון']);
  expect(notesOf({ reporters: [] })).toEqual([]);
  expect(notesOf({})).toEqual([]); // a reader without the payments right gets no reporters at all
});
