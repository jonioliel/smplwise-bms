import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import type { ConnectPlaces } from '../src/api/generated/wire-consumption';
import { UI_LANG_MIRROR } from '../src/i18n/ui-lang-boot';
import { installWaterMock, waterUrl, type WaterMockOptions } from './wkwater-mocks';

// METERS-RATIO-REST-2810: the place of a water meter is set on its card, as the place of an electricity meter is (an invented building only).
//   npx playwright test tests/water-meter-place-2810.spec.ts --project=desktop --workers=1
//   SW_EVIDENCE=1 also takes the pictures of docs/design/evidence/METERS-RATIO-REST-2810
const CARD = 'sw-app water-meter-card';
const DIALOG = `${CARD} [data-meter-place-dialog]`;
const SIZES = [['desktop', 1440, 900], ['tablet', 820, 1180], ['phone', 390, 844]] as const;
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'evidence', 'METERS-RATIO-REST-2810');

const floor = (id: string, name: string) => ({ id, name, building_id: 'b1', building_name: 'מבנה 1' });
const PLACES: ConnectPlaces = {
  floors: [floor('fl0', 'קומת קרקע'), floor('fl1', 'קומה 1')],
  units: [{ id: 'u5', label: '5', kind: 'shop', floor_id: 'fl0' }, { id: 'u11', label: '11', kind: 'apartment', floor_id: 'fl1' }],
};

async function card(page: Page, opts: WaterMockOptions = {}, lang: 'he' | 'en' = 'he') {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installWaterMock(page, { placeList: PLACES, ...opts });
  if (lang === 'en') {
    await page.addInitScript((k) => localStorage.setItem(k, 'en'), UI_LANG_MIRROR);
    await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' } } }));
  }
  await page.goto(waterUrl('/infra/water/meters?meter=w2'));
  await page.locator(`${CARD} [data-meter-spot]`).waitFor({ timeout: 25_000 });
}
const press = (page: Page, sel: string) => page.locator(`${CARD} ${sel}`).evaluate((el) => (el as HTMLElement).click());
const spot = (page: Page) => page.locator(`${CARD} [data-meter-spot]`);

test('a meter is put on a unit, and then on a whole floor, and then nowhere', async ({ page }) => {
  await card(page);
  await expect(spot(page)).toContainText('מטבח מסעדה');
  for (const [key, body, shown] of [
    ['u:u5', { floor_id: 'fl0', unit_id: 'u5' }, /חנות 5.*קומת קרקע/],
    ['f:fl1', { floor_id: 'fl1', unit_id: null }, /קומה 1/],
    ['', { floor_id: null, unit_id: null }, /מטבח מסעדה/],
  ] as const) {
    await press(page, '[data-meter-place]');
    const list = page.locator(`${DIALOG} [data-place-select]`);
    await expect(list).toBeEnabled();
    await list.selectOption(key);
    const [sent] = await Promise.all([page.waitForRequest((q) => q.method() === 'PATCH' && q.url().includes('infra/water/meters/w2')), page.locator(`${DIALOG} [data-place-save]`).click()]);
    expect(sent.postDataJSON()).toMatchObject(body);
    await expect(spot(page)).toHaveText(shown);
  }
});

test('the dialog opens on the place the meter has', async ({ page }) => {
  await card(page, { places: { w2: { floor_id: 'fl1', floor_name: 'קומה 1', building_id: 'b1', building_name: 'מבנה 1', unit_id: 'u11', unit_label: '11', unit_kind: 'apartment' } } });
  await press(page, '[data-meter-place]');
  await expect(page.locator(`${DIALOG} [data-place-select]`)).toHaveValue('u:u11');
});

test('somebody changed the meter first: the card says it, and the second save goes through', async ({ page }) => {
  await card(page, { stale: true });
  await press(page, '[data-meter-place]');
  await page.locator(`${DIALOG} [data-place-select]`).selectOption('f:fl0');
  await page.locator(`${DIALOG} [data-place-save]`).click();
  await expect(page.locator(`${DIALOG} [role="alert"]`)).toContainText('מישהו אחר שינה');
  await expect(page.locator(`${DIALOG} [data-place-select]`), 'what was chosen stays').toHaveValue('f:fl0');
  await page.locator(`${DIALOG} [data-place-save]`).click();
  await expect(spot(page)).toContainText('קומת קרקע');
});

test('without floors the dialog says why the list is empty', async ({ page }) => {
  await card(page, { placeList: { floors: [], units: [] } });
  await press(page, '[data-meter-place]');
  await expect(page.locator(`${DIALOG} [data-place-gap]`)).toContainText('עוד לא הוגדרו קומות');
  await expect(page.locator(`${DIALOG} [data-place-select]`)).toBeDisabled();
});

test('who may not manage the meters sees the place and has no button', async ({ page }) => {
  await card(page, { rights: { can_manage: false } });
  await expect(page.locator(`${CARD} [data-meter-place]`)).toHaveCount(0);
});

for (const [size, width, height] of SIZES) {
  for (const lang of ['he', 'en'] as const) {
    test(`the card and the dialog fit ${size}, ${lang}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const long = 'יחידה עם שם ארוך במיוחד שנכתב בלי לחשוב על המקום שיש לו במסך';
      await card(page, { placeList: { ...PLACES, units: [...PLACES.units, { id: 'u12', label: long, kind: 'office', floor_id: 'fl1' }] } }, lang);
      const shot = async (name: string) => {
        if (process.env.SW_EVIDENCE !== '1') return;
        mkdirSync(OUT, { recursive: true });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(450);
        await page.screenshot({ path: path.join(OUT, `${name}-${lang}-${size}.png`) });
      };
      await page.locator(`${CARD} [data-meter-place]`).scrollIntoViewIfNeeded();
      await shot('1-card');
      await press(page, '[data-meter-place]');
      await page.locator(`${DIALOG} [data-place-select]`).selectOption('u:u12');
      await shot('2-place');
      if (lang === 'en') expect(await page.locator(`${DIALOG} .form`).evaluate((el) => [...el.querySelectorAll('sw-field')].map((f) => f.getAttribute('label')).join() + el.querySelector('.mut')?.textContent)).not.toMatch(/[\u0590-\u05FF]/);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(wide, 'nothing is wider than the screen').toBeLessThanOrEqual(0);
      const [box, save] = await Promise.all([page.locator(`${DIALOG} [data-place-select]`).boundingBox(), page.locator(`${DIALOG} [data-place-save]`).boundingBox()]);
      expect(box!.x >= 0 && box!.x + box!.width <= width && save!.y + save!.height <= height, 'the list and the button are inside the screen').toBe(true);
    });
  }
}
