import { test, expect, type Locator, type Page } from '@playwright/test';
import path from 'node:path';
import { EL, noOverflow, open, screen, watchErrors } from './electricity-ui';
import { installWaterMock, waterUrl } from './wkwater-mocks';

// BILL-CORRECTION-PAID-2810: a bill that corrects one that was marked as paid says which bill that was, its sum and the difference, on the bill and
// in its details, in electricity and in water. Needs the Vite DEV server, as electricity-accounts.spec.ts. Invented names and numbers only.
// SW_BILLS_OUT=<folder> keeps a picture; with SW_BILLS_TODAY=1 also of the same bill without it, which is how 2.80 draws it.
const box = '[data-paper-paid-before]';
const words = async (l: Locator) => (await l.innerText()).replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
const sum = (s: string) => Number(/([\d,]+\.\d\d)/.exec(s)![1].replace(/,/g, ''));
const picture = async (page: Page, name: string, project: string) => {
  if (process.env.SW_BILLS_OUT) await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `${name}-${project}.png`), fullPage: true });
};
/** The bill as it is drawn without the section. */
const asToday = (page: Page) => page.evaluate(() => {
  const all = (root: Document | ShadowRoot): Element[] => [...root.querySelectorAll('*')].flatMap((el) => [el, ...(el.shadowRoot ? all(el.shadowRoot) : [])]);
  for (const el of all(document) as (Element & { bill?: { snapshot?: object } })[]) if (el.bill?.snapshot) el.bill = { ...el.bill, snapshot: { ...el.bill.snapshot, paid_before: undefined } };
});
const confirmed = async (page: Page, act: string) => {
  await page.locator(`[data-act="${act}"]`).click();
  await page.locator(`[data-dialog="${act}"] [data-confirm]`).click();
};

// the invented bills: b106 is itself a correction that was marked; b103 is computed to the same sum again
for (const [id, name] of [['b106', 'electricity'], ['b107', 'electricity-2'], ['b103', 'electricity-same']] as const) {
  test(`corrected after the mark: ${name}`, async ({ page }, info) => {
    const errs = watchErrors(page);
    await open(page, `${EL}/bills/${id}`);
    await screen(page, 'bill');
    const [number, was] = [(await page.locator('[data-bill-number]').innerText()).trim(), sum(await words(page.locator('[data-elec-paper] .big')))];
    await expect(page.locator(box), 'the marked bill itself says nothing').toHaveCount(0);
    await expect(page.locator('[data-elec-paper] .big')).toContainText('סה״כ לתשלום');

    await confirmed(page, 'correct');
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'draft');
    await expect(page.locator(box), 'the draft says it before it is issued').toHaveCount(1);
    await expect(page.locator('[data-dialog="issue"] [data-paid-difference]'), 'and so does the question before it').toHaveCount(1);
    await confirmed(page, 'issue');
    await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');

    const now = sum(await words(page.locator('[data-elec-paper] .big'))), gap = Math.round((now - was) * 100) / 100;
    const text = await words(page.locator(box));
    expect(text).toContain('החשבון הקודם סומן כשולם:');
    expect(text).toContain(number);
    expect(sum(text)).toBe(was);
    const end = await words(page.locator(`${box} .res`));
    if (gap === 0) expect(end).toBe('אין הפרש');
    else {
      expect(end).toContain(gap < 0 ? 'להחזר' : 'להשלמה');
      expect(sum(end)).toBe(Math.abs(gap));
    }
    if (id === 'b103') expect(gap).toBe(0);
    expect(await page.locator(box).evaluate((el) => (el.previousElementSibling as HTMLElement).className), 'right after the sum').toBe('big');
    const paper = page.locator('[data-elec-paper]');
    await expect(paper).toContainText('סה״כ החשבון');
    for (const not of ['סה״כ לתשלום', 'לתשלום עד', 'שילמת']) await expect(paper).not.toContainText(not);
    const details = page.locator('[data-bill-details]');
    await expect(details.locator('[data-paid-difference]')).toHaveAttribute('data-paid-difference', gap < 0 ? 'refund' : gap > 0 ? 'add' : 'none');
    expect(await words(details.locator('[data-paid-difference]'))).toBe(end);
    await expect(details).not.toContainText('לתשלום עד');
    await noOverflow(page);
    await picture(page, `after-${name}`, info.project.name);
    if (process.env.SW_BILLS_TODAY) {
      await asToday(page);
      await expect(page.locator(box)).toHaveCount(0);
      await picture(page, `today-${name}`, info.project.name);
    }
    errs.expectNone();
  });
}

test('corrected before any mark: the bill is as it was', async ({ page }) => {
  await open(page, `${EL}/bills/b102`);
  await screen(page, 'bill');
  await confirmed(page, 'correct');
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'draft');
  await expect(page.locator('[data-elec-paper]')).toContainText('סה״כ לתשלום');
  await expect(page.locator(`${box}, [data-paid-before]`)).toHaveCount(0);
});

const WORDS = {
  he: { was: 'החשבון הקודם סומן כשולם', refund: 'להחזר', add: 'להשלמה', none: 'אין הפרש', total: 'סה״כ החשבון', pay: 'סה״כ לתשלום', due: 'לתשלום עד' },
  en: { was: 'The previous bill was marked as paid', refund: 'Refund due', add: 'Balance due', none: 'No difference', total: 'Bill total', pay: 'Total to pay', due: 'Due' },
};
for (const lang of ['he', 'en'] as const) for (const [way, difference] of [['refund', '-283.20'], ['add', '283.20'], ['none', '0.00']] as const) {
  test(`the water bill, ${lang}: ${way}`, async ({ page }, info) => {
    const say = WORDS[lang];
    await installWaterMock(page, { paidBefore: { number: 'W-2026-0007', total: '743.40', on: '2026-10-12', difference } });
    if (lang === 'en') await page.route('**/api/v1/me/prefs', (route) => route.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
    await page.goto(waterUrl('/infra/water/bills/b1'));
    const before = page.locator(`[data-bill-paper] ${box}`);
    await expect(before).toBeVisible({ timeout: 20_000 });
    const text = await words(before);
    for (const v of [say.was, '743.40', 'W-2026-0007', say[way]]) expect(text).toContain(v);
    expect(text.includes('283.20')).toBe(way !== 'none');
    const paper = page.locator('[data-bill-paper]');
    await expect(paper).toContainText(say.total);
    await expect(paper).not.toContainText(say.pay);
    await expect(paper.locator('dt').filter({ hasText: new RegExp(`^\\s*${say.due}\\s*$`) })).toHaveCount(0);
    const details = page.locator('[data-bill-details]');
    expect(await words(details.locator('[data-paid-difference]'))).toContain(say[way]);
    expect(await words(details.locator('[data-paid-before]'))).toContain(lang === 'he' ? 'סומן כשולם' : 'marked as paid');
    const day = details.locator('[data-period]'); // the names of the two new lines leave a day whole
    const lines = await day.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; });
    expect(lines, 'the period takes two lines at most').toBeLessThanOrEqual(2);
    await noOverflow(page);
    await picture(page, `after-water-${lang}-${way}`, info.project.name);
    if (process.env.SW_BILLS_TODAY && way === 'refund') {
      await asToday(page);
      await expect(before).toHaveCount(0);
      await picture(page, `today-water-${lang}`, info.project.name);
    }
  });
}

// The setting of the office: such a bill as an ordinary bill to pay. The difference stays, on every one of them.
const choice = '[data-paid-correction]';
const go = async (page: Page, route: string, name: string) => {
  await page.evaluate((r) => { location.hash = r; }, route);
  await screen(page, name);
};
const choose = async (page: Page, value: 'total' | 'to_pay') => {
  await page.locator(`${choice} [data-paid-correction-as="${value}"]`).click();
  await page.locator('[data-save]').click();
  await expect(page.locator('[data-elec="settings-business"] .alert.ok')).toContainText('נשמרו');
};

test('the setting: off by default, says its risk, and rules what is issued from then on', async ({ page }, info) => {
  const errs = watchErrors(page);
  await open(page, '/system/infra/business');
  await screen(page, 'settings-business');
  const all = page.locator(choice);
  await expect(all.locator('[data-paid-correction-as="total"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(all).toContainText('הלקוח עלול לשלם פעמיים');
  await expect(all).toContainText('בחשבון שכבר הופק לא משתנה דבר');
  await noOverflow(page);
  await all.scrollIntoViewIfNeeded();
  await picture(page, 'setting', info.project.name);

  // one that was issued before the change
  await go(page, `${EL}/bills/b103`, 'bill');
  await confirmed(page, 'correct');
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'draft');
  await confirmed(page, 'issue');
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
  const before = await page.evaluate(() => location.hash);

  await go(page, '/system/infra/business', 'settings-business');
  await choose(page, 'to_pay');
  await go(page, `${EL}/bills/b106`, 'bill');
  await confirmed(page, 'correct');
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'draft');
  await expect(page.locator('[data-dialog="issue"]')).toContainText('סה״כ לתשלום');
  await expect(page.locator('[data-dialog="issue"] [data-paid-difference]')).toHaveCount(1);
  await confirmed(page, 'issue');
  await expect(page.locator('[data-elec="bill"]')).toHaveAttribute('data-bill-state', 'issued');
  const paper = page.locator('[data-elec-paper]');
  for (const has of ['סה״כ לתשלום', 'לתשלום עד', 'החשבון הקודם סומן כשולם:']) await expect(paper).toContainText(has);
  await expect(paper).not.toContainText('סה״כ החשבון');
  const says = paper.locator('[data-paper-settles]');
  await expect(says).toHaveCount(1);
  await expect(says).toContainText(/^החשבון הקודם כבר שולם, ולכן מסדירים רק את ההפרש: (להחזר|להשלמה) [\d,.]+ ש״ח\.$/);
  expect(await says.evaluate((el) => (el.previousElementSibling as HTMLElement).className), 'beside the sum').toBe('big');
  await expect(paper.locator(`${box} .res`)).toContainText(/להחזר|להשלמה/);
  await expect(page.locator('[data-bill-details]')).toContainText('לתשלום עד');
  await expect(page.locator('[data-bill-details] [data-paid-difference]')).toHaveCount(1);
  await expect(page.locator('[data-dialog="issue"] [data-confirm]'), 'the question is closed before the picture').toBeHidden();
  await noOverflow(page);
  await picture(page, 'to-pay-electricity', info.project.name);

  await go(page, before.replace(/^#/, ''), 'bill');
  await expect(paper).toContainText('סה״כ החשבון');
  await expect(paper).not.toContainText('לתשלום עד');
  errs.expectNone();
});

// WATER-OPENING-READING-2830: why a typed reading does not change the bill is said, until the office turns it off
test('the setting of the explanation of a reading: on by default, and what is chosen stays', async ({ page }, info) => {
  await open(page, '/system/infra/business');
  await screen(page, 'settings-business');
  const all = page.locator('[data-explain-reading]');
  const key = all.getByRole('switch');
  await expect(key).toBeChecked();
  await expect(all).toContainText('להסביר למה קריאה שהוקלדה לא משנה את החשבון');
  await all.scrollIntoViewIfNeeded();
  await noOverflow(page);
  await picture(page, 'explain-reading', info.project.name);
  await key.click();
  await page.locator('[data-save]').click();
  await expect(page.locator('[data-elec="settings-business"] .alert.ok')).toContainText('נשמרו');
  await go(page, `${EL}/bills/b103`, 'bill');
  await go(page, '/system/infra/business', 'settings-business');
  await expect(key).not.toBeChecked();
});

const TOTAL = { he: 'סה״כ לתשלום', en: 'Total to pay' };
const SAYS = {
  he: 'החשבון הקודם כבר שולם, ולכן מסדירים רק את ההפרש: להחזר 283.20 ש״ח.',
  en: 'The previous bill was already paid, so only the difference is settled: refund ₪283.20.',
};
for (const lang of ['he', 'en'] as const) test(`the water bill to pay, ${lang}`, async ({ page }, info) => {
  const say = WORDS[lang];
  await installWaterMock(page, { paidBefore: { number: 'W-2026-0007', total: '743.40', on: '2026-10-12', difference: '-283.20', to_pay: true }, note: { code: 'paid_before', text_he: 'החשבון הקודם כבר שולם, ולכן מסדירים רק את ההפרש: להחזר 283.20 ש״ח.', text: SAYS[lang] } });
  if (lang === 'en') await page.route('**/api/v1/me/prefs', (route) => route.fulfill({ json: { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'] } }));
  await page.goto(waterUrl('/infra/water/bills/b1'));
  const paper = page.locator('[data-bill-paper]');
  await expect(paper.locator(box)).toBeVisible({ timeout: 20_000 });
  for (const has of [say.pay, say.was, say.refund, '743.40', '283.20']) await expect(paper).toContainText(has);
  await expect(paper.locator('[data-paper-settles]')).toHaveText(SAYS[lang]);
  await expect(paper.getByText(SAYS[lang])).toHaveCount(1);
  // beside the sum: this page has it in the last row of the table
  expect(await paper.locator('[data-paper-settles]').evaluate((el) => el.previousElementSibling?.querySelector('tr.tot')?.textContent)).toContain(TOTAL[lang]);
  await expect(paper).not.toContainText(say.total);
  await expect(paper.locator('dt').filter({ hasText: new RegExp(`^\\s*${say.due}\\s*$`) })).toHaveCount(1);
  await noOverflow(page);
  await picture(page, `to-pay-water-${lang}`, info.project.name);
});
