import { test, expect, type Page } from '@playwright/test';
import { inPageCheck } from './layout-guard';
import { installElectricityMock, PERMS, url, type MockOptions } from './electricity-mocks';
import { demoClocks, demoFound } from '../src/electricity/connect-mock';
import { settle } from './helpers/settle';

// METERS-EASY-CONNECT-2780: the wizard that connects several meters at once, inside the meters page, against the mock server.

const PAGE = 'sw-app elec-meters-page';
const WIZ = `${PAGE} elec-connect-wizard`;
const ROUTE = '/infra/electricity/meters?connect=1';
const SIZES = [['desktop', 1440, 900], ['tablet', 820, 1180], ['phone', 390, 844]] as const;

async function open(page: Page, opts: MockOptions = {}, hash = ROUTE) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const st = await installElectricityMock(page, { perms: PERMS.bills, ...opts });
  await page.goto(url(hash));
  await page.locator(`${PAGE} [data-state="ready"], ${PAGE} [data-state="empty"]`).first().waitFor();
  return st;
}
const wiz = (page: Page, sel: string) => page.locator(`${WIZ} ${sel}`);
/** The button of a step, once it can be pressed: it waits for the answer of the server. */
async function press(page: Page, name: 'next' | 'save') {
  await expect(wiz(page, `[data-connect-${name}]`)).not.toHaveAttribute('disabled', '', { timeout: 15_000 });
  await wiz(page, `[data-connect-${name}]`).click();
}
/** Nothing scrolls: the page, the dialog's body and the list of the step each hold all of what they show. */
async function fits(page: Page, what: string) {
  await page.waitForTimeout(250);
  const over = await page.evaluate((sel) => {
    const w = document.querySelector('sw-app')!;
    const deep = (root: ParentNode, s: string): Element | null => { const hit = root.querySelector(s); if (hit) return hit; for (const el of root.querySelectorAll('*')) { const r = el.shadowRoot && deep(el.shadowRoot, s); if (r) return r; } return null; };
    const wizard = deep(w.shadowRoot ?? w, sel)!;
    const dlg = wizard.shadowRoot!.querySelector('sw-dialog')!;
    const box = (el: Element | null) => (el ? [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth] : [0, 0]);
    const list = wizard.shadowRoot!.querySelector('[data-connect-list]');
    const lr = list?.getBoundingClientRect();
    const cut = [...wizard.shadowRoot!.querySelectorAll('[data-connect-row]')].filter((r) => r.getBoundingClientRect().bottom > (lr?.bottom ?? 0) + 1).length;
    return { body: box(dlg.shadowRoot!.querySelector('.body')), list: box(list), wiz: box(wizard.shadowRoot!.querySelector('.cw')), page: [0, document.documentElement.scrollWidth - innerWidth], cut };
  }, 'elec-connect-wizard');
  expect(over, what).toEqual({ body: [0, 0], list: [0, 0], wiz: [0, 0], page: [0, 0], cut: 0 });
}

test.describe('connecting several meters', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'one project; the sizes are set here'));

  test('choose all, approve the suggestions, check and connect in one action', async ({ page }) => {
    const st = await open(page, { found: demoFound(20) }, '/infra/electricity/meters');
    await page.locator(`${PAGE} [data-add-meter]`).first().click();
    // the wizard is a file of its own, fetched at this press
    await expect(wiz(page, '[data-connect-next]')).toHaveAttribute('disabled', '', { timeout: 20_000 });
    await wiz(page, '[data-connect-all]').click();
    await expect(wiz(page, '[data-connect-count]')).toHaveText('נבחרו 20 מונים');
    await press(page, 'next');
    // nothing is placed before the person says so
    await expect(wiz(page, '[data-connect-place]').nth(2)).toHaveValue('');
    await expect(wiz(page, '[data-connect-suggest]')).toContainText('מיקום ל-17 מונים, מונה ראשי אחד');
    await expect(wiz(page, '[data-connect-main][checked]')).toHaveCount(0);
    await wiz(page, '[data-connect-approve]').click();
    await expect(wiz(page, '[data-connect-place]').nth(2)).toHaveValue('u:un3');
    await expect(wiz(page, '[data-connect-main]').first()).toHaveAttribute('checked', '');
    await press(page, 'next');
    // two meters give no reading: they come first, each with its own reason, and stay out until the person says otherwise
    await expect(wiz(page, '[data-connect-summary]')).toHaveAttribute('data-connect-summary', '18/20');
    await expect(wiz(page, '[data-connect-why]').nth(0)).toHaveText('אין תקשורת עם המונה');
    await expect(wiz(page, '[data-connect-why]').nth(1)).toContainText('המונה עדיין מזוהה');
    await expect(wiz(page, '[data-connect-save]')).toHaveText('חיבור 18 מונים');
    await wiz(page, '[data-connect-silent]').click();
    await expect(wiz(page, '[data-connect-save]')).toHaveText('חיבור 20 מונים');
    await press(page, 'save');
    await expect(wiz(page, '[data-connect-result]')).toHaveAttribute('data-connect-result', '20/0/0');
    const saves = st.calls.filter((c) => c.path === 'connect' && c.method === 'POST');
    expect(saves).toHaveLength(1);
    const items = (saves[0].body as { items: Record<string, unknown>[] }).items;
    expect(items).toHaveLength(20);
    expect(items[2]).toMatchObject({ medium: 'electricity', floor_id: 'fl0', unit_id: 'un3', main: false, ratio: 1 });
    expect(items[0]).toMatchObject({ main: true, floor_id: null, unit_id: null });
    await wiz(page, '[data-connect-done]').click();
    await expect(page.locator(WIZ)).toHaveCount(0);
    await expect(page.locator(`${PAGE} [data-meters-table]`)).toContainText('משרד 14');
    await page.locator(`${PAGE} [data-meters-search]`).fill('ראשי שנאי');
    await expect(page.locator(`${PAGE} [data-meters-table] [data-main]`)).toBeVisible();
  });

  test('a suggestion that was not approved is not saved, and the person is told', async ({ page }) => {
    const st = await open(page, { found: demoFound(12) });
    await wiz(page, '[data-connect-row]').nth(2).click();
    await press(page, 'next');
    await expect(wiz(page, '[data-connect-take]')).toContainText('חנות 3 · קומת קרקע');
    await press(page, 'next');
    await expect(wiz(page, '[data-connect-loose]')).toBeVisible();
    await wiz(page, '[data-connect-back]').click();
    await wiz(page, '[data-connect-take]').click();
    await press(page, 'next');
    await expect(wiz(page, '[data-connect-loose]')).toHaveCount(0);
    await press(page, 'save');
    await expect(wiz(page, '[data-connect-result]')).toHaveAttribute('data-connect-result', '1/0/0');
    expect((st.calls.at(-1)?.path === 'connect' ? st.calls.at(-1) : st.calls.filter((c) => c.path === 'connect' && c.method === 'POST').at(-1))?.body).toMatchObject({ items: [{ unit_id: 'un3' }] });
  });

  test('a name that is taken and a ratio that is no number stop the way on; a ratio as printed is taken', async ({ page }) => {
    const st = await open(page, { found: demoFound(12) });
    await wiz(page, '[data-connect-search]').locator('input').fill('חדר מכונות');
    await wiz(page, '[data-connect-row]').first().click();
    await press(page, 'next');
    const name = wiz(page, '[data-connect-name]').first();
    await name.fill(st.meters[0].display_name);
    await expect(wiz(page, '[data-connect-name-error]')).toBeVisible();
    await expect(wiz(page, '[data-connect-next]')).toHaveAttribute('disabled', '');
    await name.fill('מונה מכונות');
    await wiz(page, '[data-connect-ratio]').fill('חמש');
    await expect(wiz(page, '[data-connect-next]')).toHaveAttribute('disabled', '');
    await wiz(page, '[data-connect-ratio]').fill('200/5');
    await press(page, 'next');
    await press(page, 'save');
    await expect(wiz(page, '[data-connect-result]')).toBeVisible();
    expect(st.calls.filter((c) => c.path === 'connect' && c.method === 'POST')[0].body).toMatchObject({ items: [{ name: 'מונה מכונות', ratio: 40 }] });
  });

  test('a meter that failed stays for another try, and is not connected twice', async ({ page }) => {
    const found = demoFound(10);
    const st = await open(page, { found, saveFails: [found.items[8].counter.ref] });
    for (const i of [8, 9]) {
      await wiz(page, '[data-connect-search] input').fill(found.items[i].name);
      await wiz(page, `[data-connect-row="${found.items[i].counter.ref}"]`).click();
    }
    await expect(wiz(page, '[data-connect-count]')).toHaveText('נבחרו 2 מונים');
    await press(page, 'next');
    await press(page, 'next');
    await press(page, 'save');
    await expect(wiz(page, '[data-connect-result]')).toHaveAttribute('data-connect-result', '1/0/1');
    await wiz(page, '[data-connect-retry]').click();
    await press(page, 'save');
    await expect(wiz(page, '[data-connect-result]')).toHaveAttribute('data-connect-result', '1/0/0');
    const sent = st.calls.filter((c) => c.path === 'connect' && c.method === 'POST').map((c) => (c.body as { items: unknown[] }).items.length);
    expect(sent).toEqual([2, 1]);
  });

  test('nothing found: the manual choice is one step away', async ({ page }) => {
    await open(page, { found: { items: [], truncated: false, floors: [], units: [], clocks: [] } });
    await expect(wiz(page, '[data-connect-empty]')).toBeVisible();
    await wiz(page, '[data-connect-manual]').click();
    await expect(page.locator(`${PAGE} [data-add-dialog]`)).toHaveAttribute('open', '');
  });

  test('a failed search says so and can be tried again', async ({ page }) => {
    let down = true;
    await installElectricityMock(page, { perms: PERMS.bills, found: demoFound(3) });
    await page.route('**/api/v1/energy/connect', (route) => (down ? route.fulfill({ status: 503, json: { error: { code: 'unavailable', message: 'השרת לא זמין' } } }) : route.fallback()));
    await page.goto(url(ROUTE));
    await expect(wiz(page, 'sw-state-panel[state="error"]')).toBeVisible();
    down = false;
    await wiz(page, 'sw-state-panel[state="error"] sw-button').click();
    await expect(wiz(page, '[data-connect-row]').first()).toBeVisible();
    await expect(wiz(page, 'sw-state-panel[state="error"]')).toHaveCount(0);
  });

  test('a viewer has no wizard, also not by its address', async ({ page }) => {
    await open(page, { perms: PERMS.view });
    await expect(page.locator(WIZ)).toHaveCount(0);
    await expect(page.locator(`${PAGE} [data-add-meter]`)).toHaveCount(0);
  });

  test('meters connected earlier get their reading clock only after a yes, and what changes is shown first', async ({ page }) => {
    const st = await open(page, { found: { ...demoFound(8), clocks: demoClocks(3) } });
    await expect(wiz(page, '[data-connect-clocks]')).toContainText('מונים קיימים שאפשר להשלים להם שעון קריאה: 3');
    await wiz(page, '[data-connect-clocks-open]').click();
    await expect(wiz(page, '[data-connect-row]')).toHaveCount(3);
    await expect(wiz(page, '[data-connect-row]').nth(0)).toContainText('בלי שינוי במצב');
    await expect(wiz(page, '[data-connect-row]').nth(1)).toContainText('יופיע כלא מדווח');
    await wiz(page, '[data-connect-back]').click();
    expect(st.calls.filter((c) => c.path === 'connect/clocks')).toEqual([]);
    await wiz(page, '[data-connect-clocks-open]').click();
    await wiz(page, '[data-connect-clocks-save]').click();
    await expect(wiz(page, '[data-connect-clocks-done]')).toHaveAttribute('data-connect-clocks-done', '3');
    expect(st.calls.filter((c) => c.path === 'connect/clocks').map((c) => c.body)).toEqual([{ meter_ids: ['k1', 'k2', 'k3'] }]);
    await wiz(page, '[data-connect-back]').click();
    await expect(wiz(page, '[data-connect-row]').first()).toBeVisible();
    await expect(wiz(page, '[data-connect-clocks]')).toHaveCount(0);
  });

  test('the place and the main mark can be changed later from the meter card', async ({ page }) => {
    const st = await open(page, {}, '/infra/electricity/meters?meter=m1');
    const card = `${PAGE} elec-meter-card`;
    await page.locator(`${card} [data-meter-place]`).click();
    await page.locator(`${card} [data-place-select]`).selectOption('u:un14');
    await page.locator(`${card} [data-place-main]`).click();
    await page.locator(`${card} [data-place-save]`).click();
    await expect(page.locator(`${card} [data-meter-spot]`)).toHaveText('משרד 14 · קומה 1');
    await expect(page.locator(`${card} [data-meter-main]`)).toBeVisible();
    expect(st.calls.find((c) => c.method === 'PATCH')?.body).toEqual({ revision: 1, floor_id: 'fl1', unit_id: 'un14', main: true });
    // the area of its device stays on the card and in the search
    await expect(page.locator(`${card} [data-meter-area]`)).toHaveText('חדר חשמל');
    await page.keyboard.press('Escape');
    await expect(page.locator(card)).toHaveCount(0);
    const rows = page.locator(`${PAGE} [data-meters-table] tbody [data-meter]`);
    for (const [text, ids] of [['חדר חשמל', ['m1', 'm12']], ['משרד 14', ['m1']]] as const) {
      await page.locator(`${PAGE} [data-meters-search]`).fill(text);
      await expect(rows).toHaveCount(ids.length);
      expect((await rows.evaluateAll((all) => all.map((r) => r.getAttribute('data-meter')))).sort()).toEqual([...ids].sort());
    }
  });

  test('with a transformer ratio a reading is typed as the meter shows it, the energy is beside it, and a jump of the start needs a yes', async ({ page }) => {
    const st = await open(page, { ratio: { id: 'm3', ratio: 40, value_kwh: 40000, shown_kwh: 5000 } }, '/infra/electricity/meters?meter=m3');
    const card = `${PAGE} elec-meter-card`;
    await page.locator(`${card} [data-meter-replace]`).click();
    const dlg = page.locator(`${card} [data-meter-replace-dialog]`);
    await expect(dlg.locator('[data-replace-final]')).toHaveValue('1000'); // the face of the meter, not 40,000
    await expect(dlg.locator('sw-field').nth(0)).toContainText('כמו שכתוב על המונה. אחרי יחס שנאי 40: 40,000 קוט״ש');
    await dlg.locator('[data-replace-final]').fill('1000.2');
    await dlg.locator('[data-replace-start]').fill('5000');
    await expect(dlg.locator('sw-field').nth(1)).toContainText('אחרי יחס שנאי 40: 200,000 קוט״ש');
    await dlg.locator('[data-replace-save]').click();
    await expect(dlg.locator('[data-replace-warning="start_jump"]')).toContainText('המונה מראה עכשיו 125, פחות מקריאת ההתחלה 5,000');
    await expect(dlg.locator('[data-replace-save]')).toHaveAttribute('disabled', '');
    await dlg.locator('[data-replace-start]').fill('125');
    await dlg.locator('[data-replace-save]').click();
    await expect(dlg.locator('[data-replace-preview="ok"]')).toContainText('תוסיף 8.00 קוט״ש');
    await dlg.locator('[data-replace-save]').click();
    await expect(page.locator(`${card} [data-epochs] .li`)).toHaveCount(2);
    expect(st.calls.filter((c) => c.path.endsWith('/replace') && c.method === 'POST').map((c) => c.body)).toMatchObject([{ old_final_reading_kwh: 1000.2, new_start_reading_kwh: 125 }]);
    await page.locator(`${card} [data-reading-add]`).evaluate((el) => (el as HTMLElement).click());
    const reading = page.locator(`${card} [data-reading-dialog]`);
    await expect(reading.locator('[data-reading-face]')).toHaveText('כמו שכתוב על המונה');
    await reading.locator('[data-reading-value]').fill('1001');
    await expect(reading.locator('[data-reading-primary]')).toHaveText('40,040 קוט״ש');
    for (const [, width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await settle(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    }
  });

  test('a sensor is chosen by hand one click after the wizard opened, at every size', async ({ page }) => {
    for (const [, width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await open(page, {}, '/infra/electricity/meters');
      await page.locator(`${PAGE} [data-add-meter]`).first().click();
      await wiz(page, '[data-connect-manual]').click();
      await expect(page.locator(`${PAGE} [data-picker-search]`)).toBeVisible();
    }
  });

  // break-ui: the most meters one gateway has, long and unbreakable names, a huge reading, no reading
  for (const [size, width, height] of SIZES) {
    test(`107 meters and names at the edge fit without scrolling: ${size}`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.setViewportSize({ width, height });
      const st = await open(page, { found: { ...demoFound(107, true), clocks: demoClocks(40, true) } });
      await wiz(page, '[data-connect-row]').first().waitFor();
      await fits(page, `${size}: choose`);
      await wiz(page, '[data-connect-clocks-open]').click();
      await fits(page, `${size}: the reading clock of 40 meters`);
      await wiz(page, '[data-connect-back]').click();
      const per = await wiz(page, '[data-connect-row]').count();
      expect(per, 'rows on a page').toBeGreaterThanOrEqual(size === 'phone' ? 3 : 5);
      await wiz(page, '[data-connect-all]').click();
      await press(page, 'next');
      await fits(page, `${size}: name and place`);
      const t0 = Date.now();
      await wiz(page, '[data-connect-approve]').click();
      await expect(wiz(page, '[data-connect-approved]')).toBeVisible();
      expect(Date.now() - t0, 'approving 107 at once').toBeLessThan(3000);
      await fits(page, `${size}: approved`);
      const small = await page.evaluate(inPageCheck, { ctx: size, bubble: '', skip: '.skl, sw-icon, svg', roots: ['infra-electricity'] });
      expect(small.filter((f) => f.cls === 'overflow' || f.cls === 'clipped' || f.cls === 'escape')).toEqual([]);
      await press(page, 'next');
      await expect(wiz(page, '[data-connect-summary]')).toHaveAttribute('data-connect-summary', '105/107');
      await fits(page, `${size}: check`);
      // the last page is reached with the pager and is whole
      const at = wiz(page, '[data-pager-at]');
      const last = Number((await at.textContent())!.split('/')[1]);
      for (let i = 1; i < last; i += 1) await wiz(page, '[data-pager-next]').click();
      await fits(page, `${size}: the last page`);
      await press(page, 'save');
      await expect(wiz(page, '[data-connect-result]')).toHaveAttribute('data-connect-result', '105/0/0');
      await fits(page, `${size}: the result`);
      expect(st.calls.filter((c) => c.path === 'connect' && c.method === 'POST')).toHaveLength(1);
    });
  }
});
