import { test, expect, type Locator, type Page } from '@playwright/test';
import { SIZES, mount, openForms, place, waterForms, type Sent } from './helpers/form-page';

// FORM-ERROR-SEEN-2820: what the server answers to Save is on the screen, whole and not under the buttons, wherever the form was scrolled to.
// The release gate of 2.81 met it once, on the tablet: 74% of the sentence of a water account was above the edge of the sheet, for as long as the
// test looked. Here the form is always at its top when Save is pressed, so nothing depends on how fast the machine is.
// The real components, bundled with esbuild on a mocked page (as unit-fix-fe3-2571-ui.spec.ts), in the product's own font.
//   npx playwright test -c playwright.unit.config.ts tests/unit-form-error-seen-2820.spec.ts --workers=1

const WHY = 'בחשבון הזה יש ימים של הלקוח הנוכחי, ולכן לא מחליפים בו את הלקוח. כשלקוח אחר נכנס למקום, עושים "החלפת לקוח" בכרטיס של הלקוח הנוכחי.';
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });

const no = { status: 409, body: { code: 'refused_here', user_message: WHY, retryable: false, correlation_id: 'c', details: {} } };

const open = (page: Page, handler: Parameters<typeof openForms>[2]) => openForms(page, [
  "import { fixtureReadingLog } from '../api/electricity-readings';",
  "import '../screens/water/page-accounts';",
  "import '../screens/water/page-bills';",
  "import '../screens/water/page-customers';",
  "import '../electricity/elec-bill-page';",
  "import '../electricity/meter-card';",
  "import '../electricity/meter-readings';",
  "import '../electricity/ratio-dialog';",
  'Object.assign(window, { fixtureReadingLog });',
], handler);

/** The form at its top, Save pressed as a person presses it, and then where the answer is. */
async function pressed(page: Page, name: string, save: Locator, msg: Locator): Promise<void> {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
  await save.evaluate((el) => {
    for (let n: Node | null = el; n; n = (n instanceof Element && n.assignedSlot) || n.parentNode || (n as ShadowRoot).host || null) if (n instanceof Element) n.scrollTop = 0;
  });
  await expect(save).toBeInViewport({ ratio: 1 });
  await save.click();
  await expect(msg).toContainText(WHY);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const at = await place(msg);
  console.log(`[seen] ${name} ${page.viewportSize()?.width}x${page.viewportSize()?.height} ${JSON.stringify(at)}`);
  expect({ shown: at.shown, under: at.under }).toEqual({ shown: 1, under: false });
  await expect(save).toBeInViewport({ ratio: 1 }); // and the buttons did not go
}

const METER = {
  id: 'm1', display_name: 'לוח ראשי', source_kind: 'ha_entity', source_ref: 'sensor.main_energy', unit: 'kWh', device_id: null, device_name: null, entity_name: null, area_id: null, area_name: 'לובי',
  floor_id: null, floor_name: null, status: 'active', status_reason: null, max_kw: 100, revision: 3, created_at: '2026-01-01T00:00:00Z', retired_at: null, state: 'reporting', last_report_at: '2026-11-28T22:00:00Z',
  value_kwh: 9010, today_kwh: 12.5, month_kwh: 2930.4, accounts_count: 0, calibration: null, used_in: [],
  epochs: [{ id: 'e1', started_at: '2026-01-01T00:00:00Z', ended_at: null, start_reading_kwh: 0, end_reading_kwh: null, start_reading_wh: 0, end_reading_wh: null, reason: 'first', note: null }],
};
const REPLACE = {
  at: '2026-11-29T10:00:00Z', needs_confirm: true, undo_window_hours: 24, warnings: [{ code: 'outlier', at: null }],
  final: { effect: 'allocation', reason: 'replacement_final', from: '2026-11-28T22:00:00Z', to: '2026-11-29T10:00:00Z', last_reading_kwh: 9010, added_kwh: 340, typical_daily_kwh: 105.2, expected_kwh: 52.6 },
  start: { ratio: 1, reading_kwh: 0, shown_kwh: null, added_kwh: null, old_meter_shown: true },
};
const RATIO = {
  ratio: 40, ratio_before: 1, effective_date: '2026-07-01', starts_at: null, until: '2026-11-28T22:00:00Z', before_kwh: 500, after_kwh: 20000, added_kwh: 19500,
  months: ['07', '08', '09', '10', '11'].map((m) => ({ month: `2026-${m}`, before_kwh: 100, after_kwh: 4000 })), reading: { face_kwh: 9010, before_kwh: 9010, after_kwh: 360400 },
  max_kw_before: 100, max_kw: 4000, drafts: 2, estimated: true, calibration: null,
};
const READING = {
  id: null, read_at: '2026-11-01T10:00:00Z', value_wh: 9000000, value_kwh: 9000, typed_value: '9000', typed_unit: 'kWh', system_kwh: 8990, system_exact: true, deviation_kwh: 10, effect: 'record', effect_reason: 'compared',
  message: 'הקריאה תירשם להשוואה בלבד.', note: null, created_at: '2026-11-01T10:00:00Z', created_by_name: null, voided_at: null, voided_by_name: null, void_reason: null, can_undo: false, undo_until: null, ratio: 40,
};
const electric = (s: Sent) => {
  if (s.path === 'energy/meters/m1') return { body: METER };
  if (s.path === 'energy/meters') return { body: { items: [METER], stale_after_minutes: 30 } };
  if (s.path === 'energy/meters/m1/replace/preview') return { body: REPLACE };
  if (s.path === 'energy/meters/m1/ratio' && s.method === 'GET') return { body: { ratio: 1, included: false, first_date: '2026-01-01', first_from: null, bills: [], changes: [], stays: null } };
  if (s.path === 'energy/meters/m1/ratio' && s.body?.dry_run) return { body: { dry_run: true, preview: RATIO } };
  if (s.path === 'energy/meters/m1/manual-readings' && s.body?.dry_run) return { body: { reading: READING } };
  if (s.path === 'energy/meters/m1/calibrations' && s.body?.dry_run) {
    return { body: { calibration: { id: null, effective_date: '2026-11-01', effective_from: '2026-10-31T22:00:00Z', factor: '1.0100', offset_kwh: 10, anchor_reading_id: null, note: null, in_force: true, created_at: '', created_by_name: null, voided_at: null, can_undo: false, undo_until: null } } };
  }
  return s.method === 'POST' ? no : undefined;
};

const PERIOD = { from: '2026-10-01', to: '2026-10-31' };
const WHO = { id: 'c1', customer_number: '1', name: 'לקוח' };
const ref = (id: string) => ({ id, name: `מונה ${id}` });
/** What is said before the bill is issued, at its longest: days that were billed already, readings to look at, hours on no bill, a reason to write. */
const TOLD = {
  billed: ['a', 'b', 'c'].map((id) => ({ bill_id: id, account_id: id, account_name: `קבוצה ${id}`, customer: { ...WHO, name: `לקוח ${id}` }, number: `2026-00${id}`, meters: [ref('1')], from: '2026-10-05', to: '2026-10-20', multiplied: false })),
  readings: ['1', '2'].map((id) => ({ meter: ref(id), kind: 'jump', at: '2026-10-09T10:00:00Z', day: '2026-10-09', last_day: '2026-10-09', amount: '4210.00', count: 1, pace: 40, take_off: null, partly: false, subtracted: false })),
  small: [], removed: [], unbilled_hours: [{ meter: ref('1'), from: '2026-10-01T00:00:00Z', to: '2026-10-01T09:00:00Z', amount: '12.50', bill: null }], unchecked_until: null, revision: 'r1', reason_required: true, also: [],
};
const LINE = { from: PERIOD.from, to: PERIOD.to, price_entered: '9.4200', price_mode: 'ex_vat', unit_price_ex_vat: '9.4200', amount_ex_vat: '942.00', vat_rate_percent: '18', vat_amount: '169.56', total: '1111.56' };
const bill = (unit: 'kwh' | 'm3') => ({
  id: 'b1', account_id: 'B', account_name: 'חשבון בית', customer: WHO, number: null, revision: 1, state: 'draft', origin: 'manual', period: PERIOD, issue_date: null, due_date: null, [unit]: '100.00', total: '1111.56',
  replaces_bill_id: null, replaced_by_bill_id: null, row_version: 1, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', waits_for: null, snapshot_sha256: null, sent: null, paid: null, void: null,
  actions: ['recalculate', 'issue', 'delete'], pdf: { state: 'ready', error_code: null, failed_at: null, engine: null },
  snapshot: {
    schema: unit === 'm3' ? 'water-bill/1' : 'electricity-bill/1', doc: { title_he: 'חשבון', subtitle_he: 'אינו חשבונית מס', is_tax_invoice: false },
    bill: { id: 'b1', number: null, revision: 1, replaces: null, state: 'draft', issue_date: null, due_date: null, expected_due_date: '2026-11-15', payment_terms: { mode: 'days', days: 15, day_of_month: null } },
    period: { ...PERIOD, days: 31, timezone: 'Asia/Jerusalem' }, business: { name: 'ניהול הבניין', registration_no: '1', address: '', phone: '', email: '', accent_color: '#1d4ed8', footer_note: '', logo: null },
    customer: { ...WHO, address: '', phone: '', email: '', tax_id: '' }, account: { id: 'B', name: 'חשבון בית', tariff: { id: 't1', name: 'תעריף', kind: 'fixed' }, formula: { text: '', sentence_he: '' } },
    meters: [], lines: [unit === 'm3' ? { ...LINE, component: 'water', label_he: 'מים', m3: '100.00' } : { ...LINE, kwh: '100.00' }],
    totals: { currency: 'ILS', [unit]: '100.00', amount_ex_vat: '942.00', vat_amount: '169.56', total: '1111.56', vat_breakdown: [], by_component_ex_vat: { water: '942.00', sewage: '0.00' } },
    notes: [], history: { current: null, previous: [], same_period_last_year: null }, meta: { software_version: '', computed_at: '2026-11-01T00:00:00Z' },
  },
});
const bills = (at: string, unit: 'kwh' | 'm3') => (s: Sent) => {
  if (s.path === `${at}/bills/b1/issue`) return no;
  if (s.path === `${at}/bills/b1/before-issue`) return { body: TOLD };
  if (s.path === `${at}/bills/b1/events`) return { body: { items: [] } };
  if (s.path === `${at}/bills/b1`) return { body: bill(unit) };
  return waterForms(no)(s);
};
/** The issue dialog over its bill, with a reason, as a person comes to its button. */
async function issue(page: Page, name: string, tag: string): Promise<void> {
  await page.locator(`${tag} [data-act="issue"]`).click();
  const dlg = page.locator(`${tag} [data-dialog="issue"]`);
  await expect(dlg.locator('[data-same-days]')).toBeVisible();
  await expect(dlg.locator('[data-odd-readings]')).toBeVisible();
  await dlg.locator('[data-issue-reason]').fill('נבדק מול הלקוח');
  await pressed(page, name, dlg.locator('[data-confirm]'), dlg.locator('.alert.err'));
}

const readings = (page: Page, kind: string) => page.evaluate((k) => {
  const log = (window as unknown as { fixtureReadingLog(id: string, kwh: number): unknown }).fixtureReadingLog('m1', 9010);
  document.body.append(Object.assign(document.createElement('elec-reading-dialogs'), { meterId: 'm1', ratio: 40, log, kind: k }));
}, kind);

for (const [name, viewport] of SIZES) {
  test.describe(name, () => {
    test.use({ viewport });

    test('a water account', async ({ page }) => {
      await open(page, waterForms(no));
      await mount(page, 'water-accounts-page', { segments: ['B', 'edit'] });
      const form = page.locator('water-accounts-page [data-account-form]');
      await expect(form.locator('[data-term]')).toHaveCount(4);
      await pressed(page, 'water account', form.locator('[data-save]'), form.locator('.alert.err'));
    });

    test('a customer of the water', async ({ page }) => {
      await open(page, waterForms(no));
      await mount(page, 'water-customers-page', { segments: ['c1'] });
      const form = page.locator('water-customers-page [data-customer-card]');
      await expect(form.locator('[data-customer-accounts] a')).toHaveCount(6);
      await pressed(page, 'water customer', form.locator('[data-save]'), form.locator('[data-customer-error]'));
    });

    test('a manual reading', async ({ page }) => {
      await open(page, electric);
      await readings(page, 'reading');
      const dlg = page.locator('elec-reading-dialogs');
      await dlg.locator('[data-reading-value]').fill('225');
      await expect(dlg.locator('[data-preview-message]')).toBeVisible();
      await pressed(page, 'manual reading', dlg.locator('[data-reading-save]'), dlg.locator('[data-dialog-error]'));
    });

    test('a calibration', async ({ page }) => {
      await open(page, electric);
      await readings(page, 'calibrate');
      const dlg = page.locator('elec-reading-dialogs');
      await expect(dlg.locator('[data-cal-preview]')).toBeVisible();
      await pressed(page, 'calibration', dlg.locator('[data-cal-save]'), dlg.locator('[data-dialog-error]'));
    });

    test('a transformer ratio', async ({ page }) => {
      await open(page, electric);
      await mount(page, 'elec-ratio-dialog', { meter: { ...METER, ratio: 1 } });
      const dlg = page.locator('elec-ratio-dialog');
      await dlg.locator('[data-ratio-value]').fill('200/5');
      await expect(dlg.locator('[data-ratio-preview]')).toBeVisible();
      await pressed(page, 'ratio', dlg.locator('[data-ratio-save]'), dlg.locator('[data-ratio-stop]')); // it comes instead of the months
    });

    test('a replacement of a meter', async ({ page }) => {
      await open(page, electric);
      await mount(page, 'elec-meter-card', { meterId: 'm1', canManage: true });
      const card = page.locator('elec-meter-card');
      await expect(card.locator('[data-meter-card="m1"]')).toBeVisible();
      await card.evaluate((el) => (el as unknown as { openReplace(): void }).openReplace());
      await card.locator('[data-replace-final]').fill('9350');
      await card.locator('[data-replace-start]').fill('0');
      await card.locator('[data-replace-save]').click();
      await card.locator('[data-replace-confirm]').click();
      await pressed(page, 'replacement', card.locator('[data-replace-save]'), card.locator('[data-replace-error]'));
    });

    test('the issue of a bill of the electricity', async ({ page }) => {
      await open(page, bills('energy', 'kwh'));
      await mount(page, 'elec-bill-page', { billId: 'b1' });
      await issue(page, 'issue electricity', 'elec-bill-page');
    });

    test('the issue of a bill of the water', async ({ page }) => {
      await open(page, bills('infra/water', 'm3'));
      await mount(page, 'water-bills-page', { segments: ['b1'] });
      await issue(page, 'issue water', 'water-bills-page');
    });
  });
}
