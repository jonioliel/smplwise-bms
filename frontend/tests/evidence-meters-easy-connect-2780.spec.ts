import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { installElectricityMock, PERMS, url } from './electricity-mocks';
import { demoClocks, demoFound } from '../src/electricity/connect-mock';
import { UI_LANG_MIRROR } from '../src/i18n/ui-lang-boot';

// METERS-EASY-CONNECT-2780: the pictures of the evidence folder (an invented building; no real meter, name or number). Off unless asked for:
//   SW_EVIDENCE=1 npx playwright test tests/evidence-meters-easy-connect-2780.spec.ts --project=desktop --workers=1
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'METERS-EASY-CONNECT-2780');
test.skip(process.env.SW_EVIDENCE !== '1', 'pictures only on request');

const PAGE = 'sw-app elec-meters-page';
const W = `${PAGE} elec-connect-wizard`;
const SIZES = [['desktop', 1440, 900], ['tablet', 820, 1180], ['phone', 390, 844]] as const;

async function walk(page: Page, shot: (name: string) => Promise<void>, what: { found: ReturnType<typeof demoFound>; scheme: 'light' | 'dark'; lang: 'he' | 'en'; prefix: string }) {
  await installElectricityMock(page, { perms: PERMS.bills, found: what.found });
  if (what.lang === 'en') {
    // the person's own language: this browser's copy of it, and the server's answer
    await page.addInitScript((k) => localStorage.setItem(k, 'en'), UI_LANG_MIRROR);
    await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' } } }));
  }
  await page.goto(url('/infra/electricity/meters?connect=1', 'classic', what.scheme));
  const w = (s: string) => page.locator(`${W} ${s}`);
  await w('[data-connect-row]').first().waitFor();
  await w('[data-connect-all]').click();
  await shot(`${what.prefix}1-choose`);
  await w('[data-connect-next]').click();
  await w('[data-connect-suggest]').waitFor();
  await shot(`${what.prefix}2-suggested`);
  await w('[data-connect-approve]').click();
  await w('[data-connect-approved]').waitFor();
  await shot(`${what.prefix}3-approved`);
  await w('[data-connect-next]').click();
  await w('[data-connect-summary]').waitFor();
  await shot(`${what.prefix}4-check`);
  await w('[data-connect-save]').click();
  await w('[data-connect-result]').waitFor();
  await shot(`${what.prefix}5-done`);
  await w('[data-connect-done]').click();
  await page.locator(`${PAGE} [data-state="ready"]`).waitFor();
  await shot(`${what.prefix}6-list`);
}

for (const [size, width, height] of SIZES) {
  const shots = (page: Page, tail: string) => async (name: string) => {
    mkdirSync(OUT, { recursive: true });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT, `${name}-${size}-${tail}.png`) });
  };
  test(`connecting 20 meters: ${size}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    await walk(page, shots(page, 'he-light'), { found: demoFound(20), scheme: 'light', lang: 'he', prefix: '' });
  });
  test(`107 meters, names at the edge, dark: ${size}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    await walk(page, shots(page, 'he-dark'), { found: demoFound(107, true), scheme: 'dark', lang: 'he', prefix: 'worst-' });
  });
  test(`in English: ${size}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    await walk(page, shots(page, 'en-light'), { found: demoFound(20), scheme: 'light', lang: 'en', prefix: '' });
  });
  test(`the place of a connected meter: ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await installElectricityMock(page, { perms: PERMS.bills });
    await page.goto(url('/infra/electricity/meters?meter=m1'));
    await page.locator(`${PAGE} elec-meter-card [data-meter-place]`).click();
    await page.locator(`${PAGE} elec-meter-card [data-place-select]`).waitFor();
    await shots(page, 'he-light')('7-place');
  });
  test(`the reading clock of meters connected earlier: ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await installElectricityMock(page, { perms: PERMS.bills, found: { ...demoFound(20), clocks: demoClocks(3) } });
    await page.goto(url('/infra/electricity/meters?connect=1'));
    const w = (sel: string) => page.locator(`${PAGE} elec-connect-wizard ${sel}`);
    await w('[data-connect-clocks]').waitFor();
    await shots(page, 'he-light')('8-clocks-line');
    await w('[data-connect-clocks-open]').click();
    await shots(page, 'he-light')('9-clocks');
  });
  test(`replacing a meter with a transformer ratio: ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await installElectricityMock(page, { perms: PERMS.bills, ratio: { id: 'm3', ratio: 40, value_kwh: 40000, shown_kwh: 5000 } });
    await page.goto(url('/infra/electricity/meters?meter=m3'));
    const card = page.locator(`${PAGE} elec-meter-card`);
    await card.locator('[data-meter-replace]').click();
    await card.locator('[data-replace-start]').fill('5000');
    await card.locator('[data-replace-save]').click();
    await card.locator('[data-replace-warning]').waitFor();
    await shots(page, 'he-light')('10-replace-ratio');
  });
}
