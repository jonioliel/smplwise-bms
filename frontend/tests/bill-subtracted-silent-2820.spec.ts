import { test, expect, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { EL, noOverflow, open, screen, watchErrors, type Ctl } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';
// Needs the Vite DEV server (the electricity harness page), as electricity-bills.spec.ts. Every project: desktop, tablet, mobile.
//   --project=desktop --project=tablet --project=mobile

// BILL-SUBTRACTED-SILENT-2820: the formula takes a meter off, and that meter did not report until the end of the bill. The draft says that it waits and why, the
// issue dialog says since when and that the bill may be too high, and nothing is issued without a reason.
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'BILL-SUBTRACTED-SILENT-2820');
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
const bill = async (page: Page, sameDays: Ctl['sameDays'] = 'silent') => {
  await open(page, `${EL}/bills/b101`, { ctl: { sameDays } });
  await screen(page, 'bill');
};
const scrolls = (page: Page) =>
  page.locator('[data-dialog="issue"]').evaluate((d) => {
    const boxes = Array.from(d.shadowRoot?.querySelectorAll('*') ?? []).flatMap((e) => [e, ...Array.from(e.shadowRoot?.querySelectorAll('*') ?? [])]);
    return boxes.filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.clientHeight > 1).length;
  });

test('the draft says why it waits, and the dialog asks for a reason', async ({ page }, info) => {
  const errs = watchErrors(page);
  await bill(page);
  await expect(page.locator('[data-elec="bill"]')).toContainText('מחכה לאישור: מונה שמוחסר בחשבון לא דיווח, וייתכן שהסכום גבוה מדי');
  await shot(page, info, 'draft');
  await page.locator('[data-act="issue"]').click();
  const d = page.locator('[data-dialog="issue"]');
  await expect(d.locator('[data-odd-readings]')).toContainText('לא מדווח מאז 12.09.2026 07:15');
  await expect(d.locator('[data-odd-readings]')).toContainText('ייתכן שהחשבון גבוה מדי');
  await expect(d.locator('[data-take-off]')).toHaveCount(0);
  await expect(d.locator('[data-confirm]')).toHaveAttribute('disabled', '');
  await settle(page);
  expect(await scrolls(page)).toBe(0);
  await noOverflow(page);
  await shot(page, info, 'dialog');
  await d.locator('[data-issue-reason]').fill('הדייר בחו״ל');
  await d.locator('[data-confirm]').click();
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
  await expect(page.locator('[data-bill-log]')).toContainText('הונפק אחרי אישור שמונה שמוחסר בו לא דיווח');
  errs.expectNone();
});

test('a meter whose first reading came during the bill: what it measured before is not known', async ({ page }, info) => {
  await bill(page, 'openedLate');
  await expect(page.locator('[data-elec="bill"]')).toContainText('מחכה לאישור: מונה שמוחסר בחשבון לא דיווח, וייתכן שהסכום גבוה מדי');
  await page.locator('[data-act="issue"]').click();
  const d = page.locator('[data-dialog="issue"]');
  await expect(d.locator('[data-odd-readings]')).toContainText('הקריאה הראשונה שלו היא מ־12.09.2026 07:15');
  await expect(d.locator('[data-odd-readings]')).toContainText('אם המונה הותקן באותו יום, אפשר להנפיק');
  await expect(d.locator('[data-confirm]')).toHaveAttribute('disabled', '');
  await settle(page);
  expect(await scrolls(page)).toBe(0);
  await shot(page, info, 'dialog-opening');
});

test('in English, in the dark', async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
  await page.emulateMedia({ colorScheme: 'dark' });
  await bill(page);
  await page.locator('[data-act="issue"]').click();
  await expect(page.locator('[data-dialog="issue"] [data-odd-readings]')).toContainText('so the bill may be too high');
  await settle(page);
  expect(await scrolls(page)).toBe(0);
  await shot(page, info, 'dialog-en');
});

for (const told of [false, true]) {
  test(`the page of a bill whose customer is ${told ? 'told' : 'not told'}`, async ({ page }, info) => {
    await bill(page, told ? 'silentTold' : 'silent');
    const paper = page.locator('elec-bill-paper');
    await expect(paper).toBeVisible();
    await expect(paper.locator('[data-note="meter_not_reporting"]').filter({ hasText: 'גבוה מדי' })).toHaveCount(told ? 1 : 0);
    await expect(page.locator('[data-staff-note]')).toHaveCount(told ? 0 : 1);
    if (!told) await expect(page.locator('[data-staff-note]')).toContainText('ייתכן שהחשבון גבוה מדי');
    await noOverflow(page);
    await shot(page, info, told ? 'page-told' : 'page-staff');
  });
}

test('the choice in the settings of electricity: the staff only as it comes', async ({ page }, info) => {
  await open(page, '/system/infra/prices', {});
  await screen(page, 'settings-prices');
  const card = page.locator('[data-card="silent"]');
  await expect(card.locator('[data-silent-note="office"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('[data-silent-always]'), 'the choice is of a late first reading too').toContainText('הקריאה הראשונה של המונה היא אחרי תחילת התקופה');
  await card.scrollIntoViewIfNeeded();
  await noOverflow(page);
  await shot(page, info, 'settings');
  await card.locator('[data-silent-note="bill"]').click();
  await expect(card.locator('[data-silent-note="bill"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-card="catch-up"] [data-catch-up-note="bill"]'), 'the note of a completion is a choice of its own').toHaveAttribute('aria-pressed', 'true');
});

test('the choice in the settings of water, in English', async ({ page }, info) => {
  const TELL = 'water.bill_tell_silent_meter';
  const saved: unknown[] = [];
  let tell = false;
  await installWaterMock(page, { rights: { can_manage: true } });
  await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
  await page.route(/infra\/water\/settings$/, (r) => {
    if (r.request().method() === 'PUT') {
      const body = r.request().postDataJSON() as Record<string, boolean>;
      saved.push(body);
      tell = body[TELL];
    }
    return r.fulfill({ json: { values: { 'water.enabled': true, [TELL]: tell }, editable: { [TELL]: true }, ranges: {}, sampler_running: true } });
  });
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/settings?set=prices'));
  await expect(page.locator('[data-card="shared"]')).toBeVisible({ timeout: 20_000 });
  const card = page.locator('[data-card="silent"]');
  await expect(card).toContainText('A bill that subtracts a meter which did not report');
  await expect(card).not.toContainText(/[א-ת]/);
  await card.scrollIntoViewIfNeeded();
  await noOverflow(page);
  await shot(page, info, 'settings-water-en');
  await card.locator('[data-silent-note="bill"]').click();
  await expect(card.locator('[data-silent-note="bill"]')).toHaveAttribute('aria-pressed', 'true');
  expect(saved).toEqual([{ [TELL]: true }]);
});
