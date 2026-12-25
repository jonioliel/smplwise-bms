import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { residents } from './customer-card-residents-mock';
import { installGeneratorMock, url } from './generator-mocks';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { nameOf, unitTypes } from './helpers/unit-types';
import { settlePage } from './pixel-settle';

// COUNT-BY-TYPE-2810 on the real screens against mocked answers (an invented mixed building): the count over the results says residents or
// businesses by the type of their units, a unit's own line too, and the setting stands above the unit types and is stored at once. The
// server's rule: smplwise_vms/backend/tests/test_count_by_type_2810.py. Pictures (SW_SHOTS=<folder>): <name>-<stage>-<size>.png.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-count-by-type-2810.spec.ts
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SW_SHOTS ? path.resolve(HERE, process.env.SW_SHOTS) : '';
const STAGE = process.env.SW_STAGE || 'after';
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function shot(page: Page, info: TestInfo, name: string) {
  if (!OUT) return;
  fs.mkdirSync(OUT, { recursive: true });
  await settlePage(page);
  await page.screenshot({ path: path.join(OUT, `${name}-${STAGE}-${info.project.name}.png`) });
}
async function noScroll(page: Page, what: string) {
  const main = await page.evaluate(() => {
    const m = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
    return [document.documentElement.scrollHeight - window.innerHeight, m ? m.scrollHeight - m.clientHeight : 0];
  });
  expect(main, `${what}: nothing scrolls`).toEqual([0, 0]);
  await expectNoSidewaysScroll(page, what);
}

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const PEOPLE = [['דנה כהן', 'apartment', '4'], ['מאפיית הדקל', 'shop', '1'], ['משה לוי', 'apartment', '7']] as const;
async function search(page: Page, of: readonly (typeof PEOPLE)[number][]) {
  await page.route('**/api/v1/tenants/buildings/b1/cards/search', (route) => json(route, {
    total: of.length, people: of.length, businesses: of.filter((p) => p[1] === 'shop').length, offset: 0, limit: 20,
    rows: of.map(([name, type, label], i) => ({
      id: `r${i}`, unit_id: `x${i}`, name, role: 'tenant', phone_masked: '••••••12', wa_consent: 'yes', lives_from: null, lives_until: null, lang: 'he', revision: 1,
      app: { state: 'none', link_sent_at: null, devices: 0 }, unit_label: label, unit_name: nameOf(type, label), floor_id: 'f1', floor_name: 'קומה 1', floor_level: 1, status: 'current', channel: 'wa', removed: false, removed_at: null,
    })) }));
}

for (const lang of ['he', 'en'] as const) {
  const say = lang === 'he' ? ['2 דיירים ועסק אחד', '2 דיירים', 'עסק אחד'] : ['2 residents and 1 business', '2 residents', '1 business'];
  const lists = [PEOPLE, PEOPLE.filter((p) => p[1] !== 'shop'), PEOPLE.filter((p) => p[1] === 'shop')];
  test(`${lang}: the count over the results is worded by the type of the units`, async ({ page }, info) => {
    await residents(page, false, lang);
    for (const [i, list] of lists.entries()) {
      await search(page, list);
      await page.goto('about:blank');
      await page.goto(url('/tenants/residents'));
      const s = page.locator('sw-app tenants-residents');
      await expect(s.locator('.kpis')).toBeAttached({ timeout: 30_000 });
      const box = s.locator('sw-field[data-search] input');
      await box.fill('ל');
      await expect(s.locator('[data-results-count]')).toBeVisible();
      if (i === 0) {
        await expectNoSidewaysScroll(page, 'the results');
        await shot(page, info, `results-${lang}`);
      }
      await expect(s.locator('[data-results-count]')).toHaveText(say[i]);
    }
  });
}

async function settings(page: Page, count = 'by_type') {
  let value = count;
  const puts: unknown[] = [];
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.manage', 'tenants.configure', 'system.configure'], count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'mixed', tenants_count: value } as unknown as { tickets: boolean } });
  await page.route('**/api/v1/tenants/**', (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'tenants/unit-types') return json(route, unitTypes());
    if (p !== 'tenants/settings') return json(route, { code: 'not_found', user_message: 'x', details: {} }, 404);
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as { values: Record<string, string> };
      puts.push(body);
      value = body.values['count.words'];
    }
    return json(route, { revision: 3 + puts.length, switches: { enabled: true, gate_enabled: true, gate_prefix: 'home', gate_browser: true }, values: { 'site.kind': 'mixed', 'count.words': value }, buildings: {},
      schema: [{ key: 'site.kind', default: 'residential', type: 'choice', who: 'sys', per_building: true, choices: ['residential', 'commercial', 'mixed'] },
        { key: 'count.words', default: 'by_type', type: 'choice', who: 'mgmt', per_building: false, choices: ['by_type', 'one_word'] }],
      can: { mgmt: true, sys: true, mgmt_buildings: ['b1'] }, places: [{ id: 'b1', name: 'מגדל הדקל', site_name: 'אתר לדוגמה' }] });
  });
  await page.goto(url('/system/tenants?group=types'));
  const s = page.locator('sw-app system-tenants');
  await expect(s.locator('[data-type-row]').first()).toBeVisible({ timeout: 30_000 });
  return { s, puts };
}

test('settings: the choice stands above the unit types, nothing scrolls, and it is stored at once', async ({ page }, info) => {
  const { s, puts } = await settings(page);
  await shot(page, info, 'settings');
  const row = s.locator('[data-row="count.words"]');
  await expect(row).toContainText('ספירה ברשימות');
  await noScroll(page, 'the unit types');
  await row.locator('[data-choice="one_word"]').click();
  await expect(row.locator('[data-count-note]')).toHaveText('ההגדרות נשמרו');
  expect(puts).toEqual([{ revision: 3, values: { 'count.words': 'one_word' } }]);
  await expect(row.locator('[data-choice="one_word"]')).toHaveAttribute('aria-pressed', 'true');
  await noScroll(page, 'after the choice');
});
