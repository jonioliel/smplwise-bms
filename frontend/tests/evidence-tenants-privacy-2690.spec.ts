import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import type { TenantPrivacyRequest, TenantRetention } from '../src/api/generated/wire-tenants-privacy';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { named } from './helpers/unit-types';

// TENANTS-PRIVACY-2690: the operator's privacy tab of Tenant Relations on the REAL build against mocked routes (invented buildings and
// names only) - the residents' requests (open, then all), "prepare the copy" with the request's revision, the ready copy downloaded as a
// file, erasure only after typing ERASE (the dialog says what stays), decline with a reason, an erased resident shown as a former
// resident, a request this user recorded waiting for another manager, the retention values with what is due now and the opt-out
// word's counts, and a user without tenants.manage never offered the tab. Nothing scrolls
// sideways; on desktop and tablet the page does not scroll either; on a phone the retention is its own view.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-privacy-2690.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-privacy-2690');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const notFound = (route: Route) => json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
const NOW = '2026-12-16T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.file.export', 'notices.view'];

const request = (id: string, kind: 'copy' | 'erase', state: TenantPrivacyRequest['state'], name: string, o: Partial<TenantPrivacyRequest> = {}): TenantPrivacyRequest => ({
  id, kind, state, via: 'app', asked_by_name: '', reason: null, created_at: '2026-12-15T09:00:00Z', handled_at: null, ready_until: null, revision: 1,
  hold_until: null, on_hold: false, notice: '', withdrawn_why: null, building_id: 'b1', building: 'בניין הדקל', second_needed: false, second_why: null, number_changed_at: null, number_notice: null, copy_from: null, card: { id: `c-${id}`, name, unit: '4', removed: false, purged: false }, ...o,
});

const RETENTION: TenantRetention = {
  values: { messages_months: 12, inquiries_months: 24, payments_months: 24, activity_months: 24, activity_sensitive_months: 36, link_sends_months: 12, former_resident_days: 30 },
  due: { messages: 3, inquiries: 0, payments: 0, activity: 12, link_sends: 0, former_residents: 1 },
  opt_out: { received: 2, applied: 1, unchanged: 0, retried: 1, failed: 0, dropped: 1 },
};

type Call = { method: string; path: string; body: unknown };

async function install(page: Page, perms = PERMS): Promise<Call[]> {
  const calls: Call[] = [];
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms, count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const rows: TenantPrivacyRequest[] = [
    request('r1', 'copy', 'open', 'נועה לדוגמה'),
    request('r2', 'erase', 'open', 'אורי לדוגמה', { card: { id: 'c-r2', name: 'אורי לדוגמה', unit: '7', removed: false, purged: false } }),
    request('r3', 'copy', 'open', 'שירה לדוגמה', { via: 'management', second_needed: true }), // this user recorded it: another manager prepares it
    request('r4', 'erase', 'done', '', { card: { id: 'c-r4', name: '', unit: '2', removed: true, purged: true }, handled_at: '2026-12-01T09:00:00Z' }),
    // a full page and one more: the list pages (five rows), so the tab never scrolls
    request('r5', 'copy', 'open', 'גיל לדוגמה', { created_at: '2026-12-14T09:00:00Z' }),
    request('r6', 'copy', 'open', 'מאיה לדוגמה', { created_at: '2026-12-13T09:00:00Z' }),
    request('r7', 'copy', 'open', 'עדי לדוגמה', { created_at: '2026-12-12T09:00:00Z' }),
  ];
  const bump = (r: TenantPrivacyRequest, patch: Partial<TenantPrivacyRequest>) => Object.assign(r, patch, { revision: r.revision + 1, handled_at: NOW });
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body: unknown = method === 'GET' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })();
    calls.push({ method, path: p + u.search, body });
    if (p === 'tenants/summary') return json(route, { kind: 'residential', buildings: [], can: {} });
    if (p === 'tenants/privacy/retention') return json(route, RETENTION);
    if (p === 'tenants/privacy/requests' && method === 'GET') {
      const open = u.searchParams.get('state') === 'open';
      return json(route, { requests: rows.filter((r) => !open || r.state === 'open' || r.state === 'ready') });
    }
    const m = /^tenants\/privacy\/requests\/([a-z0-9]+)\/(fulfil|decline|copy)$/.exec(p);
    const r = m && rows.find((x) => x.id === m[1]);
    if (!m || !r) return notFound(route);
    const b = (body ?? {}) as { revision?: number; confirm?: string; reason?: string };
    if (m[2] === 'copy') {
      return route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="resident-data.json"' }, body: '{"sections":{}}' });
    }
    if (b.revision !== r.revision) return json(route, { code: 'tenants_revision_conflict', user_message: 'הבקשה השתנתה', retryable: false, correlation_id: 'm', details: {} }, 409);
    if (m[2] === 'decline') return json(route, { request: bump(r, { state: 'declined', reason: b.reason as TenantPrivacyRequest['reason'] }) });
    if (r.kind === 'copy') return json(route, { request: bump(r, { state: 'ready', ready_until: '2026-12-23T08:00:00Z' }) });
    if (b.confirm !== 'ERASE') return json(route, { code: 'tenants_privacy_confirm', user_message: 'צריך אישור', retryable: false, correlation_id: 'm', details: {} }, 422);
    return json(route, { request: bump(r, { state: 'done', card: { ...r.card, name: '', purged: true } }), left_over: ['cust7'] });
  });
  return calls;
}

async function noSidewaysScroll(page: Page) {
  await expectNoSidewaysScroll(page);
}

const wide = () => test.info().project.name !== 'mobile';
const screen = (page: Page) => page.locator('sw-app tenants-privacy');

test.describe("Tenant Relations: residents' privacy requests (operator)", () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('the tab: the open requests, the retention beside them; prepare a copy with the revision, then download it', async ({ page }) => {
    const calls = await install(page);
    await page.goto(url('/tenants/privacy'));
    const s = screen(page);
    await expect(s.locator('[data-request]')).toHaveCount(5); // six open, five on a page
    await expect(s.locator('[data-privacy-list] sw-pager')).toBeVisible();
    await expect(s.locator('[data-request="r1"]')).toContainText('נועה לדוגמה');
    await expect(s.locator('[data-request="r3"]')).toContainText('הוגשה בשם הדייר על ידי ההנהלה'); // TENANTS-PRIVACY-ON-BEHALF: a user no longer known
    await expect(s.locator('[data-request="r3"] [data-second]')).toContainText('ממתינה לאישור של מנהל נוסף או של מנהל המערכת');
    await expect(s.locator('[data-request="r3"] [data-prepare]')).toHaveCount(0);
    if (wide()) {
      await expect(page.locator('sw-app sw-tabs[data-area-tabs]').first().locator('[role="tab"]')).toHaveText(['דיירים', 'פרטיות', 'לוח הודעות']);
      await expect(s.locator('[data-privacy-retention]')).toBeVisible();
      await expect(s.locator('[data-retention="messages"]')).toContainText('12 חודשים');
      await expect(s.locator('[data-retention="activity"]')).toContainText('למחיקה עכשיו: 12');
      await expect(s.locator('[data-opt-out]')).toContainText('התקבלו 3, הוחלו 1, לא טופלו 1');
      const tall = await page.evaluate(() => document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight);
      expect(tall).toBeLessThanOrEqual(1);
    } else {
      await expect(s.locator('[data-privacy-retention]')).toBeHidden(); // the phone: the list first, the retention as its own view
      await s.locator('[data-privacy-view]').click();
      await expect(s.locator('[data-privacy-retention]')).toBeVisible();
      await expect(s.locator('[data-privacy-list]')).toBeHidden();
      await noSidewaysScroll(page);
      await page.screenshot({ path: path.join(OUT, `retention-${test.info().project.name}.png`) });
      await s.locator('[data-privacy-view]').click();
    }
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `list-${test.info().project.name}.png`) });

    await s.locator('[data-request="r1"] [data-prepare]').click();
    await expect(s.locator('[data-privacy-note]')).toContainText('העותק מוכן');
    const fulfil = calls.find((c) => c.method === 'POST' && c.path === 'tenants/privacy/requests/r1/fulfil');
    expect(fulfil?.body).toEqual({ revision: 1 });
    await expect(s.locator('[data-request="r1"]')).toHaveAttribute('data-state', 'ready');
    const download = page.waitForEvent('download');
    await s.locator('[data-request="r1"] [data-download]').click();
    expect((await download).suggestedFilename()).toBe('resident-data.json');
    await expect(s.locator('[data-privacy-note]')).toContainText('העותק הורד ונרשם ביומן');
  });

  test('erasure only after typing ERASE; the dialog says what stays; afterwards the person is a former resident', async ({ page }) => {
    const calls = await install(page);
    await page.goto(url('/tenants/privacy'));
    const s = screen(page);
    await s.locator('[data-request="r2"] [data-erase]').click();
    const dialog = s.locator('[data-erase-dialog]');
    await expect(dialog).toContainText('אורי לדוגמה');
    await expect(dialog).toContainText('אי אפשר לבטל');
    await expect(dialog).toContainText('נשארים: שורות התשלום של היחידה עם הערות הגזבר');
    await expect(dialog.locator('[data-erase-bills]')).toContainText('השם והפרטים נשארים בו ובחשבונות שהופקו'); // CUSTOMER-ERASE-FORMER-2800
    await expect(dialog.locator('sw-button[data-erase-run]')).toHaveAttribute('disabled', ''); // sw-button reflects it on the host
    await dialog.locator('input[data-erase-confirm]').fill('erase');
    await expect(dialog.locator('sw-button[data-erase-run]')).toHaveAttribute('disabled', ''); // the exact word only
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `erase-${test.info().project.name}.png`) });
    await dialog.locator('input[data-erase-confirm]').fill('ERASE');
    await expect(dialog.locator('sw-button[data-erase-run]')).not.toHaveAttribute('disabled', '');
    await dialog.locator('[data-erase-run]').click();
    await expect(s.locator('[data-privacy-note]')).toContainText('הפרטים נמחקו');
    await expect(s.locator('[data-left-over]')).toContainText('נשארו פרטים שהמערכת לא יודעת אם הם של מי שנמחק'); // CUSTOMER-ERASE-NUMBER-2800
    await expect(s.locator('[data-left-over] a')).toHaveAttribute('href', '#/tenants/residents/customer/cust7');
    const sent = calls.find((c) => c.method === 'POST' && c.path === 'tenants/privacy/requests/r2/fulfil');
    expect(sent?.body).toEqual({ revision: 1, confirm: 'ERASE' });
    await expect(s.locator('[data-request="r2"]')).toHaveCount(0); // done: not open any more
    await s.locator('[data-filter="all"]').click();
    await expect(s.locator('[data-request]')).toHaveCount(5); // seven in all, five on the first page
    await expect(s.locator('[data-request="r2"] b')).toHaveText('דייר לשעבר');
    await expect(s.locator('[data-request="r4"] b')).toHaveText('דייר לשעבר');
    await expect(s.locator('[data-request="r4"] [data-erase], [data-request="r4"] [data-decline]')).toHaveCount(0);
  });

  test('decline with a reason; a user without tenants.manage is not offered the tab', async ({ page }) => {
    const calls = await install(page);
    await page.goto(url('/tenants/privacy'));
    const s = screen(page);
    await s.locator('[data-request="r3"] [data-decline]').click();
    const dialog = s.locator('[data-decline-dialog]');
    await dialog.locator('select[data-decline-reason]').selectOption('duplicate');
    await noSidewaysScroll(page);
    await dialog.locator('[data-decline-run]').click();
    await expect(s.locator('[data-privacy-note]')).toContainText('הבקשה נדחתה');
    expect(calls.find((c) => c.path === 'tenants/privacy/requests/r3/decline')?.body).toEqual({ revision: 1, reason: 'duplicate' });
    await s.locator('[data-filter="all"]').click();
    await expect(s.locator('[data-request="r3"]')).toContainText('בקשה כפולה');

    await page.goto('about:blank');
    await install(page, ['tenants.view', 'notices.view']);
    await page.goto(url('/tenants/residents'));
    if (wide()) await expect(page.locator('sw-app sw-tabs[data-area-tabs]').first().locator('[role="tab"]')).toHaveText(['דיירים', 'לוח הודעות']);
    await expect(page.locator('sw-app tenants-privacy')).toHaveCount(0);
  });
});
