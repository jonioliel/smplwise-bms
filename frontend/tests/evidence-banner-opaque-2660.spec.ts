import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SELECTABLE_SKIN_IDS } from '../src/design/skins';

// WALL-FOLLOWUPS-2660 (docs/changes/WALL-FOLLOWUPS-2660.md; found by RECORDER-DOWN-2641). The system banner lies over the page, and the
// page scrolls under it: its fill was the translucent "soft" status colour alone, so the page's text showed through the banner's own words.
// Here, in every look the picker offers, light and dark, for the red and the orange banner:
//   1. the banner's own pixels do not change by what lies under it (a black-and-white comb put between the page and the banner);
//   2. the real case: a long page scrolled under the banner leaves the banner's picture as it was.
// What it does not prove: a custom palette (the same token is set for it from its own raised surface).

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/WALL-FOLLOWUPS-2660');
const PERMS = ['video.live', 'map.read', 'entity.state.read', 'devices.read', 'alarm.view', 'events.read', 'system.configure', 'sources.configure', 'audit.read'];

type Level = 'error' | 'warning';

async function serve(page: Page, level: () => Level) {
  await page.route('**/api/v1/**', (route: Route) => {
    const p = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'r', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false,
        bootstrap_state: 'done', mode: 'full',
      });
    }
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices', 'health.banner_warnings': 'true' }, can_edit: true, search_allowed: true });
    if (p === 'health/summary') {
      const l = level();
      return json({
        status: l === 'error' ? 'error' : 'warn', level: l, checked_at: '2026-12-14T10:00:00Z', version: 'test', banner_warnings: true,
        items: [{ id: 'storage', status: l === 'error' ? 'error' : 'warn', level: l, label: 'האחסון לא זמין' }],
      });
    }
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  });
}

async function open(page: Page, skin: string, scheme: string, hash = '/devices/building') {
  await page.goto('about:blank');
  await page.goto(`/?design=a&skin=${skin}&scheme=${scheme}#${hash}`);
  await expect(page.locator('sw-app [data-sys-banner]')).toBeVisible({ timeout: 20_000 }); // the first draw, on a busy machine
  expect(await page.evaluate(() => [document.documentElement.getAttribute('data-skin'), document.documentElement.getAttribute('data-theme')])).toEqual([skin, scheme]);
}

/** A comb of black and white lines between the page and the banner: whatever the page could ever put there. */
async function comb(page: Page, on: boolean) {
  await page.evaluate((show) => {
    const root = document.querySelector('sw-app')!.shadowRoot!;
    root.querySelector('[data-test-comb]')?.remove();
    if (!show) return;
    const el = document.createElement('div');
    el.dataset.testComb = '';
    el.style.cssText = 'position:fixed;inset-inline:0;inset-block-start:0;block-size:160px;pointer-events:none;z-index:calc(var(--sw-z-topbar) - 2);background:repeating-linear-gradient(90deg,#000 0 6px,#fff 6px 12px)';
    root.append(el);
  }, on);
}

/** The banner's own picture, without what floats over its end (the search / status corner). */
async function picture(page: Page): Promise<Buffer> {
  const b = (await page.locator('sw-app [data-sys-banner]').boundingBox())!;
  const float = await page.evaluate(() => {
    const el = document.querySelector('sw-app')!.shadowRoot!.querySelector<HTMLElement>('.float');
    const r = el?.getBoundingClientRect();
    return r && r.width ? { left: r.left, right: r.right } : null;
  });
  let x = b.x;
  let right = b.x + b.width;
  if (float) {
    if (float.left - x > right - float.right) right = Math.min(right, float.left - 24); // its shadow too
    else x = Math.max(x, float.right + 24);
  }
  return page.screenshot({ clip: { x: Math.ceil(x), y: Math.ceil(b.y), width: Math.floor(right - x) - 1, height: Math.floor(b.height) - 1 }, animations: 'disabled' });
}

/** Two pictures of the banner alike? The browser may round a blended pixel by one step when it paints again; what shows through a translucent
 * fill is over a hundred. */
async function alike(page: Page, a: Buffer, b: Buffer): Promise<boolean> {
  if (a.equals(b)) return true;
  const most = await page.evaluate(async (pngs) => {
    const [p, q] = await Promise.all(
      pngs.map(async (b64) => {
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/png' }));
        const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
        ctx.drawImage(bitmap, 0, 0);
        return ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
      }),
    );
    if (p.length !== q.length) return 255;
    let max = 0;
    for (let i = 0; i < p.length; i++) max = Math.max(max, Math.abs(p[i] - q[i]));
    return max;
  }, [a.toString('base64'), b.toString('base64')]);
  return most <= 4;
}

async function shot(page: Page, name: string) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCE, `${name}.png`) });
}

for (const skin of SELECTABLE_SKIN_IDS) {
  test(`${skin}: nothing shows through the system banner, red and orange, light and dark`, async ({ page }) => {
    test.setTimeout(120_000); // four whole loads of the app
    let level: Level = 'error';
    await serve(page, () => level);
    const through: string[] = [];
    for (const scheme of ['light', 'dark']) {
      for (const l of ['error', 'warning'] as const) {
        level = l;
        await open(page, skin, scheme);
        await expect(page.locator('sw-app [data-sys-banner]')).toHaveAttribute('data-tone', l);
        await expect(page.locator('sw-app [data-sys-pill]')).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        // something of the page may still arrive between two pictures: what shows through a translucent banner differs every time
        let same = false;
        for (let i = 0; i < 4 && !same; i++) {
          const plain = await picture(page);
          await comb(page, true);
          same = await alike(page, plain, await picture(page));
          await comb(page, false);
        }
        if (!same) through.push(`${scheme} ${l}`);
      }
    }
    expect(through, 'the banner shows what lies under it').toEqual([]);
  });
}

test('a long page scrolled under the red banner leaves the banner as it was', async ({ page }, info) => {
  await serve(page, () => 'error');
  await open(page, 'domus', 'light', '/system/diagnostics?tab=media');
  await expect(page.locator('system-diagnostics [data-set-kiosk-rotate]')).toBeAttached({ timeout: 20_000 });
  await expect(async () => expect(await alike(page, await picture(page), await picture(page))).toBe(true)).toPass({ timeout: 10_000 });
  const before = await picture(page);
  await page.locator('system-diagnostics [data-set-kiosk-rotate]').scrollIntoViewIfNeeded();
  await page.mouse.move(5, 5);
  await expect(async () => expect(await alike(page, await picture(page), await picture(page))).toBe(true)).toPass({ timeout: 10_000 });
  const after = await picture(page);
  await shot(page, `banner-scrolled-${info.project.name}`);
  expect(await alike(page, before, after)).toBe(true);
});
