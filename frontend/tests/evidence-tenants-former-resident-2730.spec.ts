import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import type { TenantPrivacyRequest, TenantRetention } from '../src/api/generated/wire-tenants-privacy';
import type { TenantResidentRow } from '../src/api/generated/wire-tenants-residents';
import { named } from './helpers/unit-types';

// TENANTS-FORMER-RESIDENT-UI-2730 evidence (docs/changes/TENANTS-FORMER-RESIDENT-UI-2730.md): in the operator's privacy tab the dialog
// "a request on behalf of a resident" gains a second list - the residents who left (removed cards). A request for one has no wait and
// no notice (the row says there is no page for them), a purged card offers only an erasure, and the list marks such a request as a
// former resident's. Real build against mocked routes, invented names only; three sizes; nothing scrolls. Screenshots in
// docs/design/evidence/TENANTS-FORMER-RESIDENT-UI-2730/.
//   npm run build && npx playwright test tests/evidence-tenants-former-resident-2730.spec.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-FORMER-RESIDENT-UI-2730');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2026-12-19T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.file.export', 'notices.view'];

const building = (id: string, name: string) => ({
  id, name, site_id: 's1', site_name: 'אתר לדוגמה', kind: 'residential', floors: 4, units: 16, cards: 20, committee: false, can_manage: true, sees_phones: true,
});
const resident = (id: string, name: string, unit: string, o: Partial<TenantResidentRow> = {}): TenantResidentRow => ({
  id, unit_id: `u${unit}`, name, role: 'tenant', phone_masked: null, wa_consent: 'yes',
  app: { state: 'none', link_sent_at: null, devices: 0 }, lives_from: null, lives_until: null, lang: 'he',
  revision: 1, unit_label: unit, floor_id: 'f2', floor_name: 'קומה 2', floor_level: 2, status: 'current', channel: 'none', removed: false, removed_at: null, ...o,
});
const gone = (id: string, name: string, unit: string): TenantResidentRow => resident(id, name, unit, { status: 'former', removed: true, removed_at: '2026-12-01T08:00:00Z' });
const CURRENT = [resident('c1', 'רות לדוגמה', '4'), resident('c2', 'משה לדוגמה', '5')];
const FORMER = [gone('f1', 'דנה לדוגמה', '6'), gone('f2', 'אורי לדוגמה', '7'), gone('f3', '', '8')]; // f3 was purged: no name left
const RETENTION: TenantRetention = {
  values: { messages_months: 12, inquiries_months: 24, payments_months: 24, activity_months: 24, activity_sensitive_months: 36, link_sends_months: 12, former_resident_days: 30 },
  due: { messages: 0, inquiries: 0, payments: 0, activity: 0, link_sends: 0, former_residents: 0 },
  opt_out: { received: 0, applied: 0, unchanged: 0, retried: 0, failed: 0, dropped: 0 },
};
const request = (id: string, card: TenantResidentRow, kind: 'copy' | 'erase', o: Partial<TenantPrivacyRequest> = {}): TenantPrivacyRequest => ({
  id, kind, state: 'open', via: 'app', asked_by_name: '', reason: null, created_at: '2026-12-18T09:00:00Z', handled_at: null, ready_until: null, revision: 1,
  hold_until: null, on_hold: false, notice: '', withdrawn_why: null,
  building_id: 'b1', building: 'בניין הדקל', second_needed: false, second_why: null, number_changed_at: null, number_notice: null, copy_from: null,
  card: { id: card.id, name: card.name, unit: card.unit_label, removed: card.removed, purged: card.removed && card.name === '' }, ...o,
});

type Call = { method: string; path: string; body: unknown };

async function install(page: Page, o: { former?: TenantResidentRow[] } = {}): Promise<Call[]> {
  const calls: Call[] = [];
  const former = o.former ?? FORMER;
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: PERMS, count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const rows: TenantPrivacyRequest[] = [request('r1', CURRENT[0], 'copy')];
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body: unknown = method === 'GET' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })();
    calls.push({ method, path: p + u.search, body });
    if (p === 'tenants/summary') return json(route, { kind: 'residential', buildings: [building('b1', 'בניין הדקל')], can: {} });
    if (p === 'tenants/privacy/retention') return json(route, RETENTION);
    if (p === 'tenants/privacy/requests' && method === 'GET') return json(route, { requests: rows });
    if (p === 'tenants/privacy/requests' && method === 'POST') {
      const b = body as { card_id: string; kind: 'copy' | 'erase' };
      const card = [...CURRENT, ...FORMER].find((r) => r.id === b.card_id)!;
      // what the server writes for a former resident: no wait, no notice
      const made = request(`r${rows.length + 1}`, card, b.kind, { via: 'management', asked_by_name: 'נועה כהן', second_needed: true, created_at: NOW, notice: card.removed ? 'none' : 'page' });
      rows.unshift(made);
      return json(route, { request: made, existing: false });
    }
    if (p === 'tenants/buildings/b1/cards/search' && method === 'POST') {
      const b = body as { q?: string; status?: string; offset: number; limit: number };
      const pool = b.status === 'former' ? former : CURRENT;
      const hits = pool.filter((r) => !b.q || r.name.includes(b.q) || r.unit_label === b.q);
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
const dialog = (page: Page) => page.locator('sw-dialog[data-behalf-dialog]');

async function openDialog(page: Page) {
  await page.goto(url('/tenants/privacy'));
  await screen(page).locator('[data-behalf-open]').click();
  await expect(dialog(page).locator('[data-behalf-search]')).toBeVisible();
}

test.describe('Tenant Relations: a privacy request for a resident who left (operator)', () => {
  test('the former list, an erasure with no wait and no notice, and the row that says so', async ({ page }, info) => {
    const calls = await install(page);
    await openDialog(page);
    const d = dialog(page);
    await expect(d.locator('[data-behalf-scope] [data-scope]')).toHaveText(['דיירים', 'דיירים לשעבר']);
    await expect(d.locator('[data-card="c1"]')).toBeVisible(); // current residents first, as before
    await d.locator('[data-behalf-scope] [data-scope="former"]').click();
    await expect(d.locator('[data-behalf-results] label.pick')).toHaveCount(3);
    await expect(d.locator('[data-card="c1"]')).toHaveCount(0);
    await expect(d.locator('[data-card="f1"] [data-former]')).toHaveText('דייר לשעבר');
    await expect(d.locator('[data-card="f3"] b')).toHaveText('דייר לשעבר'); // purged: no name left
    await expect(d.locator('[data-card="f3"] [data-former]')).toHaveText('הפרטים נמחקו');
    const search = calls.filter((c) => c.path.endsWith('/cards/search')).pop();
    expect(search?.body).toEqual({ status: 'former', offset: 0, limit: 5 }); // a body, never an address
    await d.locator('[data-card="f1"]').click();
    await d.locator('[data-behalf-kind] [data-kind="erase"]').click();
    await expect(d.locator('[data-behalf-erase-note]')).toContainText('אין המתנה ואין הודעה, כי אין דף לדייר לשעבר');
    await expect(d.locator('[data-behalf-erase-note]')).not.toContainText('יקבל הודעה ויוכל לבטל');
    await expect(d.locator('[data-behalf-transparency]')).toContainText('לא תישלח הודעה');
    await d.locator('[data-behalf-channel] [data-channel="phone"]').click();
    await d.locator('sw-checkbox[data-behalf-confirm]').click();
    await expect(d.locator('sw-button[data-behalf-run]')).not.toHaveAttribute('disabled', '');
    await noScroll(page);
    await shot(page, info, 'dialog-former');
    await d.locator('[data-behalf-run]').click();
    await expect(d).toHaveCount(0);
    expect(calls.filter((c) => c.method === 'POST' && c.path === 'tenants/privacy/requests').map((c) => c.body))
      .toEqual([{ card_id: 'f1', kind: 'erase', attested: true, channel: 'phone' }]);
    await expect(screen(page).locator('[data-privacy-note]')).toContainText('הבקשה נרשמה בשם דנה לדוגמה');
    const row = screen(page).locator('[data-request="r2"]');
    await expect(row.locator('[data-former]')).toHaveText('דייר לשעבר');
    await expect(row.locator('[data-notice="none"]')).toContainText('אין דף לדייר לשעבר');
    await expect(row.locator('[data-hold]')).toHaveCount(0); // no wait
    await expect(row.locator('[data-second]')).toBeVisible(); // another manager carries it out
    await expect(screen(page).locator('[data-request="r1"] [data-former]')).toHaveCount(0); // a current resident's row has no mark
    await noScroll(page);
    await shot(page, info, 'list-former');
  });

  test('a purged card offers only an erasure of what is left', async ({ page }, info) => {
    const calls = await install(page);
    await openDialog(page);
    const d = dialog(page);
    await d.locator('[data-behalf-scope] [data-scope="former"]').click();
    await d.locator('[data-card="f3"]').click();
    await expect(d.locator('[data-behalf-kind] [data-kind="copy"]')).toBeDisabled();
    await expect(d.locator('[data-behalf-kind] [data-kind="erase"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(d.locator('[data-behalf-purged-note]')).toContainText('אין מה להעתיק');
    await d.locator('[data-behalf-channel] [data-channel="written"]').click();
    await d.locator('sw-checkbox[data-behalf-confirm]').click();
    await expect(d.locator('sw-button[data-behalf-run]')).not.toHaveAttribute('disabled', '');
    await noScroll(page);
    await shot(page, info, 'dialog-purged');
    await d.locator('[data-behalf-run]').click();
    await expect(d).toHaveCount(0);
    expect(calls.filter((c) => c.method === 'POST' && c.path === 'tenants/privacy/requests').map((c) => c.body))
      .toEqual([{ card_id: 'f3', kind: 'erase', attested: true, channel: 'written' }]);
    await expect(screen(page).locator('[data-request="r2"] [data-former]')).toHaveText('הפרטים נמחקו');
    await noScroll(page);
  });

  test('a copy for a former resident whose card is not purged is offered; switching back to the current list clears the pick', async ({ page }) => {
    const calls = await install(page);
    await openDialog(page);
    const d = dialog(page);
    await d.locator('[data-behalf-scope] [data-scope="former"]').click();
    await d.locator('[data-card="f2"]').click();
    await expect(d.locator('[data-behalf-kind] [data-kind="copy"]')).toBeEnabled();
    await expect(d.locator('[data-behalf-purged-note]')).toHaveCount(0);
    await d.locator('[data-behalf-scope] [data-scope="current"]').click();
    await expect(d.locator('[data-card="c1"]')).toBeVisible();
    await expect(d.locator('[data-card="f2"]')).toHaveCount(0);
    await expect(d.locator('sw-checkbox[data-behalf-confirm]')).toHaveAttribute('disabled', ''); // nothing picked, nothing to confirm
    await expect(d.locator('[data-behalf-transparency]')).toContainText('יקבל הודעה'); // the usual rules for a current resident
    expect(calls.filter((c) => c.method === 'POST' && c.path === 'tenants/privacy/requests')).toHaveLength(0);
  });

  test('no former residents in the building: the dialog says so', async ({ page }, info) => {
    await install(page, { former: [] });
    await openDialog(page);
    const d = dialog(page);
    await d.locator('[data-behalf-scope] [data-scope="former"]').click();
    await expect(d.locator('[data-behalf-none]')).toHaveText('אין דיירים לשעבר בבניין הזה.');
    await noScroll(page);
    await shot(page, info, 'dialog-none');
  });

  test('English: the scope, the tags and the no-wait note read in English', async ({ page }, info) => {
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    await install(page);
    // the user's own language preference on the server too, the same as this browser's copy (else the page reloads to reconcile them)
    await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'ui.lang': 'en' }, stored: [], updated_at: null }));
    await openDialog(page);
    const d = dialog(page);
    await d.locator('[data-behalf-scope] [data-scope="former"]').click();
    await expect(d.locator('[data-behalf-scope] [data-scope]')).toHaveText(['Residents', 'Former residents']);
    await expect(d.locator('[data-card="f3"] [data-former]')).toHaveText('Details erased');
    await d.locator('[data-card="f1"]').click();
    await d.locator('[data-behalf-kind] [data-kind="erase"]').click();
    await expect(d.locator('[data-behalf-erase-note]')).toContainText('a former resident has no page');
    await noScroll(page);
    await shot(page, info, 'dialog-former-en');
  });
});
