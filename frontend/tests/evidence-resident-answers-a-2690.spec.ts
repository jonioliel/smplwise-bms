import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';

// TENANTS-ANSWERS-A-2690 evidence: the residents' page's first screen with the owner's answers Q34 / Q35 - our logo, the developer's logo
// (served from the gate's own `logo/` route), the site name and the page's name - each switched on and off, and the slow-network words of
// Q57. The BUILT bundle (npm run build:resident) served by route interception on an invented https origin with the gate's CSP; no server,
// no network. Three sizes (desktop 1440, tablet 1024x768, phone 390).
//   npm run build:resident && npx playwright test -c playwright.resident.config.ts --workers=2 tests/evidence-resident-answers-a-2690.spec.ts
// Pictures: docs/design/evidence/answers-a-2690/<project>-<name>.png (invented data only).
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/answers-a-2690');
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const ORIGIN = 'https://res-demo.arx.example.test';
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const LOGO = '0123456789abcdef.png';
// an invented developer logo (a plain navy plate), made for this test
const LOGO_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAGAAAAAgCAIAAABiouoDAAAAT0lEQVR4nO3QQQ0AIBDAsFOAFsTgXwsO+LJHkwlYOmsfPZrvB/EAAQIECFA4QIAAAQIUDhAgQIAAhQMECBAgQOEAAQIECFA4QIAAAQIU7gKaj9hb/493CwAAAABJRU5ErkJggg==', 'base64');
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

interface Face { page_name: string; show_site_name: boolean; ours: boolean; developer: boolean; slowStart?: boolean }

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function serve(page: Page, f: Face): Promise<{ logoAsked: number }> {
  const seen = { logoAsked: 0 };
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
    if (p === `/home/logo/${LOGO}`) {
      seen.logoAsked += 1;
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable' }, body: LOGO_PNG });
    }
    if (p === '/home/api/building') {
      return json(route, 200, {
        building: 'מגדל האלה', organization: f.show_site_name ? 'פארק המגדלים לדוגמה' : '', kind: 'residential', lang: 'he',
        page_name: f.page_name, show_site_name: f.show_site_name, logos: { ours: f.ours, developer: f.developer ? LOGO : null },
        timeouts: { request_ms: 1000, slow_ms: 1000, upload_ms: 10000 },
      });
    }
    if (p === '/home/api/session') return json(route, 401, { code: 'credential_invalid' }); // a browser not paired yet
    if (p === '/home/api/pair/start' && f.slowStart) return; // never answered: the page stops waiting by itself (Q57)
    return json(route, 404, { code: 'not_found' });
  });
  return seen;
}

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${info.project.name}-${name}.png`) });
}

async function noScroll(page: Page): Promise<void> {
  const over = await page.evaluate(() => [document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth,
    document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight]);
  expect(over[0], 'nothing scrolls sideways').toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page, 'the first screen');
  expect(over[1], 'the first screen fits without scrolling').toBeLessThanOrEqual(1);
}

test('Q35: the first screen with our logo, the developer\'s logo from the gate and the site name; Q34: the page\'s name is the title', async ({ page }, info) => {
  const seen = await serve(page, { page_name: 'הבית במגדלים', show_site_name: true, ours: true, developer: true });
  await page.goto(`${ORIGIN}/home/#${LINK}`);
  const first = page.locator('[data-screen="first"]');
  await expect(first.locator('h1')).toHaveText('מגדל האלה');
  await expect(first.locator('[data-logos] svg.sw-logo')).toBeVisible();
  await expect(first.locator('[data-logos] img.dev-logo')).toBeVisible();
  await expect(first.locator('[data-logos] img.dev-logo')).toHaveAttribute('src', `/home/logo/${LOGO}`);
  await expect(first.locator('[data-site-name]')).toHaveText('פארק המגדלים לדוגמה');
  await expect(page).toHaveTitle('הבית במגדלים');
  expect(seen.logoAsked).toBeGreaterThan(0);
  await noScroll(page);
  await shot(page, info, 'first-logos-on');
});

test('Q35: each part switched off - no logo is asked for, no site name; the building mark stands in; the default page name', async ({ page }, info) => {
  const seen = await serve(page, { page_name: '', show_site_name: false, ours: false, developer: false });
  await page.goto(`${ORIGIN}/home/#${LINK}`);
  const first = page.locator('[data-screen="first"]');
  await expect(first.locator('h1')).toHaveText('מגדל האלה');
  await expect(first.locator('[data-logos]')).toHaveCount(0);
  await expect(first.locator('.mark')).toBeVisible();
  await expect(first.locator('[data-site-name]')).toHaveCount(0);
  await expect(page).toHaveTitle('הבניין שלי');
  expect(seen.logoAsked).toBe(0);
  await noScroll(page);
  await shot(page, info, 'first-logos-off');
});

test('Q57: a code request the gate never answers stops after the gate\'s wait and says the network is slow', async ({ page }, info) => {
  await serve(page, { page_name: '', show_site_name: true, ours: true, developer: false, slowStart: true });
  await page.goto(`${ORIGIN}/home/#${LINK}`);
  const first = page.locator('[data-screen="first"]');
  await first.locator('#res-phone').fill('050-1234567');
  await first.locator('[data-action="send-code"]').click();
  await expect(page.getByText('הרשת איטית והבקשה לא הגיעה בזמן')).toBeVisible({ timeout: 20_000 });
  await noScroll(page);
  await shot(page, info, 'first-too-slow');
});
