import { expect, test, type Page } from '@playwright/test';
import { ORIGIN, serveApp } from './helpers/whole-app';
import { mockP3 } from './home-v3p3-mocks';
import { billWords } from '../src/home/home-p3-logic';

// BILL-YEAR-2870 (docs/changes/BILL-YEAR-2870.md, owner answer 40b): in the electricity bill of the home app the days of a period and the day to pay by always carry
// their year. On a narrow phone the longer line takes a second one: nothing of it is cut, and the sum and the button beside it stay in their place.
//   npx playwright test -c playwright.unit.config.ts tests/unit-home-bill-year-2870.spec.ts --workers=1
//   SW_SHOTS=<folder> also keeps the pictures
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

test('the day to pay by has its year, this year too', () => {
  expect(billWords({ state: 'issued', due_date: '2026-12-28' })).toEqual(['לתשלום עד 28.12.2026', 'warn']);
  expect(billWords({ state: 'issued', due_date: '2027-01-05' })).toEqual(['לתשלום עד 5.1.2027', 'warn']);
  expect(billWords({ state: 'issued', due_date: null })).toEqual(['לתשלום', 'warn']);
});

const bill = (from: string, to: string, n: number, total: string, due: string | null) => ({ from, to, end_exclusive: '', state: 'billed', bill: { id: `b${n}`, total, state: due ? 'issued' : 'paid', due_date: due, number: `N${n}` } });

async function open(page: Page, lang: 'he' | 'en') {
  await serveApp(page, '2027-01-05T08:00:00Z');
  await mockP3(page);
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  if (lang === 'en') {
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    await page.route('**/api/v1/me/prefs', (r) => r.fulfill(json({ prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null })));
  }
  await page.route('**/api/v1/energy/accounts/*/status', (r) => r.fulfill(json({ period: { from: '2026-12-15', to: '2027-01-14' }, kwh_so_far: 210, meters: [], notes: [], amount_so_far: '214.6' })));
  // oldest first, as the server sends them
  await page.route('**/api/v1/energy/accounts/*/periods?**', (r) => r.fulfill(json({ periods: [bill('2026-10-01', '2026-10-31', 1, '412.6', null), bill('2026-11-15', '2026-12-14', 2, '12345.6', '2026-12-28'), { from: '2026-12-15', to: '2027-01-14', end_exclusive: '', state: 'open', bill: null }] })));
  await page.goto(`${ORIGIN}/#/home/bills`);
  await expect(page.locator('sw-home [data-p3-sofar]')).toContainText('215', { timeout: 45_000 });
}

for (const [width, height] of [[320, 568], [320, 640], [360, 740], [390, 844], [768, 1024], [1440, 900]] as const)
  for (const lang of ['he', 'en'] as const)
    test.describe(`${width}x${height} ${lang}`, () => {
      test.use({ viewport: { width, height } });
      test('the whole line fits', async ({ page }) => {
        test.skip(['tablet', 'mobile'].includes(test.info().project.name), 'its own sizes');
        await open(page, lang);
        const rows = page.locator('sw-home .blr');
        await expect(rows.locator('b.clamp1')).toHaveText(['15.11.2026 - 14.12.2026', lang === 'he' ? 'אוקטובר 2026' : 'October 2026']);
        await expect(rows.first().locator('.dst')).toHaveText(lang === 'he' ? 'לתשלום עד 28.12.2026' : / by 28\.12\.2026$/); // the state itself is a text of the module: here, in parts, it is read before the English is in
        await expect(page.locator('sw-home #main')).toContainText('15.12.2026 - 14.1.2027');
        if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/40-bills-${width}x${height}-${lang}.png` });
        const cut = await page.locator('sw-home').evaluate((home) => {
          const all = [...home.shadowRoot!.querySelectorAll<HTMLElement>('.blr .clamp1, .hs-head .sub')];
          return all.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.textContent!.trim());
        });
        expect(cut, 'nothing is cut').toEqual([]);
        const parts = await rows.evaluateAll((all) => all.map((row) => {
          const box = row.getBoundingClientRect();
          const pane = row.closest('.pane')!.getBoundingClientRect();
          const kids = [...row.querySelectorAll(':scope > :not(.at), .at > *')].map((k) => k.getBoundingClientRect());
          const apart = kids.every((k, i) => kids.every((o, j) => i === j || k.right <= o.left + 1 || k.left >= o.right - 1 || k.bottom <= o.top + 1 || k.top >= o.bottom - 1));
          return { apart, inside: kids.every((k) => k.left >= pane.left - 1 && k.right <= pane.right + 1 && k.top >= box.top - 1 && k.bottom <= box.bottom + 1), below: box.bottom <= pane.bottom + 1 };
        }));
        expect(parts).toEqual([{ apart: true, inside: true, below: true }, { apart: true, inside: true, below: true }]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page does not scroll to the side').toBe(true);
      });
    });
