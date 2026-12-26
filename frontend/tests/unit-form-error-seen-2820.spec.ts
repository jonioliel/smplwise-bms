import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// FORM-ERROR-SEEN-2820: what the server answers to Save is on the screen, whole and not under the buttons, wherever the form was scrolled to.
// The release gate of 2.81 met it once, on the tablet: 74% of the sentence of a water account was above the edge of the sheet, for as long as the
// test looked. Here the form is always at its top when Save is pressed, so nothing depends on how fast the machine is.
// The real components, bundled with esbuild on a mocked page (as unit-fix-fe3-2571-ui.spec.ts), in the product's own font.
//   npx playwright test -c playwright.unit.config.ts tests/unit-form-error-seen-2820.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, '../src');
const ORIGIN = 'http://arx.test';
const WHY = 'בחשבון הזה יש ימים של הלקוח הנוכחי, ולכן לא מחליפים בו את הלקוח. כשלקוח אחר נכנס למקום, עושים "החלפת לקוח" בכרטיס של הלקוח הנוכחי.';
const LOADERS = { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' } as const;

test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });

let bundled = '';
async function bundle(): Promise<string> {
  if (bundled) return bundled;
  const out = await build({
    stdin: {
      contents: [
        "import '../design/boot';",
        "import * as S from '../api/session';",
        "import { refreshWaterVisibility } from '../water/access';",
        "import { fixtureReadingLog } from '../api/electricity-readings';",
        "import '../screens/water/page-accounts';",
        "import '../screens/water/page-customers';",
        "import '../electricity/meter-card';",
        "import '../electricity/meter-readings';",
        "import '../electricity/ratio-dialog';",
        'Object.assign(window as unknown as Record<string, unknown>, { T: { S, refreshWaterVisibility, fixtureReadingLog } });',
      ].join('\n'),
      resolveDir: path.join(SRC, 'shell'), loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(SRC, '../tsconfig.json'), loader: LOADERS,
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
    plugins: [{
      name: 'without-the-demo-store', // as in unit-fix-fe3-2571-ui.spec.ts: it and electricity-billing.ts wait for each other in one bundle
      setup(b) {
        b.onResolve({ filter: /electricity-billing-mock$/ }, () => ({ path: 'demo-store', namespace: 'left-out' }));
        b.onLoad({ filter: /.*/, namespace: 'left-out' }, () => ({ contents: 'module.exports = {};', loader: 'js' }));
      },
    }],
  });
  bundled = out.outputFiles[0].text;
  return bundled;
}

const PERMS = ['energy.view', 'energy.manage', 'water.view', 'water.manage', 'system.configure'];
const ME = {
  user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
  permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
};

type Sent = { method: string; path: string; body: Record<string, unknown> | null };
const no = { status: 409, body: { code: 'refused_here', user_message: WHY, retryable: false, correlation_id: 'c', details: {} } };

async function setup(page: Page, handler: (s: Sent) => { status?: number; body: unknown } | undefined): Promise<void> {
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === '/app/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="he" dir="rtl"><head><title>t</title></head><body></body></html>' });
    const p = url.pathname.replace('/app/api/v1/', '');
    if (p === 'me') return route.fulfill({ contentType: 'application/json', body: JSON.stringify(ME) });
    const a = handler({ method: req.method(), path: p, body: req.postData() ? (req.postDataJSON() as Record<string, unknown>) : null });
    return route.fulfill({ status: a ? (a.status ?? 200) : 404, contentType: 'application/json', body: JSON.stringify(a?.body ?? { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }) });
  });
  await page.goto(`${ORIGIN}/app/`);
  const fonts = path.join(HERE, '../public');
  const css = readFileSync(path.join(fonts, 'fonts.css'), 'utf8').replace(/url\('\.\/(fonts\/[^']+)'\)/g, (_, f: string) => `url('data:font/woff2;base64,${readFileSync(path.join(fonts, f)).toString('base64')}')`);
  await page.addStyleTag({ content: `${css}\nbody { font-family: Heebo, sans-serif; }` });
  await page.addScriptTag({ content: await bundle(), type: 'module' });
  await page.waitForFunction(() => 'T' in window);
  await page.evaluate(async () => {
    const t = (window as unknown as { T: { S: { loadSession(): Promise<unknown> }; refreshWaterVisibility(): Promise<unknown> } }).T;
    await t.S.loadSession();
    await t.refreshWaterVisibility();
  });
}

const mount = (page: Page, tag: string, props: Record<string, unknown>) => page.evaluate(([t, p]) => {
  document.body.append(Object.assign(document.createElement(t as string), p));
}, [tag, props] as const);

type Place = { shown: number; under: boolean; room: number; tall: number };
/** How much of the message is inside the part that scrolls it, and whether anything lies over it. */
const place = (msg: Locator): Promise<Place> => msg.evaluate((el: HTMLElement) => {
  const up = (n: Node): Element | null => (n instanceof Element && n.assignedSlot) || n.parentElement || ((n.getRootNode() as ShadowRoot).host ?? null);
  let box: Element | null = up(el);
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = up(box);
  const r = el.getBoundingClientRect();
  const b = box ? box.getBoundingClientRect() : new DOMRect(0, 0, innerWidth, innerHeight);
  const top = Math.max(r.top, b.top, 0);
  const bottom = Math.min(r.bottom, b.bottom, innerHeight);
  const over = (x: number, y: number): boolean => {
    let hit = document.elementFromPoint(x, y);
    for (let inner = hit?.shadowRoot?.elementFromPoint(x, y); inner && inner !== hit; inner = hit?.shadowRoot?.elementFromPoint(x, y)) hit = inner;
    return !(hit && (hit === el || el.contains(hit)));
  };
  const under = [0.1, 0.5, 0.9].some((x) => [r.top + 4, (r.top + r.bottom) / 2, r.bottom - 4].some((y) => over(r.left + r.width * x, y)));
  return { shown: Math.round((Math.max(0, bottom - top) / r.height) * 100) / 100, under, room: box?.clientHeight ?? 0, tall: box?.scrollHeight ?? 0 };
});

/** The form at its top, Save pressed as a person presses it, and then where the answer is. */
async function pressed(page: Page, name: string, save: Locator, msg: Locator): Promise<void> {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
  await save.evaluate((el) => {
    for (let n: Node | null = el; n; n = (n instanceof Element && n.assignedSlot) || n.parentNode || (n as ShadowRoot).host || null) if (n instanceof Element) n.scrollTop = 0;
  });
  await expect(save).toBeInViewport({ ratio: 1 });
  await save.click();
  await expect(msg).toContainText(WHY);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const at = await place(msg);
  console.log(`[seen] ${name} ${page.viewportSize()?.width}x${page.viewportSize()?.height} ${JSON.stringify(at)}`);
  expect({ shown: at.shown, under: at.under }).toEqual({ shown: 1, under: false });
  await expect(save).toBeInViewport({ ratio: 1 }); // and the buttons did not go
}

const WATER = { enabled: true, can_view: true, can_manage: true, can_configure: true, can_ack: true, can_bills: true, meters: 4, time_zone: 'Asia/Jerusalem' };
const plus = (ids: string[]) => ids.slice(1).reduce<Record<string, unknown>>((a, id) => ({ op: '+', args: [a, { m: id }] }), { m: ids[0] });
const W_METERS = ['w1', 'w2', 'w3', 'w4'].map((id, i) => ({ id, display_name: `מונה ${i + 1}`, kind: 'sub' }));
const ACCOUNT = {
  id: 'B', name: 'חשבון בית', customer: { id: 'c1', customer_number: '1', name: 'לקוח', address: '' }, formula: { ast: plus(W_METERS.map((m) => m.id)), sentence_he: '' }, tariff: { id: 't1', name: 'תעריף' },
  period_months: 1, period_anchor_day: 1, period_anchor_month: 1, first_period_start: '2026-01-01', timezone: 'Asia/Jerusalem', auto_mode: 'draft', status: 'active', revision: 7, created_at: '', updated_at: '',
  next_period: null, last_bill: null, stale_meters: [],
};
const CUSTOMER = {
  id: 'c1', revision: 2, customer_number: '1', name: 'לקוח', tax_id: '', address: 'קומה 2', phone: '', email: '', notes: '', account_count: 6, energy_account_count: 0,
  accounts: Array.from({ length: 6 }, (_, i) => ({ id: `a${i}`, name: `חשבון ${i + 1}`, status: 'active' })), bills: [], created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
};
const water = (s: Sent) => {
  if (s.path === 'infra/water/status') return { body: WATER };
  if (s.method === 'PATCH') return no;
  if (s.path === 'infra/water/accounts/B') return { body: ACCOUNT };
  if (s.path === 'infra/water/customers/c1') return { body: CUSTOMER };
  if (s.path === 'infra/water/customers') return { body: { items: [CUSTOMER], total: 1 } };
  if (s.path === 'infra/water/tariffs') return { body: { items: [{ id: 't1', name: 'תעריף', versions: [] }], total: 1 } };
  if (s.path === 'infra/water/meters') return { body: { items: W_METERS, total: 4 } };
  return undefined;
};

const METER = {
  id: 'm1', display_name: 'לוח ראשי', source_kind: 'ha_entity', source_ref: 'sensor.main_energy', unit: 'kWh', device_id: null, device_name: null, entity_name: null, area_id: null, area_name: 'לובי',
  floor_id: null, floor_name: null, status: 'active', status_reason: null, max_kw: 100, revision: 3, created_at: '2026-01-01T00:00:00Z', retired_at: null, state: 'reporting', last_report_at: '2026-11-28T22:00:00Z',
  value_kwh: 9010, today_kwh: 12.5, month_kwh: 2930.4, accounts_count: 0, calibration: null, used_in: [],
  epochs: [{ id: 'e1', started_at: '2026-01-01T00:00:00Z', ended_at: null, start_reading_kwh: 0, end_reading_kwh: null, start_reading_wh: 0, end_reading_wh: null, reason: 'first', note: null }],
};
const REPLACE = {
  at: '2026-11-29T10:00:00Z', needs_confirm: true, undo_window_hours: 24, warnings: [{ code: 'outlier', at: null }],
  final: { effect: 'allocation', reason: 'replacement_final', from: '2026-11-28T22:00:00Z', to: '2026-11-29T10:00:00Z', last_reading_kwh: 9010, added_kwh: 340, typical_daily_kwh: 105.2, expected_kwh: 52.6 },
  start: { ratio: 1, reading_kwh: 0, shown_kwh: null, added_kwh: null, old_meter_shown: true },
};
const RATIO = {
  ratio: 40, ratio_before: 1, effective_date: '2026-07-01', starts_at: null, until: '2026-11-28T22:00:00Z', before_kwh: 500, after_kwh: 20000, added_kwh: 19500,
  months: ['07', '08', '09', '10', '11'].map((m) => ({ month: `2026-${m}`, before_kwh: 100, after_kwh: 4000 })), reading: { face_kwh: 9010, before_kwh: 9010, after_kwh: 360400 },
  max_kw_before: 100, max_kw: 4000, drafts: 2, estimated: true, calibration: null,
};
const READING = {
  id: null, read_at: '2026-11-01T10:00:00Z', value_wh: 9000000, value_kwh: 9000, typed_value: '9000', typed_unit: 'kWh', system_kwh: 8990, system_exact: true, deviation_kwh: 10, effect: 'record', effect_reason: 'compared',
  message: 'הקריאה תירשם להשוואה בלבד.', note: null, created_at: '2026-11-01T10:00:00Z', created_by_name: null, voided_at: null, voided_by_name: null, void_reason: null, can_undo: false, undo_until: null, ratio: 40,
};
const electric = (s: Sent) => {
  if (s.path === 'energy/meters/m1') return { body: METER };
  if (s.path === 'energy/meters') return { body: { items: [METER], stale_after_minutes: 30 } };
  if (s.path === 'energy/meters/m1/replace/preview') return { body: REPLACE };
  if (s.path === 'energy/meters/m1/ratio' && s.method === 'GET') return { body: { ratio: 1, included: false, first_date: '2026-01-01', first_from: null, bills: [], changes: [], stays: null } };
  if (s.path === 'energy/meters/m1/ratio' && s.body?.dry_run) return { body: { dry_run: true, preview: RATIO } };
  if (s.path === 'energy/meters/m1/manual-readings' && s.body?.dry_run) return { body: { reading: READING } };
  if (s.path === 'energy/meters/m1/calibrations' && s.body?.dry_run) {
    return { body: { calibration: { id: null, effective_date: '2026-11-01', effective_from: '2026-10-31T22:00:00Z', factor: '1.0100', offset_kwh: 10, anchor_reading_id: null, note: null, in_force: true, created_at: '', created_by_name: null, voided_at: null, can_undo: false, undo_until: null } } };
  }
  return s.method === 'POST' ? no : undefined;
};

const readings = (page: Page, kind: string) => page.evaluate((k) => {
  const log = (window as unknown as { T: { fixtureReadingLog(id: string, kwh: number): unknown } }).T.fixtureReadingLog('m1', 9010);
  document.body.append(Object.assign(document.createElement('elec-reading-dialogs'), { meterId: 'm1', ratio: 40, log, kind: k }));
}, kind);

for (const [name, viewport] of [['tablet', { width: 1024, height: 768 }], ['phone', { width: 390, height: 844 }], ['small phone', { width: 360, height: 640 }]] as const) {
  test.describe(name, () => {
    test.use({ viewport });

    test('a water account', async ({ page }) => {
      await setup(page, water);
      await mount(page, 'water-accounts-page', { segments: ['B', 'edit'] });
      const form = page.locator('water-accounts-page [data-account-form]');
      await expect(form.locator('[data-term]')).toHaveCount(4);
      await pressed(page, 'water account', form.locator('[data-save]'), form.locator('.alert.err'));
    });

    test('a customer of the water', async ({ page }) => {
      await setup(page, water);
      await mount(page, 'water-customers-page', { segments: ['c1'] });
      const form = page.locator('water-customers-page [data-customer-card]');
      await expect(form.locator('[data-customer-accounts] a')).toHaveCount(6);
      await pressed(page, 'water customer', form.locator('[data-save]'), form.locator('[data-customer-error]'));
    });

    test('a manual reading', async ({ page }) => {
      await setup(page, electric);
      await readings(page, 'reading');
      const dlg = page.locator('elec-reading-dialogs');
      await dlg.locator('[data-reading-value]').fill('225');
      await expect(dlg.locator('[data-preview-message]')).toBeVisible();
      await pressed(page, 'manual reading', dlg.locator('[data-reading-save]'), dlg.locator('[data-dialog-error]'));
    });

    test('a calibration', async ({ page }) => {
      await setup(page, electric);
      await readings(page, 'calibrate');
      const dlg = page.locator('elec-reading-dialogs');
      await expect(dlg.locator('[data-cal-preview]')).toBeVisible();
      await pressed(page, 'calibration', dlg.locator('[data-cal-save]'), dlg.locator('[data-dialog-error]'));
    });

    test('a transformer ratio', async ({ page }) => {
      await setup(page, electric);
      await mount(page, 'elec-ratio-dialog', { meter: { ...METER, ratio: 1 } });
      const dlg = page.locator('elec-ratio-dialog');
      await dlg.locator('[data-ratio-value]').fill('200/5');
      await expect(dlg.locator('[data-ratio-preview]')).toBeVisible();
      await pressed(page, 'ratio', dlg.locator('[data-ratio-save]'), dlg.locator('[data-ratio-stop]')); // it comes instead of the months
    });

    test('a replacement of a meter', async ({ page }) => {
      await setup(page, electric);
      await mount(page, 'elec-meter-card', { meterId: 'm1', canManage: true });
      const card = page.locator('elec-meter-card');
      await expect(card.locator('[data-meter-card="m1"]')).toBeVisible();
      await card.evaluate((el) => (el as unknown as { openReplace(): void }).openReplace());
      await card.locator('[data-replace-final]').fill('9350');
      await card.locator('[data-replace-start]').fill('0');
      await card.locator('[data-replace-save]').click();
      await card.locator('[data-replace-confirm]').click();
      await pressed(page, 'replacement', card.locator('[data-replace-save]'), card.locator('[data-replace-error]'));
    });
  });
}
