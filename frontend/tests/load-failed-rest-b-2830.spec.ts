import { test, expect, type Page } from '@playwright/test';
import { installAccessMock, NOW, url } from './access-control-mocks';
import { installSchedWritesMock, newSchedMock } from './schedule-writes-mocks';
import { installDevhistMock, DH_NOW } from './devhist-mocks';

// LOAD-FAILED-REST-B-2830: a read that did not come is said where somebody decides by it, and is never shown as an empty list:
//   - the edit of a booking does not say "free" about a day that was not read, and a second try reads it;
//   - a deployment plan whose claims were not read offers neither "claim" nor "release";
//   - the card of a boiler or a tap whose schedules were not read offers no second auto-off, and a refused cancel or switch is said.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/load-failed-rest-b-2830.spec.ts --project=desktop --project=mobile

test.skip(process.env.SW_LIVE === '1', 'mocked spec');
const FAILED = '[data-load-failed]';

test.describe('the edit of a booking', () => {
  const P = 'sw-app calendars-page';
  /** The demo's own data, with a switch that makes the read of a day fail. */
  async function edit(page: Page) {
    await page.clock.setFixedTime(new Date('2026-10-29T08:40:00Z'));
    await page.goto('/?design=a&look=performance:full&skin=classic&scheme=light#/calendars/cal?view=week&date=2026-10-29&role=site_admin');
    await page.waitForSelector(`${P} [data-cal-body]`, { timeout: 30_000 });
    await page.locator(P).evaluate(async (el) => {
      const host = el as HTMLElement & { api: Record<string, (...a: unknown[]) => Promise<unknown>>; drawer: unknown };
      const real = host.api;
      const w = window as unknown as { down: boolean };
      w.down = true;
      const day = (await real.occurrences!('2026-10-29T09:00:00Z', '2026-11-08T00:00:00Z')) as { occurrences: { event_id: string; start: string; state: string; recurring?: boolean; kind: string }[] };
      let id = '';
      for (const o of day.occurrences) {
        const { event } = (await real.event!(o.event_id)) as { event: { can: { edit: boolean }; recurring: boolean; kind: string; state: string; source?: string } };
        if (event.can.edit && !event.recurring && event.kind === 'booking' && event.state === 'confirmed' && (event.source ?? 'arx') === 'arx') { id = o.event_id; break; }
      }
      host.api = new Proxy(real, { get: (t, k: string) => (k === 'occurrences' && w.down ? () => Promise.reject(new Error('down')) : typeof t[k] === 'function' ? t[k]!.bind(t) : t[k]) });
      host.drawer = { kind: 'event', d: { eventId: id } };
    });
    const d = page.locator(`${P} cal-event-drawer`);
    await expect(d.locator('[data-cal-drawer="edit"]')).toBeVisible();
    return d;
  }

  test('a day that was not read is not free, and the next try reads it', async ({ page }) => {
    const d = await edit(page);
    await d.locator('[data-cal-field="from"]').fill('19:00');
    await d.locator('[data-cal-field="to"]').fill('20:00');
    await expect(d.locator(FAILED)).toBeVisible();
    await expect(d.locator('[data-cal-edit-hint]')).toHaveCount(0);
    await page.evaluate(() => { (window as unknown as { down: boolean }).down = false; });
    await d.locator(FAILED).getByRole('button').click();
    await expect(d.locator(FAILED)).toHaveCount(0);
    await expect(d.locator('[data-cal-edit-hint]')).toBeVisible();
  });
});

test('a plan whose claims were not read offers neither to claim nor to release', async ({ page }) => {
  await installAccessMock(page, { settings: { 'access.ui.schedules': 'smplwise' } });
  await installSchedWritesMock(page, newSchedMock());
  let down = true;
  await page.route('**/schedules/claims', (r) => (down ? r.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"unavailable","user_message":"x"}' }) : r.fallback()));
  await page.clock.setFixedTime(NOW);
  await page.goto(url('/wiskey/schedules?manage=1'));
  const plans = page.locator('sw-app wiskey-schedules wk-schedule-library [data-se-plans]');
  await expect(plans.locator('[data-se-plan="plan-a"]')).toBeVisible({ timeout: 30_000 });
  await expect(plans.locator(FAILED)).toBeVisible();
  await expect(plans.locator('[data-se-claim], [data-se-release]')).toHaveCount(0);
  down = false;
  await plans.locator(FAILED).getByRole('button').click();
  await expect(plans.locator('[data-se-claim="plan-a"]')).toBeVisible();
  await expect(plans.locator(FAILED)).toHaveCount(0);
});

test.describe('the schedules of a device', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'the behaviour runs once'); });
  async function boiler(page: Page) {
    await page.clock.setFixedTime(new Date(DH_NOW));
    await page.goto('/?design=a&skin=classic#/devices/areas/living');
    const t = page.locator('sw-app devices-area').locator('.tile[data-entity="switch.boiler"], .row[data-entity="switch.boiler"]').first();
    await expect(t).toBeVisible({ timeout: 30_000 });
    await t.scrollIntoViewIfNeeded();
    const b = (await t.boundingBox())!;
    await page.mouse.move(b.x + b.width - 34, b.y + 14);
    await page.mouse.down();
    await page.waitForTimeout(650);
    await page.mouse.up();
    const a = page.locator('sw-app device-activity');
    await expect(a.locator('[data-device-card] [data-card-big]')).toBeVisible();
    return a;
  }
  test('schedules that were not read: no second auto-off is offered, and the next try reads them', async ({ page }) => {
    await installDevhistMock(page);
    let down = true;
    await page.route(/\/api\/v1\/schedules\?/, (r) => (down ? r.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"unavailable","user_message":"x"}' }) : r.fallback()));
    const a = await boiler(page);
    await expect(a.locator('[data-device-card]').locator(FAILED)).toBeVisible();
    await expect(a.locator('[data-card-timers]')).toHaveCount(0);
    down = false;
    await a.locator('[data-device-card]').locator(FAILED).getByRole('button').click();
    await expect(a.locator('[data-card-timers]')).toBeVisible();
    await expect(a.locator('[data-device-card]').locator(FAILED)).toHaveCount(0);
  });
  test('schedules that are still on their way: the auto-off keys wait for them', async ({ page }) => {
    await installDevhistMock(page);
    let let_go = () => {};
    const gate = new Promise<void>((done) => { let_go = done; });
    await page.route(/\/api\/v1\/schedules\?/, async (r) => { await gate; await r.fallback(); });
    const a = await boiler(page);
    await expect(a.locator('[data-card-timer="30"]')).toBeDisabled();
    let_go();
    await expect(a.locator('[data-card-timer="30"]')).toBeEnabled();
  });
  test('an auto-off that was not cancelled is said, and stays', async ({ page }) => {
    await installDevhistMock(page);
    await page.route('**/api/v1/schedules/*/delete', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"unavailable","user_message":"x"}' }));
    const a = await boiler(page);
    await a.locator('[data-card-timer="30"]').click();
    await a.locator('[data-card-auto-off-cancel]').click();
    await expect(a.locator('[data-timer-note]')).toHaveText('הכיבוי האוטומטי לא בוטל');
    await expect(a.locator('[data-card-auto-off]')).toBeVisible();
  });
  test('a schedule that was not switched is said beside the list', async ({ page }) => {
    await installDevhistMock(page);
    await page.route(/\/api\/v1\/schedules\/[^/]+\/(enable|disable)$/, (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"unavailable","user_message":"x"}' }));
    const a = await boiler(page);
    await a.locator('[data-tab="schedules"]').click();
    await a.locator('[data-schedule] [data-sched-toggle]:not([disabled])').first().click();
    await expect(a.locator('[data-sched-note]')).toContainText('לא נשמר');
  });
});
