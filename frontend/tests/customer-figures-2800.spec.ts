import { expect, test } from '@playwright/test';
import { CUSTOMERS } from '../src/customer-card/fixtures';
import { bills } from './customer-card-bills-mock';
import { residents } from './customer-card-residents-mock';
import { unitWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';

// A11Y-EXTREME-2800: a phone number and a consumption are whole wherever a customer is shown (invented customers only).
//   npx playwright test tests/customer-figures-2800.spec.ts --project=desktop --workers=2

/** The strip names a month of last year with its year, so its labels are longer from 1 January. */
const WHEN = [['', ''], [', in January', '2027-01-05']] as const;

test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'every size is set here'); });

for (const [width, height] of [[360, 740], [768, 1024], [1024, 768], [1366, 768]] as const) {
  test(`an international phone number is whole in the list of the customers, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const mock = await bills(page);
    for (const c of CUSTOMERS) mock.change(`e-${c.id}`, { phone: '+972-50-555-0142' });
    await gotoApp(page, at('/infra/electricity/customers'));
    const row = page.locator('customer-list-view [data-customer-row]').first();
    await expect(row).toContainText('+972-50-555-0142');
    const cut = await page.locator('customer-list-view [data-customer-row]').evaluateAll((rows) => rows.flatMap((r) => {
      const box = r.getBoundingClientRect();
      return [...r.querySelectorAll('bdi')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.left < box.left || b.right > box.right); }).map((e) => e.textContent);
    }));
    expect(cut).toEqual([]);
  });

  for (const [what, amount] of [['a shop', '98214030.55'], ['a flat', '412.4']] as const) for (const [when, today] of WHEN) {
    test(`the last consumption has its figure and its unit over the residents of a unit, ${what}, ${width}x${height}${when}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await residents(page, true, 'he', ['energy.view', 'energy.bills', 'energy.manage', 'water.view', 'water.manage', 'water.bills']);
      if (today) await page.clock.setFixedTime(new Date(`${today}T10:00:00+02:00`));
      const w = unitWire('u412');
      await page.route('**/api/v1/customers/units/u412', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...w, bills: { to_pay: '1595222.95', open: 60, late: 3 }, use: { power: { ends_on: '2026-11-30', amount }, water: null } }) }));
      await gotoApp(page, at('/tenants/residents?building=b1&unit=u412'));
      const strip = page.locator('customer-unit-strip');
      await expect(strip).toContainText('1,595,222.95');
      const { cut, text } = await strip.evaluate(async (host) => {
        const el = host as HTMLElement & { tight: boolean; updateComplete: Promise<unknown> };
        el.tight = false; // with all the figures, before it measures its room again
        await el.updateComplete;
        const long = [...(el.shadowRoot?.querySelectorAll<HTMLElement>('dd') ?? [])].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `${e.textContent?.trim()} (${e.scrollWidth} in ${e.clientWidth})`);
        return { cut: long, text: el.shadowRoot?.textContent ?? '' };
      });
      expect(cut).toEqual([]);
      expect(text, 'the month as this day writes it').toContain(today ? 'נובמבר 2026' : 'נובמבר');
    });
  }
}
