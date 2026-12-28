import { expect, test, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { mockHome } from './home-simple-mocks';
import { BANNER, installCallsMock, openApp } from './incoming-call-mocks';

// WISKEY-REFUSAL-HE (2.70): a WisKey refusal reaches the operator in Hebrew; the code is never part of the line. Mocked backend only
// (no WisKey, no station, no relay). The answers are the shape the backend sends for a refused release: `intercom_action_refused`
// whose own sentence names WisKey's code, with `details.wiskey_code`. Screenshots (SW_SHOTS=1): docs/design/evidence/WISKEY-REFUSAL-HE.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-wiskey-refusal-he-2700.spec.ts --project=desktop --project=tablet --project=mobile --workers=2

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/WISKEY-REFUSAL-HE');
const shot = async (page: Page, project: string, name: string, el?: ReturnType<Page['locator']>) => {
  if (!process.env.SW_SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await settle(page);
  const file = path.join(SHOTS, `${name}_${project}.png`);
  if (el) await el.screenshot({ path: file, animations: 'disabled' });
  else await page.screenshot({ path: file, animations: 'disabled' });
};

const CODE = /door_exotic_code|rate_limited|[a-z]+_[a-z]+_[a-z_]+/;
const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const refused = (r: Route, code: string) =>
  json(r, { code: 'intercom_action_refused', user_message: `WisKey דחה את הפקודה (${code}). לפי WisKey היא לא בוצעה.`, retryable: false, correlation_id: 'wkref-2700', details: { outcome: 'refused', wiskey_code: code } }, 502);

for (const [code, words] of [['door_exotic_code', 'מסיבה שאינה מוכרת'], ['rate_limited', 'קצב הפקודות']] as const) {
  test(`the incoming-call banner: a refused door (${code}) is Hebrew with no code`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await installCallsMock(page);
    await page.route('**/api/v1/intercom/stations/*/release', (r) => refused(r, code));
    await openApp(page, '#/explore/floors/f0');
    const banner = page.locator(BANNER);
    await expect(banner).toBeVisible({ timeout: 30_000 });
    await banner.locator('[data-call-door="1"]').click();
    await banner.locator('[data-call-door-yes] button').click();
    const line = banner.locator('[data-door-outcome]');
    await expect(line).toHaveAttribute('data-door-outcome', 'refused', { timeout: 15_000 });
    await expect(line).toContainText('WisKey דחה את הפעולה');
    await expect(line).toContainText(words);
    expect(await line.innerText()).not.toMatch(CODE);
    await shot(page, info.project.name, `banner-${code}`, banner);
  });

  test(`the home door: a refused door (${code}) is Hebrew with no code`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await mockHome(page);
    await page.route('**/api/v1/ha/entities/*/actions', (r) => refused(r, code));
    await page.goto('/#/home/doors');
    const home = page.locator('sw-app sw-home');
    await home.waitFor();
    await expect.poll(() => page.evaluate(() => !!document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot?.querySelector('.hs.v2')), { timeout: 30_000 }).toBe(true);
    await home.locator('.drow', { hasText: 'דלת הכניסה' }).locator('[data-act="doorAsk"]').click();
    await home.locator('[data-act="doorOpen"]').click();
    const toast = home.locator('.toast2');
    await expect(toast).toContainText('WisKey דחה את הפעולה', { timeout: 15_000 });
    await expect(toast).toContainText(words);
    expect(await toast.innerText()).not.toMatch(CODE);
    // RELEASE-2700-TRAIN: the refusal sentence wraps inside the screen like the amber line - on the phone it ran past the left edge,
    // cut without an ellipsis (a nowrap line in a grid column that grew with the text). The toast slides in: measure it at rest.
    await settle(page);
    const fit = await toast.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const s = el.querySelector('span') as HTMLElement;
      return { left: r.left, right: r.right, vw: document.documentElement.clientWidth, cut: s.scrollWidth - s.clientWidth };
    });
    expect(fit.left, 'the toast starts inside the screen').toBeGreaterThanOrEqual(0);
    expect(fit.right, 'the toast ends inside the screen').toBeLessThanOrEqual(fit.vw);
    expect(fit.cut, 'the sentence is not cut').toBeLessThanOrEqual(1);
    await shot(page, info.project.name, `home-door-${code}`);
  });
}
