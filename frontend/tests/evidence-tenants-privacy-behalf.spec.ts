import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import type { TenantPrivacyRequest, TenantRetention } from '../src/api/generated/wire-tenants-privacy';
import type { TenantResidentRow } from '../src/api/generated/wire-tenants-residents';
import { named } from './helpers/unit-types';

// TENANTS-PRIVACY-ON-BEHALF evidence (docs/changes/TENANTS-PRIVACY-ON-BEHALF.md): "a request on behalf of a resident" in the operator's
// privacy tab, on the REAL build against mocked routes, and the residents' page from its BUILT bundle (npm run build:resident) - invented
// buildings and names only. The manager picks the building, finds the resident (five at most, a narrower search for more - nothing
// scrolls), picks a copy or erasure, says how the request came (in person, by phone, in writing) and confirms the resident asked (round 2,
// review M2: both reach the server and its log); the dialog says the request is logged under their name, another
// manager handles it and the resident sees it was made on their behalf. The row then names who recorded it; recording again answers the
// open request and says so; a user who manages no building is not offered it. On the residents' page the request reads "made on your
// behalf by the management" - never a staff name - also once it was declined (review L1); an older gate without `via` shows no mark.
// The owner's M1 decision (17.12): an erasure made on the resident's behalf waits (the row says until when, and whether the resident was
// told - or that nobody could be); the residents' page tells the resident on its home screen and offers "I did not ask for it" beside
// the request while it is open; the module's settings hold the wait and the notice, each warning when it is switched off.
// Three sizes; screenshots in docs/design/evidence/TENANTS-PRIVACY-ON-BEHALF/.
//   npm run build && npm run build:resident && npx playwright test tests/evidence-tenants-privacy-behalf.spec.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-PRIVACY-ON-BEHALF');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2026-12-17T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.file.export', 'notices.view'];
const ME = 'נועה כהן';

const building = (id: string, name: string, can_manage: boolean) => ({
  id, name, site_id: 's1', site_name: 'אתר לדוגמה', kind: 'residential', floors: 4, units: 16, cards: 20, committee: false, can_manage, sees_phones: true,
});
const resident = (id: string, name: string, unit: string, paired = false): TenantResidentRow => ({
  id, unit_id: `u${unit}`, name, role: 'tenant', phone_masked: '050-•••-••01', wa_consent: 'yes',
  app: { state: paired ? 'paired' : 'none', link_sent_at: null, devices: paired ? 1 : 0 }, lives_from: null, lives_until: null, lang: 'he',
  revision: 1, unit_label: unit, floor_id: 'f2', floor_name: 'קומה 2', floor_level: 2, status: 'current', channel: paired ? 'app' : 'wa', removed: false, removed_at: null,
});
const RESIDENTS = [
  resident('c1', 'רות לדוגמה', '4'), resident('c2', 'משה לדוגמה', '5', true), resident('c3', 'דליה לדוגמה', '6'), resident('c4', 'יוסי לדוגמה', '7'),
  resident('c5', 'אביבה לדוגמה', '8'), resident('c6', 'רפאל לדוגמה', '9'), resident('c7', 'רינה לדוגמה', '10'),
];
const RETENTION: TenantRetention = {
  values: { messages_months: 12, inquiries_months: 24, payments_months: 24, activity_months: 24, activity_sensitive_months: 36, link_sends_months: 12, former_resident_days: 30 },
  due: { messages: 0, inquiries: 0, payments: 0, activity: 0, link_sends: 0, former_residents: 0 },
  opt_out: { received: 0, applied: 0, unchanged: 0, retried: 0, failed: 0, dropped: 0 },
};
const request = (id: string, card: TenantResidentRow, kind: 'copy' | 'erase', o: Partial<TenantPrivacyRequest> = {}): TenantPrivacyRequest => ({
  id, kind, state: 'open', via: 'app', asked_by_name: '', reason: null, created_at: '2026-12-16T09:00:00Z', handled_at: null, ready_until: null, revision: 1,
  hold_until: null, on_hold: false, notice: '', withdrawn_why: null,
  building_id: 'b1', building: 'בניין הדקל', second_needed: false, second_why: null, number_changed_at: null, number_notice: null, copy_from: null, card: { id: card.id, name: card.name, unit: card.unit_label, removed: false, purged: false }, ...o,
});

type Call = { method: string; path: string; body: unknown };

async function install(page: Page, o: { manage?: boolean; existing?: boolean; rows?: TenantPrivacyRequest[] } = {}): Promise<Call[]> {
  const calls: Call[] = [];
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: PERMS, count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const manage = o.manage ?? true;
  const rows: TenantPrivacyRequest[] = o.rows ?? [request('r1', RESIDENTS[2], 'copy')];
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body: unknown = method === 'GET' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })();
    calls.push({ method, path: p + u.search, body });
    if (p === 'tenants/summary') {
      return json(route, { kind: 'residential', buildings: [building('b1', 'בניין הדקל', manage), building('b2', 'מגדל האלה', manage), building('b3', 'בית הגפן', false)], can: {} });
    }
    if (p === 'tenants/privacy/retention') return json(route, RETENTION);
    if (p === 'tenants/privacy/requests' && method === 'GET') return json(route, { requests: rows });
    if (p === 'tenants/privacy/requests' && method === 'POST') {
      const b = body as { card_id: string; kind: 'copy' | 'erase' };
      const card = RESIDENTS.find((r) => r.id === b.card_id)!;
      if (o.existing) return json(route, { request: request('r9', card, b.kind), existing: true });
      const made = request(`r${rows.length + 1}`, card, b.kind, { via: 'management', asked_by_name: ME, second_needed: true, created_at: NOW });
      rows.unshift(made);
      return json(route, { request: made, existing: false });
    }
    const search = /^tenants\/buildings\/(b1|b2)\/cards\/search$/.exec(p);
    if (search && method === 'POST') {
      const b = body as { q?: string; offset: number; limit: number };
      const hits = RESIDENTS.filter((r) => !b.q || r.name.includes(b.q) || r.unit_label === b.q);
      return json(route, { total: hits.length, people: hits.length, offset: 0, limit: b.limit, rows: hits.slice(0, b.limit) });
    }
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  return calls;
}

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`) });
}

/** Nothing scrolls: not the page sideways, not the dialog's body. */
async function noScroll(page: Page): Promise<void> {
  const over = await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth);
  expect(over, 'no sideways scroll').toBeLessThanOrEqual(1);
  const dialog = page.locator('sw-dialog[data-behalf-dialog]');
  if (await dialog.count()) {
    const inner = await dialog.evaluate((el) => {
      const body = el.shadowRoot!.querySelector<HTMLElement>('.body')!;
      const box = el.shadowRoot!.querySelector<HTMLElement>('.box')!;
      return { body: body.scrollHeight - body.clientHeight, box: box.scrollHeight - box.clientHeight };
    });
    expect(inner.body, 'the dialog body does not scroll').toBeLessThanOrEqual(1);
    expect(inner.box, 'the dialog does not scroll').toBeLessThanOrEqual(1);
  }
}

const screen = (page: Page) => page.locator('sw-app tenants-privacy');

test.describe('Tenant Relations: a privacy request on behalf of a resident (operator)', () => {
  test('building, resident, kind and the confirmation; the dialog says what happens; the row names who recorded it', async ({ page }, info) => {
    const calls = await install(page);
    await page.goto(url('/tenants/privacy'));
    const s = screen(page);
    await expect(s.locator('[data-request="r1"]')).toContainText('מהאפליקציה');
    await s.locator('[data-behalf-open]').click();
    const d = page.locator('sw-dialog[data-behalf-dialog]');
    await expect(d.locator('[data-behalf-search]')).toBeVisible(); // the dialog's host is not laid out (its box is in the top layer)
    await expect(d.locator('[data-behalf-building] option')).toHaveText(['בניין הדקל', 'מגדל האלה']); // only the buildings this user manages
    await expect(d.locator('[data-behalf-results] label.pick')).toHaveCount(5); // five at most: the dialog never scrolls
    await expect(d.locator('[data-behalf-more]')).toContainText('יש עוד 2');
    await expect(d.locator('[data-card="c2"] [data-has-app]')).toBeVisible();
    await expect(d.locator('[data-behalf-transparency]')).toContainText('תירשם ביומן הפעולות על שמך');
    await expect(d.locator('[data-behalf-transparency]')).toContainText('הוגשה בשמו על ידי ההנהלה');
    await expect(d.locator('sw-button[data-behalf-run]')).toHaveAttribute('disabled', '');
    await d.locator('[data-behalf-search] input').fill('רינה');
    await expect(d.locator('[data-behalf-results] label.pick')).toHaveCount(1);
    await d.locator('[data-card="c7"]').click();
    await expect(d.locator('sw-button[data-behalf-run]')).toHaveAttribute('disabled', ''); // not before the confirmation
    await d.locator('[data-behalf-kind] [data-kind="erase"]').click();
    // the owner's M1 decision: the resident is told and can cancel it; another manager carries it out after the wait
    await expect(d.locator('[data-behalf-erase-note]')).toContainText('יקבל הודעה ויוכל לבטל אותה');
    await expect(d.locator('[data-behalf-erase-note]')).toContainText('מנהל נוסף יבצע אותה אחרי זמן ההמתנה ואחרי הקלדת ERASE');
    // how the request came: nothing is chosen for the manager (review M2)
    await expect(d.locator('[data-behalf-channel] [data-channel]')).toHaveText(['באופן אישי', 'בטלפון', 'בכתב']);
    await expect(d.locator('[data-behalf-channel] [aria-checked="true"]')).toHaveCount(0);
    await d.locator('sw-checkbox[data-behalf-confirm]').click();
    await expect(d.locator('sw-button[data-behalf-run]')).toHaveAttribute('disabled', ''); // not before the channel
    await d.locator('[data-behalf-channel] [data-channel="written"]').click();
    await expect(d.locator('sw-button[data-behalf-run]')).not.toHaveAttribute('disabled', '');
    await noScroll(page);
    await shot(page, info, 'dialog');
    await d.locator('[data-behalf-run]').click();
    await expect(d).toHaveCount(0);
    const sent = calls.filter((c) => c.method === 'POST' && c.path === 'tenants/privacy/requests');
    // the card, the kind, how it came and the manager's word: the server takes who and when itself
    expect(sent.map((c) => c.body)).toEqual([{ card_id: 'c7', kind: 'erase', attested: true, channel: 'written' }]);
    const search = calls.find((c) => c.path.endsWith('/cards/search') && (c.body as { q?: string }).q === 'רינה');
    expect(search?.path).toBe('tenants/buildings/b1/cards/search'); // the text in the body, never in the address
    await expect(s.locator('[data-privacy-note]')).toContainText('הבקשה נרשמה בשם רינה לדוגמה');
    const row = s.locator('[data-request="r2"]');
    await expect(row).toContainText('הוגשה בשם הדייר על ידי נועה כהן');
    await expect(row.locator('[data-second]')).toBeVisible(); // the same path: another manager carries it out
    await expect(row.locator('[data-erase]')).toHaveCount(0);
    await noScroll(page);
    await shot(page, info, 'list');
  });

  test('the open request of that kind is the answer, said so; no managed building, no button', async ({ page }, info) => {
    await install(page, { existing: true });
    await page.goto(url('/tenants/privacy'));
    const s = screen(page);
    await s.locator('[data-behalf-open]').click();
    const d = page.locator('sw-dialog[data-behalf-dialog]');
    await d.locator('[data-card="c1"]').click();
    await d.locator('[data-behalf-channel] [data-channel="in_person"]').click();
    await d.locator('sw-checkbox[data-behalf-confirm]').click();
    await d.locator('[data-behalf-run]').click();
    await expect(s.locator('[data-privacy-note]')).toContainText('לרות לדוגמה כבר יש בקשה פתוחה כזו מהאפליקציה');
    await noScroll(page);
    await shot(page, info, 'existing');

    await page.goto('about:blank');
    await install(page, { manage: false });
    await page.goto(url('/tenants/privacy'));
    await expect(screen(page).locator('[data-request="r1"]')).toBeVisible();
    await expect(screen(page).locator('[data-behalf-open]')).toHaveCount(0);
  });

  test('an erasure made on the resident\'s behalf waits: until when, whether the resident was told, and a cancel by the resident (owner M1)', async ({ page }, info) => {
    const made = { via: 'management' as const, asked_by_name: ME, created_at: NOW };
    await install(page, { rows: [
      request('w1', RESIDENTS[6], 'erase', { ...made, hold_until: '2026-12-24T08:00:00Z', on_hold: true, notice: 'none' }),
      request('w2', RESIDENTS[1], 'erase', { ...made, hold_until: '2026-12-24T08:00:00Z', on_hold: true, notice: 'page_whatsapp_queued', second_needed: true }),
      request('w3', RESIDENTS[0], 'copy', { ...made, state: 'withdrawn', notice: 'whatsapp_sent', withdrawn_why: 'not_requested', handled_at: NOW }),
      request('w4', RESIDENTS[3], 'erase', { ...made, hold_until: '2026-12-10T08:00:00Z', on_hold: false, notice: 'off' }),
      request('w5', RESIDENTS[4], 'copy', { ...made, notice: 'page_whatsapp_limited' }),
    ] });
    await page.goto(url('/tenants/privacy'));
    const s = screen(page);
    const waiting = s.locator('[data-request="w1"]');
    await expect(waiting.locator('[data-hold]')).toContainText('ממתינה עד 24.12.2026');
    await expect(waiting.locator('[data-erase]')).toHaveCount(0); // nobody carries it out before the wait is over
    await expect(waiting.locator('[data-notice="none"]')).toContainText('לא נשלחה הודעה: אין לדייר ערוץ');
    // re-review L1/L2: the page notice is posted (not read); a WhatsApp notice is queued until its sending is confirmed
    const told = s.locator('[data-request="w2"] [data-notice="page_whatsapp_queued"]');
    await expect(told).toContainText('פורסמה לדייר בדף שלו');
    await expect(told).toContainText('הודעת וואטסאפ בתור');
    await expect(told).not.toContainText('נשלחה');
    await expect(s.locator('[data-request="w2"] [data-hold]')).toBeVisible();
    await expect(s.locator('[data-request="w3"]')).toContainText('הדייר ביטל: לא ביקש');
    await expect(s.locator('[data-request="w3"] [data-notice="whatsapp_sent"]')).toContainText('נשלחה הודעה לדייר בוואטסאפ');
    // re-review M2: one WhatsApp notice per resident in 24 hours - a held one says so
    await expect(s.locator('[data-request="w5"] [data-notice="page_whatsapp_limited"]')).toContainText('כבר נשלחה הודעה');
    const over = s.locator('[data-request="w4"]');
    await expect(over.locator('[data-hold]')).toHaveCount(0); // the wait is over: another manager may carry it out
    await expect(over.locator('[data-erase]')).toBeVisible();
    await expect(over.locator('[data-notice="off"]')).toContainText('ההודעה לדייר כבויה');
    await noScroll(page);
    await shot(page, info, 'waiting');
  });
});

// ---------------------------------------------------------------- the module's settings (owner M1: the wait and the notice)

const SETTINGS_SCHEMA = [
  { key: 'site.kind', default: 'residential', type: 'choice', who: 'sys', per_building: true, choices: ['residential', 'commercial', 'mixed'] },
  { key: 'privacy.phones_masked', default: 'masked', type: 'choice', who: 'mgmt', per_building: false, choices: ['masked', 'shown'] },
  { key: 'privacy.behalf_erase_wait_days', default: 7, type: 'int', who: 'sys', per_building: false, min: 0, max: 30, zero_ok: false },
  { key: 'privacy.behalf_notice', default: true, type: 'bool', who: 'sys', per_building: false },
  { key: 'retention.former_resident_days', default: 30, type: 'int', who: 'mgmt', per_building: false, min: 1, max: 365, zero_ok: false },
];

async function installSettings(page: Page): Promise<Array<Record<string, unknown>>> {
  const puts: Array<Record<string, unknown>> = [];
  await installGeneratorMock(page, { perms: [...PERMS, 'tenants.configure', 'system.configure'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  let d = {
    revision: 3, switches: { enabled: true, gate_enabled: true, gate_prefix: 'home', gate_browser: true },
    values: Object.fromEntries(SETTINGS_SCHEMA.map((x) => [x.key, x.default])), buildings: {}, schema: SETTINGS_SCHEMA,
    can: { mgmt: true, sys: true, mgmt_buildings: ['b1'] }, places: [{ id: 'b1', name: 'בניין הדקל', site_name: 'אתר לדוגמה' }],
  };
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'tenants/settings' && req.method() === 'GET') return json(route, d);
    if (p === 'tenants/settings' && req.method() === 'PUT') {
      const b = req.postDataJSON() as { values?: Record<string, string | number | boolean> };
      puts.push(b);
      d = { ...d, revision: d.revision + 1, values: { ...d.values, ...(b.values ?? {}) } };
      return json(route, d);
    }
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  return puts;
}

test.describe('Tenant Relations settings: the resident\'s wait and notice for a request made on their behalf (owner M1)', () => {
  test('seven days and the notice on by default; 0 days or the notice off each warn; the save sends both', async ({ page }, info) => {
    const puts = await installSettings(page);
    await page.goto(url('/system/tenants'));
    const root = page.locator('system-tenants');
    await root.locator('select[data-group]').selectOption('privacy');
    const wait = root.locator('[data-row="privacy.behalf_erase_wait_days"]');
    const notice = root.locator('[data-row="privacy.behalf_notice"]');
    await expect(wait.locator('input[data-setting]')).toHaveValue('7');
    await expect(wait).toContainText('ימים');
    await expect(root.locator('[data-warn]')).toHaveCount(0);
    await wait.locator('input[data-setting]').fill('0');
    await expect(wait.locator('[data-warn]')).toContainText('מחיקה בשם דייר תתבצע בלי זמן המתנה לדייר');
    await notice.locator('sw-toggle').click();
    await expect(notice.locator('[data-warn]')).toContainText('בלי הודעה לדייר');
    await wait.locator('input[data-setting]').fill('31');
    await expect(root.locator('sw-button[data-settings-save]')).toHaveAttribute('disabled', ''); // 0-30 only
    await wait.locator('input[data-setting]').fill('0');
    await noScroll(page);
    await shot(page, info, 'settings');
    await root.locator('sw-button[data-settings-save]').click();
    await expect.poll(() => puts.length).toBe(1);
    expect(puts[0].values).toEqual({ 'privacy.behalf_erase_wait_days': 0, 'privacy.behalf_notice': false });
  });
});

// ---------------------------------------------------------------- the residents' page (its built bundle)

const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const ORIGIN = 'https://res-behalf.arx.example.test';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

async function serveResident(page: Page, requests: unknown[], o: { behalf?: number; posts?: unknown[] } = {}): Promise<void> {
  let session: string | null = null;
  let list = requests;
  const reply = (route: Route, status: number, body: unknown) =>
    route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    if (p === '/home/') return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(BUNDLE!, 'index.html')) });
    const asset = /^\/home\/assets\/([^/]+)$/.exec(p);
    if (asset) {
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return reply(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    const name = `${req.method()} ${p.slice('/home/api'.length)}`;
    if (name === 'POST /session') {
      session = 's1';
      return reply(route, 200, { session, expires_in: 900, device_id: 'd1' });
    }
    if (req.headers()['x-gate-session'] !== session) return reply(route, 401, { code: 'session_required' });
    if (name === 'GET /me') {
      return reply(route, 200, {
        device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: '2026-12-15T09:00:00Z' },
        cards: [{ id: 'c1', name: 'רינה לדוגמה', role: 'tenant', building: 'בניין הדקל', unit: '10', lang: 'he' }],
        consent: { asked: false, answer: 'yes' }, consent_editable: true, new_devices: 0, features: ['privacy'],
        ...(o.behalf !== undefined ? { privacy_behalf: o.behalf } : {}),
      });
    }
    if (name === 'GET /privacy') return reply(route, 200, { requests: list, copy_ready: false });
    if (name === 'POST /privacy/not-requested') {
      const b = req.postDataJSON() as { request_id: string };
      o.posts?.push(b);
      list = list.map((r) => ((r as { id: string }).id === b.request_id ? { ...(r as object), state: 'withdrawn' } : r));
      o.behalf = 0;
      return reply(route, 200, { requests: list });
    }
    return reply(route, 404, { code: 'not_found' });
  });
}

test.describe('Tenant Relations: a request made on the resident\'s behalf, on the residents\' page', () => {
  test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

  test('the page says the request was made on your behalf by the management - never a staff name', async ({ page }, info) => {
    const at = '2026-12-17T08:00:00Z';
    await serveResident(page, [
      { id: 'p2', kind: 'erase', state: 'open', via: 'management', created_at: at, handled_at: null, ready_until: null, reason: null },
      { id: 'p1', kind: 'copy', state: 'open', via: 'app', created_at: at, handled_at: null, ready_until: null, reason: null },
    ]);
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
    await page.locator('nav [data-tab="settings"]').click();
    const part = page.locator('[data-part="privacy"]');
    await expect(part).toBeVisible();
    await expect(part.locator('[data-role="privacy-erase"]')).toContainText('בקשת המחיקה התקבלה');
    const mark = part.locator('[data-role="privacy-on-behalf"]');
    await expect(mark).toHaveCount(1); // the erasure only: the copy was the resident's own ask in the app
    await expect(mark).toHaveAttribute('data-kind', 'erase');
    await expect(mark).toContainText('הבקשה הוגשה בשמך על ידי חברת הניהול');
    await expect(part).not.toContainText(ME);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, 'no sideways scroll').toBeLessThanOrEqual(0);
    await mark.scrollIntoViewIfNeeded();
    await shot(page, info, 'resident');
  });

  test('a declined request made on the resident\'s behalf still says so (review L1); an older gate without `via` shows no mark', async ({ page }, info) => {
    const at = '2026-12-17T08:00:00Z';
    await serveResident(page, [
      { id: 'p3', kind: 'erase', state: 'declined', via: 'management', created_at: at, handled_at: at, ready_until: null, reason: 'not_verified' },
    ]);
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
    await page.locator('nav [data-tab="settings"]').click();
    const part = page.locator('[data-part="privacy"]');
    await expect(part.locator('[data-role="privacy-declined"]')).toContainText('הבקשה האחרונה לא אושרה');
    const mark = part.locator('[data-role="privacy-on-behalf"]');
    await expect(mark).toHaveCount(1);
    await expect(mark).toHaveAttribute('data-kind', 'erase');
    await expect(mark).toContainText('הבקשה הוגשה בשמך על ידי חברת הניהול');
    await expect(part).not.toContainText(ME);
    await settle(page); // RELEASE-2710-TRAIN: the gate's spec lint - a geometry read after the tab click waits for the page's animations
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, 'no sideways scroll').toBeLessThanOrEqual(0);
    await mark.scrollIntoViewIfNeeded();
    await shot(page, info, 'resident-declined');

    // an older gate (2.69) sends no `via`: its requests are the resident's own - no mark, the rows as before
    await page.goto('about:blank');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await serveResident(page, [
      { id: 'p5', kind: 'copy', state: 'declined', created_at: at, handled_at: at, ready_until: null, reason: 'duplicate' },
      { id: 'p4', kind: 'erase', state: 'open', created_at: at, handled_at: null, ready_until: null, reason: null },
    ]);
    await page.goto(`${ORIGIN}/home/`);
    // the page reopens on the tab it was left on (settings here)
    await expect(page.locator('[data-screen="home"], [data-screen="settings"]').first()).toBeVisible({ timeout: 30_000 });
    await page.locator('nav [data-tab="settings"]').click();
    const old = page.locator('[data-part="privacy"]');
    await expect(old.locator('[data-role="privacy-erase"]')).toContainText('בקשת המחיקה התקבלה');
    await expect(old.locator('[data-role="privacy-declined"]')).toBeVisible();
    await expect(old.locator('[data-role="privacy-on-behalf"]')).toHaveCount(0);
  });

  test('the home screen tells the resident; "I did not ask for it" beside the waiting request cancels it (owner M1)', async ({ page }, info) => {
    const at = '2026-12-17T08:00:00Z';
    const posts: unknown[] = [];
    await serveResident(page, [
      { id: 'p6', kind: 'erase', state: 'open', via: 'management', created_at: at, handled_at: null, ready_until: null, reason: null, hold_until: '2026-12-24T08:00:00Z' },
    ], { behalf: 1, posts });
    await page.goto(`${ORIGIN}/home/`);
    const home = page.locator('[data-screen="home"]');
    await expect(home).toBeVisible({ timeout: 30_000 });
    const note = home.locator('[data-card="privacy-behalf"]');
    await expect(note).toContainText('חברת הניהול הגישה בקשה בשמך');
    await expect(note).not.toContainText(ME);
    await shot(page, info, 'resident-home');
    await note.locator('[data-action="privacy-behalf-open"]').click();
    const part = page.locator('[data-part="privacy"]');
    const hold = part.locator('[data-role="privacy-hold"]'); // the date in the page's own format (day, month's name, year)
    await expect(hold).toContainText('המחיקה לא תבוצע לפני');
    await expect(hold).toContainText('2026');
    const button = part.locator('[data-action="privacy-not-mine"]');
    await expect(button).toHaveText('לא ביקשתי');
    await button.scrollIntoViewIfNeeded();
    await settle(page); // RELEASE-2710-TRAIN: the gate's spec lint - a geometry read after the notice's click waits for the page's animations
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, 'no sideways scroll').toBeLessThanOrEqual(0);
    await shot(page, info, 'resident-not-mine');
    // re-review L4: a short confirmation (the page's own two-step control) - a slip of the finger cancels nothing
    await button.click();
    const confirm = part.locator('[data-action="privacy-not-mine-confirm"]');
    await expect(confirm).toHaveText('כן, לא ביקשתי');
    expect(posts).toHaveLength(0);
    await part.locator('[data-action="privacy-not-mine-cancel"]').click();
    await expect(part.locator('[data-action="privacy-not-mine"]')).toBeVisible();
    expect(posts).toHaveLength(0);
    await part.locator('[data-action="privacy-not-mine"]').click();
    await shot(page, info, 'resident-not-mine-confirm');
    await part.locator('[data-action="privacy-not-mine-confirm"]').click();
    await expect(part).toContainText('הבקשה בוטלה');
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ request_id: 'p6' });
    expect(Object.keys(posts[0] as object).sort()).toEqual(['client_request_id', 'request_id']);
    await expect(part.locator('[data-action="privacy-not-mine"]')).toHaveCount(0);
  });

  test('no "I did not ask" once the request was handled, nor for the resident\'s own request', async ({ page }) => {
    const at = '2026-12-17T08:00:00Z';
    await serveResident(page, [
      { id: 'p8', kind: 'copy', state: 'ready', via: 'management', created_at: at, handled_at: at, ready_until: '2026-12-31T08:00:00Z', reason: null },
      { id: 'p7', kind: 'erase', state: 'open', via: 'app', created_at: at, handled_at: null, ready_until: null, reason: null },
    ]);
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-card="privacy-behalf"]')).toHaveCount(0);
    await page.locator('nav [data-tab="settings"]').click();
    const part = page.locator('[data-part="privacy"]');
    await expect(part.locator('[data-role="privacy-erase"]')).toContainText('בקשת המחיקה התקבלה');
    await expect(part.locator('[data-role="privacy-on-behalf"]')).toHaveCount(1); // the ready copy still says so
    await expect(part.locator('[data-action="privacy-not-mine"]')).toHaveCount(0);
  });
});
