import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inLang, knowsEnglish } from './helpers/page-lang';

// WALL-FOLLOWUPS-2660 (docs/changes/WALL-FOLLOWUPS-2660.md): הגדרות › וידאו ומדיה › "החלפת עמוד אוטומטית בקיוסק". The kiosk starts a page's
// streams one after another, so a page of many live tiles may leave before its pictures appeared and before anybody could tell that the
// device does not keep up. The row now says so beside the time, with the shortest time that fits - a hint: the choice is saved as it is.
// The rule itself: tests/unit-wall-followups-2660.spec.ts.

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/WALL-FOLLOWUPS-2660');
const PERMS = ['video.live', 'map.read', 'devices.read', 'system.configure', 'sources.configure', 'audit.read'];

async function open(page: Page, settings: Record<string, unknown>, lang: 'he' | 'en' = 'he') {
  const stored: Record<string, unknown> = { 'ui.design': 'a', 'ui.start_route': 'devices', ...settings };
  const puts: Record<string, unknown>[] = [];
  await page.route('**/api/v1/**', (route: Route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'r', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false,
        bootstrap_state: 'done', mode: 'full',
      });
    }
    if (p === 'me/prefs') return json({ prefs: { 'ui.lang': lang }, stored: ['ui.lang'], updated_at: null });
    if (p === 'settings' && req.method() !== 'GET') {
      const body = req.postDataJSON() as { settings?: Record<string, unknown> } & Record<string, unknown>;
      puts.push(body.settings ?? body);
      Object.assign(stored, body.settings ?? body);
      return json({ settings: stored, can_edit: true, search_allowed: true });
    }
    if (p === 'settings') return json({ settings: stored, can_edit: true, search_allowed: true });
    if (p === 'health/summary') return json({ status: 'ok', level: 'ok', items: [], checked_at: '2026-12-14T10:00:00Z', version: 'test' });
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  });
  if (lang === 'en') await knowsEnglish(page);
  await page.goto('/?design=a#/system/diagnostics?tab=media');
  await inLang(page, lang);
  await expect(rotate(page)).toBeVisible({ timeout: 20_000 });
  return puts;
}

const row = (page: Page) => page.locator('system-diagnostics [data-set-kiosk-rotate-row]');
const rotate = (page: Page) => page.locator('system-diagnostics [data-set-kiosk-rotate]');
const layout = (page: Page) => page.locator('system-diagnostics [data-set-kiosk-layout]');
const hint = (page: Page) => page.locator('system-diagnostics [data-kiosk-rotate-hint]');

test('48 live streams and 15 s: the row says it is too short and names 30; the layout, the time and the live budget change it; it never blocks', async ({ page }, info) => {
  const puts = await open(page, { 'ui.kiosk_cols': 8, 'ui.kiosk_rows': 6, 'ui.kiosk_rotate_s': 15, 'media.max_live_sessions': 64 });
  await expect(hint(page)).toHaveText('15 שניות הן מעט מדי לעמוד של 48 זרמים חיים: הם עולים בזה אחר זה, והעמוד עלול להתחלף לפני שכל התמונות הופיעו ולפני שנבדק אם המכשיר עומד בהן. הזמן הקצר ביותר שמתאים: 30 שניות');
  await row(page).scrollIntoViewIfNeeded();
  // it belongs to the row and stays in it
  const [r, h] = [(await row(page).boundingBox())!, (await hint(page).boundingBox())!];
  expect(h.x).toBeGreaterThanOrEqual(r.x);
  expect(h.x + h.width).toBeLessThanOrEqual(r.x + r.width + 1);
  expect(h.y + h.height).toBeLessThanOrEqual(r.y + r.height + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCE, `rotate-hint-${info.project.name}.png`) });

  await rotate(page).selectOption('30');
  await expect(hint(page)).toHaveCount(0);
  await rotate(page).selectOption('20');
  await expect(hint(page)).toContainText('הזמן הקצר ביותר שמתאים: 30 שניות');
  await layout(page).selectOption('6x4');
  await expect(hint(page)).toHaveCount(0);
  await rotate(page).selectOption('15');
  await expect(hint(page)).toContainText('לעמוד של 24 זרמים חיים');
  await expect(hint(page)).toContainText('הזמן הקצר ביותר שמתאים: 20 שניות');
  await layout(page).selectOption('4x4');
  await expect(hint(page)).toHaveCount(0);
  await rotate(page).selectOption('0');
  await layout(page).selectOption('8x6');
  await expect(hint(page)).toHaveCount(0); // no rotation: the page never leaves

  // a hint, not a block: the short time is saved
  await rotate(page).selectOption('15');
  await expect(hint(page)).toBeVisible();
  await page.locator('system-diagnostics').evaluate((el) => (el as unknown as { save(): Promise<void> }).save());
  await expect.poll(() => puts.some((b) => Number(b['ui.kiosk_rotate_s']) === 15 || Number(b['ui.kiosk_cols']) === 8)).toBe(true);
});

test('a large page within a small live budget starts few streams: 15 s fit it; in English the same words', async ({ page }) => {
  await open(page, { 'ui.kiosk_cols': 8, 'ui.kiosk_rows': 6, 'ui.kiosk_rotate_s': 15, 'media.max_live_sessions': 16 });
  await expect(hint(page)).toHaveCount(0);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.goto('about:blank');
  await open(page, { 'ui.kiosk_cols': 7, 'ui.kiosk_rows': 5, 'ui.kiosk_rotate_s': 20, 'media.max_live_sessions': 64 }, 'en');
  await expect(hint(page)).toContainText('20 seconds are too few for a page of 35 live streams');
  await expect(hint(page)).toContainText('The shortest time that fits: 30 seconds');
});
