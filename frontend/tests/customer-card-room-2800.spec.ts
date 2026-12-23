import { expect, test, type Page, type Route } from '@playwright/test';
import type { Customer } from '../src/customer-card/model';
import { bills } from './customer-card-bills-mock';
import { cardWire, partsWire } from './customer-card-wire';
import { customerOf } from '../src/customer-card/fixtures';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';

// A11Y-EXTREME-2800: the card of a customer of a big building (invented): 17 places, two meters with long names, a contact with a Latin name.
//   npx playwright test tests/customer-card-room-2800.spec.ts --project=desktop --workers=2

const NAME = 'קבוצת אלכסנדרוביץ׳ ויסנייבסקי שיווק הפצה ולוגיסטיקה (2009) בע״מ';
const LATIN = 'Bartholomew Fitzgerald-Montgomery III of Northwind Industries';
const METER = 'מונה חשמל ראשי לוח קומתי צפוני - Main panel L2 North riser';
const json = (route: Route, body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'every size is set here'); });

/** The invented customer c1, grown to the size of a big one. */
async function open(page: Page, width: number, height: number, part = '') {
  await page.setViewportSize({ width, height });
  await bills(page);
  const base = customerOf('c1', 'demo') as Customer;
  const place = base.holdings[0] as Customer['holdings'][number];
  const c: Customer = { ...base, name: NAME, holdings: Array.from({ length: 17 }, (_, i) => ({ ...place, id: `h${i}` })), contacts: base.contacts.map((p, i) => (i ? p : { ...p, name: LATIN })),
    inquiries: Array.from({ length: 9 }, (_, i) => ({ ...(base.inquiries[0] as Customer['inquiries'][number]), id: `i${i}` })) };
  const parts = partsWire(c);
  await page.route('**/api/v1/customers/c1', (r) => (r.request().method() === 'GET' ? json(r, cardWire(c)) : r.fallback()));
  await page.route('**/api/v1/customers/c1/parts', (r) => json(r, { ...parts, meters: ['a', 'b'].map((x) => ({ ...parts.meters[0], id: `m-${x}`, name: `${METER} ${x}` })) }));
  await page.route('**/api/v1/energy/meters/*/series*', (r) => {
    const [from, to] = ['from', 'to'].map((k) => Date.parse(new URL(r.request().url()).searchParams.get(k) ?? '')) as [number, number];
    return json(r, { items: Array.from({ length: Math.floor((to - from) / 86_400_000) }, (_, i) => ({ start: new Date(from + i * 86_400_000).toISOString(), kwh: 40 + (i % 9) * 6 })) });
  });
  await gotoApp(page, at('/infra/electricity/customers/e-c1'));
  const card = page.locator('customer-card-view');
  await expect(card.locator('h2').first()).toBeVisible({ timeout: 20_000 });
  if (part && (await card.getAttribute('data-layout')) === 'phone') await card.locator(`[data-open="${part}"]`).click();
  return card;
}

for (const [width, height] of [[360, 740], [1024, 768], [1366, 768]] as const) {
  test(`the number of the places is whole beside the keys, ${width}x${height}`, async ({ page }) => {
    const card = await open(page, width, height, 'units');
    const count = card.locator('[data-part="units"] > h2 > small').first();
    await expect(count).toHaveText('17');
    expect(await count.evaluate((e) => e.scrollWidth - e.clientWidth), 'nothing of it is cut').toBeLessThanOrEqual(0);
    const title = card.locator('[data-part="units"] > h2 .t');
    expect(await title.evaluate((e) => e.scrollWidth - e.clientWidth), 'nor of the title').toBeLessThanOrEqual(0);
  });

  test(`a Latin name in a Hebrew row starts at its start, ${width}x${height}`, async ({ page }) => {
    const card = await open(page, width, height, 'people');
    const name = card.locator('[data-part="people"] .tx b').first();
    await expect(name).toHaveText(LATIN);
    const seen = await name.evaluate((e) => {
      const text = [...e.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) as Text;
      const r = document.createRange();
      r.setStart(text, 0);
      r.setEnd(text, 5);
      const [a, b] = [r.getBoundingClientRect(), e.getBoundingClientRect()];
      return a.left >= b.left - 1 && a.right <= b.right + 1;
    });
    expect(seen, 'its first letters are on the screen').toBe(true);
  });

  test(`a bill is a link for a screen reader too, ${width}x${height}`, async ({ page }) => {
    const card = await open(page, width, height, 'bills');
    if ((await card.getAttribute('data-layout')) === 'mid') await card.getByRole('tab').nth(1).click();
    const part = card.locator('[data-part="bills"]');
    await expect(part.locator('[data-fit]')).toBeVisible();
    await expect(part.getByRole('link').first()).toBeVisible();
    expect(await part.getByRole('listitem').count(), 'and the list still has its rows').toBeGreaterThan(0);
  });
}

test('the whole name of a customer can be read on a phone', async ({ page }) => {
  const card = await open(page, 360, 740);
  const name = card.locator('h2').first();
  await expect(name).toHaveText(NAME);
  const below = await name.evaluate((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return Math.max(...[...r.getClientRects()].map((x) => x.bottom)) - e.getBoundingClientRect().bottom;
  });
  expect(below, 'its last line is on the screen').toBeLessThanOrEqual(4);
});

test('two meters with long names leave the chart its room, 1366x768', async ({ page }) => {
  const card = await open(page, 1366, 768);
  const plot = card.locator('customer-meter-use .plot');
  await expect(plot).toBeVisible();
  await expect.poll(async () => (await plot.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(60);
  const labels = plot.locator('svg text');
  await expect(labels.first()).toBeVisible();
  expect(Math.min(...await labels.evaluateAll((all) => all.map((e) => e.getBoundingClientRect().height))), 'its words are not shrunk').toBeGreaterThan(9);
});

test('no row of a list is cut in the middle, 1366x768', async ({ page }) => {
  const card = await open(page, 1366, 768);
  await expect(card.locator('[data-fit]').first()).toBeVisible();
  const cut = () => card.locator('[data-fit]').evaluateAll((all) => all.flatMap((box) => { const b = box.getBoundingClientRect(); return [...box.children].filter((x) => x.getBoundingClientRect().bottom > b.bottom + 1).map(() => (box as HTMLElement).dataset['fit']); }));
  await expect.poll(cut).toEqual([]);
});

test('the key of the edit is called what is written on it, and each pager says which list it turns', async ({ page }) => {
  const card = await open(page, 1366, 768);
  await expect(card.locator('[data-edit]')).toHaveAccessibleName(/עריכה/);
  const names = await card.locator('sw-pager').evaluateAll((all) => all.map((p) => p.shadowRoot?.querySelector('nav')?.getAttribute('aria-label') ?? '').filter(Boolean));
  expect(names.length).toBeGreaterThan(0);
  expect(new Set(names).size, names.join(', ')).toBe(names.length);
  expect(names.join(' ')).toContain('יחידות');
});
