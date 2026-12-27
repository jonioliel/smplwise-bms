import { test, expect, type Page, type Route } from '@playwright/test';
import { inLang, knowsEnglish } from './helpers/page-lang';

// REPORTS-SCOPE-2660 (docs/changes/REPORTS-SCOPE-2660.md), a mocked backend (page.route on api/v1), desktop / tablet / phone, Hebrew and English.
// A reader from whom a deny takes cameras away gets the recording lists without them; the server counts every total over the cameras shown
// and says how many are not shown (`hidden`). The screens say it in one plain sentence, never name a camera that is not there, and say
// "every camera shown" instead of "every camera" when the cameras shown are clean:
// 1. אחסון ותוכנית הקלטה › הוכחת הקלטה (the card of the newest night): the sentence beside the card's notes; with every camera taken away,
//    that sentence instead of "no cameras to check".
// 2. סקירה ודוחות › דוח בניין (the preview): in tests/evidence-insights.spec.ts (REPORTS-SCOPE-2660 tests), on that file's mock.
// What it does not prove: who the server takes cameras from (tests/test_reports_scope_2660.py), the PDF and the mail (the same file).
//   SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test tests/evidence-reports-scope-2660.spec.ts --workers=2

const PERMS = ['video.live', 'map.read', 'devices.read', 'events.read', 'system.configure', 'reports.building'];
type Obj = Record<string, unknown>;

const cam = (id: string, name: string, over: Obj = {}): Obj => ({
  id, name, recorder_id: 'nvr-1', state: 'ok', target_days: 14, day: '2026-12-01', expect: 'continuous', gap_state: 'ok', retention_state: 'ok', coverage: 'complete',
  day_s: 86400, recorded_s: 86400, gap_s: 0, longest_gap_s: 0, gaps: [], days_kept: 20.2, days_source: 'oldest_recording', oldest_at: '2026-11-11T18:00:00Z',
  error: null, checked_at: '2026-12-02T02:01:00Z', weaker: false, ...over,
});

class Mock {
  en = false;
  /** the cameras the server leaves out for this reader */
  hidden = 2;
  /** every camera taken away (the card's list is empty) */
  none = false;

  view(): Obj {
    const cams = this.none ? [] : [cam('c1', 'לובי'), cam('c3', 'כניסה', { state: 'warn', gap_state: 'gap', recorded_s: 82800, gap_s: 3600, longest_gap_s: 3600, gaps: [['2026-12-01T09:00:00Z', '2026-12-01T10:00:00Z']] })];
    const count = (s: string) => cams.filter((c) => c.state === s).length;
    return {
      enabled: true, required_days: 14, gap_min: 30, check_hour: 4, timezone: 'Asia/Jerusalem', day: '2026-12-01', next_check_at: '2026-12-03T02:00:00Z',
      progress: { checked: cams.length, total: cams.length }, last_pass_at: '2026-12-02T02:03:00Z',
      counts: { ok: count('ok'), warn: count('warn'), unknown: 0, excluded: 0, off: 0, gap: count('warn'), below: 0, filling: 0, weaker: 0 },
      cameras: cams, hidden: this.hidden, can_manage: true, can_certificate: true,
    };
  }

  async handle(route: Route) {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^.*\/api\/v1\//, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === 'me') {
      return json({
        channel: 'local', remote: null, user: { id: 'u1', username: 'dana', display_name: 'דנה', source: 'ingress' }, active: true, bindings: [],
        permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp-scope',
        permissions_changed: false, bootstrap_state: 'done', mode: 'full', modules: { tickets: true },
      });
    }
    if (p === 'me/prefs') return json({ prefs: this.en ? { 'ui.lang': 'en' } : {}, stored: this.en ? ['ui.lang'] : [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices', 'tickets.enabled': 'true' }, can_edit: false, search_allowed: true });
    if (p === 'health/summary') return json({ status: 'ok', level: 'ok', items: [], checked_at: '2026-12-02T10:00:00Z', version: 'test', banner_warnings: false });
    if (p.startsWith('notifications')) return json({ unread: 0, items: [] });
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    if (p === 'storage') {
      return json({
        generated_at: '2026-12-02T08:00:00Z', cached: false, nvr: { configured: true, reachable: true, error: null }, disks: [], nas: [],
        totals: { capacity_mb: 7_600_000, free_mb: 1_900_000, used_mb: 5_700_000, used_pct: 75, disks: 2, nas: 0, disks_ok: 2 }, work_mode: 'group', schedule_error: null,
        cameras: [], retention: { measured_days_min: 20, measured_days_max: 31, measured_reason: 'ההקלטה הישנה ביותר', estimated_days: null, estimated_reason: '—', bitrate_total_kbps: 0, lookback_days: 120 },
        limits: { writes: false, notes: [] },
      });
    }
    if (p === 'recording-proof') return json(this.view());
    if (p === 'recording-proof/certificates') {
      return json({ certificates: [], months: ['2026-11'], can_issue: false, enabled: true, timezone: 'Asia/Jerusalem', auto: { on: true, month: '2026-11', at: '2026-12-01T02:00:00Z' } });
    }
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  }
}

async function open(page: Page, hash: string, lang: 'he' | 'en' = 'he') {
  if (lang === 'en') await knowsEnglish(page);
  await page.goto('about:blank');
  await page.goto(`/?design=a#${hash}`);
  await inLang(page, lang);
}

test.describe('REPORTS-SCOPE-2660 the storage card without the cameras taken away', () => {
  let mock: Mock;

  test.beforeEach(async ({ page }) => {
    mock = new Mock();
    await page.route('**/api/v1/**', (r) => mock.handle(r));
  });

  for (const en of [false, true]) {
    const lang = en ? 'en' : 'he';
    test(`the storage card says how many cameras are not shown (${lang})`, async ({ page }) => {
      mock.en = en;
      await open(page, '/system/storage', lang);
      const card = page.locator('recording-proof-card');
      await expect(card.locator('[data-rp-table]')).toBeVisible({ timeout: 20000 });
      await expect(card.locator('[data-rp-camera]')).toHaveCount(2);
      await expect(card.locator('[data-rp-hidden]')).toHaveText(en
        ? 'Cameras not shown here (no permission): 2. The counts are of the cameras shown only.'
        : 'מצלמות שלא מוצגות כאן (אין הרשאה): 2. הספירות הן של המצלמות המוצגות בלבד.');
      await expect(card.locator('[data-rp-kpi="ok"] b')).toHaveText('1');
      await expect(card.locator('[data-rp-kpi="warn"] b')).toHaveText('1');
      expect(await card.evaluate((c) => c.scrollWidth - c.clientWidth)).toBeLessThanOrEqual(1);
    });

    test(`every camera taken away: the sentence, not "no cameras to check" (${lang})`, async ({ page }) => {
      mock.en = en;
      mock.none = true;
      mock.hidden = 3;
      await open(page, '/system/storage', lang);
      const card = page.locator('recording-proof-card');
      await expect(card.locator('[data-rp-hidden]')).toContainText(en ? 'Cameras not shown here (no permission): 3.' : 'מצלמות שלא מוצגות כאן (אין הרשאה): 3.', { timeout: 20000 });
      await expect(card.locator('[data-rp-empty], [data-rp-table]')).toHaveCount(0);
    });
  }

  test('a reader without a deny sees no such sentence on the card', async ({ page }) => {
    mock.hidden = 0;
    await open(page, '/system/storage');
    const card = page.locator('recording-proof-card');
    await expect(card.locator('[data-rp-table]')).toBeVisible({ timeout: 20000 });
    await expect(card.locator('[data-rp-camera]')).toHaveCount(2);
    await expect(card.locator('[data-rp-hidden]')).toHaveCount(0);
  });
});
