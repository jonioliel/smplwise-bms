import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TENANTS-PRIVACY-2690 evidence: the residents' page from its BUILT bundle (npm run build:resident -> frontend/dist-resident, or
// SW_RESIDENT_BUNDLE), served by route interception on an invented https origin with the public listener's headers, the gate answered by
// a small in-memory gate (as evidence-resident-payments-2690.spec.ts does; the device is already paired). The WhatsApp consent question
// once after the first sign-in (answered, it is not asked again), and the "my data" part of the settings: ask for a copy (the gate gets
// only the kind and the request id - never a card), the ready copy shown in the page as a summary and copied whole to the clipboard,
// erasure asked on a second press and then waiting for the management, a declined request with its reason, a failed first reading
// with a way to read it again, and an installation without the privacy feature (no part). Three sizes; invented data only.
//   npm run build:resident && npx playwright test tests/evidence-resident-privacy-2690.spec.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const OUT = path.resolve(HERE, '../test-results/resident-privacy-2690');
const ORIGIN = 'https://res-privacy.arx.example.test';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

interface Req { id: string; kind: 'copy' | 'erase'; state: string; created_at: string; handled_at: string | null; ready_until: string | null; reason: string | null }
interface Gate {
  features: string[];
  consentAsked: boolean;
  consent: 'yes' | 'no' | null;
  requests: Req[];
  failReads: number;
  bodies: Array<{ route: string; body: Record<string, unknown> }>;
  calls: string[];
}

const newGate = (over: Partial<Gate> = {}): Gate => ({
  features: ['privacy'], consentAsked: false, consent: 'yes', requests: [], failReads: 0, bodies: [], calls: [], ...over,
});

const COPY = {
  generated_at: '2026-12-16T08:00:00Z',
  sections: {
    cards: [{ id: 'c1', name: 'דנה לדוגמה', role: 'tenant', building: 'מגדל האלה', unit: '23' }],
    consent_history: [{ at: '2026-12-15T09:01:00Z', answer: 'yes', via: 'app', notice: 'wa-consent-2026-12' }],
    messages: [{ at: '2026-12-15T10:00:00Z', subject: 'ניקיון חדר המדרגות' }, { at: '2026-12-14T10:00:00Z', subject: 'כיבוי מים' }],
    inquiries: [], payments: [{ title: 'ועד בית מרץ', state: 'paid' }], payment_reports: [], devices: [{ kind: 'browser' }],
    activity: [{ action: 'consent.set' }], link_sends: [], privacy_requests: [{ kind: 'copy', state: 'ready' }],
  },
};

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
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    if (!p.startsWith('/home/api/')) return json(route, 404, { code: 'not_found' });
    const name = `${req.method()} ${p.slice('/home/api'.length)}`;
    gate.calls.push(name);
    const body = req.postData() ? JSON.parse(req.postData()!) as Record<string, unknown> : null;
    if (body) gate.bodies.push({ route: name, body });
    if (name === 'POST /session') {
      session = 's1';
      return json(route, 200, { session, expires_in: 900, device_id: 'd1' });
    }
    if (req.headers()['x-gate-session'] !== session) return json(route, 401, { code: 'session_required' });
    if (name === 'GET /me') {
      return json(route, 200, {
        device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: '2026-12-15T09:00:00Z' },
        cards: [{ id: 'c1', name: 'דנה לדוגמה', role: 'tenant', building: 'מגדל האלה', unit: '23', lang: 'he' }],
        consent: { asked: gate.consentAsked, answer: gate.consent }, consent_editable: true, new_devices: 0, features: gate.features,
      });
    }
    if (name === 'POST /consent') {
      gate.consent = body?.answer as 'yes' | 'no';
      gate.consentAsked = false;
      return json(route, 200, { consent: { asked: false, answer: gate.consent } });
    }
    if (!gate.features.includes('privacy') && p.startsWith('/home/api/privacy')) return json(route, 404, { code: 'not_found' });
    if (name === 'GET /privacy') {
      if (gate.failReads > 0) {
        gate.failReads -= 1;
        return json(route, 500, { code: 'server_error' });
      }
      return json(route, 200, { requests: gate.requests, copy_ready: gate.requests.some((r) => r.kind === 'copy' && r.state === 'ready') });
    }
    if (name === 'POST /privacy') {
      const kind = body?.kind as 'copy' | 'erase';
      if (!gate.requests.some((r) => r.kind === kind && (r.state === 'open' || r.state === 'ready'))) {
        gate.requests.unshift({ id: `p${gate.requests.length + 1}`, kind, state: 'open', created_at: '2026-12-16T08:00:00Z', handled_at: null, ready_until: null, reason: null });
      }
      return json(route, 200, { requests: gate.requests });
    }
    if (name === 'GET /privacy/copy') {
      if (!gate.requests.some((r) => r.kind === 'copy' && r.state === 'ready')) return json(route, 404, { code: 'not_found' });
      return json(route, 200, COPY);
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
}

async function settings(page: Page) {
  await page.locator('nav [data-tab="settings"]').click();
  const part = page.locator('[data-part="privacy"]');
  await expect(part).toBeVisible();
  return part;
}

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${info.project.name}-${name}.png`) });
}

/** No sideways scroll, every control at least 44 px tall, no CSP refusal. */
async function healthy(page: Page): Promise<void> {
  const r = await page.evaluate(() => {
    const small: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('button, input, [role="button"]'))) {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0 && b.height < 44) small.push(`${el.tagName} ${el.textContent?.trim().slice(0, 20)} ${Math.round(b.height)}`);
    }
    return { over: document.documentElement.scrollWidth - window.innerWidth, small, csp: (window as unknown as { __csp: string[] }).__csp };
  });
  expect(r.over, 'no sideways scroll').toBeLessThanOrEqual(0);
  expect(r.small, 'touch targets').toEqual([]);
  expect(r.csp, 'no CSP refusal').toEqual([]);
}

test.describe('TENANTS-PRIVACY-2690 the residents\' consent and "my data"', () => {
  test('the WhatsApp consent is asked once after the first sign-in; answered, it is not asked again', async ({ page }, info) => {
    const gate = newGate({ consentAsked: true, consent: null });
    await open(page, gate);
    const card = page.locator('[data-card="consent"]');
    await expect(card).toBeVisible();
    await healthy(page);
    await shot(page, info, 'consent');
    await card.locator('[data-action="consent-yes"]').click();
    await expect(card).toHaveCount(0);
    const sent = gate.bodies.filter((b) => b.route === 'POST /consent');
    expect(sent).toHaveLength(1);
    expect(Object.keys(sent[0].body).sort()).toEqual(['answer', 'client_request_id']); // the page never names the notice: the gate records it
    await page.goto('about:blank');
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-card="consent"]')).toHaveCount(0);
  });

  test('ask for a copy: only the kind goes to the gate; the request waits; ready, the copy shows as a summary and copies whole', async ({ page, context }, info) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN });
    const gate = newGate();
    await open(page, gate);
    let part = await settings(page);
    await expect(part.locator('[data-action="privacy-copy"]')).toBeVisible();
    await expect(part.locator('[data-role="privacy-erase"] [data-action="privacy-erase"]')).toBeVisible();
    await healthy(page);
    await shot(page, info, 'my-data');
    await part.locator('[data-action="privacy-copy"]').click();
    await expect(part.locator('[data-role="privacy-copy"]')).toContainText('בקשת העותק התקבלה');
    const sent = gate.bodies.filter((b) => b.route === 'POST /privacy');
    expect(sent).toHaveLength(1);
    expect(Object.keys(sent[0].body).sort()).toEqual(['client_request_id', 'kind']);
    expect(sent[0].body.kind).toBe('copy');
    // the management prepared it
    Object.assign(gate.requests[0], { state: 'ready', handled_at: '2026-12-16T09:00:00Z', ready_until: '2026-12-23T09:00:00Z' });
    await page.goto('about:blank');
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('[data-screen="home"], [data-screen="settings"]').first()).toBeVisible({ timeout: 30_000 });
    part = await settings(page);
    await expect(part.locator('[data-role="privacy-copy"]')).toContainText('העותק מוכן');
    await part.locator('[data-action="privacy-show"]').click();
    const view = part.locator('[data-role="privacy-copy-view"]');
    await expect(view).toBeVisible();
    await expect(view.locator('li')).toHaveCount(10);
    await expect(view).toContainText('הודעות שקיבלתי');
    await expect(view).toContainText('2 פריטים');
    await expect(part.locator('a')).toHaveCount(0); // no link, no file built in the page
    await healthy(page);
    await shot(page, info, 'copy-ready');
    await view.locator('[data-action="privacy-clipboard"]').click();
    await expect(part.locator('[role="status"]')).toContainText('העותק המלא הועתק');
    const pasted = await page.evaluate(() => navigator.clipboard.readText());
    expect(JSON.parse(pasted)).toEqual(COPY);
  });

  test('erasure: asked on the second press, then it waits for the management; a declined request says why', async ({ page }, info) => {
    const gate = newGate({ requests: [{ id: 'p0', kind: 'copy', state: 'declined', created_at: '2026-12-10T08:00:00Z', handled_at: '2026-12-11T08:00:00Z', ready_until: null, reason: 'duplicate' }] });
    await open(page, gate);
    const part = await settings(page);
    await expect(part.locator('[data-role="privacy-declined"]')).toContainText('בקשה כפולה');
    await part.locator('[data-action="privacy-erase"]').click();
    expect(gate.bodies.filter((b) => b.route === 'POST /privacy')).toHaveLength(0); // the first press only asks
    await expect(part.locator('[data-role="privacy-erase"]')).toContainText('נשארים: תשלומי היחידה'); // what stays, as the management's dialog says
    await healthy(page);
    await shot(page, info, 'erase-confirm');
    await part.locator('[data-action="privacy-erase-confirm"]').click();
    await expect(part.locator('[data-role="privacy-erase"]')).toContainText('בקשת המחיקה התקבלה');
    const sent = gate.bodies.filter((b) => b.route === 'POST /privacy');
    expect(sent).toHaveLength(1);
    expect(sent[0].body.kind).toBe('erase');
    await expect(page.locator('[data-screen="settings"]')).toBeVisible(); // still signed in: the management carries the erasure out
  });

  test('a failed first reading offers to read again; without the feature there is no part', async ({ page }) => {
    const gate = newGate({ failReads: 1 });
    await open(page, gate);
    const part = await settings(page);
    await expect(part.locator('[data-role="refusal"]')).toBeVisible();
    await part.locator('[data-action="privacy-retry"]').click();
    await expect(part.locator('[data-action="privacy-copy"]')).toBeVisible();
    await expect(part.locator('[data-role="refusal"]')).toHaveCount(0);
    gate.features = [];
    await page.goto('about:blank');
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('[data-screen="home"], [data-screen="settings"]').first()).toBeVisible({ timeout: 30_000 });
    await page.locator('nav [data-tab="settings"]').click();
    await expect(page.locator('[data-part="language"]')).toBeVisible();
    await expect(page.locator('[data-part="privacy"]')).toHaveCount(0);
    expect(gate.calls.filter((c) => c === 'GET /privacy')).toHaveLength(2); // the failed one and the retry; none without the feature
  });
});
