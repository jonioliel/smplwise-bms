import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import type { BillReport } from '../src/api/generated/wire-resident-bills';
import type { BillsHidden } from '../src/api/resident-bills';
import { EL, noOverflow, open, screen } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// RESIDENT-BILLS-UI-2800, the office's side: on the page of the bills, what residents reported as paid and waits for an answer, and the bills no resident
// is shown because nobody can say which of his units they are of. Needs the Vite DEV server, as electricity-accounts.spec.ts. Invented data only.
//   --project=desktop --project=tablet --project=mobile
const REPORTS: BillReport[] = [
  { kind: 'electricity', bill_id: 'e1', number: '2026-12-1007', customer_number: '1007', customer_name: 'דנה לוי', period: { start: '2026-12-01', end: '2026-12-31' }, total: '221.18', left: '221.18', due_on: '2027-01-20', means: 'transfer', reported_at: '2027-01-11T08:30:00Z', row_version: 4, paid_total: null, difference: null },
  { kind: 'electricity', bill_id: 'e2', number: '2026-12-1015', customer_number: '1015', customer_name: 'Bartholomew Fitzgerald-Montgomery', period: { start: '2026-12-01', end: '2026-12-31' }, total: '1284319.55', left: '1284319.55', due_on: null, means: null, reported_at: '2027-01-11T09:00:00Z', row_version: 2, paid_total: null, difference: null },
  { kind: 'water', bill_id: 'w1', number: '2026-12-1007/2', customer_number: '1007', customer_name: 'דנה לוי', period: { start: '2026-12-01', end: '2026-12-31' }, total: '143.36', left: '143.36', due_on: null, means: 'cash', reported_at: '2027-01-11T10:00:00Z', row_version: 1, paid_total: null, difference: null },
];
const HIDDEN: BillsHidden[] = [
  { kind: 'electricity', customer_id: 'c1', customer_number: '1021', customer_name: 'יוסי כהן', bills: 3, reason: 'no_place', meters: [{ id: 'm2', name: 'לוח סטודיו' }, { id: 'm5', name: 'לוח מחסן' }] },
  { kind: 'electricity', customer_id: 'c2', customer_number: '1033', customer_name: 'רות מזרחי', bills: 1, reason: 'other_unit', meters: [{ id: 'm7', name: 'לוח חניה 12' }] },
  { kind: 'water', customer_id: 'c1', customer_number: '1021', customer_name: 'יוסי כהן', bills: 2, reason: 'no_place', meters: [{ id: 'w9', name: 'מונה מים 9' }] },
];

interface Desk { reports: BillReport[]; hidden: BillsHidden[]; calls: string[]; status?: number }
async function serve(page: Page, d: Desk, at: string | RegExp = '**/api/v1/**'): Promise<void> {
  await page.route(at, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1/, '');
    d.calls.push(`${req.method()} ${p}${req.method() === 'POST' ? ` ${req.postData() ?? ''}` : ''}`);
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (d.status) return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, d.status);
    if (p === '/resident-bills/reports') return json({ items: d.reports });
    if (p === '/resident-bills/hidden') return json({ items: d.hidden });
    const said = /^\/resident-bills\/(\w+)\/(\w+)\/decline$/.exec(p) ?? /^\/(?:energy|infra\/water)\/(bills)\/(\w+)\/paid$/.exec(p);
    if (!said) return json({ code: 'not_found', user_message: 'לא נמצא', retryable: false, correlation_id: '', details: {} }, 404);
    d.reports = d.reports.filter((r) => r.bill_id !== said[2]);
    return json(p.endsWith('/decline') ? { items: d.reports } : {});
  });
}
// the first page of a cold dev server takes longer than the default 60 s on a loaded machine
test.describe.configure({ timeout: 300_000 });
const desk = 'resident-bills-desk';
const bills = async (page: Page, d: Desk, ctl = {}) => {
  await serve(page, d);
  await open(page, `${EL}/bills`, { ctl: { resident_bills: true, ...ctl } });
  await screen(page, 'bills');
};

// BILL-CORRECTED-LIST-2820: 743.40 were marked as paid and the correction is 460.20. Whoever paid both is due 743.40 and not the 283.20 of the bill, so no sum is promised.
test('a reported payment of a bill that corrects a paid one: what was paid already is said, and no sum to refund', async ({ page }, info) => {
  await bills(page, { reports: [{ ...REPORTS[0], total: '460.20', left: '460.20', paid_total: '743.40', difference: '-283.20' }], hidden: [], calls: [] });
  await page.locator(`${desk} [data-report] [data-received]`).click();
  const ask = page.locator('sw-confirm-dialog');
  await expect(ask).toContainText('743.40');
  await expect(ask).toContainText('כדאי לבדוק כמה להחזיר');
  await expect(ask).not.toContainText('283.20');
  await noOverflow(page);
  if (process.env.SW_BILLS_OUT) await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `desk-paid-twice-${info.project.name}.png`) });
});

test('what residents reported: this page\'s kind only, the bill one press away, confirmed or refused with a question first', async ({ page }, info) => {
  const d: Desk = { reports: [...REPORTS], hidden: HIDDEN, calls: [] };
  await bills(page, d);
  const rows = page.locator(`${desk} [data-report]`);
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('דנה לוי');
  await expect(rows.first()).toContainText('221.18');
  await expect(rows.first()).toContainText('העברה בנקאית');
  await expect(rows.first().locator('a')).toHaveAttribute('href', '#/infra/electricity/bills/e1');
  await expect(page.locator(`${desk} [data-hidden-bills]`)).toContainText('4 חשבונות');
  await noOverflow(page);
  if (process.env.SW_BILLS_OUT) await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `desk-${info.project.name}.png`), fullPage: true });

  await rows.first().locator('[data-received]').click();
  await page.locator('sw-confirm-dialog').getByRole('button', { name: 'ביטול' }).click();
  expect(d.calls.filter((c) => c.startsWith('POST')), 'nothing is marked before the answer').toEqual([]);
  await rows.first().locator('[data-received]').click();
  await page.locator('sw-confirm-dialog').getByRole('button', { name: 'סימון כשולם' }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.locator(`${desk} h3`), 'the pressed button went with its row: the keyboard stays at the reports').toBeFocused();
  expect(d.calls.find((c) => c.startsWith('POST'))).toBe('POST /energy/bills/e1/paid {"at":"2027-01-11","reference":"","row_version":4,"amount":"221.18","client_request_id":"rb-e1-4"}');

  await rows.first().locator('[data-not-received]').click();
  await page.locator('sw-confirm-dialog').getByRole('button', { name: 'לא התקבל' }).click();
  await expect(rows).toHaveCount(0);
  expect(d.calls).toContain('POST /resident-bills/electricity/e2/decline {}');
  await expect(page.locator(`${desk} [data-reports]`), 'nothing waits: no empty card').toHaveCount(0);
});

test('the bills no resident is shown: how many, why, and the meters that lack a unit', async ({ page }, info) => {
  await bills(page, { reports: [], hidden: HIDDEN, calls: [] });
  const box = page.locator(`${desk} [data-hidden-bills]`);
  await box.locator('summary').click();
  await expect(box.locator('[data-hidden-row]')).toHaveCount(2);
  await expect(box.locator('[data-hidden-row]').first()).toContainText('יוסי כהן');
  await expect(box.locator('[data-hidden-row]').first()).toContainText('למונים אין יחידה');
  await expect(box.locator('[data-hidden-row]').first().locator('a')).toHaveCount(2);
  await expect(box.locator('[data-hidden-row]').first().locator('a').first()).toHaveAttribute('href', '#/infra/electricity/control?meter=m2');
  await noOverflow(page);
  if (process.env.SW_BILLS_OUT) await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `desk-hidden-${info.project.name}.png`), fullPage: true });
});

test('nothing waits, residents get no bills, or the module is off: the page is as it was', async ({ page }) => {
  await bills(page, { reports: [], hidden: [], calls: [] });
  await expect(page.locator(`${desk} section, ${desk} details`)).toHaveCount(0);
  await bills(page, { reports: [], hidden: [], calls: [], status: 404 });
  await expect(page.locator(`${desk} section, ${desk} details, ${desk} [role="alert"]`)).toHaveCount(0);
  const off: Desk = { reports: REPORTS, hidden: HIDDEN, calls: [] };
  await page.unrouteAll();
  await bills(page, off, { resident_bills: false });
  await expect(page.locator(desk)).toHaveCount(0);
  expect(off.calls.filter((c) => c.includes('resident-bills'))).toEqual([]);
});

test('the server refuses: the reason is said and the report stays', async ({ page }) => {
  const d: Desk = { reports: [REPORTS[0]], hidden: [], calls: [] };
  await bills(page, d);
  await page.route('**/api/v1/energy/bills/e1/paid', (route) => route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ code: 'row_conflict', user_message: 'החשבון השתנה בינתיים.', retryable: false, correlation_id: '', details: {} }) }));
  await page.locator(`${desk} [data-received]`).click();
  await page.locator('sw-confirm-dialog').getByRole('button', { name: 'סימון כשולם' }).click();
  await expect(page.locator(`${desk} [role="alert"]`)).toContainText('החשבון השתנה בינתיים.');
  await expect(page.locator(`${desk} [data-report]`)).toHaveCount(1);
});

test('the water bills have the same, of the water only, and confirm with the water bill\'s own mark', async ({ page }) => {
  const d: Desk = { reports: [...REPORTS], hidden: HIDDEN, calls: [] };
  await installWaterMock(page, { modules: { tenants: true, tenants_kind: 'residential', customers: true } });
  await serve(page, d, /\/api\/v1\/(resident-bills\/|infra\/water\/bills\/w1\/paid)/);
  await page.goto(waterUrl('/infra/water/bills'));
  await expect(page.locator('[data-water="bills"][data-state="ready"]')).toBeVisible({ timeout: 90_000 });
  const rows = page.locator(`${desk} [data-report]`);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('143.36');
  await expect(rows.first().locator('a')).toHaveAttribute('href', '#/infra/water/bills/w1');
  await page.locator(`${desk} summary`).click();
  await expect(page.locator(`${desk} [data-hidden-row] a`)).toHaveAttribute('href', '#/infra/water/meters?meter=w9');
  await rows.first().locator('[data-received]').click();
  await page.locator('sw-confirm-dialog').getByRole('button', { name: 'סימון כשולם' }).click();
  await expect(rows).toHaveCount(0);
  expect(d.calls.find((c) => c.startsWith('POST'))).toBe('POST /infra/water/bills/w1/paid {"at":"2027-01-11","reference":"","row_version":1,"amount":"143.36","client_request_id":"rb-w1-1"}');
});

test('in English, dark, with the text at twice its size: nothing runs over the card or out of the page', async ({ page }, info) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ }
  });
  await serve(page, { reports: [...REPORTS], hidden: HIDDEN, calls: [] });
  await open(page, `${EL}/bills`, { ctl: { resident_bills: true }, scheme: 'dark' });
  await screen(page, 'bills');
  await expect(page.locator(`${desk} [data-report]`)).toHaveCount(2);
  await page.locator(`${desk} summary`).click();
  await expect(page.locator(`${desk} [data-reports]`)).toContainText('Payments residents reported: 2');
  await expect(page.locator(`${desk} [data-hidden-row]`).first()).toContainText('The meters have no unit');
  if (process.env.SW_BILLS_OUT) await page.locator(`${desk} [data-reports]`).screenshot({ path: path.join(process.env.SW_BILLS_OUT, `desk-en-${info.project.name}.png`) });
  await page.locator(desk).evaluate((el) => {
    for (const [name, px] of [['md', 14], ['sm', 13]] as const) (el as HTMLElement).style.setProperty(`--sw-fs-${name}`, `${px * 2}px`);
  });
  const out = await page.locator(desk).evaluate((el) => {
    const root = el.shadowRoot!;
    return [...root.querySelectorAll('section, details')].flatMap((card) => {
      const box = card.getBoundingClientRect();
      return [...card.querySelectorAll('bdi, a, small, sw-button, summary, p, b')].filter((x) => {
        const r = x.getBoundingClientRect();
        return r.width > 0 && (r.left < box.left - 1 || r.right > box.right + 1);
      }).map((x) => x.textContent!.trim().slice(0, 40));
    });
  });
  expect(out).toEqual([]);
  if (process.env.SW_BILLS_OUT) await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `desk-en-large-${info.project.name}.png`), fullPage: true });
});
