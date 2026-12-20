import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// RESIDENT-FRAME-REDRAW-2760 evidence: the residents' page from its BUILT bundle (npm run build:resident -> frontend/dist-resident, or
// SW_RESIDENT_BUNDLE), served by route interception on an invented https origin with the public listener's headers, and a small in-memory
// gate whose answers the spec can hold back and let go. An answer of `me` lands while the resident is in the middle of something: a press
// on the bottom bar that started before it lands once after it, an open confirm step stays open with its focus, a text box keeps the
// focus and what is typed - and the header and the bottom bar do not change at all (a MutationObserver counts). Hebrew and English.
// Invented data.
//   npm run build:resident && npx playwright test -c playwright.resident-frame-redraw.config.ts --workers=1
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const OUT = path.resolve(HERE, '../test-results/frame-redraw-2760');
const ORIGIN = 'https://res-frame-redraw.arx.example.test';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

type Lang = 'he' | 'en';
interface Said { id: string; author: 'resident' | 'committee'; text: string; at: string; photo: null }
interface Gate {
  lang: Lang;
  newDevices: number;
  consent: 'yes' | 'no';
  said: Said[];
  calls: string[];
  bodies: Array<{ route: string; body: Record<string, unknown> }>;
  /** a route whose next answer waits: `arrived` when the request came, the answer leaves on `release()` */
  holds: Map<string, { arrive(): void; go: Promise<void> }>;
}

const newGate = (lang: Lang, newDevices = 0): Gate => ({
  lang, newDevices, consent: 'yes', calls: [], bodies: [], holds: new Map(),
  said: [
    { id: 'a1', author: 'resident', text: lang === 'he' ? 'יש נזילה בחדר המדרגות ליד הכניסה.' : 'There is a leak in the stairwell by the entrance.', at: '2026-12-18T08:00:00Z', photo: null },
    { id: 'a2', author: 'committee', text: lang === 'he' ? 'קיבלנו, נבדוק מחר בבוקר.' : 'Noted, we will check tomorrow morning.', at: '2026-12-18T09:00:00Z', photo: null },
  ],
});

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

async function serve(page: Page, gate: Gate): Promise<void> {
  let session: string | null = null;
  const he = gate.lang === 'he';
  const row = () => ({ id: 'q1', card_id: 'c1', to: 'committee', subject: he ? 'נזילה בחדר המדרגות' : 'A leak in the stairwell', state: 'answered', ticket: null,
    created_at: '2026-12-18T08:00:00Z', updated_at: '2026-12-18T09:00:00Z', unread: false });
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
    gate.calls.push(name);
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
    switch (name) {
      case 'GET /me':
        return json(route, 200, {
          device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: '2026-12-15T09:00:00Z' },
          cards: [{ id: 'c1', name: he ? 'דנה לוי' : 'Dana Levi', role: 'tenant', building: he ? 'מגדל האלה' : 'Oak Tower', unit: '23', lang: gate.lang }],
          consent: { asked: false, answer: gate.consent }, consent_editable: true, new_devices: gate.newDevices, features: ['messages', 'inquiries', 'payments'],
        });
      case 'POST /devices/seen':
        gate.newDevices = 0;
        return json(route, 200, { ok: true });
      case 'POST /consent':
        gate.consent = body?.answer === 'no' ? 'no' : 'yes';
        return json(route, 200, { ok: true });
      case 'POST /signout':
        return json(route, 200, { ok: true });
      case 'GET /messages':
        return json(route, 200, { messages: [{ id: 'm1', title: he ? 'הפסקת מים מחר' : 'No water tomorrow', body: he ? 'בין 09:00 ל-12:00.' : 'From 09:00 to 12:00.', urgent: true,
          author: 'management', building: he ? 'מגדל האלה' : 'Oak Tower', sent_at: '2026-12-19T09:00:00Z', read: false, read_at: null, reminded_at: null }], next: null });
      case 'GET /charges':
        return json(route, 200, { charges: [], can_report: true });
      case 'GET /inquiries':
        return json(route, 200, { inquiries: [row()], options: [{ card_id: 'c1', building: he ? 'מגדל האלה' : 'Oak Tower', unit: '23', to: ['committee'] }], photo: false, unread: 0 });
      case 'GET /inquiries/q1':
        return json(route, 200, { inquiry: row(), messages: gate.said });
      case 'POST /inquiries/q1/reply':
        gate.said = [...gate.said, { id: `a${gate.said.length + 1}`, author: 'resident', text: String(body?.text ?? ''), at: '2026-12-20T09:00:00Z', photo: null }];
        return json(route, 200, { ok: true });
      default:
        return json(route, 404, { code: 'not_found' });
    }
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
  await expect(page.locator('html')).toHaveAttribute('lang', gate.lang);
}

/** Counts every change in the frame's header and bottom bar from now on (window.__frame). */
const watchFrame = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __frame: number; __watch?: MutationObserver };
  w.__watch?.disconnect();
  w.__frame = 0;
  w.__watch = new MutationObserver((records) => { w.__frame += records.length; });
  for (const el of document.querySelectorAll('header.top, nav.tabs')) w.__watch.observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
});
const frameChanges = (page: Page) => page.evaluate(() => (window as unknown as { __frame: number }).__frame);
/** marks the nodes a selector matches now; `marked` says how many of the nodes it matches later carry the mark (the same nodes) */
const mark = (page: Page, selector: string) => page.evaluate((s) => document.querySelectorAll(s).forEach((n) => { (n as unknown as { __seen: boolean }).__seen = true; }), selector);
const marked = (page: Page, selector: string) => page.evaluate((s) => Array.from(document.querySelectorAll(s)).filter((n) => (n as unknown as { __seen?: boolean }).__seen).length, selector);
const focused = (page: Page) => page.evaluate(() => {
  const a = document.activeElement;
  return a ? a.getAttribute('data-action') ?? a.getAttribute('data-field') ?? a.getAttribute('data-tab') ?? a.tagName : null;
});
const FRAME = 'header.top h1, header.top .units, nav.tabs button';

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const r = await page.evaluate(() => ({ side: document.documentElement.scrollWidth - window.innerWidth, csp: (window as unknown as { __csp: string[] }).__csp }));
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`) });
  expect(r.side, `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  expect(r.csp, `${name}: no CSP refusal`).toEqual([]);
}

/** A press of a real finger: down on the element, `between` runs, up where the element was. */
async function pressAcross(page: Page, selector: string, between: () => Promise<void>): Promise<void> {
  const box = await page.locator(selector).boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await between();
  await page.mouse.up();
}

for (const lang of ['he', 'en'] as const) {
  test.describe(`RESIDENT-FRAME-REDRAW-2760 the frame draws only what changed (${lang})`, () => {
    test(`${lang}: an answer of me lands while a press on the bottom bar is down - the press lands once, the frame does not change`, async ({ page }, info) => {
      const gate = newGate(lang, 1);
      await open(page, gate);
      await expect(page.locator('[data-card="messages"] [data-item="m1"]')).toBeVisible();
      await mark(page, FRAME);
      const me = hold(gate, 'GET /me');
      await page.locator('[data-card="new-device"] [data-action="seen"]').click();
      await me.arrived;
      await watchFrame(page);
      const answered = page.waitForResponse((r) => r.url().endsWith('/home/api/me'));
      await pressAcross(page, 'nav.tabs [data-tab="settings"]', async () => {
        me.release();
        await answered;
        await expect(page.locator('[data-card="new-device"]'), 'the answer is drawn').toHaveCount(0);
      });
      await expect(page.locator('[data-screen="settings"]'), 'the press landed').toBeVisible();
      await expect(page.locator('nav.tabs [data-tab="settings"]')).toHaveAttribute('aria-current', 'page');
      expect(await marked(page, FRAME), 'the header and the bottom bar are the nodes drawn before').toBe(await page.locator(FRAME).count());
      await shot(page, info, `1-press-landed-${lang}`);
    });

    test(`${lang}: an open confirm step and a text box keep their focus while answers land`, async ({ page }, info) => {
      const gate = newGate(lang);
      await open(page, gate);
      await page.locator('nav.tabs [data-tab="settings"]').click();
      const me = hold(gate, 'GET /me');
      await page.locator('[data-action="consent-switch"]').click();
      await me.arrived;
      await page.locator('[data-action="signout"]').click();
      await expect(page.locator('[data-action="signout-confirm"]')).toBeFocused();
      await mark(page, `${FRAME}, [data-action="signout-confirm"]`);
      await watchFrame(page);
      const answered = page.waitForResponse((r) => r.url().endsWith('/home/api/me'));
      me.release();
      await answered;
      await expect(page.locator('[data-action="consent-switch"]')).toHaveAttribute('aria-checked', 'false');
      await expect(page.locator('[data-action="signout-confirm"]'), 'the confirm step stays open').toBeVisible();
      expect(await focused(page), 'the focus stays on the confirm').toBe('signout-confirm');
      expect(await marked(page, `${FRAME}, [data-action="signout-confirm"]`)).toBe(await page.locator(`${FRAME}, [data-action="signout-confirm"]`).count());
      expect(await frameChanges(page), 'an answer that changed no word of the frame changes nothing in it').toBe(0);
      await shot(page, info, `2-confirm-kept-${lang}`);
      await page.locator('[data-action="signout-cancel"]').click();
      // a reply typed while the gate answers: the box keeps the focus and the text; a sent reply leaves the box
      await page.locator('nav.tabs [data-tab="inquiries"]').click();
      await page.locator('[data-action="inquiry-open"]').click();
      const reply = page.locator('[data-field="reply"]');
      await reply.click();
      await page.keyboard.type(lang === 'he' ? 'עדיין מטפטף' : 'Still dripping');
      const sent = hold(gate, 'POST /inquiries/q1/reply');
      await page.locator('[data-action="inquiry-reply"]').click();
      await sent.arrived;
      await expect(reply, 'the sent reply left the box').toHaveValue('');
      await reply.click();
      await page.keyboard.type(lang === 'he' ? 'ותודה' : 'and thanks');
      await mark(page, '[data-field="reply"]');
      const reread = hold(gate, 'GET /inquiries/q1');
      sent.release();
      await reread.arrived;
      await expect(reply, 'the conversation stays on the screen while it is read again').toBeVisible();
      const again = page.waitForResponse((r) => r.url().endsWith('/home/api/inquiries/q1'));
      reread.release();
      await again;
      await expect(page.locator('[data-role="conversation"] li')).toHaveCount(3);
      expect(await marked(page, '[data-field="reply"]'), 'the same box').toBe(1);
      expect(await focused(page), 'the focus stays in the box').toBe('reply');
      await expect(reply).toHaveValue(lang === 'he' ? 'ותודה' : 'and thanks');
      await shot(page, info, `3-typing-kept-${lang}`);
    });
  });
}
