import { expect, test, type Route } from '@playwright/test';
import { customerOf } from '../src/customer-card/fixtures';
import { bills } from './customer-card-bills-mock';
import { cardWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';

// CUSTOMER-ERASE-NUMBER-2800: after a resident was erased the customer's card asks about a detail that may be his, and whoever may change it
// keeps it or empties it (invented customers).
//   npx playwright test tests/customer-left-over-2800.spec.ts --workers=1
const json = (route: Route, body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
const C2 = customerOf('c2', 'demo');
const EMAIL = 'left@example.com';

for (const lang of ['he', 'en'] as const) {
  const say = (he: string, en: string) => (lang === 'he' ? he : en);

  test(`${lang}: each detail is kept or emptied, and the question goes with the last one`, async ({ page }) => {
    await bills(page, lang);
    let card: Record<string, unknown> = { ...cardWire(C2), email: EMAIL, tax_id: '000000018', address: 'Rose 5', left_over: ['email', 'tax_id', 'address'] };
    const sent: Record<string, unknown>[] = [];
    await page.route('**/api/v1/customers/c2', (route) => {
      if (route.request().method() === 'PATCH') {
        const body = route.request().postDataJSON() as Record<string, unknown>;
        sent.push(body);
        card = { ...card, ...body, revision: Number(card.revision) + 1, left_over: (card.left_over as string[]).filter((f) => !(f in body)) };
      }
      return json(route, card);
    });
    await gotoApp(page, at('/infra/electricity/customers/e-c2'));
    const asks = page.locator('customer-card-page [data-left-over]');
    await expect(asks).toContainText(say('נשארו פרטים שהמערכת לא יודעת אם הם של מי שנמחק', 'Some details stayed. The system does not know whether they are of the person who was erased'));
    expect(await asks.innerText(), 'the question never says the detail itself').not.toMatch(/left@example|000000018|Rose/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll').toBe(true);
    await asks.getByRole('button', { name: say('להשאיר: דוא״ל', 'Keep: Email') }).click();
    await expect(asks.locator('[data-field]')).toHaveCount(2);
    await asks.getByRole('button', { name: say('לנקות: מספר זהות', 'Clear: ID number') }).click();
    await expect(asks.locator('[data-field]')).toHaveCount(1);
    await asks.getByRole('button', { name: say('לנקות: כתובת', 'Clear: Address') }).click();
    await expect(asks).toHaveCount(0);
    expect(sent).toEqual([{ revision: 1, email: EMAIL }, { revision: 2, tax_id: '' }, { revision: 3, address: '' }]);
  });
}

test('whoever may not change the detail reads the sentence and has nothing to press', async ({ page }) => {
  await bills(page, 'he');
  const c = cardWire(C2);
  await page.route('**/api/v1/customers/c2', (route) => json(route, { ...c, may: { ...c.may, details: ['phone'] }, left_over: ['email'] }));
  await gotoApp(page, at('/infra/electricity/customers/e-c2'));
  const asks = page.locator('customer-card-page [data-left-over]');
  await expect(asks).toContainText('דוא״ל');
  await expect(asks.getByRole('button')).toHaveCount(0);
});
