import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// RECORDING-PROOF-2640 (docs/changes/RECORDING-PROOF-2640.md), a mocked backend (page.route on api/v1). The recording proof card on
// אחסון ותוכנית הקלטה: the night's counts, a camera with a recording gap, one where nothing was recorded, one below the days-kept target, one
// the busy recorder left unknown (with its reason in words, never the code), fine ones paged behind "more"; "check yesterday again" and the
// signed monthly certificates are their own card (evidence-recording-cert-2650.spec.ts); then the settings card (הגדרות › בריאות ועבודות): the switch, the numbers, the per-camera target and the
// recipients, saved with one PUT.
// What it does not prove: the server's night (tests/test_recording_proof_2640.py), a real recorder (the lab / NMC check).
//   SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test tests/evidence-recording-proof-2640.spec.ts --workers=1

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/RECORDING-PROOF-2640');
const PERMS = ['video.live', 'video.playback', 'map.read', 'entity.state.read', 'devices.read', 'events.read', 'system.configure', 'sources.configure', 'audit.read', 'reports.building', 'notify.manage'];
const DAY = '2026-12-11';

type Cam = Record<string, unknown>;
const cam = (id: string, name: string, over: Cam = {}): Cam => ({
  id, name, recorder_id: 'nvr-1', state: 'ok', target_days: 14, day: DAY, expect: 'continuous', gap_state: 'ok', retention_state: 'ok', coverage: 'complete',
  day_s: 86400, recorded_s: 86400, gap_s: 0, longest_gap_s: 0, gaps: [], days_kept: 20.2, days_source: 'oldest_recording', oldest_at: '2026-11-21T18:00:00Z',
  error: null, checked_at: '2026-12-12T02:01:00Z', weaker: false, ...over,
});
const CAMERAS: Cam[] = [
  cam('c1', 'כניסה ראשית', { state: 'warn', gap_state: 'gap', recorded_s: 75600, gap_s: 10800, longest_gap_s: 10800, gaps: [['2026-12-11T09:00:00Z', '2026-12-11T12:00:00Z']] }),
  cam('c2', 'חניון', { state: 'warn', expect: 'events', gap_state: 'gap', recorded_s: 0, gap_s: 86400, longest_gap_s: 86400, gaps: [['2026-12-10T22:00:00Z', '2026-12-11T22:00:00Z']], days_kept: 16 }),
  cam('c3', 'מחסן', { state: 'warn', retention_state: 'below', days_kept: 9.1 }),
  cam('c4', 'לובי', { state: 'unknown', gap_state: 'unknown', retention_state: 'unknown', recorded_s: null, gap_s: null, longest_gap_s: null, days_kept: null, error: 'nvr_busy', coverage: null }),
  cam('c5', 'מעלית', { expect: 'events', recorded_s: 5400, days_kept: 31 }),
  cam('c6', 'חדר אשפה'),
  cam('c7', 'גג'),
  cam('c8', 'חצר אחורית'),
  cam('c9', 'מבואה קומה 2'),
  cam('c10', 'שער צפוני', { state: 'excluded', day: null, gap_state: null, retention_state: null }),
];

// PROOF-FIX-2641: a recorder installed five days ago - few days kept because it is new, not because it fails
const YOUNG: Cam[] = CAMERAS.map((c, i) => (i === 0 || c.state === 'excluded' ? c : cam(String(c.id), String(c.name), { state: 'filling', retention_state: 'filling', days_kept: 5 })));

// PROOF-FIX-2641: a building that records on motion - nothing was wrong, but gaps within the day were not checked; one camera below its
// target, one whose whole day is missing (that one was checked), one recorder still filling
const MOTION: Cam[] = CAMERAS.map((c, i) => {
  if (c.state === 'excluded') return c;
  const over: Cam = i === 2 ? { state: 'warn', retention_state: 'below', days_kept: 9.1 } : i === 3 ? { state: 'filling', retention_state: 'filling', days_kept: 5 } : { state: 'weaker' };
  return i === 1 ? c : cam(String(c.id), String(c.name), { expect: 'events', recorded_s: 5400, weaker: true, ...over });
});

class Mock {
  cameras = CAMERAS;
  checks = 0;
  puts: Record<string, unknown>[] = [];
  policyPuts: Record<string, unknown>[] = [];
  values = { required_days: 14, gap_min: 30, check_hour: 4, enabled: true, cert_auto: true, excluded: ['c10'], targets: { c3: 21 } as Record<string, number>, cert_site_name: '' };

  view() {
    const count = (s: string) => this.cameras.filter((c) => c.state === s).length;
    return {
      enabled: true, required_days: 14, gap_min: 30, check_hour: 4, timezone: 'Asia/Jerusalem', day: DAY, next_check_at: '2026-12-13T02:00:00Z',
      progress: { checked: 9, total: 9 }, last_pass_at: '2026-12-12T02:03:00Z',
      counts: { ok: count('ok'), warn: count('warn'), unknown: count('unknown'), excluded: count('excluded'), off: 0, gap: 2, below: 1, filling: count('filling'), weaker: count('weaker') },
      cameras: this.cameras, can_manage: true, can_certificate: true,
    };
  }

  settings() {
    return {
      values: this.values,
      ranges: { required_days: { default: 14, min: 1, max: 365 }, gap_min: { default: 30, min: 1, max: 720 }, check_hour: { default: 4, min: 0, max: 23 } },
      cameras: CAMERAS.map((c) => ({ id: c.id, name: c.name, recorder_id: 'nvr-1' })), source: 'recording.proof',
    };
  }

  storage() {
    return {
      generated_at: '2026-12-12T08:00:00Z', cached: false, nvr: { configured: true, reachable: true, error: null }, disks: [], nas: [],
      totals: { capacity_mb: 7_600_000, free_mb: 1_900_000, used_mb: 5_700_000, used_pct: 75, disks: 2, nas: 0, disks_ok: 2 }, work_mode: 'group', schedule_error: null,
      cameras: [], retention: { measured_days_min: 20, measured_days_max: 31, measured_reason: 'ההקלטה הישנה ביותר', estimated_days: null, estimated_reason: '—', bitrate_total_kbps: 0, lookback_days: 120 },
      limits: { writes: false, notes: [] },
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
        bindings: [{ id: 'b1', role_id: 'r', role_name: 'מנהל מערכת', scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה', effect: 'allow' }],
        permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp-admin',
        permissions_changed: false, bootstrap_state: 'done', mode: 'full',
      });
    }
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices' }, can_edit: true, search_allowed: true });
    if (p === 'health/summary') return json({ status: 'warn', level: 'warning', items: [{ id: 'recording_proof', status: 'warn', level: 'warning', label: 'הוכחת הקלטה: 3 מצלמות עם חור בהקלטה או מתחת ליעד ימי השמירה — הפרטים במסך האחסון' }], checked_at: '2026-12-12T08:00:00Z', version: 'test', banner_warnings: false });
    if (p === 'health/report') {
      return json({ status: 'warn', level: 'warning', version: 'test', uptime_s: 3600, checked_at: '2026-12-12T08:00:00Z', probe_ttl_s: 30, mode: 'full',
        checks: [{ id: 'recording_proof', label: 'הוכחת הקלטה', status: 'warn', level: 'warning', detail: '9 מצלמות · 2 עם חור · 1 מתחת ליעד · 1 לא ידועות', meta: {}, checked_at: '2026-12-12T08:00:00Z' }] });
    }
    if (p === 'storage') return json(this.storage());
    if (p === 'recording-proof') return json(this.view());
    if (p === 'recording-proof/check' && req.method() === 'POST') {
      this.checks += 1;
      return json({ ...this.view(), checked: this.checks === 1 });
    }
    if (p === 'recording-proof/certificates') {
      return json({ certificates: [], months: ['2026-12', '2026-11'], can_issue: true, enabled: true, timezone: 'Asia/Jerusalem', auto: { on: true, month: '2026-12', at: '2027-01-01T02:00:00Z' } });
    }
    if (p === 'recording-proof/settings' && req.method() === 'GET') return json(this.settings());
    if (p === 'recording-proof/settings' && req.method() === 'PUT') {
      const body = req.postDataJSON() as Record<string, unknown>;
      this.puts.push(body);
      this.values = { ...this.values, ...(body as object) };
      return json(this.settings());
    }
    if (p === 'notify/policies/recording.proof' && req.method() === 'GET') {
      return json({ source: 'recording.proof', label: 'הוכחת הקלטה: חור או מתחת ליעד', enabled: true, severity: 'alert', category: 'device_faults', recipients: { rule: 'managers' }, channels: { inbox: true }, revision: 1 });
    }
    if (p === 'notify/policies/recording.proof' && req.method() === 'PUT') {
      this.policyPuts.push(req.postDataJSON() as Record<string, unknown>);
      return json({ source: 'recording.proof', label: 'הוכחת הקלטה: חור או מתחת ליעד', enabled: true, severity: 'alert', category: 'device_faults', recipients: { rule: 'scope' }, channels: { inbox: true }, revision: 2 });
    }
    if (p === 'identity/users') return json({ users: [] });
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  }
}

async function open(page: Page, hash: string) {
  await page.goto('about:blank');
  await page.goto(`/?design=a#${hash}`);
  await page.waitForSelector('sw-app');
  await page.waitForTimeout(500);
}

/** Desktop: the card itself. Phone: the screen as the user sees it, the card's top at the top (an element taller than the phone would be
 * stitched under the fixed bottom bar). */
async function shot(page: Page, el: ReturnType<Page['locator']>, name: string, phone: boolean) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  if (!phone) return el.screenshot({ path: path.join(EVIDENCE, `${name}.png`) });
  await el.evaluate((e) => e.scrollIntoView({ block: e.getBoundingClientRect().height < window.innerHeight / 2 ? 'center' : 'start' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}.png`) });
}

test.describe('RECORDING-PROOF-2640 the nightly recording proof', () => {
  let mock: Mock;

  test.beforeEach(async ({ page }) => {
    mock = new Mock();
    await page.route('**/api/v1/**', (r) => mock.handle(r));
  });

  test('the storage screen card: counts, gaps, below the target, unknown in words, paging, check again', async ({ page }, info) => {
    await open(page, '/system/storage');
    const card = page.locator('recording-proof-card');
    await expect(card.locator('[data-rp-table]')).toBeVisible({ timeout: 20000 });
    await expect(card.locator('[data-rp-kpi="ok"] b')).toHaveText('5');
    await expect(card.locator('[data-rp-kpi="warn"] b')).toHaveText('3');
    await expect(card.locator('[data-rp-kpi="unknown"] b')).toHaveText('1');
    await expect(card.locator('[data-rp-kpi="target"] b')).toHaveText('14');
    await expect(card.locator('[data-rp-kpi="filling"], [data-rp-filling], [data-rp-kpi="weaker"], [data-rp-weaker]')).toHaveCount(0); // only when there are any
    // problems first: the gap, the day without any recording, below the target; then the unknown one with its reason in words
    const rows = card.locator('[data-rp-camera]');
    await expect(rows).toHaveCount(8);
    await expect(rows.nth(0).locator('[data-rp-word]')).toHaveAttribute('data-rp-word', /stateGap|stateNothing|stateBelow/);
    await expect(card.locator('[data-rp-camera="c1"] [data-rp-word]')).toHaveAttribute('label', 'חור בהקלטה');
    await expect(card.locator('[data-rp-camera="c1"] [data-rp-gaps]')).toHaveText('1 · הארוך 3 שע׳');
    await expect(card.locator('[data-rp-camera="c2"] [data-rp-word]')).toHaveAttribute('label', 'לא הוקלט דבר');
    await expect(card.locator('[data-rp-camera="c3"] [data-rp-word]')).toHaveAttribute('label', 'מתחת ליעד');
    await expect(card.locator('[data-rp-camera="c3"] [data-rp-kept]')).toHaveText('9.1 מתוך 14');
    await expect(card.locator('[data-rp-camera="c4"] [data-rp-reason]')).toHaveText('המקליט היה עסוק');
    await expect(card.locator('[data-rp-camera="c4"] [data-rp-word]')).toHaveAttribute('label', 'לא ידוע');
    const text = await card.innerText();
    expect(text).not.toContain('nvr_busy');
    expect(text).not.toMatch(/Home Assistant|recording\.proof/);
    await shot(page, card, `storage-card-${info.project.name}`, info.project.name === 'mobile');

    await card.locator('[data-rp-more]').click();
    await expect(rows).toHaveCount(10);
    await expect(card.locator('[data-rp-camera="c10"] [data-rp-word]')).toHaveAttribute('label', 'מוחרגת');

    await card.locator('[data-rp-check]').click();
    await expect(card.locator('[data-rp-msg]')).toHaveText('הבדיקה תתחיל בדקות הקרובות');
    expect(mock.checks).toBe(1);
    await expect(card.locator('[data-rp-month], [data-rp-download]')).toHaveCount(0); // the certificate moved to its own card (RECORDING-CERT-2650)
    await shot(page, card.locator('.actions'), `storage-card-actions-${info.project.name}`, info.project.name === 'mobile');
  });

  test('PROOF-FIX-2641: a new recorder with room on its disk reads "still filling", not below the target', async ({ page }, info) => {
    mock.cameras = YOUNG;
    await open(page, '/system/storage');
    const card = page.locator('recording-proof-card');
    await expect(card.locator('[data-rp-table]')).toBeVisible({ timeout: 20000 });
    await expect(card.locator('[data-rp-kpi="warn"] b')).toHaveText('1'); // a real gap is still a warning
    await expect(card.locator('[data-rp-kpi="filling"] b')).toHaveText('8');
    const row = card.locator('[data-rp-camera="c2"]');
    await expect(row.locator('[data-rp-word]')).toHaveAttribute('label', 'עדיין מתמלא');
    await expect(row.locator('[data-rp-word]')).toHaveAttribute('kind', 'neutral');
    await expect(row.locator('[data-rp-kept]')).toHaveText('5 מתוך 14');
    await expect(card.locator('[data-rp-filling]')).toContainText('המקליט חדש ויש מקום בדיסק');
    await shot(page, card, `storage-card-filling-${info.project.name}`, info.project.name === 'mobile');
  });

  test('PROOF-FIX-2641: a partly checked night is never "fine", and its gaps are never "none"', async ({ page }, info) => {
    mock.cameras = MOTION;
    await open(page, '/system/storage');
    const card = page.locator('recording-proof-card');
    await expect(card.locator('[data-rp-table]')).toBeVisible({ timeout: 20000 });
    await expect(card.locator('[data-rp-kpi="ok"] b')).toHaveText('0');
    await expect(card.locator('[data-rp-kpi="weaker"] b')).toHaveText('6');
    await expect(card.locator('[data-rp-weaker]')).toContainText('נבדק רק שלא היה יום שלם בלי הקלטה');
    const row = (id: string) => card.locator(`[data-rp-camera="${id}"]`);
    await expect(row('c1').locator('[data-rp-word]')).toHaveAttribute('label', 'נבדק חלקית');
    await expect(row('c1').locator('[data-rp-word]')).toHaveAttribute('kind', 'neutral');
    for (const id of ['c1', 'c3', 'c4']) await expect(row(id).locator('[data-rp-gaps]')).toHaveText('לא נבדקו בתוך היום'); // also beside "below" and "filling"
    await expect(row('c2').locator('[data-rp-gaps]')).toContainText('1 · '); // a day without any recording was found, and is said
    expect(await card.evaluate((c) => c.scrollWidth - c.clientWidth)).toBeLessThanOrEqual(1);
    await shot(page, card, `storage-card-partly-${info.project.name}`, info.project.name === 'mobile');
  });

  test('the settings card: switch, numbers, a per-camera target and the recipients in one save', async ({ page }, info) => {
    await open(page, '/system/diagnostics?tab=health');
    const card = page.locator('recording-proof-settings');
    await expect(card.locator('[data-rps-settings]')).toBeVisible({ timeout: 20000 });
    await expect(card.locator('[data-rps-field="required_days"]')).toHaveValue('14');
    await expect(card.locator('[data-rps-field="gap_min"]')).toHaveValue('30');
    await expect(card.locator('[data-rps-field="check_hour"]')).toHaveValue('4');
    await card.locator('[data-rps-field="required_days"]').fill('30');
    await card.locator('[data-rps-targets] summary').click();
    await expect(card.locator('[data-rps-target="c3"]')).toHaveValue('21');
    await expect(card.locator('[data-rps-target="c10"]')).toHaveCount(0); // an excluded camera has no target
    await card.locator('[data-rps-target="c5"]').fill('60');
    await card.locator('[data-rps-target="c5"]').blur();
    await card.locator('[data-rps-rule]').selectOption('scope');
    await shot(page, card, `settings-${info.project.name}`, info.project.name === 'mobile');
    await card.locator('[data-rps-save]').click();
    await expect(card.locator('[data-rps-msg]')).toHaveText('נשמר');
    expect(mock.puts).toEqual([{ required_days: 30, targets: { c3: 21, c5: 60 } }]);
    expect(mock.policyPuts).toEqual([{ recipients: { rule: 'scope' }, base_revision: 1 }]);
  });
});
