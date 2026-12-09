import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// WEBRTC-REACH-2590 (docs/changes/WEBRTC-REACH-2590.md): "WebRTC מחוץ לאתר" inside הגדרות › וידאו ומדיה › שירות וידאו, against a MOCKED
// /api/v1/system/video-services/webrtc-reach (demo mode; the card itself shows "נתוני הדגמה" there, so the component is mounted on the
// media tab once its chunk defined it). Proves: the verdict badge and sentence, the address KINDS (never an address), the fallback
// line, the numbered steps with the port, "בדיקה מחדש" asks with fresh=true. Screenshots (desktop + phone, light + dark) go to
// test-results/webrtc-reach-2590/ for the before/after compare page. What it does not prove: a real go2rtc configuration or a real
// ICE timeout (lab check).
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/webrtc-reach-2590');
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 860 };

const FIELD = {
  verdict: 'inside_only',
  steps: ['forward_port', 'add_candidate', 'turn_relay'],
  notes: [],
  listen_port: 8555,
  configured_classes: [],
  turn: false,
  config: { state: 'read', webrtc_section: false, candidates: 0, ice_servers: 0 },
  observed: {
    sessions: 4,
    last_at: '2026-12-08T09:00:00Z',
    classes: { private: 3, cgnat_vpn: 1, public_random: 1 },
    ice_timeouts: { local: 1, remote: 3 },
    ice_timeout_viewers: 2,
    last_ice_timeout_at: { local: '2026-12-08T09:00:00Z', remote: '2026-12-08T09:05:00Z' },
  },
};
const FIXED = { ...FIELD, verdict: 'outside_ok', steps: ['check_forward'], configured_classes: ['public_fixed'],
  config: { state: 'read', webrtc_section: true, candidates: 1, ice_servers: 1 },
  observed: { ...FIELD.observed, classes: { private: 3, public_fixed: 1 }, ice_timeouts: { local: 0, remote: 0 } } };

async function mock(page: Page, body: unknown, calls: string[]) {
  await page.route('**/api/v1/system/video-services/webrtc-reach**', (route: Route) => {
    calls.push(new URL(route.request().url()).search);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
}

async function mount(page: Page) {
  await page.goto('about:blank');
  await page.goto('/?design=a#/system/diagnostics?tab=media');
  await page.locator('sw-app').waitFor();
  await page.evaluate(async () => {
    await customElements.whenDefined('sw-webrtc-reach'); // defined by the media tab's chunk (screens/system-diagnostics-media.ts)
    const el = document.createElement('sw-webrtc-reach');
    el.id = 'reach';
    el.dir = 'rtl';
    el.style.cssText = 'position:fixed;inset:20px auto auto 20px;width:min(620px, calc(100vw - 64px));box-sizing:border-box;z-index:99999;background:var(--sw-surface, #fff);padding:12px';
    document.body.append(el);
  });
}

test('the field case: inside only, address kinds only, the fallback line, three steps with the port; "check again" is fresh', async ({ page }) => {
  const calls: string[] = [];
  await mock(page, FIELD, calls);
  await mount(page);
  const card = page.locator('#reach [data-webrtc-reach="inside_only"]');
  await expect(card).toBeVisible({ timeout: 15000 });
  await expect(card.locator('[data-reach-text]')).toContainText('רק בתוך רשת האתר');
  await expect(card.locator('[data-reach-class]')).toHaveCount(3);
  await expect(card.locator('[data-reach-class="public_random"]')).toContainText('שער אקראי');
  await expect(card.locator('[data-reach-fallbacks]')).toContainText('3');
  await expect(card.locator('[data-reach-step]')).toHaveCount(3);
  await expect(card.locator('[data-reach-step="add_candidate"]')).toContainText('stun:8555');
  const text = await card.innerText();
  expect(text).not.toMatch(/\b\d{1,3}(\.\d{1,3}){3}\b/); // never an address
  await card.locator('[data-reach-refresh]').click();
  await expect.poll(() => calls.includes('?fresh=true')).toBe(true);
});

test('a public address on the WebRTC port: reachable, one step', async ({ page }) => {
  await mock(page, FIXED, []);
  await mount(page);
  const card = page.locator('#reach [data-webrtc-reach="outside_ok"]');
  await expect(card).toBeVisible({ timeout: 15000 });
  await expect(card.locator('[data-reach-class="public_fixed"]')).toHaveAttribute('data-outside', '');
  await expect(card.locator('[data-reach-step]')).toHaveCount(1);
  await expect(card.locator('[data-reach-fallbacks]')).toHaveCount(0);
});

for (const scheme of ['light', 'dark'] as const) {
  for (const [label, size] of [['desktop', DESKTOP], ['phone', PHONE]] as const) {
    test(`screenshot ${label} ${scheme}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await mock(page, FIELD, []);
      await mount(page);
      const card = page.locator('#reach [data-webrtc-reach="inside_only"]');
      await expect(card).toBeVisible({ timeout: 15000 });
      fs.mkdirSync(OUT, { recursive: true });
      await page.locator('#reach').screenshot({ path: path.join(OUT, `reach-${label}-${scheme}.png`) });
    });
  }
}
