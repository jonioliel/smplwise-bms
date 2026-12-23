import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';

// TENANTS-COMMITTEE-MODE-REDRAW-2750 evidence: committee mode of the residents' page from its BUILT bundle (npm run build:resident ->
// frontend/dist-resident, or SW_RESIDENT_BUNDLE), served by route interception on an invented https origin with the public listener's
// headers, and a small in-memory gate whose answers the spec can hold back and let go. A gate answer lands while the member is in the
// middle of something: an open confirm step stays open with its focus, a text box keeps the focus and what is typed, a press that started
// before the answer lands once after it, and an identical answer changes nothing on the page (a MutationObserver counts). Invented data.
//   npm run build:resident && npx playwright test -c playwright.resident-committee-redraw.config.ts --workers=1
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const OUT = path.resolve(HERE, '../test-results/committee-redraw-2750');
const ORIGIN = 'https://res-committee-redraw.arx.example.test';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

interface Msg { id: string; author: 'resident' | 'committee'; mine: boolean; text: string; at: string; photo: null }
interface Inq { id: string; subject: string; unit: string; name: string; state: string; own: boolean; updated_at: string; revision: number; messages: Msg[] }
interface Gate {
  inquiries: Inq[];
  left: number;
  bodies: Array<{ route: string; body: Record<string, unknown> }>;
  /** a route whose next answer waits: `arrived` when the request came, the answer leaves on `release()` */
  holds: Map<string, { arrive(): void; go: Promise<void> }>;
}

const SEAT = { state: 'on', capacity: 'chair', can: { inquiries: true, messages: true, payments: true, schedules: false } };

function newGate(): Gate {
  const inquiries: Inq[] = [
    { id: 'q1', subject: 'נזילה בחדר המדרגות בקומה השלישית', unit: '4', name: 'יעל כהן', state: 'open', own: false, updated_at: '2027-02-27T08:00:00Z', revision: 1, messages: [
      { id: 'm1', author: 'resident', mine: false, text: 'כבר שבועיים יש נזילה מהתקרה ליד דלת הכניסה לחדר המדרגות.', at: '2027-02-27T07:30:00Z', photo: null },
      { id: 'm2', author: 'committee', mine: false, text: 'קיבלנו, נבדוק מחר בבוקר.', at: '2027-02-27T09:00:00Z', photo: null },
      { id: 'm3', author: 'resident', mine: false, text: 'תודה רבה! עדיין מטפטף.', at: '2027-02-27T18:10:00Z', photo: null },
    ] },
    { id: 'q2', subject: 'המעלית נתקעת בין הקומות', unit: '7', name: 'משה לוי', state: 'new', own: false, updated_at: '2027-02-26T08:00:00Z', revision: 1, messages: [
      { id: 'm4', author: 'resident', mine: false, text: 'המעלית נתקעה שוב הבוקר.', at: '2027-02-26T07:30:00Z', photo: null },
    ] },
  ];
  return { inquiries, left: 2, bodies: [], holds: new Map() };
}

/** Holds the next answer of one route until `release()`; `arrived` resolves when its request reached the gate. */
function hold(gate: Gate, name: string): { arrived: Promise<void>; release(): void } {
  let release = (): void => {};
  let arrive = (): void => {};
  const go = new Promise<void>((r) => { release = r; });
  const arrived = new Promise<void>((r) => { arrive = r; });
  gate.holds.set(name, { arrive, go });
  return { arrived, release };
}

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });
const item = (q: Inq): Omit<Inq, 'messages'> => {
  const { messages, ...rest } = q;
  void messages;
  return rest;
};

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
    const body = req.postData() ? JSON.parse(req.postData()!) as Record<string, unknown> : null;
    if (body) gate.bodies.push({ route: name, body });
    const held = gate.holds.get(name);
    if (held) {
      gate.holds.delete(name);
      held.arrive();
      await held.go;
    }
    if (name === 'POST /session') {
      session = 's1';
      return json(route, 200, { session, expires_in: 900, device_id: 'd1' });
    }
    if (req.headers()['x-gate-session'] !== session) return json(route, 401, { code: 'session_required' });
    if (name === 'GET /me') {
      return json(route, 200, {
        device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: '2026-12-15T09:00:00Z' },
        cards: [{ id: 'c1', name: 'דנה לוי', role: 'committee_chair', building: 'מגדל האלה', unit: '23', lang: 'he' }],
        consent: { asked: true, answer: 'yes' }, new_devices: 0, features: ['inquiries', 'payments', 'committee'], committee: SEAT,
      });
    }
    if (name.startsWith('GET /inquiries') || name.startsWith('GET /charges')) return json(route, 200, name.startsWith('GET /charges') ? { charges: [], can_report: true } : { inquiries: [], options: [], photo: false, unread: 0 });
    const open = gate.inquiries.filter((i) => i.state !== 'closed');
    if (name === 'GET /c/home') {
      return json(route, 200, { capacity: 'chair', building: 'מגדל האלה', can: SEAT.can, inquiries: { open: open.length, new: open.filter((i) => i.state === 'new').length },
        payments: { reported: 0 }, messages: { left: gate.left, per_day: 2 } });
    }
    if (name === 'GET /c/inquiries') return json(route, 200, { page: 0, pages: 1, open: open.length, new: open.filter((i) => i.state === 'new').length, items: open.map(item) });
    const one = /^(GET|POST) \/c\/inquiries\/(q\d+)(?:\/(close))?$/.exec(name);
    if (one) {
      const q = gate.inquiries.find((i) => i.id === one[2]);
      if (!q) return json(route, 404, { code: 'not_found' });
      if (one[3]) {
        if (body?.revision !== q.revision) return json(route, 409, { code: 'inquiry_moved' });
        q.revision += 1;
        q.state = 'closed';
      }
      return json(route, 200, { inquiry: item(q), messages: q.messages });
    }
    if (name === 'GET /c/messages') return json(route, 200, { messages: [], left: gate.left, per_day: 2 });
    if (name === 'POST /c/message/preview') {
      return json(route, 200, { people: 41, units: 24, in_app: 18, by_whatsapp: 21, not_reached: [], token: `${'a'.repeat(32)}.${'b'.repeat(16)}`, left: gate.left, per_day: 2 });
    }
    return json(route, 404, { code: 'not_found' });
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
  await expect(page.locator('[data-screen="committee"][data-view="home"] [data-action="inquiries"]')).toBeVisible({ timeout: 15_000 });
}

/** Counts every change inside the committee section from now on (window.__changes). */
const watch = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __changes: number; __watch?: MutationObserver };
  w.__watch?.disconnect();
  w.__changes = 0;
  w.__watch = new MutationObserver((records) => { w.__changes += records.length; });
  w.__watch.observe(document.querySelector('[data-screen="committee"]')!, { subtree: true, childList: true, attributes: true, characterData: true });
});
const changes = (page: Page) => page.evaluate(() => (window as unknown as { __changes: number }).__changes);
/** marks the nodes a selector matches now; `marked` says how many of the nodes it matches later carry the mark (the same nodes) */
const mark = (page: Page, selector: string) => page.evaluate((s) => document.querySelectorAll(s).forEach((n) => { (n as unknown as { __seen: boolean }).__seen = true; }), selector);
const marked = (page: Page, selector: string) => page.evaluate((s) => Array.from(document.querySelectorAll(s)).filter((n) => (n as unknown as { __seen?: boolean }).__seen).length, selector);
const focused = (page: Page) => page.evaluate(() => {
  const a = document.activeElement;
  return a ? a.getAttribute('data-action') ?? a.getAttribute('data-field') ?? a.tagName : null;
});

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const r = await page.evaluate(() => ({ side: document.documentElement.scrollWidth - window.innerWidth, csp: (window as unknown as { __csp: string[] }).__csp }));
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`) });
  expect(r.side, `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  expect(r.csp, `${name}: no CSP refusal`).toEqual([]);
}

const sent = (gate: Gate, route: string) => gate.bodies.filter((b) => b.route === route).map((b) => b.body);

test.describe('TENANTS-COMMITTEE-MODE-REDRAW-2750 a gate answer draws only what changed', () => {
  test('a read again lands while the confirm step is open: the step, its focus and the messages stay; nothing on the page changes', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    await page.locator('[data-action="inquiries"]').click();
    await page.locator('[data-view="inq"] [data-action="open"]').first().click();
    const c = page.locator('[data-screen="committee"][data-view="conv"]');
    await expect(c.locator('[data-msg]')).toHaveCount(2);
    await mark(page, '[data-screen="committee"] [data-msg], [data-screen="committee"] .cm-bar h2');
    gate.inquiries[0].revision = 2; // another member wrote meanwhile; what the screen shows is the same
    const again = hold(gate, 'GET /c/inquiries/q1');
    await c.locator('[data-action="close"]').click();
    await c.locator('[data-action="close-confirm"]').click();
    await expect(c).toContainText('הפריט השתנה בינתיים');
    await again.arrived;
    // while the gate is asked again the conversation stays on the screen, the same nodes
    await expect(c.locator('[data-msg]')).toHaveCount(2);
    expect(await marked(page, '[data-screen="committee"] [data-msg]')).toBe(2);
    await c.locator('[data-action="close"]').click();
    await c.locator('[data-action="close-confirm"]').focus();
    await watch(page);
    const answered = page.waitForResponse((r) => r.url().endsWith('/home/api/c/inquiries/q1'));
    again.release();
    await answered;
    await page.waitForTimeout(300); // the answer is drawn (or would be)
    expect(await changes(page), 'an identical answer changes nothing on the page').toBe(0);
    await expect(c.locator('[data-action="close-confirm"]'), 'the open confirm step stays open').toBeVisible();
    expect(await focused(page), 'the focus stays on the confirm').toBe('close-confirm');
    expect(await marked(page, '[data-screen="committee"] [data-msg], [data-screen="committee"] .cm-bar h2')).toBe(3);
    await shot(page, info, '1-confirm-kept');
    await c.locator('[data-action="close-confirm"]').click();
    await expect(c).toContainText('הפנייה סגורה');
    const close = sent(gate, 'POST /c/inquiries/q1/close');
    expect(close.map((b) => b.revision)).toEqual([1, 2]); // the second press carried the answer's revision
    expect(await marked(page, '[data-screen="committee"] [data-msg]'), 'closing changed the state, not the messages').toBe(2);
  });

  test('an answer lands while the member types and while a press is down: the focus and the text stay, the press lands once', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    let line = hold(gate, 'GET /c/messages');
    await page.locator('[data-action="message"]').click();
    const compose = page.locator('[data-screen="committee"][data-view="compose"]');
    await line.arrived;
    const title = compose.locator('[data-field="title"]');
    await title.click();
    await page.keyboard.type('המים יופסקו');
    let answered = page.waitForResponse((r) => r.url().endsWith('/home/api/c/messages'));
    line.release();
    await answered;
    await expect(compose).toContainText('נשארו היום 2 מתוך 2');
    expect(await focused(page), 'the focus stays in the title').toBe('title');
    await page.keyboard.type(' ביום שלישי');
    await expect(title).toHaveValue('המים יופסקו ביום שלישי');
    await shot(page, info, '2-typing-kept');
    // again, with a press: down before the answer, up after it
    await compose.locator('[data-action="back"]').click();
    line = hold(gate, 'GET /c/messages');
    await page.locator('[data-action="message"]').click();
    await line.arrived;
    await expect(title).toHaveValue('המים יופסקו ביום שלישי'); // the draft is kept between the screens, as before
    await settle(page);
    const box = await compose.locator('[data-action="preview"]').boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    answered = page.waitForResponse((r) => r.url().endsWith('/home/api/c/messages'));
    line.release();
    await answered;
    await expect(compose).toContainText('נשארו היום 2 מתוך 2');
    await page.mouse.up();
    await expect(page.locator('[data-screen="committee"][data-view="preview"]')).toContainText('תגיע ל-41 אנשים ב-24 יחידות');
    expect(sent(gate, 'POST /c/message/preview'), 'one press, one request').toHaveLength(1);
    expect(sent(gate, 'POST /c/message/preview')[0]).toMatchObject({ title: 'המים יופסקו ביום שלישי' });
    await shot(page, info, '3-press-landed');
  });
});
