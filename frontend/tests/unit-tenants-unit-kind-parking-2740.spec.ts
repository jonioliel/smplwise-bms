import { test, expect } from '@playwright/test';
import { kindWord, tw } from '../src/i18n/tenants-structure';
import { en as structureEn } from '../src/i18n/lang/en/i18n/tenants-structure';
import { en as paymentsEn } from '../src/i18n/lang/en/i18n/msg/tenants-payments';
import { chargeBody, emptyForm, KINDS, type ChargeForm } from '../src/tenants/payments-logic';
import { kindOne, kindText } from '../src/tenants/payments-words';
import type { UnitKind } from '../src/api/tenants-structure';
import type { TenantUnit } from '../src/api/generated/wire-tenants';

// TENANTS-UNIT-KIND-PARKING-2740: parking ("חניה") is a unit kind beside apartment, shop, office, storage and vacant, in the pure parts
// of the screens: the kind's words in Hebrew and English (the structure editor, its legend, the payment form), the payment form's kinds
// and the body a demand by kind sends.
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-unit-kind-parking-2740.spec.ts
// Invented sample data only.

const form = (over: Partial<ChargeForm> = {}): ChargeForm => ({ ...emptyForm('2027-03-01'), title: 'ועד בית מרץ', amount: '250', due_date: '2027-03-10', ...over });

test.describe('TENANTS-UNIT-KIND-PARKING-2740 parking as a unit kind', () => {
  test('the structure words name parking in Hebrew and English, for both site kinds', () => {
    expect(kindWord('parking', 'residential')).toBe('חניה');
    expect(kindWord('parking', 'commercial')).toBe('חניה');
    expect(tw('lg.parking', 'residential', undefined, 'he')).toBe('חניה');
    expect(tw('k.parking', 'residential', undefined, 'en')).toBe('Parking');
    expect(structureEn['k.parking']).toBe('Parking');
    expect(structureEn['lg.parking']).toBe('Parking');
    // storage keeps its words: the existing storage units read as before
    expect(kindWord('storage', 'residential')).toBe('מחסן');
    expect(structureEn['k.storage']).toBe('Storage');
  });

  test('the payment form offers parking between storage and vacant, with its words in both languages', () => {
    expect([...KINDS]).toEqual(['apartment', 'shop', 'office', 'storage', 'parking', 'vacant']);
    expect(Object.keys(emptyForm('2027-03-01').kindAmounts)).toEqual([...KINDS]);
    expect(kindText('parking')).toBe('חניות');
    expect(kindOne('parking')).toBe('חניה');
    expect((paymentsEn as Record<string, string>)['חניות']).toBe('Parking spaces');
    expect((paymentsEn as Record<string, string>)['חניה']).toBe('Parking');
    expect(kindOne('storage')).toBe('מחסן');
  });

  test('a demand by kind with a parking amount sends it and names parking in the audience', () => {
    const kindAmounts = { ...emptyForm('2027-03-01').kindAmounts, apartment: '300', parking: '50' };
    const body = chargeBody('b1', form({ split: 'kind', amount: '', kindAmounts }));
    expect(body).toMatchObject({ split: 'kind', kind_amounts: { apartment: 30000, parking: 5000 }, audience: { kinds: ['apartment', 'parking'] } });
    // the same amount for everyone: parking is not in the default audience (as storage is not) until it is pressed
    expect(chargeBody('b1', form()).audience).toEqual({ kinds: ['apartment', 'shop', 'office'] });
    expect(chargeBody('b1', form({ kinds: ['parking'] })).audience).toEqual({ kinds: ['parking'] });
  });

  test('the wire and the screen types carry parking', () => {
    const kind: UnitKind = 'parking';
    const unit: Pick<TenantUnit, 'kind'> = { kind };
    expect(unit.kind).toBe('parking');
  });
});
