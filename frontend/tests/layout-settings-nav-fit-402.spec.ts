import { test, expect, type Page } from '@playwright/test';

// Owner decision 402 (2.16.0), demo mode (no backend), desktop project only:
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/layout-settings-nav-fit-402.spec.ts --project=desktop --workers=1
// The settings side column (screens/system-nav.ts) used to be 34 links tall and cut off at the bottom of every desktop screen it fitted on
// (an inner scroll). One group is open at a time now and the open group is drawn denser on a short screen, so the column fits the
// viewport WITHOUT a scroll of its own (the control-screen rule): scrollHeight <= clientHeight for every group, at 1440x900, 1366x768 and 1280x800.
// SETTINGS-NAV-ROOM-2610: fitting is not enough - the column keeps HEADROOM for growth. With 8 synthetic rows added to whichever group
// is open (copies of a real top-level row, so the same height), every group still fits with no scroll at every size.

const SIZES: [number, number][] = [[1440, 900], [1366, 768], [1280, 800]]; // 1280x800: FEED-SSRF-NAVFIT-2600
/** SETTINGS-NAV-ROOM-2610: the rows every group must still have room for (the next releases' new settings screens). */
const HEADROOM_ROWS = 8;

/** `spare`: the height between the column's content and the bottom of the window (negative: the overflow). */
interface Probe { scroll: number; client: number; open: string[]; last: number; win: number; rows: number; rowH: number; spare: number }

/** Toggles `group` (when given), optionally appends `extra` synthetic rows to the open group, measures, and removes them again. */
async function probe(page: Page, group: string | null, extra = 0) {
  return page.evaluate(([id, add]) => {
    const nav = document.querySelector('sw-app')?.shadowRoot?.querySelector('system-nav') as HTMLElement | null;
    if (!nav?.shadowRoot) return null;
    const root = nav.shadowRoot;
    if (id) (root.querySelector(`[data-settings-group-toggle="${id}"]`) as HTMLElement | null)?.click();
    return new Promise<Probe | null>((res) => requestAnimationFrame(() => requestAnimationFrame(() => {
      const grp = root.querySelector('.grp[data-open="true"]');
      const added: Element[] = [];
      const model = grp?.querySelector('a:not(.sub)');
      if (grp && model) {
        for (let i = 0; i < (add as number); i++) {
          const a = model.cloneNode(true) as HTMLElement;
          a.setAttribute('aria-current', 'false');
          a.removeAttribute('data-settings-link');
          a.setAttribute('data-synthetic-row', '');
          grp.appendChild(a);
          added.push(a);
        }
      }
      const open = [...root.querySelectorAll('.grp[data-open="true"]')].map((g) => (g as HTMLElement).dataset.settingsGroup ?? '');
      const links = [...root.querySelectorAll('a')];
      const last = links.length ? links[links.length - 1].getBoundingClientRect().bottom : 0;
      const out = { scroll: nav.scrollHeight, client: nav.clientHeight, open, last, win: innerHeight, rows: grp ? grp.querySelectorAll('a').length : 0, rowH: model ? model.getBoundingClientRect().height : 0, spare: Math.round(innerHeight - nav.getBoundingClientRect().top - nav.scrollHeight) };
      for (const a of added) a.remove();
      res(out);
    })));
  }, [group, extra] as const);
}

async function groupIds(page: Page) {
  return page.evaluate(() => [...(document.querySelector('sw-app')!.shadowRoot!.querySelector('system-nav')!.shadowRoot!.querySelectorAll('[data-settings-group-toggle]'))].map((x) => (x as HTMLElement).dataset.settingsGroupToggle ?? ''));
}

/** Opens exactly `id` (a toggle closes the group when it was already the open one, so it may take two presses). */
async function openOnly(page: Page, id: string) {
  const r1 = await probe(page, id);
  return r1 && r1.open.includes(id) ? r1 : await probe(page, id);
}

test.describe('settings side column fits the viewport (no inner scroll)', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'desktop', 'a desktop-width behaviour');
  });

  for (const [w, h] of SIZES) {
    test(`${w}x${h}: every group, opened one at a time, fits`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('./?skin=classic&scheme=light#/system/diagnostics');
      await page.locator('sw-app system-nav [data-settings-group-toggle]').first().waitFor();
      const first = await probe(page, null);
      expect(first?.open.length, 'the group of the current page is open by default').toBe(1);
      expect(first!.scroll).toBeLessThanOrEqual(first!.client);
      const ids = await groupIds(page);
      expect(ids.length).toBeGreaterThanOrEqual(2);
      for (const id of ids) {
        const r = await openOnly(page, id);
        expect(r?.open, `only ${id} is open`).toEqual([id]);
        expect(r!.scroll, `${id}: the column needs no scroll of its own at ${w}x${h}`).toBeLessThanOrEqual(r!.client);
        expect(r!.last, `${id}: the last link is inside the window`).toBeLessThanOrEqual(r!.win);
      }
    });

    // SETTINGS-NAV-ROOM-2610: the headroom guard. A group that only just fits fails here long before a real row overflows it.
    test(`${w}x${h}: every group still fits with ${HEADROOM_ROWS} more rows (headroom)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('./?skin=classic&scheme=light#/system/diagnostics');
      await page.locator('sw-app system-nav [data-settings-group-toggle]').first().waitFor();
      const report: string[] = [];
      const fails: string[] = [];
      for (const id of await groupIds(page)) {
        const base = await openOnly(page, id);
        const r = await probe(page, null, HEADROOM_ROWS);
        expect(r?.open, `only ${id} is open`).toEqual([id]);
        expect(r!.rows, `${id}: the ${HEADROOM_ROWS} synthetic rows are in the open group`).toBe(base!.rows + HEADROOM_ROWS);
        report.push(`${id}: ${base!.rows} rows, ${base!.spare} px spare; +${HEADROOM_ROWS} rows of ${r!.rowH} px -> ${r!.spare} px spare`);
        if (r!.scroll > r!.client || r!.last > r!.win) fails.push(`${id}: scrollHeight ${r!.scroll} > clientHeight ${r!.client} (last row bottom ${r!.last}, window ${r!.win})`);
      }
      test.info().annotations.push({ type: 'headroom', description: `${w}x${h}\n${report.join('\n')}` });
      console.log(`[headroom ${w}x${h}]\n${report.join('\n')}`);
      expect(fails, `every group + ${HEADROOM_ROWS} rows fits with no scroll of its own at ${w}x${h}`).toEqual([]);
    });
  }

  test('a group header is a button that opens and closes its entries', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('./?skin=classic&scheme=light#/system/diagnostics');
    const btn = page.locator('sw-app system-nav [data-settings-group-toggle]').first();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('sw-app system-nav [data-settings-link]')).toHaveCount(0);
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
  });
});
