import { expect, test, type Page } from '@playwright/test';
import type { TurnoverAccount, TurnoverPreview } from '../src/api/generated/wire-customer-turnover';
import { emptyUse } from '../src/customer-card/turnover-logic';
import { TURNOVER, installTurnoverMock } from './customer-turnover-mock';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { at } from './page-access-mock';

// A11Y-EXTREME-2800: what the meters counted in the empty days of a turnover - one sum for electricity and one for water at the head of the
// preview, and each account by its name when the sum is pressed (invented customers only).
//   npx playwright test tests/customer-empty-use-2800.spec.ts --project=desktop --workers=2

test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'every size is set here'); });

type Used = Pick<TurnoverAccount, 'id' | 'name' | 'chosen' | 'empty'>;
const period = { from: '2026-12-16', to: '2026-12-17', days: 2 };
const one = (id: string, unit: 'kWh' | 'm3', quantity: string | null, chosen = true): Used => ({ id, name: id, chosen, empty: { period, quantity, unit } });

test('the sum is by unit, an account that stays is left out, and a missing reading is said', () => {
  const use = emptyUse([one('a', 'kWh', '1214.5'), one('b', 'kWh', '980.2'), one('c', 'm3', '12.4'), one('d', 'kWh', '50', false), one('e', 'kWh', null)]);
  expect(use.sums.map((s) => [s.unit, Math.round(s.quantity * 100) / 100])).toEqual([['kWh', 2194.7], ['m3', 12.4]]);
  expect(use.rows.map((r) => r.id)).toEqual(['a', 'b', 'c', 'e']);
  expect([use.many, use.silent]).toEqual([true, true]);
  expect(emptyUse([one('a', 'kWh', '5'), one('c', 'm3', '1')]).many, 'one of each: there is nothing to open').toBe(false);
});

/** Four electricity meters and two of water; one of them has no reading in the empty days. */
const shop = (v: TurnoverPreview): TurnoverPreview => {
  const [power, water] = v.accounts as [TurnoverAccount, TurnoverAccount];
  const of = (a: TurnoverAccount, id: string, name: string, quantity: string | null): TurnoverAccount => ({ ...a, id, name, empty: a.empty ? { ...a.empty, quantity } : a.empty });
  return { ...v, accounts: [of(power, 'p1', 'חנות', '1214.5'), of(power, 'p2', 'מחסן', '980.2'), of(power, 'p3', 'חדר קירור', '3120.75'), of(power, 'p4', 'שלט רחוב', null), of(water, 'w1', 'חנות', '12.4'), of(water, 'w2', 'גינה', '3.15')] };
};

/** One meter of electricity, and one of water when `water` is given. */
const small = (power: string | null, water?: string | null) => (v: TurnoverPreview): TurnoverPreview => {
  const [e, w] = v.accounts as [TurnoverAccount, TurnoverAccount];
  const of = (a: TurnoverAccount, quantity: string | null): TurnoverAccount => ({ ...a, empty: a.empty ? { ...a.empty, quantity } : a.empty });
  return { ...v, accounts: [of(e, power), ...(water === undefined ? [] : [of(w, water)])] };
};
/** The same six accounts, in a turnover at an hour of the day. */
const hour = (v: TurnoverPreview): TurnoverPreview => ({ ...shop(v), ends_time: '10:00', starts_time: '13:00', empty: v.empty && { ...v.empty, from_time: '10:00', to_time: '13:00' } });

async function preview(page: Page, grow = shop, starts = '2026-12-18') {
  const st = await installTurnoverMock(page, 'preview');
  const src = st.source;
  st.source = { ...src, preview: async (id, ask) => grow(await src.preview(id, ask)) };
  await gotoApp(page, at(TURNOVER));
  await page.locator('[data-field=ends]').fill('2026-12-15');
  await page.locator('[data-field=starts]').fill(starts);
  await page.locator('[data-resident]').first().click();
  await page.locator('[data-look]').click();
  await expect(page.locator('[data-stage=preview]')).toBeVisible();
}

for (const [width, height] of [[360, 740], [768, 1024], [1366, 768]] as const) {
  test(`one sum for electricity and one for water, and the accounts by name on a press, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await preview(page);
    const key = page.locator('.over [data-use]');
    await expect(key).toContainText('5,315.45');
    await expect(key).toContainText('15.55');
    await expect(key, 'the sum is not of all the meters, and it says so').toContainText('חסרה קריאה');
    await expect(key).toHaveAttribute('aria-expanded', 'false');
    await key.click();
    await expect(key).toHaveAttribute('aria-expanded', 'true');
    const list = page.locator('[data-uses]');
    await expect(list.getByRole('listitem')).toHaveCount(6);
    await expect(list.getByRole('listitem').nth(3)).toContainText('אין קריאה');
    await settle(page);
    const cut = await list.evaluate((e) => {
      const box = e.getBoundingClientRect();
      const inner = [...e.querySelectorAll<HTMLElement>('b, span')].filter((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth > 0).map((x) => x.textContent?.trim());
      return { inner, out: box.left < 0 || box.right > innerWidth + 1 || box.bottom > innerHeight };
    });
    expect(cut).toEqual({ inner: [], out: false });
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
    await expect(page.locator('[data-stage=preview]'), 'the key closed the list and not the window').toBeVisible();
    await expect(key).toBeFocused();
    await key.click();
    await page.locator('.over .out small').click();
    await expect(list, 'a press elsewhere closes it').toBeHidden();
  });
}

const ALONE = [['electricity with a reading, water without', small('96', null), /^96\s\S+, בלי חשבון · מים: אין קריאה$/], ['electricity alone, without a reading', small(null), /^בלי חשבון · אין קריאה$/],
  ['neither has a reading', small(null, null), /^בלי חשבון · אין קריאה$/], ['both were read, and nothing was used', small('0', '0'), /^בלי חשבון$/]] as const;
for (const [width, height] of [[360, 740], [1366, 768]] as const) {
  for (const [name, grow, text] of ALONE) {
    test(`one meter of a kind says that it has no reading: ${name}, ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await preview(page, grow);
      const gap = page.locator('.over .gap');
      await expect(gap.locator('span').last()).toHaveText(text);
      await expect(gap.locator('[data-use]'), 'there is nothing to open').toHaveCount(0);
      expect(await gap.evaluate((e) => {
        const [me, before, after] = [e, e.previousElementSibling!, e.nextElementSibling!].map((x) => x.getBoundingClientRect()) as [DOMRect, DOMRect, DOMRect];
        const over = (r: DOMRect) => Math.min(me.right, r.right) - Math.max(me.left, r.left) > 1;
        return e.scrollWidth > e.clientWidth + 1 || over(before) || over(after);
      }), 'cut, or over the dates').toBe(false);
    });
  }
}

test('one meter of a kind: before the empty days are over no reading is missing', async ({ page }) => {
  await preview(page, small(null), '2026-12-27');
  await expect(page.locator('.over .gap span').last()).toHaveText('בלי חשבון');
});

test('in a turnover at an hour of the day the list is called empty time, as the head says', async ({ page }) => {
  await preview(page, hour);
  await page.locator('.over [data-use]').click();
  await expect(page.locator('[data-uses]').getByRole('list')).toHaveAccessibleName('זמן ריק');
});
