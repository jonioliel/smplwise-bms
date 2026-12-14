import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';

// RECORDING-CERT-2650 (docs/changes/RECORDING-CERT-2650.md), a mocked backend (page.route on api/v1). The signed monthly recording
// certificates on אחסון ותוכנית הקלטה: the history (the share of fine camera-days, gaps, days not checked, the code, automatic / by hand, an
// interim certificate and one replaced by a newer one), the PDF download in the page's language, the details of one certificate (a strip of
// one square per day for every camera, its gaps in local time, pages of cameras), "issue now" for a manager, and the verification by code,
// by the QR text and by the PDF file - genuine, changed and unknown in plain words. Then the same card in English, and the settings card's
// two new fields (automatic on the 1st, the site name). Review 13.12: a certificate that failed the server's integrity check reads "not
// valid" with no numbers and no PDF; cameras taken out of the check during the month are named; the details never scroll, also in a low
// desktop window and when a phone's URL bar changes the height.
// What it does not prove: the server's counting, signature and PDF (tests/test_recording_certificate_2650.py), a real recorder.
//   SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test tests/evidence-recording-cert-2650.spec.ts --workers=2

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/RECORDING-CERT-2650');
const PERMS = ['video.live', 'video.playback', 'map.read', 'entity.state.read', 'devices.read', 'events.read', 'system.configure', 'sources.configure', 'audit.read', 'reports.building', 'notify.manage'];

type Obj = Record<string, unknown>;
const NAMES = ['כניסה ראשית', 'חניון תת-קרקעי', 'לובי', 'מעלית 1', 'חדר אשפה', 'גג', 'חצר אחורית', 'מבואה קומה 2', 'שער צפוני'];

/** One camera of the month. PROOF-FIX-2641: `events` = it records on events, so its good days are "partly checked" (W), never "fine" (O). */
function camera(i: number, events = i === 1): Obj {
  let marks = (events ? 'W' : 'O').repeat(30);
  const gaps: Obj[] = [];
  const set = (d: number, m: string) => (marks = marks.slice(0, d - 1) + m + marks.slice(d));
  if (i === 0) {
    set(3, 'G');
    gaps.push({ day: '2026-11-03', start: '2026-11-03T07:00:00Z', end: '2026-11-03T10:15:00Z', s: 11700, whole_day: false, start_local: '03.11 09:00', end_local: '03.11 12:15' });
    set(14, 'G');
    gaps.push({ day: '2026-11-14', start: '2026-11-14T11:20:00Z', end: '2026-11-14T12:05:00Z', s: 2700, whole_day: false, start_local: '14.11 13:20', end_local: '14.11 14:05' });
    set(18, 'G');
    gaps.push({ day: '2026-11-18', start: '2026-11-18T01:00:00Z', end: '2026-11-18T03:30:00Z', s: 9000, whole_day: false, start_local: '18.11 03:00', end_local: '18.11 05:30' });
    set(25, 'G');
    gaps.push({ day: '2026-11-25', start: '2026-11-24T23:10:00Z', end: '2026-11-25T00:00:00Z', s: 3000, whole_day: false, start_local: '25.11 01:10', end_local: '25.11 02:00' });
  }
  if (i === 1) {
    set(11, 'G');
    gaps.push({ day: '2026-11-11', start: '2026-11-10T22:00:00Z', end: '2026-11-11T22:00:00Z', s: 86400, whole_day: true, start_local: '11.11 00:00', end_local: '12.11 00:00' });
  }
  if (i === 2) for (let d = 19; d <= 23; d++) set(d, 'B');
  if (i === 3) (set(6, 'U'), set(7, 'U'));
  if (i === 4) marks = '-'.repeat(16) + (events ? 'W' : 'O').repeat(14);
  if (i === 5) (set(1, 'N'), set(2, 'N'), set(3, 'N'));
  const ins = [...marks].filter((m) => m !== '-').length;
  const ok = [...marks].filter((m) => m === 'O').length;
  const count = (m: string) => [...marks].filter((x) => x === m).length;
  const good = ok + count('W');
  return {
    id: `c${i}`, name: NAMES[i], recorder_id: i < 6 ? 'nvr-1' : 'nvr-2', recorder: i < 6 ? 'מקליט ראשי' : 'מקליט חניון', status: 'active', excluded_now: false, left: false,
    in_service_from: i === 4 ? '2026-11-17' : '2026-11-01', in_service_to: '2026-11-30', expect: events ? 'events' : 'continuous', days_in_service: ins,
    days_checked: [...marks].filter((m) => 'OWGBXU'.includes(m)).length, days_ok: ok, days_weaker: count('W'), days_no_gap: good, days_gap: count('G'), days_target_met: ins - count('B') - count('N') - count('U'),
    days_below: count('B'), days_unknown: count('U'), days_not_checked: count('N'), recorded_s: good * 86400, gap_s: gaps.reduce((a, g) => a + (g.s as number), 0),
    gaps_count: gaps.length, gaps_capped: false, longest_gap_s: Math.max(0, ...gaps.map((g) => g.s as number)), gaps, gaps_more: 0, target_days: 14,
    days_kept_last: i === 2 ? 12.1 : 21.3, days_kept_min: i === 2 ? 11.6 : 20.1, oldest_at: '2026-11-09T22:00:00Z', oldest_local: '2026-11-10', oldest_checked_day: '2026-11-30',
    ok_pct: (Math.floor((ok * 1000) / ins) / 10).toFixed(1), marks, days_events: count('W'), days_filling: 0,
  };
}

const CAMS = NAMES.map((_, i) => camera(i));
const totalsOf = (cams: Obj[]) => {
  const n = (k: string) => cams.reduce((a, c) => a + (c[k] as number), 0);
  return { cameras: cams.length, camera_days: n('days_in_service'), ok_days: n('days_ok'), gaps: n('gaps_count'), gap_s: n('gap_s'), below_days: n('days_below'), unknown_days: n('days_unknown'), not_checked_days: n('days_not_checked'), events_days: n('days_events'), weaker_days: n('days_weaker') };
};
const sum = (k: string) => CAMS.reduce((a, c) => a + (c[k] as number), 0);
const TOT = totalsOf(CAMS);
const PCT = (Math.floor((TOT.ok_days * 1000) / TOT.camera_days) / 10).toFixed(1);
const LIST_TOTALS = { ...TOT, ok_pct: PCT, clean: false, result: 'problem' };
// PROOF-FIX-2641: a building that records on motion, a month in which nothing was wrong - and gaps within the day were never checked
const PARTLY_ID = 'a000000000000006';
const PARTLY = [6, 7, 8].map((i) => camera(i, i !== 8));
const PARTLY_TOT = totalsOf(PARTLY);
const PARTLY_PCT = (Math.floor((PARTLY_TOT.ok_days * 1000) / PARTLY_TOT.camera_days) / 10).toFixed(1);

const entry = (id: string, month: string, over: Obj = {}): Obj => ({
  id, month, first_day: `${month}-01`, last_day: month === '2026-11' ? '2026-11-30' : `${month}-31`, complete: true, trigger: 'auto', issued_at: '2026-12-01T05:00:00Z',
  issued_by: null, code: '7K3M-Q9XP-2D4F-8HJT', kid: '1a2b3c4d5e6f7a8b', newest: true, valid: true, problem: null, totals: LIST_TOTALS, ...over,
});
const HISTORY: Obj[] = [
  entry('a000000000000001', '2026-12', { first_day: '2026-12-01', last_day: '2026-12-12', complete: false, trigger: 'manual', issued_by: 'מנהל', issued_at: '2026-12-13T08:10:00Z', code: 'Q2W8-JN4R-6TZB-1MXA', totals: { ...LIST_TOTALS, camera_days: 108, ok_days: 108, gaps: 0, gap_s: 0, below_days: 0, unknown_days: 0, not_checked_days: 0, events_days: 0, weaker_days: 0, ok_pct: '100.0', clean: true, result: 'clean' } }),
  entry('a000000000000002', '2026-11'),
  entry('a000000000000003', '2026-11', { newest: false, trigger: 'manual', issued_by: 'מנהל', issued_at: '2026-12-01T03:00:00Z', code: 'H6C3-0PVE-K8S2-RD5N', totals: { ...LIST_TOTALS, gaps: 0, gap_s: 0, not_checked_days: 5 } }),
  entry('a000000000000004', '2026-10', { last_day: '2026-10-31', code: 'M1N9-7XQK-3VBT-J2PF', totals: { ...LIST_TOTALS, ok_pct: '99.6', gaps: 1, not_checked_days: 0, events_days: null, weaker_days: 0 } }), // issued by 2.64.0: not counted
  // a stored row changed after it was issued: the server's integrity check fails it, so no numbers and no PDF (review 13.12 H2)
  entry('a000000000000005', '2026-09', { last_day: '2026-09-30', code: 'T4KD-8W2N-PQ6R-0ZB3', valid: false, problem: 'model_changed', totals: null }),
  entry(PARTLY_ID, '2026-08', { last_day: '2026-08-30', code: 'R5VN-2HXC-9K7D-E1WM', totals: { ...PARTLY_TOT, ok_pct: PARTLY_PCT, clean: false, result: 'partial' } }),
];
/** the October certificate: the gate camera was excluded from the check on 20.11 (review 13.12 M1) */
const LEFT_ID = 'a000000000000004';
const QR = 'SWRC1|a000000000000002|2026-11|2026-11-01|2026-11-30|1|2026-12-01T05:00:00Z|9|256|240|93.7|3|101100|3|2|5|' + 'ab'.repeat(32) + '|1a2b3c4d5e6f7a8b|' + 'S'.repeat(86);

function detail(id: string): Obj {
  const e = HISTORY.find((h) => h.id === id) ?? HISTORY[1];
  if (!e.valid) return { ...e, qr: null, public_key: null, signature: { valid: false, known: true, retired: false }, files: [], model: null };
  const left = id === LEFT_ID;
  const partly = id === PARTLY_ID;
  const cams = partly ? PARTLY : left ? CAMS.map((c) => (c.id === 'c8' ? { ...c, status: 'excluded', left: true, in_service_to: '2026-11-20', marks: 'O'.repeat(20) + '-'.repeat(10) } : c)) : CAMS;
  return {
    ...e, qr: QR, public_key: 'mJ0q1A7Zr1QWb3m9Yxj3n1QeUe7mK3mS2b3G1a9xY0E=', signature: { valid: true, known: true, retired: false },
    files: [{ lang: 'he', sha256: 'f'.repeat(64), bytes: 98437, created_at: '2026-12-01T05:01:00Z' }],
    model: {
      schema: 'smplwise-recording-certificate/1', id, trigger: e.trigger, month: '2026-11', zone: 'Asia/Jerusalem', first_day: '2026-11-01', last_day: '2026-11-30', days: 30,
      complete: true, issued_at: e.issued_at, site: 'מגדל הדוגמה', installer: { name: 'מתקין לדוגמה', contact: '03-0000000' },
      rules: { required_days: 14, gap_min: 30, check_hour: 4, slack_days: 0.25, enabled: true },
      totals: { ...TOT, ...(e.totals as Obj), recorders: 2, checked_days: sum('days_checked'), gap_days: sum('days_gap'), target_met_days: sum('days_target_met'), cameras_all_ok: 4, cameras_with_gaps: 2, cameras_below: 1, cameras_left: left ? 1 : 0, target_min: 14, target_max: 14 },
      recorders: [], cameras: cams, excluded: ['מצלמת בדיקה'], left: left ? ['שער צפוני'] : [],
    },
  };
}

class Mock {
  en = false; // the user's language preference (the English test)
  issued: string[] = [];
  verifies: Obj[] = [];
  files = 0;
  values = { required_days: 14, gap_min: 30, check_hour: 4, enabled: true, cert_auto: true, excluded: [] as string[], targets: {} as Record<string, number>, cert_site_name: '' };
  puts: Obj[] = [];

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
    if (p === 'me/prefs') return json({ prefs: this.en ? { 'ui.lang': 'en' } : {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.start_route': 'devices' }, can_edit: true, search_allowed: true });
    if (p === 'health/summary') return json({ status: 'ok', level: 'ok', items: [], checked_at: '2026-12-13T08:00:00Z', version: 'test', banner_warnings: false });
    if (p === 'health/report') {
      return json({ status: 'ok', level: 'ok', version: 'test', uptime_s: 3600, checked_at: '2026-12-13T08:00:00Z', probe_ttl_s: 30, mode: 'full',
        checks: [{ id: 'recording_proof', label: 'הוכחת הקלטה', status: 'ok', level: 'ok', detail: '9 מצלמות · הכול תקין', meta: {}, checked_at: '2026-12-13T08:00:00Z' }] });
    }
    if (p === 'storage') {
      return json({
        generated_at: '2026-12-13T08:00:00Z', cached: false, nvr: { configured: true, reachable: true, error: null }, disks: [], nas: [],
        totals: { capacity_mb: 7_600_000, free_mb: 1_900_000, used_mb: 5_700_000, used_pct: 75, disks: 2, nas: 0, disks_ok: 2 }, work_mode: 'group', schedule_error: null,
        cameras: [], retention: { measured_days_min: 20, measured_days_max: 31, measured_reason: 'ההקלטה הישנה ביותר', estimated_days: null, estimated_reason: '—', bitrate_total_kbps: 0, lookback_days: 120 },
        limits: { writes: false, notes: [] },
      });
    }
    if (p === 'recording-proof') {
      return json({ enabled: true, required_days: 14, gap_min: 30, check_hour: 4, timezone: 'Asia/Jerusalem', day: '2026-12-12', next_check_at: '2026-12-14T02:00:00Z',
        progress: { checked: 9, total: 9 }, last_pass_at: '2026-12-13T02:03:00Z', counts: { ok: 9, warn: 0, unknown: 0, excluded: 0, off: 0, gap: 0, below: 0 }, cameras: [], can_manage: true, can_certificate: true });
    }
    if (p === 'recording-proof/certificates' && req.method() === 'GET') {
      return json({ certificates: HISTORY, months: ['2026-12', '2026-11', '2026-10'], can_issue: true, enabled: true, timezone: 'Asia/Jerusalem', auto: { on: true, month: '2026-12', at: '2027-01-01T02:00:00Z' } });
    }
    if (p === 'recording-proof/certificates' && req.method() === 'POST') {
      const month = (req.postDataJSON() as { month: string }).month;
      this.issued.push(month);
      return json({ ...detail('a000000000000002'), id: 'a000000000000009', trigger: 'manual', issued_by: 'מנהל' }, 201);
    }
    if (p === 'recording-proof/certificates/verify') {
      const body = req.postDataJSON() as { code?: string; qr?: string };
      this.verifies.push(body);
      const good = body.code ? body.code.replace(/[\s-]/g, '').toUpperCase() === '7K3MQ9XP2D4F8HJT' : body.qr === QR;
      if (good) return json({ how: body.code ? 'code' : 'qr', found: true, valid: true, reason: null, key: { kid: '1a2b3c4d5e6f7a8b', known: true, retired: false }, certificate: HISTORY[1], site: 'מגדל הדוגמה', newer: null, file: null, statement: null });
      if (body.qr) return json({ how: 'qr', found: true, valid: false, reason: 'statement_changed', key: { kid: '1a2b3c4d5e6f7a8b', known: true, retired: false }, certificate: HISTORY[1], site: 'מגדל הדוגמה', newer: null, file: null, statement: null });
      return json({ how: 'code', found: false, valid: false, reason: 'not_found', key: null, certificate: null, site: '', newer: null, file: null, statement: null });
    }
    if (p === 'recording-proof/certificates/verify-file') {
      this.files += 1;
      return json({ how: 'file', found: false, valid: false, reason: 'file_unknown', key: null, certificate: null, site: '', newer: null, file: { sha256: 'e'.repeat(64), bytes: 120, lang: null }, statement: null });
    }
    const pdf = /^recording-proof\/certificates\/([0-9a-f]{16})\/pdf$/.exec(p);
    if (pdf) {
      const e = HISTORY.find((h) => h.id === pdf[1]) as Obj;
      const lang = url.searchParams.get('lang');
      return route.fulfill({ status: 200, contentType: 'application/pdf', body: Buffer.from('%PDF-1.7\n% recording certificate (test)\n%%EOF\n'),
        headers: { 'Content-Disposition': `attachment; filename="recording-certificate-${e.month}-${String(e.code).slice(0, 4).toLowerCase()}-${lang}.pdf"` } });
    }
    const one = /^recording-proof\/certificates\/([0-9a-f]{16})$/.exec(p);
    if (one) return json(detail(one[1]));
    if (p === 'recording-proof/settings' && req.method() === 'GET') {
      return json({ values: this.values, ranges: { required_days: { default: 14, min: 1, max: 365 }, gap_min: { default: 30, min: 1, max: 720 }, check_hour: { default: 4, min: 0, max: 23 } }, cameras: [], source: 'recording.proof' });
    }
    if (p === 'recording-proof/settings' && req.method() === 'PUT') {
      const body = req.postDataJSON() as Obj;
      this.puts.push(body);
      this.values = { ...this.values, ...(body as object) };
      return json({ values: this.values, ranges: { required_days: { default: 14, min: 1, max: 365 }, gap_min: { default: 30, min: 1, max: 720 }, check_hour: { default: 4, min: 0, max: 23 } }, cameras: [], source: 'recording.proof' });
    }
    if (p === 'notify/policies/recording.proof') {
      return json({ source: 'recording.proof', label: 'הוכחת הקלטה: חור או מתחת ליעד', enabled: true, severity: 'alert', category: 'device_faults', recipients: { rule: 'managers' }, channels: { inbox: true }, revision: 1 });
    }
    if (p === 'identity/users') return json({ users: [] });
    if (p === 'sites') return json({ sites: [], can_create_site: false });
    if (p === 'cameras') return json({ cameras: [], recorder: null, can_sync: false });
    return json({ code: 'not_found', user_message: 'לא נמצא (בדיקה)', retryable: false, correlation_id: '', details: {} }, 404);
  }
}

async function open(page: Page, hash: string, lang = 'he') {
  // the language: this browser's copy of the user's choice (i18n/ui-lang-boot.ts), the same as the server's preference in the mock
  await page.addInitScript((en) => (en ? localStorage.setItem('sw.ui.lang', 'en') : localStorage.removeItem('sw.ui.lang')), lang === 'en');
  await page.goto('about:blank');
  await page.goto(`/?design=a#${hash}`);
  await page.waitForSelector('sw-app');
  await page.waitForTimeout(500);
}

/** Desktop: the element itself. Phone: the screen as the user sees it, the element's top at the top. */
async function shot(page: Page, el: ReturnType<Page['locator']>, name: string, phone: boolean) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  if (!phone) return el.screenshot({ path: path.join(EVIDENCE, `${name}.png`) });
  await el.evaluate((e) => e.scrollIntoView({ block: e.getBoundingClientRect().height < window.innerHeight / 2 ? 'center' : 'start' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}.png`) });
}

/** The text a person sees in a component, through every shadow root (innerText stops at the first one), plus the labels the badges draw. */
async function deepText(el: ReturnType<Page['locator']>): Promise<string> {
  return el.evaluate((root) => {
    const out: string[] = [];
    const walk = (n: Node) => {
      if (n.nodeType === Node.TEXT_NODE) return void out.push(n.textContent ?? '');
      if (n instanceof Element) {
        if (n.localName === 'style' || n.localName === 'script') return;
        const label = n.getAttribute('label');
        if (label) out.push(` ${label} `);
        if (n.shadowRoot) walk(n.shadowRoot);
      }
      for (const c of Array.from(n.childNodes)) walk(c); // an element's light children, or a shadow root's content
    };
    if (root.shadowRoot) walk(root.shadowRoot);
    for (const c of Array.from(root.childNodes)) walk(c);
    return out.join(' ').replace(/\s+/g, ' ');
  });
}

async function dialogShot(page: Page, name: string, phone: boolean) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}.png`), fullPage: !phone });
}

test.describe('RECORDING-CERT-2650 the signed monthly recording certificates', () => {
  let mock: Mock;

  test.beforeEach(async ({ page }) => {
    mock = new Mock();
    await page.route('**/api/v1/**', (r) => mock.handle(r));
  });

  test('the history: results, interim, replaced, codes, the PDF and the details of one certificate', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    await open(page, '/system/storage');
    const card = page.locator('recording-certificates-card');
    await expect(card.locator('[data-rc-history]')).toBeVisible({ timeout: 20000 });
    const rows = card.locator('[data-rc-row]');
    await expect(rows).toHaveCount(6);
    await expect(card.locator('[data-rc-row="a000000000000002"] [data-rc-pct]')).toHaveText(`${PCT}%`);
    await expect(card.locator('[data-rc-row="a000000000000002"]')).toHaveAttribute('data-rc-tone', 'stale');
    await expect(card.locator('[data-rc-row="a000000000000001"]')).toHaveAttribute('data-rc-tone', 'recorded');
    await expect(card.locator('[data-rc-row="a000000000000001"] [data-rc-interim]')).toHaveAttribute('label', 'ביניים');
    await expect(card.locator('[data-rc-row="a000000000000003"] [data-rc-replaced]')).toHaveAttribute('label', 'יש תעודה חדשה יותר');
    await expect(card.locator('[data-rc-row="a000000000000003"] [data-rc-notchecked]')).toHaveText('5 ימים לא נבדקו');
    await expect(card.locator('[data-rc-row="a000000000000002"] [data-rc-gaps]')).toHaveText(`${TOT.gaps} חורים`);
    // PROOF-FIX-2641: "no gaps" is said only when every night was checked for gaps within the day
    const weak = (id: string) => card.locator(`[data-rc-row="${id}"] [data-rc-weak]`);
    await expect(card.locator('[data-rc-row="a000000000000001"] [data-rc-gaps]')).toHaveText('בלי חורים');
    await expect(weak('a000000000000001')).toHaveCount(0);
    await expect(weak('a000000000000002')).toHaveText(`ב־${TOT.events_days} ימי מצלמה לא נבדקו חורים בתוך היום`);
    await expect(card.locator('[data-rc-row="a000000000000003"] [data-rc-gaps]')).toHaveCount(0);
    await expect(weak('a000000000000003')).toHaveText(`ב־${TOT.events_days} ימי מצלמה לא נבדקו חורים בתוך היום`);
    await expect(weak('a000000000000004')).toHaveText('בחלק מהימים לא נבדקו חורים בתוך היום');
    // a month that was only partly checked is neither green nor an alarm, and its share says "fully checked" (review of PROOF-FIX-2641, 1)
    const part = card.locator(`[data-rc-row="${PARTLY_ID}"]`);
    await expect(part).toHaveAttribute('data-rc-tone', 'neutral');
    await expect(part.locator('[data-rc-pct]')).toHaveText(`${PARTLY_PCT}%`);
    await expect(part).toContainText(`${PARTLY_TOT.ok_days} מתוך ${PARTLY_TOT.camera_days} ימי מצלמה נבדקו במלואם והיו תקינים`);
    await expect(part.locator('[data-rc-gaps]')).toHaveCount(0);
    await expect(weak(PARTLY_ID)).toHaveText(`ב־${PARTLY_TOT.weaker_days} ימי מצלמה לא נבדקו חורים בתוך היום`);
    // the label and the code never part at a line end (one box), the code an LTR isolate
    expect(await card.locator('[data-rc-row="a000000000000002"] [data-rc-code]').evaluate((e) => e.parentElement!.getClientRects().length)).toBe(1);
    await expect(card.locator('[data-rc-row="a000000000000002"] [data-rc-code]')).toHaveText('7K3M-Q9XP-2D4F-8HJT');
    const text = await deepText(card);
    expect(text).toContain('נובמבר 2026');
    expect(text).toContain('אוטומטית');
    expect(text).toContain('ידנית · מנהל');
    expect(text).not.toMatch(/Home Assistant|SWRC1|undefined|NaN|null/);
    // the certificate that failed the integrity check: a "not valid" badge, a dash for the share, no gaps, no PDF button
    const bad = card.locator('[data-rc-row="a000000000000005"]');
    await expect(bad).toHaveAttribute('data-rc-tone', 'invalid');
    await expect(bad.locator('[data-rc-invalid]')).toHaveAttribute('label', 'לא תקינה');
    await expect(bad.locator('[data-rc-pct]')).toHaveText('—');
    await expect(bad.locator('[data-rc-gaps]')).toHaveCount(0);
    await expect(bad.locator('[data-rc-pdf]')).toHaveCount(0);
    await shot(page, card, `card-${info.project.name}`, phone);

    const [download] = await Promise.all([page.waitForEvent('download'), card.locator('[data-rc-row="a000000000000002"] [data-rc-pdf]').click()]);
    expect(download.suggestedFilename()).toBe('recording-certificate-2026-11-7k3m-he.pdf');

    await card.locator('[data-rc-row="a000000000000002"] [data-rc-details]').click();
    const dlg = card.locator('[data-rc-detail]');
    await expect(dlg.locator('[role="dialog"]')).toBeVisible(); // the dialog box lives in the top layer: the host itself has no box
    await expect(dlg.locator('[data-rc-sig]')).toHaveAttribute('data-rc-sig', 'valid');
    await expect(dlg.locator('[data-rc-detail-code]')).toHaveText('7K3M-Q9XP-2D4F-8HJT');
    expect(await dlg.locator('[data-rc-detail-code]').evaluate((e) => e.parentElement!.getClientRects().length)).toBe(1);
    await expect(dlg.locator('[data-rc-sig]')).toContainText('1a2b3c4d5e6f7a8b');
    await expect(dlg.locator('[data-rc-excluded]')).toHaveText('הוחרגו מהבדיקה: מצלמת בדיקה');
    await expect(dlg.locator('[data-rc-weak-note]')).toHaveText(`ב־${TOT.events_days} ימי מצלמה לא נבדקו חורים בתוך היום`);
    const cams = dlg.locator('[data-rc-camera]');
    const toPage = (n: number) =>
      dlg.locator('[data-rc-cam-pager]').evaluate((el, pg) => el.dispatchEvent(new CustomEvent('page-change', { detail: { page: pg }, bubbles: true, composed: true })), n);
    // the owner's rule: never a scroll inside the dialog - its body is as tall as its content
    const fits = () => dlg.evaluate((d) => { const b = d.shadowRoot!.querySelector('.body') as HTMLElement; return b.scrollHeight - b.clientHeight; });
    // problems first: c2 (five days below the target), c0 (four gaps), c5, c3, c1, then the fine ones (c4 the first of them by name)
    if (!phone) {
      await expect(cams).toHaveCount(3); // a page of three cameras
      await expect(cams.nth(0)).toHaveAttribute('data-rc-camera', 'c2');
      await dlg.locator('[data-rc-gaps-toggle="c0"]').click();
      const gl = dlg.locator('[data-rc-camera="c0"] [data-rc-gaplist]');
      await expect(gl).toContainText('03.11 09:00');
      await expect(gl).toContainText('3 שע׳ 15 דק׳');
      await expect(gl).toContainText('25.11 01:10'); // four gaps: one page of the list (six per page on a laptop)
      await expect(dlg.locator('[data-rc-gap-pager]')).toHaveCount(0);
      await expect.poll(fits).toBeLessThanOrEqual(1);
      // gate 2640r1: the page size is measured, not fixed. A 1440x900 laptop keeps three cameras with c0's list of four gaps open; a lower
      // window (the 1024x768 tablet) has no room for that, so the camera at the end of the page leaves it in one step - c0, whose list is
      // open, stays - and the later pages keep the measured size (they grow back when the dialog opens again or the window grows)
      const per = await cams.count();
      if (info.project.name === 'desktop') expect(per, 'three cameras and an open list of four gaps fit 900 pixels').toBe(3);
      expect(per).toBeGreaterThanOrEqual(1);
      expect(per).toBeLessThanOrEqual(3);
      await expect(dlg.locator('[data-rc-camera="c0"] [data-rc-gaplist]')).toBeVisible();
      await dialogShot(page, `details-${info.project.name}`, phone);
      const total = NAMES.length;
      const c4Page = Math.floor(5 / per) + 1; // c4 is the sixth: c2, c0, c5, c3, c1 have problems, then the fine ones by name
      await toPage(c4Page);
      await expect(cams).toHaveCount(Math.min(per, total - (c4Page - 1) * per));
      await expect(dlg.locator('[data-rc-camera="c4"] [data-rc-strip]')).toHaveAttribute('data-rc-strip', '-'.repeat(16) + 'O'.repeat(14));
      await expect(dlg.locator('[data-rc-camera="c4"] .sq')).toHaveCount(30);
      await expect(dlg.locator('[data-rc-camera="c4"]')).toContainText('נוספה ב־17.11.2026');
      expect(await fits()).toBeLessThanOrEqual(1);
      const last = Math.ceil(total / per);
      await toPage(last); // every camera is on a page: the last one holds the rest
      await expect(cams).toHaveCount(total - (last - 1) * per);
      expect(await fits()).toBeLessThanOrEqual(1);
      return;
    }
    // the phone: one camera per page, three gaps per page of its list, the sheet never scrolls
    await expect(cams).toHaveCount(1);
    await expect(cams.nth(0)).toHaveAttribute('data-rc-camera', 'c2');
    expect(await fits()).toBeLessThanOrEqual(1);
    await dialogShot(page, `details-first-${info.project.name}`, phone);
    await toPage(2);
    await expect(cams).toHaveCount(1);
    await expect(cams.nth(0)).toHaveAttribute('data-rc-camera', 'c0');
    await dlg.locator('[data-rc-gaps-toggle="c0"]').click();
    const gl = dlg.locator('[data-rc-camera="c0"] [data-rc-gaplist]');
    await expect(gl).toContainText('03.11 09:00');
    await expect(gl).toContainText('3 שע׳ 15 דק׳');
    await expect(gl).not.toContainText('25.11 01:10'); // the fourth gap is on the list's second page
    const gp = dlg.locator('[data-rc-gap-pager]');
    await expect(gp).toHaveCount(1);
    expect(await fits()).toBeLessThanOrEqual(1);
    await dialogShot(page, `details-${info.project.name}`, phone);
    await gp.evaluate((el) => el.dispatchEvent(new CustomEvent('page-change', { detail: { page: 2 }, bubbles: true, composed: true })));
    await expect(gl).toContainText('25.11 01:10');
    await expect(gl).not.toContainText('03.11 09:00');
    await expect(cams.nth(0)).toHaveAttribute('data-rc-camera', 'c0'); // the gap pager does not turn the camera page
    expect(await fits()).toBeLessThanOrEqual(1);
    await toPage(6);
    await expect(dlg.locator('[data-rc-camera="c4"] [data-rc-strip]')).toHaveAttribute('data-rc-strip', '-'.repeat(16) + 'O'.repeat(14));
    await expect(dlg.locator('[data-rc-camera="c4"]')).toContainText('נוספה ב־17.11.2026');
    await toPage(9);
    await expect(cams).toHaveCount(1);
    expect(await fits()).toBeLessThanOrEqual(1);
  });

  test('a certificate that failed the integrity check, and one with a camera taken out of the check during the month', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    await open(page, '/system/storage');
    const card = page.locator('recording-certificates-card');
    await expect(card.locator('[data-rc-history]')).toBeVisible({ timeout: 20000 });
    await card.locator('[data-rc-row="a000000000000005"] [data-rc-details]').click();
    const dlg = card.locator('[data-rc-detail]');
    await expect(dlg.locator('[role="dialog"]')).toBeVisible();
    await expect(dlg.locator('[data-rc-sig]')).toHaveAttribute('data-rc-sig', 'invalid');
    await expect(dlg.locator('[data-rc-invalid-note]')).toContainText('לא עברה את בדיקת השלמות');
    await expect(dlg.locator('[data-rc-camera]')).toHaveCount(0);
    await expect(dlg.locator('[data-rc-pdf-he], [data-rc-pdf]')).toHaveCount(0);
    expect(await deepText(dlg)).not.toMatch(/%|undefined|NaN|null/);
    await dialogShot(page, `details-invalid-${info.project.name}`, phone);
    await dlg.locator('[data-rc-close]').click();
    await expect(card.locator('[data-rc-detail]')).toHaveCount(0);

    await card.locator(`[data-rc-row="${LEFT_ID}"] [data-rc-details]`).click();
    await expect(dlg.locator('[data-rc-left]')).toHaveText('הוצאו מהבדיקה במהלך החודש: שער צפוני. הן נספרות עד הלילה האחרון שנבדק.');
    await settle(page);
    const fits = () => dlg.evaluate((d) => { const b = d.shadowRoot!.querySelector('.body') as HTMLElement; return b.scrollHeight - b.clientHeight; });
    expect(await fits()).toBeLessThanOrEqual(1);
    await dialogShot(page, `details-left-${info.project.name}`, phone);
    // the gate camera is the last by name among the fine ones: its note says it was excluded, and until when
    const last = phone ? 9 : 3;
    await dlg.locator('[data-rc-cam-pager]').evaluate((el, pg) => el.dispatchEvent(new CustomEvent('page-change', { detail: { page: pg }, bubbles: true, composed: true })), last);
    await expect(dlg.locator('[data-rc-camera="c8"]')).toContainText('הוחרגה מהבדיקה · עד 20.11.2026');
  });

  test('PROOF-FIX-2641: the details of a partly checked month - a mark of its own, a neutral share, no "no gaps"', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    await open(page, '/system/storage');
    const card = page.locator('recording-certificates-card');
    await expect(card.locator('[data-rc-history]')).toBeVisible({ timeout: 20000 });
    await card.locator(`[data-rc-row="${PARTLY_ID}"] [data-rc-details]`).click();
    const dlg = card.locator('[data-rc-detail]');
    await expect(dlg.locator('[role="dialog"]')).toBeVisible();
    await settle(page);
    const kpis = dlg.locator('[data-rc-kpis]');
    await expect(kpis.locator('.kpi').first()).toHaveAttribute('data-tone', 'neutral');
    await expect(kpis).toContainText('נבדקו במלואם ותקינים');
    await expect(kpis).toContainText('חורים שנמצאו');
    await expect(dlg.locator('.legend')).toContainText('נבדק חלקית');
    // the cameras that were partly checked come first; their strip has the mark, and "no gaps" is not said about them
    const first = dlg.locator('[data-rc-camera]').first();
    await expect(first.locator('[data-rc-strip]')).toHaveAttribute('data-rc-strip', 'W'.repeat(30));
    await expect(first.locator('[data-rc-nogaps]')).toHaveText('לא היה יום שלם בלי הקלטה');
    // the mark is told from "fine" and from "unknown" by its colour, not only by its tip
    const colour = (m: string) => dlg.locator(`.legend .sq[data-m="${m}"]`).evaluate((e) => getComputedStyle(e).backgroundColor);
    const seen = [await colour('W'), await colour('O'), await colour('U'), await colour('G')];
    expect(new Set(seen).size).toBe(4);
    expect(await dlg.evaluate((d) => { const b = d.shadowRoot!.querySelector('.body') as HTMLElement; return b.scrollHeight - b.clientHeight; })).toBeLessThanOrEqual(1);
    await dialogShot(page, `details-partly-${info.project.name}`, phone);
  });

  test('the details never scroll: a low desktop window takes fewer cameras per page; a phone URL bar does not reset the page', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    const size = page.viewportSize()!;
    await open(page, '/system/storage');
    const card = page.locator('recording-certificates-card');
    await expect(card.locator('[data-rc-history]')).toBeVisible({ timeout: 20000 });
    await card.locator('[data-rc-row="a000000000000002"] [data-rc-details]').click();
    const dlg = card.locator('[data-rc-detail]');
    await expect(dlg.locator('[role="dialog"]')).toBeVisible();
    await settle(page);
    const cams = dlg.locator('[data-rc-camera]');
    const fits = () => dlg.evaluate((d) => { const b = d.shadowRoot!.querySelector('.body') as HTMLElement; return b.scrollHeight - b.clientHeight; });
    const toPage = (n: number) =>
      dlg.locator('[data-rc-cam-pager]').evaluate((el, pg) => el.dispatchEvent(new CustomEvent('page-change', { detail: { page: pg }, bubbles: true, composed: true })), n);
    if (!phone) {
      await page.setViewportSize({ width: size.width, height: 640 });
      await expect.poll(fits).toBeLessThanOrEqual(1);
      expect(await cams.count()).toBeGreaterThanOrEqual(1);
      expect(await cams.count()).toBeLessThan(3);
      await expect(cams.nth(0)).toHaveAttribute('data-rc-camera', 'c2'); // the first camera of the page stays on it
      await dialogShot(page, `details-low-${info.project.name}`, phone);
      await page.setViewportSize(size); // taller again: three cameras per page
      await expect(cams).toHaveCount(3);
      expect(await fits()).toBeLessThanOrEqual(1);
      return;
    }
    await toPage(4);
    const at = await cams.nth(0).getAttribute('data-rc-camera');
    await page.setViewportSize({ width: size.width, height: size.height - 56 }); // the URL bar shows
    await expect.poll(fits).toBeLessThanOrEqual(1);
    await expect(cams.nth(0)).toHaveAttribute('data-rc-camera', at!); // the reader stays on the same camera
    await page.setViewportSize(size); // and hides again
    await expect(cams.nth(0)).toHaveAttribute('data-rc-camera', at!);
    expect(await fits()).toBeLessThanOrEqual(1);
  });

  test('issue now, then verify: a genuine code, a changed QR text, an unknown file', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    await open(page, '/system/storage');
    const card = page.locator('recording-certificates-card');
    await expect(card.locator('[data-rc-history]')).toBeVisible({ timeout: 20000 });
    await expect(card.locator('select[data-rc-month] option')).toHaveCount(3);
    await card.locator('select[data-rc-month]').selectOption('2026-11'); // rows carry data-rc-month too
    await card.locator('[data-rc-issue-btn]').click();
    await expect(card.locator('[data-rc-msg]')).toHaveText('התעודה הונפקה');
    expect(mock.issued).toEqual(['2026-11']);
    await expect(card.locator('[data-rc-detail] [role="dialog"]')).toBeVisible();
    await card.locator('[data-rc-detail] [data-rc-close]').click();
    await expect(card.locator('[data-rc-detail]')).toHaveCount(0);

    await card.locator('[data-rc-verify]').click();
    const v = card.locator('[data-rc-verify-dialog]');
    await expect(v.locator('[role="dialog"]')).toBeVisible();
    await expect(v.locator('[data-rc-check]')).toHaveAttribute('disabled', ''); // no code typed yet
    await v.locator('[data-rc-code-input]').fill('7k3m q9xp 2d4f 8hjt');
    await v.locator('[data-rc-check]').click();
    await expect(v.locator('[data-rc-answer]')).toHaveAttribute('data-rc-answer', 'vOk');
    await expect(v.locator('[data-rc-answer]')).toContainText('תעודה אמיתית');
    await expect(v.locator('[data-rc-answer]')).toContainText('נובמבר 2026 · מגדל הדוגמה');
    await dialogShot(page, `verify-ok-${info.project.name}`, phone);

    await v.locator('[data-rc-mode]').getByText('תוכן קוד QR').click();
    await v.locator('[data-rc-qr-input]').fill(QR.replace('|240|', '|256|'));
    await v.locator('[data-rc-check]').click();
    await expect(v.locator('[data-rc-answer]')).toHaveAttribute('data-rc-answer', 'vChanged');
    await expect(v.locator('[data-rc-answer]')).toContainText('הנתונים שונו אחרי ההנפקה');
    await dialogShot(page, `verify-changed-${info.project.name}`, phone);

    await v.locator('[data-rc-mode]').getByText('קובץ PDF').click();
    await v.locator('[data-rc-file-input]').setInputFiles({ name: 'copy.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\n% a copy saved again\n%%EOF\n') });
    await v.locator('[data-rc-check]').click();
    await expect(v.locator('[data-rc-answer]')).toHaveAttribute('data-rc-answer', 'vFileUnknown');
    expect(mock.files).toBe(1);
    expect(mock.verifies).toEqual([{ code: '7k3m q9xp 2d4f 8hjt' }, { qr: QR.replace('|240|', '|256|') }]);
  });

  test('English: the card and the details read in English, the PDF asked in English', async ({ page }, info) => {
    const phone = info.project.name === 'mobile';
    mock.en = true;
    await open(page, '/system/storage', 'en');
    const card = page.locator('recording-certificates-card');
    await expect(card.locator('[data-rc-history]')).toBeVisible({ timeout: 20000 });
    const text = await deepText(card);
    expect(text).toContain('Monthly recording certificates');
    expect(text).toContain('November 2026');
    expect(text).toContain('Interim');
    expect(text).not.toMatch(/[֐-׿]{3,} [֐-׿]{3,} [֐-׿]{3,}/); // no Hebrew sentence (names may be Hebrew)
    await shot(page, card, `card-en-${info.project.name}`, phone);
    const [download] = await Promise.all([page.waitForEvent('download'), card.locator('[data-rc-row="a000000000000002"] [data-rc-pdf]').click()]);
    expect(download.suggestedFilename()).toBe('recording-certificate-2026-11-7k3m-en.pdf');
    await card.locator('[data-rc-row="a000000000000002"] [data-rc-details]').click();
    const dlg = card.locator('[data-rc-detail]');
    await expect(dlg).toContainText('Signature valid');
    await expect(dlg.locator('[data-rc-camera]')).toHaveCount(phone ? 1 : 3);
    await settle(page);
    // longer English words: still no scroll inside the dialog, and "Code" stays with its code
    expect(await dlg.evaluate((d) => { const b = d.shadowRoot!.querySelector('.body') as HTMLElement; return b.scrollHeight - b.clientHeight; })).toBeLessThanOrEqual(1);
    expect(await dlg.locator('[data-rc-detail-code]').evaluate((e) => e.parentElement!.getClientRects().length)).toBe(1);
    await dialogShot(page, `details-en-${info.project.name}`, phone);
  });

  test('the settings card: automatic on the 1st and the site name', async ({ page }, info) => {
    await open(page, '/system/diagnostics?tab=health');
    const card = page.locator('recording-proof-settings');
    await expect(card.locator('[data-rps-cert]')).toBeVisible({ timeout: 20000 });
    await card.locator('[data-rps-cert-site]').fill('מגדל הדוגמה');
    await card.locator('[data-rps-cert-auto]').click();
    await shot(page, card.locator('[data-rps-cert]'), `settings-${info.project.name}`, info.project.name === 'mobile');
    await card.locator('[data-rps-save]').click();
    await expect(card.locator('[data-rps-msg]')).toHaveText('נשמר');
    expect(mock.puts).toEqual([{ cert_site_name: 'מגדל הדוגמה', cert_auto: false }]);
  });
});
