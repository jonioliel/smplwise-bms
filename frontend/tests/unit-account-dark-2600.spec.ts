import { test, expect, type Locator, type Page } from '@playwright/test';
import { SKIN_IDS } from '../src/design/skins';
import { contrastRatio, luminance, over, parseColor, type RGBA } from '../src/design/contrast';
import { installMfaMock, openSecurity } from './mfa-screens-mocks';
import { mockAccount } from './home-account-mocks';

/**
 * ACCOUNT-DARK-2600: "the passkey list in My Account stays light in dark mode". Measured per skin, the list was never light in the dark
 * scheme: the light "dark" pictures came from the TOKENS-LASTUSED-2590 compare harness, which only emulated `prefers-color-scheme`
 * while the installation scheme defaults to "light" (design/apply.ts), so its "dark" captures were the light scheme. This guard keeps
 * the real thing true: with the dark scheme in force, every passkey row of החשבון שלי › אבטחה (the full interface's personal menu, every
 * skin, and the home interface's account sheet) sits on a dark bed, its name reads at >= 4.5:1, and the name field is a dark field; the
 * light scheme stays light. Colours are read from the page (getComputedStyle up the composed tree) and composited here.
 */

const skipTablet = () => test.skip(test.info().project.name === 'tablet', 'desktop + phone');

/** The bed a node is painted on: its own and its ancestors' backgrounds (across shadow hosts) up to the first opaque one, composited. */
async function bed(loc: Locator): Promise<{ bed: RGBA; ink: RGBA }> {
  const raw = await loc.evaluate((el) => {
    const layers: string[] = [];
    let n: Element | null = el;
    while (n) {
      const bg = getComputedStyle(n).backgroundColor;
      layers.push(bg);
      const m = /rgba?\(([^)]+)\)/.exec(bg);
      const a = m ? Number(m[1].split(',')[3] ?? 1) : 0;
      if (a >= 1) break;
      n = n.parentElement ?? ((n.getRootNode() as ShadowRoot).host ?? null);
    }
    return { layers, ink: getComputedStyle(el).color };
  });
  let acc: RGBA = [255, 255, 255, 1]; // nothing opaque found: the page white (the worst case for a dark claim)
  for (const c of raw.layers.slice().reverse()) {
    const p = parseColor(c);
    if (p && p[3] > 0) acc = over(p, acc);
  }
  const ink = parseColor(raw.ink);
  if (!ink) throw new Error(`cannot parse ${raw.ink}`);
  return { bed: acc, ink: over(ink, acc) };
}

async function expectScheme(page: Page, rows: Locator, field: Locator, scheme: 'light' | 'dark', what: string) {
  await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
  const n = await rows.count();
  expect(n, `${what}: passkey rows`).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const { bed: b, ink } = await bed(rows.nth(i));
    if (scheme === 'dark') expect(luminance(b), `${what}: row ${i} bed ${b.map((x) => Math.round(x)).join(',')} is dark`).toBeLessThan(0.1);
    else expect(luminance(b), `${what}: row ${i} bed ${b.map((x) => Math.round(x)).join(',')} is light`).toBeGreaterThan(0.6);
    expect(contrastRatio(ink, b), `${what}: row ${i} name contrast`).toBeGreaterThanOrEqual(4.5);
  }
  const f = await bed(field);
  if (scheme === 'dark') expect(luminance(f.bed), `${what}: name field is dark`).toBeLessThan(0.1);
  else expect(luminance(f.bed), `${what}: name field is light`).toBeGreaterThan(0.6);
}

for (const skin of SKIN_IDS) {
  for (const scheme of ['dark', 'light'] as const) {
    test(`My Account › Security, ${skin} ${scheme}: the passkey list follows the scheme`, async ({ page }) => {
      skipTablet();
      await installMfaMock(page);
      const { sec } = await openSecurity(page, `&skin=${skin}&scheme=${scheme}`);
      const pk = sec.locator('sw-passkeys');
      await expect(pk.locator('[data-pk-item]').first()).toBeVisible();
      await expectScheme(page, pk.locator('[data-pk-item]'), pk.locator('[data-pk-add-form] input'), scheme, `${skin}/${scheme}`);
    });
  }
}

test('home interface › My Account, dark home theme: the passkey list is dark', async ({ page }) => {
  skipTablet();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockAccount(page, { now: new Date('2026-11-03T10:00:00+02:00').getTime() });
  await page.route('**/api/v1/home/prefs', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ favourites: {}, layout: { welcomed: true, theme: 'midnight', scheme: 'dark' }, seed: {} }) }),
  );
  await page.goto('/?scheme=dark#/home/r/home');
  const home = page.locator('sw-home');
  await home.waitFor();
  await home.locator('[data-act="menu"]').click();
  await home.locator('[data-home-account]').click();
  const pk = home.locator('[data-sheet="account"] sw-account-security sw-passkeys');
  await expect(pk.locator('[data-pk-item]').first()).toBeVisible();
  await expectScheme(page, pk.locator('[data-pk-item]'), pk.locator('[data-pk-add-form] input'), 'dark', 'home/dark');
});
