import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TENANTS-PAY-2690 evidence: the payments tab of the residents' page from its BUILT bundle (npm run build:resident -> frontend/dist-resident,
// or SW_RESIDENT_BUNDLE), served by route interception on an invented https origin with the public listener's headers, and the gate
// answered by a small in-memory gate (the way evidence-resident-2690.spec.ts of TENANTS-PAGE-2690 does it; the device is already paired).
// The apartment's rows and their states, the reminder of the day, the payee and the link as text, "I paid" with an optional means
// (the body the gate gets), the answer that never names a resident, the building whose payments are off, the treasurer-only building,
// and a feature the installation does not carry (no tab). Three sizes; invented data only.
//   npm run build:resident && npx playwright test tests/evidence-resident-payments-2690.spec.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const ORIGIN = 'https://res-pay.arx.example.test';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

interface Gate {
  features: string[];
  off: boolean;
  canReport: boolean;
  enough: boolean;
  rows: Array<Record<string, unknown>>;
  bodies: Array<{ route: string; body: Record<string, unknown> }>;
  calls: string[];
}

const row = (id: string, title: string, state: string, notice: string | null, over: Record<string, unknown> = {}) => ({
  id, title, amount_minor: 25000, currency: 'ILS', due_date: '2027-03-10', period: '2027-03', state, notice, unit: '23', building: 'מגדל האלה',
  payee: 'גזבר הוועד, דירה 9', pay_link: '', can_report: state === 'unpaid' || state === 'late', ...over,
});

function newGate(over: Partial<Gate> = {}): Gate {
  return {
    features: ['payments'], off: false, canReport: true, enough: false, bodies: [], calls: [],
    rows: [
      row('r-late', 'ועד בית פברואר', 'late', 'late', { due_date: '2027-02-10', period: '2027-02' }),
      row('r-mar', 'ועד בית מרץ', 'unpaid', 'before', { pay_link: 'https://pay.example.test/b7' }),
      row('r-lift', 'שיפוץ המעלית - תשלום שני מתוך שלושה, לפי החלטת האסיפה הכללית', 'reported', null, { amount_minor: 120050 }),
      row('r-jan', 'ועד בית ינואר', 'paid', null, { due_date: '2027-01-10', period: '2027-01' }),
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
        cards: [{ id: 'c1', name: 'דנה לוי', role: 'tenant', building: 'מגדל האלה', unit: '23', lang: 'he' }],
        consent: { asked: true, answer: 'yes' }, new_devices: 0, features: gate.features,
      });
    }
    if (name === 'GET /charges') {
      if (gate.off) return json(route, 404, { code: 'not_found' });
      return json(route, 200, { charges: gate.rows, can_report: gate.canReport });
    }
    const rep = /^POST \/charges\/([^/]+)\/report$/.exec(name);
    if (rep) {
      const r = gate.rows.find((x) => x.id === rep[1]);
      if (!r) return json(route, 404, { code: 'not_found' });
      if (!gate.canReport) return json(route, 409, { code: 'report_off' });
      // TENANTS-ANSWERS-B-2690 Q14: the gate refuses a card-like note (the real rule: services/tenants/payments.refused_text)
      if (typeof body?.note === 'string' && /\d{4}[\s-]?\d{4}[\s-]?\d{4}/.test(body.note)) return json(route, 422, { code: 'validation', details: { fields: ['note'] } });
      r.state = gate.enough ? 'paid' : 'reported';
      r.can_report = false;
      r.notice = null;
      return json(route, 200, { charge: r });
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

test.describe('TENANTS-PAY-2690 the residents\' payments tab', () => {
  test('the apartment\'s rows: what is due first, the reminder of the day, the payee and the link as text; nothing names a resident', async ({ page }) => {
    const gate = newGate();
    await open(page, gate);
    const tabs = page.locator('nav [data-tab]');
    expect(await tabs.evaluateAll((els) => els.map((e) => e.getAttribute('data-tab')))).toEqual(['home', 'payments', 'settings']);
    await page.locator('nav [data-tab="payments"]').click();
    const s = page.locator('[data-screen="payments"]');
    await expect(s).toBeVisible();
    await expect(s.locator('[data-charge]')).toHaveCount(4);
    await expect(s.locator('[data-charge="r-late"] [data-state="late"]')).toBeVisible();
    await expect(s.locator('[data-charge="r-late"] [data-notice="late"]')).toBeVisible();
    await expect(s.locator('[data-charge="r-mar"] [data-notice="before"]')).toBeVisible();
    await expect(s.locator('[data-charge="r-mar"] [data-pay-link]')).toContainText('https://pay.example.test/b7');
    await expect(s.locator('a')).toHaveCount(0);
    await expect(s.locator('[data-charge="r-lift"]')).toContainText('ממתין לאישור הוועד');
    await expect(s.locator('[data-charge="r-lift"] [data-action="i-paid"]')).toHaveCount(0);
    await expect(s.locator('[data-charge="r-jan"] [data-action="i-paid"]')).toHaveCount(0);
    await expect(s).not.toContainText('דנה לוי');
    await healthy(page);
  });

  test('"I paid": a second press with an optional means; the gate gets only the means and the request id; the row becomes reported', async ({ page }) => {
    const gate = newGate();
    await open(page, gate);
    await page.locator('nav [data-tab="payments"]').click();
    const card = page.locator('[data-charge="r-mar"]');
    await card.locator('[data-action="i-paid"]').click();
    await card.locator('[data-means="transfer"]').click();
    await healthy(page);
    await card.locator('[data-action="i-paid-confirm"]').click();
    await expect(page.locator('[data-pay-message="sentReported"]')).toBeVisible();
    const sent = gate.bodies.filter((b) => b.route === 'POST /charges/r-mar/report');
    expect(sent).toHaveLength(1);
    expect(Object.keys(sent[0].body).sort()).toEqual(['client_request_id', 'means']);
    expect(sent[0].body.means).toBe('transfer');
    await expect(page.locator('[data-charge="r-mar"]')).toHaveAttribute('data-charge-state', 'reported');
    // "cancel" sends nothing
    await page.locator('[data-charge="r-late"] [data-action="i-paid"]').click();
    await page.locator('[data-charge="r-late"] [data-action="i-paid-cancel"]').click();
    expect(gate.bodies.filter((b) => b.route === 'POST /charges/r-late/report')).toHaveLength(0);
  });

  test('"I paid" with a short note for the treasurer: a refused note keeps the box open; the note goes with the report (owner answer Q14)', async ({ page }) => {
    const gate = newGate();
    await open(page, gate);
    await page.locator('nav [data-tab="payments"]').click();
    const card = page.locator('[data-charge="r-mar"]');
    await card.locator('[data-action="i-paid"]').click();
    const note = card.locator('input[data-field="note"]');
    await expect(note).toHaveAttribute('maxlength', '140');
    await expect(card).toContainText('רק הגזבר והניהול רואים אותה');
    await note.fill('4580 4580 4580 4580');
    await card.locator('[data-action="i-paid-confirm"]').click();
    await expect(page.locator('[data-pay-message="noteRefused"]')).toBeVisible();
    await expect(note).toHaveValue('4580 4580 4580 4580'); // the box stays open with the text, to fix it
    await note.fill('שילמתי בהעברה ביום ראשון');
    await healthy(page);
    await page.screenshot({ path: path.resolve(HERE, `../test-results/tenants-answers-b-2690/resident-note-${test.info().project.name}.png`) });
    await card.locator('[data-action="i-paid-confirm"]').click();
    await expect(page.locator('[data-pay-message="sentReported"]')).toBeVisible();
    const sent = gate.bodies.filter((b) => b.route === 'POST /charges/r-mar/report');
    expect(sent).toHaveLength(2);
    expect(Object.keys(sent[1].body).sort()).toEqual(['client_request_id', 'note']);
    expect(sent[1].body.note).toBe('שילמתי בהעברה ביום ראשון');
  });

  test('a treasurer-only building has no "I paid"; a building with payments off says so; no feature, no tab', async ({ page }) => {
    const gate = newGate({ canReport: false });
    gate.rows = gate.rows.map((r) => ({ ...r, can_report: false }));
    await open(page, gate);
    await page.locator('nav [data-tab="payments"]').click();
    await expect(page.locator('[data-report-off]')).toBeVisible();
    await expect(page.locator('[data-action="i-paid"]')).toHaveCount(0);
    gate.off = true;
    await page.goto('about:blank');
    await page.goto(`${ORIGIN}/home/`);
    // RELEASE-2690-TRAIN: the page opens again on the tab it was left on (TENANTS-PAGE-2690 keeps the tab), so the payments tab is
    // already in front and says the building turned it off; it used to wait for home here (red at this row's own head as well)
    await expect(page.locator('[data-screen="payments"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('nav [data-tab="payments"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-payments-off]')).toBeVisible();
    gate.features = [];
    await page.goto('about:blank');
    await page.goto(`${ORIGIN}/home/`);
    // no feature, no tab: the kept tab is gone, so the page opens on home
    await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('nav [data-tab="payments"]')).toHaveCount(0);
  });
});
