import { test, expect } from '@playwright/test';
import path from 'node:path';
import { noOverflow, open, screen, watchErrors } from './electricity-ui';

// RESIDENT-BILLS-UI-2800 "how to pay": the management writes it once in the billing settings, and every resident sees it on a bill that is not paid.
// Needs the Vite DEV server, as electricity-accounts.spec.ts. Invented names and numbers only. SW_BILLS_OUT=<folder> keeps a picture.
const at = '/system/infra/business';
const how = '[data-how]';

test('how to pay: ordered details beside free words, a link only to a named https site, and who changed them and when', async ({ page }, info) => {
  const errs = watchErrors(page);
  await open(page, at, { ctl: { resident_bills: true } });
  await screen(page, 'settings-business');
  const box = page.locator(how);
  await expect(box).toContainText('איך משלמים');
  await expect(box).toContainText('הדייר רואה באפליקציה, בחשבון שעוד לא שולם, את הפרטים שהודפסו בו.');
  for (const k of ['payee', 'bank', 'branch', 'account', 'phone', 'link', 'text']) await expect(page.locator(`#h-${k}`), k).toHaveValue('');
  await expect(page.locator('[data-how-updated]'), 'nobody wrote it yet').toHaveCount(0);

  await page.locator('#h-payee').fill('נכסי הדוגמה בע״מ');
  await page.locator('#h-bank').fill('בנק הדוגמה');
  await page.locator('#h-branch').fill('000');
  await page.locator('#h-account').fill('12-0000000');
  await page.locator('#h-phone').fill('03-0000000');
  await page.locator('#h-link').fill('http://pay.example.org');
  await page.locator('#h-text').fill('אפשר גם בצ׳ק בתיבת ההנהלה בלובי.\nבכל תשלום לכתוב את מספר החשבון.');
  await page.locator('[data-save]').click();
  await expect(page.locator('[data-field-error="how_to_pay.link"]')).toContainText('https');
  await expect(page.locator('[data-elec="settings-business"] .alert.ok')).toHaveCount(0);

  await page.locator('#h-link').fill('https://pay.example.org/ela');
  await expect(page.locator('[data-field-error="how_to_pay.link"]')).toHaveCount(0);
  await page.locator('[data-save]').click();
  // RESIDENT-BANK-AS-PRINTED-2810: a bill that went out keeps its details in the app too
  await expect(page.locator('[data-confirm-dialog]')).toContainText('חשבון שכבר הופק ממשיך להציג את הפרטים שהודפסו בו, גם באפליקציה');
  await page.locator('[data-confirm-dialog] [data-confirm-ok]').click(); // PAY-DETAILS-CONFIRM-2800: where to pay is saved after a question
  await expect(page.locator('[data-elec="settings-business"] .alert.ok')).toContainText('נשמרו');
  await expect(page.locator('[data-how-updated]')).toHaveText(/^עודכן ב־\d\d\.\d\d\.\d{4} \d\d:\d\d על ידי .+/);
  await expect(page.locator('#h-account')).toHaveValue('12-0000000');
  await noOverflow(page);
  if (process.env.SW_BILLS_OUT) await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `settings-how-to-pay-${info.project.name}.png`), fullPage: true });

  // another setting is saved: the details, and who changed them, stay
  const said = await page.locator('[data-how-updated]').innerText();
  await page.locator('#b-name').fill('עסק חדש בע״מ');
  await page.locator('[data-save]').click();
  await expect(page.locator('[data-elec="settings-business"] .alert.ok')).toContainText('נשמרו');
  expect(await page.locator('[data-how-updated]').innerText()).toBe(said);
  errs.expectNone();
});

test('how to pay: who may not manage the settings reads it and cannot change it', async ({ page }) => {
  await open(page, at, { ctl: { persona: 'bills_only', resident_bills: true } });
  await screen(page, 'settings-business');
  await expect(page.locator('#h-account')).toBeDisabled();
  await expect(page.locator('[data-save]')).toHaveCount(0);
});

test('how to pay: an installation without residents or customer cards has it for the printed bill, and is not told of an app', async ({ page }) => {
  await open(page, at);
  await screen(page, 'settings-business');
  await expect(page.locator(how)).toContainText('הפרטים לחשבונות החשמל והמים המודפסים');
  await expect(page.locator(how)).not.toContainText('אפליקציה');
});
