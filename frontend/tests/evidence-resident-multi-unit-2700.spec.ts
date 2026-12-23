import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { named, nameOf } from './helpers/unit-types';

// TENANTS-MULTI-UNIT evidence (docs/changes/TENANTS-MULTI-UNIT.md): one person, several units, on the residents' page - from its BUILT
// bundle (npm run build:resident -> frontend/dist-resident, or SW_RESIDENT_BUNDLE), served by route interception on an invented https
// origin, the gate answered by a small in-memory gate (as evidence-resident-payments-2690.spec.ts does). The header lists every unit;
// the payments list shows a unit picker only for more than one unit; the inquiry form offers one choice per unit and sends the card and
// the unit. Three sizes; invented data only.
//   npm run build:resident && npx playwright test tests/evidence-resident-multi-unit-2700.spec.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const ORIGIN = 'https://res-multi.arx.example.test';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

interface Gate { units: { id: string; label: string; extra: boolean }[]; rows: Array<Record<string, unknown>>; bodies: Array<{ route: string; body: Record<string, unknown> }> }

const row = (id: string, title: string, unit: string, state = 'unpaid') => ({
  id, title, amount_minor: 25000, currency: 'ILS', due_date: '2027-03-10', period: '2027-03', state, notice: null, unit, building: 'מגדל האלה',
  payee: 'גזבר הוועד', pay_link: '', can_report: state === 'unpaid',
});

const TWO = [{ id: 'u23', label: '23', extra: false }, { id: 'u24', label: '24', extra: true }];

function newGate(units = TWO): Gate {
  const rows = [row('r23', 'ועד בית מרץ', '23'), row('r23b', 'שיפוץ הלובי', '23', 'paid')];
  if (units.length > 1) rows.push(row('r24', 'ועד בית מרץ', '24'));
  return { units, rows, bodies: [] };
}

// UNIT-TYPES-2780: every unit of an answer carries its name, as the gate sends it
const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(named(body)) });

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
    if (name === 'POST /session') {
      session = 's1';
      return json(route, 200, { session, expires_in: 900, device_id: 'd1' });
    }
    if (req.headers()['x-gate-session'] !== session) return json(route, 401, { code: 'session_required' });
    if (name === 'GET /me') {
      return json(route, 200, {
        device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: '2026-12-15T09:00:00Z' },
        cards: [{ id: 'c1', name: 'דנה לוי', role: 'owner', building: 'מגדל האלה', unit: '23', lang: 'he', units: gate.units.map((u) => ({ ...u, name: nameOf('apartment', u.label) })) }],
        consent: { asked: false, answer: 'yes' }, consent_editable: true, new_devices: 0, features: ['payments', 'inquiries'],
      });
    }
    if (name === 'GET /charges') return json(route, 200, { charges: gate.rows, can_report: true });
    if (name === 'GET /inquiries') {
      return json(route, 200, { inquiries: [], photo: false, unread: 0,
        options: gate.units.map((u) => ({ card_id: 'c1', unit_id: u.id, building: 'מגדל האלה', unit: u.label, to: ['management'] })) });
    }
    if (name === 'POST /inquiries') {
      const at = '2026-12-16T10:00:00Z';
      return json(route, 201, { inquiry: { id: 'i1', card_id: 'c1', to: 'management', subject: String(body?.subject ?? ''), state: 'sent', ticket: null, created_at: at, updated_at: at, unread: false },
        messages: [] });
    }
    return json(route, 404, { code: 'not_found' });
  });
}

async function open(page: Page, gate: Gate): Promise<void> {
  await serve(page, gate);
  await page.goto(`${ORIGIN}/home/`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
}

async function sideways(page: Page): Promise<void> {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over, 'no sideways scroll').toBeLessThanOrEqual(0);
}

const shot = (page: Page, name: string, info: { project: { name: string } }) =>
  page.screenshot({ path: path.resolve(HERE, `../../docs/evidence/tenants-multi-unit/resident-${name}-${info.project.name}.png`) });

test.describe('TENANTS-MULTI-UNIT the residents\' page', () => {
  test('the header lists both units; the payments list offers a unit picker and filters by it', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    await expect(page.locator('header .units')).toHaveText('דירה 23 · דירה 24');
    await page.locator('nav [data-tab="payments"]').click();
    const s = page.locator('[data-screen="payments"]');
    await expect(s.locator('[data-charge]')).toHaveCount(3);
    const picker = s.locator('[data-unit-picker]');
    await expect(picker.locator('button')).toHaveText(['כל היחידות', 'דירה 23', 'דירה 24']);
    await picker.locator('[data-unit-pick="מגדל האלה|דירה 24"]').click();
    await expect(s.locator('[data-charge]')).toHaveCount(1);
    await expect(s.locator('[data-charge="r24"]')).toBeVisible();
    await expect(picker.locator('[data-unit-pick="מגדל האלה|דירה 24"]')).toHaveAttribute('aria-pressed', 'true');
    await sideways(page);
    await shot(page, 'payments', info);
    await picker.locator('[data-unit-pick="all"]').click();
    await expect(s.locator('[data-charge]')).toHaveCount(3);
  });

  test('one unit: no picker anywhere', async ({ page }) => {
    const gate = newGate([{ id: 'u23', label: '23', extra: false }]);
    await open(page, gate);
    await expect(page.locator('header .units')).toHaveText('דירה 23');
    await page.locator('nav [data-tab="payments"]').click();
    await expect(page.locator('[data-screen="payments"] [data-charge]')).toHaveCount(2);
    await expect(page.locator('[data-unit-picker]')).toHaveCount(0);
    await page.locator('nav [data-tab="inquiries"]').click();
    await page.locator('[data-action="inquiry-new"]').click();
    await expect(page.locator('select[data-field="card"]')).toHaveCount(0);
  });

  test('a new inquiry: one choice per unit; the gate gets the card and the chosen unit', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    await page.locator('nav [data-tab="inquiries"]').click();
    await page.locator('[data-action="inquiry-new"]').click();
    const sel = page.locator('select[data-field="card"]');
    await expect(sel.locator('option')).toHaveText(['מגדל האלה · דירה 23', 'מגדל האלה · דירה 24']);
    await sel.selectOption('c1|u24');
    await page.locator('[data-field="subject"]').fill('נזילה בחניה');
    await sideways(page);
    await shot(page, 'inquiry', info);
    await page.locator('form button[type="submit"], [data-action="inquiry-send"]').first().click();
    await expect.poll(() => gate.bodies.filter((b) => b.route === 'POST /inquiries').length).toBe(1);
    const sent = gate.bodies.find((b) => b.route === 'POST /inquiries')!.body;
    expect(sent.card_id).toBe('c1');
    expect(sent.unit_id).toBe('u24');
  });
});
