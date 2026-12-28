import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { EL, noOverflow, open, screen, watchErrors, type Ctl } from './electricity-ui';
import { settle } from './helpers/settle';
import { installWaterMock, waterUrl } from './wkwater-mocks';
// Needs the Vite DEV server (the electricity harness page), as bill-jump-remove-2800.spec.ts. Every project: desktop, tablet, mobile. SW_SHOTS keeps pictures.
//   --project=desktop --project=tablet --project=mobile

// METER-CATCH-UP-HOLD-2820: a jump that is the use of days in which the number of the meter did not move. The issue dialog says that, and how many days; it
// proposes nothing, and whoever wants to take it off all the same can, with an amount and a reason.
const shot = async (page: Page, info: TestInfo, name: string) => {
  if (!process.env.SW_SHOTS) return;
  mkdirSync(process.env.SW_SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(process.env.SW_SHOTS, `${name}-${info.project.name}.png`) });
};
const issueDialog = async (page: Page, sameDays: Ctl['sameDays']) => {
  await open(page, `${EL}/bills/b101`, { ctl: { sameDays } });
  await screen(page, 'bill');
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
const SAID = {
  he: { text: /לא השתנה 3 ימים \(7 עד 10 בספטמבר\), וב־10 בספטמבר נוספו 412\.50 קוט״ש בבת אחת\. זו השלמה.*עד 405\.00 קוט״ש/, key: 'הורדה בכל זאת' },
  en: { text: /did not change for 3 days .* 412\.50 kWh were added at once\. This completes those days.*up to 405\.00 kWh/, key: 'Take off anyway' },
};

for (const lang of ['he', 'en'] as const) {
  test(`electricity, ${lang}: it is told as the use of these days, nothing is proposed, and it can be taken off with a reason`, async ({ page }, info) => {
    const errs = watchErrors(page);
    await page.addInitScript((l) => { if (location.protocol.startsWith('http')) localStorage.setItem('sw.ui.lang', l); }, lang); // an empty page keeps nothing
    const d = await issueDialog(page, 'caughtUp');
    const row = d.locator('[data-odd-row]').first();
    await expect(row).toContainText(SAID[lang].text);
    await expect(row.locator('[data-take-off]')).toHaveText(SAID[lang].key);
    await expect(d.locator('[data-issue-reason]'), 'the bill waits for a person, as before').toBeVisible();
    await shot(page, info, `elec-issue-${lang}`);
    expect(await scrolls(page, 'issue')).toEqual([]);
    await noOverflow(page);

    await row.locator('[data-take-off]').click();
    const j = page.locator('[data-dialog="jump"]');
    await expect(j.locator('[data-jump-amount]')).toHaveValue('');
    await expect(j.locator('[data-confirm]')).toHaveAttribute('disabled', '');
    await j.locator('[data-jump-reason]').fill('נבדק מול המונה');
    await expect(j.locator('[data-confirm]'), 'no amount is chosen for the person').toHaveAttribute('disabled', '');
    await j.locator('[data-jump-amount]').fill('100');
    await expect(j.locator('[data-after]').first()).not.toHaveText('…');
    await shot(page, info, `elec-take-off-${lang}`);
    expect(await scrolls(page, 'jump')).toEqual([]);
    await j.locator('[data-confirm]').click();
    await expect(d.locator('[data-removed]')).toContainText('100');
    errs.expectNone();
  });
}

test('a number that is not the use of these days: how long it stood, what is ordinary, and the proposal as ever', async ({ page }, info) => {
  const d = await issueDialog(page, 'stoodStill');
  const row = d.locator('[data-odd-row]').first();
  await expect(row).toContainText(/לא השתנה 3 ימים .*בזמן כזה הוא מודד בדרך כלל עד 24\.78 קוט״ש/);
  await expect(row).not.toContainText('השלמה');
  await expect(row.locator('[data-take-off]')).toHaveText('הורדה מהחשבון');
  await shot(page, info, 'elec-stood-still-he');
  expect(await scrolls(page, 'issue')).toEqual([]);
  await row.locator('[data-take-off]').click();
  await expect(page.locator('[data-dialog="jump"] [data-jump-amount]')).toHaveValue('411.60');
  await shot(page, info, 'elec-stood-still-take-off-he');
  expect(await scrolls(page, 'jump')).toEqual([]);
});

test('beside other bills of the same days nothing scrolls', async ({ page }, info) => {
  const d = await issueDialog(page, 'caughtUpBoth');
  await expect(d.locator('[data-odd-row]').first()).toContainText(SAID.he.text);
  await shot(page, info, 'elec-both-he');
  expect(await scrolls(page, 'issue')).toEqual([]);
});

// The longer language: before the fix the reason, without which the bill is not issued, was under the edge of the window on a tablet and a phone.
test('beside other bills of the same days nothing scrolls in English', async ({ page }, info) => {
  await page.addInitScript(() => { if (location.protocol.startsWith('http')) localStorage.setItem('sw.ui.lang', 'en'); }); // an empty page keeps nothing
  const d = await issueDialog(page, 'caughtUpBoth');
  await expect(d.locator('[data-odd-row]').first()).toContainText(SAID.en.text);
  await expect(d.locator('[data-issue-reason]')).toBeInViewport({ ratio: 1 });
  await shot(page, info, 'elec-both-en');
  expect(await scrolls(page, 'issue')).toEqual([]);
});

test('water: whoever came in the middle is told what is not his, and there is no key when the server does not take it off', async ({ page }, info) => {
  const told = {
    revision: 'w-2', unchecked_until: null, billed: [], small: [], removed: [], unbilled_hours: [], reason_required: true, also: [],
    readings: [{ meter: { id: 'w2', name: 'משרדים צפון' }, kind: 'jump', at: '2026-10-05T05:00:00Z', day: '2026-10-05', last_day: '2026-10-05', amount: '3.050', count: 1, pace: null, take_off: null, partly: false, subtracted: false,
      stood: { first_day: '2026-10-04', last_day: '2026-10-05', days: 1, usual: null, fits: false, can_take_off: false, before: { first_day: '2026-10-04', last_day: '2026-10-04', days: 0, amount: '1.200', customer: true } } }],
  };
  await installWaterMock(page);
  await page.route(/infra\/water\/bills\/b4\/before-issue$/, (r) => r.fulfill({ json: told }));
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/bills/b4'));
  await page.locator('[data-act="issue"]').click();
  const row = page.locator('[data-dialog="issue"] [data-odd-row]');
  await expect(row).toContainText(/לא השתנה יממה \(4 עד 5 באוקטובר\), וב־5 באוקטובר נוספו 3\.050 מ״ק בבת אחת\. אין מספיק ימים קודמים .*שייך ללקוח הקודם, מ־כמה שעות \(4 באוקטובר\): בערך 1\.200 מ״ק/);
  await expect(row.locator('[data-take-off]')).toHaveCount(0);
  await shot(page, info, 'water-issue-he');
  expect(await scrolls(page, 'issue')).toEqual([]);
});
