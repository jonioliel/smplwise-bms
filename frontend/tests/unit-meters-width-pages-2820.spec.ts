/**
 * METERS-WIDTH-2820: every screen of the meters and of the bills, with long names and amounts of six digits and more, at every size and in both languages:
 * nothing sticks out, no number is cut or broken, and the shekel sign stays beside its amount.
 * `@unit-page-spec`: Needs the Vite DEV server (the gate reads these words; a build has neither the invented building nor the page of the accounts, and the tests are skipped on it):
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test -c playwright.unit.config.ts tests/unit-meters-width-pages-2820.spec.ts
 * SW_SHOTS=<folder> keeps a picture of every screen, and writes there everything that is wider than its box. The test fails for each of these that is not in
 * `KNOWN`, with its size and why. The numbers on the tiles are measured in unit-meters-tile-cut-2812.spec.ts.
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { bills as customerBills } from './customer-card-bills-mock';
import { installTurnoverMock, TURNOVER } from './customer-turnover-mock';
import { EL, open as openHarness, screen, type Ctl } from './electricity-ui';
import { LONG, largeNumbers, longElectricityNames, longNames, misfits, says, type Misfit } from './helpers/screen-fit-2820';
import { at } from './page-access-mock';
import { installWaterMock, waterUrl } from './wkwater-mocks';

const SIZES = { desktop: [1440, 900], tablet: [1024, 768], upright: [768, 1024], phone: [390, 844] } as const;
type Size = keyof typeof SIZES;
type Lang = 'he' | 'en';
const SHOTS = process.env.SW_SHOTS;

/** What is wider than its box and stays so: which, up to how many pixels, and why. A page that is too wide, and a number that is cut, broken or without its sign, is never here. */
const KNOWN: [what: 'out' | 'cut' | 'scroll', where: RegExp, upTo: number, why: string][] = [
  ['cut', / (span|p)\.sr$/, 600, 'for a screen reader alone: clipped away whole, and one line however long'],
  ['out', /^sw-app button/, 8, 'the dot of the state stands on the corner of the button'],
  ['out', / sw-dropdown$|^sw-dropdown button\.chip$|^sw-segmented button$/, 4, 'the ring around a control'],
  ['out', /^(mc-overview div\.tools|elec-control-page mc-overview|infra-electricity elec-control-page|sw-page div\.(body|actions))$/, 3, 'the same ring, at the edge of the box around the control'],
  ['out', / sw-pager$|^sw-pager span$/, 5, 'the area that a finger presses is larger than the key that is drawn, and is not seen (PAGER-TOUCH-2850)'],
  ['out', /^elec-bill-paper div\.paper$/, 230, 'the turned word of a draft across the page'],
  ['cut', /^elec-bill-paper div\.wrap$/, 45, 'the page is drawn at its full size and made smaller'],
  ['out', /^mc-whole div\.ln$/, 7, 'the key "this board only" stands in the margin of its head, inside the frame (whole-styles.ts, .solo)'],
  ['out', /^mc-diagram span\.wire$/, 30, 'the share of a meter stands beside its line'],
  ['scroll', /^sw-tabs div\.vp$/, 200, 'a row of tabs moves on a narrow screen, and says so'],
  ['scroll', /^elec-chart div\.tw$/, 260, 'the table of the months under the chart scrolls by itself'],
  ['scroll', /^(elec-meters-page|water-meters-page) sw-table\..*scrollx/, 330, 'the table of the meters scrolls by itself'],
  // not solved yet, by name
  ['scroll', /^water-settings-page sw-table/, 20, 'WATER-TABLES-FIT-2830'],
  ['cut', /^(water-accounts-page|elec-accounts-list) sw-table/, 700, 'WATER-TABLES-FIT-2830: a table with more columns than room hides the last ones'],
  ['scroll', /^elec-bill-page sw-table\.t$/, 40, 'WATER-TABLES-FIT-2830: the hours of a bill in the narrow column beside it, with every number of it a thousand times larger, scroll by themselves'],
  ['cut', /^water-customers-page sw-table\.t\.card\.flush$/, 40, 'WATER-TABLES-FIT-2830: the bills on the card of a customer, on a tablet held upright'],
  ['out', /^mc-meter-now span$/, 18, 'the English units of the reactive and of the apparent power are wider than their cell on a tablet held upright; nothing is cut (2.83)'],
];
const WRONG = (f: Misfit): boolean => !KNOWN.some(([what, where, upTo]) => what === f.what && where.test(f.where) && f.by <= upTo);
/** The screens of the water, the customers and the turnover whose names come from the server: the long ones must be there, or their width was not asked. */
const NAMED = /^(water-(meters|accounts|account|bills|customers|customer)|customer-(list|card)|turnover-(choose|preview))$/;

/** Nothing is loading, and the last measurement of a box has been drawn. */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const busy = (r: Document | ShadowRoot): boolean => [...r.querySelectorAll('*')].some((e) => (e.localName === 'sw-state-panel' && e.getAttribute('state') === 'loading') || e.getAttribute('data-state') === 'loading' || (e.shadowRoot && busy(e.shadowRoot)));
    return document.fonts.status === 'loaded' && !busy(document);
  }, undefined, { timeout: 60_000 });
  await page.waitForTimeout(500);
}
async function set(page: Page, size: Size, lang: Lang): Promise<void> {
  await page.setViewportSize({ width: SIZES[size][0], height: SIZES[size][1] });
  await page.addInitScript((l) => {
    if (location.protocol.startsWith('http')) localStorage.setItem('sw.ui.lang', l);
  }, lang);
}
async function fits(page: Page, name: string, size: Size, lang: Lang): Promise<void> {
  await settled(page);
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, `${name}-${size}-${lang}.png`), fullPage: true });
  }
  let found = await misfits(page);
  // how many rows and columns have room is measured after they are drawn
  for (let i = 0; i < 6 && found.length; i += 1) {
    await page.waitForTimeout(400);
    found = await misfits(page);
  }
  if (SHOTS) appendFileSync(path.join(SHOTS, 'walk.txt'), found.map((f) => `${name} | ${size} ${lang} | ${f.what} | ${f.where} | ${f.by}px | ${f.text}\n`).join(''));
  expect.soft(found.filter(WRONG), `${name}, ${size}, ${lang}`).toEqual([]);
  if (NAMED.test(name)) expect.soft(await says(page, LONG), `${name}, ${size}, ${lang}: a long name is on the screen`).toBe(true);
}

/** The invented building of the meters, with its own long names and large numbers. */
const CONTROL: Record<string, string> = {
  'meters': 'meters', 'meters-virtual': 'meters?area=_virtual', 'control-power': 'control', 'control-energy': 'control?values=energy', 'control-phases': 'control?values=phases', 'control-quality': 'control?values=quality',
  'control-virtual': 'control?place=_virtual&values=energy', 'control-tiles': 'control?dense=1', 'control-tiles-energy': 'control?dense=1&values=energy', 'control-compare': 'control?view=compare&ids=vm-shops,sh1,sh2',
  'control-diagram': 'control?view=diagram', 'control-alerts': 'control?view=alerts', 'meter-now': 'control?meter=sh1', 'meter-charts': 'control?meter=sh1&part=charts', 'meter-use': 'control?meter=sh1&part=use',
  'virtual-now': 'control?meter=vm-shops', 'virtual-charts': 'control?meter=vm-shops&part=charts', 'virtual-use': 'control?meter=vm-shops&part=use',
};
interface Step { route: string; screen: string; ctl?: Ctl; act?: (page: Page) => Promise<void> }
const press = (...sel: string[]) => async (page: Page) => {
  for (const s of sel) await page.locator(s).filter({ visible: true }).first().click();
};
const ACCOUNTS: Record<string, Step> = {
  'accounts': { route: `${EL}/accounts`, screen: 'accounts' },
  'account': { route: `${EL}/accounts/a1`, screen: 'account' },
  'account-new': { route: `${EL}/accounts/new`, screen: 'wizard' },
  'bills': { route: `${EL}/bills`, screen: 'bills' },
  'bill-draft': { route: `${EL}/bills/b101`, screen: 'bill' },
  'bill-sent': { route: `${EL}/bills/b102`, screen: 'bill' },
  'bill-paid': { route: `${EL}/bills/b103`, screen: 'bill' },
  'bill-revision': { route: `${EL}/bills/b106`, screen: 'bill' },
  'bill-tou': { route: `${EL}/bills/b101`, screen: 'bill', ctl: { tou: true } },
  'bill-ratio': { route: `${EL}/bills/b101`, screen: 'bill', ctl: { ratio: true } },
  'bill-issue': { route: `${EL}/bills/b101`, screen: 'bill', act: press('[data-act="issue"]') },
  'bill-issue-both': { route: `${EL}/bills/b101`, screen: 'bill', ctl: { sameDays: 'both' }, act: press('[data-act="issue"]') },
  'bill-jump-midnight': { route: `${EL}/bills/b106`, screen: 'bill', ctl: { sameDays: 'midnightWorst' }, act: press('[data-act="correct"]', '[data-dialog="correct"] [data-confirm]', '[data-act="issue"]') },
  'customers': { route: `${EL}/customers`, screen: 'customers' },
  'customer': { route: `${EL}/customers/c2`, screen: 'customers' },
  'prices': { route: '/system/infra/prices', screen: 'settings-prices' },
  'business': { route: '/system/infra/business', screen: 'settings-business' },
};
const WATER: Record<string, { hash: string; act?: (page: Page) => Promise<void> }> = {
  'water-meters': { hash: 'meters' }, 'water-usage': { hash: 'usage' }, 'water-alerts': { hash: 'alerts' }, 'water-accounts': { hash: 'accounts' }, 'water-account': { hash: 'accounts/ac1' },
  'water-bills': { hash: 'bills' }, 'water-bill': { hash: 'bills/b1' }, 'water-draft': { hash: 'bills/b4' }, 'water-issue': { hash: 'bills/b4', act: press('[data-act="issue"], [data-issue]') },
  'water-customers': { hash: 'customers' }, 'water-customer': { hash: 'customers/c1' }, 'water-settings': { hash: 'settings' },
};

for (const size of Object.keys(SIZES) as Size[]) {
  for (const lang of ['he', 'en'] as const) {
    test.describe(`${size}, ${lang}`, () => {
      test.describe.configure({ timeout: 300_000 });

      test('the meters and meter control', async ({ page }) => {
        await set(page, size, lang);
        await page.goto('about:blank');
        await page.goto('/?mockup=meters&data=worst&virtual=some#/infra/electricity/meters');
        await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
        test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
        for (const [name, words] of Object.entries(CONTROL)) {
          await page.evaluate((w) => void (location.hash = `#/infra/electricity/${w}`), words);
          await fits(page, name, size, lang);
        }
      });

      test('the accounts and the bills of the electricity', async ({ page, request }) => {
        test.skip(!(await (await request.get('/tests/electricity-harness/harness.ts')).text()).includes('elec-accounts-page'), 'the page of the accounts is in the development server only');
        await set(page, size, lang);
        await largeNumbers(page);
        await longElectricityNames(page);
        for (const [name, s] of Object.entries(ACCOUNTS)) {
          await test.step(name, async () => {
            await openHarness(page, s.route, { ctl: s.ctl });
            await screen(page, s.screen);
            await s.act?.(page);
            await fits(page, name, size, lang);
          });
        }
      });

      test('the water', async ({ page }) => {
        await set(page, size, lang);
        await largeNumbers(page);
        await longNames(page);
        await installWaterMock(page);
        if (lang === 'en') await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': lang }, stored: ['ui.lang'] } })); // else the page goes back to Hebrew
        for (const [name, s] of Object.entries(WATER)) {
          await test.step(name, async () => {
            await page.goto('about:blank');
            await page.goto(waterUrl(`/infra/water/${s.hash}`));
            await expect(page.locator('[data-water][data-state="ready"]').first()).toBeVisible({ timeout: 60_000 });
            await s.act?.(page);
            await fits(page, name, size, lang);
          });
        }
      });

      test('the customers and their bills', async ({ page }) => {
        await set(page, size, lang);
        await largeNumbers(page);
        await longNames(page);
        await customerBills(page, lang);
        for (const [name, hash] of [['customer-list', '/infra/electricity/customers'], ['customer-card', '/infra/electricity/customers/e-c1']] as const) {
          await page.goto('about:blank');
          await page.goto(at(hash, 'light'));
          await expect(page.locator('customer-card-view, customer-list-view').first()).toBeVisible({ timeout: 60_000 });
          await fits(page, name, size, lang);
        }
      });

      test('the turnover and its last bills', async ({ page }) => {
        await set(page, size, lang);
        await largeNumbers(page);
        await longNames(page);
        await installTurnoverMock(page, 'worst', { lang });
        await page.goto(at(TURNOVER, 'light'));
        await expect(page.locator('[data-stage=choose]')).toBeVisible({ timeout: 60_000 });
        await fits(page, 'turnover-choose', size, lang);
        await page.locator('[data-field=ends]').fill('2026-12-15');
        await page.locator('[data-field=starts]').fill('2026-12-18');
        await page.locator('[data-resident=p9]').click();
        await page.locator('[data-field=phone]').fill('050-555-0186');
        await page.locator('[data-look]').click();
        await expect(page.locator('[data-stage=preview]')).toBeVisible();
        await fits(page, 'turnover-preview', size, lang);
      });
    });
  }
}

// The walk above makes every number a thousand times larger, the hours too, and a table that scrolls by itself is allowed there. With the numbers of the bill as they are it has to fit.
for (const lang of ['he', 'en'] as const) {
  test(`the hours of a bill fit in the narrow column beside it with ordinary numbers, ${lang}`, async ({ page, request }) => {
    test.skip(!(await (await request.get('/tests/electricity-harness/harness.ts')).text()).includes('elec-accounts-page'), 'the page of the accounts is in the development server only');
    await set(page, 'desktop', lang);
    await openHarness(page, `${EL}/bills/b101`, { ctl: { tou: true } });
    await screen(page, 'bill');
    const hours = page.locator('sw-table[data-tou-bands]');
    await expect(hours).toContainText('606.00');
    await settled(page);
    expect(await hours.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  });
}
