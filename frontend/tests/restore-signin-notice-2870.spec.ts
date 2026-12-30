import { expect, test, type Page } from '@playwright/test';
import { backup, json, noSideScroll, open, screen, shot, words, type World } from './helpers/backup-world';

// RESTORE-SIGNIN-NOTICE-2870: after a restore on a new computer the page says that the choices about signing in did not come back (the server is
// mocked: helpers/backup-world.ts).
//   SW_BASE_URL=http://127.0.0.1:5262/ npx playwright test tests/restore-signin-notice-2870.spec.ts --workers=1

const NAME = 'manual-20261220-101500.zip';
const box = (page: Page) => screen(page).locator('[data-restore-sign-in]');

/** `said`: what the server answers in sign_in_to_choose; undefined - an older server. */
async function restore(page: Page, said: string[] | null | undefined, over: Partial<World> = {}): Promise<World> {
  const w = await open(page, { rows: [backup(NAME, 48 * 1024 ** 2, 'manual')], perms: ['rbac.assign'], ...over });
  w.more = async (route, p) => {
    if (!p.endsWith('/restore')) return false;
    await json(route, { name: NAME, mode: 'replace', scope: 'project+access', tables: { sites: 1 }, files: 12, files_skipped: 0, app_version: '2.87.0', created_at: null, not_included: [],
      ...(said === undefined ? {} : { sign_in_to_choose: said }) });
    return true;
  };
  await screen(page).locator('[data-backup-restore]').first().click();
  await screen(page).locator('[data-restore-confirm]').fill('RESTORE');
  await screen(page).locator('[data-restore-go]').click();
  await expect(screen(page).locator('[data-backup-msg]')).toBeVisible();
  return w;
}

test('the choices did not come back: the title, the sentence and the way to the settings', async ({ page }) => {
  const w = await restore(page, ['security.factor_policy', 'remote.require_mfa_admin']);
  await expect(box(page).locator('b')).toHaveText('הגדרות הכניסה לא שוחזרו');
  expect(await words(page, '[data-restore-sign-in]')).toBe(
    'הגדרות הכניסה לא שוחזרו הגיבוי שוחזר, אבל חלק מהגדרות הכניסה חזרו לברירת המחדל. יש לעבור על הגדרות האבטחה והגישה מבחוץ ולבחור אותן שוב. להגדרות האבטחה');
  await expect(box(page)).not.toContainText('factor_policy');
  await box(page).scrollIntoViewIfNeeded();
  await noSideScroll(page);
  await shot(page, 'restore-sign-in');
  expect(w.calls.filter((c) => c.includes('settings')), 'nothing is changed by itself').toEqual([]);
  await box(page).locator('[data-restore-sign-in-open]').click();
  await expect.poll(() => page.url()).toContain('#/system/access?tab=factor');
});

test('an older backup that does not say', async ({ page }) => {
  await restore(page, null);
  expect(await words(page, '[data-restore-sign-in]')).toBe('אם שיניתם בעבר את הגדרות הכניסה, יש לבחור אותן שוב. הן לא נשמרות בגיבוי הזה. להגדרות האבטחה');
  await noSideScroll(page);
  await shot(page, 'restore-sign-in-older');
});

test('whoever may not open those settings reads the words, without a button', async ({ page }) => {
  await restore(page, ['security.factor_policy'], { perms: [] });
  await expect(box(page).locator('b')).toHaveText('הגדרות הכניסה לא שוחזרו');
  await expect(box(page).locator('[data-restore-sign-in-open]')).toHaveCount(0);
});

for (const [what, said] of [['nothing was lost', []], ['an older server', undefined]] as const) {
  test(`no notice: ${what}`, async ({ page }) => {
    await restore(page, said as string[] | undefined);
    await expect(box(page)).toHaveCount(0);
  });
}

test('in English', async ({ page }) => {
  await restore(page, ['security.factor_policy'], { lang: 'en' });
  await expect(box(page).locator('b')).toHaveText('The sign-in settings were not restored');
  await shot(page, 'restore-sign-in-en');
});
