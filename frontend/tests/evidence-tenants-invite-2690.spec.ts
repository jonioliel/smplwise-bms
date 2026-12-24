import { test, expect, type Page, type Route } from '@playwright/test';
import { buildSync } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { named } from './helpers/unit-types';

// TENANTS-LINK-2690: the residents' app link (CR-TENANTS-2690 8.1, 10.3, 13 "App link"), every project (desktop 1440x900, tablet
// 1024x768, phone 390x844), against a mocked API: the bar key and its dialog (the link, its QR code, copying, the printable sheet with
// the same code, the app state counts, the release with version / size / SHA-256 or why it is not offered, replacing the link), the
// send by building / floor / apartment with the three-group preview and the second confirmation, a list that changed meanwhile, the
// card's own key, the committee without keys, and the download page itself in a real browser (Android: the download and the honest
// steps; iPhone: on to the residents' page in the browser). Invented data only; the site is `res.example.test`.

// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const LINK2 = 'ZyXwVuTsRqPoNmLkJiHgFeDcBa987654';
const SHA = '3f'.repeat(32);
const SITE = 'https://res.example.test';
const HERE = path.dirname(fileURLToPath(import.meta.url));

interface Opts { notice?: string; canManage?: boolean; release?: boolean; address?: boolean; staleOnce?: boolean; canReplace?: boolean; pageReady?: boolean }
interface Calls { previews: Record<string, unknown>[]; sends: Record<string, unknown>[]; replaces: number }

const unit = (id: string, floor: string, label: string, cards: number) =>
  ({ id, floor_id: floor, label, kind: 'apartment', entrance: '', sort_order: 0, cards, state: cards ? 'occupied' : 'empty', revision: 1 });
const FLOORS = [3, 2, 1].map((lv) => ({ id: `f${lv}`, name: `קומה ${lv}`, level: lv, units: [unit(`u${lv}-1`, `f${lv}`, String(lv * 2 - 1), 2), unit(`u${lv}-2`, `f${lv}`, String(lv * 2), 1)] }));

const person = (i: number) => ({ card_id: `p${i}`, name: i === 0 ? 'אלכסנדרה-מרגריטה בן־שושן־וייסנברג' : `דייר ${i + 1}`, unit: String((i % 6) + 1) });

function card(id: string, unitId: string, name: string, state: 'none' | 'link_sent' | 'paired') {
  return {
    id, unit_id: unitId, name, role: 'tenant', phone_masked: '••••••10', wa_consent: 'yes', lives_from: null, lives_until: null, lang: 'he', revision: 3,
    app: { state, link_sent_at: state === 'link_sent' ? '2026-12-10T08:00:00Z' : null, devices: state === 'paired' ? 1 : 0 },
  };
}
const detail = (c: ReturnType<typeof card>) => ({
  ...c, building_id: 'b1', floor_id: `f${c.unit_id[1]}`, phone_confirmed: false, wa_consent_via: 'management', marketing_consent: 'unknown',
  link_sent_count: c.app.state === 'link_sent' ? 1 : 0, created_at: '2026-12-01T08:00:00Z', updated_at: '2026-12-01T08:00:00Z',
});

function linkView(o: Opts, value = LINK) {
  return {
    building_id: 'b1', building: { id: 'b1', name: 'מגדל הים' }, url: o.address === false ? null : `${SITE}/home/d#${value}`, address_ready: o.address !== false, gate_on: true,
    page_ready: o.pageReady !== false, can_replace: o.canReplace !== false, privacy_notice_url: o.notice ?? '',
    counts: { cards: 14, paired: 5, sent_not_paired: 3, not_sent: 6 },
    release: o.release === false ? { available: false, problem: 'debug_signed' } : { available: true, version_code: 3, version_name: '1.0.2', size: 15 * 1024 * 1024, sha256: SHA, problem: null },
    poster: { code: value === LINK ? 'KMR-TWX' : 'PRD-NEW', since: '2026-12-01T08:00:00Z', last_made_at: null, stale: false },  // TENANTS-LOBBY-QR-2750
  };
}

// TENANTS-LOBBY-QR-2750: the printable sheet is the lobby poster now (the print key asks the server for it)
function posterModel(o: Opts, value = LINK) {
  const v = linkView(o, value);
  const t = { title: 'הצטרפו לדף הדיירים של הבניין', lead: 'סורקים את הקוד בטלפון.', how: 'איך מצטרפים', steps: ['סורקים.', 'מתקינים.', 'נכנסים.'],
    note: 'אף אחד לא יבקש את הקוד.', foot: `קוד הכרזה ${v.poster.code} · 19.12.2026`, privacy: 'הודעת פרטיות:' };
  const e = { title: "Join the building's residents' page", lead: 'Scan the code.', how: 'How to join', steps: ['Scan.', 'Install.', 'Sign in.'],
    note: 'Nobody will ask for the code.', foot: `Poster code ${v.poster.code} · 19.12.2026`, privacy: 'Privacy notice:' };
  return { building: v.building, url: v.url, site: 'res.example.test', code: v.poster.code, since: v.poster.since, made_at: '2026-12-19T10:00:00Z',
    day: '19.12.2026', privacy_notice_url: v.privacy_notice_url, he: t, en: e };
}

function preview(body: Record<string, unknown>, o: Opts, round: number) {
  const one = typeof body.card_id === 'string';
  const gets = one ? [person(1)] : Array.from({ length: 7 + round }, (_, i) => person(i));
  const again = one ? [] : [person(20), person(21)];
  return {
    building_id: 'b1', gets, again,
    cannot: one ? [] : [{ reason: 'no_consent', n: 2, people: [person(30), person(31)] }, { reason: 'no_phone', n: 1, people: [person(32)] }],
    paired: one ? 0 : 5, recipients: gets.length + again.length, whatsapp: { count: gets.length + again.length, mapped: true, minutes: gets.length + again.length },
    blockers: o.address === false ? ['no_address'] : [], plan: `plan${round}`.padEnd(32, 'x'),
  };
}

async function install(page: Page, o: Opts = {}): Promise<Calls> {
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.manage', 'notices.view'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const calls: Calls = { previews: [], sends: [], replaces: 0 };
  let value = LINK;
  let round = 0;
  let stale = o.staleOnce ?? false;
  const manage = o.canManage ?? true;
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    if (p === 'tenants/summary') {
      return json(route, { kind: 'residential', can: { view: true, manage, structure: true, phones: true, file: false, file_export: false, reveal: false, messages_send: false,
        messages_urgent: false, receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: !manage, configure: manage },
        buildings: [{ id: 'b1', name: 'מגדל הים', site_id: 's1', site_name: 'האתר', kind: 'residential', floors: 3, units: 6, cards: 14, committee: !manage, can_manage: manage, sees_phones: true }] });
    }
    if (p === 'tenants/buildings/b1/structure') return json(route, { building_id: 'b1', revision: 'r1', floors: FLOORS });
    if (p === 'tenants/buildings/b1/residents') {
      return json(route, { building_id: 'b1', limits: { phones_per_unit: 4, devices_per_phone: 2 }, sees_phones: true, can_manage: manage, committee: !manage,
        counts: { units: 6, cards: 14, app: 5, wa: 6, none: 3, link_sent: 3, former: 0 }, floors: FLOORS.map((f) => ({ id: f.id, cards: f.units.reduce((n, u) => n + u.cards, 0) })),
        units: FLOORS.flatMap((f) => f.units).map((u) => ({ id: u.id, reach: 'wa', cards: u.cards, phones: u.cards, former: 0 })) });
    }
    const uc = /^tenants\/units\/([^/]+)\/cards$/.exec(p);
    if (uc) {
      const un = FLOORS.flatMap((f) => f.units).find((x) => x.id === uc[1]);
      return json(route, { unit: un, cards: [card(`c-${uc[1]}-0`, uc[1], 'דנה כהן', 'none'), card(`c-${uc[1]}-1`, uc[1], 'משה לוי', 'link_sent')].slice(0, un?.cards ?? 0) });
    }
    const one = /^tenants\/cards\/(c-(u\d-\d)-(\d))$/.exec(p);
    if (one && m === 'GET') return json(route, { card: detail(card(one[1], one[2], one[3] === '0' ? 'דנה כהן' : 'משה לוי', one[3] === '0' ? 'none' : 'link_sent')) });
    if (p === 'tenants/buildings/b1/link' && m === 'GET') return manage ? json(route, linkView(o, value)) : json(route, { code: 'forbidden', user_message: 'אין הרשאה' }, 403);
    if (p === 'tenants/buildings/b1/link/replace' && m === 'POST') {
      calls.replaces += 1;
      value = LINK2;
      return json(route, linkView(o, value));
    }
    if (p === 'tenants/buildings/b1/link/poster' && m === 'GET') return json(route, posterModel(o, value));
    if (p === 'tenants/link/send/preview' && m === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      calls.previews.push(body);
      return json(route, preview(body, o, round));
    }
    if (p === 'tenants/link/send' && m === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      calls.sends.push(body);
      if (stale) {
        stale = false;
        round += 1;
        return json(route, { code: 'plan_changed', user_message: 'רשימת הנמענים השתנתה' }, 409);
      }
      const pv = preview(body, o, round);
      return json(route, { batch_id: 'batch1', queued: pv.recipients });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const scr = (page: Page) => page.locator('sw-app tenants-residents');
const key = (page: Page) => scr(page).locator('tenants-invite-key');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 900;

async function open(page: Page, o: Opts = {}) {
  const calls = await install(page, o);
  await gotoApp(page, '/?design=a&skin=classic&scheme=light#/tenants/residents');
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  return calls;
}

/** The dialog fits the screen: nothing in it, nor the page, scrolls. */
async function dialogFits(page: Page) {
  const r = await key(page).evaluate((host) => {
    const dlg = host.shadowRoot!.querySelector('sw-dialog')!;
    const panel = dlg.shadowRoot!.querySelector('.body') as HTMLElement | null;
    return { body: panel ? panel.scrollHeight - panel.clientHeight : 0, docW: document.documentElement.scrollWidth - innerWidth };
  });
  expect(r.body, 'the dialog does not scroll').toBeLessThanOrEqual(1);
  expect(r.docW, 'no sideways scroll').toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page, 'the invite dialog');
}

test.describe('TENANTS-LINK-2690 the residents app link', () => {
  test('the bar key: the link, its QR code, the counts, the release with version, size and SHA-256; copy; replace ends the old link', async ({ page }, info) => {
    const calls = await open(page);
    const k = key(page);
    await k.locator('[data-invite-open]').click();
    const d = k.locator('[data-invite-dialog]');
    await expect(d.locator('[data-invite-url]')).toHaveText(`${SITE}/home/d#${LINK}`);
    await expect(d.locator('[data-invite-qr] path')).toHaveAttribute('d', /^M/);
    await expect(d.locator('[data-invite-counts] .fact')).toHaveCount(4);
    await expect(d.locator('[data-invite-release="available"]')).toContainText('1.0.2');
    await expect(d.locator('[data-invite-release="available"]')).toContainText('15.0');
    await expect(d.locator('[data-invite-release] .sha')).toContainText('3f3f3f3f 3f3f3f3f');
    await dialogFits(page);
    await page.screenshot({ path: info.outputPath('invite-dialog.png') });
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined);
    await d.locator('[data-invite-copy]').click();
    await d.locator('[data-invite-replace]').click();
    const dlg = page.locator('sw-confirm-dialog');
    await dlg.locator('[data-confirm-cancel]').click();
    expect(calls.replaces).toBe(0);
    await d.locator('[data-invite-replace]').click();
    await dlg.locator('[data-confirm-ok]').click();
    await expect(d.locator('[data-invite-url]')).toHaveText(`${SITE}/home/d#${LINK2}`);
    await expect(d.locator('[data-invite-done]')).toBeVisible();
    expect(calls.replaces).toBe(1);
  });

  test('without the configure permission there is no replace key; without the residents\' page the dialog says the link is not sent yet', async ({ page }) => {
    await open(page, { canReplace: false, pageReady: false });
    const k = key(page);
    await k.locator('[data-invite-open]').click();
    const d = k.locator('[data-invite-dialog]');
    await expect(d.locator('[data-invite-url]')).toBeVisible();
    await expect(d.locator('[data-invite-copy]')).toBeVisible();
    await expect(d.locator('[data-invite-replace]')).toHaveCount(0);
    await expect(d.locator('[data-invite-no-page]')).toBeVisible();
    await dialogFits(page);
  });

  test('send to a floor: the preview in three groups, the paired count, a second confirmation, then the send carries the plan', async ({ page }, info) => {
    const calls = await open(page);
    const k = key(page);
    await k.locator('[data-invite-open]').click();
    const d = k.locator('[data-invite-dialog]');
    await d.locator('[data-invite-tabs]').getByText('שליחה לדיירים').click();
    await d.locator('[data-invite-scope]').getByText('קומה').click();
    await d.locator('[data-invite-floor] [data-dropdown-chip]').click();
    await d.locator('[data-invite-floor] [role="option"][data-id="f2"]').click();
    await d.locator('[data-invite-check]').click();
    await expect(d.locator('[data-group="gets"] h4')).toContainText('7');
    await expect(d.locator('[data-group="again"] h4')).toContainText('2');
    await expect(d.locator('[data-group="cannot"] h4')).toContainText('3');
    await expect(d.locator('[data-group="cannot"] [data-reason]').first()).toHaveAttribute('data-reason', 'no_phone');
    await expect(d.locator('[data-paired]')).toContainText('5');
    await expect(d.locator('[data-group="gets"] li')).toHaveCount(isPhone(page) ? 3 : 5); // paged inside the dialog
    expect(calls.previews.at(-1)).toEqual({ building_id: 'b1', floor_ids: ['f2'], again: true });
    await dialogFits(page);
    await page.screenshot({ path: info.outputPath('invite-preview.png') });
    await d.locator('[data-invite-send]').click();
    const dlg = page.locator('sw-confirm-dialog');
    await expect(dlg.locator('[data-confirm-text]')).toContainText('9');
    await dlg.locator('[data-confirm-ok]').click();
    await expect(d.locator('[data-invite-done]')).toContainText('9');
    expect(calls.sends).toEqual([{ building_id: 'b1', floor_ids: ['f2'], again: true, plan: 'plan0'.padEnd(32, 'x') }]);
  });

  test('a list that changed meanwhile is not sent: the updated preview is shown to check again', async ({ page }) => {
    const calls = await open(page, { staleOnce: true });
    const k = key(page);
    await k.locator('[data-invite-open]').click();
    const d = k.locator('[data-invite-dialog]');
    await d.locator('[data-invite-tabs]').getByText('שליחה לדיירים').click();
    await d.locator('[data-invite-check]').click();
    await d.locator('[data-invite-send]').click();
    await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
    await expect(d.locator('[data-invite-error]')).toBeVisible();
    await expect(d.locator('[data-group="gets"] h4')).toContainText('8');
    expect(calls.sends).toHaveLength(1);
    expect(calls.previews).toHaveLength(2);
  });

  test('without a public address or a valid package: the dialog says so and nothing can be sent', async ({ page }) => {
    await open(page, { address: false, release: false });
    const k = key(page);
    await k.locator('[data-invite-open]').click();
    const d = k.locator('[data-invite-dialog]');
    await expect(d.locator('[data-invite-no-address]')).toBeVisible();
    await expect(d.locator('[data-invite-url]')).toHaveCount(0);
    await expect(d.locator('[data-invite-release="debug_signed"]')).toContainText('מפתח פיתוח');
    await d.locator('[data-invite-tabs]').getByText('שליחה לדיירים').click();
    await d.locator('[data-invite-check]').click();
    await expect(d.locator('[data-blocker="no_address"]')).toBeVisible();
    await expect(d.locator('[data-invite-send]')).toBeDisabled();
  });

  test('the printable sheet carries the building name and the same link as a QR code', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { (window as unknown as { print: () => void }).print = () => undefined; });
    const k = key(page);
    await k.locator('[data-invite-open]').click();
    await k.locator('[data-invite-print]').click();
    const sheet = page.locator('body > [data-invite-sheet]');
    await expect(sheet.locator('h1')).toHaveText('מגדל הים');
    await expect(sheet.locator('svg path')).toHaveAttribute('d', /^M/);
    const d = await sheet.locator('svg path').getAttribute('d');
    const shown = await k.locator('[data-invite-qr] path').getAttribute('d');
    expect(d).toBe(shown);
    await expect(sheet).not.toContainText(LINK);
    expect(await page.evaluate(() => document.documentElement.classList.contains('tl-printing'))).toBe(true);
  });

  test('the printable sheet shows the privacy notice link when one is set, and nothing when none is (TENANTS-PRIVACY-NOTICE-LINK-2730)', async ({ page }) => {
    await open(page, { notice: 'https://notice.example.test/privacy' });
    await page.evaluate(() => { (window as unknown as { print: () => void }).print = () => undefined; });
    const k = key(page);
    await k.locator('[data-invite-open]').click();
    await k.locator('[data-invite-print]').click();
    const sheet = page.locator('body > [data-invite-sheet]');
    await expect(sheet.locator('[data-invite-sheet-notice]')).toContainText('https://notice.example.test/privacy');
    await expect(sheet.locator('[data-invite-sheet-notice]')).toContainText('הודעת פרטיות');
    await expect(sheet.locator('a')).toHaveCount(0);
  });

  test('the printable sheet has no privacy line when no link is set', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { (window as unknown as { print: () => void }).print = () => undefined; });
    const k = key(page);
    await k.locator('[data-invite-open]').click();
    await k.locator('[data-invite-print]').click();
    await expect(page.locator('body > [data-invite-sheet] [data-invite-sheet-notice]')).toHaveCount(0);
    await expect(page.locator('body > [data-invite-sheet]')).toHaveCount(1);
  });

  test('the card key sends to one card after its preview (one person: no second confirmation)', async ({ page }) => {
    const calls = await open(page);
    if (isPhone(page)) await scr(page).locator('sw-segmented.steps').getByText('היחידה').click();
    const c = scr(page).locator('tenants-resident-card tenants-invite-card');
    await expect(c.locator('[data-invite-card="send"]')).toBeVisible();
    await c.locator('[data-invite-card]').click();
    const d = c.locator('[data-invite-card-dialog]');
    await expect(d.locator('[data-group="gets"] h4')).toContainText('1');
    await d.locator('[data-invite-send]').click();
    await expect(d.locator('[data-invite-done]')).toBeVisible();
    expect(calls.previews.at(-1)).toEqual({ card_id: 'c-u3-1-0', again: true });
    expect(calls.sends.at(-1)).toEqual({ card_id: 'c-u3-1-0', again: true, plan: 'plan0'.padEnd(32, 'x') });
  });

  test('a committee holder (no manage) sees no link key and no card key', async ({ page }) => {
    await open(page, { canManage: false });
    if (isPhone(page)) await scr(page).locator('sw-segmented.steps').getByText('היחידה').click();
    await expect(scr(page).locator('tenants-resident-card')).toBeVisible();
    await expect(key(page)).toHaveCount(0);
    await expect(scr(page).locator('tenants-resident-card tenants-invite-card')).toHaveCount(0);
  });
});

// ------------------------------------------------------------------------------------------------ the download page, in a real browser

const bundle = (() => {
  let code = '';
  return () => {
    if (!code) {
      const entry = path.join(HERE, '..', 'src', 'resident', 'download-page.ts');
      const door = path.join(HERE, '..', 'src', 'resident', 'api.ts');  // RELEASE-2690-TRAIN: every request through the page's public door
      const out = buildSync({ stdin: { contents: `import { mountDownloadPage } from ${JSON.stringify(entry.split(path.sep).join('/'))};\n`
        + `import { publicFetch } from ${JSON.stringify(door.split(path.sep).join('/'))};\n`
        + 'mountDownloadPage(document.getElementById("app"), { location, navigator, request: publicFetch((u, i) => fetch(u, i)), root: document.documentElement });',
        resolveDir: path.join(HERE, '..'), loader: 'ts' }, bundle: true, write: false, format: 'esm', target: 'es2020' });
      code = out.outputFiles[0].text;
    }
    return code;
  };
})();

interface PageCalls { headers: Record<string, string | undefined>[]; urls: string[]; files: string[]; cookies: { path: string; cookie: string | undefined }[] }

async function servePage(page: Page, release: boolean | number[] = true, file: number[] = []): Promise<PageCalls> {
  const statuses = Array.isArray(release) ? [...release] : [];  // the release offer's answers in turn (then the offer)
  const probes = [...file];  // the file address's answers to HEAD in turn (then 200)
  const calls: PageCalls = { headers: [], urls: [], files: [], cookies: [] };
  await page.route(`${SITE}/**`, async (route) => {
    const u = new URL(route.request().url());
    calls.urls.push(u.pathname + u.search);
    calls.cookies.push({ path: u.pathname, cookie: (await route.request().allHeaders())['cookie'] });
    if (u.pathname === '/home/d') {
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><div id="app"></div><script type="module" src="/home/d.js"></script></body></html>' });
    }
    if (u.pathname === '/home/d.js') return route.fulfill({ status: 200, contentType: 'text/javascript', body: bundle() });
    calls.headers.push({ path: u.pathname, link: route.request().headers()['x-gate-building'] });
    if (u.pathname === '/home/api/building') return json(route, { building: 'מגדל הים', organization: 'ניהול דוגמה', lang: 'he' });
    if (u.pathname === '/home/app/file/Tk_abc-123') {
      const method = route.request().method();
      calls.files.push(method);
      const status = method === 'HEAD' ? probes.shift() ?? 200 : 200;
      return route.fulfill({ status, headers: status === 429 ? { 'retry-after': '20' } : { 'cache-control': 'no-store' }, contentType: 'application/vnd.android.package-archive', body: method === 'HEAD' ? '' : 'apk' });
    }
    if (u.pathname === '/home/api/app/release') {
      const status = statuses.shift();
      if (status) return route.fulfill({ status, contentType: 'application/json', headers: { 'retry-after': '20' }, body: JSON.stringify({ code: status === 429 ? 'rate_limited' : 'busy', retry_after_s: 20 }) });
      return json(route, release ? { available: true, version_code: 3, version_name: '1.0.2', size: 15 * 1024 * 1024, sha256: SHA, filename: 'SmplWiseResident-1.0.2.apk', file: '/home/app/file/Tk_abc-123' } : { available: false });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  return calls;
}

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

test.describe('TENANTS-LINK-2690 the download page', () => {
  test('Android: the download of the gate offer, version and SHA-256, the honest one-time steps, "open the app"', async ({ browser }, info) => {
    const ctx = await browser.newContext({ userAgent: ANDROID, viewport: { width: 390, height: 844 }, locale: 'he-IL' });
    const page = await ctx.newPage();
    const calls = await servePage(page);
    await page.goto(`${SITE}/home/d#${LINK}`);
    const m = page.locator('main[data-download-page="android"]');
    await expect(m.locator('[data-building]')).toHaveText('מגדל הים');
    const dl = m.locator('[data-download]');
    await expect(dl).toHaveAttribute('href', '/home/app/file/Tk_abc-123');
    await expect(dl).toHaveAttribute('download', 'SmplWiseResident-1.0.2.apk');
    await expect(m.locator('[data-version]')).toContainText('1.0.2');
    await expect(m.locator('[data-sha]')).toHaveText(SHA);
    await expect(m.locator('[data-steps] li')).toHaveCount(3);
    await expect(m.locator('[data-steps]')).toContainText('Play Protect');
    await expect(m.locator('[data-open-app]')).toHaveAttribute('href', /^intent:\/\/open#Intent;scheme=smplwise-resident;package=com\.smplwise\.resident;/);
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');
    // the link never left in a path or a query - only in the header
    expect(calls.urls.every((x) => !x.includes(LINK))).toBe(true);
    expect(calls.headers.map((h) => h.link)).toEqual([LINK, LINK]);
    await page.screenshot({ path: info.outputPath('download-android.png'), fullPage: true });
    await ctx.close();
  });

  test('iPhone: the building and one key on to the residents page in the browser (no package offered or asked for)', async ({ browser }, info) => {
    const ctx = await browser.newContext({ userAgent: IPHONE, viewport: { width: 390, height: 844 }, locale: 'en-US' });
    const page = await ctx.newPage();
    const calls = await servePage(page);
    await page.goto(`${SITE}/home/d#${LINK}`);
    const m = page.locator('main[data-download-page="ios"]');
    await expect(m.locator('[data-continue]')).toHaveAttribute('href', `/home/#${LINK}`);
    await expect(m).toContainText('Add to Home Screen');
    await expect(m.locator('[data-download]')).toHaveCount(0);
    expect(calls.urls.some((x) => x.includes('/api/app/release'))).toBe(false);
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('ltr');
    await page.screenshot({ path: info.outputPath('download-iphone.png'), fullPage: true });
    await ctx.close();
  });

  test('Android without a valid package: the browser instead; a broken link asks for a new one', async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: ANDROID, viewport: { width: 390, height: 844 }, locale: 'he-IL' });
    const page = await ctx.newPage();
    await servePage(page, false);
    await page.goto(`${SITE}/home/d#${LINK}`);
    const m = page.locator('main[data-download-page="android"]');
    await expect(m.locator('[data-no-app]')).toBeVisible();
    await expect(m.locator('[data-continue]')).toHaveAttribute('href', `/home/#${LINK}`);
    const page2 = await ctx.newPage();
    await servePage(page2);
    await page2.goto(`${SITE}/home/d#short`);
    await expect(page2.locator('main [data-bad-link]')).toBeVisible();
    await ctx.close();
  });

  test('Android, RELEASE-2690-TRAIN: the press asks the file first - a "slow down" reads as try again in a moment, not a failed download', async ({ browser }) => {
    for (const [locale, words] of [['he-IL', 'נסו שוב בעוד רגע'], ['en-US', 'Try again in a moment']] as const) {
      const ctx = await browser.newContext({ userAgent: ANDROID, viewport: { width: 390, height: 844 }, locale });
      const page = await ctx.newPage();
      // the page's own second click is the one that follows the address: count it and keep the test from downloading anything
      await page.addInitScript(() => {
        (window as unknown as { followed: number }).followed = 0;
        document.addEventListener('click', (e) => {
          if (!e.isTrusted && (e.target as Element | null)?.closest?.('[data-download]')) {
            (window as unknown as { followed: number }).followed += 1;
            e.preventDefault();
          }
        }, true);
      });
      const calls = await servePage(page, true, [429]);
      await page.goto(`${SITE}/home/d#${LINK}`);
      const m = page.locator('main[data-download-page="android"]');
      const dl = m.locator('[data-download]');
      await expect(m.locator('[data-slow-down]')).toBeHidden();
      await dl.click();
      await expect(m.locator('[data-slow-down]')).toContainText(words);
      expect(calls.files).toEqual(['HEAD']);
      expect(await page.evaluate(() => (window as unknown as { followed: number }).followed)).toBe(0); // asked, never followed
      await dl.click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { followed: number }).followed)).toBe(1);
      await expect(m.locator('[data-slow-down]')).toBeHidden();
      expect(calls.files).toEqual(['HEAD', 'HEAD']);
      await ctx.close();
    }
  });

  test('RELEASE-2690-TRAIN: the download page sends no cookie of the site - not even from a browser that holds one (the public door)', async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: ANDROID, viewport: { width: 390, height: 844 }, locale: 'he-IL' });
    await ctx.addCookies([{ name: 'sw_probe', value: 'paired-browser', url: SITE }]);
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      document.addEventListener('click', (e) => {
        if (!e.isTrusted && (e.target as Element | null)?.closest?.('[data-download]')) e.preventDefault();  // no real download
      }, true);
    });
    const calls = await servePage(page);
    await page.goto(`${SITE}/home/d#${LINK}`);
    const m = page.locator('main[data-download-page="android"]');
    await m.locator('[data-download]').click();  // the HEAD probe
    await expect.poll(() => calls.files).toEqual(['HEAD']);
    // the control: the browser does send the cookie with the page itself; every request of the page goes without it
    expect(calls.cookies.find((c) => c.path === '/home/d')?.cookie).toContain('sw_probe=paired-browser');
    const asked = calls.cookies.filter((c) => c.path.startsWith('/home/api/') || c.path.startsWith('/home/app/'));
    expect([...new Set(asked.map((c) => c.path))].sort()).toEqual(['/home/api/app/release', '/home/api/building', '/home/app/file/Tk_abc-123']);  // (a fresh offer may follow the press)
    expect(asked.filter((c) => c.cookie !== undefined)).toEqual([]);
    await ctx.close();
  });

  test('Android, the gate says "slow down": try again in a moment (never "no app"); the retry gets the offer', async ({ browser }) => {
    for (const [locale, words] of [['he-IL', 'נסו שוב בעוד רגע'], ['en-US', 'Try again in a moment']] as const) {
      const ctx = await browser.newContext({ userAgent: ANDROID, viewport: { width: 390, height: 844 }, locale });
      const page = await ctx.newPage();
      const calls = await servePage(page, [429]);
      await page.goto(`${SITE}/home/d#${LINK}`);
      const m = page.locator('main[data-download-page="android"]');
      await expect(m.locator('[data-slow-down]')).toContainText(words);
      await expect(m.locator('[data-no-app]')).toHaveCount(0);
      await expect(m.locator('[data-download]')).toHaveCount(0);
      await m.locator('[data-retry]').click();
      await expect(m.locator('[data-download]')).toHaveAttribute('href', '/home/app/file/Tk_abc-123');
      expect(calls.urls.filter((x) => x.includes('/api/app/release'))).toHaveLength(2);
      await ctx.close();
    }
    const ctx = await browser.newContext({ userAgent: ANDROID, viewport: { width: 390, height: 844 }, locale: 'he-IL' });
    const page = await ctx.newPage();
    await servePage(page, [503]);
    await page.goto(`${SITE}/home/d#${LINK}`);
    await expect(page.locator('main [data-slow-down]')).toBeVisible();
    await expect(page.locator('main [data-no-app]')).toHaveCount(0);
    await ctx.close();
  });
});
