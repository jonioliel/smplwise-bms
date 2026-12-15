import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TENANTS-INBOX-2690 evidence: the residents' inquiries tab from the BUILT residents' bundle (npm run build:resident -> frontend/dist-resident,
// or smplwise_vms/www-resident, or SW_RESIDENT_BUNDLE), served by route interception on an invented https origin with the public listener's
// security headers, and the gate's inquiry routes answered by a small in-memory gate that follows services/tenants/gate_inquiries.py (the
// session header, the closed bodies, the status words of the resident). No server, no network. Three sizes, Hebrew and English.
//   npm run build:resident && npx playwright test -c playwright.resident-inbox.config.ts --workers=2
// Pictures: docs/design/evidence/resident-inquiries-2690/<project>-<name>.png (invented data only).
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/resident-inquiries-2690');
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const ORIGIN = 'https://res-demo.arx.example.test';
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = {
  'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store',
};
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

interface Inquiry {
  id: string; card_id: string; to: 'committee' | 'management'; subject: string; state: string; ticket: { number: number } | null;
  created_at: string; updated_at: string; replies: number; seen: number; ids: Set<string>;
  messages: Array<{ id: string; author: string; text: string; at: string; photo: null }>;
}
/** `down`: the gate cannot be reached - its calls fail as a lost connection does (the browser's offline switch alone does not stop
 * requests that a route answers, so the in-memory gate drops them itself). */
/** `lose`: how many new inquiries are stored and then have their answer dropped on the way back (a lost answer). */
interface Gate {
  session: string | null; n: number; lang: 'he' | 'en'; inquiries: Inquiry[]; posts: Array<Record<string, unknown>>; to: Array<'committee' | 'management'>;
  down: boolean; lose: number;
}

const newGate = (over: Partial<Gate> = {}): Gate => ({ session: null, n: 0, lang: 'he', inquiries: [], posts: [], to: ['committee', 'management'], down: false, lose: 0, ...over });
const json = (route: Route, status: number, body: unknown) => route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });
const AT = '2026-12-15T09:30:00Z';

function row(q: Inquiry) {
  return { id: q.id, card_id: q.card_id, to: q.to, subject: q.subject, state: q.state, ticket: q.ticket, created_at: q.created_at, updated_at: q.updated_at, unread: q.replies > q.seen };
}

async function serve(page: Page, gate: Gate): Promise<void> {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    if (url.search) return json(route, 404, { code: 'not_found' });
    if (p === '/home/' || p === '/home/d') return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(BUNDLE!, 'index.html')) });
    const asset = /^\/home\/assets\/([^/]+)$/.exec(p);
    if (asset) {
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    if (!p.startsWith('/home/api/')) return json(route, 404, { code: 'not_found' });
    if (gate.down) return route.abort('internetdisconnected');
    const name = `${req.method()} ${p.slice('/home/api'.length)}`;
    const body = req.postData() ? (JSON.parse(req.postData()!) as Record<string, unknown>) : null;
    if (name === 'GET /building') return json(route, 200, { building: 'מגדל האלה', organization: 'ניהול נכסים לדוגמה', kind: 'residential', lang: 'he' });
    if (name === 'POST /session') {
      gate.session = `s${(gate.n += 1)}`;
      return json(route, 200, { session: gate.session, expires_in: 900, device_id: 'd1' });
    }
    if (gate.session === null || req.headers()['x-gate-session'] !== gate.session) return json(route, 401, { code: 'session_required' });
    if (name === 'GET /me') {
      return json(route, 200, {
        device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: AT },
        cards: [{ id: 'c1', name: 'דנה לוי', role: 'tenant', building: 'מגדל האלה', unit: '23', lang: gate.lang }],
        consent: { asked: true, answer: 'no' }, new_devices: 0, features: ['inquiries'],
      });
    }
    if (name === 'GET /inquiries') {
      const items = [...gate.inquiries].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map(row);
      return json(route, 200, { inquiries: items, options: [{ card_id: 'c1', building: 'מגדל האלה', unit: '23', to: gate.to }], photo: true, unread: items.filter((i) => i.unread).length });
    }
    if (name === 'POST /inquiries') {
      gate.posts.push(body ?? {});
      const keys = Object.keys(body ?? {}).sort();
      if (keys.some((k) => !['client_request_id', 'to', 'subject', 'text', 'card_id', 'photo_id'].includes(k))) return json(route, 422, { code: 'invalid_body', fields: keys });
      const rid = String(body?.client_request_id ?? '');
      const same = gate.inquiries.find((q) => q.ids.has(rid));
      if (same) return json(route, 201, { inquiry: row(same) }); // stored once per request id
      const q: Inquiry = {
        id: `q${gate.inquiries.length + 1}abcdef0123`, card_id: 'c1', to: body?.to as 'committee', subject: String(body?.subject), state: 'sent', ticket: null,
        created_at: AT, updated_at: `2026-12-15T09:3${gate.inquiries.length + 1}:00Z`, replies: 0, seen: 0, ids: new Set([rid]),
        messages: body?.text ? [{ id: 'm1', author: 'resident', text: String(body.text), at: AT, photo: null }] : [],
      };
      gate.inquiries.push(q);
      if (gate.lose > 0) {
        gate.lose -= 1;
        return route.abort('connectionreset'); // stored here, the answer never reaches the phone
      }
      return json(route, 201, { inquiry: row(q) });
    }
    const one = /^GET \/inquiries\/([A-Za-z0-9]+)$/.exec(name);
    const reply = /^POST \/inquiries\/([A-Za-z0-9]+)\/reply$/.exec(name);
    const q = gate.inquiries.find((x) => x.id === (one ?? reply)?.[1]);
    if (one && q) {
      q.seen = q.replies;
      return json(route, 200, { inquiry: row(q), messages: q.messages });
    }
    if (reply && q) {
      if (q.state === 'closed') return json(route, 409, { code: 'inquiry_closed' });
      q.messages.push({ id: `m${q.messages.length + 1}`, author: 'resident', text: String(body?.text), at: '2026-12-15T10:05:00Z', photo: null });
      if (q.state === 'answered') q.state = 'seen';
      return json(route, 201, { inquiry: row(q), messages: q.messages });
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
  await page.goto(`${ORIGIN}/home/#${LINK}`);
  await page.locator('[data-tab="inquiries"]').click();
  await expect(page.locator('[data-section="inquiries"]')).toBeVisible();
}

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${info.project.name}-${name}.png`) });
}

/** No sideways scroll, every control at least 44 px tall, no CSP refusal. */
async function healthy(page: Page): Promise<void> {
  const r = await page.evaluate(() => {
    const small: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('button, input, textarea, select'))) {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0 && b.height < 44) small.push(`${el.tagName} ${el.textContent?.trim().slice(0, 20)} ${Math.round(b.height)}`);
    }
    return { over: document.documentElement.scrollWidth - window.innerWidth, small, csp: (window as unknown as { __csp: string[] }).__csp };
  });
  expect(r.over, 'no sideways scroll').toBeLessThanOrEqual(0);
  expect(r.small, 'touch targets').toEqual([]);
  expect(r.csp, 'no CSP refusal').toEqual([]);
}

test('a new inquiry: whom to address, a subject and the text; it is sent with its own request id and listed as sent', async ({ page }, info) => {
  const gate = newGate();
  await open(page, gate);
  await expect(page.locator('[data-role="inquiries-empty"]')).toBeVisible();
  await healthy(page);
  await shot(page, info, 'he-1-empty');
  await page.locator('[data-action="inquiry-new"]').click();
  await page.locator('[data-to="management"]').click();
  await expect(page.locator('[data-to="management"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-action="inquiry-send"]').click(); // no subject: said next to the field, nothing sent
  await expect(page.locator('[data-view="new"] .refusal')).toBeVisible();
  expect(gate.posts).toHaveLength(0);
  await page.locator('[data-field="subject"]').fill('נזילה בחדר המדרגות');
  await page.locator('[data-field="text"]').fill('יש מים ליד המעלית בקומה 2 מאז הבוקר.');
  await healthy(page);
  await shot(page, info, 'he-2-compose');
  await page.locator('[data-action="inquiry-send"]').click();
  await expect(page.locator('[data-inquiry]')).toHaveCount(1);
  await expect(page.locator('[data-inquiry]')).toContainText('נשלחה');
  expect(gate.posts).toHaveLength(1);
  expect(Object.keys(gate.posts[0]).sort()).toEqual(['client_request_id', 'subject', 'text', 'to']);
  expect(gate.posts[0].to).toBe('management');
  await healthy(page);
  await shot(page, info, 'he-3-sent');
});

test('the answer: "answered" with a new-answer mark, the conversation signed by the committee, a reply; then "in handling" with the ticket number', async ({ page }, info) => {
  const gate = newGate();
  gate.inquiries.push({
    id: 'q1abcdef0123', card_id: 'c1', to: 'committee', subject: 'רעש מהגג', state: 'answered', ticket: null, created_at: AT, updated_at: '2026-12-15T10:00:00Z',
    replies: 1, seen: 0, ids: new Set(['x-00000001']),
    messages: [{ id: 'm1', author: 'resident', text: 'יש רעש חזק מהגג בלילות.', at: AT, photo: null }, { id: 'm2', author: 'committee', text: 'תודה, נבדוק מחר עם הטכנאי.', at: '2026-12-15T10:00:00Z', photo: null }],
  });
  gate.inquiries.push({ id: 'q2abcdef0123', card_id: 'c1', to: 'management', subject: 'מנורה שרופה בלובי', state: 'in_handling', ticket: { number: 1207 }, created_at: AT, updated_at: '2026-12-14T08:00:00Z', replies: 0, seen: 0, ids: new Set(), messages: [] });
  await open(page, gate);
  await expect(page.locator('[data-inquiry="q1abcdef0123"]')).toContainText('נענתה');
  await expect(page.locator('[data-inquiry="q1abcdef0123"]')).toHaveAttribute('data-unread', 'true');
  await expect(page.locator('[data-inquiry="q2abcdef0123"]')).toContainText('בטיפול · קריאה 1207');
  await healthy(page);
  await shot(page, info, 'he-4-list');
  await page.locator('[data-inquiry="q1abcdef0123"] [data-action="inquiry-open"]').click();
  await expect(page.locator('[data-role="conversation"] [data-author="committee"]')).toContainText('ועד הבית');
  await page.locator('[data-field="reply"]').fill('מעולה, תודה רבה!');
  await page.locator('[data-action="inquiry-reply"]').click();
  await expect(page.locator('[data-role="conversation"] [data-author="resident"]')).toHaveCount(2);
  await healthy(page);
  await shot(page, info, 'he-5-conversation');
});

test('offline: the inquiry waits on the phone and is sent once when the connection returns; English reads left to right', async ({ page }, info) => {
  const gate = newGate({ lang: 'en' });
  await open(page, gate);
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  gate.down = true;
  await page.context().setOffline(true);
  await page.locator('[data-action="inquiry-new"]').click();
  await page.locator('[data-field="subject"]').fill('Broken intercom');
  await page.locator('[data-action="inquiry-send"]').click();
  await expect(page.locator('[data-outbox]')).toHaveCount(1);
  await expect(page.locator('[data-outbox]')).toContainText('Waiting to be sent');
  await shot(page, info, 'en-6-waiting');
  expect(gate.posts).toHaveLength(0); // nothing reached the gate while it was down
  gate.down = false;
  await page.context().setOffline(false);
  await expect(page.locator('[data-inquiry]')).toHaveCount(1, { timeout: 30_000 });
  await expect(page.locator('[data-outbox]')).toHaveCount(0);
  expect(gate.inquiries).toHaveLength(1);
  await healthy(page);
  await shot(page, info, 'en-7-sent');
});

test('a lost answer: the inquiry reached the gate but its answer did not; the retry carries the same request id and one inquiry is stored', async ({ page }) => {
  const gate = newGate({ lose: 1 });
  await open(page, gate);
  await page.locator('[data-action="inquiry-new"]').click();
  await page.locator('[data-field="subject"]').fill('נזילה בחדר המדרגות');
  await page.locator('[data-action="inquiry-send"]').click();
  await expect(page.locator('[data-outbox]')).toHaveCount(1); // the phone does not know it was stored: it keeps the item
  await expect.poll(() => gate.posts.length, { timeout: 30_000 }).toBe(2); // the outbox tries again by itself
  await expect(page.locator('[data-outbox]')).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator('[data-inquiry]')).toHaveCount(1);
  expect(gate.posts[1].client_request_id).toBe(gate.posts[0].client_request_id);
  expect(gate.inquiries).toHaveLength(1);
  await healthy(page);
});
