import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// DASH-CARD-WAKE-2810: the dashboard card in a real browser after the device slept longer than its ingress session. Everything is answered
// here (no app, no server, no Home Assistant): a dashboard page, the card file itself, and a Supervisor that ends a session 15 minutes
// after its last use and answers a page whose session ended with its own 401 text. The clock of the sessions is the test's.
// The rules of the card are in smplwise_vms/backend/tests/lovelace_card_behaviour.cjs; this file proves what only a browser can: the
// cookie, the refused page inside the frame, and that nothing technical is on the screen.
//   npx playwright test -c playwright.unit.config.ts tests/unit-dash-card-wake-2810.spec.ts --workers=1
const HERE = path.dirname(fileURLToPath(import.meta.url));
const CARD = process.env.SW_CARD_FILE || path.resolve(HERE, '../../smplwise_vms/integration/smplwise_bridge/www/smplwise-card.js');
const EVIDENCE = path.resolve(HERE, '../../docs/design/evidence/DASH-CARD-WAKE-2810');
const MINUTE = 60_000;
const VIEWS = [['camera', '/live'], ['map', '/explore/sites'], ['events', '/investigate/events'], ['health', '/system'], ['wall', '/live/wall']] as const;

const DASHBOARD = `<!doctype html><html dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>body{margin:0;padding:16px;background:#f4f6fb;font-family:Arial,sans-serif} ha-card{display:block;background:#fff;border-radius:12px;max-width:720px;margin:auto}</style>
<body><script src="/card.js"></script></body></html>`;
// the page inside the frame: asks once when it opens and again when it is visible, like the product's own screens
const INSIDE = `<!doctype html><html dir="rtl"><meta charset="utf-8"><body><p id="data">...</p><script>
const ask = () => fetch('data').then((r) => { document.getElementById('data').textContent = r.ok ? 'נתונים' : 'אין נתונים'; });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') ask(); }); ask();
</script></body></html>`;

async function dashboard(page: Page, view = 'events') {
  const live = new Map<string, number>();
  const s = { now: 0, up: true, refuseAll: false, calls: [] as string[] };
  const good = (id: string | undefined) => {
    if (s.refuseAll || !id || (live.get(id) ?? -1) < s.now) return false;
    live.set(id, s.now + 15 * MINUTE);
    return true;
  };
  await page.route('http://dash.test/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: DASHBOARD });
    if (url.pathname === '/card.js') return route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: fs.readFileSync(CARD, 'utf8') });
    if (!url.pathname.startsWith('/api/hassio_ingress/w/')) return route.fulfill({ status: 404, body: '' });
    const cookie = (await route.request().allHeaders()).cookie ?? '';
    if (!good(/ingress_session=([^;]+)/.exec(cookie)?.[1])) return route.fulfill({ status: 401, contentType: 'text/plain; charset=utf-8', body: '401: Unauthorized' });
    if (url.pathname.endsWith('/data')) return route.fulfill({ contentType: 'application/json', body: '{}' });
    return route.fulfill({ contentType: 'text/html', body: INSIDE });
  });
  await page.exposeFunction('supervisorAnswers', (msg: { type: string; session?: string }) => {
    if (!s.up) return { lost: true };
    const what = msg.type.split('/').pop()!;
    s.calls.push(what);
    if (what === 'info') return { ok: { ingress_url: '/api/hassio_ingress/w/' } };
    if (what === 'validate_session') return good(msg.session) ? { ok: null } : { refused: true };
    const id = `s${live.size + 1}`;
    live.set(id, s.now + 15 * MINUTE);
    return { ok: { session: id } };
  });
  await page.goto('http://dash.test/');
  await page.evaluate((v) => {
    const ready = new Set<() => void>();
    const w = window as unknown as { supervisorAnswers: (m: unknown) => Promise<{ ok?: unknown; lost?: boolean }>; ready: Set<() => void> };
    w.ready = ready;
    const el = document.createElement('smplwise-card') as HTMLElement & { setConfig: (c: unknown) => void; hass: unknown };
    el.setConfig({ type: 'custom:smplwise-card', view: v, height: 200 });
    el.hass = {
      panels: { x_smplwise_vms: { url_path: 'x_smplwise_vms', config: { addon: 'x_smplwise_vms' } } },
      connection: { addEventListener: (_t: string, fn: () => void) => ready.add(fn), removeEventListener: (_t: string, fn: () => void) => ready.delete(fn) },
      callWS: async (msg: unknown) => {
        const a = await w.supervisorAnswers(msg);
        if (a.lost) throw { type: 'result', success: false, error: { code: 3, message: 'Connection lost' } };
        if (!('ok' in a)) throw { code: 'unknown_error', message: 'Session is not valid' };
        return a.ok;
      },
    };
    document.body.append(el);
  }, view);
  const visible = (state: 'hidden' | 'visible') =>
    page.evaluate((v) => {
      const docs = [document, document.querySelector('smplwise-card')!.shadowRoot!.querySelector('iframe')?.contentDocument].filter(Boolean) as Document[];
      for (const d of docs) Object.defineProperty(d, 'visibilityState', { value: v, configurable: true });
      for (const d of docs.reverse()) d.dispatchEvent(new Event('visibilitychange')); // the page inside asks before the card has renewed
    }, state);
  return {
    s,
    inside: page.frameLocator('smplwise-card iframe'),
    message: page.locator('smplwise-card .msg'),
    sleep: async (minutes: number) => {
      await visible('hidden');
      s.now += minutes * MINUTE;
      s.calls.length = 0;
    },
    back: () => visible('visible'),
    connected: () => page.evaluate(() => (window as unknown as { ready: Set<() => void> }).ready.forEach((fn) => fn())),
  };
}

for (const [view, route] of VIEWS) {
  test(`the ${view} view works again as soon as the person is back`, async ({ page }) => {
    const d = await dashboard(page, view);
    await expect(d.inside.locator('#data')).toHaveText('נתונים');
    await d.sleep(20);
    await d.back();
    await expect(d.inside.locator('#data')).toHaveText('נתונים');
    await expect.poll(() => d.s.calls.join(',')).toBe('validate_session,session');
    await expect(page.locator('smplwise-card iframe')).toHaveAttribute('src', `/api/hassio_ingress/w/#${route}?embed=1`);
    await expect(d.message).toHaveCount(0);
  });
}

test('a frame that shows the refusal of the Supervisor opens again when the connection is back', async ({ page }) => {
  const d = await dashboard(page);
  await expect(d.inside.locator('#data')).toHaveText('נתונים');
  await d.sleep(20);
  d.s.up = false;
  await page.locator('smplwise-card iframe').evaluate((f: HTMLIFrameElement) => f.contentWindow!.location.reload());
  await expect(page.getByText('אין חיבור כרגע')).toBeVisible(); // not the refusal itself
  await expect(d.inside.getByText('401')).toHaveCount(0);
  d.s.up = true;
  await d.connected();
  await expect(d.inside.locator('#data')).toHaveText('נתונים');
});

test('a Supervisor that keeps refusing is asked once, and the card says it in plain words', async ({ page }) => {
  const d = await dashboard(page);
  await expect(d.inside.locator('#data')).toHaveText('נתונים');
  d.s.refuseAll = true;
  d.s.calls.length = 0;
  await page.locator('smplwise-card iframe').evaluate((f: HTMLIFrameElement) => f.contentWindow!.location.reload());
  await expect(d.message).toHaveText('SmplWise Arx: אין חיבור כרגע. התצוגה תחזור לבד.');
  await page.waitForTimeout(1500);
  expect(d.s.calls).toEqual(['session']);
  fs.mkdirSync(EVIDENCE, { recursive: true });
  for (const [width, height] of [[1440, 900], [1024, 768], [390, 844]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: path.join(EVIDENCE, `no-connection-${width}.png`), clip: { x: 0, y: 0, width, height: 120 } });
  }
  d.s.refuseAll = false;
  await d.back();
  await expect(d.inside.locator('#data')).toHaveText('נתונים');
});
