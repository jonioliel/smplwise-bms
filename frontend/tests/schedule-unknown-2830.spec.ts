import { test, expect, type Page, type Route } from '@playwright/test';
import { ScheduleDemoStore } from '../src/api/schedules-mock';
import { ApiError } from '../src/api/client';
import { appReady } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { mockP2 } from './home-v3-p2-mocks';

// SCHEDULE-CREATE-UNKNOWN-2830: a new schedule was sent and it is not known whether it was made (202 `status: unknown`, or 504 with
// `outcome: unknown`). No screen says "saved" and none closes: it says that it is not known and where to look, and the next press is a
// new request (a new client_request_id), so it can really make the schedule.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/schedule-unknown-2830.spec.ts --project=desktop --project=mobile

test.skip(process.env.SW_LIVE === '1', 'mocked spec');
const TEXT = 'לא ידוע אם התזמון נקבע. כדאי לבדוק ברשימה.';
const PERMS = ['video.live', 'devices.read', 'entity.state.read', 'schedule.view', 'schedule.manage', 'system.configure'];
type Lost = '202' | '504' | null;
interface St { lost: Lost; sent: { path: string; key: string }[]; lists: number }

const unknown = (r: Route, lost: Lost) => (lost === '202'
  ? r.fulfill({ status: 202, contentType: 'application/json', body: JSON.stringify({ status: 'unknown', op_id: 'op1', message: 'התזמון נשלח; יופיע ברשימה לאחר אישור.' }) })
  : r.fulfill({ status: 504, contentType: 'application/json', body: JSON.stringify({ code: 'scheduler_timeout', user_message: 'x', retryable: false, correlation_id: '', details: { outcome: 'unknown' } }) }));

async function open(page: Page, hash: string, lost: Lost): Promise<St> {
  const st: St = { lost, sent: [], lists: 0 };
  const s = new ScheduleDemoStore();
  await page.clock.install({ time: new Date('2026-10-05T09:00:00Z') });
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const json = (b: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (p === 'me') {
      return json({ channel: 'local', remote: null, user: { id: 'u-test', username: 'u-test', display_name: 'בודק', source: 'ingress' }, active: true,
        bindings: [{ id: 'b1', role_id: 'r', role_name: 'בדיקה', scope_type: 'installation', scope_id: '*', scope_name: 'x', effect: 'allow' }],
        permissions_installation: PERMS, permissions_any: PERMS, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', permissions_changed: false, bootstrap_state: 'done', mode: 'full' });
    }
    if (p === 'me/prefs') return json({ prefs: {}, stored: [], updated_at: null });
    if (p === 'settings') return json({ settings: { 'ui.design': 'a', 'ui.schedules_view': 'cards', 'ui.page_size.schedules': 50, 'ui.page_size.schedules_phone': 50 }, can_edit: true });
    const body = (req.method() === 'GET' ? null : req.postDataJSON()) as Record<string, never> | null;
    const made = /^schedules(\/[0-9a-f]{6}\/(copy|split)|\/trash\/[^/]+\/restore)?$/.test(p) && req.method() === 'POST';
    if (made) st.sent.push({ path: p, key: String(body!.client_request_id) });
    if (made && st.lost) return unknown(route, st.lost);
    try {
      const id = p.split('/')[1] ?? '';
      if (p === 'schedules/status') return json(await s.status());
      if (p === 'schedules/catalog') return json(await s.catalog({}));
      if (p === 'schedules/condition-candidates') return json(await s.conditionCandidates({}));
      if (p === 'schedules/preview') return json(await s.preview(body!.draft, null, 5));
      if (p === 'schedules/trash') return json(await s.trash());
      if (p === 'schedules/review') return json(await s.review());
      if (p === 'schedules/scripts') return json(await s.scripts());
      if (p === 'schedules/runs') return json(await s.runs({}));
      if (p === 'schedules' && req.method() === 'GET') { st.lists += 1; return json(await s.list({ limit: 500 })); }
      if (p === 'schedules') return json(await s.create(body!.draft, body!.enabled, true), 201);
      if (p.endsWith('/copy')) return json(await s.copy(id, body!.name), 201);
      if (/^schedules\/[0-9a-f]{6}$/.test(p) && req.method() === 'GET') return json(await s.get(id));
    } catch (e) {
      if (e instanceof ApiError) return json(e.body, e.status);
      throw e;
    }
    return json({ code: 'not_found', user_message: 'x', retryable: false, correlation_id: '', details: {} }, 404);
  });
  await page.goto(`/?design=a&sched_view=cards&page_size=50&fit=off#${hash}`);
  await appReady(page);
  return st;
}
const twoKeys = (st: St) => expect(new Set(st.sent.map((c) => c.key)).size).toBe(2);
const at = (page: Page) => page.evaluate(() => window.location.hash.split('?')[0]);

for (const lost of ['202', '504'] as const) {
  test(`the quick create stays open and says that it is not known (${lost}); the next press makes it`, async ({ page }) => {
    const st = await open(page, '/devices/schedules', lost);
    const scr = page.locator('sw-app devices-schedules');
    await expect(scr.locator('[data-sched-grid]')).toBeVisible({ timeout: 20_000 }); // the first draw of the page, on a busy machine
    await scr.locator('[data-new-schedule]').first().click();
    const dlg = scr.locator('schedule-create-dialog');
    await dlg.locator('[data-create-tab="quick"]').click();
    await dlg.locator('[data-quick-area="חצר"]').click();
    await dlg.locator('[data-quick-entity="light.yard"]').click();
    await dlg.locator('[data-quick-action="on"]').click();
    await dlg.locator('[data-quick-time="sunset"]').click();
    await dlg.locator('[data-quick-days="daily"]').click();
    const lists = st.lists;
    await dlg.locator('[data-quick-go]').click();
    await expect(dlg.locator('[data-create-note]')).toContainText(TEXT);
    await expect(dlg.locator('[data-create-error]')).toHaveCount(0);
    await expect.poll(() => st.lists).toBeGreaterThan(lists); // the list behind it is read again
    await expect(dlg.locator('[data-quick-go]')).toBeVisible();
    expect(await at(page)).toBe('#/devices/schedules');
    st.lost = null;
    await dlg.locator('[data-quick-go]').click();
    await expect.poll(() => at(page)).toMatch(/^#\/devices\/schedules\/[0-9a-f]{6}$/);
    twoKeys(st);
  });

  test(`the editor stays open and says that it is not known (${lost}); the next press makes it`, async ({ page }) => {
    const st = await open(page, '/devices/schedules/new/edit?template=ac', lost);
    const ed = page.locator('sw-app schedule-editor');
    const picker = ed.locator('schedule-entity-picker');
    await picker.locator('[data-picker-item="climate.offices"] input').check();
    await picker.locator('[data-picker-ok]').click();
    await expect(ed.locator('[data-validation-status]')).toContainText('תקין');
    await ed.locator('[data-editor-save]').click();
    await expect(ed.locator('[data-save-unsure]')).toContainText(TEXT);
    await expect(ed.locator('[data-note], [data-save-error]')).toHaveCount(0);
    expect(await at(page)).toBe('#/devices/schedules/new/edit');
    st.lost = null;
    await ed.locator('[data-editor-save]').click();
    await expect.poll(() => at(page)).toMatch(/^#\/devices\/schedules\/[0-9a-f]{6}$/);
    twoKeys(st);
  });

  test(`a copy that may not have been made is not called a copy (${lost})`, async ({ page }) => {
    const st = await open(page, '/devices/schedules/5a13f2', lost);
    const drawer = page.locator('sw-app devices-schedules schedule-drawer');
    await drawer.locator('[data-drawer-copy]').click();
    await drawer.locator('[data-copy-confirm]').click();
    await expect(drawer.locator('[data-actions-error]')).toContainText(TEXT);
    await expect(drawer.locator('[data-copy-name]')).toBeVisible();
    expect(await at(page)).toBe('#/devices/schedules/5a13f2');
    expect(st.sent).toHaveLength(1);
  });

  test(`a restore that may not have been made is not called restored (${lost})`, async ({ page }) => {
    await open(page, '/devices/schedules/trash', lost);
    const scr = page.locator('sw-app devices-schedules');
    await scr.locator('[data-trash-item] [data-restore]').first().click();
    await expect(scr.locator('[data-sched-note]')).toContainText(TEXT);
  });

  test(`the home sheet stays open and says that it is not known (${lost}); the next press is a new request`, async ({ page }) => {
    const mock = await mockP2(page);
    let down: Lost = lost;
    const keys: string[] = [];
    await page.route('**/api/v1/home/schedules', (r) => {
      if (r.request().method() !== 'POST') return r.fallback();
      keys.push((r.request().postDataJSON() as { client_request_id: string }).client_request_id);
      return down ? unknown(r, down) : r.fallback();
    });
    await page.goto('/#/home/schedules');
    const home = page.locator('sw-home');
    await home.locator('[data-act="p2SchNew"]').click();
    const sheet = home.locator('[data-sheet="schNew"]');
    await sheet.locator('[data-act="p2SchSave"]').click();
    await expect(sheet.locator('[data-sch-unsure]')).toContainText(TEXT);
    await expect(home.getByText('התזמון נשמר')).toHaveCount(0);
    await settle(page);
    expect(await sheet.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1); // the line does not make the sheet scroll
    down = null;
    await sheet.locator('[data-act="p2SchSave"]').click();
    await expect(sheet).toHaveCount(0);
    expect(new Set(keys).size).toBe(2);
    expect(mock.calls.filter((c) => c.path === 'home/schedules')).toHaveLength(1);
  });
}
