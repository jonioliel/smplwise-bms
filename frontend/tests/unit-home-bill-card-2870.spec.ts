import { expect, test, type Page } from '@playwright/test';
import { ORIGIN, serveApp } from './helpers/whole-app';
import { mockP3 } from './home-v3p3-mocks';

// BILL-CARD-LOW-2870: on a low phone the card of the running period was cut at both ends, and at 320x568 the sum itself was not seen. The whole card is seen.
//   npx playwright test -c playwright.unit.config.ts tests/unit-home-bill-card-2870.spec.ts --workers=1
//   SW_SHOTS=<folder> also keeps the pictures
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const bill = (from: string, to: string, n: number, total: string, due: string | null) => ({ from, to, end_exclusive: '', state: 'billed', bill: { id: `b${n}`, total, state: due ? 'issued' : 'paid', due_date: due, number: `N${n}` } });

async function open(page: Page, lang: 'he' | 'en', sum: string) {
  await serveApp(page, '2027-01-05T08:00:00Z');
  await mockP3(page);
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  if (lang === 'en') {
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    await page.route('**/api/v1/me/prefs', (r) => r.fulfill(json({ prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null })));
  }
  await page.route('**/api/v1/energy/accounts/*/status', (r) => r.fulfill(json({ period: { from: '2026-12-15', to: '2027-01-14' }, kwh_so_far: 210, meters: [], notes: [], amount_so_far: sum })));
  await page.route('**/api/v1/energy/accounts/*/periods?**', (r) => r.fulfill(json({ periods: [bill('2026-10-01', '2026-10-31', 1, '412.6', null), bill('2026-11-15', '2026-12-14', 2, '12345.6', '2026-12-28'), { from: '2026-12-15', to: '2027-01-14', end_exclusive: '', state: 'open', bill: null }] })));
  await page.goto(`${ORIGIN}/#/home/bills`);
  await expect(page.locator('sw-home [data-p3-sofar]')).toContainText(/\d/, { timeout: 45_000 });
}

for (const [width, height] of [[320, 568], [320, 640], [375, 667], [360, 740], [390, 844]] as const)
  for (const [lang, sum] of [['he', '214.6'], ['he', '12345.6'], ['en', '12345.6']] as const)
    test.describe(`${width}x${height} ${lang} ${sum}`, () => {
      test.use({ viewport: { width, height } });
      test('the whole card of the running period is seen', async ({ page }) => {
        test.skip(['tablet', 'mobile'].includes(test.info().project.name), 'its own sizes');
        await open(page, lang, sum);
        if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/bill-card-${width}x${height}-${lang}-${sum}.png` });
        const seen = await page.locator('sw-home .bill-now').evaluate((card) => {
          const c = card.getBoundingClientRect();
          const parts = [...card.querySelectorAll<HTMLElement>(':scope > :not(.bill-fc), .bill-fc > *')].filter((e) => e.getClientRects().length);
          const box = parts.map((e) => e.getBoundingClientRect());
          return {
            parts: parts.length,
            out: parts.filter((_, i) => box[i].top < c.top || box[i].bottom > c.bottom || box[i].left < c.left || box[i].right > c.right).map((e) => e.textContent!.trim()),
            wide: parts.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent!.trim()),
            apart: box.every((k, i) => box.every((o, j) => i === j || k.right <= o.left + 1 || k.left >= o.right - 1 || k.bottom <= o.top + 1 || k.top >= o.bottom - 1)),
          };
        });
        expect(seen).toEqual({ parts: 8, out: [], wide: [], apart: true });
        const last = page.locator('sw-home .bill-now .bill-open'); // stays on every phone, on the lowest as its icon
        await expect(last).toHaveAccessibleName(lang === 'he' ? 'הצג חשבון אחרון' : /bill/i);
        const at = (await last.boundingBox())!;
        expect(Math.min(at.width, at.height)).toBeGreaterThanOrEqual(44);
        await expect(page.locator('sw-home .blr .bill-open').first()).toBeInViewport({ ratio: 1 });
      });
    });
