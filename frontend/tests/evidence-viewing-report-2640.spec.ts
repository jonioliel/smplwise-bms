import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';

// VIEWING-REPORT-2640 (docs/changes/VIEWING-REPORT-2640.md), a mocked backend (page.route on api/v1), desktop and phone, Hebrew (RTL) and
// English (LTR):
// - הגדרות › יומן אודיט › דוח צפייה: the figures, the three tabs (by person, by camera, every view) with 8 rows a page (4 on a phone, 3 with a range of days) and
//   no scrolling list; the whole report fits the viewport (1366x768 and the phone, Hebrew and English): neither the document nor the
//   app's own scrolling body (main / .nbody) has anything below the fold, and nothing scrolls sideways;
// - each filter change is ONE read with the question in the query (period, person, camera, place, kinds); a person's row opens their views;
// - the CSV of the tab on screen and the PDF ask their routes with the same question and save the file;
// - the states: loading, empty (with "clear filter"), error (with "try again"), forbidden (no audit.read);
// - the audit log's header has the way in;
// - the four kind chips wrap to a second row where a language needs it (no strip that scrolls sideways); a view whose start was never
//   recorded says so, and a row no person acted in is the system's. The browser's clock is pinned to 10.12.2026 14:00 (Asia/Jerusalem):
//   the screen's "today" is the clock's day in the installation's zone.
// What it does not prove: the server's sessions, sums, zones and refusals (tests/test_viewing_report_2640.py), the real PDF render.
//   SW_BASE_URL=http://127.0.0.1:4396/ npx playwright test tests/evidence-viewing-report-2640.spec.ts --workers=2

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/VIEWING-REPORT-2640');
const ADMIN = ['video.live', 'map.read', 'devices.read', 'events.read', 'system.configure', 'audit.read'];
const PEOPLE = ['דנה כהן', 'אלי לוי', 'נועה בר', 'עמדת שמירה', 'יוסי מזרחי', 'רותם אדלר', 'מיכל שגיא', 'אורי גל', 'שירה נחום', 'טל רז'];
const CAMERAS = ['לובי כניסה', 'שער חניה', 'גג צפוני', 'מחסן', 'קומה 2 מסדרון', 'קומה 3 מסדרון', 'חדר שרתים', 'שער אחורי', 'מעלית', 'חצר'];
const BASE = Date.parse('2026-12-10T06:00:00Z');

const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const blank = { exports: 0, downloads: 0, refused: 0 };

function line(i: number) {
  const kind = i % 9 === 4 ? 'export' : i % 13 === 7 ? 'refused' : i % 3 === 0 ? 'playback' : 'live';
  const start = BASE - i * 47 * 60_000;
  const len = kind === 'live' || kind === 'playback' ? 180 + ((i * 337) % 3400) : null;
  const unknownStart = i === 3; // a recording stop whose start row was never read: no start, no length, no time
  const system = i === 4; // an export cancelled by the system (a permission was taken away): no person
  return {
    kind, state: i === 0 ? 'open' : i === 5 ? 'unclosed' : kind === 'export' || kind === 'refused' ? 'event' : 'closed', start: unknownStart ? null : iso(start),
    end: len !== null && i !== 5 ? iso(start + len * 1000) : null, seconds: i === 5 || unknownStart ? null : len, inside_seconds: i === 5 || unknownStart ? 0 : len ?? 0,
    user_id: system ? '' : `u${i % 10}`, user: system ? '' : PEOPLE[i % 10], camera: `c${i % 10}`, camera_kind: 'camera', camera_name: CAMERAS[(i * 3) % 10], place: 'בניין א · קומת קרקע', removed: false, remote: i % 11 === 2,
    ...(kind === 'export' ? { action: 'create', media_from: iso(start - 86_400_000), media_to: iso(start - 86_400_000 + 300_000) } : {}),
    ...(kind === 'refused' ? { action: 'video.live', reason: 'no_binding' } : {}),
    ...(kind === 'playback' ? { seeks: 1, group: false, start_before: unknownStart, media_from: iso(start - 3 * 86_400_000) } : {}),
  };
}

class Mock {
  perms = ADMIN;
  lang: 'he' | 'en' = 'he';
  empty = false;
  fail = false;
  deny = false; // the server refuses although the cached rights still list audit.read (rights changed meanwhile)
  calls: URLSearchParams[] = [];
  files: string[] = [];

  report(q: URLSearchParams) {
    const lines = this.empty ? [] : Array.from({ length: 23 }, (_, i) => line(i)).filter((l) => (!q.get('user') || l.user_id === q.get('user')) && (!q.get('camera') || l.camera === q.get('camera'))
      && (!q.get('kinds') || q.get('kinds')!.split(',').includes(l.kind)));
    const timed = lines.filter((l) => l.kind === 'live' || l.kind === 'playback');
    const sum = (f: (l: ReturnType<typeof line>) => number) => lines.reduce((n, l) => n + f(l), 0);
    const people = PEOPLE.map((name, i) => ({ name, i })).filter(({ i }) => lines.some((l) => l.user_id === `u${i}`)).map(({ name, i }) => {
      const mine = lines.filter((l) => l.user_id === `u${i}`);
      const w = mine.reduce((n, l) => n + l.inside_seconds, 0);
      return { user_id: `u${i}`, name, username: `user${i}`, active: i !== 9, removed: false, sessions: mine.filter((l) => l.kind === 'live' || l.kind === 'playback').length,
        live_sessions: mine.filter((l) => l.kind === 'live').length, playback_sessions: mine.filter((l) => l.kind === 'playback').length,
        live_seconds: mine.filter((l) => l.kind === 'live').reduce((n, l) => n + l.inside_seconds, 0), playback_seconds: mine.filter((l) => l.kind === 'playback').reduce((n, l) => n + l.inside_seconds, 0),
        watch_seconds: w, ...blank, exports: mine.filter((l) => l.kind === 'export').length, refused: mine.filter((l) => l.kind === 'refused').length, last_at: mine[0]?.start ?? null, cameras: 2 };
    }).sort((a, b) => b.watch_seconds - a.watch_seconds);
    const cams = CAMERAS.map((name, i) => ({ name, i })).filter(({ i }) => lines.some((l) => l.camera === `c${i}`)).map(({ name, i }) => {
      const mine = lines.filter((l) => l.camera === `c${i}`);
      return { camera: `c${i}`, camera_kind: 'camera', name, place: 'בניין א · קומת קרקע', removed: false, sessions: mine.length, live_sessions: mine.length, playback_sessions: 0,
        live_seconds: mine.reduce((n, l) => n + l.inside_seconds, 0), playback_seconds: 0, watch_seconds: mine.reduce((n, l) => n + l.inside_seconds, 0), ...blank, last_at: mine[0]?.start ?? null, users: 3 };
    }).sort((a, b) => b.watch_seconds - a.watch_seconds);
    const from = q.get('from') ?? '2026-12-04';
    const to = q.get('to') ?? '2026-12-10';
    return {
      period: { from, to, zone: 'Asia/Jerusalem', from_utc: `${from}T22:00:00Z`, to_utc: `${to}T22:00:00Z`, days: 7, read_from_utc: `${from}T22:00:00Z`, clamped: false,
        earliest: '2025-12-10', retention_days: 365, generated_at: '2026-12-10T12:00:00Z', generated_local: '2026-12-10T14:00:00' },
      filters: { user: q.get('user'), camera: q.get('camera'), area: q.get('area'), kinds: (q.get('kinds') ?? 'live,playback,export,refused').split(',') },
      totals: { sessions: timed.length, live_sessions: timed.filter((l) => l.kind === 'live').length, playback_sessions: timed.filter((l) => l.kind === 'playback').length,
        live_seconds: sum((l) => (l.kind === 'live' ? l.inside_seconds : 0)), playback_seconds: sum((l) => (l.kind === 'playback' ? l.inside_seconds : 0)),
        watch_seconds: sum((l) => l.inside_seconds), exports: sum((l) => (l.kind === 'export' ? 1 : 0)), downloads: 1, deletions: 0, refused: sum((l) => (l.kind === 'refused' ? 1 : 0)),
        users: people.length, cameras: cams.length, open: lines.some((l) => l.state === 'open') ? 1 : 0, unclosed: lines.some((l) => l.state === 'unclosed') ? 1 : 0, estimated: 0, lines: lines.length },
      by_user: people,
      by_camera: cams,
      lines,
      lines_total: lines.length,
      truncated: false,
      options: {
        users: PEOPLE.map((name, i) => ({ id: `u${i}`, name, active: i !== 9 })),
        cameras: CAMERAS.map((name, i) => ({ id: `c${i}`, name, kind: 'camera', place: 'בניין א · קומת קרקע' })),
        areas: [{ id: 'site:s1', name: 'קמפוס', level: 0 }, { id: 'building:b1', name: 'בניין א', level: 1 }, { id: 'floor:f0', name: 'קומת קרקע', level: 2 }],
      },
    };
  }

  async handle(route: Route) {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u-admin', username: 'admin', display_name: 'מנהל', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'system_admin', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: this.perms, permissions_any: this.perms, has_access: true, permission_revision: 1, permissions_fingerprint: `fp-${this.perms.length}`,
        permissions_changed: false, bootstrap_state: 'done', mode: 'full',
      });
    }
    if (p === 'me/prefs') return json({ prefs: this.lang === 'en' ? { 'ui.lang': 'en' } : {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices', 'time.zone': 'Asia/Jerusalem' }, can_edit: true, search_allowed: true });
    if (p === 'health/summary') return json({ status: 'ok', level: 'ok', items: [], checked_at: '2026-12-10T12:00:00Z', version: 'test', banner_warnings: false });
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    if (p === 'audit') return json({ rows: [], next_before: null });
    if (p === 'reports/viewing') {
      this.calls.push(url.searchParams);
      if (this.deny || !this.perms.includes('audit.read')) return json({ code: 'forbidden', user_message: 'אין הרשאה', retryable: false, correlation_id: '', details: {} }, 403);
      if (this.fail) return json({ code: 'internal', user_message: 'תקלה', retryable: true, correlation_id: 'c1', details: {} }, 500);
      return json(this.report(url.searchParams));
    }
    if (p === 'reports/viewing.csv' || p === 'reports/viewing.pdf') {
      this.files.push(`${p}?${url.searchParams.toString()}`);
      const pdf = p.endsWith('.pdf');
      return route.fulfill({ status: 200, contentType: pdf ? 'application/pdf' : 'text/csv; charset=utf-8',
        headers: { 'Content-Disposition': `attachment; filename="viewing-report-2026-12-04-2026-12-10${pdf ? '' : `-${url.searchParams.get('view')}`}.${pdf ? 'pdf' : 'csv'}"` },
        body: pdf ? '%PDF-1.7 test' : '﻿"a"\r\n' });
    }
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  }
}

async function open(page: Page, lang: 'he' | 'en' = 'he', state = 'ready') {
  await page.clock.setFixedTime(new Date('2026-12-10T12:00:00Z'));
  await page.goto('about:blank');
  await page.addInitScript((en) => {
    if (en) localStorage.setItem('sw.ui.lang', 'en');
    else localStorage.removeItem('sw.ui.lang');
  }, lang === 'en');
  await page.goto('/?design=a#/system/audit/viewing');
  await page.waitForSelector('sw-app');
  await expect(page.locator(`system-viewing-report [data-state="${state}"]`)).toBeVisible({ timeout: 20000 });
}

async function shot(page: Page, name: string) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCE, `${name}.png`) });
}

/** The report fits the viewport (the owner's rule for control screens): the app scrolls in its own body (main / .nbody inside shadow
 *  roots), not in the document - so every scroller at least half the viewport tall is measured, the document included. Returns the
 *  largest hidden height; nothing may scroll sideways. */
async function fits(page: Page) {
  const over = await page.evaluate(() => {
    let y = 0;
    let x = 0;
    const doc = document.scrollingElement ?? document.documentElement;
    y = Math.max(y, doc.scrollHeight - window.innerHeight);
    x = Math.max(x, doc.scrollWidth - window.innerWidth);
    const walk = (root: Document | ShadowRoot) => {
      for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
        const cs = getComputedStyle(el);
        if (!/(auto|scroll)/.test(cs.overflowY) || el.getBoundingClientRect().height < window.innerHeight * 0.5) continue;
        y = Math.max(y, el.scrollHeight - el.clientHeight);
      }
    };
    walk(document);
    return { y, x };
  });
  expect(over.x, 'no sideways scroll').toBeLessThanOrEqual(1);
  return over.y;
}

/** The period: a segmented row on a wide screen, a select on a phone (four choices in one line of the filters). */
async function period(page: Page, phone: boolean, value: 'today' | '7' | '30' | 'custom', label: string) {
  const vr = page.locator('system-viewing-report');
  if (phone) await vr.locator('[data-vr-period-select]').selectOption(value);
  else await vr.locator('[data-vr-period] button', { hasText: label }).click();
}

test.describe('VIEWING-REPORT-2640 camera viewing report', () => {
  let mock: Mock;

  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name === 'tablet', 'desktop and phone only');
    mock = new Mock();
    await page.route('**/api/v1/**', (r) => mock.handle(r));
  });

  test('ready: figures, the person tab, paging, and it fits the screen (RTL)', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    if (!phone) await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    const vr = page.locator('system-viewing-report');
    await expect(vr.locator('[data-vr-kpi="views"] b')).toHaveText(String(mock.report(new URLSearchParams()).totals.sessions));
    await expect(vr.locator('[data-vr-kpi="watch"] b')).toHaveText(/^\d+:\d{2}:\d{2}$/);
    await expect(vr.locator('[data-vr-table="people"] [data-vr-row]')).toHaveCount(phone ? 4 : 8);
    await expect(vr.locator('[data-vr-pager]')).toBeVisible();
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0].toString(), 'the first read asks for the server\'s default week').toBe('');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).direction || document.documentElement.dir)).toBe('rtl');
    await shot(page, `ready-people-${info.project.name}`);
    expect(await fits(page), 'the page does not scroll').toBeLessThanOrEqual(1);
  });

  test('tabs and drill-down: a person\'s row opens their views; filters ask once each', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    if (!phone) await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    const vr = page.locator('system-viewing-report');
    await vr.locator('[data-vr-tabs] button', { hasText: 'לפי מצלמה' }).click();
    await expect(vr.locator('[data-vr-table="cameras"]')).toBeVisible();
    await shot(page, `ready-cameras-${info.project.name}`);
    expect(await fits(page), 'the camera tab fits').toBeLessThanOrEqual(1);
    await vr.locator('[data-vr-tabs] button', { hasText: 'כל הצפיות' }).click();
    await expect(vr.locator('[data-vr-table="lines"] [data-vr-kind]').first()).toBeVisible();
    await expect(vr.locator('[data-vr-table="lines"] [data-vr-row]')).toHaveCount(phone ? 4 : 8);
    // the kind chips sit on the table's own line; at most two rows of chips, and never a strip that scrolls sideways
    await settle(page); // the tab switch has settled before the chips are measured
    const chips = await vr.locator('[data-vr-kind-chip]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(chips).size, 'the four kind chips take one or two rows').toBeLessThanOrEqual(2);
    expect(await vr.locator('[data-vr-kinds]').evaluate((e) => getComputedStyle(e).overflowX), 'the chips never scroll').toBe('visible');
    await expect(vr.locator('[data-vr-table="lines"]'), 'a view whose start was never recorded says so').toContainText('התחלה לא ידועה');
    if (!phone) await expect(vr.locator('[data-vr-table="lines"]'), 'a row no person acted in is the system\'s').toContainText('המערכת');
    await shot(page, `ready-lines-${info.project.name}`);
    expect(await fits(page), 'every view fits').toBeLessThanOrEqual(1);

    await vr.locator('[data-vr-tabs] button', { hasText: 'לפי אדם' }).click();
    const before = mock.calls.length;
    await vr.locator('[data-vr-table="people"] [data-vr-row]').first().click();
    await expect(vr.locator('[data-vr-table="lines"]')).toBeVisible();
    expect(mock.calls.length).toBe(before + 1);
    const asked = mock.calls.at(-1)!;
    expect(asked.get('user')).toMatch(/^u\d$/);
    expect([asked.get('from'), asked.get('to')]).toEqual(['2026-12-04', '2026-12-10']);
    await expect(vr.locator('[data-vr-user]')).toHaveValue(asked.get('user')!);

    await vr.locator('[data-vr-kind-chip="refused"]').click();
    expect(mock.calls.at(-1)!.get('kinds')).toBe('live,playback,export');
    await period(page, phone, 'today', 'היום');
    await expect.poll(() => mock.calls.at(-1)!.get('from')).toBe('2026-12-10');
    expect(mock.calls.at(-1)!.get('to')).toBe('2026-12-10');
    await shot(page, `filtered-lines-${info.project.name}`);
  });

  test('a range of days is checked before asking', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    if (!phone) await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    const vr = page.locator('system-viewing-report');
    await period(page, phone, 'custom', 'טווח');
    const before = mock.calls.length;
    await vr.locator('[data-vr-from]').fill('2026-12-09');
    await vr.locator('[data-vr-from]').dispatchEvent('change');
    await expect.poll(() => mock.calls.length).toBe(before + 1);
    expect(mock.calls.at(-1)!.get('from')).toBe('2026-12-09');
    await vr.locator('[data-vr-to]').fill('2026-12-01');
    await vr.locator('[data-vr-to]').dispatchEvent('change');
    await expect(vr.locator('[data-vr-range-error]')).toHaveText('תאריך ההתחלה מאוחר מתאריך הסיום.');
    expect(mock.calls.length).toBe(before + 1);
    // the date fields are one more line of filters on a phone: a page holds one row fewer there, and the report still fits
    await expect(vr.locator('[data-vr-table="people"] [data-vr-row]')).toHaveCount(phone ? 3 : 8);
    expect(await fits(page), 'the refusal moves nothing below the fold').toBeLessThanOrEqual(1);
    await shot(page, `range-refused-${info.project.name}`);
  });

  test('CSV of the tab on screen and the PDF, with the same question', async ({ page }) => {
    await open(page);
    const vr = page.locator('system-viewing-report');
    await vr.locator('[data-vr-tabs] button', { hasText: 'לפי מצלמה' }).click();
    const csv = page.waitForEvent('download');
    await vr.locator('[data-vr-csv]').click();
    expect((await csv).suggestedFilename()).toBe('viewing-report-2026-12-04-2026-12-10-cameras.csv');
    const pdf = page.waitForEvent('download');
    await vr.locator('[data-vr-pdf]').click();
    expect((await pdf).suggestedFilename()).toBe('viewing-report-2026-12-04-2026-12-10.pdf');
    expect(mock.files).toEqual(['reports/viewing.csv?from=2026-12-04&to=2026-12-10&lang=he&view=cameras', 'reports/viewing.pdf?from=2026-12-04&to=2026-12-10&lang=he']);
  });

  test('English: the same report left to right, and it fits too', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    if (!phone) await page.setViewportSize({ width: 1366, height: 768 });
    mock.lang = 'en';
    await open(page, 'en');
    const vr = page.locator('system-viewing-report');
    await expect(vr.locator('[data-vr-tabs] button', { hasText: 'By person' })).toBeVisible();
    await expect(vr.locator('[data-vr-kpi="watch"] span')).toHaveText('Watching time');
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('ltr');
    await shot(page, `ready-people-en-${info.project.name}`);
    expect(await fits(page), 'the English person tab fits').toBeLessThanOrEqual(1);
    await vr.locator('[data-vr-tabs] button', { hasText: 'All views' }).click();
    await expect(vr.locator('[data-vr-table="lines"] [data-vr-kind]').first()).toBeVisible();
    // a Hebrew name in an English row is cut at its own reading end: the name's start stays on screen
    await expect(vr.locator('[data-vr-table="lines"] [part="vr-cut"]').first()).toHaveAttribute('dir', 'auto');
    await expect(vr.locator('[data-vr-table="lines"]')).toContainText('Start unknown');
    await settle(page); // the tab switch has settled before the chips are measured
    const chips = await vr.locator('[data-vr-kind-chip]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(chips).size, 'the English chips wrap to two rows at most').toBeLessThanOrEqual(2);
    await shot(page, `ready-lines-en-${info.project.name}`);
    expect(await fits(page), 'the English list of views fits').toBeLessThanOrEqual(1);
  });

  test('states: loading, empty, error, forbidden', async ({ page }, info) => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => { release = r; });
    await page.route('**/api/v1/reports/viewing?*', async (r) => { await gate; await mock.handle(r); });
    await page.route('**/api/v1/reports/viewing', async (r) => { await gate; await mock.handle(r); });
    await open(page, 'he', 'loading');
    await shot(page, `state-loading-${info.project.name}`);
    release();
    await expect(page.locator('system-viewing-report [data-state="ready"]')).toBeVisible({ timeout: 20000 });

    await page.unroute('**/api/v1/reports/viewing?*');
    await page.unroute('**/api/v1/reports/viewing');
    mock.empty = true;
    await open(page);
    await expect(page.locator('system-viewing-report [data-vr-empty]')).toBeVisible();
    await shot(page, `state-empty-${info.project.name}`);

    mock.empty = false;
    mock.fail = true;
    await open(page, 'he', 'error');
    await shot(page, `state-error-${info.project.name}`);
    mock.fail = false;
    await page.locator('system-viewing-report sw-state-panel').getByRole('button').click();
    await expect(page.locator('system-viewing-report [data-state="ready"]')).toBeVisible();

    mock.deny = true;
    await open(page, 'he', 'forbidden');
    await shot(page, `state-forbidden-${info.project.name}`);
  });

  test('the audit log opens the report', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'one look is enough');
    await page.goto('/?design=a#/system/audit');
    await page.waitForSelector('sw-app');
    const btn = page.locator('system-audit [data-audit-viewing-report]');
    await expect(btn).toBeVisible({ timeout: 20000 });
    await btn.click();
    await expect(page.locator('system-viewing-report [data-state="ready"]')).toBeVisible({ timeout: 20000 });
    expect(page.url()).toContain('#/system/audit/viewing');
  });
});
