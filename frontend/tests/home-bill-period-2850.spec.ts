import { expect, test, type Page } from '@playwright/test';
import { mockP3 } from './home-v3p3-mocks';

// HOME-BILL-PERIOD-2850: the electricity bill of the home app, with periods that are not a whole month: in its heading and in the list of the previous bills.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/home-bill-period-2850.spec.ts --workers=1
test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const home = (page: Page) => page.locator('sw-home');
const billed = (from: string, to: string, n: number) => ({ from, to, end_exclusive: '', state: 'billed', bill: { id: `b${n}`, total: String(100 + n), state: 'paid', due_date: null, number: `N${n}` } });

/** The bill screen on 20 November 2026: `now` is the period that is open, `list` the bills, oldest first as the server sends them. */
async function open(page: Page, lang: 'he' | 'en', now: [string, string], list: ReturnType<typeof billed>[]) {
  await page.clock.setFixedTime(new Date('2026-11-20T10:00:00+02:00'));
  await mockP3(page);
  if (lang === 'en') {
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank */ } });
    await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }) }));
  }
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  const [from, to] = now;
  await page.route('**/api/v1/energy/accounts/*/status', (r) => r.fulfill(json({ period: { from, to }, kwh_so_far: 210, meters: [], notes: [], amount_so_far: '214.6' })));
  await page.route('**/api/v1/energy/accounts/*/periods?**', (r) => r.fulfill(json({ periods: [...list, { from, to, end_exclusive: '', state: 'open', bill: null }] })));
  await page.goto('/#/home/bills');
  await expect(home(page).locator('[data-p3-sofar]')).toContainText('215', { timeout: 30_000 });
}

for (const [lang, october] of [['he', 'אוקטובר 2026'], ['en', 'October 2026']] as const) {
  test(`${lang}: half a month is said by its days, and a whole one by its name`, async ({ page }) => {
    await open(page, lang, ['2026-11-01', '2026-11-25'], [billed('2026-10-01', '2026-10-31', 1), billed('2026-11-01', '2026-11-15', 2)]);
    const names = home(page).locator('.blr b.clamp1');
    await expect(names).toHaveText(['1.11.2026 - 15.11.2026', october]);
    await expect(home(page).locator('#main')).toContainText('1.11.2026 - 25.11.2026');
    for (const name of await names.all()) expect(await name.evaluate((e) => Math.max(e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight - 1)), 'nothing of it is cut, not at the side and not below').toBeLessThanOrEqual(1);
    // read in the direction of the page, as in the heading: the first day comes first, and the line begins where the one under it does
    const at = await names.evaluateAll((all) => all.map((e) => {
      const text = [...e.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())!;
      const spot = (from: number, to: number) => { const r = document.createRange(); r.setStart(text, from); r.setEnd(text, to); return r.getBoundingClientRect(); };
      const whole = text.textContent!;
      const last = whole.lastIndexOf(' ') + 1;
      return { left: spot(0, whole.length).left, right: spot(0, whole.length).right, first: spot(0, 4).left, last: spot(last, whole.length).left, under: spot(last, whole.length).top - spot(0, 4).top };
    }));
    const [part, month] = at as [(typeof at)[number], (typeof at)[number]];
    expect(Math.abs(lang === 'he' ? part.right - month.right : part.left - month.left), 'both begin at the same place').toBeLessThanOrEqual(2);
    // BILL-YEAR-2870: with the year in both dates a narrow list writes them on two lines, and then the last day stands under the first
    expect(part.under > 10 || (lang === 'he' ? part.first > part.last : part.first < part.last), 'the first day comes first').toBe(true);
    const out = process.env.SW_BILLS_OUT;
    if (out) await page.screenshot({ path: `${out}/home-period-${lang}-${test.info().project.name}.png` });
  });
}
