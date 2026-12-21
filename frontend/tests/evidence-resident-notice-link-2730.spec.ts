import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TENANTS-PRIVACY-NOTICE-LINK-2730 evidence: the residents' first screen with the management's privacy notice link - shown when the gate
// sends one (Hebrew and English), absent when it sends none or anything but a safe https address. The BUILT bundle served by route
// interception on an invented https origin with the gate's CSP; no server. Three sizes (desktop 1440, tablet 1024x768, phone 390).
//   npm run build:resident && npx playwright test -c playwright.resident.config.ts --workers=2 tests/evidence-resident-notice-link-2730.spec.ts
// Pictures: docs/design/evidence/notice-link-2730/<project>-<name>.png (invented data only).
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/notice-link-2730');
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const ORIGIN = 'https://res-demo.arx.example.test';
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const NOTICE = 'https://notice.example.test/privacy?lang=he';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function serve(page: Page, notice: unknown): Promise<void> {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === '/home/' || p === '/home/d') {
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(BUNDLE!, 'index.html')) });
    }
    const asset = /^\/home\/assets\/([^/]+)$/.exec(p);
    if (asset) {
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    if (p === '/home/api/building') {
      return json(route, 200, {
        building: 'מגדל האלה', organization: 'פארק המגדלים לדוגמה', kind: 'residential', lang: 'he', page_name: '', show_site_name: true,
        logos: { ours: true, developer: null }, timeouts: { request_ms: 3000, slow_ms: 1500, upload_ms: 30000 }, privacy_notice_url: notice,
      });
    }
    if (p === '/home/api/session') return json(route, 401, { code: 'credential_invalid' });
    return json(route, 404, { code: 'not_found' });
  });
}

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${info.project.name}-${name}.png`) });
}

async function noScroll(page: Page): Promise<void> {
  const over = await page.evaluate(() => [document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth,
    document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight]);
  expect(over[0], 'nothing scrolls sideways').toBeLessThanOrEqual(1);
  expect(over[1], 'the first screen fits without scrolling').toBeLessThanOrEqual(1);
}

test('a set link shows on the first screen, in Hebrew and in English, opens safely and nothing scrolls', async ({ page }, info) => {
  await serve(page, NOTICE);
  await page.goto(`${ORIGIN}/home/#${LINK}`);
  const first = page.locator('[data-screen="first"]');
  const a = first.locator('[data-notice-link]');
  await expect(a).toBeVisible();
  await expect(a).toHaveText('הודעת פרטיות');
  await expect(a).toHaveAttribute('href', NOTICE);
  await expect(a).toHaveAttribute('target', '_blank');
  await expect(a).toHaveAttribute('rel', 'noopener noreferrer');
  await noScroll(page);
  await shot(page, info, 'first-notice-he');
  // RELEASE-2750-TRAIN: since TENANTS-RESIDENT-LANG-AR-RU-2750 the first screen picks its language from a list; the lang-* buttons are in settings
  await first.locator('select[data-action="lang"]').selectOption('en');
  await expect(first.locator('[data-notice-link]')).toHaveText('Privacy notice');
  await noScroll(page);
  await shot(page, info, 'first-notice-en');
});

test('no link, or anything but a safe https address: nothing is shown', async ({ page }, info) => {
  for (const notice of ['', undefined, 'http://notice.example.test/p', 'javascript:alert(1)', 5]) {
    await serve(page, notice);
    await page.goto(`${ORIGIN}/home/#${LINK}`);
    await expect(page.locator('[data-screen="first"] h1')).toHaveText('מגדל האלה');
    await expect(page.locator('[data-notice-link]'), String(notice)).toHaveCount(0);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
  await serve(page, '');
  await page.goto(`${ORIGIN}/home/#${LINK}`);
  await expect(page.locator('[data-screen="first"] h1')).toHaveText('מגדל האלה');
  await noScroll(page);
  await shot(page, info, 'first-no-notice');
});
