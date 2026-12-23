import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { bills } from './customer-card-bills-mock';
import { ENTERED, LEFT, card, limited, rowOf, turned } from './customer-turned-mock';

// CUSTOMERS-2790: the pictures of a turnover on the customer card (invented customers only). Off unless asked for:
//   SW_EVIDENCE=1 npx playwright test tests/evidence-customers-2790.spec.ts --workers=1
// SW_SHOTS: another folder.
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'CUSTOMERS-2790');
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');

const EN = { why: 'The undo is made from the card of the customer who left.', phones: 'The phones that were signed out are not signed in again.' };

for (const [lang, scheme] of [['he', 'light'], ['en', 'light'], ['he', 'dark']] as const) {
  test(`a turnover on the card, ${lang} ${scheme}`, async ({ page }, info) => {
    test.setTimeout(120_000);
    mkdirSync(OUT, { recursive: true });
    const en = lang === 'en';
    const shot = async (name: string) => {
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}${en ? '-en' : ''}${scheme === 'dark' ? '-dark' : ''}.png`) });
    };
    const left = en ? { ...LEFT, undo: { ...LEFT.undo, permanent: LEFT.undo.permanent.map((x) => ({ ...x, text: EN.phones })) } } : LEFT;
    const entered = en ? { ...ENTERED, undo: { ...ENTERED.undo, why: ENTERED.undo.why.map((x) => ({ ...x, text: EN.why })) } } : ENTERED;
    const cases = [['1-left', 'c1', left], ['2-left-empty', 'c1', { ...left, starts_on: null }], ['3-entered', 'c2', entered]] as const;
    for (const [name, who, turnover] of cases) {
      await page.unrouteAll();
      await bills(page, lang);
      await turned(page, who, [turnover]);
      await page.goto('about:blank');
      await card(page, who, scheme);
      await expect(await rowOf(page, turnover.id)).toBeVisible();
      await shot(name);
    }
    // who receives the bills only up to the last day of who left, and where that is taken away
    await page.unrouteAll();
    await page.goto('about:blank');
    await limited(page, lang, scheme);
    await shot('4-bills-until');
    await page.locator('customer-card-view [data-add="card-add-person"]').click();
    await expect(page.locator('customer-card-changes [data-until]')).toBeVisible();
    await shot('5-limit');
  });
}
