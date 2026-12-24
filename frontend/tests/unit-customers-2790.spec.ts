import { expect, test } from '@playwright/test';
import type { Turnover } from '../src/api/generated/wire-customer-turnover';
import { applyCustomers } from '../src/customer-card/switch';
import { lastTurns } from '../src/customer-card/turnover-logic';
import { en as CARD } from '../src/i18n/lang/en/i18n/msg/customer-card';
import { en as TURNOVER } from '../src/i18n/lang/en/i18n/msg/customer-turnover';
import { infraEntryHref, infraPageNeeds, tabAllowed } from '../src/shell/nav';
import { needOf } from '../src/page-access/model';

// CUSTOMERS-2790: the rules between the customers' parts. No page of the app is opened here.
//   npx playwright test -c playwright.unit.config.ts tests/unit-customers-2790.spec.ts --workers=1

test('one thing has one name in English: the card and the turnover say every shared sentence the same way', () => {
  const both = Object.keys(CARD).filter((k) => k in TURNOVER);
  expect(both.length, 'they do share sentences').toBeGreaterThan(5);
  const card = CARD as Record<string, string>;
  const turnover = TURNOVER as Record<string, string>;
  expect(both.filter((k) => card[k] !== turnover[k]).map((k) => `${k}: ${card[k]} / ${turnover[k]}`)).toEqual([]);
  expect(Object.values(card).filter((v) => /replace the customer/i.test(v)), 'the action is "Customer turnover" everywhere').toEqual([]);
});

test('the customers page asks what the server asks: the bills, and with the customer card also whoever keeps the customers', () => {
  const role = ['customers.manage', 'customers.bills']; // CUSTOMER-ROLE-2800: named always, in force only while the customers are on
  for (const [area, bills, manage] of [['electricity', 'energy.bills', 'energy.manage'], ['water', 'water.bills', 'water.manage']] as const) {
    applyCustomers(false);
    expect(infraPageNeeds(area, 'customers'), 'off: the bills').toEqual([bills, 'customers.bills']);
    expect(needOf(`#/infra/${area}/customers`)).toEqual([bills, 'customers.bills']);
    applyCustomers(true);
    expect(infraPageNeeds(area, 'customers')).toEqual([bills, manage, ...role]);
    expect(needOf(`#/infra/${area}/customers`), 'the page access editor says the same').toEqual([bills, manage, ...role]);
    expect(infraPageNeeds(area, 'bills'), 'an amount stays with the permissions of the amounts').toEqual([bills, 'customers.bills']);
    applyCustomers(false);
  }
  expect(infraPageNeeds('electricity', 'meters')).toEqual(['energy.view']);
  expect(infraPageNeeds('water', 'settings')).toEqual(['water.manage']);
  expect(infraEntryHref('electricity', () => true), 'a row nobody configured opens on its built-in page').toBeNull();
});

test('the role "customer management" opens on the accounts, and on nothing while the customers are off', () => {
  const holds = (...held: string[]) => (p: string) => held.includes(p);
  for (const [area, view] of [['electricity', 'energy.view'], ['water', 'water.view']] as const) {
    const tab = `#/infra/${area}/meters`;
    applyCustomers(true);
    expect([tabAllowed(tab, holds('customers.manage')), infraEntryHref(area, holds('customers.manage'))]).toEqual([true, `#/infra/${area}/accounts`]);
    expect(infraEntryHref(area, holds(view, 'customers.manage')), 'whoever sees the meters opens on them').toBeNull();
    applyCustomers(false);
    expect([tabAllowed(tab, holds('customers.manage', 'customers.bills')), infraEntryHref(area, holds('customers.manage', 'customers.bills'))]).toEqual([false, null]);
  }
});

test('a place that passed on in two steps is one row: its last step', () => {
  const t = (id: string, side: Turnover['side'], holding: string | null): Turnover => ({
    id, created_at: '', side, customer: null, next: null, ends_on: '2026-01-31', starts_on: null, finals: [], opened: [], undo: { possible: false, why: [], permanent: [] },
    place: holding ? { holding_id: holding, unit_id: 'u', floor_id: null, label: '1', kind: 'shop', unit_name: null, floor_name: '', building_id: 'b', building_name: '' } : null,
  });
  // the server's list: the newest first
  expect(lastTurns([t('c', 'leaving', 'h1'), t('b', 'entering', 'h2'), t('a', 'leaving', 'h1'), t('x', 'leaving', null), t('y', 'leaving', null)]).map((x) => x.id)).toEqual(['c', 'b', 'x', 'y']);
});
