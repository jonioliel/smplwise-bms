import { expect, test, type Page } from '@playwright/test';
import { MB, ROWS, backup, choose, json, noSideScroll, open, screen, shot, type World } from './helpers/backup-world';

// BACKUP-SIZE-2820: a backup goes up in parts of the size that the server names (mocked: 8 bytes, a file of 32).
//   SW_BASE_URL=http://127.0.0.1:5262/ npx playwright test tests/backup-upload-parts-2820.spec.ts --workers=1

const NEW = 'upload-20261225-060000.zip';
const rows = (page: Page) => screen(page).locator('[data-backup-row]');

interface Parts extends World {
  parts: 'ok' | 'hold' | 'broken' | 'checking' | 'unconfirmed';
  /** "Create a backup" is answered when this is over. */
  making?: Promise<void>;
}

async function openParts(page: Page, how: Parts['parts'] = 'ok'): Promise<Parts> {
  let total = 0;
  let received = 0;
  const state = () => ({ id: 'u1', name: 'copy.zip', bytes: total, received, chunk_bytes: 8, checking: w.parts === 'checking' && received >= total, backup: null });
  const over: Partial<Parts> = { max: 64 * 1024 * MB, parts: how, list: { upload_chunk_bytes: 8 }, more: async (route, p, method) => {
    if (p === 'backups' && method === 'POST') await w.making;
    if (!p.startsWith('backups/uploads')) return false;
    if (p === 'backups/uploads') {
      total = (route.request().postDataJSON() as { bytes: number }).bytes;
      await json(route, state(), 201);
    } else if (p.endsWith('/finish') && w.parts === 'checking') {
      await json(route, { code: 'backup_upload_checking', user_message: 'server: checking', retryable: true, correlation_id: 'mock', details: {} }, 409);
    } else if (p.endsWith('/finish')) {
      const made = backup(NEW, 32, 'upload');
      w.rows = [made, ...ROWS]; // from now on the list has it, for whoever asks again
      await json(route, made, 201);
    } else if (method === 'DELETE') {
      await route.fulfill({ status: 204 });
    } else if (method === 'PUT' && received >= 8 && w.parts === 'hold') {
      return true; // the second part stays on its way
    } else if (method === 'PUT' && received >= 8 && w.parts === 'broken') {
      await route.abort('connectionreset');
    } else if (method === 'PUT' && received >= 8 && w.parts === 'unconfirmed') {
      await json(route, { code: 'step_up_required', user_message: 'server: confirm again', retryable: false, correlation_id: 'mock', details: {} }, 403);
    } else {
      if (method === 'PUT') received = Math.min(total, received + 8);
      await json(route, state());
    }
    return true;
  } };
  const w: Parts = (await open(page, over)) as Parts;
  return w;
}

test('an upload ends with the backup in the list', async ({ page }) => {
  const w = await openParts(page);
  await choose(page);
  await expect(screen(page).locator('[data-backup-msg]')).toContainText(NEW);
  await expect(screen(page).locator('[data-backup-upload]')).toHaveCount(0);
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).filter({ hasText: NEW })).toHaveCount(1);
  expect(w.calls.filter((c) => c.startsWith('PUT'))).toHaveLength(4);
});

test('an upload on its way shows how far it is, leaves the page usable, and can be cancelled', async ({ page }) => {
  const w = await openParts(page, 'hold');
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
  const w = await openParts(page, 'broken');
  await choose(page);
  const row = screen(page).locator('[data-backup-upload="stopped"]');
  await expect(row).toBeVisible({ timeout: 90_000 });
  await expect(row).toContainText('25%');
  await shot(page, 'stopped');
  w.parts = 'ok';
  await row.locator('[data-backup-upload-continue]').click();
  await expect(screen(page).locator('[data-backup-msg]')).toContainText(NEW);
  expect(w.calls.filter((c) => c === 'POST backups/uploads')).toHaveLength(1);
});

test('an upload that stopped for a confirmation says why, and "continue" ends it', async ({ page }) => {
  const w = await openParts(page, 'unconfirmed');
  await choose(page);
  const row = screen(page).locator('[data-backup-upload="stopped"]');
  await expect(row).toContainText('25%');
  await expect(screen(page).locator('[data-backup-error]')).toContainText('server: confirm again');
  await noSideScroll(page);
  await shot(page, 'unconfirmed');
  w.parts = 'ok';
  await row.locator('[data-backup-upload-continue]').click();
  await expect(screen(page).locator('[data-backup-msg]')).toContainText(NEW);
  await expect(screen(page).locator('[data-backup-error]')).toHaveCount(0);
});

test('while the server checks a large file the row says so and offers no cancel; then the backup is there', async ({ page }) => {
  const w = await openParts(page, 'checking');
  await choose(page);
  const row = screen(page).locator('[data-backup-upload="going"]');
  await expect(row).toContainText('בודקים את הקובץ. בקובץ גדול זה נמשך כמה דקות.');
  await expect(row.locator('[data-backup-upload-cancel]')).toHaveCount(0);
  await noSideScroll(page);
  await shot(page, 'checking');
  w.parts = 'ok';
  await expect(screen(page).locator('[data-backup-msg]')).toContainText(NEW, { timeout: 10_000 });
  await expect(rows(page).filter({ hasText: NEW })).toHaveCount(1);
});

test('an upload that ends while a backup is being made does not free the page before that backup is there', async ({ page }) => {
  const w = await openParts(page, 'checking');
  let ready: () => void = () => undefined;
  w.making = new Promise((done) => { ready = done; });
  await choose(page);
  await expect(screen(page).locator('[data-backup-upload="going"]')).toBeVisible();
  const create = screen(page).locator('[data-backup-create]');
  await create.click();
  await expect(create).toHaveAttribute('disabled', '');
  w.parts = 'ok';
  await expect(rows(page).filter({ hasText: NEW })).toHaveCount(1, { timeout: 10_000 });
  await expect(screen(page).locator('[data-backup-upload]')).toHaveCount(0);
  await expect(create).toHaveAttribute('disabled', '');
  await expect(rows(page).first().locator('[data-backup-remove]')).toHaveAttribute('disabled', '');
  ready();
  await expect(create).not.toHaveAttribute('disabled', '');
});
