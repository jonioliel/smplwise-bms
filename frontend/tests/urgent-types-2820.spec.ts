import { expect, test, type Page, type Route } from '@playwright/test';
import { gotoApp } from './helpers/app-ready';
import { installTicketsMock, url } from './tickets-mocks';

// DANGER-SETTINGS-2820: the card "which requests are urgent". Every name here is invented.
//   npx playwright test tests/urgent-types-2820.spec.ts --workers=1

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const LIFE = ['U-fire', 'U-gas', 'U-trapped', 'U-medical', 'U-electric', 'U-help', 'U-marked'];
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function open(page: Page) {
  const on: Record<string, boolean> = Object.fromEntries([...LIFE, 'U-flood', 'U-security'].map((k) => [k, true]));
  const sent: { changes: Record<string, boolean>; was: Record<string, boolean>; confirm_life: boolean }[] = [];
  await installTicketsMock(page, { persona: 'admin' });
  await page.route('**/api/v1/tickets/intake/urgent-types', (route) => {
    if (route.request().method() === 'PATCH') {
      const b = route.request().postDataJSON() as (typeof sent)[number];
      sent.push(b);
      Object.assign(on, b.changes);
    }
    return json(route, { types: Object.entries(on).map(([id, v]) => ({ id, on: v, life: LIFE.includes(id) })) });
  });
  await gotoApp(page, url('/system/tickets?tab=channel'));
  await page.waitForFunction(() => !!customElements.get('tickets-urgent-types'));
  await page.evaluate(() => {
    const el = document.createElement('tickets-urgent-types');
    el.id = 'probe';
    el.style.cssText = 'position:fixed;inset-inline:0;inset-block-start:0;z-index:99;background:var(--sw-bg)';
    document.body.append(el);
  });
  const card = page.locator('#probe');
  await expect(card.locator('[data-urgent]')).toHaveCount(9);
  return { on, sent, card };
}

test('a kind that endangers no life is turned off at once, and only it is sent', async ({ page }) => {
  const { sent, card, on } = await open(page);
  await expect(card.locator('[data-urgent-save]')).toHaveAttribute('disabled');
  await card.locator('[data-urgent="U-flood"]').click();
  on['U-security'] = false; // somebody else, meanwhile
  await card.locator('[data-urgent-save]').click();
  await expect.poll(() => sent).toEqual([{ changes: { 'U-flood': false }, was: { 'U-flood': true }, confirm_life: false }]);
  await expect(card.getByRole('switch', { name: 'פריצה או אדם חשוד' })).not.toBeChecked();
});

test('a kind that endangers life is named and confirmed first, and going back to the defaults asks nothing', async ({ page }) => {
  const { sent, card } = await open(page);
  const dialog = page.locator('sw-confirm-dialog');
  await card.locator('[data-urgent="U-fire"]').click();
  await card.locator('[data-urgent-save]').click();
  await expect(dialog).toContainText('אש ועשן');
  await dialog.getByRole('button', { name: 'ביטול' }).click();
  expect(sent).toEqual([]);
  await card.locator('[data-urgent-save]').click();
  await dialog.getByRole('button', { name: 'לכבות בכל זאת' }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ changes: { 'U-fire': false }, was: { 'U-fire': true }, confirm_life: true });
  await card.locator('[data-urgent-reset]').click();
  await card.locator('[data-urgent-save]').click();
  await expect.poll(() => sent.at(-1)).toEqual({ changes: { 'U-fire': true }, was: { 'U-fire': false }, confirm_life: false });
});

test('the card has the way to the severity of every alert, and fits the page', async ({ page }) => {
  const { card } = await open(page);
  await expect(card.locator('[data-urgent-levels]')).toHaveAttribute('href', '#/system/notifications?section=sources');
  expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});
