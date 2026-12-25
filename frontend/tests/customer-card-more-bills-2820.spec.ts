import path from 'node:path';
import { expect, test } from '@playwright/test';
import { customerOf } from '../src/customer-card/fixtures';
import { bills } from './customer-card-bills-mock';
import { partsWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { at } from './page-access-mock';

// WATER-BILLS-200-2820: the card lists the last 60 bills of a utility. With more of them it says so, and leads to the list with all of them.
//   SHOTS=<folder> npx playwright test tests/customer-card-more-bills-2820.spec.ts
for (const [lang, scheme, said, link] of [['he', 'light', 'מתוך 240 חשבונות חשמל', 'לכל החשבונות'], ['en', 'dark', 'of 240 electricity bills', 'All bills']] as const) {
  test(`the card says that it does not list every bill, and leads to them, ${lang} ${scheme}`, async ({ page }, info) => {
    const c = customerOf('c1', 'demo');
    const wire = partsWire(c);
    const listed = wire.bills.items.filter((b) => b.utility === 'power').length;
    await bills(page, lang);
    let more: object = { of_all: { power: 240 } };
    await page.route('**/api/v1/customers/c1/parts', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...wire, bills: { ...wire.bills, ...more } }) }));
    const card = page.locator('customer-card-view');
    /** The bills of the card: beside the others on a desktop, behind a tab on a tablet and behind a row on a phone. */
    const show = async () => {
      await expect(card.locator('[data-part], [data-open]').first()).toBeVisible({ timeout: 20_000 });
      const way = info.project.name === 'mobile' ? card.locator('[data-open="bills"]') : card.getByRole('tab').nth(1);
      if (await way.count()) await way.click();
      await expect(card.locator('[data-part="bills"]')).toBeVisible();
    };
    await gotoApp(page, at('/infra/electricity/customers/e-c1', scheme));
    await show();
    const line = card.locator('[data-more-bills]');
    await expect(line).toHaveCount(1);
    await expect(line).toHaveAttribute('data-more-bills', 'power');
    await expect(line).toContainText(said);
    await expect(line).toContainText(String(listed));
    await expect(line.locator('a')).toHaveText(link);
    await expect(line.locator('a')).toHaveAttribute('href', '#/infra/electricity/bills?customer=e-c1');
    await line.scrollIntoViewIfNeeded();
    const box = await line.boundingBox();
    expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 9999) <= (page.viewportSize()?.width ?? 0)).toBe(true);
    if (process.env.SHOTS) {
      await settle(page);
      await page.screenshot({ path: path.join(process.env.SHOTS, `card-more-bills-${lang}-${scheme}-${info.project.name}.png`) });
    }
    more = {};
    await page.reload();
    await show();
    await expect(line, 'nothing is said when all of them are listed').toHaveCount(0);
  });
}
