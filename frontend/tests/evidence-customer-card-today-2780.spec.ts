import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { customersOf } from '../src/customer-card/fixtures';
import type { Customer } from '../src/customer-card/model';
import { residents } from './customer-card-residents-mock';
import { previewWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { ADMIN } from './page-access-fixtures';
import { at, installPageAccessMock } from './page-access-mock';

// CUSTOMER-CARD-2780: the before / after pairs of the REAL screens of the product, fed with one list of invented customers: "today" with the
// customer card's switch off, "after" with it on. Off unless asked for:
//   SW_EVIDENCE=1 npx playwright test tests/evidence-customer-card-today-2780.spec.ts --workers=1
const OUT = process.env.SW_SHOTS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'CUSTOMER-CARD-2780');
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');

const shot = async (page: Page, name: string, project: string) => {
  mkdirSync(OUT, { recursive: true });
  await page.waitForTimeout(500);
  await expect(page.locator('[data-perf-probe]'), 'the drawing speed is measured once after the page opens').toHaveCount(0);
  await page.screenshot({ path: path.join(OUT, `${name}-${project}.png`) });
};

const accountsOf = (c: Customer) => Array.from({ length: c.accounts.power + c.accounts.water }, (_, i) => ({ id: `${c.id}-a${i}`, name: i < c.accounts.power ? `חשמל, ${c.holdings[i]?.what ?? c.name}` : `מים, ${c.holdings[0]?.what ?? c.name}`, status: 'active' }));
const wire = (c: Customer) => ({
  id: c.id, customer_number: c.number, name: c.name, revision: 1, account_count: c.accounts.power + c.accounts.water, address: '', phone: c.phone, email: c.email, tax_id: c.taxId, notes: '',
});

test('today: the customers of the electricity and the card of one', async ({ page }, info) => {
  const all = customersOf('demo');
  await installPageAccessMock(page, { person: { id: 'uri', name: 'אורי', permissions: [...new Set([...ADMIN, 'energy.view', 'energy.bills', 'energy.manage'])] }, extra: {
    'energy/customers': { items: all.map(wire) },
    ...Object.fromEntries(all.map((c) => [`energy/customers/${c.id}`, { ...wire(c), accounts: accountsOf(c), bills: [] }])),
  } });
  await gotoApp(page, at('/infra/electricity/customers'));
  await expect(page.locator('[data-customer-row]').first()).toBeVisible();
  await shot(page, '00a-today-customers', info.project.name);
  await page.locator('[data-customer-row] a').first().click();
  await expect(page.locator('[data-customer-card]')).toBeVisible();
  await shot(page, '00b-today-customer-card', info.project.name);
});

/** Everything the residents screen has today, by what each part is for. */
const TODAY_PARTS = ['[data-search]', '[data-open-filters]', 'tenants-invite-key', '[data-new-card]', '.kpis', 'tenants-residents-picture', '[data-add-to-unit]', '[data-unit-phones]', '[data-person]'];
const CARD_PARTS = ['[data-edit]', '[data-move]', '[data-add-unit]', '[data-remove]', '[data-consent]'];

/** The pictures' looks: Hebrew in the light, English, and the dark. */
const LOOKS = [['he', 'light'], ['en', 'light'], ['he', 'dark']] as const;
type Look = (typeof LOOKS)[number];
const suffix = ([lang, scheme]: Look) => `${lang === 'he' ? '' : `-${lang}`}${scheme === 'light' ? '' : '-dark'}`;
const STEPS = { he: ['הבניין', 'היחידה'], en: ['Building', 'Unit'] } as const; // the names since UNIT-TYPES-2780

async function openUnit(page: Page, project: string, unit: string, [lang, scheme]: Look) {
  await gotoApp(page, at('/tenants/residents', scheme));
  const screen = page.locator('sw-app tenants-residents');
  const step = async (n: 0 | 1) => { if (project === 'mobile') await screen.locator('sw-segmented.steps').getByText(STEPS[lang][n], { exact: true }).click(); };
  await step(0);
  await screen.locator(`tenants-residents-picture button.u[data-unit="${unit}"]`).click();
  await step(1);
  await expect(screen.locator(`[data-tenants-unit="${unit}"] tenants-resident-card .rcard`)).toBeVisible();
  await expect(screen.getByText(lang === 'he' ? 'טוען' : 'Loading')).toHaveCount(0);
  return screen;
}
/** The figures of the screen: the counters, the tree and the picture. */
const figures = (screen: Locator) => screen.evaluate((el) => {
  const text = (sel: string) => [...(el.shadowRoot?.querySelectorAll(sel) ?? [])].map((x) => (x.shadowRoot ?? x).textContent?.replace(/\s+/g, ' ').trim() ?? '');
  return { kpis: text('.kpi'), tree: text('[data-tenants-tree] sw-place-tree'), picture: text('tenants-residents-picture') };
});
/** What the resident's card shows, and whether its last row is inside it. */
const cardOf = (screen: Locator) => screen.locator('tenants-resident-card .rcard').evaluate((el) => {
  const last = [...el.children].filter((x) => (x as HTMLElement).offsetHeight).pop();
  return { text: el.textContent?.replace(/\s+/g, ' ').trim() ?? '', cut: !!last && last.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom + 1 };
});

/** The form of a new resident in the real screen: everything it has today, and with the switch on the customer behind him. */
async function newResident(page: Page, project: string, unit: string, look: Look, name: string) {
  await gotoApp(page, at('/tenants/residents', look[1]));
  const screen = page.locator('sw-app tenants-residents');
  if (project === 'mobile') await screen.locator('sw-segmented.steps').getByText(STEPS[look[0]][0], { exact: true }).click();
  await screen.locator(`tenants-residents-picture button.u[data-unit="${unit}"]`).click();
  await screen.locator('[data-new-card]').click();
  const form = screen.locator('tenants-resident-editor');
  await expect(form.locator('[data-save]')).toBeVisible();
  await form.locator('input').first().fill(name);
  await page.waitForTimeout(900); // the typing stops, the server says who the customer is
  return form;
}

/** CUSTOMER-NEW-SPEC-2850: who may put another customer in the place of the one there is comes from the server (`turns`), and whoever keeps only the residents may not. */
const residentsAlone = (page: Page) => page.route('**/api/v1/customers/preview', (route) => {
  const body = route.request().postDataJSON() as { unit_id?: string; customer: { accounts?: unknown[] } };
  const answer = previewWire(body.unit_id ?? '', body.customer);
  return route.fulfill({ json: { ...answer, customers: answer.customers.map((c) => ({ ...c, turns: false })) } });
});

/** On a desktop the whole form is seen at once: nothing of it is under a scroll. */
const seenWhole = async (form: Locator, project: string) => {
  if (project !== 'desktop') return;
  const under = await form.locator('sw-dialog').first().evaluate((d) => { const b = d.shadowRoot?.querySelector('.body'); return b ? b.scrollHeight - b.clientHeight : 999; });
  expect(under, 'the form does not scroll at 1440 x 900').toBeLessThanOrEqual(1);
};

for (const look of LOOKS) {
  test(`a new resident: the form of today, and the customer behind him, ${look.join(' ')}`, async ({ page }, info) => {
    const project = info.project.name;
    await residents(page, false, look[0]);
    const now = await newResident(page, project, 'u407', look, 'תמר ניב');
    await expect(now.locator('customer-of-card')).toHaveCount(0);
    const fields = await now.locator('sw-field').count();
    await expect(now.locator('.named .cap'), 'each choice has its title').toHaveCount(3);
    await seenWhole(now, project);
    await shot(page, `00d-today-new-resident${suffix(look)}`, project);

    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await residents(page, true, look[0]);
    await residentsAlone(page);
    await page.reload();
    const free = await newResident(page, project, 'u407', look, 'תמר ניב');
    await expect(free.locator('customer-of-card [data-makes]')).toHaveAttribute('data-makes', /customer/);
    expect(await free.locator('sw-field').count(), 'every field of today is still there').toBeGreaterThanOrEqual(fields);
    await free.locator('customer-of-card').scrollIntoViewIfNeeded();
    await seenWhole(free, project);
    await shot(page, `09-new-resident${suffix(look)}`, project);

    await page.reload();
    const joins = await newResident(page, project, 'u412', look, 'עומר ברקת');
    await expect(joins.locator('customer-of-card [data-joins]'), 'whoever has only the residents adds a person to the customer who is there').toHaveCount(1);
    await expect(joins.locator('customer-of-card [data-choice]')).toHaveCount(0);

    // another customer in his place is a turnover, with a last bill: for whoever has the bills too
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await residents(page, true, look[0], ['energy.view', 'energy.bills', 'energy.manage']);
    await page.reload();
    const second = await newResident(page, project, 'u412', look, 'עומר ברקת');
    await expect(second.locator('customer-of-card [data-choice]')).toHaveCount(2);
    await second.locator('customer-of-card').scrollIntoViewIfNeeded();
    await seenWhole(second, project);
    await shot(page, `10-second-person${suffix(look)}`, project);
    await second.locator('customer-of-card [data-choice="new"]').click();
    await expect(second.locator('[data-turns]')).toBeVisible();
    await expect(second.locator('[data-save]'), 'the turnover saves, not this form').toHaveCount(0);
    await seenWhole(second, project);
    await shot(page, `10b-instead${suffix(look)}`, project);
    await second.locator('[data-to-turnover]').click();
    await expect(second.locator('customer-turnover-dialog [data-stage]')).toBeVisible();
  });
}

for (const look of LOOKS) {
  test(`the residents of a unit: today, and with the customer of the unit over them, ${look.join(' ')}`, async ({ page }, info) => {
    await residents(page, false, look[0]);
    const now = await openUnit(page, info.project.name, 'u412', look);
    await expect(now.locator('customer-unit-strip')).toHaveCount(0);
    const before = { figures: await figures(now), card: await cardOf(now) };
    await shot(page, `00c-today-residents${suffix(look)}`, info.project.name);

    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await residents(page, true, look[0]);
    await page.reload();
    const after = await openUnit(page, info.project.name, 'u412', look);
    const strip = after.locator('customer-unit-strip');
    await expect(strip.locator('[data-customer]')).toBeVisible();
    await page.waitForTimeout(400);
    const rows = after.locator('[data-unit-row]');
    await expect(rows.first()).toBeAttached(); // a tablet and a phone show the list in another step
    if (info.project.name === 'desktop') expect(await rows.locator('[data-unit-count]').count(), 'every unit with people says who its customer is').toBe(0);
    expect(await strip.evaluate((el) => [...(el.shadowRoot?.querySelectorAll('dt, dd') ?? [])].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent)), 'nothing in the strip is cut').toEqual([]);
    expect(await figures(after), 'the same source, so the same numbers').toEqual(before.figures);
    expect((await cardOf(after)).text, 'the resident is shown whole, as today').toBe(before.card.text);
    if (!before.card.cut) expect((await cardOf(after)).cut, 'no row of the resident is lost').toBe(false);
    for (const sel of TODAY_PARTS) expect(await after.locator(sel).count(), `${sel} is still there`).toBeGreaterThan(0);
    for (const sel of CARD_PARTS) await expect(after.locator('tenants-resident-card').locator(sel), `${sel} is still there`).toHaveCount(1);
    await shot(page, `03-residents-with-customer${suffix(look)}`, info.project.name);

    await openUnit(page, info.project.name, 'u501', look);
    await expect(strip.locator('[data-customer]')).toBeVisible();
    await shot(page, `04-residents-business${suffix(look)}`, info.project.name);
  });
}
