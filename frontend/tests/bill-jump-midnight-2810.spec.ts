import { test, expect, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { EL, noOverflow, open, screen, watchErrors, type Ctl } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';
// Needs the Vite DEV server (the electricity harness page), as electricity-bills.spec.ts. Every project: desktop, tablet, mobile.
//   --project=desktop --project=tablet --project=mobile

// BILL-JUMP-MIDNIGHT-2810: a jump over the midnight between two issued bills. Whoever corrects one of them is told of the other one before the issue, and after it a key
// opens its correction; the page of either bill says it until the two agree. Electricity on the mock layer, water on the mocked backend.
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'BILL-JUMP-MIDNIGHT-2810');
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
/** The dialog does not scroll, and nothing sticks out of the page. */
const fits = async (page: Page, dialog: string) => {
  await settle(page);
  const over = await page.locator(`[data-dialog="${dialog}"]`).evaluate((d) => {
    const boxes = Array.from(d.shadowRoot?.querySelectorAll('*') ?? []).flatMap((e) => [e, ...Array.from(e.shadowRoot?.querySelectorAll('*') ?? [])]);
    return boxes.filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.clientHeight > 1).map((e) => `${e.localName}.${e.className} +${e.scrollHeight - e.clientHeight}`);
  });
  expect(over).toEqual([]);
  await noOverflow(page);
};
const FIRST = '2026-08-0001-2';
const SECOND = '2026-09-0001';
const bill = (page: Page) => page.locator('[data-elec="bill"]');
/** From the list to the page of the bill with this number. */
const pick = async (page: Page, number: string) => {
  await screen(page, 'bills');
  await page.getByText(number, { exact: true }).locator('visible=true').first().click();
  await expect(bill(page).locator('[data-bill-number]')).toHaveText(number, { timeout: 20_000 });
};
const start = async (page: Page, number: string, ctl: Ctl['sameDays']) => {
  await open(page, `${EL}/bills`, { ctl: { sameDays: ctl } });
  await pick(page, number);
};
/** Its correction, up to the issue dialog. */
const correct = async (page: Page) => {
  await page.locator('[data-act="correct"]').click();
  await page.locator('[data-dialog="correct"] [data-confirm]').click();
  await expect(bill(page)).toHaveAttribute('data-bill-state', 'draft');
  await page.locator('[data-act="issue"]').click();
  return page.locator('[data-dialog="issue"]');
};
const issue = async (page: Page) => {
  const d = page.locator('[data-dialog="issue"]');
  await d.locator('[data-issue-reason]').fill('הצריכה אמיתית');
  await d.locator('[data-confirm]').click();
  return page.locator('[data-dialog="also"]');
};

test.describe('electricity', () => {
  test('the first bill is corrected: the second one is named, and a key opens its correction', async ({ page }, info) => {
    const errs = watchErrors(page);
    await start(page, FIRST, 'midnight');
    await expect(bill(page).locator('[data-also]')).toHaveCount(0);
    const d = await correct(page);
    await expect(d.locator('[data-also]')).toContainText(`ובחשבון ${SECOND} היא הורדה. אם זה נשאר כך, צריך לתקן גם אותו. יתווספו לו 200.00 קוט״ש`);
    await expect(d.locator('[data-correct-also]'), 'its correction is opened once this one is issued').toHaveCount(0);
    await shot(page, info, 'elec-draft');
    await fits(page, 'issue');
    const next = await issue(page);
    await expect(next.locator('[data-also]')).toContainText('צריך לתקן גם אותו.');
    await expect(next.locator('[data-correct-also]')).toHaveText(`תיקון חשבון ${SECOND}`);
    await shot(page, info, 'elec-issued');
    await fits(page, 'also');
    await next.locator('[data-cancel]').click();
    await expect(bill(page).locator('[data-correct-also]:visible')).toHaveCount(1);
    await shot(page, info, 'elec-page');
    await noOverflow(page);
    await bill(page).locator('[data-correct-also]:visible').click();
    await expect(bill(page)).toHaveAttribute('data-bill-state', 'draft');
    await expect(bill(page).locator('[data-bill-details]')).toContainText('01.09.2026');
    await page.locator('[data-act="issue"]').click();
    await expect(d.locator('[data-odd-row]')).toHaveCount(1);
    await expect(d.locator('[data-also]'), 'the two agree').toHaveCount(0);
    errs.expectNone();
  });

  test('the page of the other bill says that it is the one to correct', async ({ page }, info) => {
    await start(page, FIRST, 'midnight');
    await correct(page);
    await (await issue(page)).locator('[data-cancel]').click();
    await bill(page).locator('[data-back]').click();
    await pick(page, SECOND);
    await expect(bill(page).locator('[data-also-row="this"]:visible')).toContainText('ולכן צריך לתקן את החשבון הזה. יתווספו לו 200.00 קוט״ש');
    await shot(page, info, 'elec-page-this');
    await noOverflow(page);
    await bill(page).locator('[data-correct-also]:visible').click();
    await expect(bill(page)).toHaveAttribute('data-bill-state', 'draft');
  });

  test('the second bill is corrected: what the first one took off is put back there', async ({ page }, info) => {
    await start(page, SECOND, 'midnight');
    const d = await correct(page);
    await expect(d.locator('[data-removed-row]')).toContainText(`בחשבון ${FIRST} הורדה קפיצה`);
    await expect(d.locator('[data-put-back]')).toHaveCount(0);
    await expect(d.locator('[data-correct-there]')).toHaveText(`תיקון חשבון ${FIRST}`);
    await shot(page, info, 'elec-second');
    await fits(page, 'issue');
    await d.locator('[data-correct-there]').click();
    await expect(bill(page).locator('[data-bill-details]')).toContainText('01.08.2026');
    await expect(bill(page)).toHaveAttribute('data-bill-state', 'draft');
  });

  test('whoever may not correct bills is told that there is another one, and who can', async ({ page }, info) => {
    await start(page, FIRST, 'midnightHidden');
    const d = await correct(page);
    await expect(d.locator('[data-also]')).toContainText('נמצאת גם בחשבון אחר, ושם הוחלט אחרת. אם זה נשאר כך, צריך לתקן גם אותו. מי שמנהל את חשבונות החשמל יכול לתקן.');
    await expect(d).not.toContainText(SECOND);
    const next = await issue(page);
    await expect(next.locator('[data-also]')).toBeVisible();
    await expect(next.locator('[data-correct-also]')).toHaveCount(0);
    await shot(page, info, 'elec-hidden');
    await fits(page, 'also');
  });

  test('long names, large numbers and three bills', async ({ page }, info) => {
    await start(page, FIRST, 'midnightWorst');
    const d = await correct(page);
    await expect(d.locator('[data-also-row]')).toHaveCount(2);
    await expect(d.locator('[data-also]')).toContainText('ועוד 1');
    await shot(page, info, 'elec-worst');
    await noOverflow(page);
    await expect((await issue(page)).locator('[data-also-row]')).toHaveCount(2);
    await shot(page, info, 'elec-worst-issued');
    await fits(page, 'also');
  });

  test('English', async ({ page }, info) => {
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    await start(page, FIRST, 'midnight');
    const d = await correct(page);
    await expect(d.locator('[data-also]')).toContainText(`and bill ${SECOND} took it off. If it stays so, that bill needs a correction too. 200.00 kWh will be added to it`);
    await shot(page, info, 'elec-draft-en');
    await fits(page, 'issue');
    await expect((await issue(page)).locator('[data-correct-also]')).toHaveText(`Correct bill ${SECOND}`);
  });
});

test.describe('water', () => {
  const METER = { id: 'w2', name: 'משרדים צפון' };
  const ALSO = {
    bill: { id: 'b1', number: '2026-10-0002', period: { from: '2026-10-01', to: '2026-10-31' } }, needs: 'other', correction_id: null, change: '1.000', total: '154.62', new_total: '172.51',
    jumps: [{ meter: METER, day: '2026-10-01', here: '0.000', there: '2.000' }],
  };
  const TOLD = { revision: null, unchecked_until: null, billed: [], small: [], readings: [], removed: [], unbilled_hours: [], reason_required: false, also: [ALSO] };

  test('the same words and keys, and a refusal is shown where the key is', async ({ page }, info) => {
    await installWaterMock(page);
    await page.route(/infra\/water\/bills\/b4\/before-issue$/, (r) => r.fulfill({ json: TOLD }));
    await page.route(/infra\/water\/bills\/b4\/issue$/, async (r) => {
      const now = await page.evaluate(async (u) => (await fetch(u)).json() as Promise<object>, r.request().url().replace(/\/issue$/, ''));
      return r.fulfill({ json: { ...now, state: 'issued', number: '2026-09-0007', actions: ['pdf', 'sent'] } });
    });
    const asked: string[] = [];
    await page.route(/infra\/water\/bills\/b1\/correct$/, (r) => {
      asked.push(r.request().method());
      return r.fulfill({ status: 409, json: { code: 'bill_state', user_message: 'כבר קיימת טיוטת תיקון לחיוב זה.', retryable: false, correlation_id: '', details: {} } });
    });
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/bills/b4'));
    await page.locator('[data-act="issue"]').click();
    const d = page.locator('[data-dialog="issue"]');
    await expect(d.locator('[data-also]')).toContainText('ובחשבון 2026-10-0002 היא הורדה. אם זה נשאר כך, צריך לתקן גם אותו. יתווספו לו 1.000 מ״ק');
    await expect(d.locator('[data-confirm]'), 'it is told, and it asks for nothing').not.toHaveAttribute('disabled', '');
    await shot(page, info, 'water-draft');
    await fits(page, 'issue');
    await d.locator('[data-confirm]').click();
    const next = page.locator('[data-dialog="also"]');
    await expect(next.locator('[data-correct-also]')).toHaveText('תיקון חשבון 2026-10-0002');
    await shot(page, info, 'water-issued');
    await fits(page, 'also');
    await next.locator('[data-correct-also]').click();
    await expect(next.getByRole('alert')).toContainText('כבר קיימת טיוטת תיקון');
    expect(asked).toEqual(['POST']);
    await next.locator('[data-cancel]').click();
    await expect(page.locator('[data-water="bill"] [data-also]:visible')).toHaveCount(1);
  });
});
