import { expect, test, type Page, type Route } from '@playwright/test';
import { customerOf } from '../src/customer-card/fixtures';
import type { Customer } from '../src/customer-card/model';
import { bills } from './customer-card-bills-mock';
import { cardWire, partsWire, rowsWire, suggestionsWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';

// CUSTOMER-CARD-2780: what a person meets on the way through the customer card - Back on a phone, where the focus is, why a form does not
// save, names for a screen reader, and amounts and names at their real extremes.
//   npx playwright test tests/customer-card-care-2780.spec.ts --workers=1
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const size = () => test.info().project.name;
const onlyOn = (...sizes: string[]) => test.skip(!sizes.includes(size()), `for ${sizes.join(', ')}`);
/** The page with the screen in it: the screen comes in a file of its own and then asks for its customer, which on a loaded runner takes seconds. */
async function open(page: Page, url: string) {
  await gotoApp(page, url);
  await expect(page.locator('customer-list-view, customer-card-view, customer-match-view, customer-use-bars').first()).toBeVisible({ timeout: 20_000 });
}
/** The element that has the focus, through the shadow roots. */
const focused = (page: Page) => page.evaluate(() => {
  let e = document.activeElement;
  while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
  const all: string[] = [];
  for (let at: Element | null = e; at; at = at.parentElement ?? ((at.getRootNode() as ShadowRoot).host ?? null)) {
    for (const k of ['data-open', 'data-f', 'data-step', 'data-person', 'data-pair', 'data-card-back']) if (at.hasAttribute(k)) all.push(`${k}=${at.getAttribute(k)}`);
    if (at.getAttribute('name')) all.push(`name=${at.getAttribute('name')}`);
  }
  return all.join(' ') || (e?.localName ?? '');
});
/** Nothing of `parts` leaves the box it is drawn in, or the screen. */
const inside = (page: Page, host: string, box: string, parts: string) => page.locator(host).evaluate((h, [b, p]) =>
  [...(h.shadowRoot?.querySelectorAll<HTMLElement>(b ?? '') ?? [])].flatMap((x) => {
    const to = x.getBoundingClientRect();
    return [...x.querySelectorAll<HTMLElement>(p ?? '')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && (r.left < to.left - 1 || r.right > to.right + 1 || r.left < -1 || r.right > innerWidth + 1);
    }).map((e) => `${e.textContent?.trim().slice(0, 40)}`);
  }), [box, parts]);

const BIG = 12_345_678.9;
/** A customer with an eight-figure debt, everywhere it is written. */
async function rich(page: Page, c: Customer) {
  const parts = partsWire(c);
  const owed = { to_pay: BIG.toFixed(2), open: 2, late: 1 };
  const items = parts.bills.items.map((b) => ({ ...b, total: BIG.toFixed(2) }));
  await page.route(`**/api/v1/customers/${c.id}/parts`, (route) => json(route, { ...parts, bills: { ...parts.bills, ...owed, items }, use: { power: { ends_on: '2026-11-30', amount: '1234567' }, water: { ends_on: '2026-11-30', amount: '98765' } } }));
  const rows = rowsWire();
  for (const r of rows.items) if (r.id === c.id) r.bills = owed;
  await page.route('**/api/v1/customers/overview', (route) => json(route, rows));
}

test('Back on a phone goes from a part of the card to the card, and the focus follows', async ({ page }) => {
  onlyOn('mobile');
  await bills(page);
  await open(page, at('/infra/electricity/customers', 'light'));
  await page.locator('customer-list-view [data-customer-row="e-c1"] a').click();
  const card = page.locator('customer-card-view');
  await card.locator('[data-open="bills"]').click();
  await expect(card.locator('[data-part="bills"]')).toBeVisible();
  await expect(page).toHaveURL(/customers\/e-c1\?part=bills$/);
  expect(await focused(page), 'the way back has the focus').toContain('data-card-back');

  await page.goBack();
  await expect(card.locator('[data-open="bills"]'), 'the parts of the same card').toBeVisible();
  await expect(page).toHaveURL(/customers\/e-c1$/);
  await expect.poll(() => focused(page), 'and the part he was in').toContain('data-open=bills');

  await card.locator('[data-open="people"]').click();
  await card.locator('[data-card-back]').click();
  await expect(card.locator('[data-open="people"]')).toBeVisible();
  await expect.poll(() => focused(page)).toContain('data-open=people');
  await page.goBack();
  await expect(page.locator('customer-list-view'), 'and only then out of the card').toBeVisible();
});

test('whoever comes back from a bill is in the part he left', async ({ page }) => {
  onlyOn('tablet', 'mobile');
  await bills(page);
  await open(page, at('/infra/electricity/customers/e-c1', 'light'));
  const card = page.locator('customer-card-view');
  if (size() === 'mobile') await card.locator('[data-open="bills"]').click();
  else await card.getByRole('tab').nth(1).click();
  await card.locator('[data-part="bills"] a').first().click();
  await expect(card).toHaveCount(0);
  await page.goBack();
  await expect(card.locator('[data-part="bills"]')).toBeVisible();
});

test('the list is as it was left when he comes back from a customer', async ({ page }) => {
  await bills(page);
  if (size() === 'desktop') await page.setViewportSize({ width: 1280, height: 620 });
  await open(page, at('/infra/electricity/customers', 'light'));
  const list = page.locator('customer-list-view');
  const filter = list.locator('sw-segmented');
  const rows = () => list.locator('[data-customer-row]').evaluateAll((all) => all.map((e) => e.getAttribute('data-customer-row')));
  const thereAndBack = async () => {
    await list.locator('[data-customer-row] a').first().click();
    await expect(page.locator('customer-card-view, [data-customer-card]').first()).toBeVisible();
    await page.goBack();
  };
  await expect(list.locator('sw-pager')).toBeVisible();
  const first = await rows();
  await list.locator('sw-pager').getByRole('button').last().click();
  await expect.poll(rows).not.toEqual(first);
  const second = await rows();
  await thereAndBack();
  await expect.poll(rows, 'the page he was in').toEqual(second);

  await filter.getByText('עם חוב').click();
  await thereAndBack();
  await expect.poll(() => filter.evaluate((e) => (e as unknown as { value: string }).value), 'and what he had filtered').toBe('debt');

  const name = customerOf('c2', 'demo').name;
  await list.locator('[data-search]').fill(name);
  await list.locator('[data-customer-row="e-c2"] a').click();
  await page.goBack();
  await expect(list.locator('[data-search]')).toHaveValue(name);
  expect(decodeURIComponent(page.url()), 'a name is never in the address').not.toContain(name);
});

test('a new customer without a name: the form goes to the field and says why, and a step of a phone is announced', async ({ page }) => {
  const mock = await bills(page);
  await open(page, at('/infra/electricity/customers/new', 'light'));
  const form = page.locator('customer-create-dialog');
  await expect(form.locator('[data-f="name"]')).toBeVisible({ timeout: 20_000 }); // the form comes in a file of its own
  if (size() === 'mobile') {
    await form.locator('[data-next]').click();
    await expect.poll(() => focused(page)).toContain('data-step=2');
    await expect(form.locator('[data-step="2"]')).toHaveAttribute('aria-label', 'שלב 2 מתוך 3');
    await form.locator('sw-chip-choice').getByText('407').first().click();
    await form.locator('[data-next]').click();
    await expect.poll(() => focused(page), 'the pressed button is gone, the step has the focus').toContain('data-step=3');
  }
  await form.locator('[data-save]').click();
  await expect(form.locator('[data-field-error="name"]')).toBeVisible();
  await expect.poll(() => focused(page)).toContain('data-f=name');
  await form.locator('[data-f="name"]').fill('תמר ניב');
  await form.locator('[data-f="email"]').fill('tamar@');
  if (size() === 'mobile') for (let i = 0; i < 2; i++) await form.locator('[data-next]').click();
  await form.locator('[data-save]').click();
  await expect.poll(() => focused(page)).toContain('data-f=email');
  expect(mock.writes).toEqual([]);
});

test('the details of a customer without an account say why they are not saved', async ({ page }) => {
  await bills(page);
  const c = customerOf('c2', 'demo');
  const card = { ...cardWire(c), billing: null };
  const writes: unknown[] = [];
  await page.route(`**/api/v1/customers/${c.id}`, (route) => {
    if (route.request().method() !== 'GET') writes.push(route.request().postDataJSON());
    return json(route, card);
  });
  await open(page, at(`/infra/electricity/customers/card/${c.id}`, 'light'));
  await page.locator('customer-card-view [data-edit]').click();
  const form = page.locator('customer-card-changes [data-change="details"]');
  await form.locator('input[name="name"]').fill('');
  await form.locator('[data-save]').click();
  await expect(form.locator('[data-field-error="name"]')).toBeVisible();
  await expect.poll(() => focused(page)).toContain('name=name');
  await form.locator('input[name="name"]').fill('שם אחר');
  await expect(form.locator('[data-field-error="name"]')).toHaveCount(0);
  await form.locator('input[name="email"]').fill('x@');
  await form.locator('[data-save]').click();
  await expect(form.locator('[data-field-error="email"]')).toBeVisible();
  await expect.poll(() => focused(page)).toContain('name=email');
  expect(writes).toEqual([]);
  await form.locator('input[name="email"]').fill('office@example.com');
  await form.locator('[data-save]').click();
  await expect.poll(() => writes.length).toBe(1);
});

test('the people of a customer: every box has its own name, a refusal is seen in it, and the focus stays', async ({ page }) => {
  await bills(page);
  const c = customerOf('c1', 'demo');
  const mine = cardWire(c).contacts;
  let home: string | undefined; // every one of them lives in one unit: that of the first, and of a whole floor the first that is asked
  await page.route('**/api/v1/tenants/units/*/cards', (route) => {
    const unit = new URL(route.request().url()).pathname.split('/').at(-2);
    home ??= mine[0]?.unit_id || unit;
    const all = unit === home ? mine : [];
    return json(route, { unit: null, cards: all.map((p) => ({ id: p.card_id, unit_id: unit, name: p.name, role: p.role })) });
  });
  let answer: 'no' | 'yes' = 'no';
  await page.route(`**/api/v1/customers/${c.id}/contacts**`, async (route) => {
    await new Promise((r) => setTimeout(r, 150));
    if (answer === 'no') return json(route, { code: 'conflict', user_message: 'לא נשמר', details: {} }, 409);
    return json(route, { ...cardWire(c), contacts: mine.slice(1) });
  });
  await open(page, at('/infra/electricity/customers/e-c1', 'light'));
  if (size() === 'mobile') await page.locator('customer-card-view [data-open="people"]').click();
  await page.locator('customer-card-view [data-add="card-add-person"]').click();
  const form = page.locator('customer-card-changes [data-change="people"]');
  await expect(form.locator('[data-person]').first()).toBeVisible();
  const names = await form.getByRole('checkbox').evaluateAll((all) => all.map((e) => e.getAttribute('aria-label') ?? ''));
  expect(names.length).toBeGreaterThan(3);
  expect(new Set(names).size, 'no two boxes sound the same').toBe(names.length);
  const first = form.locator('[data-person]').first();
  await expect(first.getByText('איש קשר', { exact: true }), 'what is drawn stays short').toBeVisible();

  const box = first.getByRole('checkbox').first();
  await expect(box).toHaveAttribute('aria-checked', 'true');
  await box.click();
  await expect(form.getByRole('alert')).toContainText('לא נשמר');
  await expect(box, 'the server refused: he is still a contact').toHaveAttribute('aria-checked', 'true');
  expect(await focused(page)).toContain('data-person=');
  answer = 'yes';
  await box.click();
  await expect(box).toHaveAttribute('aria-checked', 'false');
  await expect.poll(() => focused(page)).toContain('data-person=');
});

test('an eight-figure amount fits, and leaves the name of the customer readable', async ({ page }) => {
  await bills(page);
  await rich(page, customerOf('c1', 'demo'));
  if (size() === 'mobile') await page.setViewportSize({ width: 360, height: 740 });
  if (size() === 'tablet') await page.setViewportSize({ width: 768, height: 1024 });
  await open(page, at('/infra/electricity/customers', 'light'));
  const row = page.locator('customer-list-view [data-customer-row="e-c1"]');
  await expect(row.locator('.owes')).toContainText('12,345,678.90');
  expect(await inside(page, 'customer-list-view', '[data-customer-row]', '.owes, .rowlink'), 'the amount is in its row').toEqual([]);
  expect((await row.locator('.rowlink').boundingBox())?.width ?? 0, 'the name has room for words').toBeGreaterThan(90);

  await open(page, at('/infra/electricity/customers/e-c1', 'light'));
  const card = page.locator('customer-card-view');
  await expect(card.locator('h2').first()).toBeVisible();
  if (await card.getAttribute('data-layout') === 'phone') { // a tablet that is held upright too
    await expect(card.locator('[data-open="bills"]')).toContainText('12,345,678.90');
    expect(await inside(page, 'customer-card-view', '.well', '.sum, .tag, .tx')).toEqual([]);
    expect(await card.locator('.hub .tx b').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), 'no title of a part is cut').toEqual([]);
    await card.locator('[data-open="bills"]').click();
  } else {
    await expect(card.locator('.kpi b').first()).toContainText('12,345,678.90');
    expect(await inside(page, 'customer-card-view', '.kpi', 'b, bdi'), 'every figure is in its box').toEqual([]);
    if (await card.getAttribute('data-layout') === 'mid') await card.getByRole('tab').nth(1).click();
  }
  const bill = card.locator('[data-part="bills"] .well', { hasText: '12,345,678.90' }).first();
  await expect(bill).toBeVisible();
  expect(await inside(page, 'customer-card-view', '[data-part="bills"] .well', '.sum, .tag, .tx')).toEqual([]);
  expect((await bill.locator('.tx').boundingBox())?.width ?? 0, 'the bill can still be read').toBeGreaterThan(90);
});

test('a customer with a one-letter name, no number, no phone and no email leaves no empty line', async ({ page }) => {
  await bills(page);
  const c = customerOf('c2', 'demo');
  const bare = { name: 'נ', phone: '', email: '', tax_id: '' };
  const rows = rowsWire();
  for (const r of rows.items) if (r.id === c.id) Object.assign(r, { name: 'נ', energy_customer_id: null, places: [], bills: { to_pay: '0.00', open: 0, late: 0 } });
  await page.route('**/api/v1/customers/overview', (route) => json(route, rows));
  await page.route(`**/api/v1/customers/${c.id}`, (route) => json(route, { ...cardWire(c), ...bare, billing: null, holdings: [], contacts: [] }));
  await open(page, at('/infra/electricity/customers', 'light'));
  const list = page.locator('customer-list-view');
  await list.locator('[data-search]').fill('נ');
  await list.locator('sw-segmented').getByText('בלי יחידה').click();
  const row = list.locator(`[data-customer-row="${c.id}"]`);
  await expect(row).toBeVisible();
  const empty = (host: string, parts: string) => page.locator(host).evaluate((h, p) => [...(h.shadowRoot?.querySelectorAll<HTMLElement>(p) ?? [])].filter((e) => e.getBoundingClientRect().height > 0 && !e.textContent?.trim()).map((e) => e.className || e.localName), parts);
  expect(await empty('customer-list-view', '[data-customer-row] :is(.mut, .more, .more > *, dt, dd, .kv)')).toEqual([]);
  await row.locator('a').click();
  const card = page.locator('customer-card-view');
  await expect(card.locator('h2').first()).toHaveText('נ');
  expect(await empty('customer-card-view', '.strip :is(h2, p, p > *, .reach, .reach > *)')).toEqual([]);
});

test('after "the same customer" the focus goes to the next pair', async ({ page }) => {
  await bills(page);
  const left = suggestionsWire();
  expect(left.items.filter((i) => i.sure).length, 'two sure pairs').toBeGreaterThan(1);
  await page.route('**/api/v1/customers/suggestions', async (route) => {
    if (route.request().method() === 'GET') return json(route, left);
    const { items } = route.request().postDataJSON() as { items: { energy_customer_id: string }[] };
    left.items = left.items.filter((x) => !items.some((i) => i.energy_customer_id === x.energy_customer_id));
    return json(route, { linked: 1, refused: 0 });
  });
  await open(page, at('/infra/electricity/customers/match', 'light'));
  const match = page.locator('customer-match-view');
  const pairs = match.locator('[data-pair]');
  await expect(pairs.nth(1)).toBeVisible();
  const [was, next] = await pairs.evaluateAll((all) => all.map((e) => e.getAttribute('data-pair')));
  await pairs.first().locator('button.well').click();
  await match.locator('[data-same]').click();
  await expect(match.locator(`[data-pair="${was}"]`)).toHaveCount(0);
  await expect.poll(() => focused(page)).toContain(`data-pair=${next}`);
});

test('the months of a chart are one stop of the keyboard, and the arrows go between them', async ({ page }) => {
  await bills(page);
  await open(page, at('/mockup/customer-card/card?part=use', 'light'));
  const bars = page.locator('customer-use-bars');
  const months = bars.locator('.m');
  await expect(months.first()).toBeVisible();
  await expect(bars.locator('.m[tabindex="0"]')).toHaveCount(1);
  const last = (await months.count()) - 1;
  const on = () => bars.evaluate((b) => [...(b.shadowRoot?.querySelectorAll('.m') ?? [])].indexOf(b.shadowRoot?.activeElement as Element));
  await months.nth(last).focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(on, 'in Hebrew the right arrow goes to the month before').toBe(last - 1);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(on).toBe(last);
  await page.keyboard.press('Home');
  await expect.poll(on).toBe(0);
});

for (const [name, dues] of [['with nothing to pay', false], ['beside a charge of the building', true]] as const) {
  test(`after a restore from before him, the card says that his bills are not there and offers to match him again, ${name}`, async ({ page }) => {
    await bills(page);
    const c = customerOf('c2', 'demo');
    const parts = partsWire(c);
    const due = { id: 'd1', charge_id: 'd1', title: 'ועד הבית', unit_id: '', label: '', due_date: '2026-12-31', amount_minor: 45_000, currency: 'ILS', state: 'unpaid' };
    await page.route('**/api/v1/customers/c2', (route) => json(route, { ...cardWire(c), billing: null }));
    await page.route('**/api/v1/customers/c2/parts', (route) => json(route, { ...parts, bills: { to_pay: '0.00', open: 0, late: 0, items: [] }, bills_lost: true, dues: dues ? [due] : [], meters: [], use: { power: null, water: null } }));
    await open(page, at('/infra/electricity/customers/card/c2?part=bills', 'light'));
    const part = page.locator('customer-card-view [data-part="bills"]');
    if (size() === 'mobile') {
      const way = page.locator('customer-card-view [data-open="bills"]');
      await expect(way, 'no amount is told when the bills are not known').not.toContainText('₪');
      await way.click();
    }
    await expect(part).toContainText('חשבונות הלקוח לא נמצאים בגיבוי ששוחזר.');
    await expect(part.locator('[role="listitem"]')).toHaveCount(dues ? 1 : 0);
    if (size() !== 'mobile') await expect(page.locator('customer-card-view .kpis'), 'no amount is told when the bills are not known').not.toContainText('חשמל ומים לתשלום');
    expect(await inside(page, 'customer-card-view', '[data-part="bills"]', '.note-box, .note-box *, .none *')).toEqual([]);
    await part.locator('[data-match-again]').click();
    await expect(page).toHaveURL(/#\/infra\/electricity\/customers\/match$/);
    await expect(page.locator('customer-match-view')).toBeVisible();
  });
}
