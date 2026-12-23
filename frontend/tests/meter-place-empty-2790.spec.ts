import { test, expect, type Page } from '@playwright/test';
import { installElectricityMock, PERMS, url, type MockOptions } from './electricity-mocks';
import { demoFound } from '../src/electricity/connect-mock';
import { demoControl } from '../src/electricity/control-mock';
import { UI_LANG_MIRROR } from '../src/i18n/ui-lang-boot';
import { settle } from './helpers/settle';

// METER-PLACE-EMPTY-2790: an installation without floors (or without units) says why the list of places is empty and leads to the screen that
// adds what is missing; the meter that was open - or the meters that were being connected - are one click away from there.

const METERS = 'sw-app elec-meters-page';
const CARD = `${METERS} elec-meter-card`;
const WIZ = `${METERS} elec-connect-wizard`;
const DIALOG = `${CARD} [data-meter-place-dialog]`;
const SIZES = [['desktop', 1440, 900], ['tablet', 820, 1180], ['phone', 390, 844], ['small phone', 360, 640]] as const;
const EDITOR = [...PERMS.admin, 'map.read', 'site.content.configure'];

const floorOf = (n: number, building = 'b1') => ({ id: `fl${n}`, building_id: building, name: `קומה ${n}`, level: n, sort_order: n, ha_area_id: null, has_plan: false, published_version_id: null, plan_width_px: null, plan_height_px: null, draft_version_id: null, anchor_count: 0, camera_count: 0, updated_at: '' });
const site = (buildings: number, floors = 0) => ({
  id: 's1', name: 'אתר לדוגמה', address: '', timezone: 'Asia/Jerusalem', sort_order: 0, updated_at: '', image_url: null,
  buildings: Array.from({ length: buildings }, (_, i) => ({ id: `b${i + 1}`, site_id: 's1', name: `מבנה ${i + 1}`, sort_order: i, updated_at: '', image_url: null, floors: Array.from({ length: floors }, (__, k) => floorOf(k + 1, `b${i + 1}`)) })),
});
/** The found meters of an installation whose list of places is short of floors, or of units. */
const found = (floors: boolean) => {
  const f = demoFound(6);
  return { ...f, floors: floors ? f.floors : [], units: [], items: f.items.map((m) => ({ ...m, place: null, place_from: null })) };
};

async function open(page: Page, opts: MockOptions, hash: string) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const st = await installElectricityMock(page, { perms: EDITOR, found: found(false), sites: [], ...opts });
  await page.goto(url(hash));
  await page.locator(`${METERS} [data-state="ready"]`).first().waitFor();
  return st;
}
const openPlace = async (page: Page, opts: MockOptions) => {
  await open(page, opts, '/infra/electricity/meters?meter=m1');
  await page.locator(`${CARD} [data-meter-place]`).click();
  return page.locator(DIALOG);
};
const toPlaces = async (page: Page) => {
  await page.locator(`${WIZ} [data-connect-row]`).first().waitFor();
  await page.locator(`${WIZ} [data-connect-all]`).click();
  await page.locator(`${WIZ} [data-connect-next]`).click();
  await page.locator(`${WIZ} [data-connect-place]`).first().waitFor();
};
/** How much the body of the open dialog, the list of the wizard and the page go beyond their boxes. */
const over = async (page: Page, dialog: string) => {
  await settle(page);
  return page.locator(dialog).evaluate((d) => {
    const box = (el: Element | null | undefined) => (el ? [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth] : [0, 0]);
    const list = (d.getRootNode() as ShadowRoot).querySelector('[data-connect-list]');
    return { body: box(d.shadowRoot!.querySelector('.body')), list: box(list), page: document.documentElement.scrollWidth - innerWidth };
  });
};
const NONE = { body: [0, 0], list: [0, 0], page: 0 };

test.describe('a list of places that is short of floors or units', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'one project; the sizes are set here'));

  test('no site: it says where to start, and the button opens the sites; the meter is one click away', async ({ page }) => {
    const dlg = await openPlace(page, {});
    await expect(dlg.locator('[data-place-gap]')).toContainText('עוד לא הוגדרו קומות. מתחילים מאתר, אחריו מבנה ואחריו קומה. לקומה לא צריך תוכנית.');
    await expect(dlg.locator('[data-place-gap-go]')).toHaveText('אתרים ומבנים');
    await dlg.locator('[data-place-gap-go]').click();
    await expect(page).toHaveURL(/#\/explore\/sites$/);
    await page.locator('sw-app explore-sites [data-way-back]').click();
    await expect(page).toHaveURL(/#\/infra\/electricity\/meters\?meter=m1$/);
    await expect(page.locator(`${CARD} [data-meter-place]`)).toBeVisible();
  });

  test('a site without a building starts from the sites too', async ({ page }) => {
    const dlg = await openPlace(page, { sites: [site(0)] });
    await expect(dlg.locator('[data-place-gap-go]')).toHaveText('אתרים ומבנים');
  });

  test('a building without a floor: the button opens its floors; a floor added there is in the list on the way back', async ({ page }) => {
    const dlg = await openPlace(page, { sites: [site(1)] });
    await expect(dlg.locator('[data-place-gap]')).toContainText('עוד לא הוגדרו קומות. אחרי שמוסיפים קומה, היא תופיע כאן. לקומה לא צריך תוכנית.');
    await expect(dlg.locator('[data-place-gap-go]')).toHaveText('הוספת קומות');
    await dlg.locator('[data-place-gap-go]').click();
    await expect(page).toHaveURL(/#\/explore\/buildings\/b1\/floors$/);
    await page.route('**/api/v1/energy/connect/places', (r) => r.fulfill({ json: { floors: [{ id: 'fl1', name: 'קומה 1', building_id: 'b1', building_name: 'מבנה 1' }], units: [] } }));
    await page.locator('sw-app explore-floors [data-way-back]').click();
    await page.locator(`${CARD} [data-meter-place]`).click();
    await expect(page.locator(`${DIALOG} [data-place-select] option`)).toHaveText(['בלי מיקום', 'קומה 1, משותף']);
  });

  test('from the page of a meter the way back leads to that page', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await installElectricityMock(page, { perms: EDITOR, found: found(false), sites: [] });
    const control = demoControl();
    const answers: [string, () => Promise<unknown>][] = [['control', () => control.control('')], ['measurements', () => control.measured()], ['control/lines*', () => control.lines('')], ['control/alerts*', () => control.alerts({ state: 'open', kind: null, limit: 50, before: null })]];
    for (const [path, answer] of answers) await page.route(`**/api/v1/energy/${path}`, async (r) => r.fulfill({ json: await answer() }));
    await page.goto(url('/infra/electricity/control?meter=m1&part=manage'));
    await page.locator('sw-app elec-meter-page [data-meter-place]').click();
    await page.locator('sw-app elec-meter-page [data-place-gap-go]').click();
    await page.locator('sw-app explore-sites [data-way-back]').click();
    await expect(page).toHaveURL(/#\/infra\/electricity\/control\?meter=m1&part=manage$/);
    await expect(page.locator('sw-app elec-meter-page [data-meter-place]')).toBeVisible();
  });

  test('the way back is offered only to who came from a meter, and is gone once another page was opened', async ({ page }) => {
    const dlg = await openPlace(page, {});
    await dlg.locator('[data-place-gap-go]').click();
    await expect(page.locator('sw-app explore-sites [data-way-back]')).toBeVisible();
    await page.evaluate(() => (location.hash = '#/infra/electricity/meters'));
    await page.locator(`${METERS} [data-state="ready"]`).first().waitFor();
    await page.evaluate(() => (location.hash = '#/explore/sites'));
    await page.locator('sw-app explore-sites sw-page').waitFor();
    await expect(page.locator('sw-app explore-sites [data-way-back]')).toHaveCount(0);
  });

  for (const [who, perms] of [['who may see the sites and not edit them', [...PERMS.bills, 'map.read']], ['who has no access to the sites', PERMS.bills]] as const) {
    test(`${who}: the system administrator is named, and there is no button`, async ({ page }) => {
      const dlg = await openPlace(page, { perms: [...perms] });
      await expect(dlg.locator('[data-place-gap]')).toHaveText('עוד לא הוגדרו קומות. כדי להוסיף אותן יש לפנות למנהל המערכת.');
      await expect(dlg.locator('[data-place-gap-go]')).toHaveCount(0);
    });
  }

  test('on a phone, where the structure is not edited, it says where it is', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const dlg = await openPlace(page, {});
    await expect(dlg.locator('[data-place-gap]')).toHaveText('עוד לא הוגדרו קומות. הוספת קומות זמינה במחשב.');
    await expect(dlg.locator('[data-place-gap-go]')).toHaveCount(0);
  });

  test('floors without units: the module is off, or where units are added', async ({ page }) => {
    const off = await openPlace(page, { found: found(true) });
    await expect(off.locator('[data-place-gap]')).toHaveText('אין כאן יחידות, כי המודול "קשרי דיירים" כבוי.');
    await expect(off.locator('[data-place-select]')).toBeEnabled();
  });
  test('floors without units, the module is on', async ({ page }) => {
    const on = await openPlace(page, { found: found(true), tenants: true, perms: [...EDITOR, 'tenants.view'] });
    await expect(on.locator('[data-place-gap]')).toHaveText('עוד לא הוגדרו יחידות. מוסיפים אותן ב"קשרי דיירים", בלשונית "מבנה הבניין".');
  });
  test('floors without units for who may not see the residents', async ({ page }) => {
    const on = await openPlace(page, { found: found(true), tenants: true });
    await expect(on.locator('[data-place-gap]')).toHaveText('יחידות מוצגות כאן רק למי שמורשה לראות את הדיירים.');
  });

  test('a full list of places says nothing', async ({ page }) => {
    const dlg = await openPlace(page, { found: demoFound(6) });
    await expect(dlg.locator('[data-place-select] option').nth(2)).toBeAttached();
    await expect(dlg.locator('[data-place-gap]')).toHaveCount(0);
  });

  test('the wizard says the same, and what was chosen and named there waits for the way back', async ({ page }) => {
    await open(page, { sites: [site(1)] }, '/infra/electricity/meters?connect=1');
    await toPlaces(page);
    const rows = await page.locator(`${WIZ} [data-connect-name]`).count();
    await page.locator(`${WIZ} [data-connect-name]`).first().fill('שם שהוקלד');
    await expect(page.locator(`${WIZ} [data-place-gap]`)).toContainText('עוד לא הוגדרו קומות.');
    await page.locator(`${WIZ} [data-place-gap-go]`).click();
    await expect(page).toHaveURL(/#\/explore\/buildings\/b1\/floors$/);
    await page.locator('sw-app explore-floors [data-way-back]').click();
    await expect(page).toHaveURL(/#\/infra\/electricity\/meters\?connect=1$/);
    await expect(page.locator(`${WIZ} [data-connect-name]`).first()).toHaveValue('שם שהוקלד');
    await expect(page.locator(`${WIZ} [data-connect-name]`)).toHaveCount(rows);
    // only once: the next time the wizard starts from its first step
    await page.locator(`${WIZ} [data-connect-back]`).click();
    await page.locator(`${WIZ} [data-connect-cancel]`).click();
    await page.evaluate(() => (location.hash = '#/infra/electricity/meters?connect=1'));
    await expect(page.locator(`${WIZ} [data-connect-all]`)).toBeVisible();
  });

  for (const [size, width, height] of SIZES) {
    for (const lang of ['he', 'en'] as const) {
      test(`nothing scrolls, ${lang}: ${size}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        if (lang === 'en') await page.addInitScript((k) => localStorage.setItem(k, 'en'), UI_LANG_MIRROR);
        const english = async () => {
          if (lang === 'en') await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' } } }));
        };
        for (const opts of [{ sites: [] }, { sites: [site(1)] }, { found: found(true), tenants: true, perms: [...EDITOR, 'tenants.view'] }] as MockOptions[]) {
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await installElectricityMock(page, { perms: EDITOR, found: found(false), ...opts });
          await english();
          await page.goto('about:blank');
          await page.goto(url('/infra/electricity/meters?meter=m1'));
          await page.locator(`${CARD} [data-meter-place]`).click();
          const gap = page.locator(`${DIALOG} [data-place-gap]`);
          await expect(gap).toBeVisible();
          if (lang === 'en') expect(await gap.textContent()).not.toMatch(/[֐-׿]/);
          expect(await over(page, DIALOG)).toEqual(NONE);
          await page.goto('about:blank');
          await page.goto(url('/infra/electricity/meters?connect=1'));
          await toPlaces(page);
          await expect(page.locator(`${WIZ} [data-place-gap]`)).toBeVisible();
          expect(await over(page, `${WIZ} sw-dialog`)).toEqual(NONE);
          expect(await page.locator(`${WIZ} [data-connect-row]`).count()).toBeGreaterThan(0);
        }
      });
    }
  }
});
