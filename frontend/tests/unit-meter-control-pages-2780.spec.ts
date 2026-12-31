/**
 * METER-CONTROL-2780, in the pages themselves. `@unit-page-spec`: it runs against a server.
 *   the development server (the invented building):  SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:5278/ npx playwright test -c playwright.unit.config.ts tests/unit-meter-control-pages-2780.spec.ts
 *   a build of the product:               only the first test runs: the tab is there, and the mockup's address changes nothing.
 */
import { expect, test, type Page } from '@playwright/test';

const HOME = '/?mockup=meters#/infra/electricity/';
const TAB = 'a[href*="electricity/control"]';
test.setTimeout(180_000); // up to eight loads of the page in a test, from a development server on a busy PC
/** The actions and the facts of the meter's card, as its own code marks them. */
const KEPT = ['meter-rename', 'meter-place', 'meter-replace', 'meter-pause', 'meter-remove', 'meter-status', 'meter-main', 'meter-spot', 'meter-ratio', 'range', 'chart', 'epochs', 'readings', 'reading-add', 'calibrate', 'suggestion', 'suggestion-apply', 'reading-list', 'reading-empty', 'reading-undo', 'cal-list', 'cal-undo', 'calibration'];

async function open(page: Page, hash: string): Promise<void> {
  await page.goto('about:blank');
  await page.goto(`${HOME}${hash}`);
  await expect(page.locator('sw-page')).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => {
    const busy = (r: Document | ShadowRoot): boolean => [...r.querySelectorAll('*')].some((e) => (e.localName === 'sw-state-panel' && e.getAttribute('state') === 'loading') || (e.shadowRoot && busy(e.shadowRoot)));
    return !busy(document);
  });
}
/** The part of a meter's page that a screen of this size has behind a tab of its own; nothing to press where it is on the screen already. */
const press = async (page: Page, tabs: string): Promise<void> => {
  const tab = page.locator('elec-meter-page').locator(tabs).last();
  if (await tab.count()) await tab.click();
};
const isMockup = async (page: Page): Promise<boolean> => (await page.locator('[data-mockup]').count()) > 0;
/** The marks and the words of every control under `root`, through the shadow roots. */
const inside = (page: Page, root: string, kept: string[]) =>
  page.locator(root).first().evaluate((el, names) => {
    const marks = new Set<string>();
    const words = new Set<string>();
    const walk = (n: Element | ShadowRoot) => {
      for (const e of n.querySelectorAll('*')) {
        for (const k of names) if (e.hasAttribute(`data-${k}`)) marks.add(k);
        if (['SW-BUTTON', 'BUTTON'].includes(e.tagName) && !(e.getRootNode() as ShadowRoot).host?.matches?.('sw-button')) words.add((e.textContent ?? '').trim());
        if (e.shadowRoot) walk(e.shadowRoot);
      }
    };
    walk(el);
    if (el.shadowRoot) walk(el.shadowRoot);
    return { marks: [...marks], words: [...words].filter(Boolean) };
  }, kept);

test('the tab is in the product; the address of the mockup changes nothing in a build', async ({ page }) => {
  await open(page, 'meters');
  await expect(page.locator('[data-elec-meters], [data-tiles]').first()).toBeVisible();
  const invented = await isMockup(page);
  await expect(page.locator(TAB).first()).toHaveCount(1);
  await open(page, 'control');
  await expect(page.locator('elec-control-page')).toHaveAttribute('data-mc-ready', '');
  // without a server and without the invented building: the demo's own meters, which have a counter and measure nothing else
  await expect(page.locator('mc-overview').getByText('107').first()).toHaveCount(invented ? 1 : 0);
});

test.describe('the invented building', () => {
  test.beforeEach(async ({ page }) => {
    await open(page, 'meters');
    test.skip(!(await isMockup(page)), 'the invented building is in the development server only');
  });

  for (const id of ['main', 'sh1', 'sh4', 'sh5', 'ev8']) {
    test(`everything the card of a meter has is on its page: ${id}`, async ({ page }) => {
      await open(page, `meters?meter=${id}`);
      await expect(page.locator('elec-meter-card [data-epochs]')).toBeVisible();
      await expect(page.locator('elec-meter-card [data-chart]')).toBeVisible();
      await expect(page.locator('elec-meter-card [data-calibrate]').first()).toBeAttached();
      const card = await inside(page, 'elec-meter-card', KEPT);
      await open(page, `control?meter=${id}`);
      await expect(page.locator('elec-meter-page [data-meter-name]')).toBeVisible();
      // a desktop has the five parts on two screens, a tablet on three and a phone on five: what is not on this one is a press of a tab away
      const all = { marks: [] as string[], words: [] as string[] };
      for (const [tabs, ready] of [['[data-part="charts"], [data-part="use"]', '[data-meter-use] [data-chart]'], ['[data-part="readings"]', '[data-calibrate]'], ['[data-part="manage"]', '[data-epochs]']]) {
        await press(page, tabs);
        await expect(page.locator('elec-meter-page').locator(ready).first()).toBeAttached();
        if (ready.includes('chart')) await expect(page.locator('elec-meter-page').locator(ready)).toBeVisible();
        const seen = await inside(page, 'elec-meter-page', KEPT);
        all.marks.push(...seen.marks);
        all.words.push(...seen.words);
      }
      expect(card.marks).toEqual(expect.arrayContaining(['meter-rename', 'meter-place', 'meter-replace', 'meter-pause', 'meter-remove', 'reading-add', 'calibrate', 'range', 'epochs']));
      // the head of a phone has no room for the word "main"
      const phone = (page.viewportSize()?.width ?? 0) < 600;
      expect(card.marks.filter((k) => !all.marks.includes(k) && !(phone && k === 'meter-main')), 'marks that the page lacks').toEqual([]);
      expect(card.words.filter((w) => !all.words.includes(w)), 'buttons that the page lacks').toEqual([]);
    });
  }

  test('the actions work on the page: a new name is in the head, in the two lists and in the account', async ({ page }) => {
    await open(page, 'control?meter=sh4&part=readings');
    await expect(page.locator('elec-meter-page [data-calibrate]').first()).toBeAttached();
    for (const [mark, dialog] of [['reading-add', 'reading-dialog'], ['calibrate', 'calibrate-dialog'], ['meter-place', 'meter-place-dialog'], ['meter-replace', 'meter-replace-dialog'], ['meter-remove', 'meter-remove-dialog']]) {
      if (mark === 'meter-place') await press(page, '[data-part="manage"]');
      await page.locator(`elec-meter-page [data-${mark}]`).first().click();
      await expect(page.locator(`elec-meter-page [data-${dialog}]`)).toHaveAttribute('open', '');
      await page.keyboard.press('Escape');
      await expect(page.locator(`elec-meter-page [data-${dialog}][open]`)).toHaveCount(0);
    }
    await page.locator('elec-meter-page [data-meter-rename]').first().click();
    await page.locator('elec-meter-page [data-rename-input]').fill('חנות הפינה');
    await page.locator('elec-meter-page [data-rename-save]').click();
    await expect(page.locator('[data-meter-name]')).toHaveText('חנות הפינה');
    // the same page load: the demo stores live in it
    for (const [hash, where] of [['meters?q=', 'elec-meters-page'], ['control', 'mc-overview'], ['accounts/a-s4', 'elec-accounts-page']] as const) {
      await page.evaluate((h) => { window.location.hash = `#/infra/electricity/${h}`; }, hash.replace('?q=', ''));
      if (where === 'mc-overview') await page.locator('mc-overview input').first().fill('הפינה');
      await expect(page.locator(where).getByText('חנות הפינה').filter({ visible: true }).first()).toBeVisible();
    }
  });

  test('the totals of the meters page are the ones of the control page', async ({ page }) => {
    const n = async (sel: string) => (await page.locator(sel).first().innerText()).replace(/[^\d,.]/g, '');
    await expect(page.locator('[data-today]')).toHaveText(/\d/); // a dash until the answer about the sum came
    const [today, reporting] = [await n('[data-tiles] .v, [data-tiles] .num'), await n('[data-count="reporting"]')];
    await open(page, 'control');
    await expect(page.locator('mc-overview').getByText(today, { exact: true }).first()).toBeVisible();
    await expect(page.locator('mc-overview').getByText(reporting, { exact: true }).first()).toBeVisible();
  });

  test('several main meters that nobody placed: the sums of the units, the reason and the way to place them, on both pages and in three sizes', async ({ page }) => {
    for (const [width, height] of [[1440, 900], [1024, 768], [390, 844]] as const) {
      await page.setViewportSize({ width, height });
      for (const [hash, line, total] of [['control', 'mc-overview [data-mc-mains]', 'mc-overview .band [data-mc-today]'], ['meters', '[data-several-mains]', '[data-today]']] as const) {
        await page.goto('about:blank');
        await page.goto(`/?mockup=meters&data=notree#/infra/electricity/${hash}`);
        await expect(page.locator(line), `${hash} ${width}`).toBeVisible({ timeout: 60_000 });
        await expect(page.locator(line).locator('a[href*="meter-tree"]')).toBeVisible();
        // ELEC-ONE-PLACE-2790: how much was used, and the load, are the sums of the units, and they say so (the server's rule)
        await expect(page.locator(total)).toHaveText(/^\d/);
        if (hash === 'control') await expect(page.locator('mc-overview .band .load .num')).toHaveText(/^\d/);
        if (hash === 'control') await expect(page.locator('mc-overview .band .load .calc')).toBeVisible();
        await expect(page.locator(line)).toContainText('הסכום הוא של היחידות');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${hash} ${width}`).toBe(true);
      }
    }
    // a floor whose own meters are ordinary keeps its total
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('about:blank');
    await page.goto('/?mockup=meters#/infra/electricity/control');
    await expect(page.locator('mc-overview .band')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('mc-overview [data-mc-mains]')).toHaveCount(0);
  });

  test('from every page to the meter and back: the drawer, the account, the customer; the silent tile opens the alerts', async ({ page }) => {
    await open(page, 'meters?meter=sh4');
    await page.locator('[data-meter-all]').click();
    await expect(page.locator('elec-meter-page [data-meter-name]')).toBeVisible();
    await page.locator('[data-meter-back]').click();
    await expect(page).toHaveURL(/electricity\/meters$/);
    await page.locator('[data-silent-alerts]').click();
    await expect(page).toHaveURL(/view=alerts&kind=silent/);
    await open(page, 'accounts/a-s4');
    await page.locator('[data-meter-link="sh4"]').first().click();
    // the name of the customer leads to the customer of the electricity pages, which every version has
    await page.locator('elec-meter-page [data-meter-customer]').click();
    await expect(page).toHaveURL(/electricity\/customers\/c-s4$/);
    await expect(page.locator('[data-customer-card]')).toBeVisible();
    await page.goBack();
    await expect(page.locator('elec-meter-page [data-meter-customer]')).toBeVisible();
    await page.locator('[data-meter-back]').click();
    await expect(page).toHaveURL(/accounts\/a-s4/);
    await open(page, 'customers/c-s4');
    await page.locator('[data-customer-meters] a').first().click();
    await expect(page.locator('elec-meter-page [data-meter-account="a-s4"]')).toBeVisible();
    await page.locator('[data-meter-back]').click();
    await expect(page).toHaveURL(/customers\/c-s4/);
  });

  test('who may only look: no reading, no calibration and no management; the amounts stay with the bills', async ({ page }) => {
    await open(page, 'control?meter=main&part=readings&perm=view');
    // the lists come after the rest: what a viewer must not see is looked for when all of the page is there
    await expect.poll(async () => (await inside(page, 'elec-meter-page', KEPT)).marks, { timeout: 30_000 }).toEqual(expect.arrayContaining(['readings', 'reading-list', 'cal-list']));
    const seen = await inside(page, 'elec-meter-page', KEPT);
    await press(page, '[data-part="manage"]');
    await expect(page.locator('elec-meter-page [data-epochs]')).toBeVisible();
    seen.marks.push(...(await inside(page, 'elec-meter-page', KEPT)).marks);
    expect(seen.marks).toContain('meter-spot');
    expect(seen.marks.filter((k) => /^(meter-(rename|place|replace|pause|remove)|reading-add|calibrate|suggestion-apply|reading-undo|cal-undo)$/.test(k))).toEqual([]);
  });

  test('a control screen never scrolls, and the links between the meters say where they come from', async ({ page }) => {
    for (const hash of ['control', 'control?dense=1', 'control?view=diagram', 'control?view=compare', 'control?view=alerts', 'control?meter=sh4', 'control?meter=b_shop', 'control?meter=sh5']) {
      await open(page, hash);
      const over = await page.evaluate(() => {
        const out: string[] = [];
        const walk = (r: Document | ShadowRoot) => {
          for (const e of r.querySelectorAll('*')) {
            if (/(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2) out.push(`${e.localName}.${e.className}`);
            if (e.shadowRoot) walk(e.shadowRoot);
          }
        };
        walk(document);
        return out;
      });
      expect(over, hash).toEqual([]);
      if (hash.includes('diagram') && (page.viewportSize()?.width ?? 0) >= 600) await expect(page.locator('[data-tree-source]')).toBeVisible(); // a phone has the boards one under the other, without that line
    }
  });
});
