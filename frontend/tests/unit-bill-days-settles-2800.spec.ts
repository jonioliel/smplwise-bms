import { expect, test } from '@playwright/test';
import { accessOf } from '../src/water/access';

// RELEASE-2800-TRAIN: that days stay without a bill is said by the permission of the bills itself; the server asks for it (test_customer_role_2800.py).
//   npx playwright test -c playwright.unit.config.ts tests/unit-bill-days-settles-2800.spec.ts --workers=1
type Status = Parameters<typeof accessOf>[0];
const status = (rights: Partial<Status>) => ({ enabled: true, can_view: false, can_manage: false, can_configure: false, can_ack: false, can_bills: false, meters: 1, ...rights }) as Status;

test('only the permission of the bills settles days, also beside the management', () => {
  expect(accessOf(status({ can_bills: true })).settles).toBe(true);
  expect(accessOf(status({ can_view: true, can_manage: true })).settles).toBe(false);
});
