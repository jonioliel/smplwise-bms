import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { customerOf } from '../src/customer-card/fixtures';
import { bills } from './customer-card-bills-mock';
import { cardWire, rowsWire, suggestionsWire } from './customer-card-wire';
import { ADMIN } from './page-access-fixtures';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { at } from './page-access-mock';

// CUSTOMER-FIXUPS-2790: what was typed wrong about a customer is put right from his card, and the same card opens in the water (invented customers).
//   npx playwright test tests/customer-fixups-2790.spec.ts --workers=1        SW_SHOTS=<folder> keeps a picture of every state
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const refuse = (route: Route, code: string, user_message: string, details: unknown) => json(route, { code, user_message, retryable: false, correlation_id: '', details }, 409);
const C2 = customerOf('c2', 'demo');
const ALL = cardWire(C2).may;
const RESIDENTS = ['tenants.view', 'tenants.manage', 'tenants.reveal', 'notices.view'];
const WATER = [...ADMIN, 'water.view', 'water.bills', 'water.manage', 'energy.view', 'energy.bills', 'energy.manage', 'tenants.view', 'tenants.manage', 'system.configure'];

type Lang = 'he' | 'en';
const phone = () => test.info().project.name === 'mobile';

const shot = async (page: Page, name: string, lang: Lang) => {
  const out = process.env.SW_SHOTS;
  if (!out) return;
  mkdirSync(out, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, `${name}-${lang}-${test.info().project.name}.png`) });
};
/** The first look at a part after its page opened: a busy machine takes its time, and what comes after it does not. */
const OPENED = { timeout: 20_000 };
/** Nothing sticks out of the screen or of the window over it. */
const whole = async (page: Page, part: Locator) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll').toBe(true);
  const box = await part.boundingBox();
  expect((box?.x ?? -1) >= -1 && (box?.x ?? 0) + (box?.width ?? 9999) <= (page.viewportSize()?.width ?? 0) + 1, 'the part is inside the screen').toBe(true);
};
/** The answer of `GET /customers/{id}`, for whoever this test is. */
const answers = (page: Page, id: string, card: unknown) => page.route(`**/api/v1/customers/${id}`, (route) => (route.request().method() === 'GET' ? json(route, card) : route.fallback()));

for (const lang of ['he', 'en'] as const) {
  const say = (he: string, en: string) => (lang === 'he' ? he : en);

  test.describe(lang, () => {
    test('the first day is put right from the card, and the bill in the way is one press away', async ({ page }) => {
      await bills(page, lang);
      await answers(page, 'c2', { ...cardWire(C2), may: ALL });
      const sent: unknown[] = [];
      await page.route('**/api/v1/customers/c2/holdings/*', (route) => {
        sent.push(route.request().postDataJSON());
        if (sent.length === 1) {
          return refuse(route, 'customer_entry_billed', say('כבר הופק חשבון לימים האלה.', 'A bill was already issued for these days.'), { bills: [{ medium: 'energy', id: 'b9', number: '2026-03-1042', starts_on: '2026-03-01', ends_on: '2026-03-31', state: 'issued' }] });
        }
        return json(route, { ...cardWire(C2), may: ALL });
      });
      await gotoApp(page, at('/infra/electricity/customers/e-c2'));
      const card = page.locator('customer-card-view');
      if (phone()) await card.locator('[data-open="units"]').click();
      await whole(page, card);
      await shot(page, 'entry-key', lang);
      await settle(page);
      expect(await card.locator('[data-part="units"] h2 .t').evaluate((e) => e.scrollWidth <= e.clientWidth), 'the title of the units is whole').toBe(true);
      await card.locator('[data-entry-key]').click();
      const box = page.locator('customer-card-corrections [data-correct="entry"]');
      const day = box.locator('[data-entry]');
      await expect(day).toHaveValue('2026-03-01');
      await expect(box.locator('[data-save] button'), 'nothing was changed yet').toBeDisabled();
      await day.fill('2026-03-15');
      await box.locator('[data-save]').click();
      await expect(box.getByRole('alert')).toContainText(say('כבר הופק חשבון', 'already issued'));
      await expect(box.locator('[data-stop-bills] a')).toHaveAttribute('href', '#/infra/electricity/bills/b9');
      await whole(page, box);
      await shot(page, 'entry-billed', lang);
      await day.fill('2026-02-20');
      await expect(box.locator('[data-stop-bills]'), 'that was about the day before').toHaveCount(0);
      await box.locator('[data-save]').click();
      await expect(box).toHaveCount(0);
      expect(sent).toEqual([{ revision: 1, starts_on: '2026-03-15' }, { revision: 1, starts_on: '2026-02-20' }]);
    });

    test('with more than one place it asks which accounts belong to this one', async ({ page }) => {
      await bills(page, lang);
      await answers(page, 'c1', { ...cardWire(customerOf('c1', 'demo')), may: ALL });
      const sent: Record<string, unknown>[] = [];
      await page.route('**/api/v1/customers/c1/holdings/*', (route) => {
        sent.push(route.request().postDataJSON() as Record<string, unknown>);
        if (sent.length > 1) return json(route, { ...cardWire(customerOf('c1', 'demo')), may: ALL });
        return refuse(route, 'customer_accounts_needed', 'x', { accounts: [{ medium: 'energy', id: 'a1', name: say('חנות 1', 'Shop 1'), first_day: '2024-01-01' }, { medium: 'water', id: 'a2', name: say('מים, חנות 2', 'Water, shop 2'), first_day: '2024-01-01' }] });
      });
      await gotoApp(page, at('/infra/electricity/customers/e-c1'));
      const card = page.locator('customer-card-view');
      if (phone()) await card.locator('[data-open="units"]').click();
      await card.locator('[data-entry-key]').click();
      const box = page.locator('customer-card-corrections [data-correct="entry"]');
      await expect(box.locator('[data-stay]')).toBeVisible();
      await box.locator('[data-entry]').fill('2019-01-02');
      await box.locator('[data-save]').click();
      await expect(box.locator('[data-asked] sw-checkbox')).toHaveCount(2);
      await expect(box.getByRole('alert'), 'a question is not a refusal').toHaveCount(0);
      await whole(page, box);
      await shot(page, 'entry-accounts', lang);
      await box.locator('[data-asked]').getByRole('checkbox').nth(1).click();
      await box.locator('[data-save]').click();
      await expect(box).toHaveCount(0);
      expect(sent[0]).not.toHaveProperty('accounts');
      expect(sent[1]?.accounts).toEqual([{ medium: 'water', id: 'a2' }]);
    });

    test('it is not the same customer: what stays and what goes is said before, and the card stays with who is in the unit', async ({ page }) => {
      await bills(page, lang);
      await answers(page, 'c2', { ...cardWire(C2), may: ALL });
      const sent: unknown[] = [];
      const after = { ...cardWire(C2), billing: null, name: say('נועה ברקת', 'Noa Bareket'), revision: 2, may: { ...ALL, separate: false } };
      await page.route('**/api/v1/customers/c2/separate', (route) => {
        sent.push(route.request().postDataJSON());
        return json(route, { customer: after, billing: { id: 'e-c2', customer_number: C2.number, name: C2.name }, phone_on_card: true });
      });
      await gotoApp(page, at('/infra/electricity/customers/e-c2'));
      const card = page.locator('customer-card-view');
      await expect(card.locator('[data-apart]')).toBeVisible(OPENED);
      await shot(page, 'apart-key', lang);
      await card.locator('[data-apart]').click();
      const box = page.locator('customer-card-corrections [data-correct="apart"]');
      await expect(box.locator('[data-stays]')).toContainText('412');
      await expect(box.locator('[data-goes]')).toContainText(C2.number);
      await whole(page, box);
      await shot(page, 'apart', lang);
      expect(sent, 'nothing was done yet').toEqual([]);
      await box.locator('input[name="apart-name"]').fill('נועה ברקת');
      await box.locator('[data-save]').click();
      await expect(box.locator('[data-apart-done]')).toContainText(C2.number);
      await expect(box.locator('[data-phone-on-card]'), 'whoever does not see phones is told where it is').toBeVisible();
      await whole(page, box);
      await shot(page, 'apart-done', lang);
      expect(sent).toEqual([{ revision: 1, name: 'נועה ברקת' }]);
      await expect(page, 'the number is somebody else\'s now, so the card has its own address').toHaveURL(/electricity\/customers\/card\/c2$/);
      await expect(box.locator('[data-to-other]')).toHaveAttribute('href', '#/infra/electricity/customers/e-c2');
      await box.getByRole('button', { name: say('סיום', 'Done'), exact: true }).last().click();
      await expect(box).toHaveCount(0);
      await expect(card.locator('[data-apart]')).toHaveCount(0);
      await expect(card).toBeVisible();
    });

    test('without a part in the bills every card reads alike, and only the telephone and the mail are changed', async ({ page }) => {
      await bills(page, lang, true, { id: 'alona', name: 'אלונה', permissions: RESIDENTS });
      const closed = { billing: null, partial: true, tax_id: undefined, address: undefined, may: { details: ['email', 'phone'], water_details: false, gives_bills: false, entry_day: false, separate: false, turns: [] } };
      const without = customerOf('c1', 'demo'); // one of the two has bills; nothing here may tell which
      const seen = (c: typeof C2) => ({ ...cardWire(c), ...closed, contacts: cardWire(c).contacts.map((k) => ({ ...k, sees_bills: null, bills_until: null })) });
      await answers(page, 'c2', seen(C2));
      await answers(page, 'c1', seen(without));
      const none = { bills: null, use: { power: null, water: null }, meters: [], dues: [], inquiries: [], people: [], bills_lost: false, can: { details: true, places: true } };
      for (const id of ['c1', 'c2']) await page.route(`**/api/v1/customers/${id}/parts`, (route) => json(route, none));
      const heads: string[] = [];
      for (const id of ['c1', 'c2']) {
        await gotoApp(page, at(`/tenants/residents/customer/${id}`));
        const card = page.locator('customer-card-view');
        await expect(card.locator('[data-partial]')).toHaveText(say('חלק מהפרטים אינם פתוחים לך', 'Some details are not open to you'), OPENED);
        await expect(card).not.toContainText(say('מספר לקוח', 'customer number'));
        await expect(card).not.toContainText(say('מקבל חשבונות', 'Receives bills'));
        await expect(card.locator('[data-apart]')).toHaveCount(0);
        await expect(card.locator('[data-entry-key]')).toHaveCount(0);
        heads.push(await card.locator('[data-partial]').innerText());
        await whole(page, card);
        await shot(page, `partial-${id}`, lang);
      }
      expect(new Set(heads).size).toBe(1);
      await page.locator('customer-card-view [data-edit]').click();
      const form = page.locator('customer-card-changes [data-change="details"]');
      expect(await form.locator('input').evaluateAll((all) => all.map((e) => (e as HTMLInputElement).name))).toEqual(['phone', 'email']);
      await shot(page, 'partial-edit', lang);
    });

    test('who receives the bills is not marked without the permission of the bills', async ({ page }) => {
      await bills(page, lang);
      const wire = cardWire(C2);
      const contacts = wire.contacts.map((p) => ({ ...p, sees_bills: false }));
      await answers(page, 'c2', { ...wire, contacts, may: { ...ALL, gives_bills: false } });
      await page.route('**/api/v1/tenants/units/*/cards', (route) => json(route, { unit: null, cards: contacts.map((p) => ({ id: p.card_id, unit_id: p.unit_id, name: p.name, role: p.role })) }));
      await gotoApp(page, at('/infra/electricity/customers/e-c2'));
      const card = page.locator('customer-card-view');
      if (phone()) await card.locator('[data-open="people"]').click();
      await card.locator('[data-add="card-add-person"]').click();
      const form = page.locator('customer-card-changes [data-change="people"]');
      await expect(form.locator('[data-no-bills]')).toBeVisible();
      const row = form.locator('[data-person]').first();
      await expect(row.getByRole('checkbox').nth(0)).toBeEnabled();
      await expect(row.getByRole('checkbox').nth(1)).toBeDisabled();
      await whole(page, form);
      await shot(page, 'people-no-bills', lang);
    });

    test('the matching says what is added to the bills and which of two values stays', async ({ page }) => {
      await bills(page, lang);
      const [first, ...rest] = suggestionsWire().items;
      const differs = [{ field: 'tax_id', bills: '000000018', residents: '000000067' }];
      await page.route('**/api/v1/customers/suggestions', (route) => json(route, { items: [{ ...first, sure: true, adds: ['phone', 'email'], differs }, ...rest] }));
      await gotoApp(page, at('/infra/electricity/customers/match'));
      const match = page.locator('customer-match-view');
      const pair = match.locator(`[data-pair="${first?.energy_customer_id}/${first?.unit_id}"]`);
      if (phone()) await pair.locator('button').first().click();
      else await pair.click();
      const line = match.locator('[data-differs="tax_id"]');
      await expect(line).toContainText('000000018');
      await expect(line).toContainText('000000067');
      await expect(match.locator('[data-adds]')).toContainText(say('טלפון, דוא״ל', 'Phone, Email'));
      await whole(page, line);
      await shot(page, 'match-differs', lang);
    });

    test('"they are both there together" is said about one place, and is asked again about another', async ({ page }) => {
      const mock = await bills(page, lang);
      await gotoApp(page, at('/infra/electricity/customers/new'));
      const form = page.locator('customer-create-dialog');
      await form.locator('[data-f="name"]').fill('תמר ניב');
      if (phone()) await form.locator('[data-next]').click();
      await form.locator('[data-held-unit="u412"]').click();
      await form.locator('[data-together]').click();
      await expect(form.locator('[data-to-turnover]')).toHaveCount(0);
      await form.locator('sw-chip-choice').getByText('407').first().click();
      await expect(form.locator('[data-together]'), 'nobody is there').toHaveCount(0);
      await form.locator('[data-held-unit="u412"]').click();
      await expect(form.locator('[data-to-turnover]'), 'and the first place asks again').toBeVisible();
      await form.locator('sw-chip-choice').getByText('407').first().click();
      await expect(form.locator('[data-to-turnover]')).toHaveCount(0);
      if (phone()) await form.locator('[data-next]').click();
      await expect(form.locator('[data-makes]')).toHaveAttribute('data-makes', /customer/);
      await form.locator('[data-save]').click();
      await expect.poll(() => mock.writes.map((w) => w.line)).toEqual(['POST energy/customers']);
      expect((mock.writes[0]?.body.customer as { place: object }).place).not.toHaveProperty('together');
    });

    /** The water module on, with the customers of the bills as its customers. */
    async function water(page: Page, overview: unknown) {
      const mock = await bills(page, lang, true, { id: 'uri', name: 'אורי', permissions: WATER });
      const c = { id: 'e-c2', customer_number: C2.number, name: C2.name, revision: 1, account_count: 1, energy_account_count: 1, address: '', phone: C2.phone, email: C2.email, tax_id: '', notes: '', can_edit: true, open_balance: '0.00', accounts: [], bills: [] };
      await page.route('**/api/v1/infra/water/**', (route) => {
        const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\/infra\/water\//, '');
        if (p === 'status') return json(route, { enabled: true, can_view: true, can_manage: true, can_configure: true, can_ack: true, can_bills: true, meters: 1, time_zone: 'Asia/Jerusalem', night_from: '00:00', night_to: '05:00' });
        if (p === 'customers') return json(route, { items: [c] });
        if (p === 'customers/e-c2') return json(route, c);
        return json(route, { items: [] });
      });
      await page.route('**/api/v1/customers/overview', (route) => json(route, overview));
      return mock;
    }

    test('the water has the same customer card, with its own form over it', async ({ page }) => {
      await water(page, rowsWire());
      await answers(page, 'c2', { ...cardWire(C2), may: ALL });
      await gotoApp(page, at('/infra/water/customers'));
      await page.locator('[data-customer-row="e-c2"]:visible').first().click();
      await expect(page).toHaveURL(/water\/customers\/e-c2$/);
      const card = page.locator('water-customers-page customer-card-view');
      await expect(card.locator('[data-customer]').first()).toContainText(C2.name, OPENED);
      await expect(page.locator('[data-customer-card]'), 'and not the form he had here before').toHaveCount(0);
      await whole(page, card);
      await settle(page);
      const box = await card.boundingBox();
      expect((box?.height ?? 0) > (page.viewportSize()?.height ?? 0) * 0.5, 'the card has the room of the screen').toBe(true);
      expect((box?.y ?? 0) + (box?.height ?? 9999) <= (page.viewportSize()?.height ?? 0) + 1, 'and ends inside it').toBe(true);
      await shot(page, 'water-card', lang);
      await card.locator('[data-edit]').click();
      await expect(page).toHaveURL(/water\/customers\/e-c2\?edit=1$/);
      const form = page.locator('water-customers-page [data-customer-card]');
      await expect(form.locator('#wc-name')).toHaveValue(C2.name);
      await shot(page, 'water-form', lang);
      await page.keyboard.press('Escape');
      await expect(page).toHaveURL(/water\/customers\/e-c2$/);
      await expect(card).toBeVisible();
      await page.locator('customer-card-page [data-back]').click();
      await expect(page).toHaveURL(/water\/customers$/);
      await expect(page.locator('[data-customer-row="e-c2"]:visible').first()).toBeVisible();
    });

    test('whoever may not read the customers keeps the form of the water', async ({ page }) => {
      const rows = rowsWire();
      await water(page, { items: rows.items.map((r) => ({ ...r, energy_customer_id: null })) });
      await gotoApp(page, at('/infra/water/customers/e-c2'));
      await expect(page.locator('water-customers-page [data-customer-card] #wc-name')).toHaveValue(C2.name, OPENED);
      await expect(page.locator('customer-card-view')).toHaveCount(0);
    });
  });
}
