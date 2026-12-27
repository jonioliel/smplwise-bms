import { expect, test, type Page } from '@playwright/test';
import { EL, open as openElec, screen } from './electricity-ui';
import { settle } from './helpers/settle';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// TURNOVER-HOUR-REST-2810: whoever issues a bill beside a turnover sees the hours of a quiet meter that are on nobody's bill, electricity and water. It is said in
// the issue window and stops nothing (invented bills only).
// Needs the Vite DEV server (the electricity harness page). The sizes are set inside.
//   npx playwright test tests/turnover-hour-rest-2810.spec.ts --workers=2

const dialog = (page: Page) => page.locator('[data-dialog="issue"]');
/** The sentence is whole, inside the window, and nothing has to be scrolled to the buttons. */
async function whole(page: Page) {
  await settle(page);
  const bad = await dialog(page).evaluate((d) => {
    const said = d.querySelector('[data-unbilled-hours]')!.getBoundingClientRect();
    const key = d.querySelector('[data-confirm]')!.getBoundingClientRect();
    const boxes = Array.from(d.shadowRoot?.querySelectorAll('*') ?? []).flatMap((e) => [e, ...Array.from(e.shadowRoot?.querySelectorAll('*') ?? [])]);
    return {
      out: [said, key].filter((b) => b.left < 0 || b.right > innerWidth + 1 || b.top < 0 || b.bottom > innerHeight + 1).length,
      scrolls: boxes.filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.clientHeight > 1).length,
    };
  });
  expect(bad).toEqual({ out: 0, scrolls: 0 });
}

for (const [width, height] of [[390, 844], [768, 1024], [1366, 768]] as const) {
  test(`the last bill of an electricity account, while its meter is quiet, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openElec(page, `${EL}/bills/b101`, { ctl: { sameDays: 'quiet' } });
    await screen(page, 'bill');
    await page.locator('[data-act="issue"]').click();
    await expect(dialog(page).locator('[data-unbilled-hours]')).toContainText('לא דיווח מ־30.09.2026 08:00 עד 14:00. מה שנצרך בשעות האלה לא יהיה בחשבון של אף אחד.');
    await whole(page);
    await expect(dialog(page).locator('[data-confirm]')).toBeEnabled();
    await expect(dialog(page).locator('[data-issue-reason]')).toHaveCount(0);
  });

  test(`the first bill of a water account, once it is known, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await installWaterMock(page);
    await page.route(/infra\/water\/bills\/b4\/before-issue$/, (r) => r.fulfill({
      json: {
        billed: [], readings: [], small: [], removed: [], unchecked_until: null, revision: null, reason_required: false,
        unbilled_hours: [{ meter: { id: 'w2', name: 'משרדים צפון' }, from: '2026-10-01T05:00:00Z', to: '2026-10-01T07:00:00Z', amount: '0.120', bill: { id: 'b1', number: 'W-2026-0031' }, change: '0.120', correction_id: null, subtracted: false }],
      },
    }));
    await page.goto(waterUrl('/infra/water/bills/b4'));
    await page.locator('[data-act="issue"]').click();
    await expect(dialog(page).locator('[data-unbilled-hours]')).toContainText(
      'המונה משרדים צפון מדד 0.120 מ״ק מ־01.10.2026 08:00 עד 10:00, והם לא בחשבון של אף אחד. אפשר להוסיף אותם בתיקון של חשבון W-2026-0031.');
    await whole(page);
    await expect(dialog(page).locator('[data-confirm]')).toBeEnabled();
  });

  for (const [change, says] of [['-0.120', 'תיקון של חשבון W-2026-0031 יוריד ממנו 0.120 מ״ק.'], ['0.000', 'תיקון של חשבון W-2026-0031 לא ישנה אותו.']] as const) {
    test(`UNBILLED-CHANGE-2820: a formula that takes the meter off, ${change}, ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await installWaterMock(page);
      const hours = (id: string, name: string) => ({ meter: { id, name }, from: '2026-10-01T05:00:00Z', to: '2026-10-01T07:00:00Z', amount: '0.120', bill: { id: 'b1', number: 'W-2026-0031' }, change, correction_id: null, subtracted: id === 'w2' });
      await page.route(/infra\/water\/bills\/b4\/before-issue$/, (r) => r.fulfill({
        json: {
          billed: [], readings: [], small: [], removed: [], also: [], unchecked_until: null, revision: null, reason_required: false,
          unbilled_hours: Number(change) ? [hours('w2', 'משרדים צפון')] : [hours('w1', 'מונה ראשי'), hours('w2', 'משרדים צפון')],
        },
      }));
      await page.goto(waterUrl('/infra/water/bills/b4'));
      await page.locator('[data-act="issue"]').click();
      await expect(dialog(page).locator('[data-unbilled-change]')).toHaveText([says]);
      await expect(dialog(page).locator('[data-unbilled-hours]')).not.toContainText('אפשר להוסיף');
      await whole(page);
      if (process.env.UC_PICTURES) await page.screenshot({ path: `${process.env.UC_PICTURES}/${width}-${Number(change) ? 'less' : 'none'}.png` });
    });
  }
}

for (const [width, height] of [[390, 667], [360, 640], [1024, 600]] as const) {
  test(`UNBILLED-CHANGE-2820: five meters, each with a last bill of its own, in a low window, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await installWaterMock(page);
    await page.route(/infra\/water\/bills\/b4\/before-issue$/, (r) => r.fulfill({
      json: {
        billed: [], readings: [], small: [], removed: [], also: [], unchecked_until: null, revision: null, reason_required: false,
        unbilled_hours: [1, 2, 3, 4, 5].map((n) => ({
          meter: { id: `w${n}`, name: `משרדים צפון ${n}` }, from: '2026-10-01T05:00:00Z', to: '2026-10-01T07:00:00Z', amount: '0.120', bill: { id: `x${n}`, number: `W-2026-003${n}` }, change: '-0.120', correction_id: `d${n}`, subtracted: true,
        })),
      },
    }));
    await page.goto(waterUrl('/infra/water/bills/b4'));
    await page.locator('[data-act="issue"]').click();
    await expect(dialog(page).locator('[data-unbilled-change]')).toHaveCount(1);
    await expect(dialog(page).locator('[data-unbilled-hours] .mut')).toHaveText(['ועוד 4', 'ועוד 4']);
    await expect(dialog(page).locator('[data-open-correction]')).toHaveText(['לטיוטת התיקון']);
    await whole(page);
    if (process.env.UC_PICTURES) await page.screenshot({ path: `${process.env.UC_PICTURES}/${width}-many.png` });
    await dialog(page).locator('[data-open-correction]').first().click();
    await expect(page).toHaveURL(/water\/bills\/d1/);
  });
}
