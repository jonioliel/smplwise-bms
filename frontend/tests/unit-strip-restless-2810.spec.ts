import { expect, test, type Page } from '@playwright/test';
import { residents } from './customer-card-residents-mock';
import { gotoApp } from './helpers/app-ready';
import { serveNumber } from './helpers/new-number-data';
import { at } from './page-access-mock';

// UNIT-STRIP-RESTLESS-2810: the line of the customer over the residents of a unit and the card of a resident under it share one height. The line opens
// when the card keeps all its rows. Each of the two measured the rows by a rule of its own, so in a few heights the line opened, the card said it was
// short, the line closed, the card said it had room, and so on in every frame: no key of the panel could be pressed. Invented data; the built app.
const BILLS = ['energy.view', 'energy.bills', 'water.view', 'water.bills'];

/** The panel by a fifth of a pixel round every height where the line opens or closes, and by four pixels between them; every frame is read, because a
 *  line that opens and closes in turn looks at rest in every second one. */
async function sweep(page: Page, from: number, to: number) {
  return page.evaluate(async ({ from, to }) => {
    const find = (sel: string, r: Document | ShadowRoot = document): HTMLElement | null => {
      const here = r.querySelector<HTMLElement>(sel);
      if (here) return here;
      for (const e of r.querySelectorAll('*')) { const x = e.shadowRoot && find(sel, e.shadowRoot); if (x) return x; }
      return null;
    };
    const screen = find('tenants-residents')!;
    const strip = find('customer-unit-strip')!;
    const card = find('tenants-resident-card')!;
    const frame = () => new Promise((ok) => requestAnimationFrame(ok));
    const restless: string[] = [], cut: string[] = [];
    let most = 0;
    screen.style.flex = 'none';
    const at = async (h: number) => {
      screen.style.blockSize = `${h}px`;
      const line: string[] = [];
      for (let i = 0; i < 20; i++) {
        await frame();
        line.push(strip.hasAttribute('tight') ? 'closed' : 'open');
      }
      const changes = (s: string[]) => s.filter((x, i) => i > 0 && x !== s[i - 1]).length;
      most = Math.max(most, changes(line));
      if (changes(line.slice(8))) restless.push(`${h.toFixed(1)}: line ${strip.getBoundingClientRect().height.toFixed(2)}, card ${card.getBoundingClientRect().height.toFixed(2)}, fit ${card.dataset.fit}, ${changes(line.slice(8))} changes in 12 frames`);
      const inner = card.shadowRoot!.querySelector('.rcard')!;
      if (line.at(-1) === 'open' && (inner.scrollHeight > inner.clientHeight + 1 || (card.dataset.fit ?? '0') !== '0')) cut.push(`${h.toFixed(1)}: ${inner.scrollHeight - inner.clientHeight} px, fit ${card.dataset.fit}`);
      return line.at(-1)!;
    };
    const coarse: [number, string][] = [];
    for (let h = from; h <= to; h += 4) coarse.push([h, await at(h)]);
    const edges = coarse.filter(([, x], i) => i > 0 && x !== coarse[i - 1][1]).map(([h]) => h);
    for (const e of edges.slice(0, 3)) for (let h = e - 8; h <= e + 4; h += 0.2) await at(h);
    return { restless, cut, edges, most };
  }, { from, to });
}

async function open(page: Page, lang: 'he' | 'en', row: boolean) {
  await residents(page, true, lang, BILLS);
  await serveNumber(page, row ? {} : { state: 'none' });
  await gotoApp(page, at('/tenants/residents?building=b1&unit=u412'));
  const card = page.locator('tenants-resident-card [data-tenants-card]');
  await page.locator('tenants-residents').first().waitFor();
  await expect(card).toBeAttached({ timeout: 20_000 });
  if (row) await expect(page.locator('new-number-bills [data-new-number]')).toBeAttached();
  await expect(page.locator('customer-unit-strip [data-customer]').first()).toBeAttached();
}

for (const lang of ['he', 'en'] as const) for (const row of [false, true]) {
  test(`the line of the customer comes to rest in every height, ${lang}, ${row ? 'with' : 'without'} the row of the earlier bills`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, lang, row);
    const got = await sweep(page, 440, 960);
    test.info().annotations.push({ type: 'heights', description: JSON.stringify(got) });
    expect(got.edges.length, 'the heights reach both sides').toBeGreaterThan(0);
    expect(got.restless).toEqual([]);
    expect(got.cut, 'an open line leaves the card whole').toEqual([]);
    expect(got.most, 'one try and back at most').toBeLessThanOrEqual(2);
  });
}

// The address names the unit. The screen used to open the first unit that has residents, and then the named one: a card stood for a moment and was
// taken away, with the key that was pressed on it.
for (const unit of ['u401', 'u412', 'u12']) {
  test(`the unit that the address names opens alone, and is read once: ${unit}`, async ({ page }) => {
    const read: string[] = [];
    page.on('request', (r) => {
      const [, what] = /\/tenants\/(units\/[^/]+\/cards|cards\/[^/]+)$/.exec(new URL(r.url()).pathname) ?? [];
      if (what) read.push(what);
    });
    await residents(page, true, 'he', BILLS);
    await serveNumber(page, { state: 'none' });
    await gotoApp(page, at(`/tenants/residents?building=b1&unit=${unit}`));
    await expect(page.locator(`tenants-resident-card [data-tenants-card="${unit}-0"]`)).toBeAttached({ timeout: 20_000 });
    await page.waitForTimeout(500);
    expect(read).toEqual([`units/${unit}/cards`, `cards/${unit}-0`]);
  });
}
