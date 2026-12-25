import { test, expect, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { EL, noOverflow, open, screen, watchErrors } from './electricity-ui';
// Needs the Vite DEV server (the electricity harness page), as electricity-bills.spec.ts. Every project: desktop, tablet, mobile.

// BILL-SUBTRACTED-SILENT-2820: the formula takes a meter off, and that meter did not report until the end of the bill. The draft says that it waits and why, the
// issue dialog says since when and that the bill may be too high, and nothing is issued without a reason.
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'BILL-SUBTRACTED-SILENT-2820');
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
const bill = async (page: Page) => {
  await open(page, `${EL}/bills/b101`, { ctl: { sameDays: 'silent' } });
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
