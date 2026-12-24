import { expect, test, type Page } from '@playwright/test';
import type { TurnoverAccount, TurnoverPreview } from '../src/api/generated/wire-customer-turnover';
import { TURNOVER, installTurnoverMock } from './customer-turnover-mock';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';

// A11Y-EXTREME-2800: a locked approval of a turnover says on the same screen what holds it - the confirmation itself, or the way to it (invented
// customers only).
//   npx playwright test tests/customer-approval-2790.spec.ts --project=desktop --workers=2

test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'every size is set here'); });

/** A shop with two electricity meters and one of water, everyday names and figures; the two share one gateway, and neither has a reading of that day. */
const shop = (v: TurnoverPreview): TurnoverPreview => {
  const [power, water] = v.accounts as [TurnoverAccount, TurnoverAccount];
  const more = v.missing.filter((m) => m.meter_id).map((m) => ({ ...m, account_id: `${m.account_id ?? ''}-b`, meter_id: `${m.meter_id ?? ''}-b`, text: m.text.replace('412', '412 מחסן') }));
  return { ...v, accounts: [power, { ...power, id: `${power.id}-b`, name: `${power.name} - מחסן` }, water], missing: [...v.missing, ...more] };
};

async function preview(page: Page, grow: (v: TurnoverPreview) => TurnoverPreview) {
  const st = await installTurnoverMock(page, 'missing');
  const src = st.source;
  st.source = { ...src, preview: async (id, ask) => grow(await src.preview(id, ask)) };
  await gotoApp(page, at(TURNOVER));
  await expect(page.locator('[data-stage=choose]')).toBeVisible();
  await page.locator('[data-field=ends]').fill('2026-12-15');
  await page.locator('[data-field=starts]').fill('2026-12-18');
  await expect(page.locator('[data-resident]').first(), 'the residents of the place come after the dates').toBeVisible();
  for (const one of await page.locator('[data-resident]').all()) await one.click();
  await page.locator('[data-look]').click();
  await expect(page.locator('[data-stage=preview]')).toBeVisible();
}

for (const [width, height] of [[360, 740], [1024, 768], [1366, 768]] as const) {
  for (const [what, grow] of [['one meter without a reading', (v: TurnoverPreview) => v], ['three meters, two without a reading', shop]] as const) {
    test(`a locked approval shows what holds it: ${what}, ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await preview(page, grow);
      const [approve, tick, way] = [page.locator('[data-approve]'), page.locator('[data-accept]'), page.locator('[data-waits]')];
      await expect(approve).toBeDisabled();
      const seen = () => tick.evaluate((e) => new Promise<boolean>((done) => new IntersectionObserver(([x], o) => { o.disconnect(); done((x?.intersectionRatio ?? 0) > 0.9); }).observe(e)));
      await expect.poll(async () => (await way.count()) > 0 || (await seen()), 'the confirmation, or the way to it').toBe(true);
      if (await way.count()) {
        await expect(way).toBeInViewport({ ratio: 1 });
        await way.click();
        await expect(tick, 'the way leads to it').toBeInViewport({ ratio: 0.9 });
      }
      await tick.click();
      await expect(approve).toBeEnabled();
      await expect(way, 'nothing holds it any more').toHaveCount(0);
    });
  }
}
