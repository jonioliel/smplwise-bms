import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Locator, type Page } from '@playwright/test';
import type { DemoControl } from '../src/api/automations-demo';
import { gotoApp } from './helpers/app-ready';
import { permissionLabels } from './helpers/permission-labels';
import { settle } from './helpers/settle';
import type { Lang } from './page-access-fixtures';
import { at, installPageAccessMock } from './page-access-mock';

// ACCESS-NAMES-AUTOMATIONS-2780: the users page and the role cards name permissions in the reader's language and never name the platform
// underneath; the automations screens say "not synced yet" before the first sync. Every name here is invented.
//   npx playwright test tests/access-names-2780.spec.ts --workers=1        (SW_EVIDENCE=1: also the pictures of the evidence folder)

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'ACCESS-NAMES-AUTOMATIONS-2780');
const PLATFORM = /Home[\s-]*Assistant|\bHA\b|\bIngress\b/;
const CODE = /\b[a-z][a-z_]*(?:\.[a-z][a-z_]*)+\b/;
const LOOKS = [['he', 'light'], ['he', 'dark'], ['en', 'light']] as const;

async function picture(page: Page, name: string) {
  if (process.env.SW_EVIDENCE !== '1') return;
  mkdirSync(OUT, { recursive: true });
  await settle(page);
  await page.screenshot({ path: path.join(OUT, `${name}-${test.info().project.name}.png`) });
}
/** What a person reads: the rendered text, shadow roots included. */
const words = (l: Locator) => l.evaluate((el) => {
  const read = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? '';
    if (n instanceof HTMLStyleElement || n instanceof HTMLScriptElement) return '';
    const kids = n instanceof HTMLSlotElement ? [] : [...((n as Element).shadowRoot?.childNodes ?? []), ...n.childNodes];
    return kids.map(read).join(' ');
  };
  return read(el).replace(/\s+/g, ' ');
});

const page_ = (page: Page) => page.locator('system-access');
const ROLE = { custom: false, system_role: false, sensitive_included: [] as string[], sensitive_missing: ['video.export', 'door.unlock'] };
const roles = (lang: Lang) => ({
  roles: [
    { ...ROLE, id: 'viewer', name: lang === 'en' ? 'Viewer' : 'צופה', permissions: ['map.read', 'entity.state.read', 'video.live'] },
    { ...ROLE, id: 'operator', name: lang === 'en' ? 'Operator' : 'מפעיל', permissions: ['map.read', 'video.live', 'video.playback', 'events.read', 'ha.entity.control', 'rules.ha_notify'] },
    // a role kept from an older version: it holds a permission this server has no name for
    { ...ROLE, id: 'night', name: lang === 'en' ? 'Night guard' : 'שומר לילה', permissions: ['video.live', 'zz.retired'], custom: true },
  ],
  labels: permissionLabels(lang), sensitive: ['video.export', 'door.unlock'], system_permissions: [], delegable_roles: [], can_manage_roles: true, delegated: false,
});

for (const [lang, scheme] of LOOKS) {
  test(`the users page names people and rights, not the platform underneath (${lang} ${scheme})`, async ({ page }) => {
    await installPageAccessMock(page, { lang, extra: { 'access/roles': roles(lang) } });
    await gotoApp(page, at('/system/access', scheme));
    await expect(page_(page).locator('sw-table').first()).toBeVisible();
    await picture(page, `users-${lang}-${scheme}`);
    expect(await words(page_(page))).not.toMatch(PLATFORM);
    await page_(page).locator('sw-table tbody tr, sw-table [data-card-row], sw-table [role="button"]').first().click();
    await expect(page_(page).locator('[data-user-drawer]')).toBeVisible();
    await picture(page, `user-${lang}-${scheme}`);
    expect(await words(page_(page).locator('[data-user-drawer]'))).not.toMatch(PLATFORM);
  });

  test(`a role card lists the names of its permissions, and counts one that has no name (${lang} ${scheme})`, async ({ page }) => {
    await installPageAccessMock(page, { lang, extra: { 'access/roles': roles(lang) } });
    await gotoApp(page, at('/system/access?tab=roles', scheme));
    const card = (id: string) => page_(page).locator(`[data-role-card="${id}"]`);
    await expect(card('viewer')).toContainText(lang === 'en' ? 'Live video' : 'שידור חי');
    await expect(card('night')).toContainText(lang === 'en' ? 'one more permission without a name' : 'הרשאה נוספת ללא שם');
    for (const id of ['viewer', 'operator', 'night']) {
      const text = await words(card(id));
      expect(text, id).not.toMatch(PLATFORM);
      expect(text, id).not.toMatch(CODE);
    }
    await picture(page, `roles-${lang}-${scheme}`);
  });
}

test('the permissions of a role are offered by name in its editor', async ({ page }) => {
  await installPageAccessMock(page, { extra: { 'access/roles': roles('he') } });
  await gotoApp(page, at('/system/access?tab=roles'));
  await page_(page).locator('[data-role-card="night"] [data-role-edit]').click();
  const editor = page_(page).locator('[data-role-perm="map.read"]');
  await expect(editor).toBeAttached();
  expect(await words(page_(page).locator('sw-dialog[open]').first())).not.toMatch(CODE);
});

// ---------------------------------------------------------------- the automations before the first sync (demo mode, no backend)

async function openAutomations(page: Page, hash: string, control: DemoControl, scheme: 'light' | 'dark' = 'light') {
  await page.route('**/api/v1/**', (route) => route.abort());
  await page.addInitScript((c) => localStorage.setItem('sw.demo.automations', JSON.stringify(c)), control);
  await gotoApp(page, at(hash, scheme));
}
const automations = (page: Page) => page.locator('devices-automations');

for (const scheme of ['light', 'dark'] as const) {
  test(`the list before the first sync says so and offers to try again, not "no automations" (${scheme})`, async ({ page }) => {
    await openAutomations(page, '/devices/automations', { neverSynced: true }, scheme);
    const box = automations(page).locator('[data-auto-state="never-synced"]');
    await expect(box).toContainText('עוד לא סונכרן');
    await expect(box).toContainText('הרשימה תופיע כאן אחרי הסנכרון הראשון.');
    await expect(box.locator('[data-auto-retry]')).toBeVisible();
    await expect(automations(page).locator('[data-auto-state="empty"], [data-auto-banner="stale"]')).toHaveCount(0);
    await picture(page, `automations-never-synced-${scheme}`);
  });
}

test('the scenes and the scripts say the same, and an unreachable platform is one strip beside it', async ({ page }) => {
  await openAutomations(page, '/devices/automations/scenes', { neverSynced: true, offline: true });
  await expect(automations(page).locator('[data-auto-state="never-synced"]')).toContainText('עוד לא סונכרן');
  await expect(automations(page).locator('[data-auto-banner="offline"]')).toHaveText(/תשתית המערכת אינה זמינה כרגע\.\s*$/);
  await expect(automations(page).locator('[data-auto-retry], [data-banner-retry]')).toHaveCount(1);
  await picture(page, 'automations-never-synced-offline');
  await page.evaluate(() => { location.hash = '#/devices/automations/scripts'; });
  await expect(automations(page).locator('[data-auto-state="never-synced"]')).toBeVisible();
});

test('trying again reads the list: once it was synced the automations are there', async ({ page }) => {
  await openAutomations(page, '/devices/automations', { neverSynced: true });
  await expect(automations(page).locator('[data-auto-state="never-synced"]')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('sw.demo.automations', '{}'));
  await automations(page).locator('[data-auto-retry]').click();
  await expect(automations(page).locator('[data-auto-grid]')).toBeVisible();
  await expect(automations(page).locator('[data-auto-state]')).toHaveCount(0);
});

test('the settings card shows the last sync as not done yet, not as a missing row', async ({ page }) => {
  await openAutomations(page, '/system/automations', { neverSynced: true });
  const card = page.locator('system-automations [data-card="status"]');
  await expect(card).toContainText('סנכרון אחרון');
  await expect(card).toContainText('עוד לא סונכרן');
  await card.scrollIntoViewIfNeeded();
  await picture(page, 'automations-settings-never-synced');
});
