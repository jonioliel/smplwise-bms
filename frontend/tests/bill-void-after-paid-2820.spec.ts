import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { EL, noOverflow, open, screen, watchErrors } from './electricity-ui';
import { settle } from './helpers/settle';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// BILL-VOID-AFTER-PAID-2820: a paid bill was corrected. The dialog that voids the correction says which payment is forgotten, and the dialog that issues a new bill for
// these days says it again, in electricity (the mock layer) and in water (the mocked backend). Every name and sum is invented. Needs the Vite DEV server.
//   SHOTS=<folder> npx playwright test tests/bill-void-after-paid-2820.spec.ts --workers=2 --project=desktop --project=tablet --project=mobile
const DIR = process.env.SHOTS ?? 'test-results/bill-void-after-paid';
const shot = async (page: Page, info: TestInfo, name: string) => {
  await settle(page);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
/** Nothing in the dialog has to be scrolled. */
const scrolls = (page: Page, dialog: string) => page.locator(`[data-dialog="${dialog}"]`).evaluate((d) => {
  const boxes = Array.from(d.shadowRoot?.querySelectorAll('*') ?? []).flatMap((e) => [e, ...Array.from(e.shadowRoot?.querySelectorAll('*') ?? [])]);
  return boxes.filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.clientHeight > 1).map((e) => `${e.localName}.${e.className}`);
});
const lang = (page: Page, l: 'he' | 'en') => (l === 'en' ? page.addInitScript(() => { if (location.protocol !== 'about:') localStorage.setItem('sw.ui.lang', 'en'); }) : Promise.resolve());
const WORDS = { he: { gone: 'אף חשבון בתוקף לא יזכיר את התשלום', so: 'התשלום הזה לא מקוזז כאן' }, en: { gone: 'no bill in force mentions the payment', so: 'This payment is not taken off here' } };

for (const l of ['he', 'en'] as const) {
  test(`electricity: before the void, ${l}`, async ({ page }, info) => {
    const errs = watchErrors(page);
    await lang(page, l);
    await open(page, `${EL}/bills/b106`); // it was marked as paid
    await screen(page, 'bill');
    for (const act of ['correct', 'issue']) {
      await page.locator(`[data-act="${act}"]`).click();
      await page.locator(`[data-dialog="${act}"] [data-confirm]`).click();
      await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', act === 'issue' ? 'issued' : 'draft');
    }
    await page.locator('[data-act="void"]').click();
    await expect(page.locator('[data-dialog="void"] [data-void-payment]')).toContainText(WORDS[l].gone);
    expect(await scrolls(page, 'void')).toEqual([]);
    await noOverflow(page);
    await shot(page, info, `void-electricity-${l}`);
    errs.expectNone();
  });

  test(`electricity: before the new bill, ${l}`, async ({ page }, info) => {
    const errs = watchErrors(page);
    await lang(page, l);
    await open(page, `${EL}/bills/b101`, { ctl: { sameDays: 'payment' } });
    await screen(page, 'bill');
    await page.locator('[data-act="issue"]').click();
    const d = page.locator('[data-dialog="issue"]');
    await expect(d.locator('[data-payments]')).toContainText('743.40');
    await expect(d.locator('[data-payments]')).toContainText(WORDS[l].so);
    await expect(d.locator('[data-issue-reason]'), 'no reason is asked for').toHaveCount(0);
    expect(await scrolls(page, 'issue')).toEqual([]);
    await noOverflow(page);
    await shot(page, info, `issue-electricity-${l}`);
    await d.locator('[data-confirm]').click();
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
    await expect(page.locator('[data-bill-log]')).toContainText('2026-09-0004');
    errs.expectNone();
  });

  test(`water: before the void and before the new bill, ${l}`, async ({ page }, info) => {
    const paid = { number: 'W-2026-0028', total: '743.40', on: '2026-10-02', from: '2026-09-01', to: '2026-09-30' };
    const none = { billed: [], readings: [], small: [], removed: [], unbilled_hours: [], unchecked_until: null, revision: null, reason_required: false, also: [], payments: [paid] };
    await installWaterMock(page);
    if (l === 'en') await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': l }, stored: ['ui.lang'] } }));
    await page.route(/infra\/water\/bills\/b[^/]+\/before-issue$/, (r) => r.fulfill({ json: { ...none, revision: r.request().url().includes('/b4/') ? 'p-1' : null } }));
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/bills/b3'));
    await page.locator('[data-act="void"]').click();
    await expect(page.locator('[data-dialog="void"] [data-void-payment]')).toContainText(WORDS[l].gone);
    expect(await scrolls(page, 'void')).toEqual([]);
    await shot(page, info, `void-water-${l}`);
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/bills/b4'));
    await page.locator('[data-act="issue"]').click();
    await expect(page.locator('[data-dialog="issue"] [data-payments]')).toContainText(WORDS[l].so);
    expect(await scrolls(page, 'issue')).toEqual([]);
    await noOverflow(page);
    await shot(page, info, `issue-water-${l}`);
  });
  test(`water: the payment could not be checked, and the money after the void, ${l}`, async ({ page }, info) => {
    await installWaterMock(page, { bill: { b3: { replaces_bill_id: 'b2' } }, sums: { open: '1696.90', paid: '548.21', paid_voided: '743.40' } });
    if (l === 'en') await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': l }, stored: ['ui.lang'] } }));
    await page.route(/infra\/water\/bills\/b3\/before-issue$/, (r) => r.fulfill({ status: 500, json: { code: 'internal', user_message: 'x', correlation_id: 'x', details: {} } }));
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/bills/b3'));
    await page.locator('[data-act="void"]').click();
    await expect(page.locator('[data-dialog="void"] [data-void-unchecked]')).toContainText(l === 'he' ? 'לא הצלחנו לבדוק' : 'could not check');
    expect(await scrolls(page, 'void')).toEqual([]);
    await shot(page, info, `void-unchecked-${l}`);
    // the payment was checked and there is none; only the bills beside it are unknown: that is said on the page, and the void says nothing of a payment
    await page.route(/infra\/water\/bills\/b3\/before-issue$/, (r) => r.fulfill({ json: { billed: [], readings: [], small: [], removed: [], unbilled_hours: [], unchecked_until: null, revision: null, reason_required: false, also: [], also_unchecked: true } }));
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/bills/b3'));
    await expect(page.locator('[data-also-unchecked]').first(), 'on the page; the closed window has it too').toBeVisible();
    await noOverflow(page);
    await shot(page, info, `also-unchecked-${l}`);
    await page.locator('[data-act="void"]').click();
    await expect(page.locator('[data-dialog="void"] [data-confirm]')).toBeVisible();
    await expect(page.locator('[data-void-unchecked], [data-void-payment]')).toHaveCount(0);
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/bills'));
    await expect(page.locator('[data-bt="corrected"]')).toContainText('743.40');
    await noOverflow(page);
    await shot(page, info, `tile-voided-${l}`);
  });
}
