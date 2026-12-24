import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TENANTS-PAGE-2690 evidence: the residents' page from its BUILT bundle (npm run build:resident -> frontend/dist-resident, or the add-on copy
// smplwise_vms/www-resident, or SW_RESIDENT_BUNDLE), served by route interception on an invented https origin under the gate's prefix with
// the public listener's own security headers (services/tickets/public_http.py), and the gate's routes answered by a small in-memory gate
// that follows services/tenants/gate_app.py (uniform answers, a decoy for an unknown number, five tries, the session header). No server,
// no backend, no network. Three sizes (desktop 1440, tablet 1024x768, phone 390), Hebrew and English.
//   npm run build:resident && npx playwright test -c playwright.resident.config.ts --workers=2
// Pictures: docs/design/evidence/resident-2690/<project>-<name>.png (invented data only).
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/resident-2690');
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const ORIGIN = 'https://res-demo.arx.example.test';
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const OTHER = 'ZzYyXxWwVvUuTtSsRrQqPpOoNnMm9876'; // another well-formed link: another building, or an invented one
const KNOWN = '972501234567';
const CODE = '482913';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = {
  'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
  'cache-control': 'no-store',
};
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

// ---------------------------------------------------------------- an in-memory gate

interface Gate {
  paired: boolean;
  pending: boolean;
  /** the gate answers the exchange with `not_yet` and this day */
  firstDay?: string;
  session: string | null;
  n: number;
  attempts: Map<string, { phone: string; tries: number; dead: boolean }>;
  consentAsked: boolean;
  consent: 'yes' | 'no' | null;
  /** the gate's `consent_editable` in /api/me; undefined = an older gate that does not send it */
  consentEditable?: boolean;
  /** an older gate whose building records consent itself answers POST /consent with its uniform 404 */
  consentManaged: boolean;
  consentFail: number | 'offline' | null;
  /** POST /consent waits for this before it answers (a write still on its way) */
  consentHold?: Promise<void>;
  /** POST /signout answers this status (the gate cannot be told yet) */
  signoutFail?: number;
  units: string[];
  newDevices: number;
  devices: Array<{ id: string; kind: string; label: string; state: string; paired_at: string; last_seen_at: string; this: boolean }>;
  mode: 'up' | 'down' | 'offline';
  linkDead: boolean;
  lang: 'he' | 'en';
  calls: string[];
  bodies: Array<{ route: string; body: unknown }>;
}

function newGate(over: Partial<Gate> = {}): Gate {
  return {
    paired: false, pending: false, session: null, n: 0, attempts: new Map(), consentAsked: true, consent: null, newDevices: 0, mode: 'up', linkDead: false,
    lang: 'he', calls: [], bodies: [], consentManaged: false, consentFail: null, units: ['23'],
    devices: [
      { id: 'd1', kind: 'browser', label: 'Android · Chrome', state: 'active', paired_at: '2026-12-15T09:00:00Z', last_seen_at: '2026-12-15T09:00:00Z', this: true },
      { id: 'd2', kind: 'android', label: 'Android', state: 'active', paired_at: '2026-11-02T18:00:00Z', last_seen_at: '2026-12-14T20:00:00Z', this: false },
    ],
    ...over,
  };
}

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function serve(page: Page, gate: Gate): Promise<void> {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    if (url.search) return json(route, 404, { code: 'not_found' });
    if (p === '/home/' || p === '/home/d') {
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(BUNDLE!, 'index.html')) });
    }
    const asset = /^\/home\/assets\/([^/]+)$/.exec(p);
    if (asset) {
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    if (!p.startsWith('/home/api/')) return json(route, 404, { code: 'not_found' });
    const name = `${req.method()} ${p.slice('/home/api'.length)}`;
    gate.calls.push(name);
    if (gate.mode === 'offline') return route.abort('internetdisconnected');
    if (gate.mode === 'down') return json(route, 503, { code: 'busy', retry_after_s: 1 });
    const body = req.postData() ? JSON.parse(req.postData()!) as Record<string, unknown> : null;
    if (body) gate.bodies.push({ route: name, body });
    const headers = req.headers();
    const sessionOk = gate.session !== null && headers['x-gate-session'] === gate.session;
    switch (name) {
      case 'GET /building':
        if (gate.linkDead || headers['x-gate-building'] !== LINK) return json(route, 404, { code: 'not_found' });
        return json(route, 200, { building: 'מגדל האלה', organization: 'ניהול נכסים לדוגמה', kind: 'residential', lang: 'he' });
      case 'POST /pair/start': {
        if (headers['x-gate-building'] !== LINK) return json(route, 404, { code: 'not_found' });
        gate.n += 1;
        const attempt = `att${gate.n}`.padEnd(43, 'x');
        const digits = String(body?.phone ?? '').replace(/\D/g, '').replace(/^0/, '972');
        gate.attempts.set(attempt, { phone: digits, tries: 0, dead: false });
        return json(route, 200, { attempt, expires_in: 300, resend_in: 60 }); // the same shape for every number (T1)
      }
      case 'POST /pair/verify': {
        const a = gate.attempts.get(String(body?.attempt));
        if (!a || a.dead) return json(route, 409, { code: 'attempt_ended' });
        if (body?.code === CODE && a.phone === KNOWN) {
          a.dead = true;
          gate.paired = true;
          return json(route, 200, { device_id: 'd1', state: gate.pending ? 'pending_approval' : 'active', kind: 'browser' });
        }
        a.tries += 1; // a decoy (unknown number) counts exactly like a wrong code
        if (a.tries >= 5) a.dead = true;
        return json(route, 422, { code: 'code_invalid', attempts_left: 5 - a.tries });
      }
      case 'POST /session':
        if (!gate.paired) return json(route, 401, { code: 'credential_invalid' });
        if (gate.pending) return json(route, 403, { code: 'pending_approval' });
        if (gate.firstDay) return json(route, 403, { code: 'not_yet', first_day: gate.firstDay });
        gate.session = `s${(gate.n += 1)}`;
        return json(route, 200, { session: gate.session, expires_in: 900, device_id: 'd1' });
      default:
        break;
    }
    if (!sessionOk) return json(route, 401, { code: 'session_required' });
    switch (name) {
      case 'GET /me':
        return json(route, 200, {
          device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: '2026-12-15T09:00:00Z' },
          cards: gate.units.map((unit, i) => ({ id: `c${i + 1}`, name: 'דנה לוי', role: 'tenant', building: 'מגדל האלה', unit, lang: gate.lang })),
          consent: { asked: gate.consentAsked, answer: gate.consent }, new_devices: gate.newDevices, features: [],
          ...(gate.consentEditable === undefined ? {} : { consent_editable: gate.consentEditable }),
        });
      case 'POST /consent':
        if (gate.consentHold) await gate.consentHold;
        if (gate.consentFail === 'offline') return route.abort('internetdisconnected');
        if (gate.consentFail === 429) return json(route, 429, { code: 'rate_limited', retry_after_s: 1800 });
        if (gate.consentFail) return json(route, gate.consentFail, { code: 'server_error' });
        if (gate.consentEditable === false || (gate.consentEditable === undefined && gate.consentManaged)) return json(route, 404, { code: 'not_found' });
        gate.consent = body?.answer as 'yes' | 'no';
        gate.consentAsked = false;
        return json(route, 200, { consent: { asked: false, answer: gate.consent } });
      case 'GET /devices':
        return json(route, 200, { devices: gate.devices });
      case 'POST /devices/seen':
        gate.newDevices = 0;
        return json(route, 200, { ok: true });
      case 'DELETE /devices/d2':
        gate.devices = gate.devices.filter((d) => d.id !== 'd2');
        return json(route, 200, { ok: true, id: 'd2' });
      case 'POST /signout':
        if (gate.signoutFail) return json(route, gate.signoutFail, { code: 'busy', retry_after_s: 30 });
        gate.paired = false;
        gate.session = null;
        return json(route, 200, { ok: true });
      default:
        return json(route, 404, { code: 'not_found' });
    }
  });
}

// RELEASE-2690-TRAIN: the residents' page itself is `/home/#<link>`; `/home/d#<link>` is the download page of row LINK, mounted on the
// page's entry slot ("continue in this browser" leads here) - see the test after the first opening
async function open(page: Page, gate: Gate, where = `/home/#${LINK}`): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await serve(page, gate);
  await page.goto(`${ORIGIN}${where}`);
}

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${info.project.name}-${name}.png`) });
}

/** The page fits the screen: no sideways scroll, every control at least 44 px tall, no CSP refusal, no console error. */
async function healthy(page: Page): Promise<void> {
  const r = await page.evaluate(() => {
    const small: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('button, input, [role="button"]'))) {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0 && b.height < 44 && !el.closest('[data-small-ok]')) small.push(`${el.tagName} ${el.textContent?.trim().slice(0, 20)} ${Math.round(b.height)}`);
    }
    return { over: document.documentElement.scrollWidth - window.innerWidth, small, csp: (window as unknown as { __csp: string[] }).__csp };
  });
  expect(r.over, 'no sideways scroll').toBeLessThanOrEqual(0);
  expect(r.small, 'touch targets').toEqual([]);
  expect(r.csp, 'no CSP refusal').toEqual([]);
}

async function pair(page: Page, phone = '050-123-4567'): Promise<void> {
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
  await page.locator('input[autocomplete="tel"]').fill(phone);
  await page.locator('[data-action="send-code"]').click();
  await expect(page.locator('[data-screen="code"]')).toBeVisible();
}

async function pasteCode(page: Page, textValue: string): Promise<void> {
  await page.locator('input[autocomplete="one-time-code"]').evaluate((el, value) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', value);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, textValue);
}

// ---------------------------------------------------------------- the way in: building name and one field, the code that continues by itself

test('first opening: the building\'s name and one field; the code screen continues by itself; a refusal never tells whether the number is known', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const gate = newGate();
  await open(page, gate);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'he');
  await expect(page.locator('[data-screen="first"]')).toContainText('מגדל האלה');
  await expect(page.locator('[data-screen="first"] input')).toHaveCount(1);
  await healthy(page);
  await shot(page, info, 'he-1-first');

  // an unknown number: the same code screen, and the right code is refused like any wrong code
  await pair(page, '050-999-9999');
  const neutral = await page.locator('[data-screen="code"] [data-role="sent"]').innerText();
  const code = page.locator('input[autocomplete="one-time-code"]');
  await expect(code).toHaveAttribute('inputmode', 'numeric');
  await expect(code).toHaveAttribute('maxlength', '6');
  await code.pressSequentially(CODE);
  await expect(page.locator('[data-role="refusal"]')).toBeVisible();
  const decoyRefusal = await page.locator('[data-role="refusal"]').innerText();
  await page.locator('[data-action="change-number"]').click();

  // the resident's own number: the same sentence after "send", a wrong code, then the right one pasted from the message - no button press
  await pair(page);
  await expect(page.locator('[data-screen="code"] [data-role="sent"]')).toHaveText(neutral.replace('9999999', '1234567').replace('999-9999', '123-4567'));
  await code.pressSequentially('111111');
  await expect(page.locator('[data-role="refusal"]')).toHaveText(decoyRefusal);
  await healthy(page);
  await shot(page, info, 'he-2-code-refused');
  await pasteCode(page, 'הקוד שלך: 482-913. לא למסור לאף אחד.');
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  expect(gate.bodies.filter((b) => b.route === 'POST /pair/verify').map((b) => (b.body as { code: string }).code)).toEqual([CODE, '111111', CODE]);
  expect(gate.calls.every((c) => !c.includes('/v1'))).toBe(true);
  expect(errors.filter((e) => !/40[134]|Failed to load resource/.test(e))).toEqual([]);
});

test('RESIDENT-FIRST-DAY-2800: a phone that waits for the day of moving in is told the day, keeps nothing of the place before, and opens by itself', async ({ page }, info) => {
  const gate = newGate({ paired: true });
  await open(page, gate, '/home/');
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  gate.firstDay = '2026-12-31';
  gate.session = null;
  await page.reload();
  const wait = page.locator('[data-screen="early"]');
  await expect(wait).toContainText('הכניסה עוד לא נפתחה');
  await expect(wait).toContainText('31');
  await expect(page.locator('body'), 'nothing of the place before').not.toContainText('23');
  expect(await page.evaluate(() => JSON.stringify(Object.values(localStorage)))).not.toContain('דנה לוי');
  await healthy(page);
  await shot(page, info, 'he-early');
  gate.firstDay = '';
  await wait.getByRole('button').click();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
});

test('the link the management sends opens the download page first (row LINK); "continue in the browser" opens the first screen', async ({ page }) => {
  const gate = newGate();
  await open(page, gate, `/home/d#${LINK}`);
  const dl = page.locator('[data-download-page]'); // "other" on a computer, "android" on the phone project (no app offered here)
  await expect(dl).toContainText('מגדל האלה');
  await expect(page.locator('[data-screen="first"]')).toHaveCount(0);
  await expect(dl.locator('[data-continue]')).toHaveAttribute('href', `/home/#${LINK}`);
  await dl.locator('[data-continue]').click();
  await expect(page.locator('[data-screen="first"]')).toContainText('מגדל האלה');
  await expect(page.locator('[data-screen="first"] input')).toHaveCount(1);
  await healthy(page);
});

test('home: the frame, the consent question once, a new phone notice, at most the tabs that exist (home and settings here)', async ({ page }, info) => {
  const gate = newGate({ paired: true, newDevices: 1 });
  await open(page, gate, '/home/');
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await expect(page.locator('header')).toContainText('מגדל האלה');
  await expect(page.locator('header')).toContainText('23');
  const tabs = page.locator('nav [data-tab]');
  await expect(tabs).toHaveCount(2);
  expect(await tabs.evaluateAll((els) => els.map((e) => e.getAttribute('data-tab')))).toEqual(['home', 'settings']);
  const box = await page.locator('nav').boundingBox();
  const vp = page.viewportSize()!;
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 1);
  await expect(page.locator('[data-card="consent"]')).toBeVisible();
  await expect(page.locator('[data-card="new-device"]')).toBeVisible();
  await healthy(page);
  await shot(page, info, 'he-3-home');
  await page.locator('[data-card="new-device"] [data-action="seen"]').click();
  await expect(page.locator('[data-card="new-device"]')).toHaveCount(0);
  await page.locator('[data-card="consent"] [data-action="consent-yes"]').click();
  await expect(page.locator('[data-card="consent"]')).toHaveCount(0);
  const consent = gate.bodies.find((b) => b.route === 'POST /consent')!.body as Record<string, string>;
  expect(consent.answer).toBe('yes');
  expect(consent.client_request_id).toMatch(/^[A-Za-z0-9-]{8,64}$/);
  expect(gate.calls).toContain('POST /devices/seen');
});

test('settings: consent, language, my phones (end another phone with a second press), sign out (second press) back to the first screen', async ({ page }, info) => {
  const gate = newGate({ paired: true, consentAsked: false, consent: 'yes' });
  await open(page, gate, `/home/#${LINK}`);
  await page.locator('nav [data-tab="settings"]').click();
  const settings = page.locator('[data-screen="settings"]');
  await expect(settings).toBeVisible();
  for (const part of ['consent', 'language', 'phones', 'signout']) await expect(settings.locator(`[data-part="${part}"]`)).toBeVisible();
  await healthy(page);
  await shot(page, info, 'he-4-settings');
  await settings.locator('[data-action="phones"]').click();
  const phones = page.locator('[data-screen="phones"]');
  await expect(phones.locator('[data-device]')).toHaveCount(2);
  await expect(phones.locator('[data-device="d1"]')).toContainText('הטלפון הזה');
  await phones.locator('[data-device="d2"] [data-action="end"]').click();
  await expect(phones.locator('[data-device="d2"] [data-action="end-confirm"]')).toBeVisible();
  await healthy(page);
  await shot(page, info, 'he-5-phones');
  await phones.locator('[data-device="d2"] [data-action="end-confirm"]').click();
  await expect(phones.locator('[data-device]')).toHaveCount(1);
  await page.locator('[data-action="back"]').click();
  await page.locator('[data-action="signout"]').click();
  await page.locator('[data-action="signout-confirm"]').click();
  await expect(page.locator('[data-screen="first"]')).toContainText('מגדל האלה');
  expect(gate.calls).toContain('POST /signout');
  // the person is forgotten; the building and its link stay for the next sign-in
  const saved = await page.evaluate(() => Object.values(localStorage).join(' '));
  expect(saved).not.toContain('דנה');
});

test('English: the whole page left to right, the choice kept after a reload', async ({ page }, info) => {
  const gate = newGate({ paired: true, consentAsked: false, consent: 'no' });
  await open(page, gate, `/home/#${LINK}`);
  await page.locator('nav [data-tab="settings"]').click();
  await page.locator('[data-action="lang-en"]').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('nav [data-tab="settings"]')).toContainText('Settings');
  await healthy(page);
  await shot(page, info, 'en-4-settings');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('nav [data-tab="home"]')).toContainText('Home');
  await shot(page, info, 'en-3-home');
  await page.locator('nav [data-tab="settings"]').click();
  await page.locator('[data-action="signout"]').click();
  await page.locator('[data-action="signout-confirm"]').click();
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
  await healthy(page);
  await shot(page, info, 'en-1-first');
});

test('offline: the saved home with "offline - showing what was saved"; the site down: "updating" with the saved content, never an error page', async ({ page }, info) => {
  const gate = newGate({ paired: true, consentAsked: false, consent: 'yes' });
  await open(page, gate, `/home/#${LINK}`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  gate.mode = 'offline';
  await page.reload();
  await expect(page.locator('[data-banner="offline"]')).toBeVisible();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await expect(page.locator('header')).toContainText('מגדל האלה');
  await healthy(page);
  await shot(page, info, 'he-6-offline');
  gate.mode = 'down';
  await page.reload();
  await expect(page.locator('[data-banner="updating"]')).toBeVisible();
  await expect(page.locator('header')).toContainText('מגדל האלה');
  gate.mode = 'up';
  await page.locator('[data-banner] [data-action="retry"]').click();
  await expect(page.locator('[data-banner]')).toHaveCount(0);
});

test('the update card (the app offers a newer version) and the blocking screen for a version that is too old', async ({ page }, info) => {
  const gate = newGate({ paired: true, consentAsked: false, consent: 'yes' });
  await page.addInitScript(() => {
    const required = location.hash.includes('required');
    const forget = () => undefined;
    (window as unknown as Record<string, unknown>).ArxResidentApp = Object.freeze({
      version: () => '1.0.0',
      verify: () => JSON.stringify({ status: 0, code: 'offline' }),
      session: () => JSON.stringify({ status: 200, session: 's-app', expires_in: 900 }),
      forget,
      update: () => JSON.stringify({ version: '1.1.0', required }),
      installUpdate: () => { (window as unknown as { __installed: boolean }).__installed = true; },
    });
  });
  gate.session = 's-app';
  await open(page, gate, '/home/');
  await expect(page.locator('[data-card="update"]')).toContainText('1.1.0');
  await healthy(page);
  await shot(page, info, 'he-7-update');
  await page.locator('[data-card="update"] [data-action="update"]').click();
  expect(await page.evaluate(() => (window as unknown as { __installed?: boolean }).__installed)).toBe(true);
  expect(gate.calls).not.toContain('POST /session'); // inside the app the session comes from the app, never from a cookie exchange
  await page.goto('about:blank'); // a full load (a fragment change alone is not a navigation)
  await page.goto(`${ORIGIN}/home/#required`);
  await expect(page.locator('[data-screen="update-required"]')).toBeVisible();
  await expect(page.locator('nav')).toHaveCount(0);
});

test('the other ways in: a dead link, waiting for the management\'s approval, no link at all', async ({ page }, info) => {
  const dead = newGate({ linkDead: true });
  await open(page, dead);
  await expect(page.locator('[data-screen="link-dead"]')).toBeVisible();
  await healthy(page);
  await shot(page, info, 'he-8-link-dead');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  const waiting = newGate({ pending: true });
  await serve(page, waiting);
  await page.goto('about:blank');
  await page.goto(`${ORIGIN}/home/#${LINK}`);
  await pair(page);
  await page.locator('input[autocomplete="one-time-code"]').pressSequentially(CODE);
  await expect(page.locator('[data-screen="approval"]')).toBeVisible();
  await healthy(page);
  await shot(page, info, 'he-9-approval');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.evaluate(() => localStorage.clear());
  await serve(page, newGate());
  await page.goto('about:blank');
  await page.goto(`${ORIGIN}/home/`);
  await expect(page.locator('[data-screen="need-link"]')).toBeVisible();
});

/** The building link the page keeps in this browser (whatever key it is under). */
const savedLink = (page: Page) => page.evaluate(() => Object.values(localStorage)
  .map((v) => { try { return (JSON.parse(v) as { link?: string }).link ?? null; } catch { return null; } }).find((x) => x) ?? null);

test('a building link in the address never replaces the saved one before the gate has confirmed it (security review L1)', async ({ page }) => {
  const gate = newGate({ consentAsked: false, consent: 'yes' });
  await open(page, gate, `/home/#${LINK}`);
  await expect(page.locator('[data-screen="first"]')).toContainText('מגדל האלה'); // the gate confirmed this link: it is kept
  expect(await savedLink(page)).toBe(LINK);
  // a paired resident opens a link of another (or an invented) building: the device decides, and the saved link stays
  gate.paired = true;
  await page.goto('about:blank');
  await page.goto(`${ORIGIN}/home/#${OTHER}`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await expect(page.locator('header')).toContainText('מגדל האלה');
  expect(await savedLink(page)).toBe(LINK);
  // not paired: the gate refuses the unknown link, and it is never kept
  gate.paired = false;
  gate.session = null;
  await page.goto('about:blank');
  await page.goto(`${ORIGIN}/home/#${OTHER}`);
  await expect(page.locator('[data-screen="link-dead"]')).toBeVisible();
  expect(await savedLink(page)).toBe(LINK);
  await page.goto('about:blank');
  await page.goto(`${ORIGIN}/home/`);
  await expect(page.locator('[data-screen="first"]')).toContainText('מגדל האלה');
});

test('sign-out without a connection: the person is forgotten at once, home never opens meanwhile, the gate hears it once online', async ({ page }, info) => {
  const gate = newGate({ consentAsked: false, consent: 'yes' });
  await open(page, gate, `/home/#${LINK}`);
  await expect(page.locator('[data-screen="first"]')).toBeVisible(); // the building's name is saved, as after any pairing
  gate.paired = true;
  await page.reload();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  gate.mode = 'offline';
  await page.reload();
  await expect(page.locator('[data-banner="offline"]')).toBeVisible();
  await page.locator('nav [data-tab="settings"]').click();
  await page.locator('[data-action="signout"]').click();
  await page.locator('[data-action="signout-confirm"]').click();
  await expect(page.locator('[data-screen="first"]')).toContainText('מגדל האלה');
  expect(await page.evaluate(() => Object.values(localStorage).join(' '))).not.toContain('דנה');
  expect(gate.paired, 'the gate has not heard it yet').toBe(true);
  await healthy(page);
  // a reload while still offline: the browser still holds the device's cookie, but home never opens
  await page.reload();
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
  await expect(page.locator('[data-screen="home"]')).toHaveCount(0);
  // the connection is back: the sign-out reaches the gate once, the device is ended there
  gate.mode = 'up';
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => gate.paired).toBe(false);
  await page.reload();
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
  expect(gate.calls.filter((c) => c === 'POST /signout')).toHaveLength(1);
  await shot(page, info, 'he-12-signed-out-offline');
});

test('consent (owner option a): the switch only where the gate allows it, "not chosen" is a choice, a refused withdrawal is said', async ({ page }, info) => {
  const gate = newGate({ paired: true, consentAsked: false, consent: 'yes', consentEditable: false });
  await open(page, gate, `/home/#${LINK}`);
  await page.locator('nav [data-tab="settings"]').click();
  const part = page.locator('[data-part="consent"]');
  await expect(part).toContainText('מנוהלת אצל הנהלת הבניין');
  await expect(part.locator('[role="switch"], [data-action^="consent-"]')).toHaveCount(0);
  // the gate allows it: a withdrawal refused by the hourly limit is said, and the switch stays on
  gate.consentEditable = true;
  gate.consentFail = 429;
  await page.reload();
  await page.locator('nav [data-tab="settings"]').click();
  const sw = part.locator('[data-action="consent-switch"]');
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await sw.click();
  await expect(part.locator('[role="alert"]')).toContainText('ביטול ההסכמה לא נשמר');
  await expect(part.locator('[role="alert"]')).toContainText('30');
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await healthy(page);
  await shot(page, info, 'he-10-consent-refused');
  gate.consentFail = 'offline';
  await sw.click();
  await expect(part.locator('[role="alert"]')).toContainText('אין חיבור');
  // not chosen yet, or different answers on two units: two plain choices, never an "off" switch; a press writes what it says
  gate.consentFail = null;
  gate.consent = null;
  gate.units = ['23', '24'];
  await page.reload();
  await page.locator('nav [data-tab="settings"]').click();
  await expect(part.locator('[role="switch"]')).toHaveCount(0);
  await expect(part).toContainText('לא נבחר');
  await expect(part).toContainText('כל היחידות');
  await healthy(page);
  await shot(page, info, 'he-11-consent-choose');
  await part.locator('[data-action="consent-set-no"]').click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  expect(gate.bodies.filter((b) => b.route === 'POST /consent').map((b) => (b.body as { answer: string }).answer).at(-1)).toBe('no');
  // an older gate (no field): a server error is said; only its 404 still reads as "managed by the building"
  gate.consentEditable = undefined;
  gate.consentFail = 500;
  await page.reload();
  await page.locator('nav [data-tab="settings"]').click();
  await sw.click();
  await expect(part.locator('[role="alert"]')).toBeVisible();
  await expect(part).not.toContainText('מנוהלת אצל הנהלת הבניין');
  gate.consentFail = null;
  gate.consentManaged = true;
  await sw.click();
  await expect(part).toContainText('מנוהלת אצל הנהלת הבניין');
});

test('sign-out reaches the gate also when the browser keeps no site storage (cookies only): a reload never opens home again', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('storage is switched off', 'SecurityError'); } });
  });
  const gate = newGate({ paired: true, consentAsked: false, consent: 'yes' });
  await open(page, gate, `/home/#${LINK}`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await page.locator('nav [data-tab="settings"]').click();
  await page.locator('[data-action="signout"]').click();
  await page.locator('[data-action="signout-confirm"]').click();
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
  await expect.poll(() => gate.paired, { message: 'the gate ended the device' }).toBe(false);
  expect(gate.calls.filter((c) => c === 'POST /signout')).toHaveLength(1);
  await page.reload();
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
  await expect(page.locator('[data-screen="home"]')).toHaveCount(0);
});

test('an answer that comes back after sign-out never saves the person again', async ({ page }) => {
  const gate = newGate({ consentAsked: false, consent: 'yes' });
  await open(page, gate, `/home/#${LINK}`);
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
  gate.paired = true;
  await page.reload();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await page.locator('nav [data-tab="settings"]').click();
  // a consent change is still on its way when the resident signs out, and the gate cannot be told of the sign-out yet
  let release: () => void = () => undefined;
  gate.consentHold = new Promise<void>((r) => { release = r; });
  gate.signoutFail = 503;
  await page.locator('[data-action="consent-switch"]').click();
  await expect.poll(() => gate.calls.includes('POST /consent')).toBe(true);
  await page.locator('[data-action="signout"]').click();
  await page.locator('[data-action="signout-confirm"]').click();
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
  const from = gate.calls.length;
  const answered = page.waitForResponse((r) => r.url().endsWith('/home/api/consent'));
  release();
  await answered;
  // the late answer is taken, but nothing of the person is asked for again or kept (an older generation of the page)
  const late = await page.waitForRequest((r) => r.url().endsWith('/home/api/me'), { timeout: 1500 }).catch(() => null);
  if (late) await late.response();
  expect(gate.calls.slice(from), 'no read of the person after sign-out').not.toContain('GET /me');
  expect(await page.evaluate(() => Object.values(localStorage).join(' '))).not.toContain('דנה');
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
});

test('a copy of the person kept without the paired mark (another tab of the page after a sign-out) is forgotten by the next start', async ({ page }) => {
  const gate = newGate();
  await open(page, gate, `/home/#${LINK}`);
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('arx-resident:'))!;
    const rec = JSON.parse(localStorage.getItem(key)!) as Record<string, unknown>;
    localStorage.setItem(key, JSON.stringify({
      ...rec, paired: false, savedAt: new Date().toISOString(),
      me: { device: { id: 'd1', kind: 'browser', label: 'x', paired_at: '' }, cards: [{ id: 'c1', name: 'דנה לוי', role: 'tenant', building: 'b', unit: '23', lang: 'he' }], consent: { asked: false, answer: null }, new_devices: 0, features: [] },
    }));
  });
  await page.reload();
  await expect(page.locator('[data-screen="first"]')).toBeVisible();
  expect(await page.evaluate(() => Object.values(localStorage).join(' '))).not.toContain('דנה');
  expect(await savedLink(page)).toBe(LINK);
});

test('after a sign-out the next person on the same page load sees nothing of the previous one in settings (a refused change, the phones)', async ({ page }) => {
  const gate = newGate({ paired: true, consentAsked: false, consent: 'yes' });
  await open(page, gate, `/home/#${LINK}`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await page.locator('nav [data-tab="settings"]').click();
  const part = page.locator('[data-part="consent"]');
  // the first person opens the list of their phones, then a withdrawal of consent is refused and said
  await page.locator('[data-action="phones"]').click();
  await expect(page.locator('[data-device="d2"]')).toBeVisible();
  await page.locator('[data-action="back"]').click();
  gate.consentFail = 500;
  await page.locator('[data-action="consent-switch"]').click();
  await expect(part.locator('[data-role="refusal"]')).toBeVisible();
  await page.locator('[data-action="signout"]').click();
  await page.locator('[data-action="signout-confirm"]').click();
  // another person pairs on the same page load (no reload in between)
  gate.consentFail = null;
  gate.units = ['31'];
  gate.devices = [{ id: 'd7', kind: 'browser', label: 'Android · Chrome', state: 'active', paired_at: '2026-12-16T08:00:00Z', last_seen_at: '2026-12-16T08:00:00Z', this: true }];
  await pair(page);
  await page.locator('input[autocomplete="one-time-code"]').pressSequentially(CODE);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await page.locator('nav [data-tab="settings"]').click();
  await expect(part).toBeVisible();
  await expect(part.locator('[data-role="refusal"]'), 'the earlier person\'s refused change is not said to the next one').toHaveCount(0);
  await expect(page.locator('[data-role="refusal"]')).toHaveCount(0);
  await page.locator('[data-action="phones"]').click();
  await expect(page.locator('[data-device="d7"]')).toBeVisible();
  await expect(page.locator('[data-device="d2"]')).toHaveCount(0);
});
