import { expect, test, type Page, type Route } from '@playwright/test';
import { mount, openForms } from './helpers/form-page';
import { THREE_SIZES, inOneProject } from './helpers/three-sizes';

// REVIEW-FIXES-UI-2850: the end of an upload is told on the screen that is open by then, once, also when the one that started it was left. The real screen on a mocked page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-backup-upload-end-2850.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const OLD = 'manual-20261220-101500.zip';
const NEW = 'upload-20261225-060000.zip';
const row = (name: string) => ({
  name, bytes: 32, created_at: '2026-12-24T03:00:00Z', kind: 'manual', note: '', app_version: '2.85.0', valid: true, tables: { sites: 1, floors: 4 }, files: 12, missing_files: 0, without_files: false,
  sensitive: { state: 'omitted', counts: { password_hashes: 0, settings: 0 } },
});
type End = 'kept' | 'refused' | 'unconfirmed';

/** The page, and the way to let the server end the check of the file. */
async function open(page: Page, end: End): Promise<{ finish: () => void; reads: () => number }> {
  let finish = (): void => undefined;
  const checked = new Promise<void>((r) => (finish = r));
  let rows = [row(OLD)];
  let received = 0;
  let reads = 0;
  await openForms(page, ["import '../screens/system-diagnostics';"], (s) => (s.path === 'settings' ? { body: { settings: { 'backup.password_min': 12 }, can_edit: true } } : undefined), ['system.configure', 'backup.manage']);
  const say = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  const no = (route: Route, status: number, code: string) => say(route, { code, user_message: `server: ${code}`, retryable: false, correlation_id: 'c', details: {} }, status);
  await page.route('**/api/v1/backups**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const state = { id: 'u1', name: 'copy.zip', bytes: 32, received, chunk_bytes: 32, checking: false };
    if (p === 'backups') {
      reads += 1;
      return say(route, { backups: rows, policy: {}, bytes: 32, schema_version: 1, free_bytes: 1e9, failed: null, max_upload_bytes: 1e9, upload_chunk_bytes: 32 });
    }
    if (p === 'backups/uploads') return say(route, state, 201);
    if (route.request().method() === 'PUT') {
      received = 32;
      return say(route, { ...state, received });
    }
    if (!p.endsWith('/finish')) return say(route, state);
    await checked;
    if (end === 'refused') return no(route, 422, 'invalid_backup');
    if (end === 'unconfirmed') return no(route, 403, 'step_up_required');
    rows = [row(NEW), ...rows];
    return say(route, row(NEW), 201);
  });
  await page.evaluate(() => { location.hash = '#/system/diagnostics?tab=backup'; });
  await enter(page);
  return { finish, reads: () => reads };
}
const listed = (page: Page, name: string) => page.locator('[data-backup-row]').filter({ hasText: name });
const enter = async (page: Page) => {
  await mount(page, 'system-diagnostics', {});
  await expect(listed(page, OLD)).toBeVisible();
};
const leave = (page: Page) => page.evaluate(() => document.querySelector('system-diagnostics')!.remove());
const send = async (page: Page) => {
  await page.locator('system-diagnostics input[type="file"][accept*="zip"]').first().setInputFiles({ name: 'copy.zip', mimeType: 'application/zip', buffer: Buffer.alloc(32, 1) });
  await expect(page.locator('[data-backup-upload="going"]')).toBeVisible();
};
const said = (page: Page) => page.locator('system-diagnostics [data-backup-msg]');
const failed = (page: Page) => page.locator('system-diagnostics [data-backup-error]');

for (const size of THREE_SIZES)
  test.describe(size.id, () => {
    test.use(size.use);
    inOneProject();

    test('the screen was left and opened again: the backup is told and is in the list', async ({ page }) => {
      const w = await open(page, 'kept');
      await send(page);
      await leave(page);
      await enter(page);
      await expect(page.locator('[data-backup-upload="going"]')).toBeVisible();
      w.finish();
      await expect(page.locator('[data-backup-upload]')).toHaveCount(0);
      await expect(said(page)).toContainText(NEW);
      await expect(listed(page, NEW)).toBeVisible();
    });

    test('the screen was left and opened again: a file that is not a backup is told', async ({ page }) => {
      const w = await open(page, 'refused');
      await send(page);
      await leave(page);
      await enter(page);
      w.finish();
      await expect(page.locator('[data-backup-upload]')).toHaveCount(0);
      await expect(failed(page)).toContainText('server: invalid_backup');
    });

    test('it ended while no screen was open: told at the next visit, and only there', async ({ page }) => {
      const w = await open(page, 'refused');
      await send(page);
      await leave(page);
      const answered = page.waitForResponse('**/finish');
      w.finish();
      await (await answered).finished();
      await enter(page);
      await expect(failed(page)).toContainText('server: invalid_backup');
      await leave(page);
      await enter(page);
      await expect(page.locator('[data-backup-upload]')).toHaveCount(0);
      await expect(failed(page)).toHaveCount(0);
    });

    test('the screen that started it is still open: told there, and the list is read once more', async ({ page }) => {
      const w = await open(page, 'kept');
      await send(page);
      const before = w.reads();
      w.finish();
      await expect(said(page)).toContainText(NEW);
      await expect(listed(page, NEW)).toBeVisible();
      expect(w.reads()).toBe(before + 1);
    });

    test('it stopped for a confirmation while the screen was closed: the row and the reason are there', async ({ page }) => {
      const w = await open(page, 'unconfirmed');
      await send(page);
      await leave(page);
      const answered = page.waitForResponse('**/finish');
      w.finish();
      await (await answered).finished();
      await enter(page);
      await expect(page.locator('[data-backup-upload="stopped"]')).toBeVisible();
      await expect(failed(page)).toContainText('server: step_up_required');
    });
  });
