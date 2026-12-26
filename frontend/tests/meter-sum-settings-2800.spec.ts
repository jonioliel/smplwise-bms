import { expect, test, type Page } from '@playwright/test';
import { settle } from './helpers/settle';

/**
 * METER-SUM-SETTINGS-2800: how a sum of meters is shown is chosen in the settings of the meters, and a load that no main meter measured carries the name
 * of a virtual meter. Runs on the invented building of the development server:
 *   SW_BASE_URL=http://127.0.0.1:5278/ npx playwright test tests/meter-sum-settings-2800.spec.ts
 */
test.use({ serviceWorkers: 'block' });
const EL = '/infra/electricity';
const VIRTUAL = /מונה וירטואלי\s*· סכום היחידות\s[\d,]+\sקוט״ש/;
/** On a phone the load ends the line of the virtual meter, so the name is said once. */
const NOW = /^, עכשיו\s\u2066?[\d,.]+\skW/;
const LOAD = /מונה וירטואלי\s*· סכום היחידות\s\u2066?[\d,.]+\skW/;

async function open(page: Page, hash: string, query = ''): Promise<void> {
  await page.goto('about:blank');
  await page.goto(`/?mockup=meters${query}#${hash}`);
  await expect(page.locator('sw-page').first()).toBeVisible({ timeout: 60_000 });
  test.skip(!(await page.locator('[data-mockup]').count()) && !hash.includes('system'), 'the invented building is in the development server only');
}
const wide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 700;
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
/** Words that do not fit where they stand. */
const cut = (page: Page, selector: string) => page.locator(selector).evaluateAll((all) => all.filter((e) => e.checkVisibility() && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')).map((e) => e.textContent));
const today = async (page: Page) => (await page.locator('[data-today]').innerText()).trim();
const go = (page: Page, hash: string) => page.evaluate((h) => { location.hash = h; }, hash);

test('the choices: made in the settings, saved at once, and seen on the pages', async ({ page }) => {
  test.slow();
  await open(page, `${EL}/meters`, '&data=notree');
  await expect(page.locator('[data-today]')).toHaveText(/\d/, { timeout: 30_000 });
  await expect(page.locator('[data-virtual]')).toHaveCount(0);
  await page.locator('[data-several-mains] a').click();
  const card = page.locator('[data-elec="meter-sums"]');
  await expect(card).toBeVisible({ timeout: 30_000 });
  const key = (row: string, name: string) => card.locator(`[data-sums="${row}"] sw-segmented`).getByRole('button', { name });
  await expect(key('unplaced_mains', 'סכום היחידות')).toHaveAttribute('aria-pressed', 'true');
  await expect(key('place_sums', 'של מה שנבחר')).toHaveAttribute('aria-pressed', 'true');
  await key('unplaced_mains', 'קו, ומתחתיו מונה וירטואלי').click();
  await expect(card.locator('[data-saved]')).toBeVisible();
  await expect(key('unplaced_mains', 'קו, ומתחתיו מונה וירטואלי')).toHaveAttribute('aria-pressed', 'true');
  await key('place_sums', 'של כל הבניין').click();
  await expect(key('place_sums', 'של כל הבניין')).toHaveAttribute('aria-pressed', 'true');
  // OPERATOR-CUSTOMER-NAMES-2820: the name is shown until somebody limits it
  await expect(key('viewer_names', 'שם הלקוח')).toHaveAttribute('aria-pressed', 'true');
  await key('viewer_names', 'רק מספר הלקוח').click();
  await expect(key('viewer_names', 'רק מספר הלקוח')).toHaveAttribute('aria-pressed', 'true');
  if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/operator-names-setting-${test.info().project.name}.png` });
  expect(await noSideScroll(page)).toBe(true);
  expect(await cut(page, '[data-elec="meter-sums"] .who > *')).toEqual([]);
  // on a desktop all the choices are seen without scrolling, under a full page of the list
  if ((page.viewportSize()?.height ?? 0) >= 900 && (page.viewportSize()?.width ?? 0) >= 1400) {
    await settle(page);
    const box = await card.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(page.viewportSize()?.height ?? 0);
  }
  await go(page, `#${EL}/meters`);
  await expect(page.locator('[data-today]')).toHaveText('–', { timeout: 30_000 });
  await expect(page.locator('[data-below]').first()).toContainText('כמה מונים ראשיים שלא סודרו');
  await expect(page.locator('[data-virtual]').first()).toHaveText(VIRTUAL);
  await expect(page.locator('[data-several-mains]')).toContainText('אין מספר מדוד');
  expect(await noSideScroll(page)).toBe(true);
});

test('several main meters with a dash: the control page says the same, of the load too', async ({ page }) => {
  await open(page, `${EL}/control`, '&data=notree&sums=dash');
  const band = page.locator('mc-overview .band');
  await expect(band.locator('[data-mc-today]')).toHaveText('–', { timeout: 60_000 });
  await expect(band.locator('.load .num')).toHaveText(/^–/);
  await expect(band.locator('[data-virtual]')).toHaveText(VIRTUAL);
  await expect(band.locator('[data-virtual-load]')).toHaveText(wide(page) ? LOAD : NOW);
  await expect(band.locator('[data-mc-mains]')).toContainText('אין מספר מדוד');
  await expect(band.locator('.calc')).toHaveCount(0);
  expect(await noSideScroll(page)).toBe(true);
});

test('the main meter does not report: the load is a dash and a virtual meter; with a main meter, or without one, it stays a number', async ({ page }) => {
  test.slow();
  const load = page.locator('mc-overview .band .load .num');
  await open(page, `${EL}/control`, '&data=mainsilent');
  await expect(page.locator('mc-overview [data-virtual-load]')).toHaveText(wide(page) ? LOAD : NOW, { timeout: 60_000 });
  await expect(load).toHaveText(/^–/);
  expect(await cut(page, 'mc-overview [data-virtual-load]')).toEqual([]);
  // the number and its unit read in their order, from the left
  const order = await page.locator('mc-overview [data-virtual-load]').evaluate((e) => {
    const text = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = text.nextNode(); n; n = text.nextNode()) {
      const at = n.textContent?.search(/[\d,.]+\skW/) ?? -1;
      if (at < 0) continue;
      const x = (i: number) => { const r = document.createRange(); r.setStart(n!, i); r.setEnd(n!, i + 1); return r.getBoundingClientRect().left; };
      return x(at) < x(n.textContent!.indexOf('kW'));
    }
    return null;
  });
  expect(order, 'the number stands to the left of kW').toBe(true);
  for (const data of ['', '&data=nomain']) {
    await open(page, `${EL}/control`, data);
    await expect(load).toHaveText(/^\d/, { timeout: 60_000 });
    await expect(page.locator('mc-overview [data-virtual-load]')).toHaveCount(0);
  }
});

test('the numbers above the list stay of the whole building when that was chosen', async ({ page }) => {
  test.slow();
  await open(page, `${EL}/meters`);
  await expect(page.locator('[data-today]')).toHaveText(/\d/, { timeout: 30_000 });
  const [all, reporting] = [await today(page), await page.locator('[data-count="reporting"]').innerText()];
  await open(page, `${EL}/meters?area=floor:f0`);
  await expect(page.locator('[data-today]')).toHaveText(/\d/, { timeout: 30_000 });
  expect(await today(page)).not.toBe(all);
  await expect(page.locator('[data-whole]')).toHaveCount(0);
  const rows = await page.locator('[data-meter-id], sw-table tr[data-row]').count();
  await open(page, `${EL}/meters?area=floor:f0`, '&sums=building');
  await expect(page.locator('[data-whole]')).toHaveCount(4, { timeout: 30_000 });
  // the words of the last tile keep off its arrow, and are whole
  const [words, arrow] = [page.locator('[data-whole]').last().locator('span'), page.locator('[data-tiles] [data-silent-alerts] sw-icon, [data-tiles] [data-silent-alerts] svg').first()];
  await expect(arrow).toBeVisible({ timeout: 30_000 });
  const at = await arrow.boundingBox();
  for (const w of await words.all()) {
    const box = await w.boundingBox();
    const apart = box!.x >= at!.x + at!.width || box!.x + box!.width <= at!.x || box!.y >= at!.y + at!.height || box!.y + box!.height <= at!.y;
    expect(apart, await w.innerText()).toBe(true);
  }
  expect([await today(page), await page.locator('[data-count="reporting"]').innerText()]).toEqual([all, reporting]);
  expect(await page.locator('[data-meter-id], sw-table tr[data-row]').count(), 'the list is still of the floor').toBe(rows);
  expect(await noSideScroll(page)).toBe(true);
  // the page that shows the loads is of the floor, as before
  await open(page, `${EL}/control?place=floor:f0`, '&sums=building');
  await expect(page.locator('mc-overview [data-mc-today]')).toHaveText(/\d/, { timeout: 60_000 });
  expect((await page.locator('mc-overview [data-mc-today]').innerText()).trim()).not.toBe(all);
  expect(wide(page) || (await noSideScroll(page))).toBe(true);
});

test('until somebody chooses, the pages say what they said in 2.79', async ({ page }) => {
  test.slow();
  const heads = page.locator('[data-tiles] .tile .k');
  for (const data of ['', '&data=notree', '&data=nomain']) {
    await open(page, `${EL}/meters${data === '&data=notree' ? '' : '?area=floor:f0'}`, data);
    await expect(page.locator('[data-today]'), data).toHaveText(/^\d/, { timeout: 30_000 });
    await expect(heads, data).toHaveText(['היום', 'מתחילת החודש', 'מדווחים', 'לא מדווחים']);
    await expect(page.locator('[data-whole], [data-virtual]'), data).toHaveCount(0);
    await expect(page.locator('[data-several-mains]')).toHaveCount(data === '&data=notree' ? 1 : 0);
    if (data === '&data=notree') await expect(page.locator('[data-several-mains]')).toContainText('יש כמה מונים ראשיים. עד שיסודר מי מזין את מי, הסכום הוא של היחידות.');
    await open(page, `${EL}/control`, data);
    const band = page.locator('mc-overview .band');
    await expect(band.locator('[data-mc-today]'), data).toHaveText(/^\d/, { timeout: 60_000 });
    await expect(band.locator('.load .num').first(), data).toHaveText(/^\d/);
    await expect(band.locator('[data-virtual], [data-virtual-load]'), data).toHaveCount(0);
  }
});

test('the words beside the number of the control page come with it: no frame has the one without the other', async ({ page }) => {
  test.slow();
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    const find = (root: ParentNode, selector: string): HTMLElement | null => {
      const here = root.querySelector<HTMLElement>(selector);
      if (here) return here;
      for (const e of root.querySelectorAll('*')) {
        const inside = e.shadowRoot && find(e.shadowRoot, selector);
        if (inside) return inside;
      }
      return null;
    };
    const look = (): void => {
      const band = find(document, 'mc-overview')?.shadowRoot;
      if (band && /\d/.test(find(band, '[data-mc-today]')?.textContent ?? '')) {
        const words = find(band, '[data-below]');
        const now = words?.getClientRects().length ? words.innerText.replace(/\s+/g, ' ').trim() : 'nothing';
        if (seen.at(-1) !== now) seen.push(now);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await open(page, `${EL}/control`);
  await expect(page.locator('mc-overview [data-below]')).toContainText(/ביחידות\s[\d,]+, הפרש\s[\d,]+/, { timeout: 60_000 });
  await page.waitForTimeout(1500); // the day's line and the second look at the size of the page come after the number
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.filter((s) => !/ביחידות [\d,]+, הפרש [\d,]+/.test(s)), seen.join(' >> ')).toEqual([]);
});
