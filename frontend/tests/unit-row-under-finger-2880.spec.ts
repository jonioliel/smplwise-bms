import { expect, test, type Locator, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ROW-UNDER-FINGER-2880: a list of alerts is read again by itself, newest first, and every row has a key that acknowledges. An alert that comes in moves the rows: a press meant
// for one alert must never acknowledge another, and the alert whose key was under the finger stays shown as it was, not acknowledged. The whole elements on a mocked page, with a
// real mouse and a real finger; the names are invented.
//   npx playwright test -c playwright.unit.config.ts tests/unit-row-under-finger-2880.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', hasTouch: true });
const TESTS = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const SETTLE_MS = 700; // components/press-settle.ts
type Item = Record<string, unknown> & { id: string };
const num = (id: string) => Number(id.slice(1));
const at = (n: number) => `2026-12-31T08:${String(n).padStart(2, '0')}:00Z`;

interface Place { tag: string; props: Record<string, unknown>; list: string; make(n: number): Item; answer(items: Item[]): unknown; done(x: Item): Partial<Item>; key: string; row(id: string): string;
  /** opens the alert of a row, as a person does; `inside`: the key that acknowledges it there */
  enter(page: Page, row: Locator): Promise<unknown>; inside: string }
const WATER: Place = {
  tag: 'water-alerts-page', props: {}, list: '/infra/water/events', key: '[data-ack]', row: (id) => `[data-alert="${id}"]:visible`,
  make: (n) => ({ id: `e${n}`, meter_id: `m${n}`, meter_name: `מונה ${n}`, area_id: null, area_name: `אזור ${n}`, floor_name: null, place: null, kind: 'continuous', opened_at: at(n), closed_at: null, acked_at: null,
    acked_by: null, snoozed_until: null, value: 12, threshold: 5, unit: 'l/h', can_ack: true, can_snooze: true, state: 'open' }),
  answer: (items) => ({ items, summary: { open: items.length, acked: 0, last_7d: 0, open_leaks: 0, snoozed: 0, closed_7d: 0 }, next_cursor: null }),
  done: () => ({ can_ack: false, acked_at: at(30) }),
  enter: async (page, row) => {
    await row.getByText('מונה').first().click();
    await page.evaluate(() => { const at = new URLSearchParams(location.hash.split('?')[1]); if (at.get('meter')) Object.assign((window as unknown as { placed: object }).placed, { params: at }); });
  },
  inside: 'water-meter-card [data-ack]',
};
const METER = (n: number) => ({ id: `m${n}`, display_name: `מונה ${n}`, medium: 'water', kind: 'sub', unit: 'L', device_name: `מונה ${n}`, area_id: null, area_name: `אזור ${n}`, floor_id: null, floor_name: null,
  status: 'active', status_reason: null, max_flow_lph: 4000, revision: 1, created_at: at(0), retired_at: null, muted_until: null, state: 'reporting', last_report_at: at(1), value_l: 1000, today_l: 10, month_l: 100,
  source_ref: `sensor.m${n}`, epochs: [] });
const GENERATOR: Place = {
  tag: 'gen-alerts-page', props: { device: { id: 'g1', name: 'גנרטור', alert_types: [] }, mode: 'alerts' }, list: '/generator/alerts', key: '[data-ack]', row: (id) => `[data-alert="${id}"]`,
  make: (n) => ({ id: `e${n}`, device_id: 'g1', type: 'fuel_low', title: `התראה ${n}`, severity: 'alert', state: 'open', raised_at: at(n), last_at: at(n), closed_at: null, acknowledged: false, acked_at: null, acked_by: null,
    ack_note: null, count: 1 }),
  answer: (alerts) => ({ alerts, next_before: null }),
  done: () => ({ acknowledged: true, acked_at: at(30) }),
  enter: async (page, row) => {
    await row.locator('[data-alert-open]').click();
    await page.evaluate(() => { const id = /e\d+/.exec(location.hash)?.[0]; if (id) Object.assign((window as unknown as { placed: object }).placed, { alertId: id }); });
  },
  inside: '[data-ack-detail]',
};
const CENTER: Place = {
  tag: 'notify-center', props: { open: true }, list: '/notifications', key: '[data-row-act="ack"]', row: (id) => `[data-notify-row="${id}"]`,
  make: (n) => ({ id: `e${n}`, source: 'camera.offline', category: 'device_faults', severity: 'alert', title: `התראה ${n}`, body: '', subject: { kind: 'camera', id: `c${n}`, area_id: null }, link: null, count: 1, first_at: at(n),
    last_at: at(n), state: 'open', acked_at: null, acked_by_display: null, resolved_at: null, me: { read_at: at(20), snoozed_until: null }, can_ack: true, has_snapshot: false, door: null, timeline: [], my_deliveries: [] }),
  answer: (notifications) => ({ notifications, next_before: null }),
  done: () => ({ state: 'acked', acked_at: at(30), can_ack: false }),
  enter: (_page, row) => row.locator('[data-row-open]').click(),
  inside: '[data-detail-act="ack"]',
};

const PERMS = ['water.view', 'water.ack', 'generator.view'];
const ME = { user: { id: 'u1', username: 'dana', display_name: 'דנה', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'operator', role_name: 'מפעיל', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }], permissions_installation: PERMS, permissions_any: PERMS,
  has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full', modules: {} };
let script = '';
async function boot(page: Page, width: number, answer: (path: string, meter: string | null) => unknown) {
  script ||= (await build({
    stdin: { contents: `import './design/boot';
import './screens/water/page-alerts';
import './generator/gen-alerts-page';
import './components/notify-center';
import './shift/shift-alert';
import { notifyStore } from './components/notify-store';
import { loadSession } from './api/session';
import { refreshWaterVisibility } from './water/access';
window.ready = async () => { await loadSession(); await refreshWaterVisibility(); };
window.again = () => { const el = window.placed; return el.tagName === 'NOTIFY-CENTER' ? notifyStore.reloadQuiet() : el.load(el.tagName === 'GEN-ALERTS-PAGE'); };`, resolveDir: path.join(TESTS, '../src'), loader: 'js' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(TESTS, '../tsconfig.json'), logLevel: 'error',
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/arx/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  })).outputFiles[0].text;
  const css = readFileSync(path.join(TESTS, '../src/styles/base.css'), 'utf8');
  await page.setViewportSize({ width, height: 900 });
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, (r) => {
    const { pathname: p, searchParams } = new URL(r.request().url());
    if (p === '/arx/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="he" dir="rtl"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body style="margin:0"></body></html>` });
    const body = p.endsWith('/v1/me') ? ME : answer(p, searchParams.get('meter_id'));
    return r.fulfill({ status: body ? 200 : 404, contentType: 'application/json', body: JSON.stringify(body ?? { code: 'not_found' }) });
  });
  await page.goto(`${ORIGIN}/arx/`);
  await page.addScriptTag({ content: script, type: 'module' });
  await page.waitForFunction(() => 'again' in window);
}
const put = (page: Page, tag: string, props: Record<string, unknown>) =>
  page.evaluate(([t, x]) => { const el = Object.assign(document.createElement(t), x); Object.assign(window, { placed: el }); document.body.append(el); }, [tag, props] as const);

/** The list with alerts 5..1; `come(n)` lets alert n in at the head and `gone(n)` takes one away, each read by the list's own next read. */
async function open(page: Page, place: Place, width: number) {
  let list = [5, 4, 3, 2, 1].map(place.make);
  const acked: string[] = [];
  await boot(page, width, (p, meter) => {
    const id = /\/(e\d+)\/ack$/.exec(p)?.[1];
    if (id) {
      acked.push(id);
      list = list.map((x) => (x.id === id ? { ...x, ...place.done(x) } : x));
      return list.find((x) => x.id === id) ?? place.make(num(id));
    }
    const one = /\/generator\/alerts\/(e\d+)$/.exec(p)?.[1], m = /\/infra\/water\/meters\/m(\d+)$/.exec(p)?.[1];
    if (one) return { ...list.find((x) => x.id === one), device_name: 'גנרטור', timeline: [], snapshot: {}, muted_until: null };
    if (m) return METER(Number(m));
    return p.endsWith(place.list) ? place.answer(meter ? list.filter((x) => x['meter_id'] === meter) : list) : p.endsWith('/infra/water/status') ? { enabled: true, can_view: true, can_ack: true } : null;
  });
  await page.evaluate(() => (window as unknown as { ready(): Promise<unknown> }).ready());
  await put(page, place.tag, place.props);
  const row = (n: number) => page.locator(place.row(`e${n}`));
  const key = (n: number) => row(n).locator(place.key);
  const again = () => page.evaluate(() => (window as unknown as { again(): Promise<void> }).again());
  const come = async (n: number) => {
    list = [place.make(n), ...list];
    await again();
    await expect(row(n), 'the new alert is shown at once').toBeVisible();
  };
  const gone = async (n: number) => {
    list = list.filter((x) => x.id !== `e${n}`);
    await again();
    await expect(row(n)).toHaveCount(0);
  };
  /** alert after alert, one every half second, until `until`; how long each took to be drawn. `seen: false`: something is open over the list, so only the list's own reads go on */
  const stream = async (from: number, until: (n: number) => boolean, seen = true) => {
    const shown: number[] = [];
    for (let n = from; !until(n); n++) {
      const began = Date.now();
      if (seen) await come(n);
      else {
        list = [place.make(n), ...list];
        await again();
      }
      shown.push(Date.now() - began);
      await pass(page, Math.max(0, 500 - (Date.now() - began)));
    }
    return shown;
  };
  const middle = async (n: number) => {
    const b = (await key(n).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  await expect(row(3)).toBeVisible();
  return { acked, row, key, come, gone, middle, stream };
}
/** Time that passes with nothing to wait for: a request that must not be sent has no event. */
const pass = (page: Page, ms = 300) => page.waitForTimeout(ms); // spec-wait: a press that must do nothing, and a time that a person waits

/** The rows never rest here, so a press on a key in the list does nothing for as long as the stream goes on: the way that stays open is to open the alert and acknowledge it there. */
async function throughStream(page: Page, place: Place, width: number) {
  const { acked, row, stream } = await open(page, place, width);
  const shown = await stream(6, (n) => n > 9);
  expect(Math.max(...shown), `drawn after ${shown.join()} ms`).toBeLessThan(400);
  let over = false;
  const goes = stream(10, (n) => over || n > 40, false);
  await place.enter(page, row(3));
  const key = page.locator(place.inside);
  await expect(key).toBeVisible();
  await pass(page, 1200); // the stream goes on under it
  await key.click();
  await expect.poll(() => acked, 'one alert, the one that was opened').toEqual(['e3']);
  over = true;
  await goes;
}

const LISTS = [['the water table', WATER, 1280], ['the water list of a phone', WATER, 390], ['the generator', GENERATOR, 1280], ['the generator on a phone', GENERATOR, 390]] as const;
for (const [name, place, width] of LISTS) {
  test(`${name}: a press right after the rows moved sends nothing, the alert under it stays not acknowledged, and the next press works`, async ({ page }) => {
    const { acked, row, key, come, middle } = await open(page, place, width);
    const spot = await middle(3);
    const before = await row(4).innerText();
    await page.mouse.move(spot.x, spot.y);
    await come(6);
    expect(Math.abs((await middle(4)).y - spot.y), 'another alert is under the finger now').toBeLessThan(12);
    await page.mouse.click(spot.x, spot.y);
    await pass(page, SETTLE_MS + 200);
    expect(acked).toEqual([]);
    await expect(key(4)).toBeEnabled();
    expect(await row(4).innerText(), 'it is shown as it was').toBe(before);
    await page.mouse.click(spot.x, spot.y);
    await expect.poll(() => acked).toEqual(['e4']);
    await expect(key(4)).toHaveCount(0);
  });

  // each of the two begins from a list of its own: on the code before, a mouse that failed never let the finger be tried
  for (const hand of ['a mouse', 'a finger'] as const)
    for (const hold of [0, 50, SETTLE_MS + 300])
      test(`${name}: ${hand} that ${hold ? `is lifted ${hold} ms after` : 'presses right after'} the rows moved under it acknowledges nothing else`, async ({ page }) => {
        const { acked, come, middle } = await open(page, place, width);
        const spot = await middle(3);
        const cdp = await page.context().newCDPSession(page);
        const touch = (type: 'touchStart' | 'touchEnd') => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [spot] : [] });
        const down = () => (hand === 'a finger' ? touch('touchStart') : page.mouse.down());
        const up = () => (hand === 'a finger' ? touch('touchEnd') : page.mouse.up());
        if (hand === 'a mouse') await page.mouse.move(spot.x, spot.y);
        if (hold) await down();
        await come(6);
        if (!hold) await down();
        await pass(page, hold);
        await up();
        await pass(page);
        expect(acked.filter((id) => id !== 'e3')).toEqual([]);
      });

  test(`${name}: while a new alert comes every half second, each is shown at once, and an alert that is opened is acknowledged there`, async ({ page }) => {
    await throughStream(page, place, width);
  });

  test(`${name}: an alert that left moves the rows as well`, async ({ page }) => {
    const { acked, gone, middle } = await open(page, place, width);
    const spot = await middle(3);
    await gone(5);
    await page.mouse.click(spot.x, spot.y);
    await pass(page);
    expect(acked).toEqual([]);
  });

  test(`${name}: the key that has the focus stays the key of its alert`, async ({ page }) => {
    const { acked, key, come } = await open(page, place, width);
    await key(3).locator('button').focus();
    await come(6);
    await page.keyboard.press('Enter');
    await expect.poll(() => acked).toEqual(['e3']);
  });

  test(`${name}: an ordinary press, and a tap, acknowledge their alert`, async ({ page }) => {
    const { acked, key } = await open(page, place, width);
    await key(1).click();
    await expect.poll(() => acked).toEqual(['e1']);
    await expect(key(1)).toHaveCount(0);
    await key(2).tap();
    await expect.poll(() => acked).toEqual(['e1', 'e2']);
  });
}

test('the water table: the snooze key is held in the same way, and its menu stays with its alert', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => { const m = /\/(e\d+)\/snooze$/.exec(r.url()); if (m) sent.push(m[1]); });
  const { row, come } = await open(page, WATER, 1280);
  const b = (await row(3).locator('[data-snooze]').boundingBox())!;
  await come(6);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await pass(page);
  expect(sent).toEqual([]);
});

for (const [name, width] of [['the notifications', 1280], ['the notifications on a phone', 390]] as const) {
  test(`${name}: an open menu stays with its notification, and a press right after the rows moved does nothing`, async ({ page }) => {
    const { acked, row, key, come, middle } = await open(page, CENTER, width);
    await row(3).locator('[data-row-more]').click();
    await expect(key(3)).toBeVisible();
    const was = await middle(3);
    await come(6);
    await expect(page.locator('[data-row-menu]')).toHaveCount(1);
    await expect(key(3)).toBeVisible();
    const spot = await middle(3);
    expect(spot.y - was.y, 'the menu moves with its row, so another choice is under the finger').toBeGreaterThan(20);
    await page.mouse.click(spot.x, spot.y);
    await pass(page);
    expect(acked).toEqual([]);
    await expect(key(3), 'the menu waits for the next press').toBeVisible();
    await pass(page, SETTLE_MS);
    await key(3).click();
    await expect.poll(() => acked).toEqual(['e3']);
    await expect(page.locator('[data-row-menu]')).toHaveCount(0);
  });

  test(`${name}: the menu closes with its notification and does not pass to another`, async ({ page }) => {
    const { acked, row, key, gone } = await open(page, CENTER, width);
    await row(3).locator('[data-row-more]').click();
    await expect(key(3)).toBeVisible();
    await gone(3);
    await expect(page.locator('[data-row-menu]')).toHaveCount(0);
    expect(acked).toEqual([]);
  });

  test(`${name}: while a new one comes every half second, each is shown at once, and a notification that is opened is acknowledged there`, async ({ page }) => {
    await throughStream(page, CENTER, width);
  });

  test(`${name}: the keyboard acknowledges the notification whose menu it opened`, async ({ page }) => {
    const { acked, row, key, come } = await open(page, CENTER, width);
    await row(3).locator('[data-row-more]').click();
    await key(3).focus();
    await come(6);
    await page.keyboard.press('Enter');
    await expect.poll(() => acked).toEqual(['e3']);
  });
}

test('the alert of a shift: its keys wait while another alert takes its place, as before', async ({ page }) => {
  await boot(page, 1280, () => null);
  const one = (id: string) => ({ notification_id: id, title: 'דלת נפתחה', place_name: null, severity: 'critical', kind: 'doors', first_at: at(1), state: 'waiting', people: [], taken_by: null, taken_at: null, next_step: null,
    backup_told_at: null, can_take: true, can_done: true, can_pass: false, pass_to: [], open_by: null });
  await put(page, 'shift-alert', { alert: one('a') });
  const take = page.locator('[data-take]'), done = page.locator('[data-done]');
  await expect(take).toBeEnabled();
  const kept = await page.evaluate(async (next) => {
    const el = document.querySelector('shift-alert') as HTMLElement & { alert: unknown; updateComplete: Promise<unknown> };
    const off = () => ['[data-take]', '[data-done]'].map((q) => (el.shadowRoot!.querySelector(q) as HTMLButtonElement).disabled);
    el.alert = { ...next, notification_id: 'a' }; // the same alert, read again
    await el.updateComplete;
    const same = off();
    const from = performance.now();
    el.alert = next;
    await el.updateComplete;
    const other = off();
    while (off().some(Boolean)) await new Promise((ok) => setTimeout(ok, 10));
    return { same, other, ms: performance.now() - from };
  }, one('b'));
  expect(kept.same).toEqual([false, false]);
  expect(kept.other).toEqual([true, true]);
  expect(kept.ms).toBeGreaterThan(SETTLE_MS - 50);
  expect(kept.ms).toBeLessThan(SETTLE_MS + 500);
  await expect(done).toBeEnabled();
});
