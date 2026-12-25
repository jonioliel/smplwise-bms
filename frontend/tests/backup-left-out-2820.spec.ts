import { expect, test } from '@playwright/test';
import { backup, json, noSideScroll, open, screen, shot, words } from './helpers/backup-world';

// BACKUP-NOT-INCLUDED-2820: what a backup does not have is said on the page, in the restore dialog and after a restore (the server is
// mocked: helpers/backup-world.ts).
//   SW_BASE_URL=http://127.0.0.1:5262/ npx playwright test tests/backup-left-out-2820.spec.ts --workers=1

const CODES = ['tickets', 'calendars', 'rules', 'intercom', 'connections', 'phones'];
const row = (not_included: string[] | null) => Object.assign(backup('manual-20261220-101500.zip', 48 * 1024 ** 2, 'manual'), { not_included });

test('a server that does not know the field: nothing is said', async ({ page }) => {
  await open(page);
  await expect(screen(page).locator('[data-backup-left-out] details')).toHaveCount(0);
  await screen(page).locator('[data-backup-restore]').first().click();
  await expect(screen(page).locator('[data-restore-confirm]')).toBeVisible();
  await expect(screen(page).locator('[data-restore-left-out] details')).toHaveCount(0);
});

test('the page says it in one line, which opens to the whole list', async ({ page }) => {
  await open(page, { list: { not_included: [...CODES, 'of_a_newer_server'] } });
  expect(await words(page, '[data-backup-left-out] summary')).toBe('לא נכלל בגיבוי: קריאות שירות, יומנים ופגישות ועוד 4');
  const all = screen(page).locator('[data-backup-left-out] li');
  await expect(all.first()).toBeHidden();
  await noSideScroll(page);
  await shot(page, 'left-out');
  await screen(page).locator('[data-backup-left-out] summary').click();
  await expect(all).toHaveText(['קריאות שירות', 'יומנים ופגישות', 'תרחישים וכללים', 'שיחות והודעות של עמדות הכניסה', 'סיסמאות וחיבורים (מקליטים, דואר, וואטסאפ)', 'צימוד של טלפונים']);
  await expect(all.first()).toBeVisible();
  await noSideScroll(page);
  await shot(page, 'left-out-open');
});

test('the restore dialog and the message after the restore say what this backup does not have', async ({ page }) => {
  const w = await open(page, { rows: [row(['tickets', 'connections'])], list: { not_included: CODES } });
  w.more = async (route, p) => {
    if (!p.endsWith('/restore')) return false;
    await json(route, { name: 'manual-20261220-101500.zip', mode: 'replace', scope: 'project', tables: { sites: 1 }, files: 12, files_skipped: 0, app_version: '2.82.0', created_at: null, not_included: ['tickets', 'connections'] });
    return true;
  };
  await screen(page).locator('[data-backup-restore]').first().click();
  expect(await words(page, '[data-restore-left-out] summary')).toBe('לא נמצא בגיבוי הזה: קריאות שירות, סיסמאות וחיבורים');
  await screen(page).locator('[data-restore-left-out] summary').click();
  await expect(screen(page).locator('[data-restore-left-out]')).toContainText('מה שכבר יש במערכת הזו מהרשימה לא מוחלף.');
  await shot(page, 'left-out-dialog');
  await screen(page).locator('[data-restore-confirm]').fill('RESTORE');
  await screen(page).locator('[data-restore-go]').click();
  await expect(screen(page).locator('[data-backup-msg]')).toBeVisible();
  expect(await words(page, '[data-restored-left-out] summary')).toContain('לא היה בגיבוי ולכן לא חזר: קריאות שירות');
  await noSideScroll(page);
  await shot(page, 'left-out-restored');
});

test('a backup that was made before: it does not say, so the whole list is shown', async ({ page }) => {
  await open(page, { rows: [row(null)] });
  await screen(page).locator('[data-backup-restore]').first().click();
  expect(await words(page, '[data-restore-left-out] summary')).toContain('הגיבוי לא מפרט מה חסר בו.');
  await expect(screen(page).locator('[data-restore-left-out] li')).toHaveCount(28);
});

test('in English', async ({ page }) => {
  await open(page, { lang: 'en', list: { not_included: CODES } });
  expect(await words(page, '[data-backup-left-out] summary')).toBe('Not included in the backup: Service requests, Calendars and meetings and 4 more');
});
