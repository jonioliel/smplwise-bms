import { test, expect, type Locator, type Page, type Request, type Route } from '@playwright/test';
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
  const moved = new WeakSet<Page>(); // the pages whose clock the test moves by hand (`movedClock`)
  async function boiler(page: Page, ready = '[data-card-big]', entity = 'switch.boiler') {
    if (!moved.has(page)) await page.clock.setFixedTime(new Date(DH_NOW));
    await page.goto('/?design=a&skin=classic#/devices/areas/living');
    const t = page.locator('sw-app devices-area').locator(`.tile[data-entity="${entity}"], .row[data-entity="${entity}"]`).first();
    await expect(t).toBeVisible({ timeout: 30_000 });
    await t.scrollIntoViewIfNeeded();
    const b = (await t.boundingBox())!;
    await page.mouse.move(b.x + b.width - 34, b.y + 14);
    await page.mouse.down();
    await page.waitForTimeout(650);
    await page.mouse.up();
    const a = page.locator('sw-app device-activity');
    await expect(a.locator(`[data-device-card] ${ready}`)).toBeVisible();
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
  const LISTS = /\/api\/v1\/schedules\?/;
  const ROWS = /\/api\/v1\/devices\/entities\?/;
  const refuse = (r: Route) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"unavailable","user_message":"x"}' });
  test('an auto-off that was cancelled is gone, also when the list after it does not come', async ({ page }) => {
    await installDevhistMock(page);
    let down = false;
    await page.route(LISTS, (r) => (down ? refuse(r) : r.fallback()));
    const a = await boiler(page);
    await a.locator('[data-card-timer="30"]').click();
    await expect(a.locator('[data-card-auto-off]')).toBeVisible();
    down = true;
    await a.locator('[data-card-auto-off-cancel]').click();
    await expect(a.locator('[data-device-card]').locator(FAILED)).toBeVisible();
    await expect(a.locator('[data-card-auto-off]')).toHaveCount(0);
    await expect(a.locator('[data-timer-note]')).toHaveCount(0);
  });
  test('a cancel whose answer was lost: nothing says "not cancelled" when the list has no auto-off', async ({ page }) => {
    const st = await installDevhistMock(page);
    await page.route('**/api/v1/schedules/*/delete', (r) => { st.created = []; return refuse(r); });
    const a = await boiler(page);
    await a.locator('[data-card-timer="30"]').click();
    await a.locator('[data-card-auto-off-cancel]').click();
    await expect(a.locator('[data-card-auto-off]')).toHaveCount(0);
    await expect(a.locator('[data-card-timer="30"]')).toBeEnabled();
    await expect(a.locator('[data-timer-note]')).toHaveCount(0);
  });
  test('an auto-off whose answer was lost is read again: it is shown, and no second one is offered', async ({ page }) => {
    const st = await installDevhistMock(page);
    let kept: (typeof st.created)[number] | undefined;
    let lose = false;
    await page.route(/\/api\/v1\/schedules$/, async (r) => {
      if (!lose || r.request().method() !== 'POST') return r.fallback();
      st.created.push(kept!);
      return refuse(r);
    });
    const a = await boiler(page);
    await a.locator('[data-card-timer="30"]').click();
    await expect(a.locator('[data-card-auto-off]')).toBeVisible();
    kept = st.created[0];
    await a.locator('[data-card-auto-off-cancel]').click();
    await expect(a.locator('[data-card-timer="30"]')).toBeEnabled();
    lose = true;
    await a.locator('[data-card-timer="30"]').click();
    await expect(a.locator('[data-card-auto-off]')).toBeVisible();
    await expect(a.locator('[data-card-timers]')).toHaveCount(0);
    await expect(a.locator('[data-timer-note]')).toHaveCount(0);
  });
  test('a boiler that was turned on and not read again: the state is not known, and it can still be turned off', async ({ page }) => {
    const st = await installDevhistMock(page, { rows: { 'switch.boiler': { state: 'off', active: false } } });
    let down = false;
    let refused = 0;
    await page.route(ROWS, async (r) => {
      if (!down) return r.fallback();
      await refuse(r);
      refused += 1;
    });
    const a = await boiler(page);
    const card = a.locator('[data-device-card]');
    await expect(card.locator('[data-card-on]')).toBeVisible();
    down = true;
    st.rows = { 'switch.boiler': { state: 'on', active: true } };
    await card.locator('[data-card-on]').click();
    await expect(card.locator('[data-row-failed]')).toBeVisible();
    await expect(card.locator('[data-card-big]')).toHaveText('לא ידוע');
    await expect(card.locator('[data-card-off]')).toBeEnabled();
    await expect(card.locator('[data-card-since]')).toHaveCount(0);
    const before = refused;
    await card.locator('[data-card-off]').click();
    await expect.poll(() => st.actions.length).toBe(2);
    await expect.poll(() => refused).toBeGreaterThan(before); // the read after the command: were it to succeed, the row would go by itself
    down = false;
    await card.locator('[data-row-failed]').getByRole('button').click();
    await expect(card.locator('[data-row-failed]')).toHaveCount(0);
    await expect(card.locator('[data-card-big]')).not.toHaveText('לא ידוע');
  });
  test('an auto-off for a boiler that is on turns nothing on, also when the boiler is not read meanwhile', async ({ page }) => {
    const st = await installDevhistMock(page);
    let down = false;
    let let_go = () => {};
    const gate = new Promise<void>((done) => { let_go = done; });
    await page.route(ROWS, (r) => (down ? refuse(r) : r.fallback()));
    await page.route(/\/api\/v1\/schedules$/, async (r) => { if (r.request().method() === 'POST') await gate; await r.fallback(); });
    const a = await boiler(page);
    const card = a.locator('[data-device-card]');
    await a.locator('[data-card-timer="30"]').click();
    down = true;
    await a.evaluate((el) => (el as HTMLElement & { loadRow(): Promise<void> }).loadRow());
    await expect(card.locator('[data-row-failed]')).toBeVisible();
    let_go();
    await expect(a.locator('[data-card-auto-off]')).toBeVisible();
    expect(st.created.length).toBe(1);
    expect(st.actions.length).toBe(0);
  });
  for (const allowed of [true, false]) {
    test(`a device that was never read: ${allowed ? 'who may use it can turn it off' : 'who may not use it gets no keys'}, and can try again`, async ({ page }) => {
      await installDevhistMock(page, { rows: { 'switch.boiler': { state: 'on', active: true, can_control: allowed } } });
      let down = true;
      await page.route(ROWS, (r) => (down ? refuse(r) : r.fallback()));
      const a = await boiler(page);
      const card = a.locator('[data-device-card]');
      await expect(card.locator('[data-row-failed]')).toBeVisible();
      await expect(card.locator('[data-card-big]')).toHaveText('לא ידוע');
      await expect(card.locator('[data-card-off]')).toHaveCount(allowed ? 1 : 0);
      await expect(a.locator('[data-device-activity] [slot="head"]')).toHaveClass(/\boff\b/); // the head does not repeat what the tile said
      await expect(a.locator('[data-device-activity] [slot="head"]')).not.toContainText('דלוק');
      down = false;
      await card.locator('[data-row-failed]').getByRole('button').click();
      await expect(card.locator('[data-row-failed]')).toHaveCount(0);
      await expect(card.locator('[data-card-big]')).toHaveText('דלוק');
    });
  }
  for (const [how, status, body] of [
    ['answered "not known yet"', 202, '{"status":"unknown","op_id":"op-1","message":"x"}'],
    ['timed out in the scheduler', 504, '{"code":"scheduler_timeout","user_message":"x","details":{}}'],
    ['never answered (the connection was cut)', 0, ''],
    ['did not answer itself (a 502 on the way)', 502, '<html>bad gateway</html>'],
    ['passed on, and the scheduler broke off', 503, '{"code":"bridge_error","user_message":"x","details":{"status":502}}'],
    ['passed on, and its own connection was cut', 503, '{"code":"ha_unavailable","user_message":"x","details":{"error":"ReadError"}}'],
  ] as const) {
    test(`an auto-off that the server ${how}: it is said, looked for again, and no second one is offered`, async ({ page }) => {
      const st = await installDevhistMock(page);
      let posts = 0;
      let wait = false;
      await page.route(/\/api\/v1\/schedules$/, async (r) => {
        if (!wait || r.request().method() !== 'POST') return r.fallback();
        posts += 1;
        return status ? r.fulfill({ status, contentType: body.startsWith('<') ? 'text/html' : 'application/json', body }) : r.abort();
      });
      const a = await boiler(page);
      await a.locator('[data-card-timer="30"]').click();
      await expect(a.locator('[data-card-auto-off]')).toBeVisible();
      const kept = st.created[0]!;
      await a.locator('[data-card-auto-off-cancel]').click();
      await expect(a.locator('[data-card-timer="30"]')).toBeEnabled();
      wait = true;
      await a.locator('[data-card-timer="30"]').click();
      const waiting = a.locator('[data-card-auto-off-waiting]');
      await expect(waiting).toHaveText('הכיבוי האוטומטי נשלח ועוד לא אושר');
      await expect(a.locator('[data-card-timers]')).toHaveCount(0);
      await expect(a.locator('[data-timer-note]')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(waiting).toBeHidden(); // a closed sheet keeps its content in the page
      await boiler(page);
      await expect(waiting).toBeVisible();
      await expect(a.locator('[data-card-timers]')).toHaveCount(0);
      st.created.push(kept);
      await expect(a.locator('[data-card-auto-off]')).toBeVisible({ timeout: 15_000 });
      await expect(waiting).toHaveCount(0);
      expect(posts).toBe(1);
      expect(st.actions.length).toBe(0);
    });
  }
  for (const [how, status, body] of [
    ['refused', 422, '{"code":"validation","user_message":"x","details":{}}'],
    ['did not pass on', 503, '{"code":"ha_unavailable","user_message":"x","details":{}}'],
  ] as const) {
    test(`an auto-off that the server ${how} was not set, and can be asked for again`, async ({ page }) => {
      await installDevhistMock(page);
      await page.route(/\/api\/v1\/schedules$/, (r) => (r.request().method() === 'POST' ? r.fulfill({ status, contentType: 'application/json', body }) : r.fallback()));
      const a = await boiler(page);
      await a.locator('[data-card-timer="30"]').click();
      await expect(a.locator('[data-timer-note]')).toHaveText('הכיבוי האוטומטי לא נקבע');
      await expect(a.locator('[data-card-timer="30"]')).toBeEnabled();
      await expect(a.locator('[data-card-auto-off-waiting]')).toHaveCount(0);
    });
  }
  /** A page whose time the test moves, 5 s at a time; each step waits for the read of the list that it started. The answer: how many seconds passed until
   * `done`, `Infinity` when it did not come within `most`. It knows nothing of how the card waits, so it holds for the built page as well. */
  async function movedClock(page: Page) {
    moved.add(page);
    await page.clock.install({ time: new Date(DH_NOW) });
    const open = new Set<Request>();
    page.on('request', (q) => { if (LISTS.test(q.url())) open.add(q); });
    page.on('requestfinished', (q) => open.delete(q));
    page.on('requestfailed', (q) => open.delete(q));
    return async (done: () => Promise<boolean>, most: number): Promise<number> => {
      for (let s = 0; s <= most; s += 5) {
        if (await done()) return s;
        await page.clock.runFor(5_000);
        await page.waitForTimeout(40);
        await expect.poll(() => open.size).toBe(0);
        await page.waitForTimeout(40); // the card takes the answer
      }
      return Infinity;
    };
  }
  const shown = (a: Locator, sel: string, n = 1) => async () => (await a.locator(sel).count()) === n;
  const NOT_FOUND = 'הכיבוי האוטומטי לא נמצא ברשימה. אפשר לקבוע שוב.';
  test('an auto-off that never reached the list: it is said after a minute and a half, the minutes come back, and a late one is shown beside the second', async ({ page }) => {
    const pass = await movedClock(page);
    const st = await installDevhistMock(page);
    let cut = false;
    await page.route(/\/api\/v1\/schedules$/, (r) => (cut && r.request().method() === 'POST' ? r.abort() : r.fallback()));
    const a = await boiler(page);
    await a.locator('[data-card-timer="30"]').click();
    await expect(a.locator('[data-card-auto-off]')).toBeVisible();
    const kept = st.created[0]!;
    await a.locator('[data-card-auto-off-cancel]').click();
    await expect(a.locator('[data-card-timer="30"]')).toBeEnabled();
    cut = true;
    await a.locator('[data-card-timer="30"]').click();
    await expect(a.locator('[data-card-auto-off-waiting]')).toBeVisible();
    const waited = await pass(shown(a, '[data-timer-note]'), 150);
    await expect(a.locator('[data-timer-note]')).toHaveText(NOT_FOUND);
    await expect(a.locator('[data-card-auto-off-waiting]')).toHaveCount(0);
    await expect(a.locator('[data-card-timer="30"]')).toBeEnabled();
    expect(waited).toBeGreaterThanOrEqual(60);
    expect(waited).toBeLessThanOrEqual(120);
    cut = false;
    await a.locator('[data-card-timer="60"]').click();
    await expect(a.locator('[data-card-auto-off]')).toHaveCount(1);
    await expect(a.locator('[data-timer-note]')).toHaveCount(0);
    st.created.push(kept); // the first one was made after all
    await pass(shown(a, '[data-card-auto-off]', 2), 60);
    await expect(a.locator('[data-card-auto-off]')).toHaveCount(2);
    await expect(a.locator('[data-card-timers]')).toHaveCount(0);
    await a.locator('[data-card-auto-off-cancel]').last().click();
    await expect(a.locator('[data-card-auto-off]')).toHaveCount(1);
    expect(st.deleted).toHaveLength(2);
  });
  test('an auto-off that comes after it was given up is shown, and the line about it goes', async ({ page }) => {
    const pass = await movedClock(page);
    const st = await installDevhistMock(page);
    let cut = false;
    await page.route(/\/api\/v1\/schedules$/, (r) => (cut && r.request().method() === 'POST' ? r.abort() : r.fallback()));
    const a = await boiler(page);
    await a.locator('[data-card-timer="30"]').click();
    await expect(a.locator('[data-card-auto-off]')).toBeVisible();
    const kept = st.created[0]!;
    await a.locator('[data-card-auto-off-cancel]').click();
    await expect(a.locator('[data-card-timer="30"]')).toBeEnabled();
    cut = true;
    await a.locator('[data-card-timer="30"]').click();
    await expect(a.locator('[data-card-auto-off-waiting]')).toBeVisible();
    await pass(shown(a, '[data-timer-note]'), 150);
    await expect(a.locator('[data-timer-note]')).toHaveText(NOT_FOUND);
    st.created.push(kept);
    await pass(shown(a, '[data-card-auto-off]'), 60);
    await expect(a.locator('[data-card-auto-off]')).toHaveCount(1);
    await expect(a.locator('[data-timer-note]')).toHaveCount(0);
    await expect(a.locator('[data-card-timers]')).toHaveCount(0);
  });
  for (const [how, answer] of [
    ['does not load', refuse],
    ['the server could not refresh', (r: Route) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"items":[],"total":0,"offset":0,"limit":50,"status":{"available":"ha_unavailable","stale":true,"last_sync_at":null}}' })],
  ] as const) {
    test(`an auto-off that is looked for in a list that ${how}: it stays unconfirmed, and is given up only after the list is read again`, async ({ page }) => {
      const pass = await movedClock(page);
      await installDevhistMock(page);
      let down = false;
      await page.route(LISTS, (r) => (down ? answer(r) : r.fallback()));
      await page.route(/\/api\/v1\/schedules$/, (r) => { down = true; return r.abort(); });
      const a = await boiler(page);
      await a.locator('[data-card-timer="30"]').click();
      await expect(a.locator('[data-card-auto-off-waiting]')).toBeVisible();
      expect(await pass(shown(a, '[data-card-auto-off-waiting]', 0), 300)).toBe(Infinity);
      await expect(a.locator('[data-card-auto-off-waiting]')).toBeVisible();
      await expect(a.locator('[data-card-timers]')).toHaveCount(0);
      await expect(a.locator('[data-timer-note]')).toHaveCount(0);
      down = false;
      await pass(shown(a, '[data-timer-note]'), 180);
      await expect(a.locator('[data-timer-note]')).toHaveText(NOT_FOUND);
      await expect(a.locator('[data-card-timer="30"]')).toBeEnabled();
    });
  }
  test('schedules that still do not load while an auto-off is looked for: the line stays, it does not blink', async ({ page }) => {
    await installDevhistMock(page);
    let down = false;
    let reads = 0;
    await page.route(LISTS, async (r) => {
      if (!down) return r.fallback();
      reads += 1;
      await new Promise((done) => setTimeout(done, 300));
      return refuse(r);
    });
    await page.route(/\/api\/v1\/schedules$/, (r) => { down = true; return r.abort(); });
    const a = await boiler(page);
    await a.locator('[data-card-timer="30"]').click();
    const card = a.locator('[data-device-card]');
    await expect(card.locator(FAILED)).toBeVisible();
    await card.evaluate((el, sel) => {
      const w = window as unknown as { gone?: boolean };
      new MutationObserver(() => { if (!el.querySelector(sel)) w.gone = true; }).observe(el, { childList: true, subtree: true });
    }, FAILED);
    const before = reads;
    await expect.poll(() => reads, { timeout: 15_000 }).toBeGreaterThan(before + 1);
    expect(await page.evaluate(() => (window as unknown as { gone?: boolean }).gone ?? false)).toBe(false);
  });
  for (const allowed of [true, false]) {
    test(`a device that is still being read: ${allowed ? 'who may use it can turn it off' : 'who may not use it gets no keys'}`, async ({ page }) => {
      const st = await installDevhistMock(page, { rows: { 'switch.boiler': { state: 'on', active: true, can_control: allowed } } });
      let let_go = () => {};
      const gate = new Promise<void>((done) => { let_go = done; });
      await page.route(ROWS, async (r) => { await gate; await r.fallback(); });
      const a = await boiler(page, '[data-card-loading]');
      const card = a.locator('[data-device-card]');
      if (allowed) {
        await expect(card.locator('[data-card-off]')).toBeEnabled();
        await expect(card.locator('[data-card-on], [data-card-timers]')).toHaveCount(0);
        await card.locator('[data-card-off]').click();
        await expect.poll(() => st.actions.length).toBe(1);
      } else {
        await page.waitForTimeout(1200);
        await expect(card.locator('[data-card-off], [data-card-on]')).toHaveCount(0);
      }
      let_go();
      await expect(card.locator('[data-card-loading]')).toHaveCount(0);
    });
  }
  test('a device that turns out to be off: the on key that takes the place of the off key waits a moment', async ({ page }) => {
    await installDevhistMock(page, { rows: { 'switch.boiler': { state: 'off', active: false } } });
    let let_go = () => {};
    const gate = new Promise<void>((done) => { let_go = done; });
    await page.route(ROWS, async (r) => { await gate; await r.fallback(); });
    const a = await boiler(page, '[data-card-loading]');
    const card = a.locator('[data-device-card]');
    await expect(card.locator('[data-card-off]')).toBeVisible();
    await card.evaluate((el) => {
      new MutationObserver(() => {
        const on = el.querySelector('[data-card-on]') as (HTMLElement & { disabled: boolean }) | null;
        const w = window as unknown as { first?: boolean };
        if (on && w.first === undefined) w.first = on.disabled;
      }).observe(el, { childList: true, subtree: true });
    });
    let_go();
    await expect(card.locator('[data-card-on]')).toBeEnabled();
    expect(await page.evaluate(() => (window as unknown as { first?: boolean }).first)).toBe(true);
  });
  test('a vacuum that turns out to be docked: the start key that takes the place of the pause key waits a moment', async ({ page }) => {
    await installDevhistMock(page);
    let let_go = () => {};
    const gate = new Promise<void>((done) => { let_go = done; });
    await page.route(ROWS, async (r) => { await gate; await r.fallback(); });
    const a = await boiler(page, '[data-card-loading]', 'vacuum.robo');
    const card = a.locator('[data-device-card]');
    await expect(card.locator('[data-card-vac-pause]')).toBeVisible();
    await card.evaluate((el) => {
      new MutationObserver(() => {
        const start = el.querySelector('[data-card-vac-start]') as (HTMLElement & { disabled: boolean }) | null;
        const w = window as unknown as { first?: boolean };
        if (start && w.first === undefined) w.first = start.disabled;
      }).observe(el, { childList: true, subtree: true });
    });
    let_go();
    await expect(card.locator('[data-card-vac-start]')).toBeEnabled();
    expect(await page.evaluate(() => (window as unknown as { first?: boolean }).first)).toBe(true);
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
