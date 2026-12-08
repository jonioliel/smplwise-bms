import { test, expect, type Page, type TestInfo, type Route } from '@playwright/test';
import fs from 'node:fs';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// UTIL-FOLLOWUPS-2580: the screens of the review follow-ups, against mocked backends only (invented meters, alerts and rates; no device):
//  - the water alert log in pages (130 older closed alerts after the fixture's four; desktop: the pager and "older alerts", phone: the
//    button at the end of the list);
//  - the water settings' card "יומן ההתראות" (how long a closed alert is kept);
//  - the water accounts' running amount labelled "הערכה";
//  - the electricity VAT card with a scheduled rate (added through the dialog, the demo backend) and the delete of an unused rate;
//  - the temperature settings' HACCP coverage threshold (system administrator; read-only for a module manager).
// Screenshots: ../docs/evidence/UTIL-FOLLOWUPS-2580/<UFU_PHASE or "after">/<name>-<scheme>-<project>.png (UFU_PHASE=before on the base
// build gives the "before" set; a check that needs the change is skipped there). Projects: desktop and mobile.
//   SW_BASE_URL=http://127.0.0.1:4206/ npx playwright test tests/evidence-util-followups-2580.spec.ts --project=desktop --project=mobile --workers=2

const PHASE = process.env.UFU_PHASE || 'after';
const AFTER = PHASE === 'after';
const DIR = `../docs/evidence/UTIL-FOLLOWUPS-2580/${PHASE}`;
const SCHEMES = ['light', 'dark'] as const;
const phone = (info: TestInfo) => info.project.name === 'mobile';

async function shot(page: Page, info: TestInfo, name: string, scheme: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${DIR}/${name}-${scheme}-${info.project.name}.png` });
}

test.describe.configure({ timeout: 300_000 });

test.describe('UTIL-FOLLOWUPS-2580', () => {
  test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

  for (const scheme of SCHEMES) {
    test(`water alert log in pages (${scheme})`, async ({ page }, info) => {
      await installWaterMock(page, { history: 130 });
      await page.goto('about:blank');
      await page.goto(waterUrl('/infra/water/alerts', 'classic', scheme));
      await expect(page.locator('[data-water="alerts"][data-state="ready"]').first()).toBeVisible({ timeout: 90_000 });
      await page.locator('[data-alert-filter] [data-f="all"]').click();
      await page.waitForTimeout(800);
      await shot(page, info, 'water-alerts-all', scheme);
      if (AFTER) {
        await expect(page.locator('[data-t-closed]')).toHaveText('2'); // the server's count, not the loaded rows'
        if (phone(info)) {
          const more = page.locator('[data-alerts-rows] [data-alerts-more]');
          await expect(more).toBeVisible();
          await more.scrollIntoViewIfNeeded();
          await shot(page, info, 'water-alerts-more', scheme);
          await more.click();
          await expect(page.locator('[data-alerts-rows] [data-alert]')).toHaveCount(134);
        } else {
          const pager = page.locator('[data-alerts-pager]');
          await expect(pager).toBeVisible();
          // RELEASE-2580-TRAIN gate run 1 (spec lint): polled - the layout settles after the pager appears (no page scroll)
          await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(2);
        }
      }
    });

    test(`water settings: the alert log card (${scheme})`, async ({ page }, info) => {
      await installWaterMock(page);
      await page.goto('about:blank');
      await page.goto(waterUrl('/infra/water/settings?set=alerts', 'classic', scheme));
      await expect(page.locator('[data-water="settings"]').first()).toBeVisible({ timeout: 90_000 });
      if (AFTER) await expect(page.locator('[data-card="alert-log"] [data-log-keep]')).toHaveValue('730');
      await page.waitForTimeout(600);
      if (AFTER && phone(info)) await page.locator('[data-card="alert-log"]').scrollIntoViewIfNeeded();
      await shot(page, info, 'water-settings-alerts', scheme);
    });

    test(`water accounts: the running amount is an estimate (${scheme})`, async ({ page }, info) => {
      await installWaterMock(page);
      await page.goto('about:blank');
      await page.goto(waterUrl('/infra/water/accounts', 'classic', scheme));
      await expect(page.locator('[data-water="accounts"][data-state="ready"]').first()).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(800);
      if (AFTER) await expect(page.locator('[data-tile="amount"] [data-estimate]')).toBeVisible();
      await shot(page, info, 'water-accounts', scheme);
      await page.goto(waterUrl('/infra/water/accounts/ac1', 'classic', scheme));
      await page.waitForTimeout(1500);
      await shot(page, info, 'water-account', scheme);
    });

    test(`electricity VAT card with a scheduled rate (${scheme})`, async ({ page }, info) => {
      await page.goto('about:blank');
      await page.goto(`/?design=a&skin=classic&scheme=${scheme}#/system/infra/prices`);
      const card = page.locator('[data-card="vat"]');
      await expect(card).toBeVisible({ timeout: 90_000 });
      await card.locator('[data-new-vat]').click();
      await page.locator('[data-vat-input]').fill('19');
      await page.locator('[data-vat-from]').fill('2027-01-01');
      await page.locator('[data-vat-from]').dispatchEvent('change');
      await page.locator('[data-dialog="vat"] [data-save]').click();
      await page.waitForTimeout(800);
      await card.scrollIntoViewIfNeeded();
      await shot(page, info, 'elec-vat', scheme);
      if (AFTER) {
        await expect(card.locator('[data-vat-scheduled]')).toHaveCount(1);
        await expect(card.locator('[data-vat-rate]')).toHaveText(/18/);
        await card.locator('[data-vat-scheduled] [data-vat-delete]').click();
        await page.waitForTimeout(500);
        await shot(page, info, 'elec-vat-delete', scheme);
        await page.locator('sw-confirm-dialog').getByRole('button', { name: /מחיקה|Delete/ }).click();
        await expect(card.locator('[data-vat-scheduled]')).toHaveCount(0);
      }
    });

    for (const who of ['admin', 'manager'] as const) {
      test(`temperature settings: the HACCP threshold, ${who} (${scheme})`, async ({ page }, info) => {
        await installTempMock(page, who === 'admin');
        await page.goto('about:blank');
        await page.goto(`/?design=a&skin=classic&scheme=${scheme}#/system/infra/temperature`);
        await expect(page.locator('[data-temp-settings]')).toBeVisible({ timeout: 90_000 });
        const field = page.locator('[data-set="haccp_min_coverage"]');
        if (AFTER) {
          await expect(field).toHaveValue('90');
          if (who === 'admin') await expect(field).toBeEnabled();
          else await expect(field).toBeDisabled();
          await field.scrollIntoViewIfNeeded();
        } else {
          await page.locator('[data-set="retention_days"]').scrollIntoViewIfNeeded();
        }
        await page.waitForTimeout(400);
        await shot(page, info, `temp-settings-${who}`, scheme);
      });
    }
  }
});

const TEMP = JSON.parse(fs.readFileSync(new URL('./fixtures/temp-settings-2580.json', import.meta.url), 'utf8')) as Record<string, unknown>;

/** The temperature settings screen with an invented installation: the defaults of every rule (the backend's own specs, a JSON copy). */
async function installTempMock(page: Page, admin: boolean): Promise<void> {
  const perms = ['devices.read', 'infra.temperature.manage', 'infra.temperature.ack', ...(admin ? ['system.configure'] : [])];
  const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'me') {
      return json(route, { user: { id: 'u-t', username: 'temp', display_name: 'נועה', source: 'ingress' }, channel: 'local', remote: null, bindings: [],
        permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, bootstrap_state: 'done' });
    }
    if (p === 'me/prefs') return json(route, { prefs: {}, stored: [] });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', 'infra.temperature.enabled': true }, can_edit: false });
    if (p.startsWith('notifications')) return json(route, { unread: 0, items: [] });
    if (p === 'infra/temperature/settings') return json(route, { ...TEMP, can_configure: admin });
    return json(route, { code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: 'mock', details: {} }, 404);
  });
}
