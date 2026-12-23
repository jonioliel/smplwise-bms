import { expect, test } from '@playwright/test';
import { billsAccess, billsOpen, energyAccess } from '../src/electricity/access';
import { applyPageLimits } from '../src/shell/page-gate';

// BILLS-PAGE-ACCESS-2800: the bills beside something else (a customer's card, the turnover) follow the pages of the bills. No page is opened here.
//   npx playwright test -c playwright.unit.config.ts tests/unit-bills-page-access-2800.spec.ts --workers=1

const limit = (...open: string[]) => applyPageLimits({ open, home: '', recordings: false, views: null, sources_limited: false });

test.beforeEach(() => void applyPageLimits(null));
test.afterAll(() => void applyPageLimits(null));

test('nobody limited: the access is the one of the permissions', () => {
  expect([billsOpen(), billsOpen('water')]).toEqual([true, true]);
  expect(billsAccess()).toEqual(energyAccess());
  expect(billsAccess()).toMatchObject({ bills: true, manage: true });
});

test('all the pages of the bills closed: no bills and nothing to change, the meters as before', () => {
  limit('#/tenants/residents', '#/infra/electricity/meters');
  expect([billsOpen(), billsOpen('water')]).toEqual([false, false]);
  expect(billsAccess()).toEqual({ ...energyAccess(), bills: false, manage: false, accounts: false, keeps: false });
});

for (const page of ['accounts', 'bills', 'customers'])
  test(`one page of the bills open (${page}): its bills, the electricity and the water apart`, () => {
    limit('#/tenants/residents', `#/infra/electricity/${page}`);
    expect([billsOpen(), billsOpen('water')]).toEqual([true, false]);
    expect(billsAccess()).toEqual(energyAccess());
    limit('#/tenants/residents', `#/infra/water/${page}`);
    expect([billsOpen(), billsOpen('water')]).toEqual([false, true]);
    expect(billsAccess()).toMatchObject({ bills: false, manage: false });
  });
