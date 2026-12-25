import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { bills } from './customer-card-bills-mock';
import { customerOf } from '../src/customer-card/fixtures';
import { residents } from './customer-card-residents-mock';
import { headOf, unitWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';

// CUSTOMER-CARD-2780: the real screens of the electricity and of the settings with the customer card's switch on, on the invented customers.
// Pictures too, in Hebrew, English and the dark, with SW_EVIDENCE=1:
//   npx playwright test tests/customer-card-on-2780.spec.ts --workers=1
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'CUSTOMER-CARD-2780');
const PICTURES = process.env.SW_EVIDENCE === '1';
const LOOKS = PICTURES ? ([['he', 'light'], ['en', 'light'], ['he', 'dark']] as const) : ([['he', 'light']] as const);
type Look = readonly ['he' | 'en', 'light' | 'dark'];

const shot = async (page: Page, name: string, [lang, scheme]: Look) => {
  if (!PICTURES) return;
  mkdirSync(OUT, { recursive: true });
  await page.waitForTimeout(500);
  await expect(page.locator('[data-perf-probe]'), 'the drawing speed is measured once after the page opens').toHaveCount(0);
  await page.screenshot({ path: path.join(OUT, `${name}${lang === 'he' ? '' : `-${lang}`}${scheme === 'light' ? '' : '-dark'}-${test.info().project.name}.png`) });
};
/** Nothing sticks out of the screen, and no figure of the part is cut. */
const whole = async (page: Page, part: Locator) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll').toBe(true);
  const box = await part.boundingBox();
  expect((box?.x ?? -1) >= -1 && (box?.x ?? 0) + (box?.width ?? 9999) <= (page.viewportSize()?.width ?? 0) + 1, 'the part is inside the screen').toBe(true);
};

for (const look of LOOKS) {
  const name = look.join(' ');
  const phone = () => test.info().project.name === 'mobile';

  test(`on: the customers of the electricity, the card of one and the form he always had, ${name}`, async ({ page }) => {
    await bills(page, look[0]);
    await gotoApp(page, at('/infra/electricity/customers', look[1]));
    const list = page.locator('customer-list-view');
    await expect(list.locator('[data-customer-row]').first()).toBeVisible();
    await expect(list.locator('[data-open-match]')).toBeVisible();
    await expect(list.locator('[data-customer-row="e-c2"] sw-avatar [data-i]'), 'the same two letters as in his card').toHaveAttribute('data-i', 'נב');
    await whole(page, list);
    await shot(page, '05-customers-real', look);

    await gotoApp(page, at('/infra/electricity/customers/e-c1', look[1]));
    const card = page.locator('customer-card-view');
    await expect(card.locator(phone() ? '[data-edit]' : '[data-part]').first()).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('customer-card-page [data-back]')).toBeVisible();
    await whole(page, card);
    expect(await card.locator('.fit .well small').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent?.trim())), 'no date of a row is cut').toEqual([]);
    if (!phone()) {
      await expect(card.locator('[data-fit="units"] > *'), 'his places are all there, the one he left too').toHaveCount(4);
      await expect(card.locator('[data-part="units"] sw-pager'), 'and no pager is needed').toHaveCount(0);
      const mixed = await card.locator('[data-fit="units"] small').evaluateAll((all, ltr) => all.filter((e) => {
        const place = e.querySelector('bdi')?.getBoundingClientRect();
        const days = document.createRange();
        if (!place || !e.lastChild) return true;
        days.selectNodeContents(e.lastChild);
        const at = days.getBoundingClientRect();
        return ltr ? at.left < place.right - 1 : at.right > place.left + 1;
      }).map((e) => e.textContent?.trim()), look[0] === 'en');
      expect(mixed, 'a Hebrew name of a building never goes in between the two days').toEqual([]);
    }
    const hint = card.locator('[data-turnover-hint]');
    if (!phone()) expect(await hint.evaluate((e) => e.scrollWidth - e.clientWidth), 'how to replace the customer of a unit is said in full, in the title row').toBeLessThanOrEqual(1);
    await shot(page, '01-card-company-real', look);

    await gotoApp(page, at('/infra/electricity/customers/e-c1?edit=1', look[1]));
    const form = page.locator('[data-customer-card]');
    for (const f of ['name', 'customer_number', 'tax_id', 'address', 'phone', 'email', 'notes']) await expect(form.locator(`#f-${f}`), f).toBeAttached();
    await expect(form.locator('[data-save]')).toBeAttached();
    await expect(form.locator('[data-delete]')).toBeAttached();
    await expect(form.locator('[data-customer-accounts] a')).toHaveCount(1);
    await shot(page, '02-edit-real', look);
  });

  test(`on: the card of a person, ${name}`, async ({ page }) => {
    await bills(page, look[0]);
    await gotoApp(page, at('/infra/electricity/customers/e-c2', look[1]));
    const card = page.locator('customer-card-view');
    await expect(card.locator(phone() ? '[data-edit]' : '[data-part]').first()).toBeVisible({ timeout: 20_000 });
    await whole(page, card);
    await shot(page, '01b-card-person-real', look);
    if (phone()) await card.locator('[data-open="use"]').click();
    else if (test.info().project.name === 'tablet') await card.getByRole('tab').nth(1).click();
    await expect(card.locator('customer-meter-use svg.chart').first(), 'the consumption of his meter is in the card').toBeVisible();
    expect(await card.locator('customer-meter-use svg.chart').evaluate((e) => (e as SVGSVGElement).getScreenCTM()?.a ?? 0), 'the labels of the chart at their real size').toBeGreaterThan(0.94);
    await expect(card.locator('customer-meter-use a[data-meter]'), 'and the whole of it is one press away').toHaveAttribute('href', /^#\/infra\/electricity\/control\?meter=m-c2-0&from=customer%3Ae-c2&part=use$/);
  });

  test(`on: each customer has the consumption of his own days, and whoever left has nothing of today, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0]);
    const card = page.locator('customer-card-view');
    const use = card.locator('customer-meter-use');
    const open = async (id: string) => {
      mock.reads.length = 0;
      await gotoApp(page, at(`/infra/electricity/customers/card/${id}`, look[1]));
      if (phone()) await card.locator('[data-open="use"]').click();
      else if (test.info().project.name === 'tablet') await card.getByRole('tab').nth(1).click();
      await expect(use.locator('svg.chart').first()).toBeVisible();
      for (const range of ['hours', 'days', 'months']) {
        const asked = mock.reads.length;
        await use.locator(`[data-range="${range}"]`).click();
        await expect.poll(() => mock.reads.length).toBeGreaterThan(asked);
      }
      await expect(use.locator('svg.chart').first()).toBeVisible();
    };
    const turned = Date.parse('2026-02-28T22:00:00Z'); // the midnight between them, where the building is

    await open('left');
    expect(mock.reads.filter((r) => Date.parse(r.to) > turned), 'nothing after his last day is asked for').toEqual([]);
    const words = await use.locator('svg.chart text:not(.val)').evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.right] as const).sort((a, b) => a[0] - b[0]));
    expect(words.length).toBeGreaterThan(3);
    expect(words.filter((w, i) => i > 0 && w[0] < (words[i - 1]?.[1] ?? 0)), 'no month is written over the one beside it').toEqual([]);
    await expect(use.locator('[data-until]')).toContainText(look[0] === 'he' ? 'עד 28.02.2026' : /2026/);
    if (!phone()) await expect(card.locator('[data-since]'), 'and he is no customer of today').toContainText(look[0] === 'he' ? 'לקוח מ־01.06.2022 עד 28.02.2026' : /Customer from .+ to /);
    await expect(use.locator('a[data-meter]'), 'no way to what the meter counts for somebody else').toHaveCount(0);
    await whole(page, card);
    await shot(page, '01c-card-left', look);

    await open('c2');
    expect(mock.reads.filter((r) => Date.parse(r.from) < turned), 'and nothing before the first day of who came after him').toEqual([]);
    await expect(use.locator('a[data-meter]')).toBeVisible();
  });

  test(`on: what the form saves is on the card at once, from the electricity and from the residents, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0]);
    const card = page.locator('customer-card-view');
    const form = page.locator('[data-customer-card]');
    for (const [from, to] of [['/infra/electricity/customers/e-c2', 'נועה ברקת לוי'], ['/tenants/residents/customer/c2', 'נועה ברקת שגב']] as const) {
      await gotoApp(page, at(from, look[1]));
      await card.locator('[data-edit]').click();
      await expect(page).toHaveURL(/electricity\/customers\/e-c2\?edit=1/);
      await form.locator('#f-name').fill(to);
      await form.locator('[data-save]').click();
      await expect.poll(() => mock.writes.at(-1)?.body.name).toBe(to);
      await expect(card.locator('[data-customer]').first(), `opened from ${from}`).toContainText(to);
    }
  });

  test(`on: with a drop-down in the settings the parts of a card are one, ${name}`, async ({ page }) => {
    test.skip(test.info().project.name !== 'tablet', 'the card has a row of parts on a tablet');
    await bills(page, look[0]);
    await page.route('**/api/v1/settings', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ settings: { 'ui.design': 'a', 'ui.tabs_mode': 'dropdown', 'ui.dd_style': 'capsule' }, can_edit: true }) }));
    await gotoApp(page, at('/infra/electricity/customers/e-c1', look[1]));
    const card = page.locator('customer-card-view');
    const parts = card.locator('sw-tabs[data-parts="customers.card"]');
    await expect(parts).toBeVisible({ timeout: 20_000 });
    await expect(parts.getByRole('tab')).toHaveCount(0);
    await parts.locator('[aria-haspopup="listbox"]').click();
    const all = page.getByRole('option');
    await expect(all).toHaveCount(3);
    await shot(page, '01d-card-dropdown', look);
    await all.nth(1).click();
    await expect(card.locator('[data-part="bills"]')).toBeVisible();
    await expect(card.locator('[data-part="units"]')).toHaveCount(0);
    await whole(page, card);
  });

  test(`on: removing a customer from his card goes back to the list, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0]);
    await gotoApp(page, at('/infra/electricity/customers/e-c2?edit=1', look[1]));
    await page.locator('[data-customer-card] [data-delete]').click();
    await page.locator('[data-dialog="delete-customer"] [data-confirm]').click();
    await expect.poll(() => mock.writes.map((w) => w.line)).toEqual(['DELETE energy/customers/e-c2']);
    await expect(page).toHaveURL(/#\/infra\/electricity\/customers$/);
    await expect(page.locator('customer-list-view [data-customer-row]').first()).toBeVisible();
    await expect(page.locator('customer-list-view [data-customer-row="e-c2"]')).toHaveCount(0);
    await expect(page.locator('[data-customer-card]')).toHaveCount(0);
  });

  test(`on: a row of the list has the number, the phone, the email and the accounts, whole, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0]);
    mock.change('e-c1', { name: 'חברת הניהול והאחזקה של מגדלי האלה והסביבה בע״מ', email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com' });
    if (phone()) await page.setViewportSize({ width: 360, height: 740 });
    await gotoApp(page, at('/infra/electricity/customers', look[1]));
    const row = page.locator('customer-list-view [data-customer-row="e-c1"]');
    for (const text of [customerOf('c1', 'demo').number, customerOf('c1', 'demo').phone, look[0] === 'he' ? 'קבוצות מונים' : 'Accounts', 'bartholomew.fitzgerald@']) await expect(row).toContainText(text);
    // a phone shows even a long name whole; a wider card may shorten the name, which opens the customer, but never his number and details
    const cut = await page.locator('customer-list-view').evaluate((list, parts) => {
      const box = list.shadowRoot?.querySelector('[data-fit]')?.getBoundingClientRect();
      return [...(list.shadowRoot?.querySelectorAll<HTMLElement>(parts) ?? [])].filter((e) => {
        const at = e.getBoundingClientRect();
        return (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') || at.bottom > (box?.bottom ?? 0) + 1 || at.left < -1 || at.right > innerWidth + 1;
      }).map((e) => `${e.className}: ${e.textContent?.trim().slice(0, 40)}`);
    }, phone() ? '[data-customer-row], [data-customer-row] *' : '[data-customer-row], [data-customer-row] :is(dd, .mut)');
    expect(cut, 'nothing of a row is cut').toEqual([]);
    const phones = await page.locator('customer-list-view .tel').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().height));
    expect(Math.max(0, ...phones), 'a phone number stays on one line').toBeLessThan(30);
    if (phone()) expect(await page.locator('customer-list-view [data-customer-row]').count(), 'a long name leaves room for another row').toBeGreaterThan(1);
    await whole(page, page.locator('customer-list-view'));
    await shot(page, '05b-customers-long', look);
  });

  test(`on: the first matching, one yes is sent once, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0]);
    await gotoApp(page, at('/infra/electricity/customers/match', look[1]));
    const match = page.locator('customer-match-view');
    await expect(match.locator('[data-pair]').first()).toBeVisible();
    await whole(page, match);
    await shot(page, '08-match-real', look);
    if (phone()) await match.locator('[data-pair] button').first().click();
    await match.locator('[data-same]').click();
    await expect.poll(() => mock.writes.length).toBe(1);
    expect(mock.writes[0]?.line).toBe('POST customers/suggestions');
    expect(mock.writes[0]?.body.items).toEqual([expect.objectContaining({ same: true, energy_customer_id: expect.stringMatching(/^e-/), unit_id: expect.any(String) })]);
  });

  test(`on: a new customer from the bills is saved with his place, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0]);
    await gotoApp(page, at('/infra/electricity/customers/new', look[1]));
    const form = page.locator('customer-create-dialog');
    await form.locator('[data-f="name"]').fill('תמר ניב');
    await form.locator('[data-f="phone"]').fill('050-555-0199');
    if (phone()) await form.locator('[data-next]').click();
    await form.locator('sw-chip-choice').getByText('407').first().click();
    if (phone()) await form.locator('[data-next]').click();
    await expect(form.locator('[data-makes]')).toHaveAttribute('data-makes', /customer/);
    await whole(page, form.locator('[data-new-customer-form]'));
    await shot(page, '06-new-customer-real', look);
    await form.locator('[data-save]').click();
    await expect.poll(() => mock.writes.map((w) => w.line)).toEqual(['POST energy/customers']);
    expect(mock.writes[0]?.body).toMatchObject({ name: 'תמר ניב', phone: '050-555-0199', customer: { place: { unit_ids: ['u407'] } } });
  });

  test(`on: a taken unit says who is there before it is chosen, and never waits for a refusal, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0]);
    await gotoApp(page, at('/infra/electricity/customers/new', look[1]));
    const form = page.locator('customer-create-dialog');
    await form.locator('[data-f="name"]').fill('תמר ניב');
    await form.locator('[data-f="phone"]').fill('050-555-0199');
    if (phone()) await form.locator('[data-next]').click();
    const taken = form.locator('[data-held-unit="u412"]');
    await expect(taken).toContainText('נועה ברקת');
    await expect(taken).toHaveAttribute('title', /נועה ברקת/);
    await expect(form.locator('sw-chip-choice button', { hasText: '407' }), 'a free one says nothing').not.toHaveAttribute('data-held-unit', /./);
    await taken.click();
    await expect(form.locator('[data-held]')).toContainText('נועה ברקת');
    await whole(page, form.locator('[data-new-customer-form]'));
    await shot(page, '06b-taken-unit', look);
    await expect(form.locator('[data-save], [data-next]'), 'the turnover saves, not this form').toHaveCount(0);
    await form.locator('[data-together]').click();
    await expect(form.locator('[data-to-turnover]'), 'both are there together: nobody is replaced').toHaveCount(0);
    await form.locator('[data-together]').click();
    await form.locator('[data-to-turnover]').click();
    const turnover = form.locator('customer-turnover-dialog');
    await expect(turnover.locator('[data-stage]')).toBeVisible({ timeout: 20_000 }); // the window is fetched first
    expect(await turnover.evaluate((e) => (e as unknown as { start: unknown }).start), 'what was typed goes with him').toMatchObject({ name: 'תמר ניב', phone: '050-555-0199' });
    expect(mock.writes).toEqual([]);

    await turnover.evaluate((e) => e.dispatchEvent(new CustomEvent('close')));
    await expect(form.locator('[data-to-turnover]'), 'closed without a turnover: the form is as it was left').toBeVisible();
    await expect(form.locator('[data-held]')).toContainText('נועה ברקת');
    if (phone()) await form.locator('.foot button').first().click();
    await expect(form.locator('[data-f="name"]')).toHaveValue('תמר ניב');
    await expect(form.locator('[data-f="phone"]')).toHaveValue('050-555-0199');
    if (phone()) await form.locator('[data-next]').click();

    await form.locator('[data-to-turnover]').click();
    await turnover.evaluate((e) => {
      e.dispatchEvent(new CustomEvent('done', { detail: { kind: 'saved', turnover: { next: { id: 'c3', name: '' } } }, bubbles: true, composed: true }));
      e.dispatchEvent(new CustomEvent('close'));
    });
    await expect(form, 'after a turnover the form is done').toHaveCount(0);
    await expect(page.locator('customer-card-view [data-customer="c3"]'), 'and the card of whoever came in is open').toBeVisible();
  });

  test(`on: a unit that two customers share shows both, each with the way to his card, ${name}`, async ({ page }) => {
    await residents(page, true, look[0]);
    await page.route('**/api/v1/customers/units/u412', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...unitWire('u412'), others: 1, also: [headOf(customerOf('c4', 'demo'))], turns: ['c4'] }) }));
    await gotoApp(page, at('/tenants/residents?building=b1&unit=u412', look[1]));
    const strip = page.locator('sw-app tenants-residents customer-unit-strip');
    await expect(strip.locator('[data-customer]')).toHaveCount(2, { timeout: 20_000 });
    for (const id of ['c2', 'c4']) await expect(strip.locator(`a[href="#/tenants/residents/customer/${id}"]`), id).toBeVisible();
    await expect(strip.locator('[data-turnover]'), 'the button is of whoever the server said, and of nobody else').toHaveCount(1);
    await whole(page, strip);
    expect(await strip.locator('[data-before]').evaluateAll((all) => all.every((p) => p.scrollHeight <= p.clientHeight + 1)), 'who was there before is a whole line').toBe(true);
    await shot(page, '03b-two-customers', look);
  });

  test(`the switch in the settings: said what it does, saved when pressed, and the screens follow, ${name}`, async ({ page }) => {
    const mock = await bills(page, look[0], false);
    await gotoApp(page, at('/system/tenants', look[1]));
    const row = page.locator('customer-card-setting');
    await expect(row.locator('[data-customers-enabled]')).toBeAttached();
    await expect(row.locator('[data-to-match]')).toHaveCount(0);
    await row.scrollIntoViewIfNeeded();
    await shot(page, '11-setting-off', look);
    await row.locator('[data-customers-enabled]').click();
    await expect(row.locator('[data-to-match]')).toBeVisible();
    expect(mock.writes).toEqual([{ line: 'PATCH settings', body: { 'customers.enabled': 'true' } }]);
    await whole(page, row);
    await shot(page, '11b-setting-on', look);
    await row.locator('[data-to-match]').click();
    await expect(page.locator('customer-match-view')).toBeVisible({ timeout: 20_000 });
  });
}
