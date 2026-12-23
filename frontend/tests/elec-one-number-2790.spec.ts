import { expect, test, type Page } from '@playwright/test';
import type { EnergyTotal } from '../src/api/electricity-totals';
import { installElectricityMock } from './electricity-mocks';
import { url } from './generator-mocks';
import { mockHome } from './home-simple-mocks';

/**
 * ELEC-ONE-PLACE-2790: how much a building used is one number, on every page that says it. The number is the server's (GET /energy/totals); what the
 * units measured and the difference stand beside it.
 * The first two tests run against a build too. The last ones need the invented building of the development server:
 *   SW_BASE_URL=http://127.0.0.1:5278/ npx playwright test tests/elec-one-number-2790.spec.ts
 */
test.use({ serviceWorkers: 'block' });

const EL = '/infra/electricity';
const one = (main: number | null, units: number): EnergyTotal => ({ total: main ?? units, of: main === null ? 'units' : 'main', main, units, gap: main === null ? null : main - units, missing: 0, units_missing: 0, behind: 0 });
const answer = (today: EnergyTotal, month: EnergyTotal) => ({ reason: null, main_ids: today.main === null ? [] : ['m1'], unit_ids: ['m2'], now: null, today, yesterday: today, month, area: null, range: null, points: null, areas: [] });
const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('the meters page says the number of the server, of the place that is chosen now', async ({ page }) => {
  await installElectricityMock(page);
  const asked: string[] = [];
  await page.route('**/api/v1/energy/totals**', async (r) => {
    const area = new URL(r.request().url()).searchParams.get('area');
    asked.push(area ?? '');
    if (area === 'slow') await new Promise((done) => setTimeout(done, 1500)); // its answer comes after the next choice was made
    return r.fulfill(json(area === 'slow' ? answer(one(null, 777), one(null, 777)) : area ? answer(one(null, 40), one(null, 400)) : answer(one(160, 150), one(1600, 1500))));
  });
  await page.goto(url(`${EL}/meters`));
  await expect(page.locator('[data-today]')).toHaveText('160', { timeout: 30_000 });
  await expect(page.locator('[data-month]')).toHaveText('1,600');
  await expect(page.locator('[data-below]')).toHaveText(['ביחידות 150, הפרש 10', 'ביחידות 1,500, הפרש 100']);
  const choose = (area: string) => page.evaluate((a) => { window.location.hash = window.location.hash.replace(/\?.*$/, '') + (a ? `?area=${a}` : ''); }, area);
  await choose('slow');
  await expect(page.locator('[data-today]')).toHaveText('-'); // not the number of the choice before
  await choose('a-bakery');
  await expect(page.locator('[data-today]')).toHaveText('40');
  await expect(page.locator('[data-below]')).toHaveCount(0); // no main meter: nothing stands beside the sum
  await expect.poll(() => asked.includes('slow') && asked.includes('a-bakery')).toBe(true);
  await page.waitForTimeout(1800); // the late answer is there now
  await expect(page.locator('[data-today]')).toHaveText('40');
  expect(await noSideScroll(page)).toBe(true);
});

test('the home page says the same number, with the same words', async ({ page }) => {
  await mockHome(page);
  await page.route('**/api/v1/energy/totals**', (r) => r.fulfill(json({ ...answer(one(160, 150), one(1600, 1500)), points: [], areas: [{ id: 'unit:1', name: null, floor_id: 'f1', floor_name: 'קומה 1', unit_kind: 'apartment', unit_label: '4', today: 150, missing: 0 }] })));
  await page.goto('/#/home/energy');
  const head = page.locator('sw-home .hs-head').first();
  await expect(head).toContainText('160', { timeout: 30_000 });
  await expect(page.locator('sw-home')).toContainText('ביחידות 150, הפרש 10');
  expect(await noSideScroll(page)).toBe(true);
});

test.describe('the invented building: the meters page and the control page', () => {
  const said = async (page: Page, hash: string, number: string, data = ''): Promise<[string, string]> => {
    await page.goto('about:blank');
    await page.goto(`/?mockup=meters${data ? `&data=${data}` : ''}#${EL}/${hash}`);
    await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
    test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
    await expect(page.locator(number).first()).toHaveText(/\d/, { timeout: 30_000 });
    expect(await noSideScroll(page), hash).toBe(true);
    const beside = page.locator('[data-below]').filter({ visible: true }).first();
    return [((await page.locator(number).first().innerText()).match(/[\d,]+/) ?? [''])[0], ((await beside.count()) ? await beside.innerText() : '').replace(/^.*?: /, '').trim()];
  };
  const METERS = '[data-today]';
  const CONTROL = 'mc-overview .band [data-mc-today]';

  for (const [what, meters, control, data] of [
    ['the whole building', 'meters', 'control', ''], ['a floor', 'meters?area=floor:f0', 'control?place=floor:f0', ''],
    ['the main meter is silent', 'meters', 'control', 'mainsilent'], ['several main meters that nobody placed', 'meters', 'control', 'notree'], ['no main meter', 'meters', 'control', 'nomain'],
    ['long names, eight figures and power given back', 'meters', 'control', 'extreme'],
  ] as const) {
    test(`one number: ${what}`, async ({ page }) => {
      const list = await said(page, meters, METERS, data);
      expect(list[0]).toMatch(/\d/);
      const there = await said(page, control, CONTROL, data);
      expect(there[0]).toBe(list[0]);
      const same = (s: string | null) => (s ?? '').replace(/\s/g, ' ');
      // on a phone the line about the tree says it already
      if (data === 'notree' && (page.viewportSize()?.width ?? 0) < 700) await expect(page.locator('[data-mc-mains]')).toContainText('הסכום הוא של היחידות');
      else {
        // the same words; what is not whole in the number is the hint of the line
        expect(same(there[1])).toBe(same(list[1]).split(' · ')[0]);
        if (list[1]) expect(same(await page.locator('mc-overview [data-below]').first().getAttribute('title'))).toBe(same(list[1]));
      }
    });
  }

  test('the list keeps its marks of the alerts, and the way to the meters that do not report', async ({ page }) => {
    await said(page, 'meters', METERS);
    for (const mark of ['הפרש בלוח', 'מקדם נמוך']) await expect(page.locator('[data-meter-alert]').filter({ hasText: mark, visible: true }).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-tiles] [data-silent-alerts]')).toBeVisible();
    await expect(page.locator('[data-tiles] [data-silent-alerts]')).toHaveAttribute('href', /view=alerts/);
  });

  test('what stands beside the number takes no row from the table of the control page', async ({ page }) => {
    test.slow(); // four buildings, one after another
    for (const [data, hash] of [['', 'control'], ['mainsilent', 'control'], ['extreme', 'control'], ['', 'control?dense=1']] as const) {
      await said(page, hash, CONTROL, data);
      await expect(page.locator('mc-overview [data-below]')).toBeVisible();
      const read = async () => ({ band: Math.round((await page.locator('mc-overview .band').boundingBox())?.height ?? 0), pages: await page.locator('mc-overview .foot [data-pager-at]').allInnerTexts() });
      await page.waitForTimeout(1500);
      const withIt = await read();
      await page.locator('mc-overview [data-below]').evaluate((e) => { (e as HTMLElement).style.display = 'none'; });
      await page.waitForTimeout(1500);
      const without = await read();
      console.log(`${hash} ${data}: ${JSON.stringify(withIt)} ${JSON.stringify(without)}`);
      if (!hash.includes('dense')) expect(withIt.pages.join(), hash).toMatch(/1 \/ \d+/);
      expect(withIt.pages, hash).toEqual(without.pages);
      if ((page.viewportSize()?.width ?? 0) >= 700 && !hash.includes('dense')) expect(withIt.band, `${hash} ${data}`).toBeLessThanOrEqual(without.band + 1);
    }
  });

  test('one kind of units on a floor is its own sum, and no more than the floor', async ({ page }) => {
    const n = (s: string) => Number(s.replace(/,/g, ''));
    const [floor] = await said(page, 'control?place=floor:f0', CONTROL);
    const [shops] = await said(page, 'control?place=floor:f0|shop', CONTROL);
    expect(n(shops)).toBeGreaterThan(0);
    expect(n(shops)).toBeLessThanOrEqual(n(floor));
  });
});
