import { test, expect, type Page, type Route } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// FIX-FE4-2572 (deep review 2.57 FRONTEND-CORE, fourth pass): the components' behaviour, on the REAL code - bundled with esbuild (as
// unit-fix-fe3-2571-ui.spec.ts) and run on a mocked page (no backend, no dev server); every request is answered by the handler and recorded.
// The bundle imports only modules that exist before the fix too, so the same spec run against the base fails test by test.
// FE4-06: the drawer's and the editor's "run now" are pressed for real and answered 503 / 504 / 429 / 409 (no source-text match).
//   npx playwright test -c playwright.unit.config.ts tests/unit-fix-fe4-2572-ui.spec.ts --workers=1

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';

test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Jerusalem', locale: 'he-IL' });

let bundled = '';
async function bundle(): Promise<string> {
  if (bundled) return bundled;
  const out = await build({
    stdin: {
      contents: [
        "import '../design/boot';",
        "import { html, render } from 'lit';",
        "import * as S from '../api/session';",
        "import { refreshWaterVisibility } from '../water/access';",
        "import { eventChip } from '../water/ui';",
        "import { deepFocusables } from '../components/sw-drawer';",
        "import { resetAutomationsMock } from '../api/automations-mock';",
        "import '../water/meter-card';",
        "import '../screens/water/page-meters';",
        "import '../screens/automation-drawer';",
        "import '../screens/automation-builder';",
        'Object.assign(window as unknown as Record<string, unknown>, { T: { S, html, render, refreshWaterVisibility, eventChip, deepFocusables, resetAutomationsMock } });',
      ].join('\n'),
      resolveDir: path.join(HERE, '../src/shell'), loader: 'ts',
    },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
    loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
    define: { 'import.meta.env.BASE_URL': '"/app/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
  });
  bundled = out.outputFiles[0].text;
  return bundled;
}

const PERMS = ['devices.read', 'devices.control', 'automation.manage', 'scene.manage', 'script.run', 'script.manage', 'system.configure', 'water.view', 'water.manage', 'water.ack'];
const me = (perms: string[]) => ({
  user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, channel: 'local', remote: null, active: true,
  bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
  permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full',
  modules: {},
});
const fail = (code: string, msg: string, status: number, details: Record<string, unknown> = {}) => ({ status, body: { code, user_message: msg, retryable: false, correlation_id: 'c', details } });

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

// ------------------------------------------------------------------------------------------------ the automations fixtures (the mock's own items)

type Fixture = { status: unknown; auto: { id: string; detail: unknown }; script: { id: string; detail: unknown } };
async function automationFixture(page: Page): Promise<Fixture> {
  return page.evaluate(async () => {
    type Store = { status(): Promise<unknown>; list(): Promise<{ items: Array<{ kind: string; id: string; sensitive: boolean; unknown_effects: boolean; config_id: string | null; can: { run: boolean } }> }>; get(k: string, id: string): Promise<{ draft: { fields?: unknown[] } }> };
    const store = (window as unknown as { T: { resetAutomationsMock(): Store } }).T.resetAutomationsMock();
    const { items } = await store.list();
    const plain = (k: string) => items.filter((i) => i.kind === k && i.can.run && !i.sensitive && !i.unknown_effects && i.config_id);
    const auto = plain('automation')[0];
    let script: { id: string; detail: unknown } | null = null;
    for (const s of plain('script')) {
      const d = await store.get('script', s.id);
      if (!(d.draft.fields ?? []).length) {
        script = { id: s.id, detail: d };
        break;
      }
    }
    return { status: await store.status(), auto: { id: auto.id, detail: await store.get('automation', auto.id) }, script: script! };
  });
}

const enc = encodeURIComponent;
type RunReply = (n: number) => { status?: number; body?: unknown };
/** The automations routes the drawer / editor read, from the mock's items; the run POSTs answered by `reply`. */
function automationsHandler(fx: { current: Fixture | null }, reply: RunReply): Handler {
  let runs = 0;
  return (s) => {
    const f = fx.current;
    if (!f) return undefined;
    if (s.path === 'automations/status') return { body: f.status };
    if (s.method === 'GET' && s.path === `automations/automation/${enc(f.auto.id)}`) return { body: f.auto.detail };
    if (s.method === 'GET' && s.path === `automations/script/${enc(f.script.id)}`) return { body: f.script.detail };
    if (s.method === 'GET' && /\/runs/.test(s.path)) return { body: { runs: [] } };
    if (s.method === 'POST' && /^automations\/(automation|script)\/.+\/run$/.test(s.path)) return reply(++runs);
    return undefined;
  };
}

const NOT_PAIRED = 'פעולות אלו דורשות את גשר SMPLWISE מותקן ומצומד.';
const HA_DOWN = 'תשתית המערכת אינה זמינה כרגע.';
const ANSWERS = {
  notPaired: fail('bridge_not_paired', NOT_PAIRED, 503, { outcome: 'not_sent' }),
  haDown: fail('ha_unavailable', HA_DOWN, 503, { outcome: 'not_sent' }),
  // the same answer without any outcome (an add-on from before the server's mark): still "not sent", never the amber unknown
  haDownBare: fail('ha_unavailable', HA_DOWN, 503),
  timeout: fail('config_timeout', 'לא ידוע אם ההפעלה בוצעה', 504, { outcome: 'unknown' }),
  tooSoon: fail('run_too_soon', 'מוקדם מדי להפעלה נוספת.', 429),
};

async function drawerRun(page: Page, kind: 'automation' | 'script', id: string): Promise<{ text: string; tone: string }> {
  await page.evaluate(({ kind, id }) => {
    document.querySelectorAll('automation-drawer').forEach((e) => e.remove());
    const el = document.createElement('automation-drawer') as unknown as HTMLElement & Record<string, unknown>;
    const w = window as unknown as { results: Array<{ text: string; tone: string }> };
    w.results = [];
    el.addEventListener('result', (e) => w.results.push((e as CustomEvent<{ text: string; tone: string }>).detail));
    el.kind = kind;
    el.itemId = id;
    el.view = 'detail';
    el.open = true;
    document.body.append(el);
  }, { kind, id });
  await page.locator('automation-drawer [data-drawer-run]').first().click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { results: unknown[] }).results.length)).toBeGreaterThan(0);
  return page.evaluate(() => (window as unknown as { results: Array<{ text: string; tone: string }> }).results.at(-1)!);
}

// ------------------------------------------------------------------------------------------------ FE4-01 / FE4-06: the drawer's "run now"

for (const kind of ['automation', 'script'] as const) {
  test(`FE4-01/06 drawer (${kind}): 503 not_sent is red with the server sentence; 504 unknown is amber; 429 is red`, async ({ page }) => {
    const fx: { current: Fixture | null } = { current: null };
    const order = [ANSWERS.notPaired, ANSWERS.haDown, ANSWERS.haDownBare, ANSWERS.timeout, ANSWERS.tooSoon];
    await setup(page, automationsHandler(fx, (n) => order[n - 1]));
    fx.current = await automationFixture(page);
    const id = kind === 'automation' ? fx.current.auto.id : fx.current.script.id;
    expect(await drawerRun(page, kind, id)).toEqual({ text: NOT_PAIRED, tone: 'error' });
    expect(await drawerRun(page, kind, id)).toEqual({ text: HA_DOWN, tone: 'error' });
    expect(await drawerRun(page, kind, id)).toEqual({ text: HA_DOWN, tone: 'error' });
    expect((await drawerRun(page, kind, id)).tone).toBe('warn'); // may have run: "not known whether it ran - check on site"
    expect((await drawerRun(page, kind, id)).tone).toBe('error');
  });
}

test('FE4-07 drawer: the confirmed re-send after confirmation_required keeps the SAME request id', async ({ page }) => {
  const fx: { current: Fixture | null } = { current: null };
  const sent = await setup(page, automationsHandler(fx, (n) => (n === 1 ? fail('confirmation_required', 'פעולה זו דורשת אישור מפורש.', 409) : { status: 202, body: { run_id: 'r1', op_id: 'o1' } })));
  fx.current = await automationFixture(page);
  await page.evaluate((id) => {
    const el = document.createElement('automation-drawer') as unknown as HTMLElement & Record<string, unknown>;
    el.kind = 'automation';
    el.itemId = id;
    el.view = 'detail';
    el.open = true;
    document.body.append(el);
  }, fx.current.auto.id);
  await page.locator('automation-drawer [data-drawer-run]').first().click();
  await page.locator('automation-drawer [data-dialog="run"] [data-dialog-ok]').click();
  await expect.poll(() => sent.filter((s) => s.method === 'POST' && /\/run$/.test(s.path)).length).toBe(2);
  const [a, b] = sent.filter((s) => s.method === 'POST' && /\/run$/.test(s.path)).map((s) => s.body as { client_request_id: string; confirm?: boolean });
  expect(b.confirm).toBe(true);
  expect(b.client_request_id).toBe(a.client_request_id);
});

// ------------------------------------------------------------------------------------------------ FE4-01 / FE4-06 / FE4-07: the editor's "run now"

async function openEditor(page: Page, id: string) {
  await page.evaluate((id) => {
    document.querySelectorAll('automation-builder').forEach((e) => e.remove());
    const el = document.createElement('automation-builder') as unknown as HTMLElement & Record<string, unknown>;
    el.itemId = id;
    el.mode = 'edit';
    el.open = true;
    document.body.append(el);
  }, id);
  await expect(page.locator('automation-builder [data-run-now]')).toBeVisible();
}

test('FE4-01/06 editor: 503 not_sent shows the server sentence (not amber); 504 unknown stays amber', async ({ page }) => {
  const fx: { current: Fixture | null } = { current: null };
  const order = [ANSWERS.haDownBare, ANSWERS.notPaired, ANSWERS.timeout];
  await setup(page, automationsHandler(fx, (n) => order[n - 1]));
  fx.current = await automationFixture(page);
  await openEditor(page, fx.current.auto.id);
  const note = page.locator('automation-builder [data-note]');
  await page.locator('automation-builder [data-run-now]').click();
  await expect(note).toHaveText(HA_DOWN);
  await expect(note).not.toHaveAttribute('data-tone', 'warn');
  await page.locator('automation-builder [data-run-now]').click();
  await expect(note).toHaveText(NOT_PAIRED);
  await expect(note).not.toHaveAttribute('data-tone', 'warn');
  await page.locator('automation-builder [data-run-now]').click();
  await expect(note).toHaveAttribute('data-tone', 'warn');
});

test('FE4-07 editor: the confirmed re-send after confirmation_required keeps the SAME request id', async ({ page }) => {
  const fx: { current: Fixture | null } = { current: null };
  const sent = await setup(page, automationsHandler(fx, (n) => (n === 1 ? fail('confirmation_required', 'פעולה זו דורשת אישור מפורש.', 409) : { status: 202, body: { run_id: 'r1', op_id: 'o1' } })));
  fx.current = await automationFixture(page);
  await openEditor(page, fx.current.auto.id);
  await page.locator('automation-builder [data-run-now]').click();
  await page.locator('automation-builder [data-run-confirm-ok]').click();
  await expect.poll(() => sent.filter((s) => s.method === 'POST' && /\/run$/.test(s.path)).length).toBe(2);
  const [a, b] = sent.filter((s) => s.method === 'POST' && /\/run$/.test(s.path)).map((s) => s.body as { client_request_id: string; confirm?: boolean });
  expect(b.confirm).toBe(true);
  expect(b.client_request_id).toBe(a.client_request_id);
});

// ------------------------------------------------------------------------------------------------ FE4-07: the Tab trap's list

test('FE4-07: the modal Tab trap counts a summary and an editable region; not contenteditable="false"', async ({ page }) => {
  await setup(page, () => undefined);
  const tags = await page.evaluate(() => {
    const box = document.createElement('div');
    box.innerHTML = '<details><summary>פרטים</summary>x</details><div contenteditable="true">e</div><div contenteditable="false">n</div><button>b</button>';
    document.body.append(box);
    const all = (window as unknown as { T: { deepFocusables(n: Node): HTMLElement[] } }).T.deepFocusables(box);
    return all.map((e) => `${e.tagName}${e.getAttribute('contenteditable') ? `[${e.getAttribute('contenteditable')}]` : ''}`);
  });
  expect(tags).toEqual(['SUMMARY', 'DIV[true]', 'BUTTON']);
});

// ------------------------------------------------------------------------------------------------ the water meter card

const waterStatus = (over: Record<string, unknown> = {}) => ({ enabled: true, can_view: true, can_manage: true, can_configure: true, can_ack: true, can_bills: false, meters: 1, time_zone: 'Asia/Jerusalem', ...over });
const refreshWater = (page: Page) => page.evaluate(async () => {
  await (window as unknown as { T: { refreshWaterVisibility(): Promise<unknown> } }).T.refreshWaterVisibility();
});
function meter(id: string, value_l: number, name = `מונה ${id}`) {
  return {
    id, display_name: name, medium: 'water', kind: 'sub', unit: 'L', device_name: null, area_id: null, area_name: 'לובי', floor_id: null, floor_name: null, status: 'active', status_reason: null,
    max_flow_lph: 2000, revision: 1, created_at: '2026-01-01T00:00:00Z', retired_at: null, muted_until: null, state: 'reporting', last_report_at: new Date().toISOString(), value_l, value: null,
    today_l: 0, today: null, month_l: 0, month: null, source_ref: `sensor.${id}`, rules: {}, epochs: [],
  };
}
const DAY = 86_400_000;
function alert(id: string, meterId: string, openedAgoDays: number, snoozedForDays: number | null) {
  return {
    id, meter_id: meterId, meter_name: 'מונה', meter_kind: 'sub', area_name: null, floor_name: null, kind: 'night_flow', severity: 'warning',
    opened_at: new Date(Date.now() - openedAgoDays * DAY).toISOString(), closed_at: null, close_reason: null, value: { floor_lph: 40 }, suppressed: null, ack_at: null, ack_by_display: null,
    notified: true, can_ack: true, snoozed_until: snoozedForDays === null ? null : new Date(Date.now() + snoozedForDays * DAY).toISOString(), can_snooze: true,
  };
}
const empty = { items: [], summary: { open: 0, acked: 0, last_7d: 0, open_leaks: 0, snoozed: 0 } };

async function mountCard(page: Page, id: string, rules: { night_from: string; night_to: string } | null = { night_from: '01:00', night_to: '05:00' }) {
  await page.evaluate(({ id, rules }) => {
    const el = document.createElement('water-meter-card') as unknown as HTMLElement & Record<string, unknown>;
    el.canManage = true;
    el.canAck = true;
    el.rules = rules;
    el.meterId = id;
    document.body.append(el);
  }, { id, rules });
}

test('FE4-04: a late alerts answer of meter A is not drawn under meter B (no live keys acting on A\'s alert)', async ({ page }) => {
  const a = held<{ status?: number; body?: unknown }>();
  await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus() };
    if (s.method === 'GET' && s.path === 'infra/water/meters/A') return { body: meter('A', 5000) };
    if (s.method === 'GET' && s.path === 'infra/water/meters/B') return { body: meter('B', 7000) };
    if (s.path.startsWith('infra/water/events?') && s.path.includes('meter_id=A')) return a.promise;
    if (s.path.startsWith('infra/water/events?')) return { body: empty };
    if (/manual-readings$/.test(s.path)) return { body: { items: [] } };
    if (/\/series\?/.test(s.path)) return { body: { items: [] } };
    return undefined;
  });
  await refreshWater(page);
  await mountCard(page, 'A');
  await expect(page.locator('water-meter-card [data-meter-card="A"]')).toBeVisible();
  await page.evaluate(() => ((document.querySelector('water-meter-card') as HTMLElement & { meterId: string }).meterId = 'B'));
  await expect(page.locator('water-meter-card [data-meter-card="B"]')).toBeVisible();
  a.release({ body: { items: [alert('ea', 'A', 0, null)], summary: empty.summary } });
  await page.waitForTimeout(400);
  await expect(page.locator('water-meter-card [data-alert]')).toHaveCount(0);
});

test('FE4-04: undoing a manual reading re-reads the meter ("current reading" follows); the replace dialog accepts a decimal comma', async ({ page }) => {
  let value = 5000;
  const reading = { id: 'r1', read_at: '2026-11-28T10:00:00Z', litres: 5000, typed_value: '5', typed_unit: 'm3', effect: 'record', effect_reason: '', note: null, created_at: '2026-11-28T10:00:00Z', voided_at: null };
  const sent = await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus() };
    if (s.method === 'GET' && s.path === 'infra/water/meters/A') return { body: meter('A', value) };
    if (s.path.startsWith('infra/water/events?')) return { body: empty };
    if (s.method === 'GET' && /manual-readings$/.test(s.path)) return { body: { items: [reading] } };
    if (s.method === 'POST' && /manual-readings\/r1\/undo$/.test(s.path)) {
      value = 4000;
      return { body: { ...reading, voided_at: '2026-11-29T10:00:00Z' } };
    }
    if (s.method === 'POST' && /meters\/A\/replace\/preview$/.test(s.path)) return { body: { at: null, final: null, warnings: [], needs_confirm: false, undo_window_hours: 24, start: { reading_l: 0, shown_l: null, added_l: null, old_meter_shown: true } } };
    if (s.method === 'POST' && /meters\/A\/replace$/.test(s.path)) return { body: meter('A', 0) };
    if (/\/series\?/.test(s.path)) return { body: { items: [] } };
    return undefined;
  });
  await refreshWater(page);
  await mountCard(page, 'A');
  const card = page.locator('water-meter-card [data-meter-card="A"]');
  await expect(card).toContainText('5.000');
  await page.locator('water-meter-card [data-undo-reading]').click();
  await expect(card).toContainText('4.000');
  await page.locator('water-meter-card [data-meter-replace]').click();
  await page.locator('water-meter-card #wfr').fill('123,4');
  await page.locator('water-meter-card #wsr').fill('0');
  const save = page.locator('water-meter-card [data-meter-replace-dialog] [data-dialog-save]');
  await save.click(); // the first press asks the server what the final reading adds (FIX-UTIL3-2571)
  await expect.poll(() => sent.filter((s) => s.method === 'POST' && /replace\/preview$/.test(s.path)).length).toBe(1);
  expect(sent.find((s) => s.method === 'POST' && /replace\/preview$/.test(s.path))!.body).toMatchObject({ old_final_reading_l: 123400 });
  await save.click();
  await expect.poll(() => sent.filter((s) => s.method === 'POST' && /replace$/.test(s.path)).length).toBe(1);
  expect(sent.find((s) => s.method === 'POST' && /replace$/.test(s.path))!.body).toMatchObject({ old_final_reading_l: 123400, new_start_reading_l: 0 });
});

test('FE4-03: a manual reading is typed and shown in the installation\'s zone (Tokyo), not the browser\'s (Israel)', async ({ page }) => {
  const sent = await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus({ time_zone: 'Asia/Tokyo' }) };
    if (s.method === 'GET' && s.path === 'infra/water/meters/A') return { body: meter('A', 5000) };
    if (s.path.startsWith('infra/water/events?')) return { body: empty };
    if (s.method === 'GET' && /manual-readings$/.test(s.path)) return { body: { items: [] } };
    if (s.method === 'POST' && /manual-readings$/.test(s.path)) return { body: { reading: { id: 'r2' } } };
    if (/\/series\?/.test(s.path)) return { body: { items: [] } };
    return undefined;
  });
  await refreshWater(page);
  await mountCard(page, 'A');
  await page.locator('water-meter-card [data-reading]').click();
  const at = page.locator('water-meter-card #wra');
  const tokyoHour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
  await expect(at).toHaveValue(new RegExp(`T${tokyoHour}:`));
  await at.fill('2026-11-29T10:00');
  await page.locator('water-meter-card #wrv').fill('5');
  await page.locator('water-meter-card [data-meter-reading-dialog] [data-dialog-save]').click();
  // METER-OPENING-READING-2830: the same reading is asked about first (dry_run), then saved
  const saves = () => sent.filter((s) => s.method === 'POST' && /manual-readings$/.test(s.path) && !(s.body as { dry_run?: boolean }).dry_run);
  await expect.poll(() => saves().length).toBe(1);
  expect(saves()[0].body).toMatchObject({ read_at: '2026-11-29T01:00:00.000Z' });
});

test('UNIT-REDS-2830: a manual reading is said to be saved only once the readings were read after it; until then a key reads again, and nothing is sent twice', async ({ page }) => {
  let down = false;
  const sent = await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus() };
    if (s.method === 'GET' && s.path === 'infra/water/meters/A') return { body: meter('A', 5000) };
    if (s.path.startsWith('infra/water/events?')) return { body: empty };
    if (s.method === 'GET' && /manual-readings$/.test(s.path)) return down ? fail('unavailable', 'השרת לא זמין', 503) : { body: { items: [] } };
    if (s.method === 'POST' && /manual-readings$/.test(s.path)) {
      if (!(s.body as { dry_run?: boolean }).dry_run) down = true;
      return { body: { reading: { id: 'r2' } } };
    }
    if (/\/series\?/.test(s.path)) return { body: { items: [] } };
    return undefined;
  });
  await refreshWater(page);
  await mountCard(page, 'A');
  const card = page.locator('water-meter-card');
  await card.locator('[data-reading]').click();
  await card.locator('#wrv').fill('5');
  await card.locator('[data-meter-reading-dialog] [data-dialog-save]').click();
  const row = card.locator('[data-unverified]');
  await expect(row).toBeVisible();
  await expect(row).toContainText('השרת לא זמין');
  await expect(card).not.toContainText('הקריאה נשמרה');
  down = false;
  await row.getByRole('button').click();
  await expect(card.locator('.notice')).toHaveText('הקריאה נשמרה');
  await expect(row).toHaveCount(0);
  expect(sent.filter((s) => s.method === 'POST' && /manual-readings$/.test(s.path) && !(s.body as { dry_run?: boolean }).dry_run)).toHaveLength(1);
});

test('FE4-02: an alert opened last week and snoozed for three days names both days, in the card and in the log chip', async ({ page }) => {
  await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus() };
    if (s.method === 'GET' && s.path === 'infra/water/meters/A') return { body: meter('A', 5000) };
    if (s.path.startsWith('infra/water/events?')) return { body: { items: [alert('e1', 'A', 7, 3)], summary: empty.summary } };
    if (/manual-readings$/.test(s.path)) return { body: { items: [] } };
    if (/\/series\?/.test(s.path)) return { body: { items: [] } };
    return undefined;
  });
  await refreshWater(page);
  await mountCard(page, 'A');
  const line = page.locator('water-meter-card [data-alert="e1"] .t2');
  await expect(line).toHaveText(/\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}.*\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}/);
  const chip = await page.evaluate(() => {
    type TT = { render: (t: unknown, el: HTMLElement) => void; eventChip: (e: unknown) => unknown };
    const T = (window as unknown as { T: TT }).T;
    const box = document.createElement('div');
    document.body.append(box);
    const ev = { id: 'e2', meter_id: 'A', kind: 'night_flow', severity: 'warning', opened_at: new Date().toISOString(), closed_at: null, ack_at: null, ack_by_display: null, snoozed_until: new Date(Date.now() + 3 * 86_400_000).toISOString() };
    T.render(T.eventChip(ev), box);
    return box.textContent ?? '';
  });
  expect(chip).toMatch(/\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}/);
});

test('FE4-08: a viewer without water.manage sees the STORED night window (from the status), not the built-in 01:00-05:00', async ({ page }) => {
  await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus({ can_manage: false, can_configure: false, night_from: '22:00', night_to: '02:00' }) };
    if (s.path === 'infra/water/alerts') return fail('forbidden', 'אין הרשאה', 403);
    if (s.method === 'GET' && s.path === 'infra/water/meters') return { body: { items: [meter('A', 5000)] } };
    if (s.method === 'GET' && s.path === 'infra/water/meters/A') return { body: meter('A', 5000) };
    if (s.path.startsWith('infra/water/events?')) return { body: empty };
    if (/\/series\?/.test(s.path)) return { body: { items: [] } };
    return undefined;
  }, ['water.view']);
  await refreshWater(page);
  await page.evaluate(() => {
    const el = document.createElement('water-meters-page') as unknown as HTMLElement & { params: URLSearchParams; segments: string[] };
    el.segments = [];
    el.params = new URLSearchParams('meter=A');
    document.body.append(el);
  });
  const rules = page.locator('water-meters-page water-meter-card [data-meter-rules]');
  await expect(rules).toContainText('22:00-02:00');
  await expect(rules).not.toContainText('01:00-05:00');
});

test('FE4-08: with no window known the card names none and shades none', async ({ page }) => {
  await setup(page, (s) => {
    if (s.path === 'infra/water/status') return { body: waterStatus({ can_manage: false }) };
    if (s.method === 'GET' && s.path === 'infra/water/meters/A') return { body: meter('A', 5000) };
    if (s.path.startsWith('infra/water/events?')) return { body: empty };
    if (/\/series\?/.test(s.path)) return { body: { items: [{ start: new Date(Date.now() - 3600_000).toISOString(), end: new Date().toISOString(), litres: 12 }] } };
    return undefined;
  });
  await refreshWater(page);
  await mountCard(page, 'A', null);
  await expect(page.locator('water-meter-card [data-meter-rules]')).toHaveText('חלון הלילה של ההתקנה אינו זמין לצפייה');
  await expect(page.locator('water-meter-card [data-night-note]')).toHaveText('ליטר לשעה');
});

// ------------------------------------------------------------------------------------------------ compare-page screenshots (SW_SHOTS_DIR only)

const SHOTS = process.env.SW_SHOTS_DIR || '';
for (const scheme of ['light', 'dark'] as const) {
  for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'phone', width: 390, height: 844 }]) {
    test(`shots: ${vp.name} ${scheme}`, async ({ page }) => {
      test.skip(!SHOTS, 'SW_SHOTS_DIR not set');
      test.setTimeout(120_000);
      const fs = await import('node:fs');
      fs.mkdirSync(SHOTS, { recursive: true });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      const fx: { current: Fixture | null } = { current: null };
      const runs = automationsHandler(fx, () => ANSWERS.notPaired);
      await setup(page, (s) => {
        if (s.path === 'infra/water/status') return { body: waterStatus({ can_manage: false, can_configure: false, night_from: '22:00', night_to: '02:00' }) };
        if (s.path === 'infra/water/alerts') return fail('forbidden', 'אין הרשאה', 403);
        if (s.method === 'GET' && s.path === 'infra/water/meters') return { body: { items: [meter('A', 5000, 'מונה לובי')] } };
        if (s.method === 'GET' && s.path === 'infra/water/meters/A') return { body: meter('A', 5000, 'מונה לובי') };
        if (s.path.startsWith('infra/water/events?')) return { body: { items: [alert('e1', 'A', 7, 3)], summary: { ...empty.summary, open: 1, open_leaks: 1, snoozed: 1 } } };
        if (/\/series\?/.test(s.path)) {
          const base = Date.now() - 24 * 3600_000;
          return { body: { items: Array.from({ length: 24 }, (_, i) => ({ start: new Date(base + i * 3600_000).toISOString(), end: new Date(base + (i + 1) * 3600_000).toISOString(), litres: 20 + ((i * 37) % 60) })) } };
        }
        return runs(s);
      }, ['water.view', 'water.ack', 'automation.manage', 'script.run', 'devices.control']);
      fx.current = await automationFixture(page);
      await refreshWater(page);
      await page.evaluate((dark) => {
        if (dark) document.documentElement.setAttribute('data-theme', 'dark');
        document.body.style.background = 'var(--sw-bg, Canvas)';
      }, scheme === 'dark');
      const shot = (name: string) => page.screenshot({ path: path.join(SHOTS, `${vp.name}-${scheme}-${name}.png`) });
      const clear = () => page.evaluate(() => document.querySelectorAll('body > *:not(script)').forEach((e) => e.remove()));
      // 1. the meter card of a viewer: the stored window, an alert opened last week and snoozed for three days
      await page.evaluate(() => {
        const el = document.createElement('water-meters-page') as unknown as HTMLElement & { params: URLSearchParams; segments: string[] };
        el.segments = [];
        el.params = new URLSearchParams('meter=A');
        document.body.append(el);
      });
      await page.waitForTimeout(1500);
      await shot('1-meter-card-viewer');
      await clear();
      // 2. the editor's "run now" while the bridge is not paired
      await openEditor(page, fx.current.auto.id);
      await page.locator('automation-builder [data-run-now]').click();
      await page.waitForTimeout(800);
      await shot('2-editor-run-not-sent');
    });
  }
}
