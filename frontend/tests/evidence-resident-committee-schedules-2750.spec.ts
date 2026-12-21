import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TENANTS-COMMITTEE-SCHEDULES-UI-2750 evidence: the committee's schedule values on the residents' page, from its BUILT bundle (npm run
// build:resident -> frontend/dist-resident, or SW_RESIDENT_BUNDLE), served by route interception on an invented https origin with the
// public listener's headers; the gate's committee item routes (services/tenants/gate_committee_items.py, `api/c/items...`) are answered
// by a small in-memory gate. A member who may change schedules gets the row and loads the part only when it is opened; one value to a
// screen with a stepper inside its bound and on its step; a preview before sending; a request that waits for the management, one made
// now (the screen asks the gate again until it is done) and undone; a request that failed and one whose outcome is unknown, each with
// its reason; a phone the building does not let change schedules reads that it works only from the app; English. Every screen fits the
// window without scrolling (360 x 640 included), every control at least 44 px, no CSP refusal. No device, no server: invented data only.
// Screenshots in docs/design/evidence/TENANTS-COMMITTEE-SCHEDULES-UI-2750/ (phone-360, phone-412, tablet).
//   npm run build:resident && npx playwright test -c playwright.resident-committee-schedules.config.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-COMMITTEE-SCHEDULES-UI-2750');
const ORIGIN = 'https://res-schedules.arx.example.test';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

type State = 'queued' | 'waiting_approval' | 'applying' | 'applied' | 'declined' | 'failed' | 'undone' | 'expired' | 'withdrawn' | 'unknown';
interface Change { id: string; item_id: string; kind: 'change' | 'undo'; state: State; from: number; to: number; requested_at: string; by_committee: boolean; reason?: string; wait_reason?: string; applied_at?: string }
interface Item {
  id: string; name_he: string; name_en: string; field: 'start' | 'stop' | 'duration'; kind: 'time' | 'duration'; value: number; min: number; max: number; step: number;
  state: string; needs_approval: boolean; left_today: number; change: Change | null; undo: { change_id: string; to: number; until: string | null } | null;
}
interface Gate {
  kind: 'android' | 'browser'; lang: 'he' | 'en'; appOnly: boolean; items: Item[]; bodies: Array<{ route: string; body: Record<string, unknown> }>; assets: string[]; gets: number;
  /** the next reads of the items that fail (the connection drops), and how many did */
  failGets: number; failed: number;
}

const SEAT = { state: 'on', capacity: 'chair', can: { inquiries: true, messages: false, payments: false, schedules: true } };
const it = (id: string, he: string, en: string, o: Partial<Item> = {}): Item => ({
  id, name_he: he, name_en: en, field: 'start', kind: 'time', value: 450, min: 420, max: 540, step: 15, state: 'active', needs_approval: false,
  left_today: 3, change: null, undo: null, ...o,
});
const ch = (id: string, itemId: string, state: State, from: number, to: number, o: Partial<Change> = {}): Change => ({
  id, item_id: itemId, kind: 'change', state, from, to, requested_at: '2027-03-01T08:00:00Z', by_committee: true, ...o,
});

function newGate(over: Partial<Gate> = {}): Gate {
  return {
    kind: 'android', lang: 'he', appOnly: true, assets: [], bodies: [], gets: 0, failGets: 0, failed: 0,
    items: [
      it('i1', 'תאורת הלובי בערב', 'Lobby lights in the evening', { needs_approval: true }),
      it('i2', 'השקיית הגינה', 'Garden watering', { field: 'duration', kind: 'duration', value: 30, min: 10, max: 60, step: 5 }),
      it('i3', 'מזגן חדר הכושר', 'Gym air conditioning', { value: 1080, min: 1020, max: 1140, change: ch('c3', 'i3', 'failed', 1080, 1110, { reason: 'changed_outside' }) }),
      it('i4', 'תריס חדר הדיירים', 'Residents\' room shutter', { field: 'stop', value: 1200, min: 1140, max: 1260, change: ch('c4', 'i4', 'unknown', 1170, 1200) }),
    ],
    ...over,
  };
}

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function serve(page: Page, gate: Gate): Promise<void> {
  let session: string | null = null;
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    if (url.search) return json(route, 404, { code: 'not_found' });
    if (p === '/home/') return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(BUNDLE!, 'index.html')) });
    const asset = /^\/home\/assets\/([^/]+)$/.exec(p);
    if (asset) {
      gate.assets.push(asset[1]);
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    if (!p.startsWith('/home/api/')) return json(route, 404, { code: 'not_found' });
    const name = `${req.method()} ${p.slice('/home/api'.length)}`;
    const body = req.postData() ? JSON.parse(req.postData()!) as Record<string, unknown> : null;
    if (body) gate.bodies.push({ route: name, body });
    if (name === 'POST /session') {
      session = 's1';
      return json(route, 200, { session, expires_in: 900, device_id: 'd1' });
    }
    if (req.headers()['x-gate-session'] !== session) return json(route, 401, { code: 'session_required' });
    if (name === 'GET /me') {
      return json(route, 200, {
        device: { id: 'd1', kind: gate.kind, label: 'Pixel 7', paired_at: '2026-12-15T09:00:00Z' },
        cards: [{ id: 'c1', name: 'דנה לוי', role: 'committee_chair', building: 'מגדל האלה', unit: '23', lang: gate.lang }],
        consent: { asked: true, answer: 'yes' }, new_devices: 0, features: ['inquiries', 'committee'], committee: SEAT,
      });
    }
    if (name.startsWith('GET /inquiries')) return json(route, 200, { inquiries: [], options: [], photo: false, unread: 0 });
    if (name === 'GET /c/home') {
      return json(route, 200, { capacity: 'chair', building: 'מגדל האלה', can: SEAT.can, inquiries: { open: 0, new: 0 }, payments: null, messages: null });
    }
    if (name === 'GET /c/inquiries') return json(route, 200, { page: 0, pages: 1, open: 0, new: 0, items: [] });
    // ---------------------------------------------------------------- the committee item routes: the uniform not-found for a browser when only the app may
    if (!name.includes(' /c/items')) return json(route, 404, { code: 'not_found' });
    if (gate.appOnly && gate.kind !== 'android') return json(route, 404, { code: 'not_found' });
    if (name === 'GET /c/items') {
      gate.gets += 1;
      if (gate.failGets > 0) { // the phone lost its signal for a moment: the read never reaches the gate
        gate.failGets -= 1;
        gate.failed += 1;
        return route.abort('internetdisconnected');
      }
      // the executor: a queued change is made by the next read, an applying one too (the screen asks again while one is moving)
      for (const x of gate.items) {
        if (x.change && (x.change.state === 'queued' || x.change.state === 'applying') && x.change.requested_at !== 'now') {
          x.change = { ...x.change, state: 'applied', applied_at: '2027-03-01T08:01:00Z' };
          x.value = x.change.to;
          x.left_today -= 1;
          x.undo = x.change.kind === 'change' ? { change_id: x.change.id, to: x.change.from, until: '2027-03-02T08:01:00Z' } : null;
        } else if (x.change?.requested_at === 'now') x.change = { ...x.change, requested_at: '2027-03-01T08:00:30Z' };
      }
      return json(route, 200, { items: gate.items, per_day: 3, undo_hours: 24 });
    }
    const m = /^POST \/c\/items\/(i\d)\/(value|undo|withdraw)$/.exec(name);
    const x = m ? gate.items.find((i) => i.id === m[1]) : undefined;
    if (!m || !x) return json(route, 404, { code: 'not_found' });
    if (m[2] === 'value') {
      if (x.change && ['queued', 'waiting_approval', 'applying', 'unknown'].includes(x.change.state)) return json(route, 409, { code: 'change_pending' });
      if (body?.from !== x.value) return json(route, 409, { code: 'value_moved', current: x.value });
      const to = Number(body?.to);
      if (to < x.min || to > x.max) return json(route, 422, { code: 'out_of_bound' });
      x.change = ch(`n${gate.bodies.length}`, x.id, x.needs_approval ? 'waiting_approval' : 'queued', x.value, to,
        { requested_at: 'now', ...(x.needs_approval ? { wait_reason: 'approval_mode' } : {}) });
      x.undo = null;
      return json(route, 202, { change: x.change });
    }
    if (m[2] === 'undo') {
      if (!x.undo) return json(route, 409, { code: 'no_undo' });
      x.change = ch(`u${gate.bodies.length}`, x.id, 'queued', x.value, x.undo.to, { kind: 'undo', requested_at: 'now' });
      x.undo = null;
      return json(route, 202, { change: x.change });
    }
    if (!x.change || !['queued', 'waiting_approval'].includes(x.change.state)) return json(route, 404, { code: 'not_found' });
    x.change = { ...x.change, state: 'withdrawn', reason: 'by_member' };
    return json(route, 200, { change: x.change });
  });
}

async function open(page: Page, gate: Gate): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await serve(page, gate);
  await page.goto(`${ORIGIN}/home/`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
  await page.locator('nav [data-tab="committee"]').click();
  await expect(page.locator('[data-screen="committee"][data-view="home"]')).toBeVisible({ timeout: 15_000 });
}

const screen = (page: Page) => page.locator('[data-screen="committee"][data-view="items"]');

async function schedules(page: Page): Promise<void> {
  await page.locator('[data-screen="committee"] [data-action="schedules"]').click();
  await expect(screen(page).locator('[data-item], [data-schedules-blocked], .empty').first()).toBeVisible({ timeout: 15_000 });
}

/** No scroll either way (the screen fits the window), every control at least 44 px tall, no CSP refusal; the picture for the change note. */
async function fits(page: Page, info: TestInfo, name: string): Promise<void> {
  await page.waitForTimeout(200); // the part's answer and its redraw
  const r = await page.evaluate(() => {
    const small: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('button, input, select, [role="button"]'))) {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0 && b.height < 44) small.push(`${el.tagName} ${el.textContent?.trim().slice(0, 20)} ${Math.round(b.height)}`);
    }
    const d = document.documentElement;
    return { side: d.scrollWidth - window.innerWidth, down: d.scrollHeight - window.innerHeight, small, csp: (window as unknown as { __csp: string[] }).__csp };
  });
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `resident-${name}-${info.project.name}.png`) });
  expect(r.side, `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  expect(r.down, `${name}: fits the window without scrolling`).toBeLessThanOrEqual(0);
  expect(r.small, `${name}: touch targets`).toEqual([]);
  expect(r.csp, `${name}: no CSP refusal`).toEqual([]);
}

const sent = (gate: Gate, route: string) => gate.bodies.filter((b) => b.route === route).map((b) => b.body);

test.describe('TENANTS-COMMITTEE-SCHEDULES-UI-2750 the committee\'s schedule values on the residents\' page', () => {
  test('the row is there for a member who may change schedules; the part loads only when it is opened; one value to a screen', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    await expect(page.locator('[data-screen="committee"] [data-action="schedules"]')).toContainText('שינוי תזמונים');
    expect(gate.assets.filter((a) => a.startsWith('committee-schedules-'))).toEqual([]);
    await schedules(page);
    expect(gate.assets.filter((a) => a.startsWith('committee-schedules-'))).toHaveLength(1);
    const s = screen(page);
    await expect(s.locator('[data-item="i1"]')).toContainText('תאורת הלובי בערב');
    await expect(s.locator('[data-value]')).toHaveText('07:30');
    await expect(s.locator('[data-item="i1"]')).toContainText('בין 07:00 ל־09:00, בקפיצות של 15 דקות');
    await expect(s.locator('[data-action="check"]')).toBeDisabled(); // nothing changed yet
    await expect(s).toContainText('1 מתוך 4');
    await fits(page, info, '1-item');
    const saved = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k) ?? '').join('\n'));
    expect(saved).not.toMatch(/תאורת הלובי|"c\/items"|"committee"\s*:/);
  });

  test('the stepper stays inside the bound; the preview says it waits for the management; the request is pending, then withdrawn', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    await schedules(page);
    const s = screen(page);
    for (let i = 0; i < 6; i += 1) await s.locator('[data-action="more"]').click();
    await expect(s.locator('[data-value]')).toHaveText('09:00');
    await expect(s.locator('[data-action="more"]')).toBeDisabled(); // the top of the bound
    await s.locator('[data-action="less"]').click();
    await s.locator('[data-action="less"]').click();
    await expect(s.locator('[data-value]')).toHaveText('08:30');
    await s.locator('[data-action="check"]').click();
    await expect(s.locator('[data-review="i1"] [data-from-to]')).toHaveText('מ־07:30 ל־08:30');
    await expect(s.locator('[data-approval="waits"]')).toBeVisible();
    await fits(page, info, '2-review');
    await s.locator('[data-action="send"]').click();
    await expect(s.locator('[data-request="waiting_approval"]')).toBeVisible();
    await expect(s.locator('[data-request] .tag')).toHaveText('ממתינה');
    expect(sent(gate, 'POST /c/items/i1/value')[0]).toMatchObject({ from: 450, to: 510 });
    expect(String(sent(gate, 'POST /c/items/i1/value')[0].client_request_id)).toMatch(/^[0-9a-f]{16,}$/);
    await page.waitForTimeout(300);
    await expect(s.locator('[data-request]')).toContainText('ממתינה לאישור ההנהלה');
    await expect(s.locator('[data-request]')).toContainText('בבניין הזה כל שינוי ממתין להנהלה');
    await fits(page, info, '3-pending');
    await s.locator('[data-action="withdraw"]').click();
    await s.locator('[data-action="withdraw-confirm"]').click();
    await expect(s.locator('[data-request="withdrawn"]')).toBeVisible();
    await expect(s.locator('[data-request]')).toContainText('הוועד ביטל את הבקשה');
  });

  test('a change made right away: queued, then done when the gate carried it out; then undone within the window', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    await schedules(page);
    const s = screen(page);
    await s.locator('[data-action="next"]').click();
    await expect(s.locator('[data-item="i2"] [data-value]')).toHaveText('30 דקות');
    await s.locator('[data-action="more"]').click();
    await s.locator('[data-action="more"]').click();
    await expect(s.locator('[data-value]')).toHaveText('40 דקות');
    await s.locator('[data-action="check"]').click();
    await expect(s.locator('[data-approval="now"]')).toBeVisible();
    await s.locator('[data-action="send"]').click();
    // the screen asks the gate again while the request is being carried out: done, with the undo it offers now
    await expect(s.locator('[data-request="applied"]')).toBeVisible({ timeout: 15_000 });
    await expect(s.locator('[data-value]')).toHaveText('40 דקות');
    await expect(s.locator('[data-action="undo"]')).toContainText('להחזיר ל־30 דקות');
    await fits(page, info, '4-done');
    await s.locator('[data-action="undo"]').click();
    await expect.poll(() => sent(gate, 'POST /c/items/i2/undo').length).toBe(1);
    await expect(s.locator('[data-value]')).toHaveText('30 דקות', { timeout: 15_000 });
  });

  test('a failed request and an unknown outcome say why; no new request while the outcome is unknown', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    await schedules(page);
    const s = screen(page);
    await s.locator('[data-action="next"]').click();
    await s.locator('[data-action="next"]').click();
    await expect(s.locator('[data-request="failed"] .tag')).toHaveText('לא בוצעה');
    await expect(s.locator('[data-request]')).toContainText('ההנהלה תבדוק'); // review R7: the phone is not told what the management's side changed
    await fits(page, info, '5-failed');
    await s.locator('[data-action="next"]').click();
    await expect(s.locator('[data-request="unknown"] .tag')).toHaveText('לא ידוע');
    await expect(s.locator('[data-action="more"]')).toBeDisabled();
    await expect(s.locator('[data-action="check"]')).toBeDisabled();
    await fits(page, info, '6-unknown');
  });

  test('a phone the building does not let change schedules (a browser, the app only) reads that it works only from the app', async ({ page }, info) => {
    const gate = newGate({ kind: 'browser' });
    await open(page, gate);
    await schedules(page);
    await expect(screen(page).locator('[data-schedules-blocked="browser"]')).toContainText('רק מאפליקציית הדיירים');
    await fits(page, info, '7-app-only');
    await screen(page).locator('[data-action="back"]').click();
    await expect(page.locator('[data-screen="committee"][data-view="home"]')).toBeVisible();
  });
});

test.describe('TENANTS-COMMITTEE-SCHEDULES-UI-2750 in English', () => {
  test.use({ locale: 'en-GB' });
  test('the value, the bound, the preview and the request in English', async ({ page }, info) => {
    const gate = newGate({ lang: 'en' });
    await open(page, gate);
    await schedules(page);
    const s = screen(page);
    await expect(s.locator('[data-item="i1"]')).toContainText('Lobby lights in the evening');
    await expect(s.locator('[data-item="i1"]')).toContainText('Between 07:00 and 09:00, in steps of 15 minutes');
    await fits(page, info, '8-english');
    await s.locator('[data-action="more"]').click();
    await s.locator('[data-action="check"]').click();
    await expect(s.locator('[data-from-to]')).toHaveText('From 07:30 to 07:45');
    await expect(s.locator('[data-approval="waits"]')).toContainText('waits for the management');
    await fits(page, info, '9-english-review');
  });
});

// ---------------------------------------------------------------- the row's security review of 2026-12-20 (R3, R4)

/** The polling cap of the part (committee-schedules.ts POLL_CAP): the reads after the one that drew the screen. */
const POLL = 45;

/** Move the page's clock on, four seconds at a time, until the screen stops asking the gate (nine quiet steps: past the longest wait). */
async function tick(page: Page, gate: Gate, max = 200): Promise<void> {
  let idle = 0;
  for (let i = 0; i < max && idle < 9; i += 1) {
    const n = gate.gets;
    await page.clock.runFor(4_100);
    for (let k = 0; k < 10 && gate.gets === n; k += 1) await page.waitForTimeout(30);
    if (gate.gets === n) idle += 1;
    else { idle = 0; await page.waitForTimeout(40); } // the answer is drawn and the next read is set before the clock moves on
  }
}

test.describe('TENANTS-COMMITTEE-SCHEDULES-UI-2750 review: a request still moving, and a value the part does not know', () => {
  test('the screen asks the gate again at most 45 times, a failed read included, then offers a refresh', async ({ page }, info) => {
    await page.clock.install({ time: new Date('2027-03-01T08:00:00Z') });
    const gate = newGate();
    await open(page, gate);
    const start = gate.gets;
    await schedules(page);
    const s = screen(page);
    for (let i = 0; i < 3; i += 1) await s.locator('[data-action="next"]').click();
    await expect(s.locator('[data-request="unknown"]')).toBeVisible();
    gate.failGets = 1; // the next read fails: the screen keeps asking, a little later
    await tick(page, gate);
    expect(gate.failed).toBe(1);
    expect(gate.gets - start).toBe(1 + POLL);
    await expect(s.locator('[data-action="refresh"]')).toBeVisible();
    await expect(s.locator('[data-request="unknown"]')).toContainText('אפשר לרענן'); // no longer "checking again"
    await expect(s.locator('[data-request="unknown"]')).not.toContainText('בודקים שוב');
    await fits(page, info, '10-refresh');
    const n = gate.gets;
    await s.locator('[data-action="refresh"]').click();
    await expect.poll(() => gate.gets).toBe(n + 1);
    await expect(s.locator('[data-action="refresh"]')).toHaveCount(0);
    await expect(s.locator('[data-request="unknown"]')).toContainText('בודקים שוב');
  });

  test('the screen stops asking while another tab is shown, and reads the gate again on coming back', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-03-01T08:00:00Z') });
    const gate = newGate();
    await open(page, gate);
    await schedules(page);
    await expect(screen(page).locator('[data-item="i1"]')).toBeVisible();
    await page.locator('nav [data-tab="home"]').click();
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await page.clock.runFor(4_100); // a read due now finds the screen gone and stops
    await page.waitForTimeout(300);
    const left = gate.gets;
    for (let i = 0; i < 10; i += 1) {
      await page.clock.runFor(4_100);
      await page.waitForTimeout(60);
    }
    expect(gate.gets, 'no read while another tab is shown').toBe(left);
    await page.locator('nav [data-tab="committee"]').click();
    await expect(screen(page)).toBeVisible();
    await expect.poll(() => gate.gets, { message: 'coming back reads the gate again' }).toBe(left + 1);
    await page.clock.runFor(4_100);
    await expect.poll(() => gate.gets, { message: 'and asks again while a request is still moving' }).toBeGreaterThanOrEqual(left + 2);
  });

  test('a value of a field the part does not know reads "not available", without a stepper; the others stay reachable', async ({ page }, info) => {
    const gate = newGate();
    gate.items.push(it('i5', 'ערך מסוג חדש', 'A new kind of value', { field: 'weird' as unknown as Item['field'] }));
    gate.items.push(it('i6', 'שער החניה', 'Parking gate', { change: ch('c6', 'i6', 'held_by_server' as unknown as State, 450, 480) }));
    await open(page, gate);
    await schedules(page);
    const s = screen(page);
    for (let i = 0; i < 4; i += 1) await s.locator('[data-action="next"]').click();
    await expect(s.locator('[data-item="i5"]')).toContainText('ערך מסוג חדש');
    await expect(s.locator('[data-item="i5"] [data-value]')).toHaveText('לא זמין');
    await expect(s.locator('[data-action="more"], [data-action="less"], [data-action="check"]')).toHaveCount(0);
    await fits(page, info, '11-unknown-field');
    // a request state the part has no words for: its group's word only, never the server's own word
    await s.locator('[data-action="next"]').click();
    await expect(s.locator('[data-request]')).toContainText('לא בוצעה');
    await expect(s.locator('[data-request]')).not.toContainText('held_by_server');
    await s.locator('[data-action="prev"]').click();
    await s.locator('[data-action="prev"]').click();
    await expect(s.locator('[data-item="i4"]')).toBeVisible();
  });
});
