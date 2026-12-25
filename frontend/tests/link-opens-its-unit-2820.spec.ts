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
const cardOf = (page: Page, id: string) => page.locator(`tenants-resident-card [data-tenants-card="${id}"]`);

/** Every unit, and every resident, of whom something was read: his card, his phones, his bills. */
async function open(page: Page) {
  const units = new Set<string>(), people = new Set<string>();
  page.on('request', (r) => {
    const p = new URL(r.url()).pathname;
    const unit = /\/tenants\/units\/([^/]+)\/cards$/.exec(p)?.[1];
    const person = /\/(?:tenants\/cards|resident-bills\/new-number)\/([^/]+)/.exec(p)?.[1];
    if (unit) units.add(unit);
    if (person) people.add(person);
  });
  await residents(page, true, 'he', ['energy.view', 'energy.bills', 'water.view', 'water.bills']);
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
  await expect(cardOf(page, `${LINKED}-0`)).toBeVisible();
  await expect.poll(read.people, 'the card is read').toContain(`${LINKED}-0`);
  await page.waitForTimeout(500); // what is read late is caught too
  expect(read.units(), 'only the unit of the address').toEqual([LINKED]);
  expect(read.people(), 'only its resident').toEqual([`${LINKED}-0`]);
});

test('a link to one resident of a unit opens his card, and the other one is not read', async ({ page }) => {
  const read = await open(page);
  await gotoApp(page, at(link(PAIR, `${PAIR}-1`)));
  await expect(cardOf(page, `${PAIR}-1`)).toBeVisible();
  await page.waitForTimeout(500);
  expect(read.units()).toEqual([PAIR]);
  expect(read.people()).toEqual([`${PAIR}-1`]);
});

test('a unit that is not in the building: the first unit with a resident opens, as without a link', async ({ page }) => {
  const read = await open(page);
  await gotoApp(page, at(link('no-such-unit')));
  await expect(cardOf(page, `${FIRST}-0`)).toBeAttached();
  expect(read.units()).toEqual([FIRST]);
  await page.goto('about:blank');
  await gotoApp(page, at('/tenants/residents'));
  await expect(cardOf(page, `${FIRST}-0`)).toBeAttached();
  expect(read.units()).toEqual([FIRST]);
});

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
  await expect.poll(() => asked).toBeGreaterThan(0);
  await page.evaluate((hash) => { window.location.hash = hash; }, link(PAIR));
  await page.waitForTimeout(300);
  go();
  await expect(cardOf(page, `${PAIR}-0`)).toBeVisible();
  await page.waitForTimeout(500);
  expect(read.units()).toEqual([PAIR]);
});
