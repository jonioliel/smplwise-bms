import { expect, test, type Page } from '@playwright/test';
import { ORIGIN, serveApp } from './helpers/whole-app';
import { NOW, installShiftArea, type AreaOpts } from './shift-area-mocks';

// SCREEN-FIXES-2880: "now on shift" always shows a person. In a low window the cards under the list become short, or go, before it; nothing scrolls and nothing is cut.
//   npx playwright test -c playwright.unit.config.ts tests/unit-shift-now-low-2880.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

/** What the column of the list shows, after ten frames without a change: how many people are whole, and what of its cards or of the page is cut or over another. */
async function column(page: Page) {
  let now = { people: 0, cut: ['not measured'] };
  await expect.poll(async () => {
    const read = () => page.locator('[data-fit="mates"]').evaluate((box) => {
      const r = box.getBoundingClientRect(), col = box.closest('.col')!, end = col.getBoundingClientRect().bottom + 1;
      const cards = [...col.children].map((c) => ({ name: c.querySelector('h2')?.textContent?.trim() ?? c.tagName, b: c.getBoundingClientRect(), over: c.scrollHeight > c.clientHeight + 1 }));
      return {
        people: [...box.children].filter((x) => x.getBoundingClientRect().bottom <= r.bottom + 1).length,
        cut: cards.filter((c, i) => c.over || c.b.bottom > end || (i > 0 && c.b.top < cards[i - 1]!.b.bottom - 1)).map((c) => c.name),
      };
    });
    const was = JSON.stringify(await read());
    await page.evaluate(async () => { for (let i = 0; i < 10; i++) await new Promise((done) => requestAnimationFrame(done)); });
    now = await read();
    return was === JSON.stringify(now);
  }, { message: 'the screen stands still' }).toBe(true);
  return now;
}
async function open(page: Page, width: number, height: number, o: AreaOpts) {
  await page.setViewportSize({ width, height });
  await serveApp(page, NOW);
  await installShiftArea(page, o);
  await page.goto(`${ORIGIN}/?scheme=light#/shift/now`);
  await expect(page.locator('[data-fit="mates"]')).toBeAttached({ timeout: 45_000 });
}

const CASES: readonly (readonly [string, AreaOpts])[] = [
  ['47 people, a handover that was read', { worst: true }],
  ['47 people, a handover that waits for the reader', { worst: true, due: true }],
  ['a few people and the handovers of the team', { as: 'operator' }],
];
for (const [name, o] of CASES)
  for (const [width, height] of [[1440, 560], [1280, 600], [1024, 600]] as const)
    test(`${name}, ${width}x${height}: somebody is seen, and nothing is cut`, async ({ page }) => {
      await open(page, width, height, o);
      if (o.as !== 'operator') await expect(page.locator('[data-strip], .strip').first()).toBeVisible();
      const now = await column(page);
      expect(now.people).toBeGreaterThan(0);
      expect(now.cut).toEqual([]);
      if (o.due) await expect(page.locator('[data-shift-ack]'), 'it can still be acknowledged here').toBeInViewport({ ratio: 1 });
    });

for (const [people, o] of [['nobody is missing', {}], ['workers are missing', { worst: true }]] as const)
  test(`no room for the handover that waits for this reader (${people}): a sign leads to where it is acknowledged`, async ({ page }) => {
    await open(page, 1440, 480, { due: true, ...o });
    const now = await column(page);
    expect(now.people).toBeGreaterThan(0);
    expect(now.cut).toEqual([]);
    await expect(page.locator('[data-hand]'), 'the card has no room here').toHaveCount(0);
    const sign = page.getByRole('link', { name: 'מסירה אחרונה: ממתינה לקריאה' });
    await expect(sign).toBeInViewport({ ratio: 1 });
    await sign.click();
    await page.locator('[data-shift-ack]').click();
    await expect.poll(() => page.evaluate(() => location.hash)).toContain('view=full');
  });

// In every size, with and without an open alert and a plan, a handover that waits for this reader is on the screen: its card with its key, or a sign. Never both, never neither.
for (const [width, height] of [[1440, 900], [1440, 480], [1024, 768], [1024, 600], [844, 390], [390, 844], [360, 640]] as const)
  for (const alert of [undefined, 'waiting'] as const)
    for (const planned of [false, true])
      test(`a handover that waits is said, ${width}x${height}${alert ? ', an open alert' : ''}${planned ? ', a plan' : ''}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await serveApp(page, NOW);
        await installShiftArea(page, { due: true, planned, alert });
        await page.goto(`${ORIGIN}/?scheme=light#/shift/now`);
        const card = page.locator('[data-hand] [data-shift-ack]'), sign = page.locator('[data-hand-waits]');
        await expect(card.or(sign)).toBeInViewport({ ratio: 1, timeout: 45_000 });
        if (width > 640) return void (await column(page), await expect(card.or(sign)).toBeInViewport({ ratio: 1 }));
        await expect(sign, 'the first part of a phone').toBeInViewport({ ratio: 1 });
        const part = async (id: string) => page.evaluate((id) => { location.hash = `#/shift/now?view=${id}`; }, id);
        await part('events');
        await expect(page.locator('[data-events]')).toBeVisible();
        await expect(sign).toBeInViewport({ ratio: 1 });
        await part('summary');
        await expect(card, 'the part with the card').toBeInViewport({ ratio: 1 });
        await expect(sign).toHaveCount(0);
      });

test('a shift that could not be read still says that a handover waits', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await serveApp(page, NOW);
  await installShiftArea(page, { due: true, fail: ['now'] });
  await page.goto(`${ORIGIN}/?scheme=light#/shift/now`);
  await expect(page.locator('sw-state-panel[state="error"]')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('[data-hand-waits]')).toBeInViewport({ ratio: 1 });
});

/** Other answers of the server from now on: 403 for the shift, and with `hand` for the handovers. */
async function refuse(page: Page, hand?: 'refused') {
  const no = { status: 403, contentType: 'application/json', body: JSON.stringify({ code: 'forbidden', user_message: 'x', retryable: false, correlation_id: '', details: {} }) };
  await page.route('**/api/v1/shift/now', (r) => r.fulfill(no));
  if (hand === 'refused') await page.route('**/api/v1/shift-handovers/**', (r) => r.fulfill(no));
}
for (const [name, due, hand] of [['a handover waits', true, undefined], ['none waits', false, undefined], ['no handovers', true, 'refused']] as const)
  test(`the page follows the answer of the server (${name})`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await serveApp(page, NOW);
    await installShiftArea(page, { due });
    await refuse(page, hand);
    const read = page.waitForResponse('**/api/v1/shift-handovers/current');
    await page.goto(`${ORIGIN}/?scheme=light#/shift/now`);
    await read;
    await expect(page.locator('shift-now sw-state-panel[state="forbidden"]')).toBeVisible({ timeout: 45_000 });
    const sign = page.locator('[data-hand-waits]');
    if (!due || hand) return void (await page.waitForTimeout(500), await expect(sign).toHaveCount(0)); // spec-wait: a sign that must not come has no event
    await expect(sign).toBeInViewport({ ratio: 1 });
    await sign.click();
    await expect(page.locator('live-shift [data-shift-ack]'), 'the page that it opens').toBeVisible();
    await expect(page.locator('live-shift [data-state="forbidden"]')).toHaveCount(0);
  });

test('the page follows the answer of the server at every reading', async ({ page }) => {
  await open(page, 1024, 768, { due: true });
  await expect(page.locator('[data-hand]')).toBeVisible();
  await refuse(page, 'refused');
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('shift-now sw-state-panel[state="forbidden"]')).toBeVisible();
  await expect(page.locator('[data-hand], [data-hand-waits]')).toHaveCount(0);
});

// The code before drew the people of this window whole and left the handover out without a word: only the sign is missing there.
test('a tablet with an open alert and a plan: the handover that waits for this reader has no card, and a sign says so', async ({ page }) => {
  await open(page, 1024, 768, { due: true, planned: true, alert: 'waiting' });
  await expect(page.locator('[data-shift-alert]')).toBeVisible();
  await expect(page.locator('section[data-planned]')).toBeVisible();
  expect((await column(page)).people, 'people are seen, with the sign and without it').toBeGreaterThan(0);
  await expect(page.locator('[data-hand]')).toHaveCount(0);
  await expect(page.locator('[data-hand-waits]')).toBeInViewport({ ratio: 1 });
  await page.locator('[data-hand-waits]').click();
  await expect(page.locator('[data-shift-ack]')).toBeVisible();
});

test('a handover that was read leaves without a sign', async ({ page }) => {
  await open(page, 1440, 480, {});
  expect((await column(page)).people).toBeGreaterThan(0);
  await expect(page.locator('[data-hand], [data-hand-waits]')).toHaveCount(0);
});

test('a window that is high again shows the whole handover again', async ({ page }) => {
  await open(page, 1440, 900, { worst: true });
  const items = page.locator('[data-hand] [data-items]');
  await expect(items).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 560 });
  await expect(items).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(items).toBeVisible();
  expect((await column(page)).people).toBeGreaterThan(1);
});
