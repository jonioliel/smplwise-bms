import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// WATER-BILL-WORDS-2800: the page of a water bill says what the bill is now - a draft, a bill, a cancelled one - in the language of the interface.
// Invented bills only: tests/wkwater-mocks.ts. SW_BILLS_OUT=<folder> keeps a picture.
//   npx playwright test tests/water-bill-words-2800.spec.ts --project=desktop --project=tablet --project=mobile
const SAID = {
  he: { title: 'חשבון צריכת מים ודרישת תשלום', note: 'אינו חשבונית מס', draft: 'טיוטה', cancelled: 'בוטל', heading: 'טיוטת חיוב', save: 'הורדת PDF', look: 'תצוגת PDF', wrong: /טיוט|בהמשך/ },
  en: { title: 'Water bill and payment request', note: 'Not a tax invoice', draft: 'Draft', cancelled: 'Cancelled', heading: 'Draft bill', save: 'Download PDF', look: 'View PDF', wrong: /draft|later/i },
} as const;
const BILLS = [['b1', 'issued', 'W-2026-0031'], ['b3', 'sent', 'W-2026-0033'], ['b2', 'paid', 'W-2026-0032'], ['b5', 'void', 'W-2026-0027'], ['b4', 'draft', null]] as const;
const head = '[data-bill-paper] > .row > div:last-of-type'; // beside the name of the business

async function open(page: Page, id: string) {
  await page.goto(waterUrl(`/infra/water/bills/${id}`));
  await expect(page.locator(`[data-water="bill"][data-bill-id="${id}"]`)).toBeVisible({ timeout: 25_000 });
}

for (const lang of ['he', 'en'] as const) {
  test(`the page and the paper say the state of the bill, ${lang}`, async ({ page }, info) => {
    const say = SAID[lang];
    await installWaterMock(page);
    if (lang === 'en') await page.route('**/api/v1/me/prefs', (route) => route.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
    for (const [id, state, number] of BILLS) {
      await open(page, id);
      const lines = (await page.locator(head).innerText()).split('\n').map((x) => x.trim()).filter(Boolean);
      expect(lines, state).toEqual([say.title, say.note, state === 'draft' ? say.draft : state === 'void' ? `${number} · ${say.cancelled}` : number]);
      const heading = page.locator('[data-bill-number]');
      if (state === 'draft') await expect(heading).toHaveText(say.heading);
      else await expect(heading).toContainText(number!);
      await expect(page.locator('[data-act="pdf"]')).toHaveText(state === 'draft' ? say.look : say.save);
      if (state !== 'draft') expect(await page.locator('[data-water="bill"] .backrow').innerText(), state).not.toMatch(say.wrong);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing sideways').toBe(true);
      if (process.env.SW_BILLS_OUT && (state === 'issued' || state === 'draft' || state === 'void')) await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `water-${state}-${lang}-${info.project.name}.png`) });
    }
  });
}
