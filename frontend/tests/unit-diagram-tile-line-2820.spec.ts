/**
 * METERS-TILE-UNIT-LINE-2820: the load of a tile in the whole tree of meters stays on one line in larger letters: "kW" is beside the number, or is not shown.
 * On the build of the product, as the gate serves it, against the mock server: twelve invented meters, and the loads below for those that report.
 * `@unit-page-spec`: with the unit config it runs as a page spec (SW_UNIT_PAGES=1).
 */
import { expect, test, type Page } from '@playwright/test';
import type * as Wire from '../src/api/generated/wire-consumption';
import { fixtureMeters } from '../src/electricity/fixtures';
import { demoControl, demoControlBuilding } from '../src/electricity/control-mock';
import { showLoad } from '../src/meter-control/model';
import { installElectricityMock, PERMS, url } from './electricity-mocks';

test.setTimeout(120_000);

/** Kilowatts. m1 feeds all the others; m8 does not report and m10 is paused. */
const LOADS: Record<string, number> = { m1: 12_600, m2: 12_345, m3: 123.4, m4: 4.2, m5: 0.35, m6: 7.7, m7: 88.8, m9: 3.3, m11: 11, m12: 2 };

/** The answers of the server to the page of meter control, over the mock of the other electricity pages (which says that it has no such page). */
async function open(page: Page, more = ''): Promise<void> {
  const now = Date.now();
  const read_at = new Date(now).toISOString();
  const measured: Wire.MeasurementList = {
    connected: true, fresh_for_seconds: 1200, not_reporting_after_seconds: 3600,
    items: fixtureMeters().map((m) => ({
      meter_id: m.id, name: m.name, status: m.status === 'paused' ? 'paused' : 'active', state: m.status === 'stale' ? 'not_reporting' : m.status, main: m.id === 'm1', place: null,
      link: { state: 'ok', power_read_at: read_at, detail_read_at: read_at }, not_reporting_after_seconds: 3600,
      values: LOADS[m.id] === undefined ? [] : [{ key: 'power', slot: null, value: LOADS[m.id] ?? null, unit: 'kW', state: 'ok', reason: null, read_at, last_value: LOADS[m.id] ?? null }],
    })),
  };
  const lines: Wire.PowerLines = { start: 0, step_seconds: 900, unit: 'kW', reason: 'no_history', items: [] };
  demoControlBuilding({
    now: () => now, measured: () => measured, lines: () => lines, since: () => null, facts: () => ({ model: null, address: null, yesterday_kwh: null }),
    history: (a) => ({ key: a.key, unit: null, start: 0, end: 0, step_seconds: 900, kept_from: null, items: [] }),
    tree: Object.fromEntries(fixtureMeters().map((m) => [m.id, m.id === 'm1' ? null : 'm1'])),
  });
  const control = await demoControl().control('');
  await installElectricityMock(page, { perms: PERMS.bills });
  await page.route(/\/api\/v1\/energy\/measurements/, (r) => r.fulfill({ json: measured }));
  await page.route(/\/api\/v1\/energy\/control(\?|$)/, (r) => r.fulfill({ json: control }));
  await page.route(/\/api\/v1\/energy\/control\/lines/, (r) => r.fulfill({ json: lines }));
  await page.goto(url(`/infra/electricity/control?view=diagram${more}`));
  await page.locator('elec-control-page[data-mc-ready]').first().waitFor({ timeout: 60_000 });
}

test('the loads the server answered are on the diagram', async ({ page }) => {
  const phone = (page.viewportSize()?.width ?? 0) < 700;
  await open(page, phone ? '&open=m1' : '');
  const leaves = page.locator('elec-control-page [data-leaf]:has(b.num)');
  await expect(leaves.first()).toBeVisible();
  await expect(page.locator('elec-control-page [data-board="m1"] b.num').first()).toContainText(showLoad(LOADS.m1 ?? null));
  const seen = await leaves.evaluateAll((all) => all.map((e) => [(e as HTMLElement).dataset.leaf ?? '', e.querySelector('b.num')?.textContent?.replace('kW', '').trim() ?? '']));
  expect(seen).toEqual(seen.map(([id]) => [id, showLoad(LOADS[id ?? ''] ?? null)]));
  // a phone shows a part of a long list, and says how many more there are
  if (phone) expect(seen.length).toBeGreaterThan(2);
  else expect(seen.map(([id]) => id).sort()).toEqual(Object.keys(LOADS).filter((id) => id !== 'm1').sort());
});

test('a load of a tile is whole on one line at every width, in ordinary and in larger letters', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await expect(page.locator('mc-whole a.lf b.num').first()).toBeVisible();
  const seen = await page.locator('mc-whole').evaluate((host) => {
    const from = [...host.shadowRoot!.querySelectorAll<HTMLElement>('a.lf')].find((e) => e.querySelector('b.num:not(.zero)'))!;
    const tile = from.cloneNode(true) as HTMLElement;
    tile.style.cssText = 'position:fixed;inset-block-start:0;inset-inline-start:0;block-size:48px';
    const b = tile.querySelector<HTMLElement>('b.num')!;
    from.parentElement!.append(tile);
    const bad: string[] = [];
    let beside = 0, away = 0;
    for (const size of [14, 17]) {
      tile.style.setProperty('--sw-fs-sm', `${size}px`);
      for (const load of ['4.2', '123.4', '12,345']) {
        b.innerHTML = `${load} <span class="u">kW</span>`;
        for (let px = 84; px <= 160; px += 2) {
          tile.style.inlineSize = `${px}px`;
          const rect = (n: Node) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
          const box = b.getBoundingClientRect(), all = tile.getBoundingClientRect(), number = rect(b.firstChild!), unit = rect(b.querySelector('.u')!);
          const where = `${load} at ${px}px, letters of ${size}px`;
          if (box.height > size * 1.5) bad.push(`${where}: two lines`);
          if (number.left < all.left || number.right > all.right || number.top < box.top - 1 || number.bottom > box.bottom + 1.5) bad.push(`${where}: the number is cut`);
          if (unit.top >= box.bottom - 1) away += 1;
          else if (unit.bottom > box.bottom + 1.5 || unit.left < all.left || unit.right > all.right) bad.push(`${where}: a part of the unit is seen`);
          else beside += 1;
        }
      }
    }
    tile.remove();
    return { bad, beside, away };
  });
  expect(seen.bad).toEqual([]);
  expect(seen.beside, 'the unit is there when there is room').toBeGreaterThan(150);
  expect(seen.away, 'there is a width where the unit does not fit').toBeGreaterThan(0);
});
