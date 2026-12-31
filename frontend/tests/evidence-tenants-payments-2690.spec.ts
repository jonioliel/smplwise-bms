import { test, expect, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { english, inLang } from './helpers/page-lang';
import { settle } from './helpers/settle';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { named, unitTypes } from './helpers/unit-types';

// TENANTS-PAY-2690: the payments tab of Tenant Relations (#/tenants/payments: the category page of TENANTS-CORE-2690 draws
// `<tenants-payments>` from its screen registry), every project (desktop 1440x900, tablet 1024x768, phone 390x844), against a mocked
// API: the demands, the building picture by payment state with its counts, the rows that wait for approval, the treasurer's approve
// (a means and a reference first), exempt and back to unpaid, a stale row, the new demand (no card / bank / standing-order field; a
// card-like text stopped before the server), close, the export, the committee in view-only, the module off, and no scrolling in the
// control screen with long Hebrew titles and a crowded floor. Invented data only.

// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
// PAYMENT-ASK-ONCE-2820: the pictures are kept with SW_BILLS_OUT=<dir>
const OUT = process.env.SW_BILLS_OUT ?? '';
const shot = async (page: Page, name: string) => { if (OUT) await page.screenshot({ path: path.join(OUT, `${test.info().project.name}-pay-${name}.png`) }); };
const LONG = 'דמי ועד בית חודשיים לתחזוקת הלובי, המעליות והגינה - מגדל הים בניין מגורים';
const CYCLE = ['paid', 'reported', 'late', 'unpaid', 'exempt', 'paid', 'none'] as const;
// the new demand's due date: ten days from the day the test runs (inside the form's window of a monthly demand)
const DUE = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);

interface Opts {
  off?: boolean;
  canManage?: boolean;
  mode?: 'report_then_approve' | 'treasurer_only' | 'report_enough';
  refuseMark?: string;
  noCharges?: boolean;
  many?: boolean;
  canDelete?: boolean;
  loseAnswer?: boolean; // PAYMENT-ASK-ONCE-2820: the first demand is opened and its answer never arrives
  alreadyOpened?: boolean;
  same?: { id: string; title: string; state: 'open' | 'closed'; recurrence: 'once' | 'monthly'; created_at: string }[];
  sameNow?: boolean; // somebody opened the same demand since the preview
}

interface Calls {
  marks: { path: string; body: Record<string, unknown> }[];
  creates: Record<string, unknown>[];
  previews: Record<string, unknown>[];
  closes: Record<string, unknown>[];
  exports: URLSearchParams[];
  details: string[];
  deletes: string[];
}

function picture() {
  const levels = [6, 5, 4, 3, 2, 1];
  let i = 0;
  return levels.map((lv) => ({
    id: `f${lv}`, name: `קומה ${lv}`, level: lv,
    units: Array.from({ length: lv === 2 ? 12 : 2 }, (_, k) => {
      const s = CYCLE[i++ % CYCLE.length];
      return { id: `u${lv}-${k + 1}`, label: String(lv * 10 + k + 1), kind: 'apartment', row_id: s === 'none' ? null : `r${lv}-${k + 1}`, state: s };
    }),
  }));
}

function rowsOf(floors: ReturnType<typeof picture>, period: string, canManage: boolean) {
  return floors.flatMap((f) => f.units.filter((u) => u.state !== 'none').map((u) => ({
    id: u.row_id!, unit_id: u.id, unit_label: u.label, unit_kind: 'apartment', floor_id: f.id, floor_name: f.name, period, due_date: `${period}-10`,
    state: u.state, paid_via: u.state === 'paid' ? 'approval' : null, means: u.state === 'paid' ? 'transfer' : null, reference: u.state === 'paid' ? 'קבלה 1201' : '',
    reported_at: u.state === 'reported' ? '2027-03-08T09:00:00Z' : null, decided_at: u.state === 'paid' || u.state === 'exempt' ? '2027-03-09T09:00:00Z' : null, revision: 2,
    // TENANTS-ANSWERS-B-2690 Q14: the resident's short "I paid" note travels with the reporter (the treasurer and the management only)
    ...(canManage ? { reporters: u.state === 'reported' ? [{ card_id: 'c1', name: 'דנה כהן', at: '2027-03-08T09:00:00Z', note: 'שילמתי בהעברה ביום ראשון' }] : [] } : {}),
  })));
}

function countsOf(rows: { state: string }[], amount: number) {
  const c = { unpaid: 0, late: 0, reported: 0, paid: 0, exempt: 0 } as Record<string, number>;
  for (const r of rows) c[r.state]++;
  return { unpaid: c.unpaid, late: c.late, reported: c.reported, paid: c.paid, exempt: c.exempt, total: rows.length, expected_minor: (rows.length - c.exempt) * amount, collected_minor: c.paid * amount };
}

function charge(id: string, title: string, recurrence: 'once' | 'monthly', period: string, amount: number, state: 'open' | 'closed' = 'open') {
  const rows = rowsOf(picture(), period, true);
  return {
    id, building_id: 'b-sea', building_name: 'מגדל הים', title, amount_minor: amount, currency: 'ILS', due_date: `${period}-10`, recurrence, audience: { kinds: ['apartment', 'shop', 'office'] },
    payee: 'גזבר הוועד', pay_link: '', state, created_at: '2027-01-01T08:00:00Z', closed_at: state === 'closed' ? '2027-03-20T08:00:00Z' : null, revision: 3, period,
    counts: countsOf(rows, amount),
  };
}

async function install(page: Page, o: Opts = {}): Promise<Calls> {
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.payments.view', ...(o.canManage === false ? [] : ['tenants.payments.manage']), 'notices.view'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const calls: Calls = { marks: [], creates: [], previews: [], closes: [], exports: [], details: [], deletes: [] };
  const manage = o.canManage ?? true;
  const all = o.noCharges ? [] : [
    charge('ch-month', LONG, 'monthly', '2027-03', 25000),
    charge('ch-lift', 'שיפוץ המעלית', 'once', '2027-04', 120050),
    ...Array.from({ length: o.many ? 9 : 0 }, (_, i) => charge(`ch-x${i}`, `דרישה נוספת ${i + 1}`, 'once', '2027-02', 5000)),
  ];
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    if (o.off) return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
    if (p === 'tenants/unit-types') return json(route, unitTypes());
    if (p === 'tenants/charges' && m === 'GET') {
      const offset = Number(u.searchParams.get('offset') ?? 0);
      const limit = Number(u.searchParams.get('limit') ?? 50);
      const listed = u.searchParams.get('state') === 'open' ? all.filter((c) => c.state === 'open') : all;
      return json(route, { buildings: [{ id: 'b-sea', name: 'מגדל הים', site_name: 'האתר', can_manage: manage }], total: listed.length, offset, limit, charges: listed.slice(offset, offset + limit) });
    }
    // TENANTS-PAY-BY-SIZE-2730: every new demand is previewed first - each unit with its amount (here: the same amount for all)
    if (p === 'tenants/charges/preview' && m === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      calls.previews.push(body);
      const units = picture().flatMap((f) => f.units.map((x) => ({ unit_id: x.id, unit_label: x.label, unit_kind: 'apartment', floor_id: f.id, floor_name: f.name, area_centi: null,
        amount_minor: Number(body.amount_minor), problem: null })));
      return json(route, { split: 'same', currency: 'ILS', count: units.length, total_minor: units.length * Number(body.amount_minor), problems: 0, same: o.same ?? [], units });
    }
    if (p === 'tenants/charges' && m === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      calls.creates.push(body);
      if (o.sameNow && !(body.same_seen as string[]).length) {
        o.same = [{ id: 'ch-1', title: String(body.title), state: 'open', recurrence: 'once', created_at: '2027-03-02T08:00:00Z' }];
        return json(route, { code: 'tenants_charge_same_now', user_message: 'x' }, 409);
      }
      if (o.alreadyOpened) return json(route, { code: 'tenants_charge_already_opened', user_message: 'x' }, 409);
      const there = all.find((x) => x.id === 'ch-new'); // written by the same press before; one that was refused wrote nothing
      if (there && calls.creates.slice(0, -1).some((x) => x.client_request_id === body.client_request_id)) return json(route, { charge: there });
      const c = charge('ch-new', String(body.title), body.recurrence === 'monthly' ? 'monthly' : 'once', String(body.due_date).slice(0, 7), Number(body.amount_minor));
      all.unshift(c);
      return o.loseAnswer ? route.abort() : json(route, { charge: c }, 201);
    }
    const detail = /^tenants\/charges\/([^/]+)$/.exec(p);
    if (detail && m === 'GET') {
      calls.details.push(`${detail[1]}@${u.searchParams.get('period') ?? ''}`);
      const c = all.find((x) => x.id === detail[1]);
      if (!c) return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
      const periods = c.recurrence === 'monthly' ? ['2027-03', '2027-02', '2027-01'] : [c.period];
      const period = u.searchParams.get('period') ?? periods[0];
      const floors = picture();
      const rows = rowsOf(floors, period, manage);
      return json(route, { charge: c, periods, period, rows, floors, counts: countsOf(rows, c.amount_minor), mode: o.mode ?? 'report_then_approve', can_manage: manage,
        can_delete: manage && !!o.canDelete });
    }
    const mark = /^tenants\/charges\/([^/]+)\/units\/([^/]+)\/mark$/.exec(p);
    if (mark && m === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      calls.marks.push({ path: p, body });
      if (o.refuseMark) return json(route, { code: o.refuseMark, user_message: 'השורה השתנתה' }, 409);
      const rows = rowsOf(picture(), String(body.period), true);
      const row = rows.find((r) => r.unit_id === mark[2])!;
      return json(route, { row: { ...row, state: body.action, revision: row.revision + 1 } });
    }
    if (detail && m === 'DELETE') {
      calls.deletes.push(`${detail[1]}?revision=${u.searchParams.get('revision') ?? ''}`);
      const at = all.findIndex((x) => x.id === detail[1]);
      if (at >= 0) all.splice(at, 1);
      return json(route, { ok: true, id: detail[1] });
    }
    const close = /^tenants\/charges\/([^/]+)\/close$/.exec(p);
    if (close && m === 'POST') {
      calls.closes.push(req.postDataJSON() as Record<string, unknown>);
      const c = all.find((x) => x.id === close[1])!;
      c.state = 'closed';
      return json(route, { charge: c });
    }
    const exp = /^tenants\/charges\/([^/]+)\/export$/.exec(p);
    if (exp) {
      calls.exports.push(u.searchParams);
      return route.fulfill({ status: 200, contentType: 'text/csv; charset=utf-8', headers: { 'Content-Disposition': 'attachment; filename="payments-2027-03.csv"' }, body: '﻿בניין,קומה,יחידה,מצב\r\n' });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const screenUrl = () => '/?design=a&skin=classic&scheme=light#/tenants/payments';
const scr = (page: Page) => page.locator('sw-app tenants-payments');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 900;
const isNarrow = (page: Page) => (page.viewportSize()?.width ?? 1440) < 1100;

async function open(page: Page, o: Opts = {}) {
  const calls = await install(page, o);
  await gotoApp(page, screenUrl());
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  return calls;
}

/** Nothing in the screen scrolls: not the document, not the screen, not a panel. */
async function noScroll(page: Page) {
  // RELEASE-2690-TRAIN: the panels slide in (residents-styles.ts rs-in, a transform that counts in the overflow while it runs); measure the
  // resting layout once the animations have ended, as the residents' spec does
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
  await expectNoSidewaysScroll(page, 'the screen');
  expect(r.host, 'the screen does not scroll').toBeLessThanOrEqual(1);
  expect(r.panels, 'no panel overflows').toEqual([]);
}

/** The demands are at rest: the page of them that was asked for last was read and is drawn, their list was measured at the size its panel has now,
 * and a frame later that is still so. Until then the page before is on the screen: what is read from it, or clicked in it, belongs to another page. */
async function fitted(page: Page) {
  await expect.poll(() => scr(page).evaluate(async (host) => {
    const el = host as HTMLElement & { updateComplete: Promise<boolean>; chargesFit: { of: string; busy: boolean }; listDone: number; seq: { list: number } };
    const rest = () => {
      const box = el.shadowRoot?.querySelector('[data-charges]')?.getBoundingClientRect();
      return !!box && el.chargesFit.of.startsWith(`${Math.round(box.width)}x${Math.round(box.height)}|`) && !el.chargesFit.busy && el.listDone === el.seq.list;
    };
    const read = el.seq.list;
    for (let i = 0; i < 2; i++) {
      await el.updateComplete;
      if (!rest()) return false;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    return rest() && el.seq.list === read;
  }), { message: 'the demands are read and fit their panel', timeout: 15_000 }).toBe(true);
}

async function toUnit(page: Page) {
  if (isPhone(page)) await scr(page).locator('sw-segmented.steps').getByText('היחידה').click();
}

async function toBuilding(page: Page) {
  if (isPhone(page)) await scr(page).locator('sw-segmented.steps').getByText('הבניין').click();
}

test.describe('TENANTS-PAY-2690 the payments tab', () => {
  test('the demands, the picture by payment state with its counts, the rows that wait; nothing scrolls', async ({ page }) => {
    await open(page, { many: true });
    const s = scr(page);
    await expect(page.locator('sw-app tenants-index sw-page[data-tenants-section="payments"]')).toBeVisible();
    if (!isNarrow(page)) {
      await expect(s.locator('[data-charge]')).toHaveCount(6);
      await expect(s.locator('[data-charge="ch-month"]')).toHaveAttribute('aria-current', 'true');
      await expect(s.locator('[data-charges] sw-pager')).toBeVisible();
    } else {
      await expect(s.locator('[data-charge-picker]')).toBeVisible();
    }
    if (!isPhone(page)) {
      await expect(s.locator('[data-kpi="paid"] b')).toHaveText('7');
      await expect(s.locator('[data-kpi="late"] b')).toHaveText('3');
      await expect(s.locator('[data-kpi="reported"] b')).toHaveText('3');
    }
    const pic = s.locator('tenants-payments-picture');
    await expect(pic.locator('.fl')).toHaveCount(6);
    await expect(pic.locator('button.u[data-unit="u6-1"]')).toHaveAttribute('data-s', 'paid');
    await expect(pic.locator('button.u[data-unit="u6-2"]')).toHaveAttribute('aria-label', /דווח/);
    await expect(pic.locator('button.u[data-s="none"]').first()).toBeDisabled();
    await noScroll(page);
    await toUnit(page);
    await expect(s.locator('[data-payments-unit=""] [data-attention]').first()).toBeVisible();
    await expect(s.locator('[data-mode="report_then_approve"]')).toBeVisible();
    await noScroll(page);
  });

  test('RESULTS-FIT-2830: in a low window a page of the demands, and of what waits, is what its panel holds', async ({ page }, info) => {
    test.skip(isNarrow(page), 'the list of demands is a picker below 1100 px');
    await page.setViewportSize({ width: 1366, height: 650 }); // a laptop's window
    await open(page, { many: true });
    const s = scr(page);
    await expect(s.locator('[data-attention]').first()).toBeVisible();
    await expect(s.locator('[data-charges] sw-pager')).toBeVisible();
    const under = () => s.evaluate((host) => ['[data-charges]', '[data-payments-unit=""]'].map((sel) => {
      const panel = host.shadowRoot!.querySelector(sel)!;
      const rows = [...panel.querySelectorAll('.well')].map((r) => r.getBoundingClientRect().bottom);
      const floor = panel.querySelector('.foot, .hint')!.getBoundingClientRect().top;
      return { shown: rows.length > 0, under: rows.filter((b) => b > floor + 1).length };
    }));
    await settle(page);
    if (process.env.SW_SHOTS) await page.screenshot({ path: `${process.env.SW_SHOTS}/payments-low-${process.env.SW_STAGE ?? 'after'}-${info.project.name}.png` });
    await expect.poll(under).toEqual([{ shown: true, under: 0 }, { shown: true, under: 0 }]);
    await s.locator('[data-charges] [data-pager-next]').click();
    await expect.poll(under).toEqual([{ shown: true, under: 0 }, { shown: true, under: 0 }]);
  });

  for (const at of [2, 3]) {
    test(`RESULTS-FIT-2830: page ${at} of the demands keeps its first demand and the open one through a change of height`, async ({ page }) => {
      test.skip(isNarrow(page), 'the list of demands is a picker below 1100 px');
      await page.setViewportSize({ width: 1366, height: 650 });
      await open(page, { many: true });
      const s = scr(page);
      const ids = () => s.locator('[data-charges] [data-charge]').evaluateAll((els) => els.map((e) => e.getAttribute('data-charge')!));
      const open_ = s.locator('[data-payments-picture]');
      await fitted(page);
      const per = (await ids()).length;
      expect(per).toBeLessThan(6);
      let seen = await ids();
      for (let i = 1; i < at; i++) {
        const last = seen[0];
        await s.locator('[data-charges] [data-pager-next]').click();
        await fitted(page);
        await expect.poll(async () => (await ids())[0]).not.toBe(last);
        seen = await ids();
      }
      const chosen = seen.at(-1)!; // the last of the page: a lower page does not hold it
      await s.locator(`[data-charges] [data-charge="${chosen}"]`).click();
      await expect(open_).toHaveAttribute('data-payments-picture', chosen);
      for (const height of [590, 650, 900, 650]) {
        await page.setViewportSize({ width: 1366, height });
        await fitted(page);
        expect(await ids(), `the first demand is seen at ${height}`).toContain(seen[0]);
        await expect(open_).toHaveAttribute('data-payments-picture', chosen);
      }
      expect((await ids())[0], 'back at the same page').toBe(seen[0]);
    });
  }

  test('RESULTS-FIT-2830: a notice that comes and goes over the lists leaves the open demand and what was typed for it', async ({ page }) => {
    test.skip(isNarrow(page), 'the list of demands is a picker below 1100 px');
    await page.setViewportSize({ width: 1366, height: 650 });
    const calls = await open(page, { many: true });
    const s = scr(page);
    await fitted(page);
    const ids = () => s.locator('[data-charges] [data-charge]').evaluateAll((els) => els.map((e) => e.getAttribute('data-charge')!));
    const first = (await ids())[0];
    await s.locator('[data-charges] [data-pager-next]').click();
    await fitted(page);
    await expect.poll(async () => (await ids())[0]).not.toBe(first);
    const seen = await ids();
    const chosen = seen.at(-1)!;
    await s.locator(`[data-charges] [data-charge="${chosen}"]`).click();
    await expect(s.locator('[data-payments-picture]')).toHaveAttribute('data-payments-picture', chosen);
    const unit = (id: string) => s.locator(`tenants-payments-picture button.u[data-unit="${id}"]`);
    await unit('u6-1').click();
    await s.locator('[data-payments-unit="u6-1"] [data-mark="unpaid"]').click();
    await expect(s.locator('[data-notice]')).toBeVisible();
    await unit('u6-2').click();
    const card = s.locator('[data-payments-unit="u6-2"]');
    await card.locator('[data-means]').getByText('מזומן').click();
    await card.locator('input[data-reference]').fill('קבלה 77');
    await expect(s.locator('[data-notice]')).toHaveCount(0, { timeout: 10_000 });
    await fitted(page);
    await expect(s.locator('[data-payments-picture]')).toHaveAttribute('data-payments-picture', chosen);
    await expect(card.locator('input[data-reference]')).toHaveValue('קבלה 77');
    expect((await ids())[0], 'the same page as before the notice').toBe(seen[0]);
    await card.locator('[data-mark="paid"]').click();
    await expect.poll(() => calls.marks.length).toBe(2);
    expect(calls.marks[1].path).toBe(`tenants/charges/${chosen}/units/u6-2/mark`);
    expect(calls.marks[1].body).toMatchObject({ action: 'paid', means: 'cash', reference: 'קבלה 77' });
  });

  test('RESULTS-FIT-2830: another page opens its first demand, and closing the open one opens the first that is left', async ({ page }) => {
    test.skip(isNarrow(page), 'the list of demands is a picker below 1100 px');
    await open(page, { many: true });
    const s = scr(page);
    await fitted(page);
    const ids = () => s.locator('[data-charges] [data-charge]').evaluateAll((els) => els.map((e) => e.getAttribute('data-charge')!));
    await s.locator('[data-charges] [data-pager-next]').click();
    await fitted(page);
    await expect(s.locator('[data-payments-picture]')).not.toHaveAttribute('data-payments-picture', 'ch-month');
    await expect(s.locator('[data-payments-picture]')).toHaveAttribute('data-payments-picture', (await ids())[0]);
    const closed = (await ids())[0];
    await s.locator('[data-close-charge]').click();
    await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
    await expect(s.locator('[data-notice]')).toBeVisible();
    await expect(s.locator(`[data-charge="${closed}"]`)).toHaveCount(0);
    await expect.poll(async () => (await s.locator('[data-payments-picture]').getAttribute('data-payments-picture')) === (await ids())[0], { message: 'the first that is left is open' }).toBe(true);
  });

  test('RESULTS-FIT-2830: closing the last demand of the last page shows the page before it', async ({ page }) => {
    test.skip(isNarrow(page), 'the list of demands is a picker below 1100 px');
    const calls = await open(page, { many: true });
    const s = scr(page);
    await fitted(page);
    const rows = s.locator('[data-charges] [data-charge]');
    const per = await rows.count();
    const next = s.locator('[data-charges] [data-pager-next]');
    for (let left = 11 - per; left > 0; left -= per) {
      const first = await rows.first().getAttribute('data-charge');
      await next.click();
      await fitted(page);
      await expect(rows.first()).not.toHaveAttribute('data-charge', first!);
    }
    const last = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-charge')!));
    for (const [i, id] of last.entries()) {
      await s.locator(`[data-charges] [data-charge="${id}"]`).click(); // by name: the notice of the close before may have moved the rows
      await expect(s.locator('[data-payments-picture]')).toHaveAttribute('data-payments-picture', id);
      await s.locator('[data-close-charge]').click();
      await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
      await expect.poll(() => calls.closes.length).toBe(i + 1);
      await expect(s.locator(`[data-charge="${id}"]`)).toHaveCount(0); // the rows move up when it leaves: the next press waits for that
    }
    await expect(rows.first()).toBeVisible();
    await expect(s.locator('[data-no-charges]')).toHaveCount(0);
    await expect(s.locator('[data-charges] [data-charge][aria-current="true"]')).toHaveCount(1);
  });

  test('approve a report: a means and a reference first, then the mark; the reporter is named to the treasurer', async ({ page }) => {
    const calls = await open(page);
    const s = scr(page);
    await toUnit(page);
    await s.locator('[data-attention="u6-2"]').click();
    const unit = s.locator('[data-payments-unit="u6-2"]');
    await expect(unit.locator('[data-row-state]')).toHaveAttribute('data-row-state', 'reported');
    await expect(unit).toContainText('דנה כהן');
    // Q14: the note, to the treasurer - a row of its own, or on a tablet (where the decision fills the card) on the report's line
    await expect(unit.locator('[data-report-note]:visible')).toHaveText('שילמתי בהעברה ביום ראשון');
    await expect(unit.locator('dd[data-note-row]')).toBeVisible({ visible: test.info().project.name !== 'tablet' });
    await unit.locator('[data-mark="paid"]').click();
    await expect(unit.locator('[data-mark-error]')).toContainText('אמצעי תשלום ואסמכתה');
    expect(calls.marks).toEqual([]);
    await unit.locator('[data-means]').getByText('מזומן').click();
    await unit.locator('input[data-reference]').fill('קבלה 77');
    await unit.locator('[data-mark="paid"]').click();
    await expect.poll(() => calls.marks.length).toBe(1);
    expect(calls.marks[0]).toEqual({ path: 'tenants/charges/ch-month/units/u6-2/mark', body: { period: '2027-03', action: 'paid', revision: 2, means: 'cash', reference: 'קבלה 77' } });
    await expect(s.locator('[data-notice]')).toContainText('התשלום של דירה 62 סומן כשולם');
    await noScroll(page);
  });

  test('exempt and back to unpaid; a stale row says so and reloads', async ({ page }) => {
    const calls = await open(page, { refuseMark: 'tenants_charge_moved' });
    const s = scr(page);
    await toBuilding(page);
    await s.locator('tenants-payments-picture button.u[data-unit="u6-1"]').click();
    const unit = s.locator('[data-payments-unit="u6-1"]');
    await expect(unit.locator('[data-row-state]')).toHaveAttribute('data-row-state', 'paid');
    await expect(unit).toContainText('קבלה 1201');
    await expect(unit.locator('[data-mark="paid"]')).toHaveCount(0);
    const before = calls.details.length;
    await unit.locator('[data-mark="unpaid"]').click();
    await expect(unit.locator('[data-mark-error]')).toContainText('השתנתה');
    expect(calls.marks[0].body).toEqual({ period: '2027-03', action: 'unpaid', revision: 2 });
    await expect.poll(() => calls.details.length).toBeGreaterThan(before);
  });

  test('a new demand: the form stops a card-like text and a bad link before the server; the body has no payment-detail field', async ({ page }) => {
    const calls = await open(page);
    const s = scr(page);
    await s.locator('[data-new-charge-open]').click();
    const dlg = s.locator('[data-new-charge]');
    await expect(dlg).toBeVisible();
    await expect(dlg).toContainText('אין כאן שדה לכרטיס אשראי');
    await s.locator('[data-preview-charge]').click();
    await expect(dlg.locator('[data-field-error="title"]')).toBeVisible();
    await expect(dlg.locator('[data-field-error="amount_minor"]')).toBeVisible();
    await dlg.locator('input[data-f="title"]').fill('ועד בית אפריל');
    await dlg.locator('input[data-f="amount"]').fill('250.50');
    await dlg.locator('input[data-f="due"]').fill(DUE);
    await dlg.locator('[data-f="recurrence"]').getByText('חודשית').click();
    await dlg.locator('input[data-f="payee"]').fill('כרטיס 4111 1111 1111 1111');
    await dlg.locator('input[data-f="link"]').fill('javascript:alert(1)');
    await s.locator('[data-preview-charge]').click();
    await expect(dlg.locator('[data-field-error="payee"]')).toBeVisible();
    await expect(dlg.locator('[data-field-error="pay_link"]')).toBeVisible();
    expect(calls.creates).toEqual([]);
    expect(calls.previews).toEqual([]);
    await dlg.locator('input[data-f="payee"]').fill('גזבר הוועד');
    await dlg.locator('input[data-f="link"]').fill('https://pay.example.test/b7');
    await s.locator('[data-preview-charge]').click();
    // TENANTS-PAY-BY-SIZE-2730: the preview of every unit's amount first; the demand opens on the second press
    await expect(s.locator('[data-preview]')).toBeVisible();
    expect(calls.creates).toEqual([]);
    await s.locator('[data-save-charge]').click();
    await expect.poll(() => calls.creates.length).toBe(1);
    expect(calls.previews.map((x) => ({ ...x, same_seen: [] }))).toEqual(calls.creates);
    expect(calls.creates[0]).toEqual({ client_request_id: expect.stringMatching(/^[A-Za-z0-9_-]{8,80}$/) as unknown, same_seen: [], building_id: 'b-sea', title: 'ועד בית אפריל', amount_minor: 25050, currency: 'ILS', due_date: DUE, recurrence: 'monthly',
      audience: { kinds: ['apartment', 'shop', 'office'] }, payee: 'גזבר הוועד', pay_link: 'https://pay.example.test/b7' });
    await expect(s.locator('[data-notice]')).toContainText('נפתחה');
  });

  /** PAYMENT-ASK-ONCE-2820: the new-demand form filled and its preview open. */
  async function filled(page: Page) {
    const s = scr(page);
    await s.locator('[data-new-charge-open]').click();
    const dlg = s.locator('[data-new-charge]');
    await dlg.locator('input[data-f="title"]').fill('ועד בית אפריל');
    await dlg.locator('input[data-f="amount"]').fill('250');
    await dlg.locator('input[data-f="due"]').fill(DUE);
    await s.locator('[data-preview-charge]').click();
    await expect(s.locator('[data-preview]')).toBeVisible();
    return s;
  }

  test('the answer was lost: the form stays, sending again carries the same id and one demand is there; the next form has an id of its own', async ({ page }) => {
    const calls = await open(page, { loseAnswer: true });
    const s = await filled(page);
    await s.locator('[data-save-charge]').click();
    await expect(s.locator('[data-form-error]')).toBeVisible();
    await expect(s.locator('input[data-f="title"]')).toHaveValue('ועד בית אפריל');
    await s.locator('[data-preview-charge]').click();
    await s.locator('[data-save-charge]').click();
    await expect(s.locator('[data-notice]')).toContainText('נפתחה');
    const ids = [...calls.previews, ...calls.creates].map((x) => x.client_request_id);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(1);
    await filled(page);
    expect(calls.previews[2].client_request_id).not.toBe(ids[0]);
  });

  test('changed after the answer was lost: it says that the demand was opened with the earlier details, and nothing more is opened', async ({ page }) => {
    await open(page, { alreadyOpened: true });
    const s = await filled(page);
    await s.locator('[data-save-charge]').click();
    await expect(s.locator('[data-form-error]')).toContainText('כבר נפתחה בניסיון הקודם');
    await expect(s.locator('[data-new-charge]')).toBeVisible();
    await shot(page, 'already-opened');
  });

  test('a demand with the same title, sum and day is said before another one is opened, and does not stop it', async ({ page }) => {
    const one = { id: 'ch-1', title: 'ועד בית אפריל', state: 'open' as const, recurrence: 'once' as const, created_at: '2027-03-02T08:00:00Z' };
    const o: Opts = { same: [one] };
    const calls = await open(page, o);
    const s = await filled(page);
    await expect(s.locator('[data-preview-same]')).toContainText('2.3.2027');
    await expect(s.locator('[data-preview-same]')).toContainText('פעמיים');
    await shot(page, 'same');
    for (const [same, text] of [[[{ ...one, state: 'closed' as const }], 'ונסגרה'], [[{ ...one, recurrence: 'monthly' as const }], 'דרישה חודשית'], [[one, { ...one, id: 'ch-2' }], 'כמה דרישות'], [[], '']] as const) {
      o.same = [...same];
      await s.locator('[data-preview-back]').click();
      await s.locator('[data-preview-charge]').click();
      if (text) await expect(s.locator('[data-preview-same]')).toContainText(text);
      else await expect(s.locator('[data-preview-same]')).toHaveCount(0);
    }
    o.same = [one];
    await s.locator('[data-preview-back]').click();
    await s.locator('[data-preview-charge]').click();
    await expect(s.locator('[data-preview-same]')).toBeVisible();
    await s.locator('[data-save-charge]').click();
    await expect.poll(() => calls.creates.length).toBe(1);
  });

  test('somebody opened the same demand since the preview: the preview is read again and says it, and one more press opens another', async ({ page }) => {
    const calls = await open(page, { sameNow: true });
    const s = await filled(page);
    await expect(s.locator('[data-preview-same]')).toHaveCount(0);
    await s.locator('[data-save-charge]').click();
    await expect(s.locator('[data-preview-same]')).toBeVisible();
    await expect(s.locator('[data-preview] [data-form-error]')).toContainText('בינתיים');
    await s.locator('[data-save-charge]').click();
    await expect(s.locator('[data-notice]')).toContainText('נפתחה');
    expect(calls.creates.map((x) => x.same_seen)).toEqual([[], ['ch-1']]);
  });

  test('in English and dark: the same demand is said in English and the dialog keeps its buttons in the page', async ({ page }) => {
    await install(page, { same: [{ id: 'ch-1', title: 'ועד בית אפריל', state: 'open', recurrence: 'once', created_at: '2027-03-02T08:00:00Z' }] });
    await english(page);
    await gotoApp(page, screenUrl().replace('scheme=light', 'scheme=dark'));
    await inLang(page, 'en');
    await expect(scr(page)).toBeVisible({ timeout: 30_000 });
    const s = await filled(page);
    await expect(s.locator('[data-preview-same]')).toContainText('already has a request');
    await settle(page);
    await expect(s.locator('[data-save-charge]')).toBeInViewport({ ratio: 1 });
    await expectNoSidewaysScroll(page, 'the preview');
    await shot(page, 'same-en-dark');
  });

  test('close asks first; the export downloads the shown period in the page language', async ({ page }) => {
    const calls = await open(page);
    const s = scr(page);
    const download = page.waitForEvent('download');
    await s.locator('[data-export]').click();
    expect((await download).suggestedFilename()).toBe('payments-2027-03.csv');
    expect(calls.exports[0].get('period')).toBe('2027-03');
    expect(calls.exports[0].get('lang')).toBe('he');
    await s.locator('[data-close-charge]').click();
    await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
    await expect.poll(() => calls.closes.length).toBe(1);
    expect(calls.closes[0]).toEqual({ revision: 3 });
  });

  test('a demand with no payment and no report yet can be deleted after a question; otherwise there is no delete', async ({ page }) => {
    const first = await open(page);
    await expect(scr(page).locator('[data-delete-charge]')).toHaveCount(0);
    expect(first.deletes).toEqual([]);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    // RELEASE-2690-TRAIN: the same address again is only a hash change (no new page, no new answers); start from a blank page
    await page.goto('about:blank');
    const calls = await open(page, { canDelete: true });
    const s = scr(page);
    await s.locator('[data-delete-charge]').click();
    await expect(page.locator('sw-confirm-dialog')).toContainText('לא ניתן לבטל');
    await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
    await expect.poll(() => calls.deletes).toEqual(['ch-month?revision=3']);
    await expect(s.locator('[data-notice]')).toContainText('נמחקה');
    // RELEASE-2690-TRAIN: the deletion reloads the list and opens the next demand; measure once it is open (measured at the notice, the
    // reload was still under way on a busy PC - the screen 4 px over for that moment)
    await expect(s.locator('[data-payments-picture]')).toHaveAttribute('data-payments-picture', 'ch-lift');
    await noScroll(page);
  });

  test('the committee in view-only: no marks, no new demand, no close, no reporter names', async ({ page }) => {
    const calls = await open(page, { canManage: false, mode: 'treasurer_only' });
    const s = scr(page);
    await expect(s.locator('[data-new-charge-open]')).toHaveCount(0);
    await expect(s.locator('[data-close-charge]')).toHaveCount(0);
    await expect(s.locator('[data-delete-charge]')).toHaveCount(0);
    await toUnit(page);
    await s.locator('[data-attention="u6-2"]').click();
    const unit = s.locator('[data-payments-unit="u6-2"]');
    await expect(unit.locator('[data-mark]')).toHaveCount(0);
    await expect(unit).not.toContainText('דנה כהן');
    await expect(unit.locator('[data-report-note]')).toHaveCount(0); // Q14: no note for a reader without the payments right
    await expect(unit).toContainText('צפייה בלבד');
    await expect(unit).toContainText('רק הגזבר מסמן תשלום');
    expect(calls.marks).toEqual([]);
  });

  test('no demands yet; the module off', async ({ page }) => {
    await open(page, { noCharges: true });
    await expect(scr(page).locator('[data-no-charges]')).toHaveCount(1);
  if (!isNarrow(page)) await expect(scr(page).locator('[data-no-charges]')).toBeVisible();
    await noScroll(page);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { off: true });
    await page.goto('about:blank'); // a new page, not a hash change (RELEASE-2690-TRAIN)
    await gotoApp(page, screenUrl());
    await expect(scr(page).locator('[data-payments-off]')).toBeVisible({ timeout: 30_000 });
  });
});
