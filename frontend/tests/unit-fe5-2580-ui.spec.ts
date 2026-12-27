import { test, expect, type Page, type Route } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// FE5-2580 (deep review 2.57 FRONTEND-CORE, fifth pass): the components' behaviour, on the REAL code - bundled with esbuild (as
// unit-fix-fe2-2570-ui.spec.ts) and run on a mocked page (no backend, no dev server); every request is answered by the handler and recorded.
// The bundle imports only modules that exist before the fix too, so the same spec run against the base fails test by test.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fe5-2580-ui.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';

test.use({ serviceWorkers: 'block' });

let bundled = '';
async function bundle(): Promise<string> {
  if (bundled) return bundled;
  const out = await build({
    stdin: {
      contents: [
        "import '../design/boot';",
        "import { html, render } from 'lit';",
        "import * as S from '../api/session';",
        "import { renderLauncher } from '../screens/home-widgets-bv1';",
        "import { refreshWaterVisibility } from '../water/access';",
        "import { waterBarChart } from '../water/ui';",
        "import '../screens/water/page-usage';",
        "import '../screens/water/page-customers';",
        "import '../screens/water/page-meters';",
        "import '../components/sw-dropdown';",
        'Object.assign(window as unknown as Record<string, unknown>, { T: { S, html, render, renderLauncher, refreshWaterVisibility, waterBarChart } });',
      ].join('\n'),
      resolveDir: path.join(HERE, '../src/shell'), loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
    // CUSTOMERS-2790: what a page loads later (the dialog of a turnover) is no part of this bundle. In one file esbuild wraps such a module, and the
    // wrapper of api/electricity-billing.ts then waits for itself through its demo twin (they import each other). The product's build does not wrap.
    plugins: [{ name: 'lazy-parts', setup: (b) => { b.onResolve({ filter: /.*/ }, (a) => (a.kind === 'dynamic-import' ? { path: a.path, external: true } : undefined)); } }],
  });
  bundled = out.outputFiles[0].text;
  return bundled;
}

const PERMS = ['devices.read', 'devices.control', 'scene.manage', 'script.run', 'system.configure', 'water.view', 'water.manage', 'water.ack', 'tickets.view'];
const me = (perms: string[]) => ({
  user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
  permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
  modules: { tickets: true },
});
const fail = (code: string, msg: string, status: number) => ({ status, body: { code, user_message: msg, retryable: false, correlation_id: 'c', details: {} } });

type Sent = { method: string; path: string; body: unknown };
type Answer = { status?: number; body?: unknown } | Promise<{ status?: number; body?: unknown }>;
type Handler = (s: Sent) => Answer | undefined;

async function setup(page: Page, handler: Handler, perms = PERMS): Promise<Sent[]> {
  const sent: Sent[] = [];
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === '/app/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    const p = url.pathname.replace('/app/api/v1/', '') + url.search;
    let body: unknown = null;
    try {
      body = req.postDataJSON();
    } catch {
      body = req.postData() ? 'form' : null;
    }
    const s = { method: req.method(), path: p, body };
    if (p === 'me') return route.fulfill({ contentType: 'application/json', body: JSON.stringify(me(perms)) });
    sent.push(s);
    const a = await handler(s);
    if (a) return route.fulfill({ status: a.status ?? 200, contentType: 'application/json', body: JSON.stringify(a.body ?? {}) });
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }) });
  });
  await page.goto(`${ORIGIN}/app/`);
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => 'T' in window);
  await page.evaluate(async () => {
    await (window as unknown as { T: { S: { loadSession(): Promise<unknown> } } }).T.S.loadSession();
  });
  return sent;
}

function held<T>(): { promise: Promise<T>; release: (v: T) => void } {
  let release: (v: T) => void = () => undefined;
  const promise = new Promise<T>((r) => (release = r));
  return { promise, release };
}

const waterStatus = (over: Record<string, unknown> = {}) => ({ enabled: true, can_view: true, can_manage: true, can_configure: true, can_ack: true, can_bills: false, meters: 1, time_zone: 'Asia/Jerusalem', ...over });
const refreshWater = (page: Page) => page.evaluate(async () => {
  await (window as unknown as { T: { refreshWaterVisibility(): Promise<unknown> } }).T.refreshWaterVisibility();
});


// ------------------------------------------------------------------------------------------------ FE5-04 / FE5-06: the usage page

const hour = (day: string, h: number, litres: number | null) => ({ start: `${day}T${String(h).padStart(2, '0')}:00:00Z`, end: `${day}T${String(h + 1).padStart(2, '0')}:00:00Z`, litres });
// the hours 08:00-14:00 UTC of three days: the first with three silent hours, the second with no reading at all, the third complete
const SERIES = [
  ...[8, 9, 10, 11, 12, 13, 14].map((h) => hour('2026-11-10', h, h < 11 ? null : 100)),
  ...[8, 9, 10, 11, 12, 13, 14].map((h) => hour('2026-11-11', h, null)),
  ...[8, 9, 10, 11, 12, 13, 14].map((h) => hour('2026-11-12', h, 50)),
];
const CONSUMPTION = {
  from: '2026-11-10T00:00:00Z', to: '2026-11-13T00:00:00Z', unit: 'L', total_litres: 700, total: null, previous_total_litres: 600, bucket: '1h', series: SERIES,
  items: [{ meter_id: 'm1', display_name: 'מונה ראשי', kind: 'main', area_name: null, floor_name: null, litres: 700, value: null, coverage: 'partial', source: 'x', previous_litres: 600, share: 1 }],
};
const usageHandler = (events: (kind: string | null) => unknown[] = () => [], csv?: Handler): Handler => (s) => {
  if (s.path === 'infra/water/status') return { body: waterStatus() };
  if (s.path.startsWith('infra/water/consumption.csv')) return csv?.(s);
  if (s.path.startsWith('infra/water/consumption')) return { body: CONSUMPTION };
  if (s.path === 'infra/water/meters') return { body: { items: [] } };
  if (s.path.startsWith('infra/water/events')) return { body: { items: events(new URL(`http://x/${s.path}`).searchParams.get('kind')), summary: { open: 0, acked: 0, last_7d: 0, open_leaks: 0, snoozed: 0 } } };
  return undefined;
};
const openUsage = async (page: Page) => {
  await refreshWater(page);
  await page.evaluate(() => {
    localStorage.setItem('sw.water.usage.range', '30d');
    document.body.append(document.createElement('water-usage-page'));
  });
  await expect(page.locator('water-usage-page [data-usage-chart] svg.chart')).toBeVisible();
};

test('FE5-06: hours with no reading are not zero bars - a silent day is a gap, a partly silent day names its missing hours', async ({ page }) => {
  await setup(page, usageHandler());
  await openUsage(page);
  const chart = page.locator('water-usage-page [data-usage-chart] svg.chart');
  await expect(chart.locator('line.gap')).toHaveCount(1);
  await expect(chart.locator('rect.bar')).toHaveCount(2); // the two measured days only
  const titles = await chart.locator('rect.bar title').allTextContents();
  expect(titles.some((t) => t.includes('3'))).toBe(true); // "3 hours with no reading" on the first day
});

test('FE5-06: the leak days come from the leak alerts asked by kind with the largest page (a burst colours its day, a crowd of other alerts cannot push it out)', async ({ page }) => {
  const sent = await setup(page, usageHandler((kind) => (kind === 'burst' ? [{ id: 'e1', kind: 'burst', opened_at: '2026-11-12T10:00:00Z', meter_id: 'm1' }] : [])));
  await openUsage(page);
  const asked = sent.filter((s) => s.path.startsWith('infra/water/events')).map((s) => new URL(`http://x/${s.path}`).searchParams);
  expect(asked.map((q) => q.get('kind')).sort()).toEqual(['burst', 'night_flow']);
  for (const q of asked) expect(q.get('limit')).toBe('1000');
  await expect(page.locator('water-usage-page [data-usage-chart] svg.chart rect.bar.leak')).toHaveCount(1);
});

test('FE5-04: the CSV goes through the request layer - a refusal is shown on the page with the server sentence', async ({ page }) => {
  const sent = await setup(page, usageHandler(() => [], () => fail('rate_limited', 'יותר מדי ייצואים בדקה', 429)));
  await openUsage(page);
  await page.locator('water-usage-page [data-csv]').click();
  await expect(page.locator('water-usage-page [data-csv-error]')).toContainText('יותר מדי ייצואים בדקה');
  expect(sent.filter((s) => s.path.startsWith('infra/water/consumption.csv'))).toHaveLength(1);
});

// ------------------------------------------------------------------------------------------------ FE5-05: the late next customer number

const CUSTOMER = { id: 'c1', customer_number: '300', name: 'דנה כהן', address: '', phone: '', email: '', tax_id: '', notes: '', revision: 1, account_count: 0 };

test('FE5-05: a late "next customer number" does not overwrite what was typed', async ({ page }) => {
  const gate = held<{ status: number; body: unknown }>();
  await setup(page, (s) => (s.path.endsWith('customers/next-number') ? gate.promise : s.path === 'infra/water/status' ? { body: waterStatus() } : undefined));
  await refreshWater(page);
  await page.evaluate(() => {
    const el = document.createElement('water-customers-page') as HTMLElement & { segments: string[] };
    el.id = 'cust';
    el.segments = ['new'];
    document.body.append(el);
  });
  await page.evaluate(async () => {
    const el = document.getElementById('cust') as unknown as { form: Record<string, string>; updateComplete: Promise<unknown> };
    await el.updateComplete;
    el.form = { ...el.form, customer_number: '77' }; // the person types the number from the paper list
  });
  gate.release({ status: 200, body: { customer_number: '1042' } });
  await page.waitForTimeout(200);
  const no = await page.evaluate(() => (document.getElementById('cust') as unknown as { form: Record<string, string> }).form.customer_number);
  expect(no).toBe('77');
});

test('FE5-05: a late "next customer number" never lands in another customer form', async ({ page }) => {
  const gate = held<{ status: number; body: unknown }>();
  await setup(page, (s) => (s.path.endsWith('customers/next-number') ? gate.promise : s.path === 'infra/water/customers/c1' ? { body: CUSTOMER } : s.path === 'infra/water/status' ? { body: waterStatus() } : undefined));
  await refreshWater(page);
  await page.evaluate(async () => {
    const el = document.createElement('water-customers-page') as HTMLElement & { segments: string[]; updateComplete: Promise<unknown> };
    el.id = 'cust';
    el.segments = ['new'];
    document.body.append(el);
    await el.updateComplete;
    el.segments = ['c1']; // the person closed the sheet and opened an existing customer
    await el.updateComplete;
  });
  await expect.poll(() => page.evaluate(() => (document.getElementById('cust') as unknown as { form: Record<string, string> }).form.name)).toBe('דנה כהן');
  gate.release({ status: 200, body: { customer_number: '1042' } });
  await page.waitForTimeout(200);
  const no = await page.evaluate(() => (document.getElementById('cust') as unknown as { form: Record<string, string> }).form.customer_number);
  expect(no).toBe('300');
});

// ------------------------------------------------------------------------------------------------ FE5-06: the night flow of the meters page

test('FE5-06: the meters page reads the night flows again on every refresh, not only on the first load', async ({ page }) => {
  const sent = await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus() };
    if (s.path.startsWith('infra/water/meters/m9/series')) return { body: { items: [{ start: '2026-11-12T01:00:00Z', end: '2026-11-12T02:00:00Z', litres: 12 }] } };
    return undefined;
  });
  await refreshWater(page);
  const night = await page.evaluate(async () => {
    const el = document.createElement('water-meters-page') as unknown as { afterLoad(initial: boolean, m: unknown[]): Promise<void>; night: Record<string, unknown>; rules: unknown; rulesRead: boolean };
    // RELEASE-2580-TRAIN: on the train the page's window starts unknown (FIX-FE4-2572 FE4-08, `rules: null` until the first load reads it);
    // a refresh (initial = false) comes after that first load, so the window it read is set here
    el.rules = { night_from: '01:00', night_to: '05:00' };
    el.rulesRead = true; // METERS-LIST-SLOW-2820: a refresh reads the rules again only while they were not read
    await el.afterLoad(false, [{ id: 'm9', kind: 'sub', status: 'active', value_l: 5000 }]);
    return el.night;
  });
  expect(night).toEqual({ m9: 12 });
  expect(sent.some((s) => s.path.startsWith('infra/water/meters/m9/series'))).toBe(true);
});

// ------------------------------------------------------------------------------------------------ FE5-07: the chart follows the page direction

test('FE5-07: the water chart draws the oldest bar at the start side of the page - left under dir=ltr, right under dir=rtl', async ({ page }) => {
  await setup(page, () => undefined);
  const xs = await page.evaluate(() => {
    const T = (window as unknown as { T: { render: (t: unknown, c: Element) => void; waterBarChart: (d: unknown[], a: string) => unknown } }).T;
    const data = [1, 2, 3, 4, 5].map((v) => ({ label: String(v), value: v }));
    const out: Record<string, number[]> = {};
    for (const dir of ['ltr', 'rtl']) {
      document.documentElement.dir = dir;
      const box = document.createElement('div');
      document.body.append(box);
      T.render(T.waterBarChart(data, 'c'), box);
      out[dir] = [...box.querySelectorAll('rect.bar')].map((r) => Number(r.getAttribute('x')));
    }
    return out;
  });
  expect(xs.ltr[0]).toBeLessThan(xs.ltr[4]);
  expect(xs.rtl[0]).toBeGreaterThan(xs.rtl[4]);
});
