import { expect, test } from '@playwright/test';
import { MB, backup, choose, noSideScroll, open, screen, shot, words } from './helpers/backup-world';

// BACKUP-SIZE-2820: the backup page says how large every backup is, which one is too large to upload and how it is restored then, and
// why a copy was not made (the server is mocked: helpers/backup-world.ts).
//   SW_BASE_URL=http://127.0.0.1:5262/ npx playwright test tests/backup-size-2820.spec.ts --workers=1

test('every backup shows its size; nothing is said when all can be uploaded', async ({ page }) => {
  await open(page);
  const sizes = await screen(page).locator('[data-backup-size]').allInnerTexts();
  expect(sizes.map((s) => s.replace(/[\u2066\u2069]/g, '').replace('\u00a0', ' '))).toEqual(['312.4 MB', '48 MB']);
  await expect(screen(page).locator('[data-backup-too-big]')).toHaveCount(0);
  await expect(screen(page).locator('[data-backup-failed]')).toHaveCount(0);
  await expect(screen(page).locator('[data-backup-without-files]')).toHaveCount(0);
  expect(await words(page, '[data-backup-total]')).toBe('כל הגיבויים יחד: 360 MB · פנוי בדיסק: 900 MB');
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

test('a server that did not name its limit: its own "too large" is told as what it is', async ({ page }) => {
  await open(page, { max: null, upload: [413, 'payload_too_large', { max_bytes: 200 * MB }] });
  await choose(page);
  await expect(screen(page).locator('[data-backup-upload-too-big]')).toBeVisible();
  expect(await words(page, '[data-backup-upload-too-big]')).toContain('אפשר להעלות עד 200 MB.');
  await expect(screen(page).locator('[data-backup-error]')).toHaveCount(0);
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

  w.upload = [507, 'backup_no_space', gap];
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

test('a copy before an upgrade that has no files: told as made, and marked as good for this computer only', async ({ page }) => {
  const lean = { ...backup('auto-pre-upgrade-20261225-030000.zip', 6 * MB, 'auto-pre-upgrade'), files: 0, without_files: true };
  await open(page, { rows: [lean, backup('auto-daily-20261224-030000.zip', 312.4 * MB)],
    failed: { at: '2026-12-25T03:00:00Z', kind: 'auto-pre-upgrade', reason: 'no_space', without_files: true, needed_bytes: 700 * MB, free_bytes: 220 * MB } });
  expect(await words(page, '[data-backup-failed]')).toContain('העותק לפני השדרוג נוצר בלי הקבצים, אין מספיק מקום בדיסק. חסרים 480 MB.');
  expect(await words(page, '[data-backup-failed]')).not.toContain('לא נוצר');
  await expect(screen(page).locator('[data-backup-without-files]')).toHaveCount(1);
  expect(await words(page, '[data-backup-row]')).toContain('מחזיר אחורה רק במחשב הזה');
  await noSideScroll(page);
  await shot(page, 'without-files');
  await screen(page).locator('[data-backup-restore]').first().click();
  await expect(screen(page).locator('sw-dialog [data-backup-without-files]')).toBeVisible();
});

test('a backup that was made without the measurements is marked in the list and before it is restored', async ({ page }) => {
  await open(page, { rows: [{ ...backup('auto-daily-20261225-030000.zip', 40 * MB), missing_parts: ['energy'] } as ReturnType<typeof backup>, backup('auto-daily-20261224-030000.zip', 312.4 * MB)] });
  await expect(screen(page).locator('[data-backup-missing-parts]')).toHaveCount(1);
  await expect(screen(page).locator('[data-backup-row]').first()).toContainText('חסרות מדידות חשמל');
  await noSideScroll(page);
  await shot(page, 'missing-parts');
  await screen(page).locator('[data-backup-restore]').first().click();
  await expect(screen(page).locator('sw-dialog [data-backup-missing-parts]')).toBeVisible();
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
