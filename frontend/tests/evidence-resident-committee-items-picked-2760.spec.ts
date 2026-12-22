import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';

// TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760 evidence: a committee member of two buildings opens the schedule changes in the building
// picked on the committee home - from the BUILT residents' bundle (npm run build:resident -> frontend/dist-resident, or
// SW_RESIDENT_BUNDLE), served by route interception on an invented https origin with the public listener's headers. A small in-memory
// gate answers the committee routes for the building each request names (`X-Gate-Committee`), like gate_committee.py and
// gate_committee_items.py: that building's values only, the uniform not-found for a seat that may not change schedules, for an item of
// the other building and for a request that names none. Every screen fits the window without scrolling (360 x 640 included), every
// control at least 44 px, no CSP refusal; the header names the picked building. No device, no server: invented data only.
// Screenshots in docs/design/evidence/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760/ (phone-360, phone-412, tablet).
//   npm run build:resident && npx playwright test -c playwright.resident-committee-items-picked.config.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760');
const ORIGIN = 'https://res-items.arx.example.test';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

interface Change { id: string; item_id: string; kind: 'change'; state: string; from: number; to: number; requested_at: string; by_committee: boolean; wait_reason?: string }
interface Item {
  id: string; name_he: string; name_en: string; field: string; kind: 'time' | 'duration'; value: number; min: number; max: number; step: number;
  state: string; needs_approval: boolean; left_today: number; change: Change | null; undo: null;
}
interface Place { id: string; name: string; schedules: boolean; items: Item[] }
interface Gate {
  lang: 'he' | 'en'; places: Place[];
  /** every committee item request with the building it named (`-` for none) */
  asked: string[];
  /** a building whose list waits: the answer is made when the request arrives and sent when the test lets it go */
  slow: { building: string; let: Promise<void> } | null;
}

const item = (id: string, he: string, en: string, o: Partial<Item> = {}): Item => ({
  id, name_he: he, name_en: en, field: 'start', kind: 'time', value: 450, min: 420, max: 540, step: 15, state: 'active', needs_approval: true,
  left_today: 3, change: null, undo: null, ...o,
});
const A_NAME = 'מגדל האלה';
const B_NAME = 'בית הדקל, רחוב הנרקיסים 14';

function newGate(over: Partial<Gate> = {}): Gate {
  return {
    lang: 'he', asked: [], slow: null,
    places: [
      { id: 'b1', name: A_NAME, schedules: true, items: [item('i1', 'תאורת הלובי בערב', 'Lobby lights in the evening'),
        item('i2', 'השקיית הגינה', 'Garden watering', { field: 'duration', kind: 'duration', value: 30, min: 10, max: 60, step: 5 })] },
      { id: 'b2', name: B_NAME, schedules: true, items: [item('i8', 'תריס חדר הכושר', 'Gym shutter', { value: 420, min: 360, max: 480, step: 30 })] },
    ],
    ...over,
  };
}

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });
const canOf = (p: Place) => ({ inquiries: true, messages: false, payments: false, schedules: p.schedules });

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
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    if (!p.startsWith('/home/api/')) return json(route, 404, { code: 'not_found' });
    const name = `${req.method()} ${p.slice('/home/api'.length)}`;
    if (name === 'POST /session') {
      session = 's1';
      return json(route, 200, { session, expires_in: 900, device_id: 'd1' });
    }
    if (req.headers()['x-gate-session'] !== session) return json(route, 401, { code: 'session_required' });
    if (name === 'GET /me') {
      const places = gate.places.map((b) => ({ id: b.id, name: b.name, state: 'on', capacity: b.schedules ? 'chair' : 'member', can: canOf(b) }));
      return json(route, 200, {
        device: { id: 'd1', kind: 'android', label: 'Pixel 7', paired_at: '2026-12-15T09:00:00Z' },
        cards: gate.places.map((b, i) => ({ id: `c${i + 1}`, name: 'דנה לוי', role: 'committee_chair', building: b.name, unit: i ? '6' : '23', lang: gate.lang })),
        consent: { asked: true, answer: 'yes' }, new_devices: 0, features: ['inquiries', 'committee'],
        committee: { state: 'on', capacity: places[0].capacity, can: places[0].can, buildings: places },
      });
    }
    if (name.startsWith('GET /inquiries')) return json(route, 200, { inquiries: [], options: [], photo: false, unread: 0 });
    // ---------------------------------------------------------------- the committee routes: the seat of the named building, else the uniform not-found
    const named = req.headers()['x-gate-committee'];
    if (name.includes(' /c/items')) gate.asked.push(`${name}@${named ?? '-'}`);
    const seat = gate.places.find((b) => b.id === named);
    if (!seat || !name.includes(' /c/')) return json(route, 404, { code: 'not_found' });
    if (name === 'GET /c/home') return json(route, 200, { capacity: 'chair', building: seat.name, can: canOf(seat), inquiries: { open: 0, new: 0 }, payments: null, messages: null });
    if (!name.includes(' /c/items') || !seat.schedules) return json(route, 404, { code: 'not_found' });
    if (name === 'GET /c/items') {
      const answer = structuredClone({ items: seat.items, per_day: 3, undo_hours: 24 });
      if (gate.slow?.building === seat.id) await gate.slow.let;
      return json(route, 200, answer);
    }
    const m = /^POST \/c\/items\/(i\d)\/value$/.exec(name);
    const x = m ? seat.items.find((i) => i.id === m[1]) : undefined;
    if (!x) return json(route, 404, { code: 'not_found' });
    const body = JSON.parse(req.postData() ?? '{}') as { to?: number };
    x.change = { id: 'n1', item_id: x.id, kind: 'change', state: 'waiting_approval', from: x.value, to: Number(body.to), requested_at: '2027-03-01T08:00:00Z', by_committee: true, wait_reason: 'approval_mode' };
    return json(route, 202, { change: x.change });
  });
}

const screen = (page: Page) => page.locator('[data-screen="committee"][data-view="items"]');
const home = (page: Page) => page.locator('[data-screen="committee"][data-view="home"]');
const heading = (page: Page) => page.locator('header.top h1');
const row = (page: Page) => home(page).locator('[data-action="schedules"]');

async function open(page: Page, gate: Gate): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await serve(page, gate);
  await page.goto(`${ORIGIN}/home/`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
  await page.locator('nav [data-tab="committee"]').click();
  await expect(home(page)).toBeVisible({ timeout: 15_000 });
}

/** The committee home's picker: another building, and its home drawn. */
async function pick(page: Page, id: string, name: string): Promise<void> {
  await home(page).locator(`[data-building="${id}"]`).click();
  await expect(home(page).locator(`[data-building="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
  await expect(heading(page)).toHaveText(name);
  await expect(home(page).locator('[data-action="inquiries"]')).toBeVisible();
}

/** No scroll either way, every control at least 44 px tall, no CSP refusal; the picture for the change note. */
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
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`) });
  expect(r.side, `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  expect(r.down, `${name}: fits the window without scrolling`).toBeLessThanOrEqual(0);
  expect(r.small, `${name}: touch targets`).toEqual([]);
  expect(r.csp, `${name}: no CSP refusal`).toEqual([]);
}

test.describe('TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760 the schedule changes of the picked building', () => {
  test('building A\'s values, then building B\'s after the pick; the header and every request name the building the values are of', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    await row(page).click();
    const s = screen(page);
    await expect(s.locator('[data-item="i1"]')).toContainText('תאורת הלובי בערב');
    await expect(s).toContainText('1 מתוך 2'); // building A's two values, not the number's three
    await expect(heading(page)).toHaveText(A_NAME);
    await fits(page, info, '1-building-a');
    await s.locator('[data-action="more"]').click(); // chosen in building A, never sent
    await s.locator('[data-action="back"]').click();
    const from = gate.asked.length;
    expect([...new Set(gate.asked)]).toEqual(['GET /c/items@b1']);

    await pick(page, 'b2', B_NAME);
    await row(page).click();
    await expect(s.locator('[data-item="i8"]')).toContainText('תריס חדר הכושר');
    await expect(s.locator('[data-item]')).toHaveCount(1);
    await expect(s.locator('[data-value]')).toHaveText('07:00'); // its own value: no draft of building A
    await expect(s.locator('[data-action="next"]')).toHaveCount(0); // one value in building B
    await expect(s).not.toContainText('תאורת הלובי');
    await expect(heading(page)).toHaveText(B_NAME);
    await fits(page, info, '2-building-b');

    await s.locator('[data-action="more"]').click();
    await s.locator('[data-action="check"]').click();
    await expect(s.locator('[data-review="i8"] [data-from-to]')).toHaveText('מ־07:00 ל־07:30');
    await expect(s.locator('[data-review="i8"] [data-where="b2"]')).toHaveText(`הבניין: ${B_NAME}`); // SCREEN-FIXES-2780: in the check itself too
    await expect(heading(page)).toHaveText(B_NAME);
    await fits(page, info, '3-review-building-b');
    await s.locator('[data-action="send"]').click();
    await expect(s.locator('[data-request="waiting_approval"]')).toBeVisible();
    expect(gate.asked.slice(from).every((x) => x.endsWith('@b2')), gate.asked.slice(from).join(', ')).toBe(true);
    expect(gate.asked).toContain('POST /c/items/i8/value@b2');
    expect(gate.places[0].items.every((x) => x.change === null), 'nothing was asked in building A').toBe(true);
  });

  // SCREEN-FIXES-2780: the check with the longest names: the building's line takes the lines it needs, and the screen still fits
  test('the check before sending with a long building name and a long value name still fits', async ({ page }, info) => {
    const gate = newGate();
    const long = 'מתחם המגורים שדרות הנרקיסים והיסמין, בניין צפוני 14 ב׳, כניסה מזרחית';
    gate.places[1].name = long;
    gate.places[1].items = [item('i8', 'תריס חשמלי ותאורה בחדר הכושר ובמסדרון הצמוד אליו', 'Gym shutter', { value: 420, min: 360, max: 480, step: 30 })];
    await open(page, gate);
    await pick(page, 'b2', long);
    await row(page).click();
    const s = screen(page);
    await s.locator('[data-action="more"]').click();
    await s.locator('[data-action="check"]').click();
    const where = s.locator('[data-review="i8"] [data-where="b2"]');
    await expect(where).toHaveText(`הבניין: ${long}`);
    await settle(page);
    expect(await where.evaluate((el) => el.scrollWidth - el.clientWidth), 'the whole name is readable').toBeLessThanOrEqual(0);
    await fits(page, info, '6-review-long-names');
  });

  test('building A\'s list that lands after building B was opened is not drawn', async ({ page }) => {
    const gate = newGate();
    await open(page, gate);
    let release = (): void => {};
    gate.slow = { building: 'b1', let: new Promise<void>((r) => { release = r; }) };
    await row(page).click();
    const s = screen(page);
    await expect.poll(() => gate.asked.length).toBe(1);
    await expect(s.locator('[data-item]')).toHaveCount(0);
    await s.locator('[data-action="back"]').click();
    await pick(page, 'b2', B_NAME);
    await row(page).click();
    await expect(s.locator('[data-item="i8"]')).toBeVisible();
    const late = page.waitForResponse((r) => r.url().endsWith('/api/c/items'));
    release();
    expect((await (await late).json() as { items: Item[] }).items.map((x) => x.id)).toEqual(['i1', 'i2']);
    await page.waitForTimeout(300);
    await expect(s.locator('[data-item="i8"]')).toBeVisible();
    await expect(s).not.toContainText('תאורת הלובי');
  });

  test('a seat that may change schedules in building A only: building B offers none, and a right taken back there leads to its home', async ({ page }) => {
    const gate = newGate();
    gate.places[1].schedules = false;
    await open(page, gate);
    await expect(row(page)).toBeVisible();
    await pick(page, 'b2', B_NAME);
    await expect(row(page)).toHaveCount(0);
    // the management lets building B's committee change schedules, and takes it back while its home is on the screen
    gate.places[1].schedules = true;
    await pick(page, 'b1', A_NAME);
    await pick(page, 'b2', B_NAME);
    await expect(row(page)).toBeVisible();
    gate.places[1].schedules = false;
    await row(page).click();
    await expect(home(page)).toBeVisible({ timeout: 15_000 });
    await expect(heading(page)).toHaveText(B_NAME);
    await expect(home(page).locator('[data-action="inquiries"]')).toBeVisible();
    await expect(row(page)).toHaveCount(0);
    expect(gate.asked.every((x) => x === 'GET /c/items@b2'), gate.asked.join(', ')).toBe(true);
  });
});

test.describe('TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760 in English', () => {
  test.use({ locale: 'en-GB' });
  test('the picked building\'s value and its review; the building\'s Hebrew name in the header', async ({ page }, info) => {
    const gate = newGate({ lang: 'en' });
    await open(page, gate);
    await pick(page, 'b2', B_NAME);
    await row(page).click();
    const s = screen(page);
    await expect(s.locator('[data-item="i8"]')).toContainText('Gym shutter');
    await expect(s.locator('[data-item="i8"]')).toContainText('Between 06:00 and 08:00, in steps of 30 minutes');
    await expect(heading(page)).toHaveText(B_NAME);
    await fits(page, info, '4-building-b-en');
    await s.locator('[data-action="less"]').click();
    await s.locator('[data-action="check"]').click();
    await expect(s.locator('[data-from-to]')).toHaveText('From 07:00 to 06:30');
    await expect(s.locator('[data-review="i8"] [data-where="b2"]')).toHaveText(`Building: ${B_NAME}`); // SCREEN-FIXES-2780
    await fits(page, info, '5-review-building-b-en');
    expect([...new Set(gate.asked)]).toEqual(['GET /c/items@b2']);
  });
});
