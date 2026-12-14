import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';

// REPORTS-ACCESS-2660 (docs/changes/REPORTS-ACCESS-2660.md), a mocked backend (page.route on api/v1), desktop / tablet / phone, Hebrew and
// English:
// 1. הגדרות › מוכנות ומסירה › דוח מסירה: the report card is compact - the site's readiness, the last report, the copy the button gives, the
//    button - and nothing on it or in its column scrolls; everything else is in the "עותק ופרטים" dialog, which does not scroll either. A
//    download moves the "last report" row; an installation without a record says so.
// 2. סקירה ודוחות › תעודות הקלטה (`#/tickets/recordings`): a person who reads the building reports and does not configure the system sees the
//    certificates - the list in pages, the details and the PDF - with no issuing and no verification; the page stands in the menu for him
//    and not for an operator or for a person with the report right on one site only; a refusal of the server reads as one plain sentence.
// What it does not prove: who the server lets in (tests/test_reports_access_2660.py), the PDFs themselves.
//   SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test tests/evidence-reports-access-2660.spec.ts --workers=2

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/REPORTS-ACCESS-2660');
const HANDOVER = '/system/readiness?tab=handover';
const CERTS = '/tickets/recordings';
const ADMIN = ['video.live', 'map.read', 'devices.read', 'events.read', 'system.configure', 'reports.handover', 'reports.building', 'audit.read'];
const READER = ['video.live', 'map.read', 'devices.read', 'reports.building'];
const OPERATOR = ['video.live', 'video.playback', 'map.read', 'devices.read', 'events.read'];
type Obj = Record<string, unknown>;

const TOTALS = { cameras: 3, camera_days: 90, ok_days: 86, gaps: 4, gap_s: 14400, below_days: 0, unknown_days: 0, not_checked_days: 0, weaker_days: 0, events_days: 0, filling_days: 0, ok_pct: '95.5', clean: false, result: 'problem' };
const CERT_MONTHS = ['2026-11', '2026-10', '2026-09', '2026-08', '2026-07', '2026-06', '2026-05', '2026-04'];
const entry = (month: string, i: number): Obj => ({
  id: `b00000000000000${i}`, month, first_day: `${month}-01`, last_day: `${month}-30`, complete: true, trigger: i === 1 ? 'manual' : 'auto', issued_at: '2026-12-01T05:00:00Z',
  issued_by: null, code: `7K3M-Q9XP-2D4F-8HJ${i}`, kid: '1a2b3c4d5e6f7a8b', newest: true, valid: true, problem: null,
  totals: i % 3 === 2 ? { ...TOTALS, ok_days: 90, gaps: 0, gap_s: 0, ok_pct: '100.0', clean: true, result: 'clean' } : TOTALS,
});
const camera = (id: string, name: string, marks: string, gap = false): Obj => {
  const ok = [...marks].filter((m) => m === 'O').length;
  return {
    id, name, recorder_id: 'nvr-1', recorder: 'מקליט ראשי', status: 'active', excluded_now: false, left: false, in_service_from: '2026-11-01', in_service_to: '2026-11-30',
    expect: 'continuous', days_in_service: 30, days_checked: 30, days_ok: ok, days_no_gap: ok, days_gap: 30 - ok, days_target_met: 30, days_below: 0, days_unknown: 0, days_not_checked: 0, days_events: 0, days_filling: 0, days_weaker: 0,
    recorded_s: ok * 86400, gap_s: gap ? 7200 : 0, gaps_count: gap ? 1 : 0, gaps_capped: false, longest_gap_s: gap ? 7200 : 0,
    gaps: gap ? [{ day: '2026-11-03', start: '2026-11-03T07:00:00Z', end: '2026-11-03T09:00:00Z', s: 7200, whole_day: false, start_local: '03.11 09:00', end_local: '03.11 11:00' }] : [],
    gaps_more: 0, target_days: 14, days_kept_last: 21.3, days_kept_min: 20.1, oldest_at: '2026-11-09T22:00:00Z', oldest_local: '2026-11-10', oldest_checked_day: '2026-11-30',
    ok_pct: ((ok * 100) / 30).toFixed(1), marks,
  };
};

class Mock {
  en = false;
  perms = ADMIN;
  /** held at some site or floor only, never at the installation */
  anyScope: string[] = [];
  refuse = false;
  auto = true;
  /** product settings beside the fixed ones */
  settings: Record<string, string> = {};
  calls: string[] = [];
  lastReport: Obj | null = { at: '2026-12-01T09:30:00Z', copy: 'installer', lang: 'he' };

  async handle(route: Route) {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p.startsWith('recording-proof') || p.startsWith('reports/')) this.calls.push(`${req.method()} ${p}${url.search}`);
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u1', username: 'dana', display_name: 'דנה', source: 'ingress' }, active: true, bindings: [],
        permissions_installation: this.perms, permissions_any: [...this.perms, ...this.anyScope], has_access: true, permission_revision: 1, permissions_fingerprint: `fp-${this.perms.length}-${this.anyScope.length}`,
        permissions_changed: false, bootstrap_state: 'done', mode: 'full', modules: { tickets: true },
      });
    }
    if (p === 'me/prefs') return json({ prefs: this.en ? { 'ui.lang': 'en' } : {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices', 'tickets.enabled': 'true', ...this.settings }, can_edit: false, search_allowed: true });
    if (p === 'health/summary') return json({ status: 'ok', level: 'ok', items: [], checked_at: '2026-12-14T10:00:00Z', version: 'test', banner_warnings: false });
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    if (p === 'insights/status') return json({ doors: false, waste: false, report: true });
    if (p === 'reports/handover') {
      return json({
        site_name: 'בניין המגדל', copies: ['installer', 'customer'], counts: { recorders: 2, cameras: 9, online: 7, offline: 1, unknown: 1, disabled: 1, stations: 1 },
        readiness: { score: 82, level: 'almost', level_text: this.en ? 'Almost ready' : 'כמעט מוכן', advice_score: 85, advice_met: false, handover_done: false }, issues: 3,
        equipment: { devices: 9, recorded: 2, warranty_soon: 0 }, can_generate: true, can_configure: true, last_report: this.lastReport,
        settings: {
          'handover.site_name': 'בניין המגדל', 'handover.include_snapshots': true, 'handover.refresh_snapshots': true, 'handover.snapshot_max_age_min': 60, 'handover.snapshot_budget_s': 30,
          'handover.serial_installer': true, 'handover.serial_customer': false, 'handover.show_network': false, 'handover.include_register': true, 'handover.include_issues': true, 'handover.warranty_notice_days': 30,
        },
      });
    }
    if (p === 'equipment-register') {
      const names = ['מקליט ראשי', 'מקליט חניון', 'כניסה ראשית', 'לובי', 'חניון תת-קרקעי', 'חצר אחורית', 'מחסן', 'גג', 'שער אחורי'];
      return json({
        devices: names.map((name, i) => ({ kind: i < 2 ? 'recorder' : 'camera', device_id: `d${i}`, name, model: null, firmware: null, installed_on: i < 2 ? '2026-12-01' : null, warranty_until: i < 2 ? '2028-11-30' : null,
          supplier_note: null, updated_at: null, warranty_days_left: i < 2 ? 717 : null, serial: null, serial_source: null, typed_serial: null, device_serial: null, device_serial_at: null })),
        today: '2026-12-14', warranty_notice_days: 30, can_edit: true,
      });
    }
    if (p === 'reports/handover.pdf') {
      const copy = url.searchParams.get('copy') ?? '';
      this.lastReport = { at: '2026-12-14T10:00:00Z', copy, lang: url.searchParams.get('lang') };
      return route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'Content-Disposition': `attachment; filename="site-handover-2026-12-14-${copy}.pdf"` }, body: '%PDF-1.4 test' });
    }
    if (p.startsWith('recording-proof/certificates') && this.refuse) return json({ code: 'forbidden', user_message: 'אין הרשאה לפעולה זו.', retryable: false, correlation_id: 't', details: { permission: 'reports.building', reason: 'camera_denied' } }, 403);
    if (p === 'recording-proof/certificates') {
      return json({ certificates: CERT_MONTHS.map(entry), months: CERT_MONTHS, can_issue: this.perms.includes('system.configure'), enabled: true, timezone: 'Asia/Jerusalem', auto: { on: this.auto, month: '2026-12', at: '2027-01-01T02:00:00Z' } });
    }
    const m = /^recording-proof\/certificates\/(b[0-9a-f]{15})(\/pdf)?$/.exec(p);
    if (m?.[2]) {
      return route.fulfill({ status: 200, contentType: 'application/pdf', body: '%PDF-1.7 test', headers: { 'Content-Disposition': `attachment; filename="recording-certificate-2026-11-${url.searchParams.get('lang')}.pdf"` } });
    }
    if (m) {
      return json({
        ...entry('2026-11', 0), qr: 'SWRC1|x', public_key: 'mJ0q1A7Zr1QWb3m9Yxj3n1QeUe7mK3mS2b3G1a9xY0E=', signature: { valid: true, known: true, retired: false }, files: [],
        model: {
          schema: 'smplwise-recording-certificate/1', id: m[1], trigger: 'auto', month: '2026-11', zone: 'Asia/Jerusalem', first_day: '2026-11-01', last_day: '2026-11-30', days: 30, complete: true, issued_at: '2026-12-01T05:00:00Z',
          site: 'בניין המגדל', installer: { name: '', contact: '' }, rules: { required_days: 14, gap_min: 30, check_hour: 4, slack_days: 0.25, enabled: true },
          totals: { ...TOTALS, recorders: 1, checked_days: 90, gap_days: 4, target_met_days: 90, cameras_all_ok: 1, cameras_with_gaps: 2, cameras_below: 0, cameras_left: 0, target_min: 14, target_max: 14 },
          recorders: [], cameras: [camera('c1', 'כניסה ראשית', 'OOG' + 'O'.repeat(27), true), camera('c2', 'לובי', 'GGG' + 'O'.repeat(27)), camera('c3', 'חניון', 'O'.repeat(30))], excluded: [], left: [],
        },
      });
    }
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  }
}

async function open(page: Page, mock: Mock, hash: string) {
  await page.addInitScript((en) => (en ? localStorage.setItem('sw.ui.lang', 'en') : localStorage.removeItem('sw.ui.lang')), mock.en);
  await page.goto('about:blank');
  await page.goto(`/?design=a#${hash}`);
  await page.waitForSelector('sw-app');
}

async function shot(page: Page, name: string) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await settle(page);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}.png`) });
}

/** How far the document and the shell's own scroller run past their box (the control-screen rule: neither scrolls). */
async function overflow(page: Page) {
  return page.evaluate(() => {
    const doc = document.scrollingElement as HTMLElement;
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
    return { y: doc.scrollHeight - doc.clientHeight, x: doc.scrollWidth - doc.clientWidth, main: main ? main.scrollHeight - main.clientHeight : 0 };
  });
}

/** The elements inside `root` (its shadow trees included) that scroll up and down now. */
const scrollers = (root: Locator) => root.evaluate((el) => {
  const out: string[] = [];
  const walk = (n: Element | ShadowRoot) => {
    for (const c of Array.from(n.children)) {
      if (/auto|scroll/.test(getComputedStyle(c).overflowY) && c.scrollHeight - c.clientHeight > 1) out.push(`${c.localName}.${c.className}`);
      if (c.shadowRoot) walk(c.shadowRoot);
      walk(c);
    }
  };
  if (el.shadowRoot) walk(el.shadowRoot);
  walk(el);
  return out;
});

for (const lang of ['he', 'en'] as const) {
  const he = lang === 'he';

  test.describe(`REPORTS-ACCESS-2660 (${lang})`, () => {
    let mock: Mock;
    test.beforeEach(async ({ page }) => {
      mock = new Mock();
      mock.en = !he;
      await page.route('**/api/v1/**', (r) => mock.handle(r));
    });

    test('the handover card: four facts and the button; the rest in one dialog; nothing scrolls', async ({ page }, info) => {
      const phone = info.project.name === 'mobile';
      await open(page, mock, HANDOVER);
      const screen = page.locator('system-handover');
      const card = screen.locator('[data-handover-report]');
      await expect(card.locator('[data-handover-state]')).toHaveText(he ? 'כמעט מוכן · 82/100' : 'Almost ready · 82/100', { timeout: 20000 });
      await expect(card.locator('[data-handover-last]')).toContainText('01.12.2026');
      await expect(card.locator('[data-handover-last]')).toContainText(he ? 'עותק המתקין' : "Installer's copy");
      await expect(card.locator('[data-handover-chosen]')).toContainText(he ? 'עותק המתקין' : "Installer's copy");
      // the rest is not on the card
      await expect(card.locator('[data-handover-kpi], [data-handover-includes], [data-handover-copy]')).toHaveCount(0);
      const box = (await card.boundingBox())!;
      info.annotations.push({ type: 'card height', description: `${Math.round(box.height)} px` });
      expect(box.height, 'a compact card (it was 676 px)').toBeLessThanOrEqual(370);
      expect(await scrollers(screen), 'nothing on the screen scrolls inside itself').toEqual([]);
      const o = await overflow(page);
      expect(o.x).toBeLessThanOrEqual(0);
      if (!phone) { // the phone stacks the register under the card (the screen's approved layout)
        expect(o.y).toBeLessThanOrEqual(0);
        expect(o.main).toBeLessThanOrEqual(0);
        expect(box.y + box.height, 'the whole card is in view').toBeLessThanOrEqual(page.viewportSize()!.height);
      }
      await shot(page, `handover-card-${lang}-${info.project.name}`);

      await card.locator('[data-handover-open-details]').click();
      const dlg = screen.locator('[data-handover-details]');
      await expect(dlg.locator('[role="dialog"]')).toBeVisible();
      await expect(dlg.locator('[data-handover-kpi]')).toHaveCount(6);
      await expect(dlg.locator('[data-handover-includes]')).toHaveCount(5);
      await settle(page);
      expect(await dlg.evaluate((d) => (d as unknown as { bodyOverflow: number }).bodyOverflow), 'the dialog does not scroll').toBeLessThanOrEqual(1);
      await dlg.locator('[data-handover-copy] button', { hasText: he ? 'עותק הלקוח' : "Customer's copy" }).click();
      await shot(page, `handover-details-${lang}-${info.project.name}`);

      const [download] = await Promise.all([page.waitForEvent('download'), dlg.locator('[data-handover-download]').click()]);
      expect(download.suggestedFilename()).toBe('site-handover-2026-12-14-customer.pdf');
      await expect(screen.locator('[data-handover-note]')).toHaveCount(1); // said once: in the dialog while it is open
      await expect(dlg.locator('[data-handover-note]')).toBeVisible();
      await dlg.locator('[data-dialog-close]').click();
      await expect(dlg).not.toHaveAttribute('open', '');
      // the card follows: the copy the button gives now, and the report that was just made
      await expect(card.locator('[data-handover-chosen]')).toContainText(he ? 'עותק הלקוח' : "Customer's copy");
      await expect(card.locator('[data-handover-last]')).toContainText('14.12.2026');
      await expect(card.locator('[data-handover-last]')).toContainText(he ? 'עותק הלקוח' : "Customer's copy");
      const [again] = await Promise.all([page.waitForEvent('download'), card.locator('[data-handover-download]').click()]);
      expect(again.suggestedFilename()).toBe('site-handover-2026-12-14-customer.pdf');
    });

    test('a site without a report on record says so', async ({ page }) => {
      mock.lastReport = null;
      await open(page, mock, HANDOVER);
      await expect(page.locator('system-handover [data-handover-last]')).toHaveText(he ? 'אין רישום' : 'None on record', { timeout: 20000 });
    });

    test('a building-report reader: the certificates page, the details and the PDF, read only', async ({ page }, info) => {
      const phone = info.project.name === 'mobile';
      mock.perms = READER;
      await open(page, mock, CERTS);
      const screen = page.locator('reports-recordings');
      await expect(screen.locator('[data-reports-recordings]')).toHaveText(he ? 'תעודות הקלטה' : 'Recording certificates', { timeout: 20000 });
      const card = screen.locator('recording-certificates-card');
      await expect(card.locator('[data-rc-row]').first()).toBeVisible();
      await expect(card.locator('[data-rc-when]')).toContainText(he ? 'דצמבר 2026' : 'December 2026');
      // the menu names the page for him, under the section
      if (!phone) {
        const row = page.locator('sw-app a[href="#/tickets/recordings"]').first();
        await expect(row).toHaveText(he ? 'תעודות הקלטה' : 'Recording certificates');
        await expect(row).toBeVisible();
      }
      // read only: nothing to issue, nothing to set
      await expect(card.locator('[data-rc-issue], [data-rc-issue-btn], [data-rc-verify], [data-rc-month]:not([data-rc-row])')).toHaveCount(0);
      // pages, no scrolling: the page holds the certificates that fit, the rest are on the next pages
      await expect.poll(async () => (await overflow(page)).main, { message: 'the page does not scroll' }).toBeLessThanOrEqual(0);
      const o = await overflow(page);
      expect(o.x).toBeLessThanOrEqual(0);
      expect(o.y).toBeLessThanOrEqual(0);
      const per = await card.locator('[data-rc-row]').count();
      info.annotations.push({ type: 'certificates on a page', description: String(per) });
      expect(per, 'a page is worth opening').toBeGreaterThanOrEqual(2);
      await shot(page, `certificates-${lang}-${info.project.name}`);
      const seen: string[] = [];
      for (let p = 1; p <= Math.ceil(CERT_MONTHS.length / per); p++) {
        await card.locator('[data-rc-pager]').evaluate((el, n) => el.dispatchEvent(new CustomEvent('page-change', { detail: { page: n }, bubbles: true, composed: true })), p);
        await expect(card.locator('[data-rc-row]').first()).toHaveAttribute('data-rc-month', CERT_MONTHS[(p - 1) * per]);
        seen.push(...(await card.locator('[data-rc-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-rc-month') ?? ''))));
        expect((await overflow(page)).main).toBeLessThanOrEqual(0);
      }
      expect(seen, 'every certificate is on exactly one page').toEqual(CERT_MONTHS);
      await card.locator('[data-rc-pager]').evaluate((el) => el.dispatchEvent(new CustomEvent('page-change', { detail: { page: 1 }, bubbles: true, composed: true })));

      const [download] = await Promise.all([page.waitForEvent('download'), card.locator('[data-rc-pdf]').first().click()]);
      expect(download.suggestedFilename()).toBe(`recording-certificate-2026-11-${lang}.pdf`);
      await card.locator('[data-rc-details]').first().click();
      const dlg = card.locator('[data-rc-detail]');
      await expect(dlg.locator('[role="dialog"]')).toBeVisible();
      await expect(dlg.locator('[data-rc-sig]')).toHaveAttribute('data-rc-sig', 'valid');
      await expect(dlg.locator('[data-rc-camera]').first()).toBeVisible();
      await expect.poll(() => dlg.evaluate((d) => (d as unknown as { bodyOverflow: number }).bodyOverflow)).toBeLessThanOrEqual(1);
      await shot(page, `certificate-details-${lang}-${info.project.name}`);
      expect(mock.calls.filter((c) => !c.startsWith('GET ')), 'the page only reads').toEqual([]);
      expect(mock.calls.filter((c) => c.includes('/settings')), 'no settings are asked for').toEqual([]);
    });

    test('the server refuses (a camera is blocked for this reader): one plain sentence, no list', async ({ page }, info) => {
      mock.perms = READER;
      mock.refuse = true;
      await open(page, mock, CERTS);
      const card = page.locator('reports-recordings recording-certificates-card');
      await expect(card.locator('[data-rc-forbidden]')).toHaveAttribute('heading', he ? 'התעודות לא פתוחות למשתמש הזה' : 'The certificates are not open to this user', { timeout: 20000 });
      await expect(card.locator('[data-rc-row]')).toHaveCount(0);
      await shot(page, `certificates-refused-${lang}-${info.project.name}`);
    });

    test('automatic issue off: the reader is not told that he can issue by hand', async ({ page }) => {
      mock.perms = READER;
      mock.auto = false;
      await open(page, mock, CERTS);
      await expect(page.locator('reports-recordings [data-rc-when]')).toHaveText(he ? 'הנפקה אוטומטית כבויה' : 'Automatic issue is off', { timeout: 20000 });
    });

    test('the section chips stand at the start of the header row: the title keeps clear of them', async ({ page }, info) => {
      test.skip(info.project.name === 'mobile', 'the phone has no chips in the header row');
      mock.perms = ['tickets.view', 'tickets.manage', ...READER]; // more than one section, so the shell draws the chips
      mock.settings = { 'ui.tabs_mode': 'dropdown', 'ui.dd_place': '4' };
      await open(page, mock, CERTS);
      await expect(page.locator('reports-recordings [data-rc-row]').first()).toBeVisible({ timeout: 20000 });
      await settle(page);
      const m = await page.locator('sw-app').evaluate((app) => {
        const root = app.shadowRoot!;
        const chips = [...root.querySelectorAll('.subnav[data-tabstyle="dropdown"] > sw-tabs, .tabpair:not(.single) > sw-tabs, .tabpair:not(.single) > sw-dropdown')].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
        const range = document.createRange();
        range.selectNodeContents(root.querySelector('reports-recordings')!.shadowRoot!.querySelector('h1')!);
        const t = range.getBoundingClientRect();
        return { chips: chips.length, over: chips.filter((b) => b.left < t.right - 1 && b.right > t.left + 1 && b.top < t.bottom - 1 && b.bottom > t.top + 1).length };
      });
      expect(m.chips, 'the case is a real one: the chips are drawn').toBeGreaterThan(0);
      expect(m.over, 'chips drawn over the title').toBe(0);
    });

    test('not in the menu of an operator, nor of a reader of one site only', async ({ page }, info) => {
      test.skip(info.project.name === 'mobile', 'the rows of the menu are the desktop and tablet shell; the rule itself is unit-reports-access-2660');
      const link = page.locator('sw-app a[href="#/tickets/recordings"]');
      mock.perms = ['tickets.view', 'tickets.manage', 'reports.building', ...OPERATOR];
      await open(page, mock, '/tickets/overview');
      await expect(link.first()).toBeVisible({ timeout: 20000 }); // the same menu with the right at the installation
      mock.perms = ['tickets.view', 'tickets.manage', ...OPERATOR];
      mock.anyScope = ['reports.building'];
      await open(page, mock, '/tickets/overview');
      await expect(page.locator('sw-app a[href="#/tickets/mine"], sw-app a[href="#/tickets/board"]').first()).toBeVisible({ timeout: 20000 });
      await expect(link).toHaveCount(0);
    });
  });
}
