import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';

// TENANTS-BOARD-2690: the notice board as the last tab of Tenant Relations, on the REAL build against mocked routes (fake notices only).
// Module off: the rail and the board are today's - the board's own entry and address (#/devices/notices), nothing of the module asked
// for, the same pixels (the pixel-stable test below: its Linux baseline is taken on the test server at the base commit, before this row,
// and must still match after it - see docs/changes/TENANTS-BOARD-2690.md "to run when the runner is back"); a tab address saved while
// the module was on opens the board's own page. Module on: the board is the category's tab #/tenants/board, the old address lands on
// it, a notices-only reader and a notices-only manager work there as before (the list, the compose key), and the site kind's words
// (commercial "פרסום", mixed, English). Nothing scrolls sideways on desktop, tablet and phone.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-board-2690.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-board-2690');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const NOW = '2026-12-15T08:00:00Z';
type Kind = 'residential' | 'commercial' | 'mixed';
const MANAGER = ['notices.view', 'notices.manage'];
const READER = ['notices.view']; // notices.* only: the reader's list, no compose

const notice = (id: string, title: string) => ({
  id, title, body: 'שורה ראשונה של ' + title, severity: 'info', starts_at: '2026-12-15T05:30:00Z', ends_at: '2026-12-20T09:00:00Z', pinned: false, state: 'active',
  dwell_s: null, when_text: null, published_at: '2026-12-15T05:40:00Z', updated_at: NOW, boards: [], read: true, audience: { everyone: true }, status: 'published', reads: 3,
});
const NOTICES = [notice('n1', 'ניקיון חדר המדרגות ביום ראשון'), notice('n2', 'בדיקת גלאי עשן בקומה 3')];
const CAN = (manage: boolean) => ({ view: true, manage, manage_all: manage, push: false, boards: false, configure: false });
const SUMMARY = (kind: Kind) => ({
  kind,
  buildings: [{ id: 'b1', name: 'בניין הדקל', site_id: 's1', site_name: 'אתר לדוגמה', kind, floors: 0, units: 0, cards: 0, committee: false, can_manage: true, sees_phones: false }],
  can: { view: true, manage: true, structure: false, phones: false, file: false, file_export: false, reveal: false, messages_send: false, messages_urgent: false, receipts: false,
    inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: false },
});

async function install(page: Page, o: { on: boolean; kind?: Kind; perms: string[]; lang?: 'en' }): Promise<string[]> {
  const kind = o.kind ?? 'residential';
  const manage = o.perms.includes('notices.manage');
  const tenantsCalls: string[] = [];
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: o.perms, count: 0, modules: { tickets: false, notices: true, tenants: o.on, tenants_kind: kind } as unknown as { tickets: boolean } });
  if (o.lang === 'en') {
    // the English session as the interface keeps it: the stored choice and the account preference (registered after the mock layer so it wins)
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
  }
  await page.route('**/api/v1/notices**', (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'notices' && req.method() === 'GET') {
      if (u.searchParams.get('scope') === 'all' && !manage) return json(route, { code: 'forbidden', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 403);
      return json(route, { notices: NOTICES, can: CAN(manage), now: NOW, defaults: { default_days: 7, default_severity: 'info', show_places_tree: false } });
    }
    if (p === 'notices/boards') return json(route, { boards: [], full: false });
    if (p === 'notices/audience/options') return json(route, { floors: [], areas: [], groups: [], roles: [] });
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  await page.route('**/api/v1/tenants/**', (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    tenantsCalls.push(p);
    if (!o.on) return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
    if (p === 'tenants/summary') return json(route, SUMMARY(kind));
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  return tenantsCalls;
}

const go = (page: Page, hash: string) => page.goto(url(hash));
const entry = (page: Page, id: string) => page.locator(`sw-app [data-nav="${id}"]`).first();
const board = (page: Page) => page.locator('sw-app devices-notices');
// a notice's title as the reader sees it (the phone draws the list as cards and keeps the desktop table's cells hidden)
const title = (page: Page, text: string) => board(page).getByText(text).filter({ visible: true }).first();
const areaTabs = (page: Page) => page.locator('sw-app sw-tabs[data-area-tabs]').first().locator('[role="tab"]');
const phone = () => test.info().project.name === 'mobile';

async function noSidewaysScroll(page: Page) {
  const over = await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
}

async function shot(page: Page, name: string) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${test.info().project.name}.png`) });
}

const noBaseline = (info: { snapshotPath: (...name: string[]) => string; config: { updateSnapshots: string } }, name: string) =>
  !['all', 'changed'].includes(info.config.updateSnapshots) && !fs.existsSync(info.snapshotPath(name));

test.describe('Tenant Relations: the notice board tab', () => {
  test('module off: the board keeps its own entry, address and screen, and nothing of the module is asked for', async ({ page }) => {
    const calls = await install(page, { on: false, perms: MANAGER });
    await go(page, '/devices/notices');
    await expect(title(page, 'ניקיון חדר המדרגות ביום ראשון')).toBeVisible();
    await expect(board(page).locator('[data-compose]')).toBeVisible();
    await expect(page).toHaveURL(/#\/devices\/notices$/);
    await expect(page.locator('sw-app [data-nav="tenants"]')).toHaveCount(0);
    await expect(entry(page, 'notices')).toHaveAttribute('aria-current', 'page');
    await noSidewaysScroll(page);
    await shot(page, 'off-board');
    // a tab address saved while the module was on opens the board's own page
    await go(page, '/tenants/board');
    await expect(page).toHaveURL(/#\/devices\/notices$/);
    await expect(board(page)).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('module off: the notice board is pixel-stable against the base', async ({ page }, info) => {
    const file = 'board-off.png'; // Playwright adds -<project>-<platform>; the Linux baseline is taken on the test server at the base commit
    if (noBaseline(info, file)) {
      info.annotations.push({ type: 'skipped-pixel', description: `${file}: no baseline on ${process.platform}` });
      test.skip(true, `${file}: no baseline on ${process.platform}`);
    }
    await install(page, { on: false, perms: MANAGER });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await go(page, '/devices/notices');
    await expect(title(page, 'ניקיון חדר המדרגות ביום ראשון')).toBeVisible();
    await settle(page);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot(file, { animations: 'disabled', maxDiffPixelRatio: 0.002 });
  });

  test('module on: the board is the category tab #/tenants/board and the old address lands on it', async ({ page }) => {
    await install(page, { on: true, perms: [...MANAGER, 'tenants.view'] });
    await go(page, '/devices/notices');
    await expect(page).toHaveURL(/#\/tenants\/board$/);
    await expect(title(page, 'ניקיון חדר המדרגות ביום ראשון')).toBeVisible();
    await expect(board(page).locator('[data-compose]')).toBeVisible();
    await expect(page.locator('sw-app [data-nav="notices"]')).toHaveCount(0);
    await expect(entry(page, 'tenants')).toHaveAttribute('aria-current', 'page');
    await expect(entry(page, 'tenants')).toHaveAttribute('aria-label', 'קשרי דיירים');
    if (!phone()) {
      await expect(areaTabs(page)).toHaveText(['דיירים', 'לוח הודעות']);
      await expect(areaTabs(page).filter({ hasText: 'לוח הודעות' })).toHaveAttribute('aria-selected', 'true');
    }
    await noSidewaysScroll(page);
    await shot(page, 'on-board-tab');
    // the residents tab and back to the board through the tab row
    await go(page, '/tenants/residents');
    await expect(page.locator('sw-app tenants-index')).toBeVisible({ timeout: 15_000 }); // its lazy chunk loads on the first visit
    if (!phone()) {
      await areaTabs(page).filter({ hasText: 'לוח הודעות' }).click();
      await expect(page).toHaveURL(/#\/tenants\/board$/);
      await expect(board(page)).toBeVisible();
    }
  });

  test('module on: a notices-only reader sees the category with the board alone and reads as before', async ({ page }) => {
    const calls = await install(page, { on: true, perms: READER });
    await go(page, '/tenants');
    await expect(page).toHaveURL(/#\/tenants\/board$/);
    await expect(entry(page, 'tenants')).toHaveAttribute('href', '#/tenants/board');
    await expect(title(page, 'בדיקת גלאי עשן בקומה 3')).toBeVisible();
    await expect(board(page).locator('[data-compose]')).toHaveCount(0); // a reader, as before
    if (!phone()) await expect(page.locator('sw-app sw-tabs[data-area-tabs]')).toHaveCount(0); // one tab: no tab row - the board page as today
    await go(page, '/tenants/residents'); // not his: the first tab he is offered
    await expect(page).toHaveURL(/#\/tenants\/board$/);
    expect(calls.filter((c) => c !== 'tenants/summary')).toEqual([]);
    await noSidewaysScroll(page);
    await shot(page, 'on-board-reader');
  });

  test('module on: a notices-only manager composes from the tab as before', async ({ page }) => {
    await install(page, { on: true, perms: MANAGER });
    await go(page, '/devices/notices');
    await expect(page).toHaveURL(/#\/tenants\/board$/);
    await board(page).locator('[data-compose]').first().click();
    await expect(board(page).locator('[data-compose-dialog] #nt-title')).toBeVisible(); // the compose dialog, its title field
  });

  test('the site kind: a commercial site names the category "פרסום" and its residents businesses', async ({ page }) => {
    await install(page, { on: true, kind: 'commercial', perms: [...MANAGER, 'tenants.view'] });
    await go(page, '/tenants/board');
    await expect(board(page)).toBeVisible();
    await expect(entry(page, 'tenants')).toHaveAttribute('aria-label', 'פרסום');
    if (!phone()) await expect(areaTabs(page)).toHaveText(['עסקים', 'לוח הודעות']);
    await noSidewaysScroll(page);
    await shot(page, 'on-board-commercial');
  });

  test('the site kind: a mixed site keeps "קשרי דיירים" and names both audiences', async ({ page }) => {
    await install(page, { on: true, kind: 'mixed', perms: [...MANAGER, 'tenants.view'] });
    await go(page, '/tenants/board');
    await expect(board(page)).toBeVisible();
    await expect(entry(page, 'tenants')).toHaveAttribute('aria-label', 'קשרי דיירים');
    if (!phone()) await expect(areaTabs(page)).toHaveText(['דיירים ועסקים', 'לוח הודעות']);
    await noSidewaysScroll(page);
  });

  test('the site kind in English: Publishing, Businesses, Notice board', async ({ page }) => {
    await install(page, { on: true, kind: 'commercial', perms: [...MANAGER, 'tenants.view'], lang: 'en' });
    await go(page, '/tenants/board');
    await expect(board(page)).toBeVisible({ timeout: 15_000 }); // the English pack loads first
    await expect(entry(page, 'tenants')).toHaveAttribute('aria-label', 'Publishing');
    if (!phone()) await expect(areaTabs(page)).toHaveText(['Businesses', 'Notice board']);
    await noSidewaysScroll(page);
  });
});
