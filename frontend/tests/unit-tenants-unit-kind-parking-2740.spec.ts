import { test, expect } from '@playwright/test';
import { chargeBody, emptyForm, KINDS, type ChargeForm } from '../src/tenants/payments-logic';
import { kindWord } from '../src/tenants/payments-words';
import { typeWord } from '../src/tenants/unit-types-logic';
import type { UnitKind } from '../src/api/tenants-structure';
import type { TenantUnit } from '../src/api/generated/wire-tenants';
import type { TenantUnitType } from '../src/api/generated/wire-tenants-unit-types';
import { BUILTIN } from './helpers/unit-types';

// TENANTS-UNIT-KIND-PARKING-2740: parking ("חניה") is a unit kind beside apartment, shop, office, storage and vacant, in the pure parts
// of the screens: the kind's words in Hebrew and English (the structure editor, its legend, the payment form), the payment form's kinds
// and the body a demand by kind sends.
//   npx playwright test -c playwright.unit.config.ts tests/unit-tenants-unit-kind-parking-2740.spec.ts
// Invented sample data only.

const TYPES = BUILTIN as unknown as TenantUnitType[];
const form = (over: Partial<ChargeForm> = {}): ChargeForm => ({ ...emptyForm('2027-03-01'), title: 'ועד בית מרץ', amount: '250', due_date: '2027-03-10', ...over });

test.describe('TENANTS-UNIT-KIND-PARKING-2740 parking as a unit kind', () => {
  // UNIT-TYPES-2780: a kind's words are those of the unit types (the server's), not texts of the screens
  test('the built-in types name parking and the storeroom', () => {
    expect(typeWord(TYPES, 'parking')).toBe('חניה');
    expect(typeWord(TYPES, 'storage')).toBe('מחסן');
    expect(BUILTIN.find((t) => t.key === 'parking')!.one.en).toBe('Parking');
  });

  test('the payment form offers parking between storage and vacant, with its words in both languages', () => {
    expect([...KINDS]).toEqual(['apartment', 'shop', 'office', 'storage', 'parking', 'vacant']);
    expect(Object.keys(emptyForm('2027-03-01').kindAmounts)).toEqual([...KINDS]);
    expect(kindWord('parking', 'many', TYPES, null).text).toBe('חניות');
    expect(kindWord('parking', 'one', TYPES, null).text).toBe('חניה');
    expect(kindWord('storage', 'one', TYPES, null).text).toBe('מחסן');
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
