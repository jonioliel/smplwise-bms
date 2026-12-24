import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { installElectricityMock, PERMS, url } from './electricity-mocks';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// METER-GAP-CAUGHT-UP-2820: the consumption chart of a meter says which days are split by time, because the meter was silent and then brought everything
// it had measured; and of a meter that is still silent, that the sum is not final. Against the mock server: an invented building. SW_SHOTS keeps pictures.

const MEDIA = {
  electricity: { ok: 'm3', silent: 'm8', card: 'elec-meter-card', at: (id: string) => url(`/infra/electricity/meters?meter=${id}`), one: 'kwh' },
  water: { ok: 'w2', silent: 'w4', card: 'water-meter-card', at: (id: string) => waterUrl(`/infra/water/meters?meter=${id}`), one: 'litres' },
} as const;
type Medium = keyof typeof MEDIA;
const DAY = 86_400_000;
const SAID = {
  he: { one: /המונה לא דיווח מ־05\.10\.2026 עד 08\.10\.2026\..*מחולקת ביניהם לפי הזמן\.$/, two: /הייתה עוד הפסקה אחת כזאת\.$/, open: /המונה לא מדווח מאז .*הסכום עוד לא סופי\.$/, mark: 'מחושב לפי הזמן' },
  en: { one: /did not report from 05\.10\.2026 to 08\.10\.2026\..*by time\.$/, two: /one more gap like this\.$/, open: /has not reported since .*not final yet\.$/, mark: 'split by time' },
};

/** Thirty days, October 1st to 30th, and the gaps among them. */
async function install(page: Page, medium: Medium, gaps: [string, string][]): Promise<void> {
  if (medium === 'water') await installWaterMock(page);
  else await installElectricityMock(page, { perms: PERMS.bills });
  const items = Array.from({ length: 30 }, (_x, i) => {
    const start = Date.parse('2026-09-30T21:00:00Z') + i * DAY;
    return { start: new Date(start).toISOString(), end: new Date(start + DAY).toISOString(), date: `2026-10-${String(i + 1).padStart(2, '0')}`, [MEDIA[medium].one]: 240 + i, coverage: 'full' };
  });
  await page.route(/\/meters\/[^/]+\/series/, (r) => r.fulfill({ json: { items, by_time: gaps.map(([first_day, last_day]) => ({ first_day, last_day })) } }));
}
async function open(page: Page, medium: Medium, id: string): Promise<void> {
  const { card, at } = MEDIA[medium];
  await page.goto('about:blank');
  await page.goto(at(id));
  await page.locator(`${card} [data-meter-card="${id}"]`).waitFor({ state: 'attached' });
  await page.locator(`${card} sw-segmented [data-range="days"]`).first().click();
  await expect(page.locator(`${card} [data-chart]`)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one project, its own sizes');
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const medium of ['electricity', 'water'] as const) {
  const { ok, silent, card } = MEDIA[medium];
  for (const lang of ['he', 'en'] as const) {
    for (const [size, width, height] of [['desktop', 1440, 900], ['upright', 768, 1024], ['phone', 390, 844]] as const) {
      test(`${medium}, ${lang}, ${size}: the days of a gap that was caught up are explained, and a silent meter has no final sum`, async ({ page }) => {
        const said = SAID[lang];
        const note = page.locator(`${card} [data-meter-gap]`);
        await page.setViewportSize({ width, height });
        await page.addInitScript((l) => {
          if (location.protocol.startsWith('http')) localStorage.setItem('sw.ui.lang', l);
        }, lang);
        const shot = async (name: string) => {
          if (!process.env.SW_SHOTS) return;
          mkdirSync(process.env.SW_SHOTS, { recursive: true });
          await note.scrollIntoViewIfNeeded();
          await page.waitForTimeout(400);
          await page.screenshot({ path: path.join(process.env.SW_SHOTS, `${medium}-${name}-${size}-${lang}.png`) });
        };
        await install(page, medium, [['2026-10-05', '2026-10-08']]);
        await open(page, medium, ok);
        await expect(note).toHaveText(said.one);
        await expect(note).toHaveAttribute('data-meter-gap', 'closed');
        const marked = await page.locator(`${card} [data-chart] title`).evaluateAll((all, mark) => all.map((t) => t.textContent ?? '').filter((t) => t.includes(mark)), said.mark);
        expect(marked.map((t) => t.split(':')[0]), 'the bars of these days say it too').toEqual(['5', '6', '7', '8']);
        expect(await note.evaluate((e) => e.scrollWidth - e.clientWidth), 'nothing sticks out').toBeLessThanOrEqual(0);
        await shot('caught-up');

        await open(page, medium, silent);
        await expect(note).toHaveText(said.open);
        await expect(note).toHaveAttribute('data-meter-gap', 'open');
        await shot('silent');
      });
    }
  }

  test(`${medium}: two gaps are counted, and an ordinary month has no line`, async ({ page }) => {
    const note = page.locator(`${card} [data-meter-gap]`);
    await install(page, medium, [['2026-10-01', '2026-10-03'], ['2026-10-05', '2026-10-08']]);
    await open(page, medium, ok);
    await expect(note).toHaveText(SAID.he.two);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, medium, []);
    await open(page, medium, ok);
    await expect(note).toHaveCount(0);
  });
}

// the page of a meter in meter control: the chart and the line fit in their pane, and nothing scrolls
for (const [size, width, height] of [['desktop', 1440, 900], ['low', 1024, 768], ['upright', 768, 1024], ['phone', 390, 844]] as const) {
  test(`the page of a meter, ${size}: the line stands under the chart and nothing scrolls`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await install(page, 'electricity', [['2026-10-01', '2026-10-03'], ['2026-10-05', '2026-10-08']]);
    await page.goto(url(`/infra/electricity/control?meter=${MEDIA.electricity.ok}&part=use`));
    const pane = page.locator('elec-meter-page [data-meter-use]');
    await pane.locator('sw-segmented [data-range="days"]').first().click();
    const note = pane.locator('[data-meter-gap]');
    await expect(note).toHaveText(SAID.he.two);
    if (process.env.SW_SHOTS) {
      mkdirSync(process.env.SW_SHOTS, { recursive: true });
      await page.screenshot({ path: path.join(process.env.SW_SHOTS, `page-${size}-he.png`) });
    }
    const over = await pane.evaluate((e) => ({ x: e.scrollWidth - e.clientWidth, y: e.scrollHeight - e.clientHeight, page: document.documentElement.scrollWidth - innerWidth }));
    expect(over.x).toBeLessThanOrEqual(1);
    expect(over.y).toBeLessThanOrEqual(1);
    expect(over.page).toBeLessThanOrEqual(0);
    const [a, b] = [await note.boundingBox(), await pane.boundingBox()];
    expect(a!.y + a!.height, 'the line is inside the pane').toBeLessThanOrEqual(b!.y + b!.height + 1);
  });
}
