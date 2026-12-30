import { expect, test, type Page } from '@playwright/test';
import { PC, PHONE, S1, divided, json, open, tree, type Extra } from './floor-sub-areas-2850-mocks';
import { settle } from './helpers/settle';

// SUBAREA-STATE-2860: a closed sub-area says whether something in it is on, and how many of each kind. A floor of switches and air conditioners
// without one light had empty rows, because the row counted the lights alone.
//   npx playwright test -c playwright.unit.config.ts tests/unit-subarea-state-2860.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', actionTimeout: 10_000 });
test.setTimeout(120_000);

type Counts = ReturnType<typeof tree>['building'];
/** s1 (rooms 12, 13): three of eight switches are on. s2 (rooms 17 to 19): nothing is on. */
const COUNTS: Record<string, Partial<Counts>> = {
  r12: { entities: 5, switches: 4, switches_on: 3, climate: 1 }, r13: { entities: 5, switches: 4, climate: 1 },
  r17: { entities: 3, switches: 2, climate: 1 }, r18: { entities: 3, switches: 2, climate: 1 }, r19: { entities: 3, switches: 2, climate: 1 },
};
const noLights = (more: Record<string, Partial<Counts>> = {}): Extra => (p, route) => {
  if (p !== 'devices/tree') return null;
  const t = tree(divided());
  for (const f of t.floors) for (const a of f.areas) a.counts = { ...a.counts, lights: 0, lights_on: 0, ...COUNTS[a.area_id], ...more[a.area_id] };
  return json(route, t);
};
const layout = (page: Page, kind: 'cards' | 'tiles') => page.addInitScript((k) => localStorage.setItem('sw.devices.layout', k), kind);
const head = (page: Page, id: string) => page.locator(`[data-card-sub="${id}"]:visible`);
const shot = async (page: Page, name: string) => { if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/${name}.png` }); };

for (const kind of ['cards', 'tiles'] as const)
  test.describe(kind, () => {
    test.use(PC);
    test('a sub-area without lights: lit when a switch is on, with the number of every kind; dark when nothing is', async ({ page }) => {
      await layout(page, kind);
      await open(page, '/devices/building', {}, noLights());
      if (kind === 'cards') await page.locator('[data-tree-select="f2"]').click();
      await expect(head(page, 's1').locator('[data-sub-on]')).toHaveAttribute('data-sub-on', 'true');
      await expect(head(page, 's1').locator('[data-sub-count="switches"]')).toContainText('3/8');
      await expect(head(page, 's1').locator('[data-sub-count="climate"]')).toContainText('0/2');
      await expect(head(page, 's1').locator('[data-sub-count="lights"]'), 'a kind the rooms do not have').toHaveCount(0);
      await expect(head(page, 's2').locator('[data-sub-on]')).toHaveAttribute('data-sub-on', 'false');
      await expect(head(page, 's2').locator('[data-sub-count="switches"]')).toContainText('0/6');
      const colour = (id: string) => head(page, id).locator('[data-sub-on]').evaluate((e) => getComputedStyle(e).backgroundColor);
      expect(await colour('s1')).not.toBe(await colour('s2'));
      await settle(page);
      await shot(page, `pc-${kind}`);
    });
  });

test.describe('the tree', () => {
  test.use(PC);
  test('the row of the sub-area has the same mark', async ({ page }) => {
    await layout(page, 'cards');
    await open(page, '/devices/building', {}, noLights());
    await expect(page.locator('[data-tree-select="s1"] [data-sub-on]')).toHaveAttribute('data-sub-on', 'true');
    await expect(page.locator('[data-tree-select="s2"] [data-sub-on]')).toHaveAttribute('data-sub-on', 'false');
  });
});

test.describe('phone', () => {
  test.use(PHONE);
  test('every kind at once: the name stays whole and nothing runs out of the row', async ({ page }) => {
    await layout(page, 'cards');
    const all = { lights: 40, lights_on: 12, switches: 105, switches_on: 37, covers: 24, covers_open: 3, climate: 40, climate_active: 9, media: 12, media_on: 1 };
    await open(page, '/devices/building', {}, noLights({ r12: all }));
    await expect(head(page, 's1').locator('[data-sub-count]').first()).toBeVisible();
    await settle(page);
    await head(page, 's1').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await shot(page, 'phone');
    await expect(head(page, 's1').locator('.nm')).toHaveText(S1.name);
    const out = await head(page, 's1').evaluate((row) => {
      const r = row.getBoundingClientRect();
      const bad = [...row.querySelectorAll('.nm, .rn, [data-sub-count]')].filter((e) => { const b = e.getBoundingClientRect(); return b.left < r.left - 0.5 || b.right > r.right + 0.5 || b.bottom > r.bottom + 0.5; }).length;
      const nm = row.querySelector<HTMLElement>('.nm')!;
      return { bad, cut: nm.scrollWidth > nm.clientWidth + 1, page: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect(out).toEqual({ bad: 0, cut: false, page: 0 });
  });
});
