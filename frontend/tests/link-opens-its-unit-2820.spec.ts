import { expect, test, type Page } from '@playwright/test';
import { BUILDING, FLOORS, peopleOf } from '../src/customer-card/fixtures';
import { residents } from './customer-card-residents-mock';
import { appReady, gotoApp } from './helpers/app-ready';
import { serveNumber } from './helpers/new-number-data';
import { at } from './page-access-mock';

// LINK-OPENS-ITS-UNIT-2820: a link to a unit (from a customer's card) opened the first unit of the building on its way: the residents of that unit,
// their phones and the state of their bills were read, and stood on the screen, though nobody asked for them. The built app; invented data only.
const UNITS = FLOORS.flatMap((f) => f.units);
const lived = [...FLOORS].sort((a, b) => b.level - a.level).flatMap((f) => f.units).filter((u) => peopleOf(u.id, 'demo').length);
const FIRST = lived[0]!.id;
const LINKED = 'u412';
/** A unit with two residents, neither the first of the building nor the linked one. */
const PAIR = lived.find((u) => u.id !== FIRST && u.id !== LINKED && peopleOf(u.id, 'demo').length > 1)!.id;
const link = (unit: string, card = '') => `/tenants/residents?${new URLSearchParams({ building: 'b1', unit, ...(card ? { card } : {}) }).toString()}`;
/** Five reads, one after another, stand before the first card of a page: on a loaded computer they alone took the usual five seconds. */
const COLD = { timeout: 20_000 };
const cardOf = (page: Page, id: string) => page.locator(`tenants-resident-card [data-tenants-card="${id}"]`);

/** Every unit, and every resident, of whom something was read: his card, his phones, his bills. */
async function open(page: Page, lang: 'he' | 'en' = 'he') {
  const units = new Set<string>(), people = new Set<string>();
  page.on('request', (r) => {
    const p = new URL(r.url()).pathname;
    const unit = /\/tenants\/units\/([^/]+)\/cards$/.exec(p)?.[1];
    const person = /\/(?:tenants\/cards|resident-bills\/new-number)\/([^/]+)/.exec(p)?.[1];
    if (unit) units.add(unit);
    if (person) people.add(person);
  });
  await residents(page, true, lang, ['energy.view', 'energy.bills', 'water.view', 'water.bills']);
  await serveNumber(page, { state: 'none' });
  return { units: () => [...units].sort(), people: () => [...people].sort() };
}

test('the data: the first unit, the linked one and the one with two residents are three units', () => {
  expect(new Set([FIRST, LINKED, PAIR]).size, `${BUILDING}, ${UNITS.length} units`).toBe(3);
  expect(peopleOf(LINKED, 'demo').length).toBeGreaterThan(0);
});

test('a link to a unit opens it, and nothing of another resident is read on the way', async ({ page }) => {
  const read = await open(page);
  await gotoApp(page, at(link(LINKED)));
  await expect(cardOf(page, `${LINKED}-0`)).toBeVisible(COLD);
  await expect.poll(read.people, 'the card is read').toContain(`${LINKED}-0`);
  await page.waitForTimeout(500); // what is read late is caught too
  expect(read.units(), 'only the unit of the address').toEqual([LINKED]);
  expect(read.people(), 'only its resident').toEqual([`${LINKED}-0`]);
});

test('a link to one resident of a unit opens his card, and the other one is not read', async ({ page }) => {
  const read = await open(page);
  await gotoApp(page, at(link(PAIR, `${PAIR}-1`)));
  await expect(cardOf(page, `${PAIR}-1`)).toBeVisible(COLD);
  await page.waitForTimeout(500);
  expect(read.units()).toEqual([PAIR]);
  expect(read.people()).toEqual([`${PAIR}-1`]);
});

test('without a unit in the address the first unit with a resident opens, as before', async ({ page }) => {
  const read = await open(page);
  await gotoApp(page, at('/tenants/residents'));
  await expect(cardOf(page, `${FIRST}-0`)).toBeAttached(COLD);
  expect(read.units()).toEqual([FIRST]);
});

const NO_UNIT = { he: 'היחידה שבקישור לא נמצאה', en: 'The unit in the link was not found' } as const;
const NO_CARD = { he: 'הדייר שבקישור כבר לא רשום ביחידה הזאת', en: 'The resident in the link is no longer registered in this unit' } as const;
for (const lang of ['he', 'en'] as const) {
  for (const [what, hash] of [['a unit that is not in the building', link('no-such-unit')], ['a building that is not there', link(LINKED).replace('building=b1', 'building=gone')]] as const) {
    test(`${what}: nobody opens instead, nothing of a resident is read, and it is said, ${lang}`, async ({ page }) => {
      const read = await open(page, lang);
      await gotoApp(page, at(hash));
      await expect(page.locator('[data-link-missed="unit"]')).toBeVisible(COLD);
      await expect(page.locator('[data-link-missed="unit"]')).toContainText(NO_UNIT[lang]);
      await page.waitForTimeout(500);
      await expect(page.locator('tenants-resident-card')).toHaveCount(0);
      expect([read.units(), read.people()]).toEqual([[], []]);
    });
  }

  test(`a unit is open and a link to one that is not there arrives: the open one is closed, and it is said, ${lang}`, async ({ page }) => {
    const read = await open(page, lang);
    await gotoApp(page, at(link(LINKED)));
    await expect(cardOf(page, `${LINKED}-0`)).toBeVisible(COLD);
    await page.evaluate((to) => { window.location.hash = to; }, link('no-such-unit'));
    await expect(page.locator('[data-link-missed="unit"]')).toContainText(NO_UNIT[lang]);
    await expect(page.locator('tenants-resident-card')).toHaveCount(0);
    expect(read.units(), 'and no other one is read').toEqual([LINKED]);
    await page.evaluate((to) => { window.location.hash = to; }, link(PAIR));
    await expect(cardOf(page, `${PAIR}-0`), 'the next link opens as always').toBeVisible();
    await expect(page.locator('[data-link-missed]')).toHaveCount(0);
  });

  test(`a resident who is no longer in the unit: the list without a choice, no card is read, and it is said, ${lang}`, async ({ page }) => {
    const read = await open(page, lang);
    await gotoApp(page, at(link(PAIR, 'who-left')));
    await expect(page.locator('[data-link-missed="card"]')).toBeVisible(COLD);
    await expect(page.locator('[data-link-missed="card"]')).toContainText(NO_CARD[lang]);
    await expect(page.locator('[data-person]')).toHaveCount(2);
    await expect(page.locator('[data-person][aria-current="true"]')).toHaveCount(0);
    await page.waitForTimeout(500);
    await expect(page.locator('tenants-resident-card')).toHaveCount(0);
    expect([read.units(), read.people()]).toEqual([[PAIR], []]);
    await page.locator(`[data-person="${PAIR}-1"]`).click();
    await expect(cardOf(page, `${PAIR}-1`), 'one of the list opens by hand').toBeVisible();
    await expect(page.locator('[data-link-missed]')).toHaveCount(0);
  });
}

test('the address moved to another unit while the building was still read: the last one opens, alone', async ({ page }) => {
  const read = await open(page);
  let go = () => {};
  const held = new Promise<void>((ok) => { go = ok; });
  let asked = 0;
  await page.route('**/api/v1/tenants/buildings/b1/structure', async (route) => {
    asked += 1;
    await held;
    return route.fallback();
  });
  await page.goto(at(link(LINKED)));
  await appReady(page);
  await expect.poll(() => asked, COLD).toBeGreaterThan(0);
  await page.evaluate((hash) => { window.location.hash = hash; }, link(PAIR));
  await page.waitForTimeout(300);
  go();
  await expect(cardOf(page, `${PAIR}-0`)).toBeVisible();
  await page.waitForTimeout(500);
  expect(read.units()).toEqual([PAIR]);
});

test('the list of the unit did not load: "try again" asks for the resident of the link, not for the first one', async ({ page }) => {
  const read = await open(page);
  let fail = true;
  await page.route(`**/api/v1/tenants/units/${PAIR}/cards`, (route) => {
    if (!fail) return route.fallback();
    return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'internal', user_message: 'תקלה', retryable: true, correlation_id: '', details: {} }) });
  });
  await gotoApp(page, at(link(PAIR, `${PAIR}-1`)));
  const panel = page.locator('tenants-residents [data-tenants-unit] sw-state-panel[state="error"]');
  await expect(panel).toBeVisible(COLD);
  fail = false;
  await panel.getByRole('button').click();
  await expect(cardOf(page, `${PAIR}-1`)).toBeVisible();
  await page.waitForTimeout(500);
  expect(read.people()).toEqual([`${PAIR}-1`]);
});

/** Holds the answers of an address until `go` is called; `asked` says how many have come. */
async function hold(page: Page, url: string) {
  let go = () => {};
  const held = new Promise<void>((ok) => { go = ok; });
  const h = { asked: 0, go: () => go() };
  await page.route(url, async (route) => {
    h.asked += 1;
    await held;
    return route.fallback();
  });
  return h;
}
const move = (page: Page, hash: string) => page.evaluate((to) => { window.location.hash = to; }, hash);

test('a card that is still on its way when a link to another unit arrives is not drawn there, not for a moment', async ({ page }) => {
  await open(page);
  const old = await hold(page, `**/api/v1/tenants/cards/${LINKED}-0`), next = await hold(page, `**/api/v1/tenants/cards/${PAIR}-0`);
  const list = await hold(page, `**/api/v1/tenants/units/${PAIR}/cards`);
  await gotoApp(page, at(link(LINKED)));
  await expect.poll(() => old.asked, COLD).toBeGreaterThan(0);
  await move(page, link(PAIR));
  await expect.poll(() => list.asked).toBeGreaterThan(0);
  // the late card comes before the list of the new unit: later, the card of the new unit is asked for already and the late one is dropped anyway
  const answered = page.waitForResponse((r) => r.url().endsWith(`/tenants/cards/${LINKED}-0`));
  old.go();
  await answered;
  await page.waitForTimeout(300);
  list.go();
  await expect.poll(() => next.asked).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  expect(await page.locator('tenants-resident-card').count(), 'the list of the new unit is here, its card is not, and nobody else stands there').toBe(0);
  next.go();
  await expect(cardOf(page, `${PAIR}-0`)).toBeVisible();
});

test('the card before did not load, and the link names a resident who left: that is what is said', async ({ page }) => {
  await open(page);
  await page.route(`**/api/v1/tenants/cards/${LINKED}-0`, (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'internal', user_message: 'תקלה', retryable: true, correlation_id: '', details: {} }) }));
  await gotoApp(page, at(link(LINKED)));
  await expect(page.locator('tenants-residents [data-tenants-unit] sw-state-panel[state="error"]')).toBeVisible(COLD);
  await move(page, link(PAIR, 'who-left'));
  await expect(page.locator('[data-link-missed="card"]')).toBeVisible();
  await expect(page.locator('tenants-residents [data-tenants-unit] sw-state-panel[state="error"]')).toHaveCount(0);
});
