import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { gotoApp } from './helpers/app-ready';

// BACKUP-SIZE-2820: הגדרות › גיבוי ושחזור says how large every backup is, which one is too large to upload and how it is restored then,
// how far an upload got, and why a copy was not made. Against a MOCKED contract of routers/backup.py (invented names and sizes).
//   SW_BASE_URL=http://127.0.0.1:5262/ npx playwright test tests/backup-size-2820.spec.ts --workers=1
// SW_BILLS_OUT=<dir> also writes pictures there.

const MB = 1024 ** 2;
const PERMS = ['video.live', 'map.read', 'entity.state.read', 'events.read', 'system.configure', 'backup.manage'];
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const refuse = (route: Route, status: number, code: string, details: unknown) => json(route, { code, user_message: `server: ${code}`, retryable: false, correlation_id: 'mock', details }, status);
const backup = (name: string, bytes: number, kind = 'auto-daily') => ({ name, bytes, created_at: '2026-12-24T03:00:00Z', kind, note: '', app_version: '2.82.0', valid: true, tables: { sites: 1, floors: 4 }, files: 12,
  sensitive: { state: 'omitted', counts: { password_hashes: 0, settings: 0 } } });

interface World {
  max: number | null;
  failed: unknown;
  /** The answer of "create" / "upload" / "restore", when it is a refusal. */
  create?: [number, string, unknown];
  start?: [number, string, unknown];
  restore?: [number, string, unknown];
  parts: 'ok' | 'hold' | 'broken';
  received: number;
  calls: string[];
  lang: 'he' | 'en';
}

async function open(page: Page, over: Partial<World> = {}): Promise<World> {
  const w: World = { max: 64 * 1024 * MB, failed: null, parts: 'ok', received: 0, calls: [], lang: 'he', ...over };
  let total = 0;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (w.lang === 'en') await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
  await page.routeWebSocket(/\/me\/ws/, () => undefined);
  await page.routeWebSocket(/\/ha\/ws/, () => undefined);
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    if (method !== 'GET') w.calls.push(`${method} ${p}`);
    if (p === 'me') {
      return json(route, { user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, channel: 'local', remote: null, active: true,
        bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'system', scope_id: null, expires_at: null, expired: false }], permissions: PERMS, scopes: { all: true } });
    }
    if (p === 'me/prefs') return json(route, { prefs: w.lang === 'en' ? { 'ui.lang': 'en' } : {}, stored: w.lang === 'en' ? ['ui.lang'] : [], updated_at: null });
    if (p === 'settings') return json(route, { settings: { 'ui.design': 'a', 'backup.password_min': 12 }, can_edit: true });
    if (p === 'health/summary') return json(route, { status: 'ok', items: [], checked_at: '2026-12-25T00:00:00Z', version: 'test' });
    if (p.startsWith('rules/alerts')) return json(route, { alerts: [], unacked: 0 });
    if (p.startsWith('notifications')) return json(route, { unread: 0, items: [] });
    if (p === 'sites') return json(route, { sites: [], can_create_site: false });
    if (p === 'backups' && method === 'GET') {
      return json(route, { backups: [backup('auto-daily-20261224-030000.zip', 312.4 * MB), backup('manual-20261220-101500.zip', 48 * MB, 'manual')], policy: { 'auto-daily': 7, 'auto-pre-upgrade': 5 },
        bytes: 360 * MB, schema_version: 200, free_bytes: 900 * MB, failed: w.failed, ...(w.max === null ? {} : { max_upload_bytes: w.max, upload_chunk_bytes: 8 }) });
    }
    if (p === 'backups') return w.create ? refuse(route, ...w.create) : json(route, backup('manual-20261225-060000.zip', 50 * MB, 'manual'), 201);
    if (p.endsWith('/restore') && w.restore) return refuse(route, ...w.restore);
    if (p === 'backups/upload') return refuse(route, 413, 'backup_too_large', { bytes: 300 * MB, max_bytes: 200 * MB });
    const state = () => ({ id: 'u1', name: 'copy.zip', bytes: total, received: w.received, chunk_bytes: 8, backup: null });
    if (p === 'backups/uploads') {
      if (w.start) return refuse(route, ...w.start);
      total = (req.postDataJSON() as { bytes: number }).bytes;
      return json(route, state(), 201);
    }
    if (p === 'backups/uploads/u1' && method === 'PUT') {
      if (w.received >= 8 && w.parts === 'hold') return undefined; // the second part stays on its way
      if (w.received >= 8 && w.parts === 'broken') return route.abort('connectionreset');
      w.received = Math.min(total, w.received + 8);
      return json(route, state());
    }
    if (p === 'backups/uploads/u1' && method === 'DELETE') return route.fulfill({ status: 204 });
    if (p === 'backups/uploads/u1') return json(route, state());
    if (p === 'backups/uploads/u1/finish') return json(route, backup('upload-20261225-060000.zip', 32, 'upload'), 201);
    return json(route, { code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: 'mock', details: {} }, 404);
  });
  await gotoApp(page, '/?design=a#/system/diagnostics?tab=backup');
  await expect(page.locator('system-diagnostics [data-backup-row]')).toHaveCount(2);
  return w;
}

const screen = (page: Page) => page.locator('system-diagnostics');
/** The text without the direction marks that keep a number and its unit together. */
const words = async (page: Page, sel: string) => (await screen(page).locator(sel).first().innerText()).replace(/[\u2066\u2069]/g, '').replace(/[\s\u00a0]+/g, ' ');
const choose = (page: Page, name = 'copy.zip', bytes = 32) =>
  screen(page).locator('input[type="file"][accept*="zip"]').first().setInputFiles({ name, mimeType: 'application/zip', buffer: Buffer.alloc(bytes, 1) });
async function shot(page: Page, name: string) {
  const out = process.env.SW_BILLS_OUT;
  if (!out) return;
  fs.mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${name}-${test.info().project.name}.png`) });
}
async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

test('every backup shows its size; nothing is said when all can be uploaded', async ({ page }) => {
  await open(page);
  const sizes = await screen(page).locator('[data-backup-size]').allInnerTexts();
  expect(sizes.map((s) => s.replace(/[\u2066\u2069]/g, '').replace('\u00a0', ' '))).toEqual(['312.4 MB', '48 MB']);
  await expect(screen(page).locator('[data-backup-too-big]')).toHaveCount(0);
  await expect(screen(page).locator('[data-backup-failed]')).toHaveCount(0);
  await noSideScroll(page);
  await shot(page, 'sizes');
});

test('a backup over the limit is marked, and its key explains how it is restored on a new computer', async ({ page }) => {
  await open(page, { max: 200 * MB });
  await expect(screen(page).locator('[data-backup-too-big]')).toHaveCount(1);
  expect(await words(page, '[data-backup-too-big]')).toContain('גדול מדי להעלאה במחשב חדש (עד 200 MB).');
  await noSideScroll(page);
  await shot(page, 'too-big');
  await screen(page).locator('[data-backup-size-help]').click();
  const dialog = screen(page).locator('[data-backup-size-dialog]');
  await expect(dialog.locator('ol li')).toHaveCount(3);
  await expect(dialog).toContainText('auto-daily-20261224-030000.zip');
  await shot(page, 'how-to');
  await dialog.getByText('הבנתי').click();
  await expect(dialog).toHaveCount(0);
});

test('a file over the limit is refused before anything is sent', async ({ page }) => {
  const w = await open(page, { max: 16 });
  await choose(page);
  const note = screen(page).locator('[data-backup-upload-too-big]');
  await expect(note).toBeVisible();
  expect(await words(page, '[data-backup-upload-too-big]')).toContain('הקובץ גדול מדי להעלאה: 1 KB. אפשר להעלות עד 1 KB.');
  expect(w.calls.filter((c) => c.includes('upload'))).toEqual([]);
});

test('a server that takes one request only: its own "too large" is told as what it is', async ({ page }) => {
  await open(page, { max: null });
  await choose(page);
  await expect(screen(page).locator('[data-backup-upload-too-big]')).toBeVisible();
  expect(await words(page, '[data-backup-upload-too-big]')).toContain('אפשר להעלות עד 200 MB.');
  await expect(screen(page).locator('[data-backup-error]')).toHaveCount(0);
});

test('an upload ends with the backup in the list', async ({ page }) => {
  const w = await open(page);
  await choose(page);
  await expect(screen(page).locator('[data-backup-msg]')).toContainText('upload-20261225-060000.zip');
  await expect(screen(page).locator('[data-backup-upload]')).toHaveCount(0);
  expect(w.calls.filter((c) => c.startsWith('PUT'))).toHaveLength(4);
});

test('an upload on its way shows how far it is, leaves the page usable, and can be cancelled', async ({ page }) => {
  const w = await open(page, { parts: 'hold' });
  await choose(page);
  const row = screen(page).locator('[data-backup-upload="going"]');
  await expect(row.locator('[role="progressbar"]')).toHaveAttribute('aria-valuenow', '25');
  await expect(row).toContainText('25%');
  await expect(screen(page).locator('[data-backup-create]')).not.toHaveAttribute('disabled', '');
  await noSideScroll(page);
  await shot(page, 'going');
  await row.locator('[data-backup-upload-cancel]').click();
  await expect(row).toHaveCount(0);
  await expect.poll(() => w.calls.includes('DELETE backups/uploads/u1')).toBe(true);
  await expect(screen(page).locator('[data-backup-error]')).toHaveCount(0);
});

test('after the connection was lost the upload stops where it was, and "continue" ends it', async ({ page }) => {
  test.setTimeout(150_000); // the retries themselves wait 44 s
  const w = await open(page, { parts: 'broken' });
  await choose(page);
  const row = screen(page).locator('[data-backup-upload="stopped"]');
  await expect(row).toBeVisible({ timeout: 90_000 });
  await expect(row).toContainText('25%');
  await shot(page, 'stopped');
  w.parts = 'ok';
  await row.locator('[data-backup-upload-continue]').click();
  await expect(screen(page).locator('[data-backup-msg]')).toContainText('upload-20261225-060000.zip');
  expect(w.calls.filter((c) => c === 'POST backups/uploads')).toHaveLength(1);
});

test('no free space: said for a copy that was not made, for "create", for an upload and for a restore - with what is missing', async ({ page }) => {
  const gap = { needed_bytes: 700 * MB, free_bytes: 220 * MB };
  const w = await open(page, { failed: { at: '2026-12-25T03:00:00Z', kind: 'auto-daily', reason: 'no_space', ...gap } });
  expect(await words(page, '[data-backup-failed="no_space"]')).toContain('לא נוצר עותק, אין מקום פנוי. חסרים 480 MB.');
  await noSideScroll(page);
  await shot(page, 'no-space');

  w.create = [507, 'backup_no_space', { needed_bytes: 900 * MB, free_bytes: 100 * MB }];
  await screen(page).locator('[data-backup-create]').click();
  await expect.poll(() => words(page, '[data-backup-failed="no_space"]')).toContain('חסרים 800 MB.');
  await expect(screen(page).locator('[data-backup-error]')).toHaveCount(0);

  w.start = [507, 'backup_no_space', gap];
  await choose(page);
  await expect(screen(page).locator('[data-backup-error]')).toBeVisible();
  expect(await words(page, '[data-backup-error]')).toContain('אין מקום פנוי להעלאת הקובץ. חסרים 480 MB.');

  w.restore = [409, 'safety_failed', { error: 'x', reason: 'no_space', ...gap }];
  await screen(page).locator('[data-backup-restore]').first().click();
  await screen(page).locator('[data-restore-confirm]').fill('RESTORE');
  await screen(page).locator('[data-restore-go]').click();
  await expect(screen(page).locator('sw-dialog')).toContainText('השחזור לא התחיל: אין מקום פנוי לגיבוי הביטחון.');
  await expect(screen(page).locator('sw-dialog')).toContainText('480');
});

test('a copy that failed for another reason does not speak of space', async ({ page }) => {
  await open(page, { failed: { at: '2026-12-25T03:00:00Z', kind: 'auto-daily', reason: 'denied', needed_bytes: null, free_bytes: null } });
  expect(await words(page, '[data-backup-failed="denied"]')).toContain('אי אפשר לכתוב לתיקיית הגיבויים');
  expect(await words(page, '[data-backup-failed="denied"]')).not.toContain('חסרים');
});

test('English: the same notes', async ({ page }) => {
  await open(page, { lang: 'en', max: 200 * MB, failed: { at: '2026-12-25T03:00:00Z', kind: 'auto-daily', reason: 'no_space', needed_bytes: 700 * MB, free_bytes: 220 * MB } });
  await expect(screen(page).locator('[data-backup-failed]')).toContainText('there is no free space');
  await expect(screen(page).locator('[data-backup-too-big]')).toContainText('Too large to upload');
  await noSideScroll(page);
  await shot(page, 'english');
});
