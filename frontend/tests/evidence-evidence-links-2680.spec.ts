import { test, expect, type Page, type Route } from '@playwright/test';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock } from './generator-mocks';
import { settle } from './helpers/settle';

// EVIDENCE-LINK-2680 stage 3 evidence (fake data only, against the wire contract of routers/evidence_links.py and
// services/tickets/public_evidence.py):
//   - the sender's card in the investigation file: loading, error, off (one quiet line + hand delivery), not reachable, empty, links,
//     the new-link dialog (paged items, a recording that is not preserved), the answer (address and code apart), the log, withdraw;
//   - the administrator's page הגדרות › אבטחה › מסירת תיק בקישור: loading, error, ready (missing parts listed), the off warning;
//   - the recipient's page `#e.<token>` from the BUILT public bundle (smplwise_vms/www-public): the code, a wrong code, blocked, the open
//     package, a download that matches (receipt true) and one that does not (no file saved, receipt false), unavailable;
// Hebrew RTL and English LTR; desktop 1440x900, tablet 1024x768, phone 390x844; the control screens never scroll the page.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-evidence-links-2680.spec.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/evidence/EVIDENCE-LINK-2680');
const BUNDLE = process.env.SW_PUBLIC_BUNDLE || path.resolve(HERE, '../../smplwise_vms/www-public'); // a scratch build may be pointed at
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const err = (route: Route, status: number, code: string, msg = code) => json(route, { code, user_message: msg, retryable: false, correlation_id: 'mock', details: {} }, status);
const T = (hAgo: number) => new Date(Date.now() - hAgo * 3600_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
const SHA = 'ab'.repeat(32);
const PERMS = ['cases.read', 'cases.manage', 'cases.share', 'video.export', 'video.playback', 'system.configure'];

const item = (id: string, kind: string, preservation: string, over: Record<string, unknown> = {}) => ({
  id, case_id: 'c1', kind, camera_id: kind === 'note' ? null : 'cam1', camera_name: kind === 'note' ? null : 'שער ראשי', event_id: null, export_job_id: null,
  from_at: T(30), to_at: kind === 'clip' ? T(29.9) : null, note: kind === 'note' ? 'הערה פנימית לצוות' : '', added_by_username: 'dana', created_at: T(30),
  preservation, export: null, event: null, file_url: null, file_sha256: preservation === 'preserved' ? SHA : null, ...over,
});
const ITEMS = [
  item('i1', 'clip', 'preserved'), item('i2', 'snapshot', 'preserved'), item('i3', 'clip', 'nvr_only'), item('i4', 'note', 'none'),
  item('i5', 'clip', 'preserved', { camera_name: 'חניון תת-קרקעי, כניסה מזרחית' }), item('i6', 'snapshot', 'preserved'), item('i7', 'clip', 'preserving'),
];
const CASE = { id: 'c1', title: 'פריצה לחניון 14/12', description: 'רכב נפרץ בקומה ‎-2‎.', status: 'open', owner_username: 'dana', tags: [], revision: 3, created_at: T(40), updated_at: T(2),
  created_by_username: 'dana', counts: { items: ITEMS.length, preserved: 4 }, items: ITEMS, hidden_items: 0, can_manage: true, checked: true };

const link = (id: string, state: string, over: Record<string, unknown> = {}) => ({
  id, state, recipient: 'חוקר, תחנת הצפון', title: 'פריצה לחניון 14/12', message: 'מצורף החומר שביקשת', created_at: T(3), created_by: 'דנה',
  expires_at: T(-69), ended_at: null, ended_reason: null, ended_by: null, files: 3, bytes: 18_400_000, sha256: SHA, key_id: 'k-7f3a', max_downloads: 3, downloads: 0,
  code: { state: 'active', issued_at: T(3), wrong: 0, wrong_max: 5 }, device: null, ...over,
});
const LINKS = [
  link('l1', 'opened', { device: { name: 'רס"ל כהן', device: 'Chrome · Windows', at: T(1), open: true } }),
  link('l2', 'waiting', { recipient: 'חברת הביטוח', created_at: T(5) }),
  link('l3', 'ended', { recipient: 'עו"ד לוי', ended_at: T(20), ended_reason: 'manual', created_at: T(26) }),
  link('l4', 'expired', { recipient: 'משטרה', ended_at: T(50), ended_reason: 'expired', created_at: T(122) }),
  link('l5', 'blocked', { recipient: 'Insurance Ltd.', created_at: T(8), code: { state: 'blocked', issued_at: T(8), wrong: 5, wrong_max: 5 } }),
];
const RANGES = { hours: [24, 72, 168], downloads: { min: 1, max: 10, default: 3 }, max_mb: { min: 50, max: 2000, default: 500 } };
const listOf = (o: { enabled?: boolean; missing?: string[]; links?: unknown[]; share?: boolean } = {}) => ({
  enabled: o.enabled ?? true, can_share: o.share ?? true, missing: o.missing ?? [], defaults: { hours: 72, downloads: 3, max_mb: 500 }, ranges: RANGES, links: o.links ?? LINKS,
});

interface Opts { en?: boolean; list?: ReturnType<typeof listOf> | 'fail' | 'slow'; settings?: 'fail' | 'slow' | 'missing' | 'ready' }

async function install(page: Page, o: Opts = {}) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  await page.addInitScript((en) => {
    if (en) localStorage.setItem('sw.ui.lang', 'en');
    else localStorage.removeItem('sw.ui.lang');
  }, !!o.en);
  await installGeneratorMock(page, { perms: PERMS, count: 0 });
  if (o.en) await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'nav.order': [], 'ui.lang': 'en' }, stored: [], updated_at: null }));
  let list = o.list ?? listOf();
  await page.route(/\/api\/v1\/(cases|evidence-links|cameras)(\/|\?|$)/, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    let body: unknown = null;
    try {
      body = req.postDataJSON();
    } catch {
      body = null;
    }
    calls.push({ method: req.method(), path: p, body });
    if (p === 'cameras') return json(route, { cameras: [] });
    if (p === 'cases/c1') return json(route, CASE);
    if (p === 'cases/c1/bundles') return json(route, { bundles: [] });
    if (p === 'cases/c1/links' && req.method() === 'GET') {
      if (list === 'fail') return err(route, 500, 'internal', 'שגיאת שרת');
      if (list === 'slow') return new Promise(() => undefined); // stays loading
      return json(route, list);
    }
    if (p === 'cases/c1/links' && req.method() === 'POST') {
      const made = link('l9', 'waiting', { recipient: (body as { recipient: string }).recipient, title: (body as { title: string }).title, created_at: T(0) });
      if (typeof list === 'object') list = { ...list, links: [made, ...list.links] };
      return json(route, { link: made, url: 'https://t.example.test/support/#e.AbCdEfGhIjKlMnOpQrStUvWxYz012345', code: '48159263' }, 201);
    }
    if (p === 'cases/c1/links/l1') {
      return json(route, { link: LINKS[0], files: [
        { file: 0, kind: 'package', name: 'evidence-20261215-0910.zip', camera: null, from_at: null, to_at: null, bytes: 18_400_000, sha256: SHA, downloads: 1 },
        { file: 1, kind: 'clip', name: '01-clip-20261214-221500.mp4', camera: 'שער ראשי', from_at: T(30), to_at: T(29.9), bytes: 17_000_000, sha256: SHA, downloads: 1 },
        { file: 2, kind: 'snapshot', name: '02-picture-20261214-221510.jpg', camera: 'שער ראשי', from_at: T(30), to_at: null, bytes: 1_400_000, sha256: SHA, downloads: 0 },
      ], events: [
        { id: 1, at: T(3), kind: 'created', file: null, device: null, name: 'דנה', detail: null },
        { id: 2, at: T(2), kind: 'opened', file: null, device: 'Chrome · Windows', name: null, detail: null },
        { id: 3, at: T(1.9), kind: 'code_wrong', file: null, device: 'Chrome · Windows', name: null, detail: '1' },
        { id: 4, at: T(1.8), kind: 'unlocked', file: null, device: 'Chrome · Windows', name: 'רס"ל כהן', detail: null },
        { id: 5, at: T(1.5), kind: 'download', file: 'evidence-20261215-0910.zip', device: 'Chrome · Windows', name: null, detail: null },
        { id: 6, at: T(1.4), kind: 'match_reported', file: 'evidence-20261215-0910.zip', device: 'Chrome · Windows', name: null, detail: null },
        { id: 7, at: T(1.2), kind: 'refused', file: null, device: 'other', name: null, detail: 'used' },
      ] });
    }
    if (/^cases\/c1\/links\/l\d\/withdraw$/.test(p)) return json(route, { changed: true, link: link('l1', 'ended', { ended_reason: 'manual', ended_at: T(0) }) });
    if (/^cases\/c1\/links\/l\d\/code$/.test(p)) return json(route, { link: LINKS[0], url: 'https://t.example.test/support/#e.AbCdEfGhIjKlMnOpQrStUvWxYz012345', code: '70214485' });
    if (p === 'evidence-links/settings') {
      if (o.settings === 'fail') return err(route, 500, 'internal', 'שגיאת שרת');
      if (o.settings === 'slow') return new Promise(() => undefined);
      const values = { enabled: req.method() === 'PUT' ? !!(body as { enabled?: boolean })?.enabled : o.settings === 'ready', hours: 72, downloads: 3, max_mb: 500 };
      return json(route, { values, ranges: RANGES, missing: o.settings === 'missing' ? ['option', 'address'] : [], open: 2 });
    }
    return err(route, 404, 'not_found', 'לא נמצא');
  });
  return calls;
}

async function noPageScroll(page: Page) {
  const s = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(s.w, 'no sideways scroll').toBeLessThanOrEqual(s.cw + 1);
}

const card = (page: Page) => page.locator('evidence-links-card');
const shot = async (page: Page, name: string, project: string) => {
  fs.mkdirSync(OUT, { recursive: true });
  await settle(page);
  await page.screenshot({ path: path.join(OUT, `${name}-${project}.png`) });
};

async function openCase(page: Page) {
  await page.goto('/?design=a#/investigate/cases/c1');
  await page.waitForSelector('sw-app');
}

test.describe('the sender\'s card', () => {
  test('ready in Hebrew: open links first, at most four, "show all" inline, no page scroll', async ({ page }, info) => {
    await install(page);
    await openCase(page);
    await expect(card(page).locator('[data-evidence-card]')).toBeVisible({ timeout: 20000 });
    await expect(card(page).locator('[data-evidence-link]')).toHaveCount(4);
    await expect(card(page).locator('[data-evidence-link]').first()).toHaveAttribute('data-state', 'opened');
    await expect(card(page).locator('[data-evidence-link][data-state="blocked"]')).toHaveCount(1);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await card(page).locator('[data-evidence-card]').scrollIntoViewIfNeeded();
    await shot(page, 'card-ready-he', info.project.name);
    await card(page).locator('[data-evidence-all]').click();
    await expect(card(page).locator('[data-evidence-link]')).toHaveCount(5);
    await noPageScroll(page);
  });

  test('English LTR: the same card with English words', async ({ page }, info) => {
    await install(page, { en: true });
    await openCase(page);
    await expect(card(page).locator('[data-evidence-card]')).toBeVisible({ timeout: 20000 });
    await expect(card(page).locator('[data-evidence-new]')).toContainText('New link');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await card(page).locator('[data-evidence-card]').scrollIntoViewIfNeeded();
    await shot(page, 'card-ready-en', info.project.name);
    await noPageScroll(page);
  });

  test('loading, error with retry, off (one quiet line + hand delivery), not reachable, empty, hidden without cases.share', async ({ page }, info) => {
    await install(page, { list: 'slow' });
    await openCase(page);
    await expect(card(page).locator('[data-evidence-loading]')).toBeVisible({ timeout: 20000 });
    await page.unrouteAll({ behavior: 'ignoreErrors' });

    await install(page, { list: 'fail' });
    await openCase(page);
    await page.reload();
    await expect(card(page).locator('[data-evidence-error]')).toBeVisible({ timeout: 20000 });
    await page.unrouteAll({ behavior: 'ignoreErrors' });

    await install(page, { list: listOf({ enabled: false, links: [] }) });
    await page.reload();
    await expect(card(page).locator('[data-evidence-quiet="off"]')).toBeVisible({ timeout: 20000 });
    await expect(card(page).locator('[data-evidence-hand]')).toBeVisible();
    await expect(card(page).locator('[data-evidence-new]')).toHaveCount(0);
    await card(page).locator('[data-evidence-card]').scrollIntoViewIfNeeded();
    await shot(page, 'card-off-he', info.project.name);
    await page.unrouteAll({ behavior: 'ignoreErrors' });

    await install(page, { list: listOf({ missing: ['listener', 'address'], links: [] }) });
    await page.reload();
    await expect(card(page).locator('[data-evidence-quiet="unreachable"]')).toBeVisible({ timeout: 20000 });
    await page.unrouteAll({ behavior: 'ignoreErrors' });

    await install(page, { list: listOf({ links: [] }) });
    await page.reload();
    await expect(card(page).locator('[data-evidence-none]')).toBeVisible({ timeout: 20000 });
    await page.unrouteAll({ behavior: 'ignoreErrors' });

    await install(page, { list: listOf({ share: false }) });
    await page.reload();
    await expect(page.locator('investigate-case-detail')).toBeVisible({ timeout: 20000 });
    await expect(card(page).locator('[data-evidence-card]')).toHaveCount(0);
  });

  test('a new link: paged items, an unpreserved recording cannot be ticked, the answer shows the address and the code apart', async ({ page }, info) => {
    const calls = await install(page);
    await openCase(page);
    await card(page).locator('[data-evidence-new]').click();
    const dlg = card(page).locator('[data-evidence-new-dialog]');
    await expect(dlg.locator('[data-evidence-picks]')).toBeVisible(); // the dialog host has no box of its own (fixed content)
    await expect(dlg.locator('[data-evidence-pick]')).toHaveCount(6); // six per page
    await expect(dlg.locator('[data-evidence-pager]')).toBeVisible();
    await expect(dlg.locator('[data-evidence-pick="i3"] [role="checkbox"]')).toBeDisabled(); // the shared check box
    await expect(dlg.locator('[data-evidence-pick="i3"] [data-evidence-preserve]')).toBeVisible();
    await expect(dlg.locator('[data-evidence-pick="i4"] [role="checkbox"]')).not.toBeChecked(); // a note is never ticked at the start
    await expect(dlg.locator('[data-evidence-pick="i1"] [role="checkbox"]')).toBeChecked();
    await expect(dlg.locator('[data-evidence-create] button')).toBeDisabled(); // no recipient yet (the inner native button carries it)
    await dlg.locator('[data-evidence-recipient]').fill('חוקר, תחנת הצפון');
    await dlg.locator('[data-evidence-hours] [data-hours="24"]').click();
    await shot(page, 'card-new-he', info.project.name);
    await dlg.locator('[data-evidence-create]').click();
    const ans = card(page).locator('[data-evidence-answer="link"]');
    await expect(ans.locator('[data-evidence-url-block]')).toBeVisible();
    await expect(ans.locator('[data-evidence-url]')).toHaveText(/#e\./);
    await expect(ans.locator('[data-evidence-code-value]')).toHaveText('4815 9263');
    await expect(ans.locator('[data-evidence-url]')).not.toContainText('4815');
    await shot(page, 'card-answer-he', info.project.name);
    const sent = calls.find((c) => c.method === 'POST' && c.path === 'cases/c1/links')?.body as Record<string, unknown>;
    expect(sent).toMatchObject({ recipient: 'חוקר, תחנת הצפון', hours: 24, downloads: 3 });
    expect(sent.items).toEqual(['i1', 'i2', 'i5', 'i6']);
    await ans.locator('[data-evidence-done]').click();
    await expect(ans).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('48159263'); // forgotten with the dialog
  });

  test('the log of a link, a new code and the withdrawal ask first', async ({ page }, info) => {
    const calls = await install(page);
    await openCase(page);
    await card(page).locator('[data-evidence-link="l1"] [data-evidence-log]').click();
    const log = card(page).locator('[data-evidence-log-dialog]');
    await expect(log.locator('[data-evidence-files]')).toBeVisible();
    await expect(log.locator('[data-evidence-file]')).toHaveCount(3);
    await expect(log.locator('[data-evidence-event]')).toHaveCount(7);
    await expect(log.locator('[data-evidence-event="match_reported"]')).toContainText('דף הנמען דיווח'); // the page's report, not a check by the site
    await expect(log.locator('[data-evidence-event="refused"]')).toContainText('דפדפן אחר'); // an unknown browser is one fixed word
    await expect(log.locator('[data-evidence-device]')).toContainText('Chrome');
    await shot(page, 'card-log-he', info.project.name);
    await log.locator('[data-evidence-log-withdraw]').click();
    await expect(page.locator('sw-confirm-dialog')).toHaveCount(1);
    await page.keyboard.press('Escape');
    expect(calls.some((c) => c.path.endsWith('/withdraw'))).toBe(false);
  });
});

test.describe('the administrator\'s page', () => {
  test('loading, error, missing parts listed, ready; the off switch warns about open links', async ({ page }, info) => {
    await install(page, { settings: 'slow' });
    await page.goto('/?design=a#/system/security/evidence-links');
    await expect(page.locator('evidence-links-settings sw-state-panel[state="loading"]')).toBeVisible({ timeout: 20000 });
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { settings: 'fail' });
    await page.reload();
    await expect(page.locator('evidence-links-settings sw-state-panel[state="error"]')).toBeVisible({ timeout: 20000 });
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { settings: 'missing' });
    await page.reload();
    const form = page.locator('evidence-links-settings [data-evidence-settings]');
    await expect(form).toBeVisible({ timeout: 20000 });
    await expect(form.locator('[data-evidence-missing] li')).toHaveCount(2);
    await shot(page, 'settings-missing-he', info.project.name);
    await noPageScroll(page);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { settings: 'ready' });
    await page.reload();
    await expect(form.locator('[data-evidence-ready="true"]')).toBeVisible({ timeout: 20000 });
    await form.locator('sw-toggle[data-setting="enabled"]').click();
    await expect(form.locator('[data-evidence-off-warn]')).toBeVisible();
    await shot(page, 'settings-off-warn-he', info.project.name);
  });

  test('English LTR', async ({ page }, info) => {
    await install(page, { en: true, settings: 'ready' });
    await page.goto('/?design=a#/system/security/evidence-links');
    await expect(page.locator('evidence-links-settings [data-evidence-settings]')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('evidence-links-settings')).toContainText('Hand over a file by link');
    await shot(page, 'settings-ready-en', info.project.name);
    await noPageScroll(page);
  });
});

// ---------------------------------------------------------------- the recipient's page (the built public bundle)

const ORIGIN = 'https://t-demo.arx.example.test';
const TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const SESSION = 'S'.repeat(43);
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; media-src blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const CLIP = Buffer.from(Array.from({ length: 10_000 }, (_, i) => (i * 7) & 0xff));
const CLIP_SHA = createHash('sha256').update(CLIP).digest('hex');
const PKG = Buffer.from(Array.from({ length: 6_000 }, (_, i) => (i * 13) & 0xff));
const PKG_SHA = createHash('sha256').update(PKG).digest('hex');
const PART = 4_096;

interface Pub { code: 'code' | 'used' | 'blocked'; wrongLeft: number; tamper?: boolean; calls: { path: string; body: unknown; session?: string }[]; gone?: boolean }

async function servePublic(page: Page, s: Pub) {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    let body: unknown = null;
    try {
      body = req.postDataJSON();
    } catch {
      body = null;
    }
    s.calls.push({ path: p, body, session: req.headers()['x-ticket-session'] });
    if (p.startsWith('/t/assets/')) {
      const file = path.join(BUNDLE, 'assets', path.basename(p));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
      const type = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': type }, body: fs.readFileSync(file) });
    }
    if (p === '/t/') return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(BUNDLE, 'index.html')) });
    const out = (status: number, data: unknown) => route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(data) });
    if (s.gone || req.headers()['x-ticket-token'] !== TOKEN) return out(404, { code: 'link_unavailable' });
    const inside = req.headers()['x-ticket-session'] === SESSION;
    const brand = { organization: 'מגדלי הים', logo: null, theme: 'light' };
    const files = [
      { file: 0, kind: 'package', name: 'evidence-20261215-0910.zip', media_type: 'application/zip', camera: null, from_at: null, to_at: null, size: PKG.length, sha256: PKG_SHA, left: 3 },
      { file: 1, kind: 'clip', name: '01-clip-20261214-221500.mp4', media_type: 'video/mp4', camera: 'שער ראשי', from_at: T(30), to_at: T(29.9), size: CLIP.length, sha256: CLIP_SHA, left: 3 },
      { file: 2, kind: 'notes', name: 'notes.txt', media_type: 'text/plain', camera: null, from_at: null, to_at: null, size: 120, sha256: 'cd'.repeat(32), left: 0 },
    ];
    if (p === '/t/api/evidence') {
      return out(200, inside ? { state: 'open', title: 'פריצה לחניון 14/12', message: 'מצורף החומר שביקשת.\nבברכה, דנה', name: 'רס"ל כהן', created_at: T(3), expires_at: T(-69),
        zone: 'Asia/Jerusalem', sha256: PKG_SHA, key_id: 'k-7f3a', files, ...brand } : { state: s.code, ...brand });
    }
    if (p === '/t/api/evidence/open') {
      const b = body as { code: string; name: string };
      if (s.code !== 'code') return out(409, { code: `evidence_code_${s.code}` });
      if (b.code !== '48159263') {
        s.wrongLeft -= 1;
        if (s.wrongLeft <= 0) {
          s.code = 'blocked';
          return out(409, { code: 'evidence_code_blocked' });
        }
        return out(403, { code: 'evidence_code_wrong', attempts_left: s.wrongLeft });
      }
      return out(200, { session: SESSION });
    }
    if (!inside) return out(403, { code: 'evidence_session' });
    if (p === '/t/api/evidence/start') {
      const f = files[(body as { file: number }).file];
      const size = f.file === 0 ? PKG.length : CLIP.length;
      return out(200, { transfer: 'f'.repeat(32), position: f.file, name: f.name, media_type: f.media_type, size, sha256: f.sha256, part_bytes: PART, parts: Math.ceil(size / PART), left: f.left - 1 });
    }
    if (p === '/t/api/evidence/part') {
      const n = (body as { part: number }).part;
      const last = s.calls.filter((c) => c.path === '/t/api/evidence/start').at(-1)?.body as { file: number };
      const src = last.file === 0 ? PKG : CLIP;
      const slice = Buffer.from(src.subarray(n * PART, (n + 1) * PART));
      if (s.tamper && n === 0) slice[0] ^= 0xff;
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'application/octet-stream' }, body: slice });
    }
    if (p === '/t/api/evidence/receipt') return out(200, { recorded: true });
    if (p === '/t/api/evidence/leave') return out(200, { left: true });
    return out(404, { code: 'link_unavailable' });
  });
}

async function openPublic(page: Page, s: Pub, lang: 'he' | 'en' = 'he') {
  test.skip(!fs.existsSync(path.join(BUNDLE, 'index.html')), 'build the public bundle first (npm run build:public:addon)');
  await servePublic(page, s);
  await page.goto('about:blank'); // the same path with another fragment is not a navigation: start from a blank page
  await page.addInitScript((l) => { try { sessionStorage.setItem('arx.t.lang', l); } catch { /* ignore */ } }, lang);
  await page.goto(`${ORIGIN}/t/#e.${TOKEN}`);
}

test.describe('the recipient\'s page', () => {
  test('the code screen, a wrong code, the open package, a matching download (receipt true), finish', async ({ page }, info) => {
    const s: Pub = { code: 'code', wrongLeft: 5, calls: [] };
    await openPublic(page, s);
    await expect(page.locator('[data-evidence-closed="code"]')).toBeVisible({ timeout: 20000 });
    expect(await page.evaluate(() => location.hash)).toBe(''); // the token left the address bar
    await shot(page, 'public-code-he', info.project.name);
    await page.locator('[data-evidence-code]').fill('1111 2222');
    await page.locator('[data-evidence-name]').fill('רס"ל כהן');
    await page.locator('[data-evidence-open]').click();
    await expect(page.locator('[data-evidence-message="wrong"]')).toContainText('4');
    await page.locator('[data-evidence-code]').fill('4815 9263');
    await page.locator('[data-evidence-open]').click();
    await expect(page.locator('[data-evidence-open-view]')).toBeVisible();
    await expect(page.locator('[data-evidence-file]')).toHaveCount(3);
    await expect(page.locator('[data-evidence-file="2"] [data-evidence-download]')).toBeDisabled(); // no downloads left
    await shot(page, 'public-open-he', info.project.name);
    const dl = page.waitForEvent('download');
    await page.locator('[data-evidence-file="1"] [data-evidence-download]').click();
    const got = await dl;
    expect(got.suggestedFilename()).toBe('01-clip-20261214-221500.mp4');
    await expect(page.locator('[data-evidence-file="1"]')).toHaveAttribute('data-state', 'match');
    expect(s.calls.find((c) => c.path === '/t/api/evidence/receipt')?.body).toEqual({ transfer: 'f'.repeat(32), match: true });
    expect(s.calls.every((c) => !c.path.includes(TOKEN))).toBe(true);
    // "check a file": hashed in the page, nothing sent; the section stays open while the page is rebuilt
    const before = s.calls.length;
    await page.locator('[data-evidence-check] summary').click();
    await page.locator('[data-evidence-check-input]').setInputFiles({ name: 'saved.mp4', mimeType: 'video/mp4', buffer: CLIP });
    await expect(page.locator('[data-evidence-checked="match"]')).toBeVisible();
    await page.locator('[data-evidence-check-input]').setInputFiles({ name: 'other.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not the clip') });
    await expect(page.locator('[data-evidence-checked="none"]')).toBeVisible();
    expect(s.calls.length).toBe(before);
    await shot(page, 'public-match-he', info.project.name);
    await page.locator('[data-evidence-finish]').click();
    await expect(page.locator('[data-evidence-finished]')).toBeVisible();
  });

  test('a changed part: no file is saved and the receipt says false', async ({ page }, info) => {
    const s: Pub = { code: 'code', wrongLeft: 5, calls: [], tamper: true };
    await openPublic(page, s, 'en');
    await page.locator('[data-evidence-code]').fill('48159263');
    await page.locator('[data-evidence-name]').fill('Det. Cohen');
    await page.locator('[data-evidence-open]').click();
    await expect(page.locator('[data-evidence-open-view]')).toBeVisible({ timeout: 20000 });
    let saved = false;
    page.on('download', () => (saved = true));
    await page.locator('[data-evidence-file="0"] [data-evidence-download]').click();
    await expect(page.locator('[data-evidence-file="0"]')).toHaveAttribute('data-state', 'mismatch');
    expect(saved).toBe(false);
    expect(s.calls.find((c) => c.path === '/t/api/evidence/receipt')?.body).toEqual({ transfer: 'f'.repeat(32), match: false });
    await shot(page, 'public-mismatch-en', info.project.name);
  });

  test('blocked and used codes, and the uniform unavailable screen', async ({ page }, info) => {
    const s: Pub = { code: 'blocked', wrongLeft: 0, calls: [] };
    await openPublic(page, s, 'en');
    await expect(page.locator('[data-evidence-closed="blocked"]')).toBeVisible({ timeout: 20000 });
    await shot(page, 'public-blocked-en', info.project.name);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    const g: Pub = { code: 'code', wrongLeft: 5, calls: [], gone: true };
    await openPublic(page, g);
    await expect(page.locator('[data-evidence-closed]')).toHaveCount(0);
    await expect(page.locator('main')).toBeVisible({ timeout: 20000 });
    await shot(page, 'public-unavailable-he', info.project.name);
  });
});
