import { test, expect, type Page, type Route } from '@playwright/test';
import type { EnergyReadingUse, WaterReadingUse } from '../src/api/generated/wire-consumption';
import { UI_LANG_MIRROR } from '../src/i18n/ui-lang-boot';
import { installElectricityMock, url } from './electricity-mocks';
import { EL, noOverflow, open, screen } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// METER-OPENING-READING-2830: what a typed reading adds is shown before it is saved. An amount far above the ordinary, or one that cannot be compared
// yet, takes a second press; a new value starts again; an ordinary one is saved at once. A new group of water meters starts where its meters do.
// Needs the Vite DEV server, like electricity-bills.spec.ts. Invented meters and numbers only. SW_OUT=<folder> keeps pictures.
//   --project=desktop --project=tablet --project=mobile

const DAY = 86_400_000;
const span = { from: '2026-08-31T21:00:00Z', to: '2026-09-04T11:00:00Z', divided: false };
const HIGH: EnergyReadingUse = { ...span, kwh: 300, typical_daily_kwh: 9.6, expected_kwh: 34.4, unusual: true };
const NEW: EnergyReadingUse = { ...HIGH, kwh: 41, typical_daily_kwh: null, expected_kwh: null, unusual: false };
const FINE: EnergyReadingUse = { ...HIGH, kwh: 35, unusual: false };
const litres = (u: EnergyReadingUse): WaterReadingUse => ({ ...span, litres: u.kwh * 1000, typical_daily_litres: u.typical_daily_kwh && u.typical_daily_kwh * 1000, expected_litres: u.expected_kwh && u.expected_kwh * 1000, unusual: u.unusual });
const shot = async (page: Page, name: string, project: string) => { if (process.env.SW_OUT) await page.screenshot({ path: `${process.env.SW_OUT}/${name}-${project}.png` }); };
const english = async (page: Page) => {
  await page.addInitScript((k) => localStorage.setItem(k, 'en'), UI_LANG_MIRROR);
  await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' } } }));
};
type Typed = { value: string; dry_run?: boolean };

test.describe('the opening reading of a bill', () => {
  type InPage = { sent: Typed[] };
  const dialog = (page: Page) => page.locator('[data-dialog="opening"]');
  const press = (page: Page) => dialog(page).locator('[data-confirm] button').click();
  const sent = (page: Page) => page.evaluate(() => (window as unknown as InPage).sent.filter((b) => !b.dry_run).map((b) => b.value));

  /** The page's own server in memory answers with these amounts, by the number that was typed. */
  async function draft(page: Page, uses: Record<string, EnergyReadingUse>) {
    await open(page, `${EL}/bills/b101`, { ctl: { opening: true } });
    await screen(page, 'bill');
    await page.evaluate(async ([path, table]) => {
      const { readings } = (await import(path as string)) as typeof import('../src/api/electricity-readings');
      const at = readings();
      const keep = at.addReading.bind(at);
      (window as unknown as InPage).sent = [];
      at.addReading = async (id, body) => {
        (window as unknown as InPage).sent.push(body);
        const r = await keep(id, { ...body, dry_run: true });
        const use = (table as Record<string, EnergyReadingUse>)[body.value];
        return { reading: { ...r.reading, effect: 'allocation', effect_reason: 'head_gap', ...(body.dry_run ? { use } : {}) }, log: null, explain: true, other_bill: null };
      };
    }, ['/src/api/electricity-readings.ts', uses] as const);
    await page.locator('[data-card="opening"] [data-opening-enter]').first().click();
  }

  test('an amount far above the meter is shown with its number, and the second press saves', async ({ page }, info) => {
    await draft(page, { '700': HIGH, '710': HIGH });
    await dialog(page).locator('[data-opening-value]').fill('700');
    await press(page);
    const use = dialog(page).locator('[data-reading-use="unusual"]');
    await expect(use).toContainText('גבוהה בהרבה מהרגיל');
    await expect(use.locator('[data-reading-use-amount]')).toContainText('לחשבון יתווספו 300'); // this meter counts once in the account
    await expect(use).toContainText('9.6');
    await expect(dialog(page).locator('[data-confirm] button'), 'the keyboard stays on the button').toBeFocused();
    await expect(dialog(page).locator('[data-confirm]')).toContainText('הקריאה נכונה, לשמור');
    await noOverflow(page);
    await shot(page, 'opening-unusual', info.project.name);
    expect(await sent(page), 'nothing is saved yet').toEqual([]);
    await dialog(page).locator('[data-opening-value]').fill('710'); // another number is looked at again
    await expect(use).toHaveCount(0);
    await press(page);
    await expect(use).toBeVisible();
    expect(await sent(page)).toEqual([]);
    await page.keyboard.press('Enter');
    await expect.poll(() => sent(page)).toEqual(['710']);
  });

  test('part of what the meter counts is said of the meter, not of the bill', async ({ page }) => {
    await draft(page, { '700': HIGH });
    await dialog(page).locator('[data-cancel] button').click();
    await page.locator('[data-card="opening"] [data-opening-enter]').nth(1).click(); // this meter is taken off in the account
    await dialog(page).locator('[data-opening-value]').fill('700');
    await press(page);
    await expect(dialog(page).locator('[data-reading-use-amount]')).toContainText('לצריכת המונה יתווספו 300');
  });

  test('a meter that is too new to compare says the amount first; an ordinary amount is saved at once', async ({ page }) => {
    await draft(page, { '800': NEW, '805': FINE });
    await dialog(page).locator('[data-opening-value]').fill('800');
    await press(page);
    await expect(dialog(page).locator('[data-reading-use="unknown"]')).toContainText('41');
    await expect(dialog(page).locator('[data-reading-use="unknown"]')).toContainText('אין מספיק ימי מדידה');
    await dialog(page).locator('[data-opening-value]').fill('805');
    await press(page);
    await expect.poll(() => sent(page)).toEqual(['805']);
  });
});

// WATER-OPENING-READING-2830: a reading that would not change the bill is not saved, and it is not said to be kept
test.describe('an opening reading that counts nothing', () => {
  const WHY = {
    reported: 'המונה דיווח בזמן הזה.', outside_counter: 'הקריאה לא מתאימה לקריאות שהמונה דיווח.', no_counter_data: 'אין במערכת קריאות של המונה סביב הזמן הזה.',
    counter_events: 'בזמן הזה היה איפוס או קפיצה במונה.', implausible: 'הקריאה גבוהה ממה שהמונה יכול למדוד.', billed: 'הזמן הזה כבר נמצא בחשבון שהונפק.', already_measured: 'הצריכה של הזמן הזה כבר נמדדה.',
  };
  for (const [reason, why] of Object.entries(WHY)) {
    test(`${reason}: said, and nothing is saved; a reading that counts takes the words away`, async ({ page }) => {
      await open(page, `${EL}/bills/b101`, { ctl: { opening: true } });
      await screen(page, 'bill');
      await page.evaluate(async ([path, no]) => {
        const { readings } = (await import(path as string)) as typeof import('../src/api/electricity-readings');
        const at = readings();
        const keep = at.addReading.bind(at);
        const saved: string[] = ((window as unknown as { saved: string[] }).saved = []);
        at.addReading = async (id, body) => {
          if (!body.dry_run) saved.push(body.value);
          const r = await keep(id, { ...body, dry_run: true });
          const counts = body.value === '700';
          return { reading: { ...r.reading, effect: counts ? 'allocation' : 'record', effect_reason: (counts ? 'head_gap' : no) as 'reported', use: null }, log: null, explain: true, other_bill: null };
        };
      }, ['/src/api/electricity-readings.ts', reason] as const);
      const dialog = page.locator('[data-dialog="opening"]');
      const saved = () => page.evaluate(() => (window as unknown as { saved: string[] }).saved);
      await page.locator('[data-card="opening"] [data-opening-enter]').first().click();
      await dialog.locator('[data-opening-value]').fill('12');
      await dialog.locator('[data-confirm] button').click();
      await expect(dialog).toContainText(`הקריאה לא נשמרה, והחשבון לא השתנה. ${why}`);
      await expect(dialog).not.toContainText('להשוואה');
      expect(await saved()).toEqual([]);
      await dialog.locator('[data-opening-value]').fill('700');
      await expect(dialog).not.toContainText(why);
      await dialog.locator('[data-confirm] button').click();
      await expect.poll(saved).toEqual(['700']);
    });
  }
});

// OPENING-READING-CORRECTED-2830
test('in a corrected bill a typed opening reading can be changed, and another issued bill of the same days is named', async ({ page }) => {
  type Sent = { value: string; dry_run?: boolean; corrected_bill?: boolean };
  await open(page, `${EL}/bills/b101`, { ctl: { opening: true } });
  await screen(page, 'bill');
  await page.evaluate(async (path) => {
    const { readings } = (await import(path)) as typeof import('../src/api/electricity-readings');
    const at = readings();
    const keep = at.addReading.bind(at);
    const sent: Sent[] = ((window as unknown as { sent: Sent[] }).sent = []);
    at.addReading = async (id, body) => {
      sent.push(body);
      const r = await keep(id, { ...body, dry_run: true });
      const counts = body.value === '700';
      return { reading: { ...r.reading, effect: counts ? 'allocation' : 'record', effect_reason: counts ? 'head_gap' : 'billed', use: null }, log: null, explain: false, other_bill: counts ? null : { number: '2026-0014' } };
    };
  }, '/src/api/electricity-readings.ts');
  await page.locator('elec-bill-page').evaluate((el) => {
    const at = el as unknown as { bill: { replaces_bill_id: string | null; snapshot: { meters: { start: object }[] } } };
    const [first, ...rest] = at.bill.snapshot.meters;
    at.bill = { ...at.bill, replaces_bill_id: 'b1', snapshot: { ...at.bill.snapshot, meters: [{ ...first, start: { ...first.start, kind: 'manual' } }, ...rest] } };
  });
  const change = page.locator('[data-card="opening"] [data-opening-enter]').first();
  await expect(change).toContainText('שינוי');
  await change.click();
  const dialog = page.locator('[data-dialog="opening"]');
  const sent = () => page.evaluate(() => (window as unknown as { sent: Sent[] }).sent.map((b) => [b.value, !!b.dry_run, b.corrected_bill]));
  await dialog.locator('[data-opening-value]').fill('12');
  await dialog.locator('[data-confirm] button').click();
  await expect(dialog).toContainText('הזמן הזה נמצא גם בחשבון 2026-0014 שהונפק. פתחו גם לו חשבון מתוקן');
  await dialog.locator('[data-opening-value]').fill('700');
  await dialog.locator('[data-confirm] button').click();
  await expect.poll(sent).toEqual([['12', true, true], ['700', true, true], ['700', false, true]]);
});

test.describe('a manual reading of an electricity meter', () => {
  const DIALOG = 'sw-app elec-meters-page elec-meter-card elec-reading-dialogs [data-reading-dialog]';

  async function reading(page: Page, use: EnergyReadingUse) {
    const saved: Typed[] = [];
    await installElectricityMock(page);
    await page.route(/\/energy\/meters\/m1\/manual-readings$/, async (route: Route) => {
      const body = route.request().method() === 'POST' ? (route.request().postDataJSON() as Typed) : null;
      if (!body) return route.fallback();
      if (!body.dry_run) saved.push(body);
      const answer = { id: body.dry_run ? null : 'r9', read_at: '2026-10-04T18:00:00Z', value_kwh: Number(body.value), value_wh: Number(body.value) * 1000, typed_value: body.value, typed_unit: 'kWh',
        system_kwh: null, system_exact: false, deviation_kwh: null, effect: 'allocation', effect_reason: 'open_gap', message: 'הקריאה תשלים את הפער.', note: null, created_at: '2026-10-04T18:49:00Z', created_by_name: null,
        voided_at: null, voided_by_name: null, void_reason: null, can_undo: true, undo_until: null };
      return route.fulfill({ json: { dry_run: !!body.dry_run, reading: body.dry_run ? { ...answer, use } : answer } });
    });
    await page.goto(url('/infra/electricity/meters?meter=m1'));
    await page.locator('sw-app elec-meter-card elec-meter-readings [data-reading-add]').first().evaluate((el) => (el as HTMLElement).click());
    await expect(page.locator(`${DIALOG} [data-reading-value]`)).toBeVisible();
    return saved;
  }
  const save = (page: Page) => page.locator(`${DIALOG} [data-reading-save]`).evaluate((el) => (el as HTMLElement).click());

  test('the live answer says the amount and warns; saving after that is one press', async ({ page }, info) => {
    const saved = await reading(page, HIGH);
    await page.locator(`${DIALOG} [data-reading-value]`).fill('249300');
    await expect(page.locator(`${DIALOG} [data-reading-use="unusual"]`)).toContainText('300');
    await expect(page.locator(`${DIALOG} [data-reading-save]`)).toContainText('הקריאה נכונה, לשמור');
    await noOverflow(page);
    await shot(page, 'reading-unusual', info.project.name);
    await save(page);
    await expect.poll(() => saved.length).toBe(1);
  });

  test('saved before the answer came: it is shown first, and nothing is saved until the next press', async ({ page }) => {
    const saved = await reading(page, HIGH);
    await page.locator(`${DIALOG} [data-reading-value]`).fill('249300');
    await save(page);
    await expect(page.locator(`${DIALOG} [data-reading-use="unusual"]`)).toBeVisible();
    await page.waitForTimeout(500);
    expect(saved).toHaveLength(0);
    await save(page);
    await expect.poll(() => saved.length).toBe(1);
  });

  test('an ordinary amount is said without a warning and saved at once', async ({ page }) => {
    const saved = await reading(page, FINE);
    await page.locator(`${DIALOG} [data-reading-value]`).fill('249035');
    await save(page);
    await expect.poll(() => saved.length).toBe(1);
  });
});

test.describe('water', () => {
  const CARD = 'sw-app water-meter-card';
  const DIALOG = `${CARD} [data-meter-reading-dialog]`;

  async function reading(page: Page, use: WaterReadingUse, lang: 'he' | 'en' = 'he') {
    const saved: Typed[] = [];
    await installWaterMock(page);
    if (lang === 'en') await english(page);
    await page.route('**/api/v1/infra/water/meters/w2/manual-readings', (route) => {
      const body = route.request().method() === 'POST' ? (route.request().postDataJSON() as Typed) : null;
      if (!body) return route.fallback();
      if (!body.dry_run) saved.push(body);
      return route.fulfill({ json: { effect: 'allocation', reason: 'head_gap', litres: Number(body.value) * 1000, dry_run: !!body.dry_run, ...(body.dry_run ? { use } : { id: 'r1' }) } });
    });
    await page.goto(waterUrl('/infra/water/meters?meter=w2'));
    await page.locator(`${CARD} [data-reading]`).evaluate((el) => (el as HTMLElement).click());
    await expect(page.locator(`${DIALOG} #wrv`)).toBeVisible();
    return saved;
  }
  const save = (page: Page) => page.locator(`${DIALOG} [data-dialog-save] button`).click();

  for (const lang of ['he', 'en'] as const) {
    test(`an amount far above the meter is shown first, and the second press saves (${lang})`, async ({ page }, info) => {
      const saved = await reading(page, litres(HIGH), lang);
      await page.locator(`${DIALOG} #wrv`).fill('12000');
      await save(page);
      const use = page.locator(`${DIALOG} [data-reading-use="unusual"]`);
      await expect(use).toContainText(lang === 'he' ? 'גבוהה בהרבה מהרגיל' : 'far more than the meter ordinarily uses');
      await expect(use.locator('[data-reading-use-amount]')).toContainText('300');
      expect(saved).toHaveLength(0);
      await expect(page.locator(`${DIALOG} [data-dialog-save] button`), 'the keyboard stays on the button').toBeFocused();
      await noOverflow(page);
      await shot(page, `water-unusual-${lang}`, info.project.name);
      await save(page);
      await expect.poll(() => saved.length).toBe(1);
      await expect(page.locator(`${DIALOG} #wrv`)).toBeHidden();
    });
  }

  test('an ordinary amount is saved at once', async ({ page }) => {
    const saved = await reading(page, litres(FINE));
    await page.locator(`${DIALOG} #wrv`).fill('12400');
    await save(page);
    await expect.poll(() => saved.length).toBe(1);
  });

  /** The two first meters of the building, the second of them measured from `late`. */
  async function group(page: Page, late: string) {
    await installWaterMock(page);
    await page.route('**/api/v1/infra/water/meters', async (route) => {
      const row = (id: string, name: string, from: string) => ({ id, display_name: name, medium: 'water', kind: 'sub', unit: 'L', device_name: null, area_id: null, area_name: null, floor_id: null, floor_name: null, status: 'active',
        status_reason: null, max_flow_lph: 4000, revision: 1, created_at: from, retired_at: null, muted_until: null, state: 'reporting', last_report_at: null, value_l: 1, today_l: 0, month_l: 0, place: null, measured_from: from });
      return route.fulfill({ json: { items: [row('w1', 'מונה ותיק', '2020-01-01T00:00:00Z'), row('w2', 'מונה חדש', late)] } });
    });
    await page.goto(waterUrl('/infra/water/accounts/new'));
    await expect(page.locator('[data-account-form] [data-term="0"] select')).toBeVisible();
  }
  const start = (page: Page) => page.locator('#wa-first_period_start');
  const dayOf = (t: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
  const pick = (page: Page, i: number, id: string) => page.locator(`[data-account-form] [data-term="${i}"] select`).selectOption(id);

  test('a new group starts where its latest meter does, says why, and leaves a chosen date alone', async ({ page }, info) => {
    // always after the first of this month, whatever the day the test runs on
    const late = Date.now() + DAY;
    const month = `${dayOf(Date.now()).slice(0, 8)}01`;
    await group(page, new Date(late).toISOString());
    await expect(start(page)).toHaveValue(month);
    await pick(page, 0, 'w1');
    await expect(start(page)).toHaveValue(month);
    await expect(page.locator('[data-measured-from]')).toHaveCount(0);
    await page.locator('[data-add-minus]').click();
    await pick(page, 1, 'w2');
    await expect(start(page)).toHaveValue(dayOf(late));
    await expect(page.locator('[data-measured-from]')).toContainText('מונה חדש');
    await noOverflow(page);
    await shot(page, 'water-new-group', info.project.name);
    await start(page).fill(month);
    await start(page).blur();
    await expect(page.locator('[data-measured-from]')).toContainText('לא תיכלל בחשבון');
    await pick(page, 1, 'w1');
    await pick(page, 1, 'w2');
    await expect(start(page), 'the date a person chose stays').toHaveValue(month);
  });
});
