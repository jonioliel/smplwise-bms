import { test, expect } from '@playwright/test';
import {
  areaAmount, areaOf, areaText, chargeBody, emptyForm, KINDS, refusalOf, splitLabelOf, validateCharge, type ChargeForm,
} from '../src/tenants/payments-logic';

// TENANTS-PAY-BY-SIZE-2730: the three ways of a payment demand's amount in the pure rules of the payments screen
// (src/tenants/payments-logic.ts): the same amount for everyone (the body as before), an amount per unit kind, a rate per square metre
// with the unit's area rounded to a whole currency unit (the server's `gate_payments.area_amount`).
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-pay-by-size-2730.spec.ts
// Invented sample data only.

const form = (over: Partial<ChargeForm> = {}): ChargeForm => ({ ...emptyForm('2027-03-01'), title: 'ועד בית מרץ', amount: '250', due_date: '2027-03-10', ...over });
const kinds = (over: Partial<Record<(typeof KINDS)[number], string>>) => ({ ...emptyForm('2027-03-01').kindAmounts, ...over });

test.describe('TENANTS-PAY-BY-SIZE-2730 the amount of each unit', () => {
  test('a new form starts with the same amount for everyone and no kind amount or rate', () => {
    const f = emptyForm('2027-03-01');
    expect(f.split).toBe('same');
    expect(f.rate).toBe('');
    expect(Object.keys(f.kindAmounts)).toEqual([...KINDS]);
    expect(Object.values(f.kindAmounts).every((v) => v === '')).toBe(true);
  });

  test('the typed area becomes hundredths of a square metre; anything else is refused', () => {
    expect(areaOf('85.5')).toBe(8550);
    expect(areaOf('120.37')).toBe(12037);
    expect(areaOf(' 62 ')).toBe(6200);
    expect(areaOf('1,200')).toBe(120000);
    expect(areaOf('100000')).toBe(10_000_000);
    for (const bad of ['', '0', '0.00', '-5', '12.345', 'abc', '100000.01', '1e3']) expect(areaOf(bad), bad).toBeNull();
  });

  test('an area is written back in the page language without trailing zeros', () => {
    expect(areaText(8550, 'he')).toBe('85.5');
    expect(areaText(6200, 'en')).toBe('62');
    expect(areaText(12037, 'he')).toBe('120.37');
    expect(areaText(null, 'he')).toBe('');
  });

  test('area x rate is rounded to a whole currency unit, half up - the server rule', () => {
    expect(areaAmount(8550, 1250)).toBe(106900);
    expect(areaAmount(6200, 1250)).toBe(77500);
    expect(areaAmount(12037, 1250)).toBe(150500);
    expect(areaAmount(4, 1250)).toBe(100);
    expect(areaAmount(3, 1250)).toBe(0);
    expect(areaAmount(10_000, 3333)).toBe(33300);
  });

  test('the same amount for everyone sends the body as before (no new key)', () => {
    expect(chargeBody('b1', form())).toEqual({
      building_id: 'b1', title: 'ועד בית מרץ', amount_minor: 25000, currency: 'ILS', due_date: '2027-03-10', recurrence: 'once',
      audience: { kinds: ['apartment', 'shop', 'office'] }, payee: '', pay_link: '',
    });
  });

  test('an amount per kind: the kinds with an amount are the audience; no single amount is sent', () => {
    const f = form({ split: 'kind', amount: '', kindAmounts: kinds({ apartment: '300', shop: '550', office: '420.50' }) });
    expect(validateCharge(f, '2027-03-01')).toEqual({});
    expect(chargeBody('b1', f)).toEqual({
      building_id: 'b1', title: 'ועד בית מרץ', currency: 'ILS', due_date: '2027-03-10', recurrence: 'once', split: 'kind',
      kind_amounts: { apartment: 30000, shop: 55000, office: 42050 }, audience: { kinds: ['apartment', 'shop', 'office'] }, payee: '', pay_link: '',
    });
    const floors = form({ split: 'kind', scope: 'floors', floors: ['f2'], kindAmounts: kinds({ storage: '90' }) });
    expect(chargeBody('b1', floors).audience).toEqual({ floors: ['f2'], kinds: ['storage'] });
    const units = form({ split: 'kind', scope: 'units', units: ['u1', 'u2'], kindAmounts: kinds({ apartment: '300', storage: '90' }) });
    expect(chargeBody('b1', units).audience).toEqual({ units: ['u1', 'u2'] });
  });

  test('an amount per kind needs at least one amount, and every typed amount must be a positive amount', () => {
    expect(validateCharge(form({ split: 'kind', kindAmounts: kinds({}) })).kind_amounts).toBe('required');
    expect(validateCharge(form({ split: 'kind', kindAmounts: kinds({ apartment: '300', shop: '12.345' }) })).kind_amounts).toBe('amount');
    expect(validateCharge(form({ split: 'kind', amount: '', kindAmounts: kinds({ apartment: '300' }) })).amount_minor).toBeUndefined();
    expect(validateCharge(form({ split: 'same', amount: '', kindAmounts: kinds({ apartment: '300' }) })).amount_minor).toBe('amount');
  });

  test('a rate per square metre: a positive rate, sent in minor units with the audience as chosen', () => {
    const f = form({ split: 'area', amount: '', rate: '12.50' });
    expect(validateCharge(f)).toEqual({});
    expect(chargeBody('b1', f)).toEqual({
      building_id: 'b1', title: 'ועד בית מרץ', currency: 'ILS', due_date: '2027-03-10', recurrence: 'once', split: 'area', area_rate_minor: 1250,
      audience: { kinds: ['apartment', 'shop', 'office'] }, payee: '', pay_link: '',
    });
    for (const bad of ['', '0', 'abc', '1.234']) expect(validateCharge(form({ split: 'area', rate: bad })).area_rate_minor, bad).toBe('amount');
  });

  test('a unit the way cannot price is the refusal of its own', () => {
    expect(refusalOf(422, 'tenants_split_units', { fields: ['split'], problems: [{ field: 'split', code: 'no_area' }], units: [{ unit_id: 'u1', unit_label: '5', code: 'no_area' }] }))
      .toEqual({ key: 'split_units', fields: ['split'] });
  });

  test('how a demand prices its units, in a few words', () => {
    const say = (s: string, v: Record<string, string | number> = {}) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k]));
    expect(splitLabelOf({ split: 'same', amount_minor: 25000, area_rate_minor: null, currency: 'ILS' }, 'he', say)).toMatch(/250/);
    expect(splitLabelOf({ split: 'kind', amount_minor: 30000, area_rate_minor: null, currency: 'ILS' }, 'he', say)).toBe('לפי סוג יחידה');
    expect(splitLabelOf({ split: 'area', amount_minor: 77500, area_rate_minor: 1250, currency: 'ILS' }, 'he', say)).toMatch(/12\.5.*מ"ר/);
  });
});
