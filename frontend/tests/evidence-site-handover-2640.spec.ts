import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoReadiness } from '../src/api/readiness';

// SITE-HANDOVER-2640 (docs/changes/SITE-HANDOVER-2640.md), a mocked backend (page.route on api/v1), desktop and phone:
// - הגדרות › מסירה: the report card and ONE download button that asks GET /reports/handover.pdf?copy=&lang= and saves the file. The card is
//   compact (REPORTS-ACCESS-2660: the state, the last report, the copy the button gives; tests/evidence-reports-access-2660.spec.ts);
//   what the PDF holds, the copy, the language and what this copy prints are in its "עותק ופרטים" dialog;
// - the customer's copy says serial numbers are hidden (the installer's shows them); network addresses are hidden until the setting;
// - the equipment register: a warranty ending soon is marked; the edit dialog refuses a warranty before the install date before any
//   request, then saves (PUT /equipment-register/{kind}/{id}) and the row shows the new dates;
// - the settings dialog sends only the changed key;
// - the serial column says where each serial comes from: read from the device (with its time) or typed by hand (the typed one wins,
//   owner decision 2026-12-12); the edit dialog shows what the device reported and edits only the typed override;
// - a holder of the report right only (no system.configure): no edit button, no settings, no serial column.
// - SITE-HANDOVER-TABS-2640 (lead decision 13.12, owner rule 402): the report is the second tab of ONE settings row, "מוכנות ומסירה"
//   (#/system/readiness?tab=handover): the strip on both tabs, the column keeps 9 rows in its group and marks the row on either tab, the
//   old address lands on the tab, the search finds the register, a site administrator (the report right only) gets the one tab, no page scroll.
// What it does not prove: the server's rules and the PDF itself (tests/test_site_handover_2640.py), a real recorder (the lab / NMC check).
//   SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test tests/evidence-site-handover-2640.spec.ts --workers=1

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/SITE-HANDOVER-2640');
const ADMIN = ['video.live', 'map.read', 'devices.read', 'events.read', 'system.configure', 'reports.handover', 'audit.read'];
const REPORTER = ['video.live', 'map.read', 'devices.read', 'reports.handover'];

type Dev = Record<string, unknown> & { kind: string; device_id: string };
const NO_SERIAL = { serial: null, serial_source: null, typed_serial: null, device_serial: null, device_serial_at: null };
const READ = (serial: string) => ({ serial, serial_source: 'device', typed_serial: null, device_serial: serial, device_serial_at: '2026-12-12T08:00:00Z' });
const SERIAL_KEYS = Object.keys(NO_SERIAL);

class Mock {
  perms = ADMIN;
  settings: Record<string, boolean | number | string> = {
    'handover.site_name': 'בניין המגדל', 'handover.include_snapshots': true, 'handover.refresh_snapshots': true, 'handover.snapshot_max_age_min': 60,
    'handover.snapshot_budget_s': 30, 'handover.serial_installer': true, 'handover.serial_customer': false, 'handover.show_network': false,
    'handover.include_register': true, 'handover.include_issues': true, 'handover.warranty_notice_days': 30,
  };
  devices: Dev[] = [
    { kind: 'recorder', device_id: 'nvr-1', name: 'מקליט ראשי', model: 'NVR-16', firmware: 'V4.84', installed_on: '2026-12-01', warranty_until: '2028-11-30', supplier_note: 'ספק לדוגמה · חשבונית 1001', updated_at: '2026-12-01T10:00:00Z', warranty_days_left: 719, ...READ('DEMO-0001') },
    { kind: 'recorder', device_id: 'nvr-2', name: 'מקליט חניון', model: null, firmware: null, installed_on: null, warranty_until: null, supplier_note: null, updated_at: null, warranty_days_left: null, ...READ('DEMO-0002-DEV') },
    { kind: 'camera', device_id: 'cam-1', name: 'כניסה ראשית', model: null, firmware: null, installed_on: '2026-12-01', warranty_until: '2026-12-31', supplier_note: null, updated_at: '2026-12-01T10:00:00Z', warranty_days_left: 19, ...READ('DEMO-CAM-0001'), serial: 'DEMO-CAM-1', serial_source: 'typed', typed_serial: 'DEMO-CAM-1' },
    ...['לובי', 'חניון תת-קרקעי', 'חצר אחורית', 'מחסן', 'גג', 'מעלית', 'חדר שרתים', 'שער אחורי'].map((name, i) => ({
      kind: 'camera', device_id: `cam-${i + 2}`, name, model: null, firmware: null, installed_on: null, warranty_until: null, supplier_note: null, updated_at: null, warranty_days_left: null, ...NO_SERIAL,
    })),
    { kind: 'station', device_id: 'st-1', name: 'עמדת כניסה', model: null, firmware: null, installed_on: null, warranty_until: null, supplier_note: null, updated_at: null, warranty_days_left: null, ...NO_SERIAL },
  ];
  lastReport: { at: string; copy: string; lang: string } | null = { at: '2026-12-01T09:30:00Z', copy: 'installer', lang: 'he' };
  puts: { path: string; body: Record<string, unknown> }[] = [];
  pdfs: string[] = [];

  get canConfigure() {
    return this.perms.includes('system.configure');
  }

  summary() {
    return {
      site_name: String(this.settings['handover.site_name']), copies: ['installer', 'customer'],
      counts: { recorders: 2, cameras: 9, online: 7, offline: 1, unknown: 1, disabled: 1, stations: 1 },
      readiness: { score: 82, level: 'almost', level_text: 'כמעט מוכן', advice_score: 85, advice_met: false, handover_done: false },
      issues: 3, equipment: { devices: this.devices.length, recorded: this.devices.filter((d) => d.updated_at).length, warranty_soon: 1 },
      settings: this.settings, can_generate: this.perms.includes('reports.handover'), can_configure: this.canConfigure, last_report: this.lastReport,
    };
  }

  register() {
    const devices = this.devices.map((d) => {
      if (this.canConfigure) return d;
      return Object.fromEntries(Object.entries(d).filter(([k]) => !SERIAL_KEYS.includes(k)));
    });
    return { devices, today: '2026-12-12', warranty_notice_days: Number(this.settings['handover.warranty_notice_days']), can_edit: this.canConfigure };
  }

  async handle(route: Route) {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u-admin', username: 'admin', display_name: 'מתקין', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'r', role_name: 'מנהל אתר', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: this.perms, permissions_any: this.perms, has_access: true, permission_revision: 1, permissions_fingerprint: `fp-${this.perms.length}`,
        permissions_changed: false, bootstrap_state: 'done', mode: 'full',
      });
    }
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices' }, can_edit: true, search_allowed: true });
    if (p === 'health/summary') return json({ status: 'ok', level: 'ok', items: [], checked_at: '2026-12-12T10:00:00Z', version: 'test', banner_warnings: false });
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    if (p === 'readiness') return json(demoReadiness()); // SITE-HANDOVER-TABS-2640: the row's first tab
    if (p === 'reports/handover') return json(this.summary());
    if (p === 'equipment-register') return json(this.register());
    if (p === 'reports/handover.pdf') {
      this.pdfs.push(url.search);
      const copy = url.searchParams.get('copy') ?? 'installer';
      this.lastReport = { at: '2026-12-12T10:00:00Z', copy, lang: url.searchParams.get('lang') ?? 'he' };
      return route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'Content-Disposition': `attachment; filename="site-handover-2026-12-12-${copy}.pdf"` }, body: '%PDF-1.4 test' });
    }
    if (p === 'reports/handover/settings' && req.method() === 'PUT') {
      const body = req.postDataJSON() as { changes: Record<string, boolean | number | string> };
      this.puts.push({ path: p, body });
      Object.assign(this.settings, body.changes);
      return json({ settings: this.settings, changed: Object.keys(body.changes).sort() });
    }
    const m = p.match(/^equipment-register\/(\w+)\/([\w-]+)$/);
    if (m && req.method() === 'PUT') {
      const body = req.postDataJSON() as Record<string, unknown>;
      this.puts.push({ path: p, body });
      const d = this.devices.find((x) => x.kind === m[1] && x.device_id === m[2])!;
      const typed = (body.serial as string | null) ?? null;
      Object.assign(d, body, { updated_at: '2026-12-12T10:00:00Z', typed_serial: typed, serial: typed ?? d.device_serial ?? null,
        serial_source: typed ? 'typed' : d.device_serial ? 'device' : null });
      if (typeof body.warranty_until === 'string') d.warranty_days_left = Math.round((Date.parse(`${body.warranty_until}T00:00:00Z`) - Date.parse('2026-12-12T00:00:00Z')) / 86400000);
      return json({ device: d, changed: Object.keys(body) });
    }
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  }
}

async function open(page: Page) {
  await page.goto('about:blank');
  await page.goto('/?design=a#/system/readiness?tab=handover'); // SITE-HANDOVER-TABS-2640: the readiness row's second tab
  await page.waitForSelector('sw-app');
  await expect(page.locator('system-handover [data-state="ready"]')).toBeVisible({ timeout: 20000 });
}

/** the page as the user sees it; `focus` is scrolled into view first (the phone stacks the register under the report card) */
async function shot(page: Page, name: string, focus?: Locator) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  if (focus) await focus.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(EVIDENCE, `${name}.png`) });
}

test.describe('SITE-HANDOVER-2640 handover report and equipment register', () => {
  let mock: Mock;

  test.beforeEach(async ({ page }) => {
    mock = new Mock();
    await page.route('**/api/v1/**', (r) => mock.handle(r));
  });

  test('the report card, the copies and ONE download of the PDF', async ({ page }, info) => {
    await open(page);
    const card = page.locator('system-handover [data-handover-report]');
    await expect(card.locator('[data-handover-site]')).toHaveText('בניין המגדל');
    await card.locator('[data-handover-open-details]').click(); // REPORTS-ACCESS-2660: the rest of the card, one tap away
    const details = page.locator('system-handover [data-handover-details]');
    await expect(details.locator('[data-handover-kpi="cameras"] b')).toHaveText('9');
    await expect(details.locator('[data-handover-kpi="score"] b')).toHaveText('82/100');
    await expect(details.locator('[data-handover-includes="serials"]')).toHaveAttribute('data-on', 'true');
    await expect(details.locator('[data-handover-includes="network"]')).toHaveAttribute('data-on', 'false');
    // TEXTS-FLAKES-2660: a count of one is written in the form of one
    await expect(details.locator('[data-handover-disabled]')).toHaveText('מצלמה אחת מושבתת לא תיכלל במסמך.');
    await shot(page, `report-installer-${info.project.name}`);

    await details.locator('[data-handover-copy] button', { hasText: 'עותק הלקוח' }).click();
    await expect(details.locator('[data-handover-includes="serials"]')).toHaveAttribute('data-on', 'false');
    await expect(details.locator('[data-handover-includes="serials"]')).toHaveText('מספרים סידוריים מוסתרים');
    const download = page.waitForEvent('download');
    await details.locator('[data-handover-download]').click();
    expect((await download).suggestedFilename()).toBe('site-handover-2026-12-12-customer.pdf');
    expect(mock.pdfs).toEqual(['?copy=customer&lang=he']);
    await expect(page.locator('system-handover [data-handover-note]')).toHaveText('המסמך הורד.');
    await shot(page, `report-customer-downloaded-${info.project.name}`);
  });

  test('the register: a warranty ending soon is marked, the edit dialog checks then saves', async ({ page }, info) => {
    await open(page);
    const reg = page.locator('system-handover [data-handover-register]');
    // TEXTS-FLAKES-2660: a count of one is written in the form of one
    await expect(reg.locator('[data-handover-soon]')).toHaveText('פריט אחד עם אחריות שמסתיימת ב-30 הימים הקרובים.');
    await expect(reg.locator('[data-register-pager]')).toBeVisible();
    await expect(reg.locator('[data-warranty="soon"]')).toHaveAttribute('label', 'בעוד 19 ימים');
    await expect(reg.locator('sw-table')).toContainText('31.12.2026');
    // every column fits the card: the table never scrolls sideways. A wide screen shows each row's pencil; the phone's compact row
    // has none - the editor taps the row itself
    const table = reg.locator('sw-table');
    expect(await table.evaluate((t) => t.scrollWidth - t.clientWidth)).toBeLessThanOrEqual(1);
    const phone = info.project.name === 'mobile';
    const firstEdit = reg.locator('[data-register-edit="recorder:nvr-1"]');
    if (phone) {
      await expect(firstEdit).toBeHidden();
    } else {
      await firstEdit.scrollIntoViewIfNeeded();
      await expect(firstEdit).toBeInViewport();
    }
    if (!phone) { // the serial column (hidden on a phone): where each serial comes from
      await expect(reg.locator('[data-register-row="recorder:nvr-1"] [data-serial-source="device"]')).toContainText('מהמכשיר · 12.12.2026');
      await expect(reg.locator('[data-register-row="camera:cam-1"] [data-serial-source="typed"]')).toHaveText('הוקלד ידנית');
      await expect(reg.locator('[data-register-row="camera:cam-1"]')).not.toContainText('DEMO-CAM-0001');
    }
    await shot(page, `register-${info.project.name}`, reg);

    await reg.locator(phone ? '[data-register-row="recorder:nvr-2"]' : '[data-register-edit="recorder:nvr-2"]').click();
    const dialog = page.locator('system-handover [data-register-dialog]');
    await expect(dialog).toHaveAttribute('open', '');
    await dialog.locator('[data-register-field="installed_on"]').fill('2026-12-10');
    await dialog.locator('[data-register-field="warranty_until"]').fill('2026-12-01');
    await dialog.locator('[data-register-field="supplier_note"]').fill('ספק החניון · חשבונית 2002');
    await expect(dialog.locator('[data-register-field="serial"]')).toHaveValue(''); // the device's value is never copied into the typed field
    await expect(dialog.locator('sw-field:has([data-register-field="serial"])')).toHaveAttribute('hint', /DEMO-0002-DEV/);
    await dialog.locator('[data-register-field="serial"]').fill('DEMO-0002');
    await dialog.locator('[data-register-save]').click();
    await expect(dialog.locator('[data-register-error]')).toHaveText('סוף האחריות לא יכול להיות לפני תאריך ההתקנה.');
    expect(mock.puts).toHaveLength(0);
    await shot(page, `register-edit-refused-${info.project.name}`);

    await dialog.locator('[data-register-field="warranty_until"]').fill('2029-12-09');
    await dialog.locator('[data-register-save]').click();
    await expect.poll(() => mock.puts.length).toBe(1);
    expect(mock.puts[0]).toEqual({ path: 'equipment-register/recorder/nvr-2', body: { installed_on: '2026-12-10', warranty_until: '2029-12-09', supplier_note: 'ספק החניון · חשבונית 2002', serial: 'DEMO-0002' } });
    await expect(page.locator('system-handover [data-handover-note]')).toHaveText('הפרטים נשמרו.');
    const row = reg.locator('sw-table [data-register-row="recorder:nvr-2"]');
    await expect(row).toContainText('10.12.2026');
    await expect(row).toContainText('09.12.2029');
    if (!phone) await expect(row.locator('[data-serial-source="typed"]')).toHaveText('הוקלד ידנית');
    await shot(page, `register-saved-${info.project.name}`, reg);
  });

  test('the settings dialog sends only the changed key', async ({ page }, info) => {
    await open(page);
    await page.locator('system-handover [data-handover-open-settings]').click();
    const dialog = page.locator('system-handover [data-handover-settings]');
    await expect(dialog).toHaveAttribute('open', '');
    await shot(page, `settings-${info.project.name}`);
    await dialog.locator('[data-handover-setting="handover.show_network"]').click();
    await dialog.locator('[data-handover-settings-save]').click();
    await expect.poll(() => mock.puts.length).toBe(1);
    expect(mock.puts[0].body).toEqual({ changes: { 'handover.show_network': true } });
    await expect(dialog).not.toHaveAttribute('open', '');
    await page.locator('system-handover [data-handover-open-details]').click();
    await expect(page.locator('system-handover [data-handover-includes="network"]')).toHaveAttribute('data-on', 'true');
  });

  test('the report right alone: download yes, no edit, no settings, no serial', async ({ page }, info) => {
    mock.perms = REPORTER;
    await open(page);
    await expect(page.locator('system-handover [data-handover-report] [data-handover-download]')).not.toHaveAttribute('disabled', '');
    await expect(page.locator('system-handover [data-handover-open-settings]')).toHaveCount(0);
    await expect(page.locator('system-handover [data-register-edit]')).toHaveCount(0);
    await page.locator('system-handover [data-register-row="recorder:nvr-1"]').click(); // a row opens nothing without system.configure
    await expect(page.locator('system-handover [data-register-dialog]')).not.toHaveAttribute('open', '');
    await expect(page.locator('system-handover [data-handover-register]')).not.toContainText('DEMO-0001');
    await expect(page.locator('system-handover [data-serial-source]')).toHaveCount(0);
    await expect(page.locator('system-handover [data-handover-register]')).toContainText('עריכת הפנקס פתוחה למי שמגדיר את המערכת.');
    await shot(page, `report-only-${info.project.name}`);
  });
});

// SITE-HANDOVER-TABS-2640 (lead decision 13.12, per owner rule 402: every settings group keeps room for 8 more rows)
const TABS = 'sw-app [data-readiness-tabs]';
const COLUMN = 'sw-app system-nav';

/** Overflow of the document and of the shell's scroller (the control-screen rule: neither scrolls). */
async function overflow(page: Page) {
  return page.evaluate(() => {
    const doc = document.scrollingElement as HTMLElement;
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
    return { docY: doc.scrollHeight - doc.clientHeight, docX: doc.scrollWidth - doc.clientWidth, mainY: main ? main.scrollHeight - main.clientHeight : 0 };
  });
}

test.describe('SITE-HANDOVER-TABS-2640 one settings row, two tabs', () => {
  let mock: Mock;

  test.beforeEach(async ({ page }) => {
    mock = new Mock();
    await page.route('**/api/v1/**', (r) => mock.handle(r));
  });

  test('the readiness tab and the handover tab: one strip, one row, no page scroll', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    await page.goto('about:blank');
    await page.goto('/?design=a#/system/readiness');
    await expect(page.locator('sw-app system-readiness [data-readiness]')).toBeVisible({ timeout: 20000 });
    const tabs = page.locator(TABS);
    await expect(tabs).toBeVisible();
    await expect(page.locator('sw-app system-readiness sw-page')).toHaveAttribute('heading', 'מוכנות ומסירה');
    await expect(tabs.locator('[data-readiness-tab]')).toHaveCount(2);
    await expect(tabs.locator('[data-readiness-tab="readiness"]')).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.locator('[data-readiness-tab="readiness"]')).toContainText(phone ? 'מוכנות' : 'מוכנות ההתקנה');
    await expect(tabs.locator('[data-readiness-tab="handover"]')).toContainText(phone ? 'מסירה' : 'דוח מסירה ופנקס ציוד');
    if (!phone) {
      // the column: the "תחזוקה ואבחון" group stays within 9 rows (the rows this session is offered: 8 here), the row is "מוכנות ומסירה"
      // and is the current page; the tab is no row of its own (the 9-row bound with all rows: unit-settings-index)
      const grp = page.locator(`${COLUMN} [data-settings-group="maintenance"]`);
      await expect(grp.locator('a[data-settings-link="#/system/readiness"]')).toHaveCount(1);
      expect(await grp.locator('a').count()).toBeLessThanOrEqual(9);
      await expect(grp.locator('a[data-settings-link="#/system/readiness"]')).toHaveAttribute('aria-current', 'page');
      await expect(grp.locator('a[data-settings-link="#/system/readiness"]')).toContainText('מוכנות ומסירה');
      await expect(grp.locator('a[data-settings-link="#/system/readiness?tab=handover"]')).toHaveCount(0);
    }
    const o1 = await overflow(page);
    expect(o1.docY, 'the readiness tab: the document does not scroll').toBeLessThanOrEqual(0);
    expect(o1.mainY, 'the readiness tab: the shell does not scroll').toBeLessThanOrEqual(0);
    expect(o1.docX).toBeLessThanOrEqual(0);
    await page.screenshot({ path: path.join(EVIDENCE, `tabs-readiness-${info.project.name}.png`) });

    await tabs.locator('[data-readiness-tab="handover"]').click();
    await expect(page).toHaveURL(/#\/system\/readiness\?tab=handover$/);
    await expect(page.locator('system-handover [data-state="ready"]')).toBeVisible({ timeout: 20000 });
    await expect(page.locator(TABS).locator('[data-readiness-tab="handover"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('sw-app system-handover sw-page')).toHaveAttribute('heading', 'מוכנות ומסירה');
    if (!phone) await expect(page.locator(`${COLUMN} [data-settings-group="maintenance"] a[data-settings-link="#/system/readiness"]`)).toHaveAttribute('aria-current', 'page');
    const o2 = await overflow(page);
    test.info().annotations.push({ type: 'overflow', description: `readiness ${JSON.stringify(o1)}; handover ${JSON.stringify(o2)}` });
    if (!phone) { // the phone stacks the register under the report card (the row's approved layout, unchanged here)
      expect(o2.docY, 'the handover tab: the document does not scroll').toBeLessThanOrEqual(0);
      expect(o2.mainY, 'the handover tab: the shell does not scroll').toBeLessThanOrEqual(0);
    }
    expect(o2.docX).toBeLessThanOrEqual(0);
    await page.screenshot({ path: path.join(EVIDENCE, `tabs-handover-${info.project.name}.png`) });
  });

  test('the old address lands on the handover tab; the search finds the register under the row', async ({ page }, info) => {
    await page.goto('about:blank');
    await page.goto('/?design=a#/system/handover');
    await expect(page).toHaveURL(/#\/system\/readiness\?tab=handover$/, { timeout: 20000 });
    await expect(page.locator('system-handover [data-state="ready"]')).toBeVisible({ timeout: 20000 });
    await expect(page.locator(TABS).locator('[data-readiness-tab="handover"]')).toHaveAttribute('aria-selected', 'true');
    test.skip(info.project.name === 'mobile', 'the settings column and its search are a desktop column');
    await page.goto('/?design=a#/system/diagnostics');
    const search = page.locator(`${COLUMN} [data-settings-search]`);
    await search.fill('פנקס ציוד');
    const first = page.locator(`${COLUMN} [data-settings-results] a`).first();
    await expect(first).toHaveAttribute('data-settings-link', '#/system/readiness?tab=handover');
    await page.screenshot({ path: path.join(EVIDENCE, `tabs-search-${info.project.name}.png`) });
    await first.click();
    await expect(page).toHaveURL(/#\/system\/readiness\?tab=handover$/);
    await expect(page.locator('system-handover [data-state="ready"]')).toBeVisible({ timeout: 20000 });
  });

  test('a site administrator (the report right, not system.configure): the row opens on the one tab, no strip', async ({ page }, info) => {
    mock.perms = REPORTER;
    await page.goto('about:blank');
    await page.goto('/?design=a#/system/readiness');
    await expect(page.locator('system-handover [data-state="ready"]')).toBeVisible({ timeout: 20000 });
    await expect(page.locator(TABS)).toHaveCount(0);
    await expect(page.locator('sw-app system-handover sw-page')).toHaveAttribute('heading', 'דוח מסירה ופנקס ציוד');
    expect(mock.puts).toHaveLength(0);
    if (info.project.name !== 'mobile') {
      const grp = page.locator(`${COLUMN} [data-settings-group="maintenance"]`);
      await expect(grp.locator('a[data-settings-link="#/system/readiness"]')).toContainText('מוכנות ומסירה');
      await expect(grp.locator('a[data-settings-link="#/system/readiness"]')).toHaveAttribute('aria-current', 'page');
    }
    await page.screenshot({ path: path.join(EVIDENCE, `tabs-report-only-${info.project.name}.png`) });
  });
});
