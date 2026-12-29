import { test, expect, type Page, type Route } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// FIX-FE3-2571 (deep review 2.57 FRONTEND-CORE, third pass): the components' behaviour, on the REAL code - bundled with esbuild (as
// unit-fix-fe2-2570-ui.spec.ts) and run on a mocked page (no backend, no dev server); every request is answered by the handler and recorded.
// The bundle imports only modules that exist before the fix too, so the same spec run against the base fails test by test.
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-fe3-2571-ui.spec.ts --workers=1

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
        "import { startRfqQuestions } from '../tickets/rfq-questions-store';",
        "import '../water/ui';",
        "import '../screens/water/page-settings';",
        "import '../screens/water/page-accounts';",
        "import '../components/sw-dropdown';",
        'Object.assign(window as unknown as Record<string, unknown>, { T: { S, html, render, renderLauncher, refreshWaterVisibility, startRfqQuestions } });',
      ].join('\n'),
      resolveDir: path.join(HERE, '../src/shell'), loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
    // RELEASE-2780-TRAIN: electricity-billing.ts and its demo store import each other. The text packs wait at the top level, so the lazy modules
    // of an esbuild bundle that import each other wait for each other for ever (native modules and the product's own build do not). Nothing
    // here opens the demo store, so it is left out.
    plugins: [{
      name: 'without-the-demo-store',
      setup(b) {
        b.onResolve({ filter: /electricity-billing-mock$/ }, () => ({ path: 'demo-store', namespace: 'left-out' }));
        b.onLoad({ filter: /.*/, namespace: 'left-out' }, () => ({ contents: 'module.exports = {};', loader: 'js' }));
      },
    }],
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

// ------------------------------------------------------------------------------------------------ FE3-03: the snooze key without the settings

test('FE3-03: without the snooze settings the key is a plain "נדנוד" (no duration the server may not apply) and sends no minutes', async ({ page }) => {
  await setup(page, () => undefined);
  const fired = await page.evaluate(async () => {
    const el = document.createElement('water-snooze') as HTMLElement & { settings: unknown };
    el.settings = null;
    document.body.append(el);
    const got: unknown[] = [];
    el.addEventListener('snooze', (e) => got.push((e as CustomEvent<{ minutes: unknown }>).detail.minutes));
    await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    const btn = el.shadowRoot?.querySelector<HTMLButtonElement>('button[data-snooze]');
    const text = btn?.textContent?.trim() ?? '';
    btn?.click();
    return { text, got, menu: !!el.shadowRoot?.querySelector('[data-snooze-menu]') };
  });
  expect(fired.text).toBe('נדנוד');
  expect(fired.got).toEqual([null]);
  expect(fired.menu).toBe(false);
});

// ------------------------------------------------------------------------------------------------ FE3-04: unreadable settings are not editable

test('FE3-04: a system-settings holder who cannot READ the snooze settings sees "cannot read", not invented values with a Save', async ({ page }) => {
  const sent = await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus({ can_manage: false, can_configure: true }) };
    if (s.path === 'infra/water/alerts') return fail('forbidden', 'אין הרשאה', 403);
    return undefined;
  });
  await refreshWater(page);
  await page.evaluate(() => {
    const el = document.createElement('water-settings-page') as HTMLElement & { params: URLSearchParams };
    el.params = new URLSearchParams('set=alerts');
    document.body.append(el);
  });
  await expect(page.locator('water-settings-page [data-sn-unreadable]')).toBeVisible();
  await expect(page.locator('water-settings-page [data-sn-save]')).toHaveCount(0);
  await expect(page.locator('water-settings-page [data-sn-chips]')).toHaveCount(0);
  expect(sent.filter((s) => s.method === 'PUT')).toHaveLength(0);
});

// ------------------------------------------------------------------------------------------------ FE3-05: the account edit form

function account(id: string, name: string, revision: number) {
  return {
    id, name, customer: { id: 'c1', customer_number: '1', name: 'לקוח', address: '' }, formula: { ast: { m: 'm1' }, sentence_he: 'מונה 1' },
    tariff: { id: 't1', name: 'תעריף' }, period_months: 1, period_anchor_day: 1, period_anchor_month: 1, first_period_start: '2026-01-01', timezone: 'Asia/Jerusalem',
    auto_mode: 'draft', status: 'active', revision, created_at: '', updated_at: '', next_period: null, last_bill: null, stale_meters: [],
  };
}

test('FE3-05: editing B after A never shows A\'s values; Save is off until B is read and then writes B at B\'s revision', async ({ page }) => {
  const b = held<{ status?: number; body?: unknown }>();
  const sent = await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus() };
    if (s.method === 'GET' && s.path === 'infra/water/accounts/A') return { body: account('A', 'חשבון אלף', 3) };
    if (s.method === 'GET' && s.path === 'infra/water/accounts/B') return b.promise;
    if (s.method === 'PATCH') return { body: account('B', 'חשבון בית', 8) };
    if (/^infra\/water\/(customers|tariffs|meters)/.test(s.path)) return { body: { items: [], total: 0 } };
    return undefined;
  });
  await refreshWater(page);
  await page.evaluate(() => {
    const el = document.createElement('water-accounts-page') as HTMLElement & { segments: string[] };
    el.segments = ['A', 'edit'];
    document.body.append(el);
  });
  const form = page.locator('water-accounts-page [data-account-form]');
  await expect(form.locator('#wa-name')).toHaveValue('חשבון אלף');
  // close, then edit B on a slow link
  await page.evaluate(() => {
    (document.querySelector('water-accounts-page') as HTMLElement & { segments: string[] }).segments = ['B', 'edit'];
  });
  await expect(form.locator('[data-save]')).toHaveAttribute('disabled', '');
  await expect(page.locator('water-accounts-page #wa-name')).toHaveCount(0); // no field shows another account's value meanwhile
  b.release({ body: account('B', 'חשבון בית', 7) });
  await expect(form.locator('#wa-name')).toHaveValue('חשבון בית');
  await form.locator('[data-save]').click();
  await expect.poll(() => sent.filter((s) => s.method === 'PATCH').length).toBe(1);
  const patch = sent.find((s) => s.method === 'PATCH')!;
  expect(patch.path).toBe('infra/water/accounts/B');
  expect(patch.body).toMatchObject({ name: 'חשבון בית', base_revision: 7 });
  expect(sent.filter((s) => s.method === 'POST' && s.path === 'infra/water/accounts')).toHaveLength(0);
});

test('TURNOVER-SEAL-2790: when the server keeps the customer of an account, the form shows its sentence and keeps what was chosen', async ({ page }) => {
  const why = 'בחשבון הזה יש ימים של הלקוח הנוכחי, ולכן לא מחליפים בו את הלקוח. כשלקוח אחר נכנס למקום, עושים "החלפת לקוח" בכרטיס של הלקוח הנוכחי.';
  const sent = await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus() };
    if (s.method === 'GET' && s.path === 'infra/water/accounts/B') return { body: account('B', 'חשבון בית', 7) };
    if (s.method === 'PATCH') return fail('account_other_customer', why, 409);
    if (/^infra\/water\/customers/.test(s.path)) return { body: { items: [{ id: 'c1', customer_number: '1', name: 'לקוח' }, { id: 'c2', customer_number: '2', name: 'לקוח אחר' }], total: 2 } };
    if (/^infra\/water\/(tariffs|meters)/.test(s.path)) return { body: { items: [], total: 0 } };
    return undefined;
  });
  await refreshWater(page);
  await page.evaluate(() => {
    const el = document.createElement('water-accounts-page') as HTMLElement & { segments: string[] };
    el.segments = ['B', 'edit'];
    document.body.append(el);
  });
  const form = page.locator('water-accounts-page [data-account-form]');
  await form.locator('#wa-customer_id').selectOption('c2');
  await form.locator('[data-save]').click();
  await expect(form.locator('.alert.err')).toHaveText(why);
  await expect(form.locator('.alert.err')).toBeInViewport({ ratio: 1 });
  await expect(form.locator('#wa-customer_id')).toHaveValue('c2');
  expect(sent.filter((s) => s.method === 'PATCH').map((s) => (s.body as { customer_id: string }).customer_id)).toEqual(['c2']);
});

test('FE3-05: when the account cannot be read the form says so and Save stays off (never "create" with an id)', async ({ page }) => {
  const sent = await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus() };
    if (s.method === 'GET' && s.path.startsWith('infra/water/accounts/B')) return fail('internal', 'x', 500);
    if (/^infra\/water\/(customers|tariffs|meters)/.test(s.path)) return { body: { items: [], total: 0 } };
    return undefined;
  });
  await refreshWater(page);
  await page.evaluate(() => {
    const el = document.createElement('water-accounts-page') as HTMLElement & { segments: string[] };
    el.segments = ['B', 'edit'];
    document.body.append(el);
  });
  const form = page.locator('water-accounts-page [data-account-form]');
  await expect(form.locator('[data-form-error]')).toBeVisible();
  await expect(form.locator('[data-save]')).toHaveAttribute('disabled', '');
  expect(sent.filter((s) => s.method === 'POST' || s.method === 'PATCH')).toHaveLength(0);
});

// ------------------------------------------------------------------------------------------------ FE3-08: the launcher's unknown note stays

test('FE3-08: the launcher\'s "unknown - check on site" note does not vanish after 4 s; it stays until the next press', async ({ page }) => {
  const scene = { kind: 'scene', id: 'entity:scene.leave', entity_id: 'scene.leave', name: 'יציאה', sensitive: false, unknown_effects: false, targets: [], can: { run: true } };
  await setup(page, (s) => (s.method === 'GET' && s.path.startsWith('automations?') ? { body: { items: [scene], total: 1 } } : undefined));
  await page.route(`${ORIGIN}/app/api/v1/automations/scene/**`, (r) => r.abort('connectionreset'));
  await page.evaluate(() => {
    type TT = { html: (s: TemplateStringsArray, ...v: unknown[]) => unknown; render: (t: unknown, el: HTMLElement) => void; renderLauncher: (...a: unknown[]) => unknown };
    const T = (window as unknown as { T: TT }).T;
    const w = window as unknown as { note: string };
    w.note = '';
    const h = {
      config: { launcher: { items: [{ kind: 'scene', id: 'scene.leave', label: 'יציאה' }] } }, data: {}, now: new Date(), zone: 'Asia/Jerusalem', editing: false, bubble: false, quickAllowed: {},
      shell: (_it: unknown, _c: unknown, _e: unknown, body: unknown) => body, head: () => T.html``, glyph: () => T.html``, emit: () => undefined,
      get launchNote() { return w.note; },
      setLaunchNote: (v: string) => { w.note = v; },
    };
    const st = { busy: new Set<string>(), done: new Set<string>(), taps: { again: () => false, forget: () => undefined } };
    const box = document.createElement('div');
    document.body.append(box);
    const draw = (): void => T.render(T.renderLauncher(h, { id: 'launcher', avail: 'ok', size: 'm', title: 'הפעלה' }, st, new Map(), draw), box);
    draw();
  });
  await page.locator('[data-home-launch="scene:scene.leave"]').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { note: string }).note)).toBe('לא ידוע אם הופעל · בדקו במקום');
  await page.waitForTimeout(4600);
  expect(await page.evaluate(() => (window as unknown as { note: string }).note)).toBe('לא ידוע אם הופעל · בדקו במקום');
  await expect(page.locator('[data-home-launch-note]')).toHaveText('לא ידוע אם הופעל · בדקו במקום');
});

// ------------------------------------------------------------------------------------------------ FE3-14: dropdown typeahead and the filter

test('FE3-14: a typed letter moves only among the options the search leaves shown - Enter never chooses a hidden one', async ({ page }) => {
  await setup(page, () => undefined);
  const r = await page.evaluate(async () => {
    const el = document.createElement('sw-dropdown') as unknown as HTMLElement & Record<string, unknown>;
    el.items = ['apple', 'avocado', 'banana', 'apricot'].map((x) => ({ id: x, label: x }));
    el.multiple = true;
    document.body.append(el);
    await (el.updateComplete as Promise<unknown>);
    el.query = 'p'; // shown: apple, apricot
    el.cursor = 0;
    (el.onListKey as (e: KeyboardEvent) => void).call(el, new KeyboardEvent('keydown', { key: 'a' }));
    const after = el.cursor as number;
    return { after, shown: (el.shownIdx as () => number[]).call(el) };
  });
  expect(r.shown).toEqual([0, 3]);
  expect(r.after).toBe(3); // apricot, not the hidden avocado (1)
});

// ------------------------------------------------------------------------------------------------ lead: the RFQ questions badge

test('RFQ badge: a user without tickets.view never asks for it; a user with it does', async ({ page }) => {
  const sent = await setup(page, (s) => (s.path.startsWith('tickets/rfqs/questions/summary') ? { body: { total: 0, requests: [] } } : undefined), PERMS.filter((p) => p !== 'tickets.view'));
  await page.evaluate(() => (window as unknown as { T: { startRfqQuestions(): void } }).T.startRfqQuestions());
  await page.waitForTimeout(500);
  expect(sent.filter((s) => s.path.startsWith('tickets/rfqs/questions/summary'))).toHaveLength(0);
});

test('RFQ badge: with tickets.view the badge is read', async ({ page }) => {
  const sent = await setup(page, (s) => (s.path.startsWith('tickets/rfqs/questions/summary') ? { body: { total: 0, requests: [] } } : undefined));
  await page.evaluate(() => (window as unknown as { T: { startRfqQuestions(): void } }).T.startRfqQuestions());
  await expect.poll(() => sent.filter((s) => s.path.startsWith('tickets/rfqs/questions/summary')).length).toBe(1);
});

// ------------------------------------------------------------------------------------------------ compare-page screenshots (SW_SHOTS_DIR only)

const SHOTS = process.env.SW_SHOTS_DIR || '';
for (const scheme of ['light', 'dark'] as const) {
  for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'phone', width: 390, height: 844 }]) {
    test(`shots: ${vp.name} ${scheme}`, async ({ page }) => {
      test.skip(!SHOTS, 'SW_SHOTS_DIR not set');
      test.setTimeout(90_000);
      const fs = await import('node:fs');
      fs.mkdirSync(SHOTS, { recursive: true });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      const b = held<{ status?: number; body?: unknown }>();
      await setup(page, (s) => {
        if (s.path === 'infra/water/status') return { body: waterStatus({ can_manage: false, can_configure: true }) };
        if (s.path === 'infra/water/alerts') return fail('forbidden', 'אין הרשאה', 403);
        if (s.method === 'GET' && s.path === 'infra/water/accounts/A') return { body: account('A', 'חשבון אלף', 3) };
        if (s.method === 'GET' && s.path.startsWith('infra/water/accounts/B')) return b.promise;
        if (/^infra\/water\/(customers|tariffs|meters)/.test(s.path)) return { body: { items: [], total: 0 } };
        return undefined;
      });
      await refreshWater(page);
      await page.evaluate((dark) => {
        if (dark) document.documentElement.setAttribute('data-theme', 'dark');
        document.body.style.background = 'var(--sw-bg, Canvas)';
        document.body.style.padding = '16px';
      }, scheme === 'dark');
      const shot = (name: string) => page.screenshot({ path: path.join(SHOTS, `${vp.name}-${scheme}-${name}.png`) });
      const clear = () => page.evaluate(() => document.querySelectorAll('body > *:not(script)').forEach((e) => e.remove()));
      // 1. the snooze key without the settings
      await page.evaluate(() => {
        const el = document.createElement('water-snooze') as HTMLElement & { settings: unknown };
        el.settings = null;
        document.body.append(el);
      });
      await page.waitForTimeout(300);
      await shot('1-snooze-key');
      await clear();
      // 2. the alert settings that cannot be read
      await page.evaluate(() => {
        const el = document.createElement('water-settings-page') as HTMLElement & { params: URLSearchParams };
        el.params = new URLSearchParams('set=alerts');
        document.body.append(el);
      });
      await page.waitForTimeout(800);
      await shot('2-settings-unreadable');
      await clear();
      // 3. edit A, then B on a slow link: what the form shows meanwhile
      await page.evaluate(() => {
        const el = document.createElement('water-accounts-page') as HTMLElement & { segments: string[] };
        el.segments = ['A', 'edit'];
        document.body.append(el);
      });
      await page.waitForTimeout(800);
      await page.evaluate(() => {
        (document.querySelector('water-accounts-page') as HTMLElement & { segments: string[] }).segments = ['B', 'edit'];
      });
      await page.waitForTimeout(800);
      await shot('3-account-form-slow');
      b.release({ body: account('B', 'חשבון בית', 7) });
    });
  }
}
