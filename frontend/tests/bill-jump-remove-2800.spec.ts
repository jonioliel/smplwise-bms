import { test, expect, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { EL, noOverflow, open, screen, watchErrors, type Ctl } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';
// Needs the Vite DEV server (the electricity harness page), as electricity-bills.spec.ts. Every project: desktop, tablet, mobile.
//   --project=desktop --project=tablet --project=mobile

// BILL-JUMP-REMOVE-2800: from the issue dialog, a false jump of a meter is taken off the draft with an amount and a reason, or put back. The window
// says what the bill will be, and the issue dialog is there again after it. Electricity on the mock layer, water on the mocked backend.
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'BILL-JUMP-REMOVE-2800');
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
const bill = async (page: Page, sameDays: Ctl['sameDays']) => {
  await open(page, `${EL}/bills/b101`, { ctl: { sameDays } });
  await screen(page, 'bill');
};
const issueDialog = async (page: Page) => {
  await page.locator('[data-act="issue"]').click();
  return page.locator('[data-dialog="issue"]');
};
/** What scrolls in the window, and by how much. */
const scrolls = async (page: Page, dialog: 'issue' | 'jump') => {
  await settle(page);
  return page.locator(`[data-dialog="${dialog}"]`).evaluate((d) => {
    const boxes = Array.from(d.shadowRoot?.querySelectorAll('*') ?? []).flatMap((e) => [e, ...Array.from(e.shadowRoot?.querySelectorAll('*') ?? [])]);
    return boxes.filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.clientHeight > 1).map((e) => `${e.localName}.${e.className} +${e.scrollHeight - e.clientHeight}`);
  });
};

test.describe('electricity', () => {
  test('take a jump off: the amount, the reason, what the bill will be, and back to the issue dialog', async ({ page }, info) => {
    const errs = watchErrors(page);
    await bill(page, 'readings');
    const paper = page.locator('[data-elec-paper]');
    await expect(paper).toContainText('קריאת הסוף פחות קריאת הפתיחה.');
    const d = await issueDialog(page);
    await expect(d.locator('[data-take-off]')).toHaveCount(1); // the reading that is held was not counted: nothing to take off
    await shot(page, info, 'elec-issue');
    expect(await scrolls(page, 'issue')).toEqual([]);
    await d.locator('[data-take-off]').click();
    const j = page.locator('[data-dialog="jump"]');
    await expect(j.locator('[data-jump-amount]')).toHaveValue('411.60');
    await expect(j.locator('[data-jump-real]')).toContainText('צריכה אמיתית לא מורידים');
    await expect(j.locator('[data-after]').first()).not.toHaveText('…');
    const total = await j.locator('[data-after]').nth(1).textContent();
    await expect(j.locator('[data-confirm]')).toHaveAttribute('disabled', '');
    await j.locator('[data-jump-reason]').fill('תקלה בתקשורת עם המונה');
    await expect(j.locator('[data-confirm]')).not.toHaveAttribute('disabled', '');
    await shot(page, info, 'elec-take-off');
    expect(await scrolls(page, 'jump')).toEqual([]);
    await noOverflow(page);
    await j.locator('[data-confirm]').click();
    await expect(d.locator('[data-removed]')).toContainText('הורדו 411.60 קוט״ש: קפיצה של 412.50 במונה');
    await expect(d.locator('[data-take-off]')).toHaveCount(0);
    await expect(d.locator('dl')).toContainText((total ?? '').trim());
    await shot(page, info, 'elec-taken-off');
    expect(await scrolls(page, 'issue')).toEqual([]);
    await d.locator('[data-cancel]').click();
    await expect(page.locator('[data-bill-log]')).toContainText('קפיצה של 412.50, דנה. הסיבה: תקלה בתקשורת עם המונה');
    // BILL-REVIEW-FIXES-2800: the readings alone do not come to the consumption any more
    await expect(paper).toContainText('קריאת הסוף פחות קריאת הפתיחה, ופחות מה שהורד ממנה בגלל קפיצה שגויה.');
    errs.expectNone();
  });

  test('another amount: a new total, and never more than the jump', async ({ page }) => {
    await bill(page, 'readings');
    await (await issueDialog(page)).locator('[data-take-off]').click();
    const j = page.locator('[data-dialog="jump"]');
    await expect(j.locator('[data-after]').first()).not.toHaveText('…');
    const before = await j.locator('[data-after]').first().textContent();
    await j.locator('[data-jump-reason]').fill('נבדק');
    await j.locator('[data-jump-amount]').fill('412.51');
    await expect(j.locator('[data-jump-amount]')).toHaveAttribute('aria-invalid', 'true');
    await expect(j.locator('[data-confirm]')).toHaveAttribute('disabled', '');
    await j.locator('[data-jump-amount]').fill('100');
    await expect(j.locator('[data-confirm]')).not.toHaveAttribute('disabled', '');
    await expect(j.locator('[data-after]').first()).not.toHaveText('…');
    expect(await j.locator('[data-after]').first().textContent()).not.toBe(before);
    await j.locator('[data-cancel]').click();
    await expect(page.locator('[data-dialog="issue"] [data-take-off]')).toBeVisible(); // nothing changed
  });

  test('put it back, with a reason', async ({ page }, info) => {
    await bill(page, 'readings');
    const d = await issueDialog(page);
    const was = await d.locator('dl').textContent();
    await d.locator('[data-take-off]').click();
    const j = page.locator('[data-dialog="jump"]');
    await j.locator('[data-jump-reason]').fill('תקלה');
    await j.locator('[data-confirm]').click();
    await d.locator('[data-put-back]').click();
    await expect(j.locator('[data-jump-amount]')).toHaveCount(0);
    await expect(j.locator('[data-jump-real]')).toHaveCount(0);
    await expect(j.locator('[data-jump-reason]')).toHaveValue('');
    await expect(j.locator('[data-after]').first()).not.toHaveText('…');
    await j.locator('[data-jump-reason]').fill('העומס היה אמיתי');
    await shot(page, info, 'elec-put-back');
    expect(await scrolls(page, 'jump')).toEqual([]);
    await j.locator('[data-confirm]').click();
    await expect(d.locator('[data-take-off]')).toBeVisible();
    expect(await d.locator('dl').textContent()).toBe(was);
    await d.locator('[data-cancel]').click();
    await expect(page.locator('[data-bill-log]')).toContainText('הוחזרה לחשבון');
  });

  test('a draft that waits for the bill before it says for which', async ({ page }, info) => {
    await bill(page, 'previous');
    await expect(page.locator('[data-elec="bill"] [data-waits]')).toContainText('מחכה להנפקת החשבון של אוגוסט');
    await shot(page, info, 'elec-previous');
  });

  test('English', async ({ page }, info) => {
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    await bill(page, 'readings');
    await (await issueDialog(page)).locator('[data-take-off]').click();
    const j = page.locator('[data-dialog="jump"]');
    await expect(j.locator('[data-confirm]')).toHaveText('Take off the bill');
    await expect(j.locator('[data-after]').first()).not.toHaveText('…');
    await shot(page, info, 'elec-take-off-en');
    expect(await scrolls(page, 'jump')).toEqual([]);
  });
});

test.describe('water', () => {
  const METER = { id: 'w2', name: 'משרדים צפון' };
  const JUMP = {
    revision: 'w-2', unchecked_until: null, billed: [], small: [], removed: [], unbilled_hours: [], reason_required: true, also: [],
    readings: [{ meter: METER, kind: 'jump', at: '2026-10-05T05:00:00Z', day: '2026-10-05', last_day: '2026-10-05', amount: '3.050', count: 1, pace: null, take_off: '3.000', partly: true }],
  };
  const DONE = {
    revision: null, unchecked_until: null, billed: [], small: [], readings: [], unbilled_hours: [], reason_required: false, also: [],
    removed: [{ meter: METER, at: '2026-10-05T05:00:00Z', day: '2026-10-05', amount: '1.500', jump: '3.050', bill: null, decided: null }, { meter: METER, at: '2026-10-01T05:00:00Z', day: '2026-10-01', amount: '0.200', jump: '0.400', bill: '2026-09-0002', decided: null }],
  };

  test('the same window, and the click carries the meter, the time, the amount and the reason', async ({ page }, info) => {
    const sent: Record<string, unknown>[] = [];
    let told: object = JUMP;
    let refuse = true;
    await installWaterMock(page);
    await page.route(/infra\/water\/bills\/b4\/before-issue$/, (r) => r.fulfill({ json: told }));
    await page.route(/infra\/water\/bills\/b4\/jumps\/preview$/, (r) => r.fulfill({ json: { amount: '16.380', total: '154.62' } }));
    await page.route(/infra\/water\/bills\/b4\/jumps$/, async (r) => {
      sent.push(r.request().postDataJSON() as Record<string, unknown>);
      if (refuse) return r.fulfill({ status: 409, json: { code: 'jump_gone', user_message: 'הקפיצה הזאת כבר לא מחכה בחשבון. יש לרענן את הדף.', retryable: false, correlation_id: '', details: {} } });
      told = DONE;
      const now = await page.evaluate(async (u) => (await fetch(u)).json() as Promise<object>, r.request().url().replace(/\/jumps$/, ''));
      return r.fulfill({ json: { ...now, total: '154.62' } });
    });
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/bills/b4'));
    await page.locator('[data-act="issue"]').click();
    const d = page.locator('[data-dialog="issue"]');
    await d.locator('[data-take-off]').click();
    const j = page.locator('[data-dialog="jump"]');
    await expect(j).toContainText('חלק מהקפיצה נספר בתקופה הסמוכה');
    await expect(j.locator('[data-after]').first()).toHaveText('16.380');
    await j.locator('[data-jump-reason]').fill('תקלה');
    await j.locator('[data-confirm]').click();
    await expect(j.getByRole('alert')).toContainText('כבר לא מחכה');
    await shot(page, info, 'water-take-off');
    expect(await scrolls(page, 'jump')).toEqual([]);
    refuse = false;
    await j.locator('[data-confirm]').click();
    await expect(d.locator('[data-removed-row]')).toHaveCount(2);
    await expect(d.locator('[data-put-back]')).toHaveCount(1); // what the bill before decided is put back only there
    await expect(d.locator('[data-removed]')).toContainText('בחשבון 2026-09-0002 הורדה קפיצה');
    await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
    await shot(page, info, 'water-taken-off');
    expect(sent[1]).toMatchObject({ meter_id: 'w2', at: '2026-10-05T05:00:00Z', amount: '3.000', reason: 'תקלה' });
    await noOverflow(page);
  });
});
