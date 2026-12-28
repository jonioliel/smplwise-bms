import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * CAMERA-BIG-CSP-2850: the enlarged picture of a camera card keeps its look when the strict policy of the pages is enforced. The real card, on a mocked page that is served
 * with the policy of the server (read from remote_channel.py). Needs no server: the page is made here.
 */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, '../src');
const ORIGIN = 'http://arx.test';
const SHOTS = process.env.SW_SHOTS || '';

/** The two policies as the server sends them. */
function policies(): { normal: string; strict: string } {
  const py = fs.readFileSync(path.join(HERE, '../../smplwise_vms/backend/smplwise/remote_channel.py'), 'utf8');
  const normal = [...py.slice(py.indexOf('CSP = "; ".join(['), py.indexOf('])', py.indexOf('CSP = "; ".join(['))).matchAll(/"([^";][^"]*)",/g)].map((m) => m[1]).join('; ');
  const [, from, to] = /CSP_STRICT = CSP\.replace\("([^"]+)", "([^"]+)"\)/.exec(py)!;
  expect(normal).toContain(from);
  return { normal, strict: normal.replace(from, to) };
}

let files: Map<string, string> | null = null;
async function bundle(): Promise<Map<string, string>> {
  files ??= new Map((await build({
    stdin: { contents: "import './design/boot';\nimport * as S from './api/session';\nimport './screens/devices-camera-card';\nObject.assign(window, { T: S });", resolveDir: SRC, loader: 'ts', sourcefile: 'app.ts' },
    bundle: true, splitting: true, outdir: SRC, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), logLevel: 'error', entryNames: 'app',
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  })).outputFiles.map((f) => [path.basename(f.path), f.text]));
  return files;
}

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="#5d7f99"/><rect y="430" width="1280" height="290" fill="#6f7a6b"/><rect x="420" y="190" width="440" height="330" fill="#c9b79a"/><rect x="590" y="330" width="100" height="190" fill="#4a3b2d"/></svg>';
const PERMS = ['devices.read', 'live.view', 'cameras.read'];
const ME = {
  user: { id: 'u-1', username: 'user1', display_name: 'משתמש 1', source: 'ingress' }, channel: 'remote', remote: null, active: true, bindings: [], permissions_installation: PERMS, permissions_any: PERMS,
  has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
};

async function openBig(page: Page, policy: string) {
  const parts = await bundle();
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (route) => {
    const p = decodeURI(new URL(route.request().url()).pathname).replace(/^\/app\/(api\/v1\/)?/, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (!p) return route.fulfill({ contentType: 'text/html; charset=utf-8', headers: { 'content-security-policy': policy },
      body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><script type="module" src="/app/app.js"></script></head><body></body></html>' });
    if (parts.has(p)) return route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: parts.get(p)! });
    if (p === 'me') return json(ME);
    if (p === 'settings') return json({ settings: { 'time.zone': 'Asia/Jerusalem' }, can_edit: false, nvr_channels: [], warnings: [] });
    if (p === 'devices/camera-card/resolve') return json({ state: 'live', kind: 'nvr', camera_id: 'cam-1', recorder_id: 'r1', channel: 1, name: 'כניסה ראשית', status: 'online', encoding: null });
    if (/snapshot|still/.test(p)) return route.fulfill({ contentType: 'image/svg+xml', body: PICTURE });
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }, 404);
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.waitForFunction(() => 'T' in window, undefined, { timeout: 45_000 });
  await page.evaluate(async () => {
    const w = window as unknown as { T: { loadSession(): Promise<unknown> }; refused: string[] };
    w.refused = [];
    document.addEventListener('securitypolicyviolation', (e) => w.refused.push(`${e.effectiveDirective} ${e.blockedURI}`));
    await w.T.loadSession();
    const card = Object.assign(document.createElement('devices-camera-card'), { source: { kind: 'nvr', recorder_id: 'r1', channel: 1 } });
    card.style.inlineSize = '320px';
    document.body.append(card);
  });
  await page.locator('[data-camera-expand]').dispatchEvent('click');
  const big = page.locator('[data-camera-big]');
  await expect(big.locator('[data-camera-big-close]')).toBeVisible();
  return big;
}

const look = (el: Element) => {
  const child = getComputedStyle(el.firstElementChild!);
  const box = el.getBoundingClientRect();
  const inner = el.firstElementChild!.getBoundingClientRect();
  return { view: getComputedStyle(el).position, child: child.position, clipped: getComputedStyle(el).overflow, ratio: Math.round((box.width / box.height) * 100) / 100, fills: Math.abs(inner.width - box.width) < 1 && Math.abs(inner.height - box.height) < 1 };
};

for (const [size, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]] as const) {
  for (const kind of ['normal', 'strict'] as const) {
    test(`the enlarged picture keeps its look, ${kind} policy, ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const big = await openBig(page, policies()[kind]);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${kind}-${size}.png`) });
      await expect(big.locator('sw-live-player')).toBeVisible();
      expect(await big.locator('.view').evaluate(look)).toEqual({ view: 'relative', child: 'absolute', clipped: 'hidden', ratio: 1.78, fills: true });
      expect((await page.evaluate(() => (window as unknown as { refused: string[] }).refused)).filter((x) => x.startsWith('style'))).toEqual([]);
      await big.locator('[data-camera-big-close]').click();
      await expect(big).toHaveCount(0);
    });
  }
}
