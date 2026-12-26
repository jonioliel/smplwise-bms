/**
 * METERS-TILE-UNIT-LINE-2820: the load of a tile in the whole tree of meters stays on one line in larger letters: "kW" is beside the number, or is not shown.
 * `@unit-page-spec`: it needs the invented buildings, as unit-diagram-all-pages-2830.spec.ts does, which says how to run it.
 */
import { expect, test } from '@playwright/test';

test.setTimeout(300_000); // a development server on a busy PC

test('a load of a tile is whole on one line at every width, in ordinary and in larger letters', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?mockup=meters&data=tower#/infra/electricity/control?view=diagram');
  await page.locator('elec-control-page[data-mc-ready]').first().waitFor({ timeout: 120_000 });
  await expect(page.locator('mc-whole a.lf b.num').first()).toBeVisible();
  const seen = await page.locator('mc-whole').evaluate((host) => {
    const from = [...host.shadowRoot!.querySelectorAll<HTMLElement>('a.lf')].find((e) => e.querySelector('b.num:not(.zero)'))!;
    const tile = from.cloneNode(true) as HTMLElement;
    tile.style.cssText = 'position:fixed;inset-block-start:0;inset-inline-start:0;block-size:48px';
    const b = tile.querySelector<HTMLElement>('b.num')!;
    from.parentElement!.append(tile);
    const bad: string[] = [];
    let beside = 0, away = 0;
    for (const size of [14, 17]) {
      tile.style.setProperty('--sw-fs-sm', `${size}px`);
      for (const load of ['4.2', '123.4', '12,345']) {
        b.innerHTML = `${load} <span class="u">kW</span>`;
        for (let px = 84; px <= 160; px += 2) {
          tile.style.inlineSize = `${px}px`;
          const rect = (n: Node) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
          const box = b.getBoundingClientRect(), all = tile.getBoundingClientRect(), number = rect(b.firstChild!), unit = rect(b.querySelector('.u')!);
          const where = `${load} at ${px}px, letters of ${size}px`;
          if (box.height > size * 1.5) bad.push(`${where}: two lines`);
          if (number.left < all.left || number.right > all.right || number.top < box.top - 1 || number.bottom > box.bottom + 1.5) bad.push(`${where}: the number is cut`);
          if (unit.top >= box.bottom - 1) away += 1;
          else if (unit.bottom > box.bottom + 1.5 || unit.left < all.left || unit.right > all.right) bad.push(`${where}: a part of the unit is seen`);
          else beside += 1;
        }
      }
    }
    tile.remove();
    return { bad, beside, away };
  });
  expect(seen.bad).toEqual([]);
  expect(seen.beside, 'the unit is there when there is room').toBeGreaterThan(150);
  expect(seen.away, 'there is a width where the unit does not fit').toBeGreaterThan(0);
});
