import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import type { TenantsSettings } from '../src/api/tenants';

// TENANTS-ANSWERS-A-2690 evidence: the owner's answers of 16.12 in the EXISTING Tenant Relations settings screen (Settings > Tenant
// Relations) on the REAL build against a mocked settings route - the new groups "the gate: limits and timeouts" and "resident page and
// invitation", the new rows of "phone pairing" and "messages", each with its range and its plain explanation; a value out of range is
// refused before saving. Nothing scrolls sideways; desktop 1440x900, tablet 1024x768, phone 390x844. Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-settings-answers-a-2690.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/answers-a-2690');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.configure', 'system.configure', 'notices.view'];

const int = (key: string, d: number, min: number, max: number, who: 'mgmt' | 'sys', zero_ok = false, per_building = false) =>
  ({ key, default: d, type: 'int' as const, who, per_building, min, max, zero_ok });
const bool = (key: string, d: boolean, who: 'mgmt' | 'sys' = 'mgmt') => ({ key, default: d, type: 'bool' as const, who, per_building: false });
const SCHEMA = [
  { key: 'site.kind', default: 'residential', type: 'choice' as const, who: 'sys' as const, per_building: true, choices: ['residential', 'commercial', 'mixed'] },
  int('pairing.devices_per_phone', 2, 1, 10, 'mgmt'),
  bool('pairing.approval', false),
  int('pairing.code_allowance_day', 120, 10, 1000, 'sys'),
  int('pairing.pending_max', 3, 1, 20, 'mgmt', true),
  int('messages.whatsapp_ceiling_pct', 70, 20, 75, 'sys'),
  bool('messages.whatsapp_inbound', false),
  bool('messages.whatsapp_reminders', false),
  int('invite.per_card_day', 1, 1, 10, 'mgmt'),
  bool('invite.resend', true),
  { key: 'page.name', default: '', type: 'text' as const, who: 'mgmt' as const, per_building: false, max_len: 40 },
  bool('page.show_our_logo', true),
  bool('page.show_developer_logo', true),
  bool('page.show_site_name', true),
  int('gate.join_per_10min', 20, 5, 200, 'sys'),
  int('gate.join_per_day', 100, 20, 2000, 'sys'),
  int('gate.tracking_size', 20000, 5000, 200000, 'sys'),
  { key: 'gate.tracking_full', default: 'shared_slow', type: 'choice' as const, who: 'sys' as const, per_building: false, choices: ['shared_slow', 'drop_oldest'] },
  int('gate.request_ms', 3000, 2000, 10000, 'sys'),
  int('gate.slow_request_ms', 1500, 1000, 5000, 'sys'),
  int('gate.upload_s', 30, 10, 120, 'sys'),
];
const doc = (): TenantsSettings => ({
  revision: 3,
  switches: { enabled: true, gate_enabled: true, gate_prefix: 'home', gate_browser: true },
  values: Object.fromEntries(SCHEMA.map((s) => [s.key, s.default])),
  buildings: {},
  schema: SCHEMA as unknown as TenantsSettings['schema'],
  can: { mgmt: true, sys: true, mgmt_buildings: ['b1'] },
  places: [{ id: 'b1', name: 'בניין הדקל', site_name: 'אתר לדוגמה' }],
});

async function install(page: Page): Promise<Array<Record<string, unknown>>> {
  const puts: Array<Record<string, unknown>> = [];
  await installGeneratorMock(page, { perms: PERMS, count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  let d = doc();
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'tenants/settings' && req.method() === 'GET') return json(route, d);
    if (p === 'tenants/settings' && req.method() === 'PUT') {
      const b = req.postDataJSON() as { revision: number; values?: Record<string, unknown> };
      puts.push(b);
      d = { ...d, revision: d.revision + 1, values: { ...d.values, ...(b.values ?? {}) } };
      return json(route, d);
    }
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  return puts;
}

async function noSidewaysScroll(page: Page) {
  const over = await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
}

async function group(page: Page, g: string) {
  const root = page.locator('system-tenants');
  await root.locator('select[data-group]').selectOption(g);
  await expect(root.locator(`.card[data-group="${g}"]`)).toBeVisible();
  return root;
}

test.describe('Tenant Relations settings - the owner\'s answers of 16.12', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('the gate group: limits, the tracking table and the timeouts with their explanation', async ({ page }) => {
    await install(page);
    await page.goto(url('/system/tenants'));
    const root = await group(page, 'gate');
    for (const k of ['gate.join_per_10min', 'gate.join_per_day', 'gate.tracking_size', 'gate.tracking_full', 'gate.request_ms', 'gate.slow_request_ms', 'gate.upload_s']) {
      await expect(root.locator(`[data-row="${k}"]`)).toBeVisible();
    }
    await expect(root.locator('[data-row="gate.request_ms"]')).toContainText('זמן המתנה הוא הזמן');
    await expect(root.locator('[data-row="gate.request_ms"]')).toContainText('2000–10000');
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `settings-gate-${test.info().project.name}.png`) });
  });

  test('the resident page and invitation group; a change is saved with the revision', async ({ page }) => {
    const puts = await install(page);
    await page.goto(url('/system/tenants'));
    const root = await group(page, 'page');
    for (const k of ['invite.per_card_day', 'invite.resend', 'page.name', 'page.show_our_logo', 'page.show_developer_logo', 'page.show_site_name']) {
      await expect(root.locator(`[data-row="${k}"]`)).toBeVisible();
    }
    await expect(root.locator('[data-row="page.name"]')).toContainText('ריק = הבניין שלי');
    await root.locator('input[data-setting="page.name"]').fill('הבית במגדלים');
    await root.locator('input[data-setting="page.name"]').press('Tab');
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `settings-page-${test.info().project.name}.png`) });
    await root.locator('sw-button[data-settings-save]').click();
    await expect.poll(() => puts.length).toBe(1);
    expect(puts[0]).toMatchObject({ revision: 3, values: { 'page.name': 'הבית במגדלים' } });
  });

  test('phone pairing: waiting phones with "0 = no limit"; messages: resident WhatsApp and reminders off by default; a value out of range is refused', async ({ page }) => {
    await install(page);
    await page.goto(url('/system/tenants'));
    let root = await group(page, 'pairing');
    await expect(root.locator('[data-row="pairing.pending_max"]')).toContainText('0 = ללא הגבלה');
    await root.locator('input[data-setting="pairing.pending_max"]').fill('25');
    await expect(root.locator('input[data-setting="pairing.pending_max"]')).toHaveAttribute('aria-invalid', 'true');
    await expect(root.locator('sw-button[data-settings-save]')).toHaveAttribute('disabled', '');
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `settings-pairing-${test.info().project.name}.png`) });
    root = await group(page, 'messages');
    await expect(root.locator('[data-row="messages.whatsapp_inbound"]')).toContainText('מילת ההסרה עובדת תמיד');
    await expect(root.locator('[data-row="messages.whatsapp_reminders"]')).toContainText('עד שתי הודעות');
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `settings-messages-${test.info().project.name}.png`) });
  });
});
