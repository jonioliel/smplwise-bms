import { test, expect, type Page, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { EL, noOverflow, notWithoutReason, open, screen, watchErrors, type Ctl } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';
// Needs the Vite DEV server (the electricity harness page), as electricity-bills.spec.ts. Every project: desktop, tablet, mobile.
//   --project=desktop --project=tablet --project=mobile

// BILL-SAME-DAYS-WARN-2800: the issue dialog names the issued bills that already charge the same meter for the same days, in one list, with two
// buttons: issue anyway, or go back. Electricity on the mock layer (`sameDays` of the demo control), water on the mocked backend.
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'BILL-SAME-DAYS-WARN-2800');
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(DIR, `${name}-${info.project.name}.png`) });
};
const english = (page: Page) => page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
const elecDialog = async (page: Page, sameDays: Ctl['sameDays']) => {
  await open(page, `${EL}/bills/b101`, { ctl: { sameDays } });
  await screen(page, 'bill');
  await page.locator('[data-act="issue"]').click();
  return page.locator('[data-dialog="issue"]');
};
/** What has to be scrolled in the dialog, and by how much: nothing. */
const scrolls = async (page: Page) => {
  await settle(page);
  return page.locator('[data-dialog="issue"]').evaluate((d) => {
    const boxes = Array.from(d.shadowRoot?.querySelectorAll('*') ?? []).flatMap((e) => [e, ...Array.from(e.shadowRoot?.querySelectorAll('*') ?? [])]);
    return boxes.filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.clientHeight > 1).map((e) => `${e.localName}.${e.className} +${e.scrollHeight - e.clientHeight}`);
  });
};

test.describe('electricity', () => {
  test('one bill: the sentence, issue anyway, and the log keeps who', async ({ page }, info) => {
    const errs = watchErrors(page);
    const d = await elecDialog(page, 'one');
    await expect(d.locator('[data-same-days]')).toContainText('כבר חויב ב־16 עד 30 בספטמבר אצל');
    await expect(d.locator('[data-confirm]')).toHaveText('הנפקה בכל זאת');
    await expect(d.locator('[data-cancel]')).toHaveText('חזרה');
    await shot(page, info, 'elec-one');
    await noOverflow(page);
    await d.locator('[data-confirm]').click();
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
    await expect(page.locator('[data-bill-log]')).toContainText('הונפק אחרי אישור על ימים שכבר חויבו');
    errs.expectNone();
  });

  test('going back issues nothing', async ({ page }) => {
    const d = await elecDialog(page, 'one');
    await d.locator('[data-cancel]').click();
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'draft');
  });

  test('several bills: one list in the same dialog, without scrolling', async ({ page }, info) => {
    const d = await elecDialog(page, 'many');
    await expect(d.locator('[data-same-days] [data-same-days-row]')).toHaveCount(4);
    await expect(d.locator('[data-same-days]')).toContainText('ועוד 2');
    await expect(page.locator('[data-dialog="issue"]')).toHaveCount(1);
    expect(await scrolls(page)).toEqual([]);
    await shot(page, info, 'elec-many');
    await noOverflow(page);
  });

  test('a multiplied meter says so and offers the meter settings', async ({ page }, info) => {
    const d = await elecDialog(page, 'multiplied');
    await expect(d.locator('[data-same-days]')).toContainText('אפשר להעביר את היחס להגדרות המונה');
    await shot(page, info, 'elec-multiplied');
  });

  test('a bill issued while the dialog was open: the click stops once and shows it', async ({ page }, info) => {
    const d = await elecDialog(page, 'race');
    await expect(d.locator('[data-same-days]')).toHaveCount(0);
    await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
    await d.locator('[data-confirm]').click();
    await expect(d.locator('[data-same-days]')).toContainText('כבר חויב');
    await expect(d.locator('.alert.err')).toHaveCount(0);
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'draft');
    await shot(page, info, 'elec-race');
    await d.locator('[data-confirm]').click();
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
  });

  test('a jump that was counted and a reading that is still held: said with the day and the amount', async ({ page }, info) => {
    const d = await elecDialog(page, 'readings');
    await expect(d.locator('[data-odd-readings]')).toContainText('קפץ ב־10 בספטמבר ב־412.50 קוט״ש. הקפיצה נספרה בחשבון.');
    await expect(d.locator('[data-odd-readings]')).toContainText('היא עוד לא נספרה.');
    await expect(d.locator('[data-confirm]')).toHaveText('הנפקה בכל זאת');
    // BILL-JUMP-HOLD-2800: an unusual reading is approved with a reason, and the reason stays in the history of the bill
    await notWithoutReason(page, d);
    await d.locator('[data-issue-reason]').fill('   ');
    await notWithoutReason(page, d);
    await d.locator('[data-issue-reason]').fill('נבדק מול המונה');
    await shot(page, info, 'elec-readings');
    await noOverflow(page);
    await d.locator('[data-confirm]').click();
    await expect(page.locator('[data-bill-log]')).toContainText('הונפק אחרי אישור על קריאה חריגה של מונה, דנה. הסיבה: נבדק מול המונה');
  });

  test('both at once still fit the dialog', async ({ page }, info) => {
    const d = await elecDialog(page, 'both');
    await expect(d.locator('[data-same-days]')).toBeVisible();
    await expect(d.locator('[data-same-days]')).toContainText('ועוד 5');
    await expect(d.locator('[data-odd-readings] [data-take-off]')).toBeVisible();
    await shot(page, info, 'elec-both');
    expect(await scrolls(page)).toEqual([]);
    await noOverflow(page);
  });

  test('a limit that is too low: said in its own words, in the dialog and on the page of the draft', async ({ page }, info) => {
    const d = await elecDialog(page, 'lowLimit');
    await expect(d.locator('[data-odd-readings]')).toContainText('כנראה נמוכה מדי: הוא מודד 640 קילוואט, הרבה מעליה.');
    expect(await scrolls(page)).toEqual([]);
    await shot(page, info, 'elec-low-limit');
    await notWithoutReason(page, d);
    await d.locator('[data-cancel]').click();
    await expect(page.locator('[data-elec="bill"] [data-waits]')).toContainText('מחכה לאישור: המגבלה של אחד המונים כנראה נמוכה מדי');
  });

  test('jumps that are ordinary for the meter: told, and nothing has to be approved', async ({ page }, info) => {
    const d = await elecDialog(page, 'small');
    await expect(d.locator('[data-small-steps]')).toContainText('14 פעמים, 1204.00 קוט״ש בסך הכול. הכול נספר בחשבון, ואין צורך באישור.');
    await expect(d.locator('[data-issue-reason]')).toHaveCount(0);
    await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
    await shot(page, info, 'elec-small');
    await d.locator('[data-confirm]').click();
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
  });

  test('days whose readings were deleted: said, and the buttons stay as they are', async ({ page }, info) => {
    const d = await elecDialog(page, 'unchecked');
    await expect(d.locator('[data-unchecked]')).toContainText('הימים עד 24 בספטמבר לא נבדקו לקריאות חריגות, כי הקריאות כבר נמחקו.');
    await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
    await shot(page, info, 'elec-unchecked');
    await d.locator('[data-confirm]').click();
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
    await expect(page.locator('[data-bill-log]')).toContainText('לא נבדקו לקריאות חריגות');
  });

  test('nothing to say: the dialog is as it was', async ({ page }) => {
    const d = await elecDialog(page, undefined);
    await expect(d.locator('[data-same-days]')).toHaveCount(0);
    await expect(d.locator('[data-confirm]')).toHaveText('הנפקה');
  });

  test('an automatic draft that waits says why, in the list and on its page', async ({ page }, info) => {
    await open(page, `${EL}/bills`, { ctl: { sameDays: 'one' } });
    await screen(page, 'bills');
    const row = page.locator('[data-bill-row="b101"]');
    await expect(row.locator('[data-waits]')).toHaveText('מחכה לאישור: המונה כבר חויב בימים האלה בחשבון אחר');
    await expect(page.locator('[data-waits]')).toHaveCount(1);
    await shot(page, info, 'elec-list-waits');
    await noOverflow(page);
    await open(page, `${EL}/bills/b101`, { ctl: { sameDays: 'one' } });
    await screen(page, 'bill');
    await expect(page.locator('[data-elec="bill"] [data-waits]')).toContainText('מחכה לאישור');
  });

  test('English', async ({ page }, info) => {
    await english(page);
    const d = await elecDialog(page, 'one');
    await expect(d.locator('[data-same-days]')).toContainText('was already billed for 16 to 30 September to');
    await expect(d.locator('[data-confirm]')).toHaveText('Issue anyway');
    await expect(d.locator('[data-cancel]')).toHaveText('Back');
    await shot(page, info, 'elec-one-en');
  });
});

test.describe('water', () => {
  const FOUND = {
    revision: 'w-1', unchecked_until: null, readings: [], small: [], removed: [], unbilled_hours: [], reason_required: false, also: [],
    billed: [{ bill_id: 'b1', account_id: 'ac2', account_name: 'משרדים צפון', customer: { id: 'c2', customer_number: '0002', name: 'משרדי הצפון' }, number: 'W-2026-0031',
      meters: [{ id: 'w2', name: 'משרדים צפון' }], from: '2026-10-01', to: '2026-10-09', multiplied: false }],
  };
  const JUMP = {
    revision: 'w-2', unchecked_until: null, billed: [], small: [], removed: [], unbilled_hours: [], reason_required: true, also: [],
    readings: [{ meter: { id: 'w2', name: 'משרדים צפון' }, kind: 'jump', at: '2026-10-05T05:00:00Z', day: '2026-10-05', last_day: '2026-10-05', amount: '3.050', count: 1, pace: null, take_off: null, partly: false }],
  };
  async function water(page: Page, hash: string, lang?: 'en', found: object = FOUND) {
    const sent: Record<string, unknown>[] = [];
    await installWaterMock(page);
    if (lang) await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': lang }, stored: ['ui.lang'] } }));
    await page.route(/infra\/water\/bills\/b4\/before-issue$/, (r) => r.fulfill({ json: found }));
    await page.route(/infra\/water\/bills\/b4\/issue$/, (r) => {
      sent.push(r.request().postDataJSON() as Record<string, unknown>);
      return r.fulfill({ status: 409, json: { code: 'issue_needs_confirmation', user_message: 'x', retryable: false, correlation_id: '', details: found } });
    });
    await page.goto('about:blank');
    await page.goto(waterUrl(hash));
    return sent;
  }

  test('the same sentence and buttons, and the click carries what was seen', async ({ page }, info) => {
    const sent = await water(page, '/infra/water/bills/b4');
    await page.locator('[data-act="issue"]').click();
    const d = page.locator('[data-dialog="issue"]');
    await expect(d.locator('[data-same-days]')).toContainText('המונה משרדים צפון כבר חויב ב־1 עד 9 באוקטובר אצל משרדי הצפון, חשבון W-2026-0031.');
    await expect(d.locator('[data-confirm]')).toHaveText('הנפקה בכל זאת');
    await expect(d.locator('[data-cancel]')).toHaveText('חזרה');
    await shot(page, info, 'water-one');
    await d.locator('[data-confirm]').click();
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0].seen).toBe('w-1');
  });

  test('an unusual reading of a water meter is approved with a reason too', async ({ page }, info) => {
    const sent = await water(page, '/infra/water/bills/b4', undefined, JUMP);
    await page.locator('[data-act="issue"]').click();
    const d = page.locator('[data-dialog="issue"]');
    await expect(d.locator('[data-odd-readings]')).toContainText('המונה משרדים צפון קפץ ב־5 באוקטובר ב־3.050 מ״ק. הקפיצה נספרה בחשבון.');
    await d.locator('[data-confirm]').click();
    await expect(d.locator('[data-issue-reason]')).toBeFocused(); // ISSUE-DIALOG-EN-2850: pressed without a reason, it goes to the field
    await expect(d.locator('[data-issue-reason-error]')).toBeInViewport({ ratio: 1 });
    expect(sent).toEqual([]);
    await d.locator('[data-issue-reason]').fill('מילוי הבריכה');
    await shot(page, info, 'water-jump');
    await d.locator('[data-confirm]').click();
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0]).toMatchObject({ seen: 'w-2', reason: 'מילוי הבריכה' });
  });

  test('both at once, with the key that takes the jump off, still fit the dialog', async ({ page }, info) => {
    const other = { ...FOUND.billed[0], bill_id: 'b2', number: 'W-2026-0032', customer: { id: 'c3', customer_number: '0003', name: 'מאפיית השקד' } };
    await water(page, '/infra/water/bills/b4', undefined, { ...JUMP, billed: [...FOUND.billed, other], readings: [{ ...JUMP.readings[0], take_off: '3.050' }] });
    await page.locator('[data-act="issue"]').click();
    const d = page.locator('[data-dialog="issue"]');
    await expect(d.locator('[data-take-off]')).toBeVisible();
    await expect(d.locator('[data-same-days]')).toContainText('ועוד 1');
    await shot(page, info, 'water-both');
    expect(await scrolls(page)).toEqual([]);
    await noOverflow(page);
  });

  // METER-LEVEL-MEMORY-2800: the longest sentences
  const FELL = { ...JUMP.readings[0], kind: 'level_down', amount: '12873.050', subtracted: true };
  const LONG = [FELL, { ...FELL, count: 3, last_day: '2026-10-28', subtracted: false }, { ...FELL, kind: 'maybe_reset', count: 2, last_day: '2026-10-28' }];
  for (const [name, billed] of [['alone', []], ['beside other bills', [...FOUND.billed, { ...FOUND.billed[0], bill_id: 'b2', number: 'W-2026-0032' }]]] as const)
    test(`what a fall of a meter can mean, and that the meter is subtracted, fit the dialog: ${name}`, async ({ page }, info) => {
      await water(page, '/infra/water/bills/b4', undefined, { ...JUMP, billed, readings: LONG });
      await page.locator('[data-act="issue"]').click();
      const row = page.locator('[data-dialog="issue"] [data-odd-row]').first();
      await expect(row).toContainText('אם המספר שלפני כן היה שגוי, נספרו בו עד 12873.050 מ״ק יותר ממה שהוא מדד. אם לא, חסר חלק ממה שהוא מדד. המונה הזה מוחסר בחשבון.');
      await shot(page, info, billed.length ? 'water-fell-both' : 'water-fell');
      await expect(page.locator('[data-dialog="issue"] [data-odd-row]')).toHaveCount(billed.length ? 1 : 3);
      expect(await scrolls(page)).toEqual([]);
      await noOverflow(page);
    });

  test('an automatic draft that waits says why in the list and on its page', async ({ page }, info) => {
    await installWaterMock(page, { waits: true });
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/bills'));
    await expect(page.locator('[data-bill-row="b4"]:visible [data-waits]')).toHaveText('מחכה לאישור: המונה כבר חויב בימים האלה בחשבון אחר');
    await shot(page, info, 'water-list-waits');
    await page.goto(waterUrl('/infra/water/bills/b4'));
    await expect(page.locator('[data-water="bill"] [data-waits]')).toContainText('מחכה לאישור');
  });

  test('English', async ({ page }, info) => {
    await english(page);
    await water(page, '/infra/water/bills/b4', 'en');
    await page.locator('[data-act="issue"]').click();
    const d = page.locator('[data-dialog="issue"]');
    await expect(d.locator('[data-confirm]')).toHaveText('Issue anyway');
    await shot(page, info, 'water-one-en');
  });
});
