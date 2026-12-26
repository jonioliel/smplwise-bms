import { expect, test, type Page } from '@playwright/test';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// METERS-TABLE-FIT-2820: the table of the water meters is not wider than its card. Its names stood in one line of any length, so one long name made the
// whole table scroll sideways. The built app over the invented meters of wkwater-mocks; here with long names, a long place and the longest state.
const WIDTHS = [900, 960, 1024, 1099, 1100, 1180, 1280, 1366, 1440];
const NAME = 'מונה מים קרים ראשי של המרתף התחתון, ליד חדר המשאבות והמאגר הצפוני של הבניין';
const PLACE = 'חדר המשאבות והמאגר הצפוני של המרתף התחתון בבניין הראשי';

async function open(page: Page, lang: 'he' | 'en', long: boolean) {
  await installWaterMock(page);
  if (lang === 'en') await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
  await page.addInitScript((l) => { if (location.protocol.startsWith('http')) localStorage.setItem('sw.ui.lang', l); }, lang);
  if (long) {
    // the same answer of the server, read inside the page, with long words in it
    await page.addInitScript(({ name, place }) => {
      const real = window.fetch;
      window.fetch = async (...a) => {
        const r = await real(...a);
        const url = String(a[0] instanceof Request ? a[0].url : a[0]);
        if (!/\/api\/v1\/infra\/water\/meters(\?|$)/.test(url) || !r.ok) return r;
        const body = await r.json() as { items: Record<string, unknown>[] };
        body.items = body.items.map((m, i) => ({ ...m, display_name: `${name} ${i + 1}`, area_name: place, place: null, ...(i ? {} : { state: 'not_reporting' }) }));
        return new Response(JSON.stringify(body), { status: r.status, headers: { 'content-type': 'application/json' } });
      };
    }, { name: NAME, place: PLACE });
  }
  await page.goto(waterUrl('/infra/water/meters'));
  await expect(page.locator('[data-water="meters"][data-state="ready"]').first()).toBeVisible({ timeout: 60_000 });
}

for (const lang of ['he', 'en'] as const) for (const long of [false, true]) {
  test(`the water meters table fits its card at every width, ${lang}, ${long ? 'the longest names' : 'usual names'}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the widths are set here');
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1024, height: 768 });
    await open(page, lang, long);
    const table = page.locator('sw-table[data-meters-table]');
    await expect(table.locator('tbody tr[data-meter]').first()).toBeAttached();
    if (long) await expect(table.locator('tbody tr[data-meter]').first()).toContainText(NAME);
    const wide: string[] = [];
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 768 });
      const got = await table.evaluate(async (el) => {
        const look = () => ({ over: el.scrollWidth - el.clientWidth, name: Math.round(el.shadowRoot!.querySelector('tbody tr[data-meter] td')!.getBoundingClientRect().width) });
        let last = '', same = 0;
        for (let i = 0; i < 120 && same < 6; i++) { // until the page is at rest at the new width
          await new Promise((ok) => requestAnimationFrame(ok));
          const now = JSON.stringify(look());
          same = now === last ? same + 1 : 0;
          last = now;
        }
        return look();
      });
      info.annotations.push({ type: String(width), description: JSON.stringify(got) });
      if (process.env.SW_FIT_OUT) await page.screenshot({ path: `${process.env.SW_FIT_OUT}/water-${lang}${long ? '-worst' : ''}-${width}.png` });
      if (got.over > 1) wide.push(`${width}: ${got.over} px too wide`);
      if (got.name < 100) wide.push(`${width}: ${got.name} px are left for the name`);
    }
    expect(wide).toEqual([]);
  });
}
