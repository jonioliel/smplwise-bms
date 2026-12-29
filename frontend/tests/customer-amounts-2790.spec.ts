import { expect, test, type Page } from '@playwright/test';
import { residents } from './customer-card-residents-mock';
import { unitWire } from './customer-card-wire';
import { TURNOVER, installTurnoverMock } from './customer-turnover-mock';
import { gotoApp } from './helpers/app-ready';
import { at } from './page-access-mock';

// A11Y-EXTREME-2800: an amount is never cut. When there is no room for it beside the dates, it goes to the next line whole (invented customers only).
//   npx playwright test tests/customer-amounts-2790.spec.ts --project=desktop --workers=2

const SIZES = [[360, 740], [768, 1024], [1024, 768], [1366, 768]] as const;
/** The strip names a month of last year with its year, so its labels are longer from 1 January. */
const WHEN = [['', ''], [', in January', '2027-01-05']] as const;
const LONG = 'חדר 304 / אגף מזרחי, כניסה מהחצר האחורית ליד המעלית';

/** The amounts under `root` that are not wholly seen: outside a box that cuts them, or broken into two lines. */
const cutAmounts = (page: Page, root: string, tight?: boolean) => page.locator(root).first().evaluate(async (host, on) => {
  if (on !== undefined) { // read before the strip measures its room again
    const strip = host as HTMLElement & { tight: boolean; updateComplete: Promise<unknown> };
    strip.tight = on;
    await strip.updateComplete;
  }
  const bad: string[] = [];
  let seen = 0;
  const up = (e: Element): Element | null => e.assignedSlot ?? e.parentElement ?? ((e.getRootNode() as ShadowRoot).host ?? null);
  const walk = (n: Node) => {
    if (n instanceof Element && n.shadowRoot) walk(n.shadowRoot);
    n.childNodes.forEach(walk);
    if (n.nodeType !== Node.TEXT_NODE || !n.parentElement) return;
    for (const m of (n.textContent ?? '').matchAll(/₪\s?[\d,.]+|[\d,.]+\s?₪/g)) {
      const r = document.createRange();
      r.setStart(n, m.index);
      r.setEnd(n, m.index + m[0].length);
      const box = r.getBoundingClientRect();
      if (!box.width) continue;
      seen += 1;
      if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) bad.push(`${m[0]} is broken into lines`);
      for (let e: Element | null = n.parentElement; e; e = up(e)) {
        if (e.hasAttribute('popover')) break; // the top layer: nothing outside it cuts it
        const look = getComputedStyle(e);
        if (look.overflowX === 'visible' || look.display === 'contents') continue;
        const c = e.getBoundingClientRect();
        if (box.left < c.left - 1 || box.right > c.right + 1) bad.push(`${m[0]} is cut by ${e.localName}.${e.className}`);
      }
    }
  };
  walk(host);
  return { seen, bad, text: host.shadowRoot?.textContent ?? '' };
}, tight);

test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'every size is set here'); });

for (const [width, height] of SIZES) {
  for (const [when, today] of WHEN) {
    test(`what the customer of a unit owes is whole over the residents, ${width}x${height}${when}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await residents(page, true, 'he', ['energy.view', 'energy.bills', 'energy.manage', 'water.view', 'water.manage', 'water.bills']);
      if (today) await page.clock.setFixedTime(new Date(`${today}T10:00:00+02:00`));
      const w = unitWire('u412');
      await page.route('**/api/v1/customers/units/u412', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...w, bills: { to_pay: '1595222.95', open: 60, late: 3 }, use: { power: { ends_on: '2026-11-30', amount: '98214030.55' }, water: null } }) }));
      await gotoApp(page, at('/tenants/residents?building=b1&unit=u412'));
      const strip = page.locator('customer-unit-strip');
      await expect(strip).toContainText('1,595,222.95');
      for (const tight of [false, true]) {
        const got = await cutAmounts(page, 'customer-unit-strip', tight);
        expect(got.seen, 'the amount is there').toBeGreaterThan(0);
        expect(got.bad, tight ? 'in one line' : 'with all the figures').toEqual([]);
        if (!tight) expect(got.text, 'the month as this day writes it').toContain(today ? 'נובמבר 2026' : 'נובמבר'); // in one line there is no month
      }
    });
  }

  test(`the draft of a final bill has its whole amount after a turnover, ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const st = await installTurnoverMock(page, 'preview');
    const src = st.source;
    st.source = {
      ...src,
      preview: async (id, ask) => { const v = await src.preview(id, ask); return { ...v, accounts: v.accounts.map((a) => ({ ...a, name: `${a.name} - ${LONG}`, final: a.final ? { ...a.final, quantity: '9284310.55', total: '1284310.55' } : null })) }; },
      save: async (id, ask) => { const t = await src.save(id, ask); return { ...t, finals: t.finals.map((b, i) => (i ? b : { ...b, total: '1284310.55' })) }; }, // the other one is an everyday amount
    };
    await gotoApp(page, at(TURNOVER));
    await expect(page.locator('[data-stage=choose]')).toBeVisible();
    await page.locator('[data-field=ends]').fill('2026-12-15');
    await page.locator('[data-field=starts]').fill('2026-12-18');
    await page.locator('[data-resident]').first().click();
    await page.locator('[data-look]').click();
    await expect(page.locator('[data-stage=preview]')).toBeVisible();
    const before = await cutAmounts(page, 'customer-turnover-dialog');
    expect(before.seen, 'the amounts are there').toBeGreaterThan(1);
    expect(before.bad, 'before it is approved').toEqual([]);
    await page.locator('[data-approve]').click();
    await expect(page.locator('[data-stage=saved] [data-bill]').first()).toContainText('1,284,310.55');
    const after = await cutAmounts(page, 'customer-turnover-dialog');
    expect(after.seen).toBeGreaterThan(1);
    expect(after.bad, 'after it is saved').toEqual([]);
  });
}
