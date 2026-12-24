import { expect, test, type Page } from '@playwright/test';
import type { TurnoverAccount, TurnoverPreview } from '../src/api/generated/wire-customer-turnover';
import type { DemoState } from '../src/customer-card/turnover-demo';
import { TURNOVER, installTurnoverMock } from './customer-turnover-mock';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';

// A11Y-EXTREME-2800: the preview of a turnover of a shop with three meters (invented customers only) - who goes, who comes, the days and the
// figures are whole.
//   npx playwright test tests/customer-turnover-room-2800.spec.ts --project=desktop --workers=2

test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'every size is set here'); });

/** A shop with two electricity meters and one of water: everyday figures, nothing extreme. */
const shop = (v: TurnoverPreview): TurnoverPreview => {
  const [power, water] = v.accounts as [TurnoverAccount, TurnoverAccount];
  const used = (a: TurnoverAccount, quantity: string): TurnoverAccount => ({ ...a, empty: a.empty ? { ...a.empty, quantity } : a.empty });
  return { ...v, accounts: [used(power, '1214.5'), used({ ...power, id: `${power.id}-b`, name: `${power.name} - מחסן` }, '980.2'), used(water, '12.4')] };
};

async function preview(page: Page, state: DemoState, grow: (v: TurnoverPreview) => TurnoverPreview = (v) => v) {
  const st = await installTurnoverMock(page, state);
  const src = st.source;
  st.source = { ...src, preview: async (id, ask) => grow(await src.preview(id, ask)) };
  await gotoApp(page, at(TURNOVER));
  await expect(page.locator('[data-stage=choose]')).toBeVisible();
  await page.locator('[data-field=ends]').fill('2026-12-15');
  await page.locator('[data-field=starts]').fill('2026-12-18');
  await page.locator('[data-resident]').first().click();
  await page.locator('[data-look]').click();
  await expect(page.locator('[data-stage=preview]')).toBeVisible();
}

for (const [width, height] of [[360, 740], [390, 844], [768, 1024], [1024, 768], [1366, 768]] as const) {
  test(`who goes, who comes and their days are whole above the empty days, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await preview(page, 'preview', shop);
    const got = await page.locator('.over').evaluate((over) => {
      const box = over.getBoundingClientRect();
      const texts = [...over.querySelectorAll('small, .when, .gap, b')].flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()).map((n) => {
        const r = document.createRange();
        r.selectNodeContents(n);
        return { text: n.textContent?.trim() ?? '', rects: [...r.getClientRects()].filter((x) => x.width > 1), side: e.closest('.over > div') };
      }));
      const bad: string[] = [];
      for (const t of texts) if (t.rects.some((r) => r.left < box.left - 1 || r.right > box.right + 1) && !t.side?.querySelector('b')?.textContent?.includes(t.text)) bad.push(`"${t.text}" sticks out`);
      for (const a of texts) for (const b of texts) if (a.side !== b.side && a.text < b.text && a.rects.some((x) => b.rects.some((y) => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2))) bad.push(`"${a.text}" and "${b.text}" lie on each other`);
      const names = [...over.querySelectorAll<HTMLElement>(':scope > div > b')].map((b) => Math.round(b.getBoundingClientRect().width));
      return { bad, names };
    });
    expect(got.bad).toEqual([]);
    expect(Math.min(...got.names), `the room of a name (${got.names.join(', ')})`).toBeGreaterThan(60);
  });

  test(`the days and the consumption of a final bill are whole, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await preview(page, 'preview', shop);
    const cut = await page.locator('[data-final] .tx small').evaluateAll((all) => (all as HTMLElement[]).filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `${e.textContent?.trim()} (${e.scrollWidth} in ${e.clientWidth})`));
    expect(cut).toEqual([]);
  });
}

test('two lists side by side: the keys of each say which list they turn, 1366x768', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await preview(page, 'preview', (v) => {
    const [power] = v.accounts as [TurnoverAccount];
    return { ...v, accounts: Array.from({ length: 9 }, (_, i) => ({ ...power, id: `${power.id}-${i}`, name: `${power.name} ${i + 1}` })) };
  });
  const names = await page.locator('customer-turnover-dialog sw-pager').evaluateAll((all) => all.map((p) => p.shadowRoot?.querySelector('nav')?.getAttribute('aria-label') ?? '').filter(Boolean));
  expect(names.length).toBeGreaterThan(1);
  expect(new Set(names).size, names.join(', ')).toBe(names.length);
  expect(names.join(' ')).toContain('חשבון סופי');
});

test('the list of the empty days closes when the keyboard goes on to the next control', async ({ page }) => {
  await preview(page, 'preview', (v) => {
    const [power] = v.accounts as [TurnoverAccount];
    return { ...v, accounts: Array.from({ length: 3 }, (_, i) => ({ ...power, id: `${power.id}-${i}`, name: `${power.name} ${i + 1}` })) };
  });
  const key = page.locator('.over [data-use]');
  await key.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-uses]')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(key).not.toBeFocused();
  await expect(page.locator('[data-uses]'), 'else Escape would close the whole window behind an open list').toBeHidden();
});

test('a press on the words of the open list of the empty days leaves it open', async ({ page }) => {
  await preview(page, 'preview', (v) => {
    const [power] = v.accounts as [TurnoverAccount];
    return { ...v, accounts: Array.from({ length: 3 }, (_, i) => ({ ...power, id: `${power.id}-${i}`, name: `${power.name} ${i + 1}` })) };
  });
  await page.locator('.over [data-use]').click();
  const list = page.locator('[data-uses]');
  await expect(list).toBeVisible();
  await list.locator('[role=listitem] b').first().click();
  await page.waitForTimeout(300);
  await expect(list, 'a name can be marked and copied').toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(page.locator('.over'), 'the window stays').toBeVisible();
});
