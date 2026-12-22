import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { TURNOVER, installTurnoverMock } from './customer-turnover-mock';
import { at } from './page-access-mock';

// CUSTOMER-TURNOVER-UI-2780: the pictures of the turnover dialog (invented customers only). Off unless asked for:
//   SW_EVIDENCE=1 npx playwright test tests/evidence-customer-turnover-2780.spec.ts --workers=1
// SW_SHOTS: another folder; SW_LANGS: `he` for one language and the light theme only; SW_STEPS: `3` for the first three steps only.
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'CUSTOMER-TURNOVER-UI-2780');
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');
const LOOKS = process.env.SW_LANGS === 'he' ? ([['he', 'light']] as const) : ([['he', 'light'], ['en', 'light'], ['he', 'dark']] as const);

const fill = async (page: Page) => {
  await page.locator('[data-field=ends]').fill('2026-12-15');
  await page.locator('[data-field=starts]').fill('2026-12-18');
  await page.locator('[data-resident=p9]').click();
  await page.locator('[data-field=phone]').fill('050-555-0186');
};
const look = async (page: Page) => {
  await page.locator('[data-look]').click();
  await expect(page.locator('[data-stage=preview]')).toBeVisible();
};

for (const [lang, scheme] of LOOKS) {
  test(`the turnover, ${lang} ${scheme}`, async ({ page }, info) => {
    test.setTimeout(240_000);
    mkdirSync(OUT, { recursive: true });
    const tall: string[] = [];
    const shot = async (name: string) => {
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}${lang === 'he' ? '' : `-${lang}`}${scheme === 'light' ? '' : '-dark'}.png`) });
      if (info.project.name === 'mobile') return;
      const over = await page.evaluate(() => {
        const box = document.querySelector('sw-app')?.shadowRoot?.querySelector('customer-card-mockup')?.shadowRoot?.querySelector('customer-turnover-dialog')?.shadowRoot?.querySelector('sw-dialog')?.shadowRoot?.querySelector('.body');
        return box ? box.scrollHeight - box.clientHeight : -1;
      });
      if (over !== 0) tall.push(`${name}: ${over}px`);
    };
    const open = async (state: Parameters<typeof installTurnoverMock>[1]) => {
      await page.unrouteAll();
      await installTurnoverMock(page, state, { lang });
      await page.goto('about:blank');
      await gotoApp(page, at(TURNOVER, scheme));
      await expect(page.locator('[data-stage=choose]')).toBeVisible();
    };
    // a phone scrolls: its picture of a step starts at the top
    const top = () => page.locator('.stage').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    const phone = info.project.name === 'mobile';
    await open('preview');
    await fill(page);
    if (phone) await top();
    await shot('1-choose');
    await look(page);
    await shot('2-preview');
    await open('missing');
    await fill(page);
    await look(page);
    if (phone) await page.locator('[data-waits]').click();
    await shot('3-missing');
    if (process.env.SW_STEPS === '3') return void expect(tall).toEqual([]);
    await page.locator('[data-accept]').click();
    await page.locator('[data-approve]').click();
    await expect(page.locator('[data-stage=saved]')).toBeVisible();
    await shot('4-saved');
    await open('worst');
    await fill(page);
    await look(page);
    await shot('5-blocked');
    await page.locator('[data-back]').click();
    await page.locator('sw-segmented').filter({ hasText: lang === 'he' ? 'לקוח קיים' : 'Existing customer' }).getByRole('button', { name: lang === 'he' ? 'לקוח קיים' : 'Existing customer' }).click();
    await expect(page.locator('[data-customer]').first()).toBeVisible();
    await shot('6-known');
    expect(tall).toEqual([]);
  });
}
