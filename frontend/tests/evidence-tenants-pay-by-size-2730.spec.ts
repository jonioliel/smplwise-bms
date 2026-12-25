import { test, expect, type Page, type Route } from '@playwright/test';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { named, unitTypes } from './helpers/unit-types';

// TENANTS-PAY-BY-SIZE-2730: the three ways of a payment demand's amount in the payments tab of Tenant Relations (#/tenants/payments),
// every project (desktop 1440x900, tablet 1024x768, phone 390x844), against a mocked API: the way is chosen in the new-demand form
// (the same amount for everyone / an amount per unit kind / a rate per square metre), the preview lists every unit with its amount
// before anything is sent (paged, never a long list), a unit that cannot be priced is named and stops the demand, each unit's row
// shows its own amount (and the area it was priced by), and the control screen never scrolls. Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-pay-by-size-2730.spec.ts --workers=2

// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const DUE = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
type Split = 'same' | 'kind' | 'area';

interface Calls {
  previews: Record<string, unknown>[];
  creates: Record<string, unknown>[];
}

const KIND_OF = (k: number) => (k === 0 ? 'shop' : 'apartment');

/** Six floors, two units each and twelve on floor 2; floor 1 holds a shop. Areas from 48 m2 up. */
function floors() {
  return [6, 5, 4, 3, 2, 1].map((lv) => ({
    id: `f${lv}`, name: `קומה ${lv}`, level: lv,
    units: Array.from({ length: lv === 2 ? 12 : 2 }, (_, k) => ({ id: `u${lv}-${k + 1}`, label: String(lv * 10 + k + 1), kind: lv === 1 ? KIND_OF(k) : 'apartment', area: 4800 + lv * 1000 + k * 150 })),
  }));
}

function amountOf(split: Split, kind: string, area: number, body: Record<string, unknown>): number | null {
  if (split === 'kind') return ((body.kind_amounts ?? {}) as Record<string, number>)[kind] ?? null;
  if (split === 'area') return Math.floor((area * Number(body.area_rate_minor) + 5000) / 10000) * 100;
  return Number(body.amount_minor);
}

function previewOf(body: Record<string, unknown>, missingArea: string[] = []) {
  const split = (body.split ?? 'same') as Split;
  const units = floors().flatMap((f) => f.units.map((u) => {
    const noArea = split === 'area' && missingArea.includes(u.id);
    const amount = noArea ? null : amountOf(split, u.kind, u.area, body);
    return { unit_id: u.id, unit_label: u.label, unit_kind: u.kind, floor_id: f.id, floor_name: f.name, area_centi: noArea ? null : u.area, amount_minor: amount,
      problem: noArea ? 'no_area' : amount === null ? 'no_amount' : null };
  }));
  const priced = units.filter((u) => u.problem === null);
  return { split, currency: 'ILS', count: priced.length, total_minor: priced.reduce((s, u) => s + (u.amount_minor ?? 0), 0), problems: units.length - priced.length, same: [], units };
}

function detailOf(split: Split) {
  const body = split === 'area' ? { area_rate_minor: 1250 } : split === 'kind' ? { kind_amounts: { apartment: 30000, shop: 55000 } } : { amount_minor: 25000 };
  const p = previewOf({ split, ...body });
  const rows = p.units.map((u, i) => ({
    id: `r-${u.unit_id}`, unit_id: u.unit_id, unit_label: u.unit_label, unit_kind: u.unit_kind, floor_id: u.floor_id, floor_name: u.floor_name, period: '2027-03', due_date: '2027-03-10',
    state: i % 3 === 0 ? 'paid' : 'unpaid', paid_via: i % 3 === 0 ? 'approval' : null, means: i % 3 === 0 ? 'transfer' : null, reference: i % 3 === 0 ? 'קבלה 1' : '', reported_at: null,
    decided_at: i % 3 === 0 ? '2027-03-09T09:00:00Z' : null, revision: 2, reporters: [], amount_minor: u.amount_minor ?? 0, area_centi: split === 'area' ? u.area_centi : null,
  }));
  const expected = rows.reduce((s, r) => s + r.amount_minor, 0);
  const collected = rows.filter((r) => r.state === 'paid').reduce((s, r) => s + r.amount_minor, 0);
  const counts = { unpaid: rows.filter((r) => r.state === 'unpaid').length, late: 0, reported: 0, paid: rows.filter((r) => r.state === 'paid').length, exempt: 0, total: rows.length,
    expected_minor: expected, collected_minor: collected };
  const charge = { id: `ch-${split}`, building_id: 'b-sea', building_name: 'מגדל הים', title: split === 'area' ? 'ועד בית לפי שטח' : split === 'kind' ? 'ועד בית לפי סוג' : 'ועד בית',
    amount_minor: Math.min(...rows.map((r) => r.amount_minor)), currency: 'ILS', due_date: '2027-03-10', recurrence: 'monthly', audience: { floors: [], units: [], kinds: [] },
    payee: 'גזבר הוועד', pay_link: '', state: 'open', created_at: '2027-01-01T08:00:00Z', closed_at: null, revision: 3, period: '2027-03', counts,
    split, kind_amounts: split === 'kind' ? body.kind_amounts : {}, area_rate_minor: split === 'area' ? 1250 : null };
  const pic = floors().map((f) => ({ id: f.id, name: f.name, level: f.level, units: f.units.map((u) => ({ id: u.id, label: u.label, kind: u.kind, row_id: `r-${u.id}`,
    state: rows.find((r) => r.unit_id === u.id)!.state })) }));
  return { charge, periods: ['2027-03'], period: '2027-03', rows, floors: pic, counts, mode: 'report_then_approve', can_manage: true, can_delete: false };
}

async function install(page: Page, o: { missingArea?: string[] } = {}): Promise<Calls> {
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.payments.view', 'tenants.payments.manage', 'notices.view'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const calls: Calls = { previews: [], creates: [] };
  const details = (['area', 'kind', 'same'] as Split[]).map(detailOf);
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    if (p === 'tenants/unit-types') return json(route, unitTypes());
    if (p === 'tenants/charges' && m === 'GET') {
      return json(route, { buildings: [{ id: 'b-sea', name: 'מגדל הים', site_name: 'האתר', can_manage: true }], total: details.length, offset: 0, limit: 50, charges: details.map((d) => d.charge) });
    }
    if (p === 'tenants/charges/preview' && m === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      calls.previews.push(body);
      return json(route, previewOf(body, o.missingArea));
    }
    if (p === 'tenants/charges' && m === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      calls.creates.push(body);
      return json(route, { charge: { ...details[1].charge, id: 'ch-new', title: String(body.title) } }, 201);
    }
    if (p === 'tenants/buildings/b-sea/structure') {
      return json(route, { building_id: 'b-sea', revision: 'r1', floors: floors().map((f) => ({ id: f.id, name: f.name, level: f.level,
        units: f.units.map((x) => ({ id: x.id, floor_id: f.id, label: x.label, kind: x.kind, entrance: '', sort_order: 0, cards: 1, state: 'occupied', revision: 1, area_centi: x.area })) })) });
    }
    const one = /^tenants\/charges\/([^/]+)$/.exec(p);
    if (one && m === 'GET') {
      const d = details.find((x) => x.charge.id === one[1]) ?? details[1];
      return json(route, d);
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const scr = (page: Page) => page.locator('sw-app tenants-payments');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 900;
const isNarrow = (page: Page) => (page.viewportSize()?.width ?? 1440) < 1100;

async function open(page: Page, o: { missingArea?: string[] } = {}) {
  const calls = await install(page, o);
  await gotoApp(page, '/?design=a&skin=classic&scheme=light#/tenants/payments');
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  return calls;
}

/** Nothing in the screen scrolls: not the document, not the screen, not a panel (the payments spec's measure). */
async function noScroll(page: Page) {
  await settle(page);
  const r = await scr(page).evaluate((host) => {
    const root = host.shadowRoot!;
    const over = (el: Element) => (el as HTMLElement).scrollHeight > (el as HTMLElement).clientHeight + 1 || (el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1;
    const panels = [...root.querySelectorAll('.panel')].filter((p) => (p as HTMLElement).offsetParent !== null);
    return {
      doc: document.documentElement.scrollHeight - innerHeight, docW: document.documentElement.scrollWidth - innerWidth,
      host: (host as HTMLElement).scrollHeight - (host as HTMLElement).clientHeight,
      panels: panels.filter(over).map((p) => p.getAttribute('data-step') ?? p.className),
    };
  });
  expect(r.doc, 'the document does not scroll').toBeLessThanOrEqual(1);
  expect(r.docW, 'no sideways scroll').toBeLessThanOrEqual(1);
  expect(r.host, 'the screen does not scroll').toBeLessThanOrEqual(1);
  expect(r.panels, 'no panel overflows').toEqual([]);
}

/** The preview's list never scrolls: it is paged. */
async function previewFits(page: Page) {
  const over = await scr(page).locator('[data-preview-list]').evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(over, 'the preview list is paged, not scrolled').toBeLessThanOrEqual(1);
}

async function fillBasics(page: Page, title: string) {
  const dlg = scr(page).locator('[data-new-charge]');
  await dlg.locator('input[data-f="title"]').fill(title);
  await dlg.locator('input[data-f="due"]').fill(DUE);
  return dlg;
}

test.describe('TENANTS-PAY-BY-SIZE-2730 the amount of each unit', () => {
  test('an amount per unit kind: the preview shows every unit and its amount, then the demand opens', async ({ page }) => {
    const calls = await open(page);
    const s = scr(page);
    await s.locator('[data-new-charge-open]').click();
    const dlg = await fillBasics(page, 'ועד בית לפי סוג');
    await dlg.locator('[data-f="split"]').getByText('לפי סוג יחידה').click();
    await expect(dlg.locator('input[data-f="amount"]')).toHaveCount(0);
    await expect(dlg.locator('[data-kinds]')).toHaveCount(0);
    await dlg.locator('input[data-kind-amount="apartment"]').fill('300');
    await dlg.locator('input[data-kind-amount="shop"]').fill('550');
    await s.locator('[data-preview-charge]').click();
    await expect.poll(() => calls.previews.length).toBe(1);
    expect(calls.previews[0]).toMatchObject({ split: 'kind', kind_amounts: { apartment: 30000, shop: 55000 }, audience: { kinds: ['apartment', 'shop'] } });
    expect(calls.previews[0]).not.toHaveProperty('amount_minor');
    expect(calls.creates).toEqual([]);
    const pv = s.locator('[data-preview]');
    await expect(pv).toBeVisible();
    await expect(pv.locator('[data-preview-total]')).toContainText('22');
    await expect(pv.locator('[data-preview-total]')).toContainText('6,850');
    await expect(pv.locator('[data-preview-row="u6-1"]')).toContainText('300');
    await expect(pv.locator('[data-preview-row]').first()).toBeVisible();
    await previewFits(page);
    await expect(pv.locator('sw-pager')).toBeVisible();
    // the shop of floor 1 is on the last page (8 units a page, the building's order)
    await pv.locator('sw-pager [data-pager-next]').click();
    await pv.locator('sw-pager [data-pager-next]').click();
    await expect(pv.locator('[data-preview-row="u1-1"]')).toContainText('550');
    await previewFits(page);
    await expect(pv.locator('[data-preview-problems]')).toHaveCount(0);
    await s.locator('[data-save-charge]').click();
    await expect.poll(() => calls.creates.length).toBe(1);
    expect(calls.creates[0]).toEqual({ ...calls.previews[0], same_seen: [] });
    await expect(s.locator('[data-notice]')).toContainText('נפתחה');
    // the screen then loads the new demand (the mock answers the demand by kind); its panels slide in, so the measure waits for it
    await expect(s.locator('[data-payments-picture="ch-kind"]')).toBeVisible();
    await noScroll(page);
  });

  test('a rate per square metre: a unit without an area is named and the demand cannot open', async ({ page }) => {
    const calls = await open(page, { missingArea: ['u6-1', 'u6-2'] });
    const s = scr(page);
    await s.locator('[data-new-charge-open]').click();
    const dlg = await fillBasics(page, 'ועד בית לפי שטח');
    await dlg.locator('[data-f="split"]').getByText('לפי שטח').click();
    await dlg.locator('input[data-f="rate"]').fill('12.50');
    await expect(dlg).toContainText('לשקל');
    await s.locator('[data-preview-charge]').click();
    await expect.poll(() => calls.previews.length).toBe(1);
    expect(calls.previews[0]).toMatchObject({ split: 'area', area_rate_minor: 1250 });
    const pv = s.locator('[data-preview]');
    await expect(pv.locator('[data-preview-problems]')).toContainText('2');
    await expect(pv.locator('[data-preview-row="u6-1"]')).toHaveAttribute('data-problem', 'no_area');
    await expect(s.locator('[data-save-charge]')).toBeDisabled();
    await previewFits(page);
    await s.locator('[data-preview-back]').click();
    await expect(dlg.locator('input[data-f="rate"]')).toHaveValue('12.50');
    expect(calls.creates).toEqual([]);
  });

  test('each unit shows its own amount and area; the list says how a demand prices; nothing scrolls', async ({ page }) => {
    await open(page);
    const s = scr(page);
    if (!isNarrow(page)) {
      await expect(s.locator('[data-charge="ch-area"] .amt')).toContainText('מ"ר');
      await expect(s.locator('[data-charge="ch-kind"] .amt')).toContainText('לפי סוג');
    }
    await expect(s.locator('[data-payments-picture="ch-area"] h2 small')).toContainText('מ"ר');
    await noScroll(page);
    if (isPhone(page)) await s.locator('sw-segmented.steps').getByText('הבניין').click();
    await s.locator('tenants-payments-picture button.u[data-unit="u5-2"]').click();
    if (isPhone(page)) await expect(s.locator('[data-payments-unit="u5-2"]')).toBeVisible();
    const amount = s.locator('[data-payments-unit="u5-2"] [data-row-amount]');
    // 99.5 m2 x 12.50 = 1243.75 -> 1244
    await expect(amount).toContainText('1,244');
    await expect(amount).toContainText('99.5');
    await noScroll(page);
  });
});
