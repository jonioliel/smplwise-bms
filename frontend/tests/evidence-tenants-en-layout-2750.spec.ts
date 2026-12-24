import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { named, unitTypes } from './helpers/unit-types';

// TENANTS-EN-LAYOUT-PHONE-2750 (docs/changes/TENANTS-EN-LAYOUT-PHONE-2750.md): the English layout of two Tenant Relations screens on
// the REAL build, every project (desktop 1440x900, tablet 1024x768, phone 390x844), in English and in Hebrew, against a mocked API.
// Found by TENANTS-UNIT-KIND-PARKING-2740 (its change note, section 4): the structure screen overflowed the phone's shell by 102 px in
// English, the quick start's two segmented controls drew their English labels over each other on the tablet, and the payment form's
// split control cut "The same amount for all" on the phone. Measured here, on every step of the structure screen and for every split
// of the payment form: nothing scrolls (the page or the shell, either way), no text leaves its key or its pill, no box cuts a text
// sideways, and no two texts are drawn over each other. Hebrew is measured by the same rules (it already fits; it must not change).
// Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-en-layout-2750.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-en-layout-2750');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2027-03-01T08:00:00Z';
const DUE = '2027-03-10';
const MANAGER = ['tenants.view', 'tenants.manage', 'tenants.structure', 'tenants.configure', 'notices.view'];
const TREASURER = ['tenants.view', 'tenants.payments.view', 'tenants.payments.manage', 'notices.view'];
const NF = { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} };
type Lang = 'he' | 'en';
type U = { id: string; label: string; kind: string; cards: number };
type F = { id: string; name: string; level: number; units: U[] };

/** Three floors (the ground floor gives the quick start its ground-floor choice): a storeroom, two parking spaces, apartments. */
const FLOORS: F[] = [
  { id: 'f0', name: 'קרקע', level: 0, units: [{ id: 'p1', label: 'ח1', kind: 'parking', cards: 0 }, { id: 'p2', label: 'ח2', kind: 'parking', cards: 0 },
    { id: 's1', label: 'מ1', kind: 'storage', cards: 0 }] },
  { id: 'f1', name: 'קומה 1', level: 1, units: [{ id: 'u1', label: '1', kind: 'apartment', cards: 2 }, { id: 'u2', label: '2', kind: 'apartment', cards: 1 },
    { id: 'u3', label: '3', kind: 'apartment', cards: 0 }] },
  { id: 'f2', name: 'קומה 2', level: 2, units: [{ id: 'u4', label: '4', kind: 'apartment', cards: 1 }, { id: 'u5', label: '5', kind: 'apartment', cards: 0 }] },
];

function editor() {
  return {
    building_id: 'b1', building_name: 'בניין הדקל', site_kind: 'residential', revision: 'r1', can_edit: true, can_manage: true,
    units: FLOORS.reduce((n, f) => n + f.units.length, 0), cards: FLOORS.reduce((n, f) => n + f.units.reduce((m, u) => m + u.cards, 0), 0),
    floors: FLOORS.map((f) => ({ id: f.id, name: f.name, level: f.level, cards: f.units.reduce((m, u) => m + u.cards, 0), removable: false, units: f.units.map((u) => ({ ...u, revision: 1, floor_id: f.id, entrance: '',
      sort_order: 0, state: u.cards ? 'occupied' : 'empty', area_centi: null })) })),
    limits: { per_floor: 60, add_floors: 100, level_min: -10, level_max: 200, label_max: 40, import_bytes: 983040, import_rows: 5000 },
  };
}

function summary(perms: string[]) {
  const has = (p: string) => perms.includes(p);
  return {
    kind: 'residential',
    buildings: [{ id: 'b1', name: 'בניין הדקל', site_id: 's1', site_name: 'אתר לדוגמה', kind: 'residential', floors: 3, units: 8, cards: 4, committee: false, can_manage: has('tenants.manage'), sees_phones: false }],
    can: { view: true, manage: has('tenants.manage'), structure: has('tenants.structure'), phones: false, file: false, file_export: false, reveal: false, messages_send: false,
      messages_urgent: false, receipts: false, inbox: false, inbox_committee: false, payments_view: has('tenants.payments.view'), payments_manage: has('tenants.payments.manage'),
      committee: false, configure: has('tenants.configure') },
  };
}

function charge() {
  const rows = FLOORS.flatMap((f) => f.units.filter((u) => u.kind === 'apartment').map((u) => ({ id: `r-${u.id}`, unit_id: u.id, unit_label: u.label, unit_kind: u.kind,
    floor_id: f.id, floor_name: f.name, period: '2027-03', due_date: DUE, state: 'unpaid', paid_via: null, means: null, reference: '', reported_at: null, decided_at: null,
    revision: 1, reporters: [], amount_minor: 25000, area_centi: null })));
  const counts = { unpaid: rows.length, late: 0, reported: 0, paid: 0, exempt: 0, total: rows.length, expected_minor: rows.length * 25000, collected_minor: 0 };
  const c = { id: 'ch-1', building_id: 'b1', building_name: 'בניין הדקל', title: 'ועד בית', amount_minor: 25000, currency: 'ILS', due_date: DUE, recurrence: 'monthly',
    audience: { floors: [], units: [], kinds: [] }, payee: 'גזבר הוועד', pay_link: '', state: 'open', created_at: '2027-01-01T08:00:00Z', closed_at: null, revision: 1,
    period: '2027-03', counts, split: 'same', kind_amounts: {}, area_rate_minor: null };
  const floors = FLOORS.map((f) => ({ id: f.id, name: f.name, level: f.level, units: f.units.map((u) => ({ id: u.id, label: u.label, kind: u.kind,
    row_id: u.kind === 'apartment' ? `r-${u.id}` : null, state: u.kind === 'apartment' ? 'unpaid' : null })) }));
  return { charge: c, periods: ['2027-03'], period: '2027-03', rows, floors, counts, mode: 'report_then_approve', can_manage: true, can_delete: false };
}

async function install(page: Page, perms: string[], lang: Lang) {
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms, count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  if (lang === 'en') {
    // the English session as the interface keeps it: the stored choice and the account preference (registered after the mock layer so it wins)
    await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
    await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
  }
  await page.route('**/api/v1/notices**', (route) => json(route, { notices: [], can: { view: true, manage: false, manage_all: false, push: false, boards: false, configure: false }, now: NOW,
    defaults: { default_days: 7, default_severity: 'info', push_default: 'by_severity' } }));
  await page.route('**/api/v1/tenants/**', (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    if (p === 'tenants/summary') return json(route, summary(perms));
    if (p === 'tenants/unit-types') return json(route, unitTypes());
    if (p === 'tenants/buildings/b1/structure/editor') return json(route, editor());
    if (p === 'tenants/buildings/b1/structure') return json(route, { building_id: 'b1', revision: 'r1', floors: editor().floors });
    if (p === 'tenants/charges' && method === 'GET') {
      return json(route, { buildings: [{ id: 'b1', name: 'בניין הדקל', site_name: 'אתר לדוגמה', can_manage: true }], total: 1, offset: 0, limit: 50, charges: [charge().charge] });
    }
    if (p === 'tenants/charges/ch-1' && method === 'GET') return json(route, charge());
    return json(route, NF, 404);
  });
}

/** How far the page and the shell's scroller overflow, both ways (0 = they fit; the control-screen rule). */
async function overflow(page: Page) {
  await settle(page);
  return page.evaluate(() => {
    const doc = document.scrollingElement as HTMLElement;
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
    return {
      pageX: doc.scrollWidth - doc.clientWidth, pageY: doc.scrollHeight - doc.clientHeight,
      shellX: main ? main.scrollWidth - main.clientWidth : 0, shellY: main ? main.scrollHeight - main.clientHeight : 0,
    };
  });
}

/**
 * Every text drawn inside `host` (its light children and every shadow tree below it), as laid out, and what is wrong with it:
 *  - "spills": a text leaves the key, pill or button that holds it sideways (a segmented key's label wider than its key);
 *  - "cut": a box that clips sideways (overflow other than visible) cuts the text;
 *  - "over": two texts are drawn over each other (only their visible parts count: a dialog's body that scrolls hides the text under
 *    its footer, and that text is not drawn over the footer's buttons).
 * A text is measured by its own range (an ellipsis or a clip does not shorten it). Vertical clipping is not judged here: a paged list
 * or a dialog's body may hide rows below; the screens' own no-scroll rule is `overflow()`.
 */
async function textFaults(host: Locator): Promise<string[]> {
  return host.evaluate((root) => {
    const faults: string[] = [];
    const texts: { text: string; r: { left: number; right: number; top: number; bottom: number } }[] = [];
    const up = (el: Element): Element | null => el.assignedSlot ?? el.parentElement ?? ((el.getRootNode() as ShadowRoot).host ?? null);
    const name = (el: Element) => `${el.localName}${el.classList.length ? '.' + [...el.classList].join('.') : ''}`;
    const SKIP = new Set(['style', 'script', 'template', 'option', 'title', 'textarea', 'select']);
    const take = (t: Text) => {
      const el = t.parentElement;
      const text = (t.textContent ?? '').trim();
      if (!el || !text || SKIP.has(el.localName) || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return;
      const range = document.createRange();
      range.selectNodeContents(t);
      const r = range.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      // the part of the text left visible by the boxes that clip it
      const seen = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      for (let a: Element | null = el, holder = true, cut = false; a && a !== document.documentElement; a = up(a)) {
        const box = a.getBoundingClientRect();
        const isKey = a.localName === 'button' || a.classList.contains('pill') || a.classList.contains('tag');
        if (holder && isKey) {
          holder = false;
          if (r.left < box.left - 1 || r.right > box.right + 1) faults.push(`spills: "${text}" (${Math.round(r.width)} px) leaves its ${name(a)} (${Math.round(box.width)} px)`);
        }
        const cs = getComputedStyle(a);
        if (cs.overflowX !== 'visible') {
          if (!cut && (r.left < box.left - 1 || r.right > box.right + 1)) {
            cut = true;
            faults.push(`cut: "${text}" (${Math.round(r.left)}..${Math.round(r.right)}) by ${name(a)} (${Math.round(box.left)}..${Math.round(box.right)})`);
          }
          seen.left = Math.max(seen.left, box.left);
          seen.right = Math.min(seen.right, box.right);
        }
        if (cs.overflowY !== 'visible') {
          seen.top = Math.max(seen.top, box.top);
          seen.bottom = Math.min(seen.bottom, box.bottom);
        }
      }
      if (seen.right - seen.left > 1 && seen.bottom - seen.top > 1) texts.push({ text, r: seen });
    };
    const visit = (n: Node) => {
      if (n.nodeType === Node.TEXT_NODE) return take(n as Text);
      if (!(n instanceof Element) && !(n instanceof ShadowRoot)) return;
      if (n instanceof Element && SKIP.has(n.localName)) return;
      if (n instanceof Element && n.shadowRoot) visit(n.shadowRoot);
      n.childNodes.forEach(visit);
    };
    visit(root);
    for (let i = 0; i < texts.length; i++) {
      for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i].r;
        const b = texts[j].r;
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > 3 && y > 3) faults.push(`over: "${texts[i].text}" and "${texts[j].text}" (${Math.round(x)}x${Math.round(y)} px)`);
      }
    }
    return faults;
  });
}

const structure = (page: Page) => page.locator('sw-app tenants-index tenants-structure');
const payments = (page: Page) => page.locator('sw-app tenants-payments');
const phone = (project: string) => project === 'mobile';
async function shot(page: Page, name: string) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}

test.describe('TENANTS-EN-LAYOUT-PHONE-2750 the English layout of the structure screen and the payment form', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  for (const lang of ['en', 'he'] as const) {
    test(`${lang}: every step of the structure screen fits the screen and every text is whole`, async ({ page }, info) => {
      await install(page, MANAGER, lang);
      await page.goto(url('/tenants/structure'));
      const s = structure(page);
      await expect(s.locator('[data-structure-picture]')).toBeVisible({ timeout: 30_000 });
      await expect(s.locator('[data-numbering]')).toHaveCount(1);
      await expect(s.locator('[data-ground]')).toHaveCount(1);
      // a phone shows one panel at a time (the steps); a wider screen shows the three side by side. Last, "unit": apartment 3 picked in
      // the picture - floor 1's three apartments take a second row of the list (the parking row measured its 102 px there)
      const steps = phone(info.project.name) ? (['wizard', 'building', 'floor', 'unit'] as const) : (['all', 'unit'] as const);
      for (const step of steps) {
        if (step === 'unit') {
          if (phone(info.project.name)) await s.locator('[data-structure-steps] [data-step-key="building"]').click();
          await s.locator('[data-structure-picture] [data-unit="u3"]').click();
          if (phone(info.project.name)) await s.locator('[data-structure-steps] [data-step-key="floor"]').click();
          await expect(s.locator('[data-cell-edit="3"]')).toBeVisible();
        } else if (step !== 'all') await s.locator(`[data-structure-steps] [data-step-key="${step}"]`).click();
        if (step === 'floor' || step === 'all') await expect(s.locator('[data-cell-edit]')).toBeVisible();
        expect.soft(await overflow(page), `${step}: nothing scrolls`).toEqual({ pageX: 0, pageY: 0, shellX: 0, shellY: 0 });
        expect.soft(await textFaults(s), `${step}: every text is whole`).toEqual([]);
        await shot(page, `structure-${lang}-${step}-${info.project.name}`);
      }
    });

    test(`${lang}: the payment form keeps every text whole, for every way of splitting`, async ({ page }, info) => {
      await install(page, TREASURER, lang);
      await gotoApp(page, '/?design=a&skin=classic&scheme=light#/tenants/payments');
      const s = payments(page);
      await expect(s).toBeVisible({ timeout: 30_000 });
      await s.locator('[data-new-charge-open]').click();
      const grid = s.locator('[data-new-charge]');
      await expect(grid).toBeVisible();
      const dlg = s.locator('sw-dialog', { has: page.locator('[data-new-charge]') });
      const splits = ['same', 'kind', 'area'] as const;
      for (const [i, split] of splits.entries()) {
        await grid.locator('[data-f="split"] button').nth(i).click();
        await expect(grid.locator('[data-f="split"] button').nth(i)).toHaveAttribute('aria-pressed', 'true');
        if (split === 'kind') await expect(grid.locator('[data-kind-amounts]')).toBeVisible();
        if (split === 'area') await expect(grid.locator('input[data-f="rate"]')).toBeVisible();
        expect.soft(await overflow(page), `${split}: nothing scrolls`).toEqual({ pageX: 0, pageY: 0, shellX: 0, shellY: 0 });
        expect.soft(await textFaults(dlg), `${split}: every text of the form is whole`).toEqual([]);
        await shot(page, `payment-form-${lang}-${split}-${info.project.name}`);
      }
    });
  }
});
