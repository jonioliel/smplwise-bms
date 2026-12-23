/**
 * METERS-A11Y-EXTREME-2790: the meter control page and the wizard of the meters with what real installations have (`data=extreme` of the invented
 * building, src/meter-control/fixtures.ts), by keyboard, for a screen reader and on every size.
 * `@unit-page-spec`: it runs against the development server (a build has no invented building, and every test here is skipped on it):
 *   SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5278/ npx playwright test -c playwright.unit.config.ts tests/unit-meters-a11y-extreme-2790.spec.ts
 */
import { expect, test, type Page } from '@playwright/test';

const HOME = '/?mockup=meters&data=extreme#/infra/electricity/';
const DESK = [1440, 900] as const;
const SIZES = { phone: [360, 740], tablet: [768, 1024], wideTablet: [1024, 768], laptop: [1366, 768] } as const;

async function open(page: Page, words: string, size: readonly [number, number] = DESK, lang = 'he'): Promise<void> {
  await page.setViewportSize({ width: size[0], height: size[1] });
  await page.addInitScript((l) => {
    performance.setResourceTimingBufferSize(5000);
    localStorage.setItem('sw.ui.lang', l);
  }, lang);
  await page.goto(`${HOME}${words}`);
  await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
  test.skip(!(await page.locator('[data-mockup]').count()), 'the invented building is in the development server only');
  await settled(page);
}
/** Nothing is loading, and the last measurement of a box has been drawn. */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const busy = (r: Document | ShadowRoot): boolean => [...r.querySelectorAll('*')].some((e) => (e.localName === 'sw-state-panel' && e.getAttribute('state') === 'loading') || (e.shadowRoot && busy(e.shadowRoot)));
    return !busy(document);
  }, undefined, { timeout: 60_000 });
  await page.waitForTimeout(350);
}
async function go(page: Page, words: string): Promise<void> {
  await page.evaluate((w) => void (location.hash = `#/infra/electricity/${w}`), words);
  await settled(page);
}
const minus = (s: string): number => Number(s.replace('\u2212', '-').replace(/,/g, ''));

test('power that is given back is drawn as it is: the lines of the diagram, the tiles, the triangle, the line of the day, the percents', async ({ page }) => {
  await open(page, 'control?view=diagram&board=b_shared');
  const widths = () => page.locator('mc-diagram').evaluate((el) => [...(el.shadowRoot as ShadowRoot).querySelectorAll('[style*="--w"]')].map((e) => e.getAttribute('style') ?? ''));
  expect.soft((await widths()).filter((s) => s.includes('NaN'))).toEqual([]);
  // the whole building gives back: a board is not "<1%" of it, and not 289%
  expect.soft([...new Set(await page.locator('mc-diagram .wire small').allTextContents())]).toEqual(['–']);
  // the solar meter is by far the heaviest line under its board
  const solar = page.locator('mc-diagram .kid', { has: page.locator('a[href*="meter=lights"]') }).locator('.wire');
  expect.soft(parseFloat((await solar.getAttribute('style'))?.split('--w:')[1] ?? '0')).toBeGreaterThan(0.5);

  await go(page, 'control?view=overview&dense=1');
  await expect(page.locator('mc-overview .tile').first()).toBeVisible();
  expect.soft(await page.locator('mc-overview .tile').evaluateAll((l) => l.map((e) => e.getAttribute('style') ?? '').filter((s) => s.includes('NaN')))).toEqual([]);

  await go(page, 'control?meter=lights');
  const tri = await page.locator('svg.tri').evaluate((el) => {
    const svg = el as unknown as SVGSVGElement;
    const v = svg.viewBox.baseVal;
    const b = (svg.querySelector('path') as SVGPathElement).getBBox();
    return { left: b.x, right: b.x + b.width, wide: v.width, size: b.width };
  });
  expect.soft(tri.left).toBeGreaterThanOrEqual(0);
  expect.soft(tri.right).toBeLessThanOrEqual(tri.wide);
  expect.soft(tri.size).toBeGreaterThan(100);

  await go(page, 'control?view=overview&q=' + encodeURIComponent('סולאריים'));
  const day = await page.locator('mc-overview sw-table tr', { has: page.locator('a[href*="meter=lights"]') }).locator('svg path[fill="none"]').evaluateAll((l) => l.map((e) => (e as SVGPathElement).getBBox()).map((b) => ({ top: b.y, bottom: b.y + b.height })));
  expect.soft(day).toHaveLength(1);
  expect.soft(day[0]?.top).toBeGreaterThanOrEqual(0);
  expect.soft(day[0]?.bottom).toBeLessThanOrEqual(22);
  expect.soft((day[0]?.bottom ?? 0) - (day[0]?.top ?? 0)).toBeGreaterThan(8);

  await go(page, 'control?view=compare&ids=lights,sh2&scale=pct');
  const ticks = await page.locator('mc-compare mc-chart svg text[text-anchor="end"]').allTextContents();
  expect.soft(ticks.length).toBeGreaterThan(1);
  for (const t of ticks) expect.soft(Math.abs(minus(t)), t).toBeLessThanOrEqual(100);
});

test('every floor of the tree can be reached: four basements, eleven floors, one of them open', async ({ page }) => {
  await open(page, 'control?view=overview&open=floor%3Af3', [1440, 800]);
  const tree = page.locator('mc-overview .tree');
  await expect(tree).toBeVisible();
  const names = new Set<string>();
  const seen = () => tree.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const place = (el.localName === 'sw-place-tree' ? el : el.querySelector('sw-place-tree')) as Element;
    return [...(place.shadowRoot as ShadowRoot).querySelectorAll('.line')].map((e) => ({ t: (e.textContent ?? '').replace(/\s+/g, ' ').trim(), in: e.getBoundingClientRect().bottom <= box.bottom + 1 }));
  });
  for (let i = 0; i < 6; i += 1) {
    const rows = await seen();
    expect(rows.filter((r) => !r.in).map((r) => r.t), 'rows cut by the end of the tree').toEqual([]);
    rows.forEach((r) => names.add(r.t));
    const next = tree.locator('sw-pager button').last();
    if (!(await next.count()) || (await next.isDisabled())) break;
    await next.click();
  }
  // everything, fifteen floors and the one kind of units on the open one
  expect(names.size).toBe(17);
});

test('the page of the list is in the address: back from a meter returns to it', async ({ page }) => {
  await open(page, 'control?view=overview');
  const pager = page.locator('mc-overview .foot sw-pager');
  await pager.locator('button').last().click();
  await pager.locator('button').last().click();
  await expect(pager).toHaveJSProperty('page', 3);
  const first = page.locator('mc-overview sw-table a').first();
  const name = await first.getAttribute('href');
  await first.click();
  await expect(page.locator('elec-meter-page')).toBeVisible();
  await page.locator('elec-meter-page [data-meter-back]').click();
  await expect(pager).toHaveJSProperty('page', 3);
  await expect(page.locator(`mc-overview sw-table a[href="${name}"]`)).toBeVisible();
  // another filter begins at its first page
  await page.locator('mc-overview sw-field input').fill('דירה');
  await expect(pager).toHaveJSProperty('page', 1);
});

test('a page of the alerts and a page of a board are in the address too, and another board begins at its first', async ({ page }) => {
  await open(page, 'control?view=alerts', SIZES.phone);
  const next = (host: string) => page.locator(`${host} sw-pager [data-pager-next]`).filter({ visible: true }).last();
  await next('mc-alerts').click();
  await expect.poll(() => page.evaluate(() => location.hash)).toContain('page=2');
  await go(page, 'control?view=diagram&board=b_office');
  await next('mc-diagram').click();
  await expect.poll(() => page.evaluate(() => location.hash)).toMatch(/(page|bus)=2/);
  await page.locator('mc-diagram a[href*="meter="]').filter({ visible: true }).last().click();
  await expect(page.locator('elec-meter-page')).toBeVisible();
  await page.locator('elec-meter-page [data-meter-back]').click();
  await expect(page.locator('mc-diagram sw-pager').last()).toHaveJSProperty('page', 2);
});

for (const [width, height, lang] of [[360, 740, 'he'], [360, 740, 'en'], [390, 740, 'he'], [768, 1024, 'he'], [768, 1024, 'en'], [1024, 768, 'he']] as const) {
  test(`on a screen of ${width} (${lang}) the numbers of a meter stay in their card, do not run into each other, and the page does not move`, async ({ page }) => {
    await open(page, 'control?meter=sh3', [width, height], lang);
    // two big meters, the main one, and two with the numbers of a shop and of a flat
    for (const id of lang === 'en' ? ['sh3', 'lights', 'main'] : ['sh3', 'lights', 'main', 'sh2', 'ro4']) {
      await go(page, `control?meter=${id}`);
      const { numbers, met, small, out, sizes, wide } = await page.locator('mc-meter-now').evaluate((el) => {
        const box = [...(el.shadowRoot as ShadowRoot).querySelectorAll('.mx .num, .mx .u, .whole .num, .whole .u')].map((e) => ({ t: (e.textContent ?? '').trim(), e, b: e.getBoundingClientRect() })).filter((x) => x.b.width > 0);
        const met: string[] = [];
        box.forEach((x, i) => box.slice(i + 1).forEach((y) => {
          if (x.e.contains(y.e) || y.e.contains(x.e)) return;
          if (Math.min(x.b.right, y.b.right) - Math.max(x.b.left, y.b.left) > 0.5 && Math.min(x.b.bottom, y.b.bottom) - Math.max(x.b.top, y.b.top) > 2) met.push(`${x.t} on ${y.t}`);
        }));
        const card = (el.shadowRoot as ShadowRoot).querySelector('.mxs') as Element;
        const c = card.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(card).paddingInlineStart);
        const out = box.filter((x) => x.b.left < c.left + pad - 1 || x.b.right > c.right - pad + 1).map((x) => x.t);
        const sizes = [...new Set([...(el.shadowRoot as ShadowRoot).querySelectorAll('.mx [role=cell]:not(.nil)')].map((e) => getComputedStyle(e).fontSize))];
        const wide = getComputedStyle(el).getPropertyValue('--sw-fs-lg').trim();
        return { numbers: box.map((x) => x.t), met, out, sizes, wide, small: Math.min(...box.map((x) => parseFloat(getComputedStyle(x.e).fontSize))) };
      });
      expect.soft(numbers.length, id).toBeGreaterThan(12);
      expect.soft(met, id).toEqual([]);
      expect.soft(out, id).toEqual([]);
      expect.soft(small, id).toBeGreaterThanOrEqual(11);
      // where there was room nothing became smaller
      if (width === 1024) expect.soft(sizes, id).toEqual([wide]);
      const moves = await page.evaluate(() => {
        const out = { aside: document.documentElement.scrollWidth - innerWidth, down: 0 };
        const every = (r: ParentNode): void => r.querySelectorAll('*').forEach((e) => {
          if (e.localName === 'main') {
            out.aside = Math.max(out.aside, e.scrollWidth - e.clientWidth);
            out.down = Math.max(out.down, e.scrollHeight - e.clientHeight);
          }
          if (e.shadowRoot) every(e.shadowRoot);
        });
        every(document);
        return out;
      });
      expect.soft(moves.aside, id).toBeLessThanOrEqual(0);
      // the names of `sh2` take a line more in the head of the page
      if (id !== 'sh2') expect.soft(moves.down, id).toBeLessThanOrEqual(1);
      // all the digits stay: thousands keep their two decimals
      if (id === 'sh3') expect.soft(numbers.filter((n) => /^\d,\d{3}\.\d\d$/.test(n)).length).toBeGreaterThanOrEqual(8);
    }
  });
}
