import { test, expect, type Page } from '@playwright/test';
import { installElectricityMock, PERMS, url, type MockOptions } from './electricity-mocks';
import { EL, open as openBilling, screen } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// METERS-RATIO-2790: the transformer ratio of a meter that goes on counting, corrected from a date on; the number written on the meter beside the
// reading of a bill; the place of a water meter. Against the mock server: an invented building, no real meter.

const PAGE = 'sw-app elec-meters-page';
const CARD = `${PAGE} elec-meter-card`;
const NOW = '2026-12-23T08:00:00Z';
const SIZES = [['desktop', 1440, 900], ['tablet', 820, 1180], ['phone', 390, 844]] as const;
const RATIO: MockOptions['ratio'] = { id: 'm3', ratio: 40, value_kwh: 40000, shown_kwh: 5000 };

async function card(page: Page, id: string, opts: MockOptions = {}) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date(NOW));
  const st = await installElectricityMock(page, { perms: PERMS.bills, now: NOW, ...opts });
  await page.goto(url(`/infra/electricity/meters?meter=${id}`));
  await page.locator(`${CARD} [data-meter-spot]`).waitFor();
  return st;
}
const dlg = (page: Page, sel = '') => page.locator(`${CARD} elec-ratio-dialog ${sel}`);
/** The page is not wider than the window and the dialog holds all of what it shows. */
async function fits(page: Page, what: string) {
  await page.waitForTimeout(250);
  const over = await page.evaluate(() => {
    const deep = (root: ParentNode, s: string): Element | null => {
      const hit = root.querySelector(s);
      if (hit) return hit;
      for (const el of root.querySelectorAll('*')) {
        const r = el.shadowRoot && deep(el.shadowRoot, s);
        if (r) return r;
      }
      return null;
    };
    const body = deep(document, 'elec-ratio-dialog')!.shadowRoot!.querySelector('sw-dialog')!.shadowRoot!.querySelector('.body')!;
    return { page: document.documentElement.scrollWidth - innerWidth, x: body.scrollWidth - body.clientWidth, y: body.scrollHeight - body.clientHeight };
  });
  expect(over, what).toEqual({ page: 0, x: 0, y: 0 });
}

test.describe('the transformer ratio', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'one project; the sizes are set here'));

  test('corrected from a date: what changes is shown before it is saved, and the card says the new ratio', async ({ page }) => {
    const st = await card(page, 'm3');
    await expect(page.locator(`${CARD} [data-meter-ratio]`)).toHaveCount(0); // no ratio, no row
    await page.locator(`${CARD} [data-meter-ratio-fix]`).click();
    await expect(dlg(page, '[data-ratio-value]')).toHaveValue('1');
    await expect(dlg(page, '[data-ratio-date]')).toHaveValue('2026-12-23');
    await expect(dlg(page, '[data-ratio-save]')).toHaveAttribute('disabled', ''); // the ratio it already has
    await dlg(page, '[data-ratio-value]').fill('200/5');
    await dlg(page, '[data-ratio-date]').fill('2026-12-10');
    await expect(dlg(page, '[data-ratio-preview]')).toBeVisible();
    await expect(dlg(page, '[data-ratio-added]')).toContainText('+');
    const asked = st.calls.filter((c) => c.path === 'meters/m3/ratio' && c.method === 'POST');
    expect(asked.at(-1)!.body).toEqual({ revision: 1, ratio: 40, effective_date: '2026-12-10', dry_run: true });
    expect(asked.every((c) => (c.body as { dry_run: boolean }).dry_run)).toBe(true);
    await dlg(page, '[data-ratio-save]').click();
    await expect(page.locator(`${CARD} elec-ratio-dialog`)).toHaveCount(0);
    await expect(page.locator(`${CARD} [data-meter-ratio]`)).toHaveText('40');
    expect(st.calls.filter((c) => c.path === 'meters/m3/ratio' && c.method === 'POST').at(-1)!.body).toEqual({ revision: 1, ratio: 40, effective_date: '2026-12-10', dry_run: false });
    // the correction stays in the dialog's history
    await page.locator(`${CARD} [data-meter-ratio-fix]`).click();
    await expect(dlg(page, '[data-ratio-change]')).toHaveCount(1);
    await expect(dlg(page, '[data-ratio-change]')).toContainText('יחס שנאי 40 במקום 1');
  });

  test('a date inside an issued bill: the bill is named, nothing can be saved, and one press moves to the first date that can', async ({ page }) => {
    const st = await card(page, 'm3');
    await page.locator(`${CARD} [data-meter-ratio-fix]`).click();
    await dlg(page, '[data-ratio-value]').fill('40');
    await dlg(page, '[data-ratio-date]').fill('2026-11-15');
    const stop = dlg(page, '[data-ratio-stop="ratio_billed"]');
    await expect(stop).toContainText('החשבון 2026-0041');
    await expect(stop).toContainText('01.11.2026 - 30.11.2026');
    await expect(dlg(page, '[data-ratio-preview]')).toHaveCount(0);
    await expect(dlg(page, '[data-ratio-save]')).toHaveAttribute('disabled', '');
    await dlg(page, '[data-ratio-first]').click();
    await expect(dlg(page, '[data-ratio-date]')).toHaveValue('2026-12-01');
    await expect(stop).toHaveCount(0);
    await expect(dlg(page, '[data-ratio-save]')).not.toHaveAttribute('disabled', '');
    expect(st.calls.some((c) => c.path === 'meters/m3/ratio' && (c.body as { dry_run?: boolean } | null)?.dry_run === false)).toBe(false);
  });

  test('a ratio that is no number asks nothing; a meter whose readings carry the ratio has nothing to correct', async ({ page }) => {
    const st = await card(page, 'm3', { ratioIncluded: 'm1' });
    await page.locator(`${CARD} [data-meter-ratio-fix]`).click();
    for (const bad of ['', '0', '-4', 'abc', '200/0']) {
      await dlg(page, '[data-ratio-value]').fill(bad);
      await page.waitForTimeout(400);
      await expect(dlg(page, '[data-ratio-save]'), bad).toHaveAttribute('disabled', '');
    }
    expect(st.calls.filter((c) => c.path === 'meters/m3/ratio' && c.method === 'POST')).toEqual([]);
    await page.goto(url('/infra/electricity/meters?meter=m1')); // another meter while the dialog is open: it closes, what was typed was about m3
    await expect(dlg(page)).toHaveCount(0);
    await page.locator(`${CARD} [data-meter-spot]`).waitFor();
    await page.locator(`${CARD} [data-meter-ratio-fix]`).click();
    await expect(dlg(page, '[data-ratio-included]')).toBeVisible();
    await expect(dlg(page, '[data-ratio-save]')).toHaveCount(0);
  });

  test('a meter that was never replaced or calibrated: the dialog says nothing of it', async ({ page }) => {
    await card(page, 'm3', { noBills: true });
    await page.locator(`${CARD} [data-meter-ratio-fix]`).click();
    await dlg(page, '[data-ratio-value]').fill('40');
    await expect(dlg(page, '[data-ratio-preview]')).toBeVisible();
    await expect(dlg(page, '[data-ratio-stays], [data-ratio-estimated], [data-ratio-calibration]')).toHaveCount(0);
  });

  test('a meter that was replaced, or calibrated: the dialog says what stays, what is an estimate and what may count twice', async ({ page }) => {
    await card(page, 'm3', { noBills: true, ratioSays: { log: { stays: '2026-12-09' },
      preview: { estimated: true, calibration: { factor: '1.3333', offset_kwh: null, effective_date: '2026-12-01' } } } });
    await page.locator(`${CARD} [data-meter-ratio-fix]`).click();
    await expect(dlg(page, '[data-ratio-stays]')).toContainText('09.12.2026');
    await dlg(page, '[data-ratio-value]').fill('40');
    await dlg(page, '[data-ratio-date]').fill('2026-12-10');
    await expect(dlg(page, '[data-ratio-estimated]')).toContainText('הערכה');
    await expect(dlg(page, '[data-ratio-calibration]')).toContainText('1.3333');
    await expect(dlg(page, '[data-ratio-calibration]')).toContainText('01.12.2026');
    for (const [size, width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await fits(page, `${size}: all three lines`);
    }
    await expect(dlg(page, '[data-ratio-save]')).not.toHaveAttribute('disabled', ''); // said, not stopped
  });

  test('METERS-RATIO-REST-2810: a correction that begins where the bill of who left ends says the hour', async ({ page }) => {
    const change = { id: 'r1', effective_date: '2026-12-10', starts_at: '2026-12-10T16:15:00Z', ratio: 40, ratio_before: 1, note: null, created_at: '2026-12-20T08:00:00Z', created_by_name: null, voided_at: null };
    await card(page, 'm3', { noBills: true, ratioSays: { log: { changes: [change] }, preview: { starts_at: change.starts_at } } });
    await page.locator(`${CARD} [data-meter-ratio-fix]`).click();
    await expect(dlg(page, '[data-ratio-change="r1"]')).toContainText('10.12.2026 18:15');
    await dlg(page, '[data-ratio-value]').fill('80');
    await dlg(page, '[data-ratio-date]').fill('2026-12-10');
    await expect(dlg(page, '[data-ratio-starts]')).toContainText('18:15');
    await expect(dlg(page, '[data-ratio-preview]')).toContainText('10.12.2026 18:15');
    for (const [size, width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await fits(page, `${size}: with the hour`);
    }
  });

  test('replacing a meter: the ratio of the new one is asked only where the old one had one, and goes with the preview and the save', async ({ page }) => {
    const st = await card(page, 'm3', { ratio: RATIO });
    await page.locator(`${CARD} [data-meter-replace]`).click();
    const box = page.locator(`${CARD} [data-meter-replace-dialog]`);
    await expect(box.locator('[data-replace-ratio]')).toHaveValue('40');
    await box.locator('[data-replace-ratio]').fill('400/5');
    await box.locator('[data-replace-start]').fill('125');
    await expect(box.locator('sw-field').nth(1)).toContainText('אחרי יחס שנאי 80: 10,000 קוט״ש');
    await box.locator('[data-replace-save]').click();
    await expect(box.locator('[data-replace-preview]')).toBeVisible();
    await box.locator('[data-replace-save]').click();
    await expect(page.locator(`${CARD} [data-meter-ratio]`)).toHaveText('80');
    expect(st.calls.filter((c) => c.path.startsWith('meters/m3/replace') && c.method === 'POST').map((c) => (c.body as { ratio?: number }).ratio)).toEqual([80, 80]);
    await page.goto(url('/infra/electricity/meters?meter=m1'));
    await page.locator(`${CARD} [data-meter-spot]`).waitFor();
    await page.locator(`${CARD} [data-meter-replace]`).click();
    await expect(page.locator(`${CARD} [data-replace-final]`)).toBeVisible();
    await expect(page.locator(`${CARD} [data-replace-ratio]`)).toHaveCount(0);
  });

  for (const [size, width, height] of SIZES) {
    test(`the dialog holds a long correction without scrolling: ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await card(page, 'm3', { ratio: { ...RATIO!, value_kwh: 98_765_432.1 }, noBills: true });
      await page.locator(`${CARD} [data-meter-ratio-fix]`).evaluate((el) => (el as HTMLElement).click());
      await dlg(page, '[data-ratio-value]').fill('10000/5');
      await dlg(page, '[data-ratio-date]').fill('2025-03-12');
      await expect(dlg(page, '[data-ratio-preview] .month').first()).toBeVisible();
      await fits(page, `${size}: 22 months`);
    });
  }
});

test.describe('the bill of a meter with a transformer ratio', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'one project'));

  test('the number written on the meter is beside the reading, at the start and at the end; without a ratio the paper is as it was', async ({ page }) => {
    await openBilling(page, `${EL}/bills/b101`, { ctl: { ratio: true } });
    await screen(page, 'bill');
    const rows = page.locator('[data-elec-paper] tr[data-meter]');
    await expect(rows.nth(0).locator('[data-ratio]')).toHaveText('יחס שנאי 40');
    await expect(rows.nth(0).locator('[data-face]')).toHaveText(['על המונה: 1,000.00', 'על המונה: 1,456.01']);
    await expect(rows.nth(0)).toContainText('40,000.00');
    await expect(rows.nth(0)).toContainText('58,240.50'); // 456.01 on the meter, times 40: what is billed
    await expect(rows.nth(1).locator('[data-face]')).toHaveCount(1); // the ratio was corrected inside the period
    await openBilling(page, `${EL}/bills/b101`);
    await screen(page, 'bill');
    await expect(page.locator('[data-elec-paper] tr[data-meter]').first()).toBeVisible();
    await expect(page.locator('[data-elec-paper] [data-face], [data-elec-paper] [data-ratio]')).toHaveCount(0);
  });
});

test.describe('the place of a water meter', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'one project; the sizes are set here'));
  const place = (unit: string | null, kind: string | null = 'office') => ({ floor_id: 'p2', floor_name: 'קומה 2', building_id: 'b', building_name: 'מגדל', unit_id: unit && `u${unit}`, unit_label: unit, unit_kind: unit ? kind : null });

  test('the card, the list, the tree, the search, the usage and the alerts say the place, as electricity does', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await installWaterMock(page, { places: { w2: place('14'), w5: place(null) } });
    const ready = (what: string) => page.locator(`[data-water="${what}"][data-state="ready"]`).waitFor(); // the first page of the module is slow on a busy machine
    await page.goto(waterUrl('/infra/water/meters'));
    await ready('meters');
    const row = (id: string) => page.locator(`water-meters-page [data-meter="${id}"]:visible`).first();
    await expect(row('w2')).toContainText('משרד 14');
    await expect(row('w2')).toContainText('קומה 2');
    await expect(row('w5')).toContainText('משותף');
    await expect(row('w3')).toContainText('משרדים צפון'); // no place: the area of its device, as before
    await page.goto(waterUrl('/infra/water/meters?meter=w2'));
    await expect(page.locator('water-meter-card [data-meter-spot]')).toHaveText('משרד 14 · קומה 2');
    await expect(page.locator('water-meter-card [data-meter-area]')).toHaveText('מטבח מסעדה');
    await page.goto(waterUrl('/infra/water/meters?meter=w3'));
    await expect(page.locator('water-meter-card [data-meter-spot]')).toHaveText('משרדים צפון · קומה 1');
    await expect(page.locator('water-meter-card [data-meter-area]')).toHaveCount(0);
    await page.goto(waterUrl('/infra/water/usage'));
    await ready('usage');
    await expect(page.locator('[data-water="usage"][data-state="ready"]')).toContainText('משרד 14');
    await page.goto(waterUrl('/infra/water/alerts'));
    await ready('alerts');
    await expect(page.locator('[data-water="alerts"][data-state="ready"]')).toContainText('משרד 14');
  });
});
