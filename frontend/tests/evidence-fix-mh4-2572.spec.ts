import { expect, test, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { settle } from './helpers/settle';
import { mockHome } from './home-simple-mocks';
import { mockP3, type P3Opts } from './home-v3p3-mocks';

// FIX-MH4-2572 (fourth deep review of 2.57, docs/review/DEEP-REVIEW-2572-MAPS-HOME.md): the built app against MOCKED backends (nothing is
// sent anywhere). Each check fails on the build before the change (the train head 57e454601) and passes after it:
//   MH4-03  water: the leak read failed -> "unknown", not the green "no leak"; systems: an offline sensor -> not "all fine"
//   MH4-05  guests: a window that has already passed is refused with a message (nothing is sent)
//   MH4-07  announcement: a lost answer is amber "unknown"; the second press sends the same request id; "stop all" says "sent"
//   MH4-08  the bill: a load error is its own state with a retry, never "no bill yet"
//   MH4-10  home administration: a failed save puts the installation option radio back on the saved option
// With SHOTS_DIR set it also writes the pictures of the compare page (private/planning/fix_mh4_2572_compare_2026-11-29.html).
//   npx playwright test tests/evidence-fix-mh4-2572.spec.ts --project=desktop --project=mobile --workers=2

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');
test.use({ launchOptions: { args: ['--disable-lcd-text'] } });
const OUT = process.env.SHOTS_DIR;
const SIDE = process.env.SHOTS_SIDE === 'before' ? 'before' : 'after';

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const fail503 = (route: Route) => json(route, { code: 'upstream_unavailable', user_message: 'השירות לא זמין כרגע', retryable: true, correlation_id: 'm', details: {} }, 503);
const home = (page: Page) => page.locator('sw-home');
const desktopOnly = (name: string) => test.skip(name !== 'desktop', 'the behaviour does not depend on the size');

async function shot(page: Page, name: string, project: string) {
  if (!OUT) return;
  fs.mkdirSync(OUT, { recursive: true });
  await settle(page);
  await page.screenshot({ path: path.join(OUT, `${name}-${project}-${SIDE}.png`) });
}

async function openP3(page: Page, route: string, o: P3Opts, scheme: 'light' | 'dark', extra?: (page: Page) => Promise<unknown>) {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: scheme });
  const mock = await mockP3(page, o);
  const layout = { welcomed: true, theme: scheme === 'dark' ? 'midnight' : 'classic', scheme };
  await page.route('**/api/v1/home/prefs', (r) => json(r, { favourites: {}, layout, seed: {} }));
  if (extra) await extra(page);
  await page.goto('about:blank');
  await page.goto(`/#/home/${route}`);
  await home(page).waitFor();
  await expect.poll(() => page.evaluate(() => !!document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot?.querySelector('.hs.v2'))).toBe(true);
  await expect.poll(() => page.evaluate(() => (document.querySelector('sw-app')!.shadowRoot!.querySelector('sw-home') as unknown as { p3?: { loaded?: boolean } }).p3?.loaded === true)).toBe(true);
  await settle(page);
  return mock;
}

const subLine = (page: Page) => home(page).locator('.hs-head .sub').first();

// ------------------------------------------------------------------------------------------------ MH4-03

test.describe('MH4-03: unknown is not shown as good news', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`water: the leak read failed -> "not known", never the green "no leak" (${scheme})`, async ({ page }, info) => {
      if (scheme === 'dark' && !OUT) test.skip(true, 'the dark run only takes the pictures');
      await openP3(page, 'water', {}, scheme, (p) => p.route('**/api/v1/infra/water/events/summary', fail503));
      const pane = home(page).locator('[data-p3-leak]');
      await expect(pane).toBeVisible();
      await shot(page, `water-${scheme}`, info.project.name);
      await expect(pane).toHaveAttribute('data-p3-leak', 'unknown');
      await expect(pane).toHaveAttribute('data-tone', 'neutral');
      await expect(pane.locator('h2')).toHaveText('לא ידוע כרגע אם יש נזילה');
    });

    test(`house systems: an offline freezer sensor -> "not reporting", not "all fine" (${scheme})`, async ({ page }, info) => {
      if (scheme === 'dark' && !OUT) test.skip(true, 'the dark run only takes the pictures');
      await openP3(page, 'systems', { systems: 'ok' }, scheme, (p) => p.route((u) => u.pathname.endsWith('/api/v1/infra/temperature'), (r) => json(r, {
        at: '', stale: false, summary: {}, can_manage: false, can_ack: false, grouping: 'area', home_widget: true, ticket_department_id: null, explain: false, units: [
          { id: 't1', name: 'מקרר יין', kind: 'fridge', status: 'ok', value: 12, value_last: 12, stale: false },
          { id: 't3', name: 'מקפיא במחסן', kind: 'freezer', status: 'offline', value: null, value_last: -18, stale: true },
        ],
      })));
      await expect(home(page).locator('[data-p3-systems]')).toBeVisible();
      await shot(page, `systems-${scheme}`, info.project.name);
      await expect(subLine(page)).not.toHaveText('הכל תקין');
      await expect(subLine(page)).toHaveText('דבר אחד לא מדווח כרגע');
    });
  }

  test('house systems: every read failed -> "could not read", not "no systems to show"', async ({ page }, info) => {
    desktopOnly(info.project.name);
    await openP3(page, 'systems', { systems: 'ok' }, 'light', async (p) => {
      await p.route('**/api/v1/generator/devices/live', (r) => r.abort('connectionreset'));
      await p.route('**/api/v1/infra/elevators', (r) => r.abort('connectionreset'));
      await p.route((u) => u.pathname.endsWith('/api/v1/infra/temperature'), (r) => r.abort('connectionreset'));
    });
    await expect(home(page).locator('#main')).not.toContainText('אין מערכות להצגה');
    await expect(home(page).locator('#main')).toContainText('לא הצלחנו לקרוא את מערכות הבית');
  });
});

// ------------------------------------------------------------------------------------------------ MH4-08

test.describe('MH4-08: a bill that did not load is not "no bill yet"', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`the bill read failed -> the error state with a retry (${scheme})`, async ({ page }, info) => {
      if (scheme === 'dark' && !OUT) test.skip(true, 'the dark run only takes the pictures');
      let fail = true;
      await openP3(page, 'bills', {}, scheme, (p) => p.route('**/api/v1/energy/accounts/*/status', (r) => (fail ? fail503(r) : r.fallback())));
      await expect(home(page).locator('#main .empty')).toBeVisible();
      await shot(page, `bill-${scheme}`, info.project.name);
      await expect(home(page).locator('#main')).not.toContainText('עוד אין חשבון');
      await expect(home(page).locator('[data-p3-bill-error]')).toContainText('לא הצלחנו לטעון את החשבון');
      fail = false;
      await home(page).locator('[data-p3-bill-retry]').click();
      await expect(home(page).locator('[data-p3-sofar]')).toBeVisible();
    });
  }
});

// ------------------------------------------------------------------------------------------------ MH4-07

test.describe('MH4-07: announcement and "stop all" say what is known', () => {
  test('an announcement whose answer is lost: amber "unknown"; the same announcement again carries the same request id', async ({ page }, info) => {
    desktopOnly(info.project.name);
    const bodies: Record<string, unknown>[] = [];
    await openP3(page, 'media', {}, 'light', (p) => p.route('**/api/v1/announcements', (r) => { bodies.push(r.request().postDataJSON() as Record<string, unknown>); return r.abort('connectionreset'); }));
    const announce = async () => {
      await home(page).locator('[data-p3-announce]').click();
      await home(page).locator('[data-p3-ann-text]').fill('ארוחת ערב מוכנה');
      await home(page).locator('[data-p3-ann-send]').click();
    };
    await announce();
    await expect(home(page).locator('.toast2')).toContainText('לא ידוע אם ההודעה הושמעה');
    await expect(home(page).locator('.toast2')).toHaveAttribute('data-tone', 'warn');
    await shot(page, 'announce-light', info.project.name);
    await announce();
    await expect.poll(() => bodies.length).toBe(2);
    expect(bodies[0].client_request_id).toBeTruthy();
    expect(bodies[1].client_request_id).toBe(bodies[0].client_request_id);
  });

  test('"stop all": the tap says the request was sent, not "stopped"', async ({ page }, info) => {
    desktopOnly(info.project.name);
    await openP3(page, 'media', {}, 'light', (p) => p.route('**/api/v1/multimedia/devices/*/commands', () => undefined)); // never answers
    await home(page).locator('.hs-head button', { hasText: 'עצור הכל' }).click();
    await expect(home(page).locator('.toast2')).toContainText('נשלחה בקשת עצירה');
    await expect(home(page).locator('.toast2')).not.toContainText('נעצר');
  });
});

// ------------------------------------------------------------------------------------------------ MH4-05

test.describe('MH4-05: a guest window that has passed', () => {
  test('today 10:00-12:00 chosen at 18:00: refused with a message, nothing sent', async ({ page }, info) => {
    // GATE-RUN3-FIX-2570: the sheet reads the INSTALLATION's clock (serverNow(): the answers' server_time_ms), not the browser's, so the
    // mocked server time is pinned to the same instant. Before, mockHome answered the real time and the test failed after ~21:00.
    const AT = Date.parse('2026-11-29T16:00:00Z'); // 18:00 in the installation's zone
    await page.clock.setFixedTime(new Date(AT));
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
    await mockHome(page, { now: AT, policy: { guests: true }, perms: ['devices.read', 'access.read', 'access.visitor.invite', 'access.call'] });
    const posts: unknown[] = [];
    await page.route('**/api/v1/home/guest-doors', (r) => json(r, { doors: [{ station_id: 's1', relay: 1, name: 'דלת הכניסה', station_name: 'כניסה' }] }));
    await page.route('**/api/v1/access/visitors?**', (r) => json(r, { visitors: [], settings: {} }));
    await page.route('**/api/v1/access/visitors', (r) => { if (r.request().method() !== 'POST') return r.fallback(); posts.push(r.request().postDataJSON()); return json(r, { code: 'x' }, 500); });
    await page.goto('/#/home/intercom/guests');
    await home(page).waitFor();
    await settle(page);
    await home(page).locator('[data-act="guestNew"]').click();
    const sheet = home(page).locator('[data-home-guest-new]');
    await sheet.locator('input').first().fill('אורי');
    await sheet.locator('input[type="tel"]').fill('050-1234567');
    const step = async (k: 'from' | 'to', n: number) => { for (let i = 0; i < n; i++) await sheet.locator(`[data-act="guestStep"][data-k="${k}"][data-d="-1"]`).click(); };
    // the sheet opens on 19:00-22:00 (the next hour of the installation's clock); step down to 10:00-12:00
    await expect(sheet).toContainText('19:00');
    await expect(sheet).toContainText('22:00');
    await step('from', 9);
    await step('to', 10);
    await sheet.locator('[data-act="guestSave"]').click();
    await expect(sheet).toContainText('השעות שבחרתם כבר עברו');
    await shot(page, 'guest-light', info.project.name);
    expect(posts).toEqual([]);
  });
});

// ------------------------------------------------------------------------------------------------ MH4-10

test.describe('MH4-10: the installation option radios after a failed save', () => {
  test('"locked, no exit" pressed and the save fails: the saved option "exit by code" is selected again', async ({ page }, info) => {
    desktopOnly(info.project.name);
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockHome(page, { perms: ['devices.read', 'rbac.assign', 'system.configure', 'identity.directory.read'], policy: { interface: 'full', default_interface: 'full', admin: true } });
    const row = { source: 'ingress', default_interface: 'full', may_switch: true, home_only: false, kiosk: false, kiosk_area_id: null, rooms: null, modules: ['lights', 'doors'], configured: true, guests: false, can_invite: false };
    const users = [{ ...row, user_id: 'dev-noa', username: 'noa', display_name: 'נועה לביא', system_admin: true, admin: true }];
    const settings = { default_mode: 'full_all', kiosk_exit: 'code', wallpaper: 'none', wall_rest: 'off', wall_rest_after: '2', wall_night: 'off', wall_night_start: '23:00', wall_night_end: '06:00', wall_night_dim: 'medium', wall_takeover: 'alarm_urgent' };
    const sent: unknown[] = [];
    await page.route('**/api/v1/home/policies', (r) => json(r, { users, modules: ['lights', 'doors'], seed: {}, kiosk_code_set: false }));
    await page.route('**/api/v1/home/settings', (r) => {
      if (r.request().method() === 'PUT') { sent.push(r.request().postDataJSON()); return json(r, { detail: 'boom' }, 500); }
      return json(r, { settings, values: {}, gallery: [] });
    });
    await page.route('**/api/v1/home/room-wallpapers', (r) => json(r, { walls: {}, mode: 'none', gallery: [] }));
    await page.route('**/api/v1/access/visitors/settings', (r) => json(r, { visitors: 'off', effective: false, external_grants: 'on' }));
    await page.route('**/api/v1/identity/users**', (r) => json(r, { users: [], directory: { paired: false, users: 0, last_directory_at: null }, revision: 1, delegated: false }));
    await page.route('**/api/v1/access/roles**', (r) => json(r, { roles: [] }));
    await page.route('**/api/v1/access/groups**', (r) => json(r, { groups: [], can_manage: true }));
    await page.route('**/api/v1/sites?tree=true', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto('/#/system/access?tab=home');
    const el = page.locator('sw-home-admin');
    await el.locator('[data-home-subtabs] [role="tab"]', { hasText: 'הגדרות התקנה' }).click({ timeout: 30_000 });
    const radio = (v: string) => el.locator(`input[data-install="kiosk_exit:${v}"]`);
    await expect(radio('code')).toBeChecked();
    await radio('none').check({ force: true });
    await expect.poll(() => sent.length).toBe(1);
    await expect(el.locator('.msg.err')).toBeVisible();
    await expect(radio('code')).toBeChecked();
    await expect(radio('none')).not.toBeChecked();
  });
});
