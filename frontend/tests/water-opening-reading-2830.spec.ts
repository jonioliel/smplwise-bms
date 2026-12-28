import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import type { WaterReadingUse } from '../src/api/generated/wire-consumption';
import { noOverflow } from './electricity-ui';
import { installWaterMock, waterUrl, type WaterMockOptions } from './wkwater-mocks';

// WATER-OPENING-READING-2830: the opening reading of a meter is typed in the draft of its water bill, and a reading that changes nothing is never said
// to be saved. Every project: desktop, tablet, mobile. SW_SHOTS keeps pictures. Invented data only.

const LATE = { meter_id: 'w2', name: 'מסעדה', coefficient: '1', start: { at: '2026-10-15T08:00:00Z', kind: 'first_reading', reading_m3: '100.000' } };
const USE: WaterReadingUse = { from: '2026-09-30T21:00:00Z', to: '2026-10-15T08:00:00Z', litres: 17_000, typical_daily_litres: 1200, expected_litres: 17_300, unusual: false, divided: false };
/** What the server answers (services/energy_store.py), and what is said. */
const WHY = {
  reported: 'המונה דיווח בזמן הזה.',
  outside_counter: 'הקריאה לא מתאימה לקריאות שהמונה דיווח.',
  no_counter_data: 'אין במערכת קריאות של המונה סביב הזמן הזה.',
  counter_events: 'בזמן הזה היה איפוס או קפיצה במונה.',
  implausible: 'הקריאה גבוהה ממה שהמונה יכול למדוד.',
  billed: 'הזמן הזה כבר נמצא בחשבון שהונפק.',
  already_measured: 'הצריכה של הזמן הזה כבר נמדדה.',
};
const NOT_SAVED = 'הקריאה לא נשמרה, והחשבון לא השתנה.';
const RECORDED = 'הקריאה נרשמה להשוואה בלבד. הצריכה והחשבונות לא השתנו.';

interface Typed { value: string; read_at: string; unit: string; dry_run?: boolean; corrected_bill?: boolean }
interface Answer { reason: string; use?: WaterReadingUse | null; /** the save alone */ then?: string; /** refused, as before the meter was added */ refused?: boolean; /** the setting of the bills */ explain?: boolean; other?: { number: string | null } }
interface Said { asked: Typed[]; saved: Typed[]; recalculated: number }

const card = (page: Page) => page.locator('[data-card="opening"]');
const dialog = (page: Page) => page.locator('[data-dialog="opening"]');
const value = (page: Page) => dialog(page).locator('[data-opening-value]');
const press = (page: Page) => dialog(page).locator('[data-confirm] button').click();
const shot = async (page: Page, info: TestInfo, name: string) => {
  if (!process.env.SW_SHOTS) return;
  mkdirSync(process.env.SW_SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(process.env.SW_SHOTS, `${name}-${info.project.name}.png`) });
};

async function server(page: Page, answer: (typed: string) => Answer, o: WaterMockOptions, recalcFails = 0): Promise<Said> {
  const said: Said = { asked: [], saved: [], recalculated: 0 };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installWaterMock(page, o);
  await page.route('**/api/v1/infra/water/meters/w2/manual-readings', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const body = route.request().postDataJSON() as Typed;
    const a = answer(body.value);
    (body.dry_run ? said.asked : said.saved).push(body);
    const reason = !body.dry_run && a.then ? a.then : a.reason;
    const explain = a.explain ?? true;
    const other_bill = a.other ?? null;
    if (a.refused) return route.fulfill({ status: 422, json: { code: 'validation', user_message: 'לפני הוספת המונה מתקבלת רק קריאת פתיחה.', retryable: false, correlation_id: 'x', details: { fields: ['read_at'], reason, explain, other_bill } } });
    return route.fulfill({ json: { effect: reason.endsWith('_gap') ? 'allocation' : 'record', reason, litres: Number(body.value) * 1000, dry_run: !!body.dry_run, explain, other_bill, ...(body.dry_run ? { use: a.use ?? null } : { id: 'r1' }) } });
  });
  await page.route('**/api/v1/infra/water/bills/b4/recalculate', async (route) => {
    said.recalculated++;
    if (said.recalculated <= recalcFails) return route.fulfill({ status: 503, json: { code: 'busy', user_message: 'השרת עסוק. נסו שוב.', retryable: true, correlation_id: 'x', details: {} } });
    const now = await page.evaluate(async () => (await fetch('api/v1/infra/water/bills/b4')).json()) as { m3: string; snapshot: { meters: object[] } };
    return route.fulfill({ json: { ...now, m3: '58.000', snapshot: { ...now.snapshot, meters: [{ ...LATE, start: { at: '2026-09-30T21:00:00Z', kind: 'manual', reading_m3: '83.000' } }] } } });
  });
  return said;
}
async function draft(page: Page, answer: (typed: string) => Answer, o: WaterMockOptions = {}, recalcFails = 0): Promise<Said> {
  const said = await server(page, answer, { billMeters: [LATE], ...o }, recalcFails);
  await page.goto('about:blank');
  await page.goto(waterUrl('/infra/water/bills/b4'));
  await expect(page.locator('[data-water="bill"][data-state="ready"]')).toBeVisible({ timeout: 30_000 });
  return said;
}
const enter = async (page: Page, typed: string) => {
  await card(page).locator('[data-opening-enter] button').click();
  await value(page).fill(typed);
};

test('the draft offers the opening reading; an ordinary one is saved for the start of the period, and the bill is computed again', async ({ page }, info) => {
  const said = await draft(page, () => ({ reason: 'head_gap', use: USE }));
  await expect(card(page)).toContainText('מסעדה');
  await expect(card(page)).toContainText('הקריאה הראשונה שנקלטה');
  await noOverflow(page);
  await shot(page, info, 'water-opening-card');
  await enter(page, '83');
  await expect(dialog(page)).toContainText('01.10.2026');
  await expect(dialog(page)).toContainText('קריאה (מ״ק)');
  await noOverflow(page);
  await shot(page, info, 'water-opening-dialog');
  await press(page);
  await expect(dialog(page)).toBeHidden();
  expect(said.saved).toMatchObject([{ value: '83', read_at: '2026-09-30T21:00:00Z', unit: 'm3' }]);
  expect(said.saved[0]).not.toHaveProperty('corrected_bill');
  expect(said.recalculated).toBe(1);
  await expect(page.locator('[data-bill-details]')).toContainText('58');
  await expect(card(page), 'the meter has its opening reading').toHaveCount(0);
  for (const said1 of [NOT_SAVED, RECORDED, ...Object.values(WHY)]) await expect(page.locator('body')).not.toContainText(said1);
});

for (const [reason, why] of Object.entries(WHY)) {
  for (const refused of [false, true]) {
    test(`${reason}: nothing is saved, and that is what is said${refused ? ' (before the meter was added)' : ''}`, async ({ page }, info) => {
      const said = await draft(page, (v) => (v === '83' ? { reason: 'head_gap', use: USE } : { reason, refused }));
      await enter(page, '12');
      await press(page);
      await expect(dialog(page)).toContainText(`${NOT_SAVED} ${why}`);
      for (const [other, text] of Object.entries(WHY)) if (other !== reason) await expect(dialog(page)).not.toContainText(text);
      expect(said.saved).toHaveLength(0);
      expect(said.recalculated).toBe(0);
      await noOverflow(page);
      if (reason === 'outside_counter' && !refused) await shot(page, info, 'water-opening-not-saved');
      await value(page).fill('83'); // a reading that counts takes the words away
      await expect(dialog(page)).not.toContainText(why);
      await press(page);
      await expect(dialog(page)).toBeHidden();
      expect(said.saved.map((b) => b.value)).toEqual(['83']);
    });
  }
}

for (const refused of [false, true]) {
  test(`the explanation is turned off: it is said that nothing was saved, and not why${refused ? ' (before the meter was added)' : ''}`, async ({ page }) => {
    const said = await draft(page, () => ({ reason: 'outside_counter', explain: false, refused }));
    await enter(page, '12');
    await press(page);
    await expect(dialog(page)).toContainText(NOT_SAVED);
    await expect(dialog(page)).not.toContainText(WHY.outside_counter);
    expect(said.saved).toHaveLength(0);
  });
}

test('an amount far above the meter is shown first, as an amount of the bill, and the second press saves', async ({ page }, info) => {
  const said = await draft(page, () => ({ reason: 'head_gap', use: { ...USE, litres: 300_000, unusual: true } }));
  await enter(page, '20');
  await press(page);
  await expect(dialog(page).locator('[data-reading-use="unusual"] [data-reading-use-amount]')).toContainText('לחשבון יתווספו 300');
  await expect(dialog(page).locator('[data-confirm] button'), 'the keyboard stays on the button').toBeFocused();
  expect(said.saved).toHaveLength(0);
  await noOverflow(page);
  await shot(page, info, 'water-opening-unusual');
  await press(page);
  await expect(dialog(page)).toBeHidden();
  expect(said.saved).toHaveLength(1);
});

test('a meter that is taken off in the account: the amount is said of the meter', async ({ page }) => {
  await draft(page, () => ({ reason: 'head_gap', use: { ...USE, unusual: true } }), { billMeters: [{ ...LATE, coefficient: '-1' }] });
  await enter(page, '20');
  await press(page);
  await expect(dialog(page).locator('[data-reading-use-amount]')).toContainText('לצריכת המונה יתווספו 17');
});

test('a reading that was only recorded between the question and the save is said to be recorded', async ({ page }) => {
  const said = await draft(page, () => ({ reason: 'head_gap', use: USE, then: 'reported' }));
  await enter(page, '83');
  await press(page);
  await expect(dialog(page)).toContainText(`${RECORDED} ${WHY.reported}`);
  expect(said.recalculated).toBe(0);
});

test('the bill could not be computed after the save: the next press computes it, and the reading is not sent again', async ({ page }) => {
  const said = await draft(page, () => ({ reason: 'head_gap', use: USE }), {}, 1);
  await enter(page, '83');
  await press(page);
  await expect(dialog(page).locator('[role="alert"]')).toBeVisible();
  await expect(dialog(page)).not.toContainText(NOT_SAVED);
  await press(page);
  await expect(dialog(page)).toBeHidden();
  expect(said.saved).toHaveLength(1);
  expect(said.recalculated).toBe(2);
});

test('not offered without the management of water, on an issued bill, and to a meter with a reading', async ({ page }) => {
  const none: [WaterMockOptions, string][] = [[{ rights: { can_manage: false } }, 'b4'], [{}, 'b1'],
    [{ billMeters: [{ ...LATE, start: { ...LATE.start, kind: 'reading' } }] }, 'b4'], [{ billMeters: [{ ...LATE, start: { ...LATE.start, kind: 'manual' } }] }, 'b4']];
  for (const [o, id] of none) {
    await server(page, () => ({ reason: 'head_gap' }), { billMeters: [LATE], ...o });
    await page.goto('about:blank');
    await page.goto(waterUrl(`/infra/water/bills/${id}`));
    await expect(page.locator('[data-water="bill"][data-state="ready"]')).toBeVisible({ timeout: 30_000 });
    await expect(card(page), JSON.stringify(o)).toHaveCount(0);
  }
});

// OPENING-READING-CORRECTED-2830
test.describe('in the draft of a corrected bill', () => {
  const FIX: WaterMockOptions = { bill: { b4: { replaces_bill_id: 'b1' } } };
  const TYPED = { ...LATE, start: { at: '2026-09-30T21:00:00Z', kind: 'manual', reading_m3: '91.000' } };

  test('the opening reading is offered, and it is said to the server that a bill is being corrected', async ({ page }) => {
    const said = await draft(page, () => ({ reason: 'head_gap', use: USE }), FIX);
    await expect(card(page).locator('[data-opening-enter]')).toContainText('הזנה');
    await enter(page, '83');
    await press(page);
    await expect(dialog(page)).toBeHidden();
    expect([...said.asked, ...said.saved].map((b) => b.corrected_bill)).toEqual([true, true]);
    expect(said.recalculated).toBe(1);
  });

  test('one that was typed is shown, and can be changed', async ({ page }, info) => {
    const said = await draft(page, () => ({ reason: 'head_gap', use: USE }), { ...FIX, billMeters: [TYPED] });
    await expect(card(page)).toContainText('91');
    await expect(card(page).locator('[data-opening-enter]')).toContainText('שינוי');
    await noOverflow(page);
    await shot(page, info, 'water-opening-corrected');
    await enter(page, '83');
    await press(page);
    await expect(dialog(page)).toBeHidden();
    expect(said.saved.map((b) => b.value)).toEqual(['83']);
  });

  for (const refused of [false, true]) {
    for (const number of ['2026-0014', null]) {
      test(`another issued bill has the same days${number ? '' : ', for whoever may not see it'}: what to do is said even when the explanation is off${refused ? ' (before the meter was added)' : ''}`, async ({ page }, info) => {
        const said = await draft(page, () => ({ reason: 'billed', explain: false, refused, other: { number } }), FIX);
        await enter(page, '83');
        await press(page);
        await expect(dialog(page)).toContainText(number ? `${NOT_SAVED} הזמן הזה נמצא גם בחשבון ${number} שהונפק. פתחו גם לו חשבון מתוקן` : `${NOT_SAVED} הזמן הזה נמצא גם בחשבון אחר שהונפק. צריך לפתוח גם לו חשבון מתוקן`);
        await expect(dialog(page)).not.toContainText(WHY.billed);
        expect([said.saved.length, said.recalculated]).toEqual([0, 0]);
        await noOverflow(page);
        if (number && !refused) await shot(page, info, 'water-opening-other-bill');
      });
    }
  }
});

test.describe('a manual reading in the card of the meter', () => {
  const CARD = 'sw-app water-meter-card';
  const FORM = `${CARD} [data-meter-reading-dialog]`;
  async function form(page: Page, answer: Answer) {
    const said = await server(page, () => answer, {});
    await page.goto('about:blank');
    await page.goto(waterUrl('/infra/water/meters?meter=w2'));
    await page.locator(`${CARD} [data-reading]`).evaluate((el) => (el as HTMLElement).click());
    await page.locator(`${FORM} #wrv`).fill('120');
    await page.locator(`${FORM} [data-dialog-save] button`).click();
    return said;
  }

  for (const [reason, why] of Object.entries(WHY)) {
    test(`${reason}: recorded only, and that is what is said`, async ({ page }, info) => {
      const said = await form(page, { reason });
      await expect(page.locator(`${FORM} [data-reading-kept]`)).toHaveText(`${RECORDED} ${why}`);
      expect(said.saved, 'one press, as before').toHaveLength(1);
      await expect(page.locator(CARD)).not.toContainText('הקריאה נשמרה');
      await expect(page.locator(`${FORM} [data-dialog-save]`)).toHaveCount(0);
      await noOverflow(page);
      if (reason === 'reported') await shot(page, info, 'water-reading-recorded');
      await page.locator(`${FORM} [data-kept-close] button`).click();
      await expect(page.locator(`${FORM} #wrv`)).toBeHidden();
    });
  }

  test('the explanation is turned off: the reading was stored, and the form closes', async ({ page }) => {
    const said = await form(page, { reason: 'reported', explain: false });
    await expect(page.locator(`${FORM} #wrv`)).toBeHidden();
    expect(said.saved).toHaveLength(1);
    await expect(page.locator('body')).not.toContainText(RECORDED);
  });

  test('a reading that counts is said to be saved', async ({ page }) => {
    const said = await form(page, { reason: 'open_gap', use: USE });
    await expect(page.locator(`${FORM} #wrv`)).toBeHidden();
    expect(said.saved).toHaveLength(1);
    await expect(page.locator('body')).not.toContainText(RECORDED);
  });
});

test('in English', async ({ page }, info) => {
  await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
  await server(page, () => ({ reason: 'outside_counter' }), { billMeters: [{ ...LATE, name: 'Restaurant' }] });
  await page.route(/me\/prefs$/, (r) => r.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
  await page.goto(waterUrl('/infra/water/bills/b4'));
  await expect(card(page)).toContainText('Opening reading', { timeout: 30_000 });
  await enter(page, '120');
  await press(page);
  await expect(dialog(page)).toContainText('The reading was not saved, and the bill did not change. The reading does not fit the readings the meter reported.');
  await expect(dialog(page)).not.toContainText(/[א-ת]/);
  await noOverflow(page);
  await shot(page, info, 'water-opening-en');
});
