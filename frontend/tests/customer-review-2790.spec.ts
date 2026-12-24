import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { fmtDate } from '../src/electricity/elec-format';
import { bills } from './customer-card-bills-mock';
import { previewWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { at } from './page-access-mock';

// CUSTOMER-REVIEW-2790: the form of a new customer saves what was chosen, asks about everybody who may be the same one, and says which days wait for a bill
// (invented customers only).
//   npx playwright test tests/customer-review-2790.spec.ts --workers=1        SW_SHOTS=<folder> keeps a picture of every state
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const phone = () => test.info().project.name === 'mobile';
type Lang = 'he' | 'en';

const shot = async (page: Page, name: string, lang: Lang) => {
  const out = process.env.SW_SHOTS;
  if (!out) return;
  mkdirSync(out, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, `${name}-${lang}-${test.info().project.name}.png`) });
};
/** Nothing sticks out of the screen or of the window over it. */
const whole = async (page: Page, part: Locator) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll').toBe(true);
  const box = await part.boundingBox();
  expect((box?.x ?? -1) >= -1 && (box?.x ?? 0) + (box?.width ?? 9999) <= (page.viewportSize()?.width ?? 0) + 1, 'the part is inside the screen').toBe(true);
};

interface Same { id: string; name: string; number: string }
const PEOPLE: Same[] = [{ id: 's1', name: 'תמר ניב', number: '2001' }, { id: 's2', name: 'תמר ניב-כהן', number: '2002' }, { id: 's3', name: 'ת. ניב', number: '2003' }, { id: 's4', name: 'ניב תמר', number: '2004' }];
const sameWire = (s: Same) => ({
  id: s.id, energy_customer_id: `e-${s.id}`, card_id: null, name: s.name, customer_number: s.number, reasons: ['phone'], sure: true, can_link: true, places: [], phone: '050-555-0199',
});

/** The form with a name, on a free unit. `late`: how long the server thinks about that unit. */
async function filled(page: Page, o: { late?: number; byHand?: { from: string; to: string } } = {}) {
  await page.route('**/api/v1/customers/preview', async (route) => {
    const body = route.request().postDataJSON() as { customer: { place?: { unit_ids?: string[] }; accounts?: unknown[] } };
    const [unit] = body.customer.place?.unit_ids ?? [];
    if (!unit) return route.fallback();
    if (o.late) await new Promise((r) => setTimeout(r, o.late));
    const p = previewWire(unit, body.customer);
    return json(route, { ...p, accounts: p.accounts.map((a) => ({ ...a, by_hand: o.byHand ?? null })) });
  });
  const form = page.locator('customer-create-dialog');
  await form.locator('[data-f="name"]').fill('תמר ניב');
  await form.locator('[data-f="phone"]').fill('050-555-0199');
  if (phone()) await form.locator('[data-next]').click();
  if (o.byHand) await form.locator('[data-f="from"]').fill(o.byHand.from);
  await form.locator('sw-chip-choice').getByText('407').first().click();
  if (phone()) await form.locator('[data-next]').click();
  return form;
}

for (const lang of ['he', 'en'] as const) {
  test.describe(lang, () => {
    test('a save that comes before the answer about the unit still opens the account of its meter', async ({ page }) => {
      const mock = await bills(page, lang);
      await gotoApp(page, at('/infra/electricity/customers/new'));
      const form = await filled(page, { late: 1500 });
      await form.locator('[data-save]').click();
      await expect.poll(() => mock.writes.map((w) => w.line)).toEqual(['POST energy/customers']);
      expect(mock.writes[0]?.body.customer, 'what the form shows as chosen').toMatchObject({
        place: { unit_ids: ['u407'] }, contact: {}, accounts: [{ medium: 'electricity', meter_ids: ['m-u407'], tariff_id: 't1' }],
      });
    });

    test('the form says what will be made for the unit that is chosen now, also when the answer about the one before comes right after the choice', async ({ page }) => {
      const mock = await bills(page, lang);
      let asked = false;
      let answer = () => {};
      const kept = new Promise<void>((r) => { answer = r; });
      await page.route('**/api/v1/customers/preview', async (route) => {
        const { customer: c } = route.request().postDataJSON() as { customer: { place?: { unit_ids?: string[] }; accounts?: { meter_ids: string[] }[] } };
        const [unit] = c.place?.unit_ids ?? [];
        if (!unit) return json(route, { makes: ['customer'], more: false, can_contact: false, same: [], customers: [], people: [], accounts: [] });
        if (unit === 'u407') {
          asked = true;
          await kept;
        }
        // every unit is free here; as on the server, an account over meters of another place is not in the plan
        const p = previewWire('u407', { accounts: c.accounts?.filter((x) => x.meter_ids.every((m) => m === `m-${unit}`)) });
        return json(route, { ...p, accounts: p.accounts.map((x) => ({ ...x, meters: x.meters.map((m) => ({ ...m, id: `m-${unit}`, unit_id: unit })) })) });
      });
      await gotoApp(page, at('/infra/electricity/customers/new'));
      const form = page.locator('customer-create-dialog');
      const makes = form.locator('[data-makes]');
      await form.locator('[data-f="name"]').fill('תמר ניב');
      if (phone()) await form.locator('[data-next]').click();
      await form.locator('sw-chip-choice').getByText('407').first().click();
      await expect.poll(() => asked, 'the first unit was asked about').toBe(true);
      const now = Date.now();
      await page.clock.install({ time: now });
      await page.clock.pauseAt(now + 60_000); // the question about the next unit waits for its turn, as on a busy machine
      await form.locator('sw-chip-choice').getByText('408').first().click();
      if (phone()) await form.locator('[data-next]').click();
      answer();
      await expect(makes, 'the answer about the first unit is in').toHaveAttribute('data-makes', /contact/);
      await page.clock.resume();
      await expect.soft(makes).toHaveAttribute('data-makes', /electricity_account/);
      await form.locator('[data-save]').click();
      await expect.poll(() => mock.writes.map((w) => w.line)).toEqual(['POST energy/customers']);
      expect(mock.writes[0]?.body.customer, 'what is saved').toMatchObject({ place: { unit_ids: ['u408'] }, contact: {}, accounts: [{ medium: 'electricity', meter_ids: ['m-u408'], tariff_id: 't1' }] });
    });

    test('"is it the same customer?" does not stay on the screen after going back', async ({ page }) => {
      await bills(page, lang);
      await page.route(/\/api\/v1\/energy\/customers(\?|$)/, (route) => (route.request().method() === 'POST'
        ? json(route, { code: 'customer_same', user_message: 'x', retryable: false, correlation_id: '', details: { same: [sameWire(PEOPLE[0] as Same)] } }, 409) : route.fallback()));
      await gotoApp(page, at('/infra/electricity/customers'));
      await expect(page.locator('customer-list-view [data-customer-row]').first()).toBeVisible();
      await page.evaluate(() => { location.hash = location.hash.replace(/\/customers.*$/, '/customers/new'); });
      const form = await filled(page);
      await expect(form.locator('[data-makes]')).toHaveAttribute('data-makes', /electricity_account/);
      await form.locator('[data-save]').click();
      const ask = page.locator('customer-same-dialog');
      await expect(ask.locator('[data-same-question]')).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(/customers(\?.*)?$/);
      await expect(ask, 'a question about a form that is gone').toHaveCount(0);
      await expect(page.locator('customer-list-view [data-customer-row]').first()).toBeVisible();
    });

    test('"no, another customer" is said only about who was shown', async ({ page }) => {
      await bills(page, lang);
      const sent: string[][] = [];
      await page.route(/\/api\/v1\/energy\/customers(\?|$)/, (route) => {
        if (route.request().method() !== 'POST') return route.fallback();
        const { customer } = route.request().postDataJSON() as { customer: { not_same?: string[] } };
        if (customer.not_same) sent.push(customer.not_same);
        const left = PEOPLE.filter((s) => !customer.not_same?.includes(s.id));
        return left.length ? json(route, { code: 'customer_same', user_message: 'x', retryable: false, correlation_id: '', details: { same: left.map(sameWire) } }, 409)
          : json(route, { id: 'e-new', customer: { id: 'c1' } }, 201);
      });
      await gotoApp(page, at('/infra/electricity/customers/new'));
      const form = await filled(page);
      await expect(form.locator('[data-makes]')).toHaveAttribute('data-makes', /electricity_account/);
      await form.locator('[data-save]').click();
      const ask = page.locator('customer-same-dialog');
      const shown = new Set<string>();
      const question = ask.locator('[data-same-question]');
      const all = () => sent.some((ids) => ids.length === PEOPLE.length);
      /** Who is asked about now; '' when nobody is. It does not wait: the last answer closes the window before the server has it. */
      const who = () => question.evaluateAll((els) => els[0]?.getAttribute('data-same-question') ?? '');
      for (let i = 0; i < 8; i++) {
        await expect.poll(async () => all() || !!(await who()), 'the next question, or the save').toBe(true);
        if (all()) break;
        await expect(question).toBeVisible();
        shown.add(await who());
        if (!i) {
          await settle(page);
          await whole(page, question);
          // the window opens with a movement: its edges are read together, once it stands (FLAKY-WAITS-2800)
          const out = await ask.evaluate((el) => {
            const box = (sel: string) => [...el.shadowRoot!.querySelectorAll(sel)].at(-1)!.getBoundingClientRect();
            const line = box('[data-same-question]');
            return ['[data-same]', '[data-other]'].filter((key) => box(key).left < line.left - 1 || box(key).right > line.right + 1);
          });
          expect(out, 'the buttons keep the margin of the window').toEqual([]);
          await shot(page, '02-same-first-of-four', lang);
        }
        const before = await who();
        await ask.locator('[data-other]').click();
        await expect.poll(who).not.toBe(before);
        expect((sent.at(-1) ?? []).filter((id) => !shown.has(id)), 'nobody is refused unseen').toEqual([]);
      }
      expect([...shown].sort(), 'everybody was shown once').toEqual(PEOPLE.map((s) => s.id));
    });

    test('removing a customer says that his stays end', async ({ page }) => {
      await bills(page, lang);
      await gotoApp(page, at('/infra/electricity/customers/e-c2?edit=1'));
      await page.locator('[data-customer-card] [data-delete]').click();
      const ask = page.locator('[data-dialog="delete-customer"]');
      await expect(ask).toContainText(lang === 'he' ? 'הרישום שלו ביחידות מסתיים' : 'The stays in the units end');
      await shot(page, '04-remove-a-customer', lang);
    });

    test('an account from a day in the past says which days no automatic run will bill', async ({ page }) => {
      await bills(page, lang);
      await gotoApp(page, at('/infra/electricity/customers/new'));
      const days = { from: '2026-09-10', to: '2026-11-30' };
      const form = await filled(page, { byHand: days });
      const said = form.locator('[data-over-already]');
      await expect(said).toContainText(fmtDate(days.from));
      await expect(said).toContainText(fmtDate(days.to));
      await whole(page, form.locator('[data-new-customer-form]'));
      await shot(page, '03-days-already-over', lang);
      await form.locator('[data-medium="electricity"] sw-checkbox').click();
      await expect(said, 'no account, no bill to wait for').toHaveCount(0);
    });
  });
}
