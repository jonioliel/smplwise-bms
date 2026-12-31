import { test, expect, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DEFAULT_SETTINGS, defaultPolicies, type NotifyPolicy } from '../src/api/notifications';

// PASSWORD-CHANGE-2860: Settings > Notifications shows a notice that nobody turns off as a locked row: its name and one sentence, no control. The real
// screen on a mocked same-origin page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-notify-locked-2860.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const V1 = '/arx/api/v1';
const NAMES: Record<string, string> = { 'security.password_changed_by_admin': 'מנהל החליף סיסמה של מנהל אחר', 'security.second_factor_changed': 'שינוי בדרכי האימות של החשבון' };

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  bundled ||= (await build({
    stdin: { contents: "import '../design/boot';\nimport { loadSession } from '../api/session';\nimport '../screens/system-notifications';\nwindow.__ready = loadSession();", resolveDir: path.join(HERE, '../src/arx'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    define: { 'import.meta.env.BASE_URL': '"/arx/"' },
  })).outputFiles[0].text;
  return bundled;
}

async function open(page: Page, lang: 'he' | 'en' = 'he') {
  const first = defaultPolicies();
  const lockout = first.find((p) => p.source === 'security.lockout') as NotifyPolicy;
  const policies = [...first, ...Object.entries(NAMES).map(([source, label]) => ({ ...lockout, source, label, locked: true }))];
  await page.route(`${ORIGIN}/**`, async (route) => {
    const p = new URL(route.request().url()).pathname;
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === '/arx/') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="${lang}" dir="${lang === 'en' ? 'ltr' : 'rtl'}"><head><title>t</title></head><body></body></html>` });
    if (p === `${V1}/me`) return json(200, { user: { id: 'me', username: 'dana', display_name: 'דנה', source: 'ingress' }, has_access: true, permissions_installation: ['notify.manage'], permissions_any: ['notify.manage'] });
    if (p === `${V1}/notify/settings`) return json(200, DEFAULT_SETTINGS());
    if (p === `${V1}/notify/policies`) return json(200, { policies });
    return json(404, { code: 'not_found', user_message: '', details: {} });
  });
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.evaluate(async () => {
    await (window as unknown as { __ready: Promise<unknown> }).__ready;
    document.body.appendChild(document.createElement('system-notifications'));
  });
  await expect(page.locator('[data-lock-row]').first()).toBeVisible();
}

for (const [width, height] of [[1280, 720], [390, 844]]) {
  test(`a locked notice has its name and one sentence, and nothing to press: ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    const rows = page.locator('[data-lock-row]');
    await expect(rows).toHaveCount(2);
    for (const [source, name] of Object.entries(NAMES)) {
      const row = page.locator(`[data-lock-row="${source}"]`);
      await expect(row).toContainText(name);
      await expect(row).toContainText('תמיד פעילה. אי אפשר לכבות אותה או לשנות מי מקבל.');
      expect(await row.evaluate((el) => [...el.querySelectorAll('b, .locked')].filter((x) => x.scrollWidth > x.clientWidth + 1).length)).toBe(0);
    }
    await expect(rows.locator('button, select, input, sw-toggle, sw-field, shift-ring-mark')).toHaveCount(0);
    await expect(page.locator('[data-pol-on="security.lockout"]')).toBeVisible(); // the others keep their controls
    if (process.env.SHOTS_2860) {
      await rows.first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.screenshot({ path: path.join(process.env.SHOTS_2860, `locked-notice-${width}.png`) });
    }
  });
}

test('the sentence reads in English', async ({ page }) => {
  await open(page, 'en');
  await expect(page.locator('[data-lock-row]').first()).toContainText('Always on. It cannot be turned off, and who gets it cannot be changed.');
});
