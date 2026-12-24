import { expect, test } from '@playwright/test';
import { session } from '../src/api/session';
import { energyAccess } from '../src/electricity/access';
import { accessOf } from '../src/water/access';

// RELEASE-2800-TRAIN: that days stay without a bill is said by the permission of the bills itself; the server asks for it (test_customer_role_2800.py).
//   npx playwright test -c playwright.unit.config.ts tests/unit-bill-days-settles-2800.spec.ts --workers=1
type Status = Parameters<typeof accessOf>[0];
const status = (rights: Partial<Status>) => ({ enabled: true, can_view: false, can_manage: false, can_configure: false, can_ack: false, can_bills: false, meters: 1, ...rights }) as Status;

test('only the permission of the bills settles days, also beside the management', () => {
  expect(accessOf(status({ can_bills: true })).settles).toBe(true);
  expect(accessOf(status({ can_view: true, can_manage: true })).settles).toBe(false);
});

test('electricity: held for the whole installation, as the route asks; in one building it is not enough', () => {
  const was = { ...session };
  const holds = (installation: string[], any: string[]) => {
    Object.assign(session, { mode: 'api', me: { permissions_installation: installation, permissions_any: any } as unknown as typeof session.me });
    const { view, settles } = energyAccess();
    return { view, settles };
  };
  try {
    expect(holds(['energy.view', 'energy.bills'], ['energy.view', 'energy.bills'])).toEqual({ view: true, settles: true });
    expect(holds(['energy.view'], ['energy.view', 'energy.bills'])).toEqual({ view: true, settles: false });
    expect(holds(['energy.view', 'energy.manage'], ['energy.view', 'energy.manage'])).toEqual({ view: true, settles: false });
  } finally {
    Object.assign(session, was);
  }
});
