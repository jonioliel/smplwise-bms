import { expect, test } from '@playwright/test';
import { noSideScroll, open, screen, shot, words } from './helpers/backup-world';

// RESTORE-SAFE-2820: a restore that did not reach its end - what the dialog says, what the page says from then on, and which files were
// not put back (the server is mocked: helpers/backup-world.ts).
//   SW_BASE_URL=http://127.0.0.1:5262/ npx playwright test tests/backup-restore-stopped-2820.spec.ts --workers=1

const SAFETY = 'auto-pre-restore-20261225-060000.zip';
const stopped = (over: object = {}) => ({ at: '2026-12-25T06:00:00Z', archive: 'manual-20261220-101500.zip', safety: SAFETY, reason: 'no_space', undone: true, left: [], left_count: 0, retry: false, ...over });

for (const [what, list] of [['no restore stopped', { restore_interrupted: null }], ['the server does not know the field', {}]] as const) {
  test(`nothing is said when ${what}`, async ({ page }) => {
    await open(page, { list });
    await expect(screen(page).locator('[data-restore-stopped]')).toHaveCount(0);
  });
}

test('a refused restore: the words of the server and the safety copy in the dialog, then the note on the page - once', async ({ page }) => {
  const w = await open(page, { restore: [507, 'restore_failed', { reason: 'no_space', undone: true, left: [], left_count: 0, retry: false, safety: SAFETY }] });
  w.list = { restore_interrupted: stopped() };
  await screen(page).locator('[data-backup-restore]').first().click();
  await screen(page).locator('[data-restore-confirm]').fill('RESTORE');
  await screen(page).locator('[data-restore-go]').click();
  const dialog = screen(page).locator('sw-dialog');
  await expect(dialog).toContainText('server: restore_failed');
  await expect(dialog).toContainText(`גיבוי הביטחון נשמר: ${SAFETY}`);
  await shot(page, 'restore-refused');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(screen(page).locator('[data-restore-stopped="undone"]')).toBeVisible();
  expect(await words(page, '[data-restore-stopped]')).toContain('שחזור הגיבוי נעצר באמצע, והכול הוחזר למצב שלפניו.');
  await expect(screen(page).locator('[data-backup-error]')).toHaveCount(0);
  await noSideScroll(page);
  await shot(page, 'restore-undone');
});

test('files that were not put back: how many, which, and in the warning colour', async ({ page }) => {
  const left = ['plans/floor-1/a-very-long-name-of-a-drawing-that-does-not-fit-on-the-line-of-a-phone-revision-12.pdf', 'documents/0f/0f3a.bin'];
  await open(page, { list: { restore_interrupted: stopped({ undone: false, left, left_count: 7, retry: true }) } });
  const note = screen(page).locator('[data-restore-stopped="left"]');
  await expect(note).toHaveClass(/warn/);
  expect(await words(page, '[data-restore-stopped]')).toContain('שחזור הגיבוי נעצר באמצע. 7 קבצים לא הוחזרו.');
  await expect(note).toContainText('המערכת תנסה שוב בכל הפעלה');
  await expect(note.getByText(left[1])).toBeHidden();
  await note.locator('summary').click();
  await expect(note.getByText(left[1])).toBeVisible();
  await expect(note).toContainText('ועוד 5');
  await noSideScroll(page);
  await shot(page, 'restore-left');
});

test('a measurement database that is not tried again: its previous copy is kept, and no promise is made', async ({ page }) => {
  await open(page, { list: { restore_interrupted: stopped({ undone: false, left: ['energy.db'], left_count: 1 }) } });
  const note = screen(page).locator('[data-restore-stopped="left"]');
  await expect(note).toContainText('קובץ אחד לא הוחזר.');
  await expect(note).toContainText('העותק הקודם נשמר, והמערכת לא תחזיר אותו לבד.');
  await expect(note).not.toContainText('תנסה שוב');
  await noSideScroll(page);
});

test('one file, in English', async ({ page }) => {
  await open(page, { lang: 'en', list: { restore_interrupted: stopped({ undone: false, left: ['plans/a.pdf'], left_count: 1, safety: null }) } });
  await expect(screen(page).locator('[data-restore-stopped]')).toContainText('One file was not put back.');
  await expect(screen(page).locator('[data-restore-stopped]')).not.toContainText('safety');
});
