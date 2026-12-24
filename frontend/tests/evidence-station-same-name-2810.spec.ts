import { test, expect, type Page, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settlePage } from './pixel-settle';
import { installBlocksMock, newBlocksMock, openSetup } from './wxunblk-mocks';
import { installStationsMock, newMock, openStations, STATIONS } from './wiskey-stations-mocks';

// STATION-SAME-NAME-2810 - against MOCKED backends (invented stations; nothing physical). The server adds the building to two stations of one
// name (backend/tests/test_station_same_name_2810.py); here: the building is read whole on the stations screen, and Settings asks for a new
// name where the building does not help. Pictures (SW_SHOTS=<folder>): <name>-<stage>-<size>.png.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-station-same-name-2810.spec.ts
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SW_SHOTS ? path.resolve(HERE, process.env.SW_SHOTS) : '';
const STAGE = process.env.SW_STAGE || 'after';

async function shot(page: Page, info: TestInfo, name: string, target?: string) {
  if (!OUT) return;
  fs.mkdirSync(OUT, { recursive: true });
  await settlePage(page);
  const file = { path: path.join(OUT, `${name}-${STAGE}-${info.project.name}.png`) };
  await (target ? page.locator(target).first().screenshot(file) : page.screenshot(file));
}

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const LONG = 'הכניסה הראשית מכיוון החניון התחתון';
for (const view of ['tiles', 'list'] as const) {
  test(`stations, ${view}: the building of a long name is not cut`, async ({ page }, info) => {
    const names = [`${LONG} (בניין הדקל)`, `${LONG} (בניין האלון)`];
    await installStationsMock(page, newMock({ stations: STATIONS.map((s, i) => (i < 2 ? { ...s, name: names[i], call_state: 'idle' } : s)) }));
    await page.addInitScript((v) => { try { localStorage.setItem('sw.wiskey.stations.view', v); } catch { /* no storage */ } }, view === 'list' ? 'list' : 'cards');
    await openStations(page);
    const shown = page.locator('wiskey-stations [data-wk-station] .name, wiskey-stations [data-wk-station] .rowtext .t b').filter({ hasText: LONG });
    await expect(shown.first()).toBeVisible({ timeout: 30_000 });
    await expect(shown).toHaveCount(2);
    await shot(page, info, `station-${view}`);
    // half a line and more below the box is a line that is cut (a tight line lets the letters reach a few pixels past it)
    const cut = (e: Element) => [e.scrollWidth - e.clientWidth, (e.scrollHeight - e.clientHeight) / parseFloat(getComputedStyle(e).fontSize)];
    for (const el of await shown.all()) {
      const [x, lines] = await el.evaluate(cut);
      expect(x, 'across').toBeLessThanOrEqual(1);
      expect(lines, 'below').toBeLessThan(0.5);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

const relay = [{ physical_index: 1, name: null }];
const st = (id: string, name: string, same_name: boolean, building_id: string | null) =>
  ({ id, name, same_name, online: true, relays: relay, placement: building_id ? { site_id: 's1', building_id } : null });
const CARD = 'sw-door-setup [data-door-placement-card]';

async function placement(page: Page, stations: ReturnType<typeof st>[]) {
  await installBlocksMock(page, newBlocksMock());
  await page.route('**/api/v1/intercom/door-map', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
    state: 'ready', has_copy: true, stations, locks: [], sites: [{ id: 's1', name: 'מתחם הגן' }],
    buildings: [{ id: 'b1', site_id: 's1', name: 'בניין הדקל' }, { id: 'b2', site_id: 's1', name: 'בניין האלון' }] }) }));
  await openSetup(page);
  await expect(page.locator(CARD)).toBeVisible({ timeout: 30_000 });
}

test('settings: a name that the building does not tell apart asks for another one', async ({ page }, info) => {
  await placement(page, [st('a', 'כניסה ראשית (בניין הדקל)', true, 'b1'), st('b', 'כניסה ראשית (בניין הדקל)', true, 'b1'), st('c', 'חניון', true, null), st('d', 'חניון', true, null)]);
  await page.locator(CARD).scrollIntoViewIfNeeded();
  await shot(page, info, 'settings-same-name', CARD);
  const lines = page.locator(`${CARD} [data-door-same-name]`);
  await expect(lines).toHaveText([/כניסה ראשית \(בניין הדקל\).*שנו ב־WisKey את השם/, /חניון.*שייכו כל אחת למבנה שלה/]);
  const box = (await page.locator(CARD).boundingBox())!;
  for (const l of await lines.all()) {
    const b = (await l.boundingBox())!;
    expect(b.x >= box.x && b.x + b.width <= box.x + box.width + 1).toBe(true);
  }
});

test('settings: names that differ ask for nothing', async ({ page }, info) => {
  await placement(page, [st('a', 'כניסה ראשית (בניין הדקל)', false, 'b1'), st('b', 'כניסה ראשית (בניין האלון)', false, 'b2')]);
  await expect(page.locator(`${CARD} [data-door-placement]`)).toHaveCount(2);
  await expect(page.locator(`${CARD} [data-door-same-name]`)).toHaveCount(0);
  await page.locator(CARD).scrollIntoViewIfNeeded();
  await shot(page, info, 'settings-building-added', CARD);
});
