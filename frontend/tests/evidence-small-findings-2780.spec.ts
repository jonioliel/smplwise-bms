import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { settle } from './helpers/settle';

// SMALL-FINDINGS-2780, on the REAL build against a mocked backend, Hebrew and English, on a phone: the three steps of the tenants file import.
// Every step's word stands inside its own key, on one line (360 px wide too).
// Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-small-findings-2780.spec.ts --workers=1
// Screenshots: test-results/small-findings-2780/, or docs/design/evidence/SMALL-FINDINGS-2780/ with SW_WRITE_EVIDENCE=1 (SW_STAGE=before names
// the pictures of the build before the change).
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SW_WRITE_EVIDENCE === '1' ? path.resolve(HERE, '../../docs/design/evidence/SMALL-FINDINGS-2780') : path.resolve(HERE, '../test-results/small-findings-2780');
const STAGE = process.env.SW_STAGE || 'after';
const NOW = '2027-03-01T08:00:00Z';
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
type Lang = 'he' | 'en';

async function english(page: Page, lang: Lang) {
  if (lang !== 'en') return;
  await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
  await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
}
async function shoot(page: Page, name: string) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${STAGE}.png`) });
}

// ---------------------------------------------------------------- the steps of the tenants file import

const PHONES = [{ width: 360, height: 640 }, { width: 390, height: 844 }];

async function openImport(page: Page, lang: Lang) {
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  await english(page, lang);
  await page.route('**/api/v1/notices**', (r) => json(r, { notices: [], can: { view: true, manage: false, manage_all: false, push: false, boards: false, configure: false }, now: NOW,
    defaults: { default_days: 7, default_severity: 'info', push_default: 'by_severity' } }));
  const floors = [0, 1, 2].map((level) => ({ id: `f${level}`, name: `קומה ${level}`, level, removable: false, units: [1, 2].map((i) => ({ id: `u${level}-${i}`, label: `${level}${i}`, kind: 'apartment',
    cards: 0, revision: 1, floor_id: `f${level}`, entrance: '', sort_order: 0, state: 'empty', area_centi: null })) }));
  await page.route('**/api/v1/tenants/**', (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'tenants/summary') {
      return json(route, { kind: 'residential', buildings: [{ id: 'b1', name: 'בניין הדקל', site_id: 's1', site_name: 'אתר לדוגמה', kind: 'residential', floors: 3, units: 6, cards: 0, occupied: 0,
        committee: false, can_manage: true, sees_phones: false }],
      can: { view: true, manage: true, structure: true, phones: false, file: false, file_export: false, reveal: false, messages_send: false, messages_urgent: false, receipts: false, inbox: false,
        inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: true } });
    }
    if (p === 'tenants/buildings/b1/structure/editor') {
      return json(route, { building_id: 'b1', building_name: 'בניין הדקל', site_kind: 'residential', revision: 'r1', can_edit: true, can_manage: true, units: 6, cards: 0, floors,
        limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 } });
    }
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  await page.goto(url('/tenants/structure'));
  const s = page.locator('sw-app tenants-index tenants-structure');
  await expect(s.locator('[data-structure-building]')).toBeAttached({ timeout: 30_000 });
  await s.locator('[data-structure-mode] [data-mode="import"]').click();
  return s.locator('tenants-import [data-import-steps]');
}

for (const lang of ['he', 'en'] as const) {
  for (const size of PHONES) {
    test(`${lang} ${size.width}x${size.height}: every step of the file import stands inside its key`, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile', 'a phone size');
      await page.setViewportSize(size);
      const steps = await openImport(page, lang);
      await expect(steps.locator('[data-step-key="will"]')).toBeVisible();
      for (const name of ['will', 'file'] as const) { // the chosen key is semibold, so each of the outer ones is measured at its widest
        await steps.locator(`[data-step-key="${name}"]`).click();
        await settle(page);
        if (name === 'will') await shoot(page, `import-steps-${lang}-${size.width}`);
        const drawn = await steps.evaluate((el) => [...el.shadowRoot!.querySelectorAll('button')].map((b) => {
          const [key, word] = [b.getBoundingClientRect(), b.querySelector('.l')!.getBoundingClientRect()];
          return { word: b.textContent!.trim(), room: Math.round(Math.min(word.left - key.left, key.right - word.right)), top: Math.round(key.top) };
        }));
        for (const d of drawn) expect.soft(d.room, `"${d.word}" stands inside its key (chosen: ${name})`).toBeGreaterThanOrEqual(4);
        expect.soft(new Set(drawn.map((d) => d.top)).size, `the keys stand on one line (chosen: ${name})`).toBe(1);
      }
      await expectNoSidewaysScroll(page);
    });
  }
}
