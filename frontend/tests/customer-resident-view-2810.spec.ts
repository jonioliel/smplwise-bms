import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { bills } from './customer-card-bills-mock';
import { gotoApp } from './helpers/app-ready';
import { newNumber } from './helpers/new-number-data';
import { FAMILY, HOME, MOVED_IN, SETTLED, SUMS, appBill, serveView, usageOf, type OneOfThem, type ViewServer } from './helpers/resident-view-data';
import { settle } from './helpers/settle';
import { nameOf } from './helpers/unit-types';
import { at } from './page-access-mock';

// CUSTOMER-CARD-RESIDENT-VIEW-2810: on the card of a customer, what the residents' app shows each of his people. The built app at three sizes, invented
// people only. SW_VIEW_OUT=<folder> keeps a picture of the extreme ones.
const CARD = 'customer-card-view';
const PEOPLE = `${CARD} [data-part="people"]`;
const PANEL = 'customer-resident-view';
const phone = () => test.info().project.name === 'mobile';
const picture = async (page: Page, name: string) => {
  if (!process.env.SW_VIEW_OUT) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(process.env.SW_VIEW_OUT, `${name}-${test.info().project.name}.png`) });
};
interface Asked { people?: readonly OneOfThem[]; lang?: 'he' | 'en'; before?: (s: ViewServer) => void; person?: Parameters<typeof bills>[3]; over?: Parameters<typeof serveView>[2] }
async function open(page: Page, { people = FAMILY, lang = 'he', before, person, over }: Asked = {}): Promise<ViewServer> {
  await (person ? bills(page, lang, true, person) : bills(page, lang));
  const s = await serveView(page, people, over);
  before?.(s);
  await gotoApp(page, at('/infra/electricity/customers/e-c2'));
  await expect(page.locator(`${CARD} [data-customer]`)).toBeVisible({ timeout: 20_000 });
  if (phone()) await page.locator(`${CARD} [data-open="people"]`).click();
  await expect(page.locator(`${PEOPLE} [role="listitem"], ${PEOPLE} .none`).first()).toBeVisible();
  return s;
}
/** The row of one of them, on whichever page of the list it is. */
async function rowOf(page: Page, id: string) {
  const row = page.locator(`${PEOPLE} [data-person="${id}"]`);
  await expect(page.locator(`${PEOPLE} [data-sees]`).first()).toBeVisible();
  for (let i = 0; i < 6 && !(await row.count()); i += 1) await page.locator(`${PEOPLE} sw-pager button`).last().click();
  return row;
}
async function watch(page: Page, id: string) {
  await (await rowOf(page, id)).locator('[data-sees]').click();
  await expect(page.locator(`${PANEL} .since`)).toBeVisible();
  await expect(page.locator(`${PANEL} sw-state-panel[state="loading"]`)).toHaveCount(0);
  await settle(page);
  return page.locator(PANEL);
}
/** Nothing scrolls and nothing is cut: not the page, not the panel, not a row in it. */
const whole = (page: Page) => page.evaluate(() => {
  const bad: string[] = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('the page scrolls sideways');
  const all = (root: Document | ShadowRoot | Element): Element[] => [...root.querySelectorAll('*')].flatMap((e) => [e, ...(e.shadowRoot ? all(e.shadowRoot) : [])]);
  for (const host of all(document).filter((e) => e.localName === 'customer-resident-view' || e.localName === 'customer-card-view')) {
    const body = host.assignedSlot?.closest('.body');
    if (body && body.scrollHeight > body.clientHeight + 1) bad.push(`the panel scrolls by ${body.scrollHeight - body.clientHeight}`);
    for (const e of host.shadowRoot!.querySelectorAll<HTMLElement>('.well, .note-box, h3, h3 > *, .since, .see, section > *')) {
      const box = e.getBoundingClientRect();
      if (!box.width) continue;
      // the title of a part holds a list whose press area is larger than what is drawn: there the drawn boxes are compared
      if (e.matches('.well, .note-box, .since, .see') && e.scrollWidth > e.clientWidth + 1) bad.push(`${e.className} is wider than its place`);
      const place = e.parentElement?.getBoundingClientRect();
      if (e.matches('h3 > *, section > *') && place && (box.left < place.left - 1 || box.right > place.right + 1)) bad.push(`${e.className || e.localName} is out of its place`);
      const list = e.closest('.fit')?.getBoundingClientRect();
      if (list && box.bottom > list.bottom + 1) bad.push(`${e.className} is cut below`);
      if (box.right > innerWidth + 1 || box.left < -1) bad.push(`${e.className} is off the screen`);
    }
  }
  return [...new Set(bad)];
});

test('one request for the whole card, however many people it has, and none for each of them', async ({ page }) => {
  const many = Array.from({ length: 200 }, (_, i): OneOfThem => ({ id: `c2-x${i}`, name: `אדם ${i + 1}`, channel: 'app', marked: true, view: { app: true, since: '2026-03-01', bills: { count: 1, first: '2026-11-01', last: '2026-11-30' },
    ...(i % 4 ? {} : { why: ['new_number'], waiting: { count: 1, first: '2026-10-01', last: '2026-10-31' }, new_number: newNumber({ card_id: `c2-x${i}`, bills: { count: 1, first: '2026-10-01', last: '2026-10-31' } }) }) } }));
  const s = await open(page, { people: many });
  await expect(page.locator(`${PEOPLE} [data-sees]`).first()).toBeVisible();
  await page.waitForTimeout(400);
  expect(s.calls).toEqual(['card']);
  expect(await whole(page)).toEqual([]);
  await picture(page, '200-people');
});

test('each row says what he sees, his name still leads to his own card, and the line opens the panel', async ({ page }) => {
  await open(page);
  const said = { 'c2-p1': 'רואה 3 חשבונות', 'c2-p2': 'רואה 2 חשבונות, ואחד מחכה לאישור', 'c2-p4': 'עוד לא התחבר, 3 חשבונות מחכים לו', 'c2-p3': 'לא מסומן כמקבל חשבונות', 'c2-p5': 'עזב, ולא רואה חשבונות' };
  for (const [id, text] of Object.entries(said)) {
    const row = await rowOf(page, id);
    await expect(row.locator('[data-sees]')).toHaveText(text);
    await expect(row.locator('[data-sees]')).toHaveAttribute('aria-label', `${FAMILY.find((p) => p.id === id)!.name}: ${text}`);
  }
  expect(await whole(page)).toEqual([]);
});

test('the panel draws the answer of the app: the bills, the consumption, and each bill leads to its own page', async ({ page }) => {
  const s = await open(page);
  const panel = await watch(page, 'c2-p1');
  await expect(page.locator('sw-drawer [role="dialog"], sw-drawer dialog')).toContainText('מה נועה ברקת רואה');
  await expect(panel.locator('.since')).toHaveText('רואה חשבונות מ־01.03.2026');
  await expect(panel.locator('[data-why]')).toHaveCount(0);
  await expect(panel.locator('[data-bill="b1"]')).toContainText('חשמל · נובמבר 2026');
  await expect(panel.locator('[data-bill="b1"]')).toContainText('287.30 ₪');
  await expect(panel.locator('[data-bill="b1"]')).toHaveAttribute('href', /b1$/);
  await expect(panel.locator('section.use')).toBeVisible();
  await panel.locator('section.use sw-segmented').getByText('מים').click();
  await expect(panel.locator('section.use [role="listitem"]').last()).toHaveAttribute('aria-label', 'נובמבר 2026: 11 מ״ק');
  expect(s.calls).toEqual(['card', 'one c2-p1']);
  expect(await whole(page)).toEqual([]);
});

test('a new number is confirmed from the panel; what he sees is read again, and the word can be taken back from there', async ({ page }) => {
  const s = await open(page);
  s.card.people.forEach((p) => { if (p.card_id === 'c2-p2') p.why = ['new_number']; });
  const panel = await watch(page, 'c2-p2');
  await expect(panel.locator('[data-why="new_number"]')).toContainText('חשבון אחד מחכה לאישור שזה אותו דייר');
  expect(await whole(page)).toEqual([]);
  await panel.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(panel.locator('[data-why="new_number"]')).toContainText('אושר שזה אותו דייר');
  await expect(panel.locator('[data-bill]'), 'the bill that was opened is there').toHaveCount(3);
  await expect(panel.locator('[data-number-withdraw]'), 'the keyboard is on the key that came').toBeFocused();
  expect(s.calls).toEqual(['card', 'one c2-p2', 'confirm c2-p2', 'card', 'one c2-p2']);
  await page.keyboard.press('Escape');
  await expect(page.locator(PANEL)).toHaveCount(0);
  await expect((await rowOf(page, 'c2-p2')).locator('[data-sees]')).toHaveText('רואה 3 חשבונות');
});

test('a word that was refused, because somebody else gave it first: it is there with his name, nothing is said to have failed, and the whole card is read again', async ({ page }) => {
  const s = await open(page);
  const panel = await watch(page, 'c2-p2');
  s.moved = true;
  await panel.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(panel.locator('[data-why="new_number"]')).toContainText('אושר שזה אותו דייר');
  await expect(panel.locator('[role="alert"]'), 'what was asked for is there (RESIDENT-BILLS-PHONE-OK-REST-2810)').toHaveCount(0);
  await expect(panel.locator('[data-bill]')).toHaveCount(3);
  expect(s.calls).toEqual(['card', 'one c2-p2', 'confirm c2-p2', 'number c2-p2', 'card', 'one c2-p2']);
});

test('whoever is not marked: what the mark would open, and the way to the window where it is put', async ({ page }) => {
  await open(page);
  const panel = await watch(page, 'c2-p3');
  await expect(panel.locator('[data-why="not_marked"]')).toContainText('אחרי הסימון יראה 3 חשבונות, מ־01.10.2026 עד 30.11.2026');
  await expect(panel.locator('.none')).toContainText('אין חשבונות באפליקציה שלו.');
  await panel.locator('[data-fix="not_marked"]').click();
  await expect(page.locator(PANEL)).toHaveCount(0);
  await expect(page.locator('customer-card-changes sw-dialog')).toContainText('אנשי הקשר של הלקוח');
});

test('every other reason is said, with its way out where there is one', async ({ page }) => {
  const why = (id: string, view: OneOfThem['view']): OneOfThem => ({ id, name: `דייר ${id}`, channel: 'app', marked: true, view: { app: true, ...view } });
  await open(page, { over: { hidden: [{ kind: 'electricity', customer_id: 'e-c2', customer_number: '1067', customer_name: 'נועה ברקת', bills: 2, reason: 'no_place', meters: [{ id: 'm7', name: 'מונה 7' }] }] },
    people: [why('unit', { why: ['no_unit'], since: '2026-03-01' }), why('days', { why: ['no_days'] }), why('phone', { app: false, why: ['no_number'], bills: { count: 1, first: '2026-11-01', last: '2026-11-30' }, since: '2026-11-01' }), why('other', { why: ['other_days'], since: '2026-12-01' }), why('later', { app: false, why: ['not_yet'], starts_on: '2027-01-01' }),
      why('sees', { bills: { count: 1, first: '2026-11-01', last: '2026-11-30' }, since: '2026-11-01' })] });
  for (const [id, key, fix] of [['unit', 'no_unit', 'למונה מונה 7'], ['days', 'no_days', 'תאריך כניסה'], ['phone', 'no_number', 'לכרטיס הדייר'], ['other', 'other_days', ''], ['later', 'not_yet', ''], ['sees', 'hidden', 'למונה מונה 7']] as const) {
    const panel = await watch(page, id);
    const line = panel.locator(`[data-why="${key}"]`);
    await expect(line).toBeVisible();
    if (fix) await expect(line.locator('.pill')).toHaveText(fix);
    else await expect(line.locator('.pill')).toHaveCount(0);
    expect(await whole(page), id).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.locator(PANEL)).toHaveCount(0);
  }
});

test('the keyboard: the line opens the panel, it stays inside, Escape closes it, and the focus is back on the line', async ({ page }) => {
  await open(page);
  const key = (await rowOf(page, 'c2-p1')).locator('[data-sees]');
  await key.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator(`${PANEL} [data-bill]`).first()).toBeVisible({ timeout: 20_000 });
  const inside = () => page.evaluate(() => {
    let e: Element | null = document.activeElement;
    while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
    for (let n: Node | null = e; n; n = (n as Element).assignedSlot ?? n.parentNode ?? (n as ShadowRoot).host ?? null) if ((n as Element).localName === 'sw-drawer') return true;
    return false;
  });
  for (let i = 0; i < 14; i += 1) {
    expect(await inside(), `after ${i} steps`).toBe(true);
    await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Escape');
  await expect(page.locator(PANEL)).toHaveCount(0);
  await expect(key).toBeFocused();
});

test('a screen reader hears whose view it is, the reasons as a list and every bill in one line', async ({ page }) => {
  await open(page);
  await watch(page, 'c2-p2');
  const tree = await page.locator('sw-drawer').ariaSnapshot();
  expect(tree).toMatch(/dialog "מה איתן ברקת רואה/);
  expect(tree).toContain('list "למה לא הכול מוצג לו"');
  expect(tree).toMatch(/region "החשבונות שלו באפליקציה"/);
  expect(tree).toMatch(/link "חשמל · נובמבר 2026[^"]*287\.30 ₪[^"]*לתשלום"/);
  await expect(page.locator(`${PANEL} [data-why="new_number"]`).getByRole('button')).toHaveAccessibleName('זה אותו דייר');
});

test('whoever sees no bills asks nothing, and his card is as it was', async ({ page }) => {
  const s = await open(page, { person: { id: 'dana', name: 'דנה', permissions: ['energy.view', 'energy.manage', 'tenants.view', 'tenants.manage'] } });
  await expect(page.locator(`${PEOPLE} [data-sees]`)).toHaveCount(0);
  await expect(page.locator(`${PEOPLE} [role="listitem"]`).first()).toContainText('נועה ברקת');
  expect(s.calls).toEqual([]);
});

test('residents get no bills here: the card is as it was; a reading that failed says so and is tried again', async ({ page }) => {
  const s = await open(page, { before: (x) => { x.refuse = { status: 404 }; } });
  await expect(page.locator(`${PEOPLE} [role="listitem"]`).first()).toContainText('מקבל חשבונות');
  await expect(page.locator(`${PEOPLE} [data-sees], ${PEOPLE} [data-view-lost]`)).toHaveCount(0);
  s.refuse = { status: 500 };
  await page.reload();
  await expect(page.locator(`${PEOPLE} [data-view-lost]`)).toContainText('לא נטען מה הדיירים רואים', { timeout: 20_000 }); // the page is loaded anew
  delete s.refuse;
  await page.locator(`${PEOPLE} [data-view-lost] button`).click();
  await expect(page.locator(`${PEOPLE} [data-sees]`).first()).toHaveText('רואה 3 חשבונות');
  await expect(page.locator(`${PEOPLE} [data-view-lost]`)).toHaveCount(0);
  s.refuse = { status: 500, only: 'one' };
  await (await rowOf(page, 'c2-p1')).locator('[data-sees]').click();
  await expect(page.locator(`${PANEL} sw-state-panel[state="error"]`)).toContainText('מה שמוצג לו לא נטען');
  delete s.refuse;
  await page.locator(`${PANEL} sw-state-panel button`).click();
  await expect(page.locator(`${PANEL} [data-bill]`).first()).toBeVisible();
});

test('the app is closed: it is said once over the people, and in the panel', async ({ page }) => {
  await open(page, { over: { app_on: false } });
  await expect(page.locator(`${PEOPLE} [data-app-off]`)).toHaveText('אפליקציית הדיירים סגורה, ולכן אף דייר לא רואה חשבונות.');
  await expect((await rowOf(page, 'c2-p1')).locator('[data-sees]')).toHaveText('יראה 3 חשבונות כשהאפליקציה תיפתח');
  const panel = await watch(page, 'c2-p1');
  await expect(panel.locator('[data-why="app_off"]')).toBeVisible();
  await expect(panel.locator('[data-since]')).toHaveText('יראה חשבונות מ־01.03.2026');
  expect(await whole(page)).toEqual([]);
  await page.keyboard.press('Escape');
  if (!phone()) return;
  await page.locator(`${CARD} [data-card-back]`).click();
  await expect(page.locator(`${CARD} [data-open="people"]`)).toContainText('אפליקציית הדיירים סגורה');
});

test('the card is not read again after a word was given: the panel stays, says that it is not of now, and is read again on a press', async ({ page }) => {
  const s = await open(page);
  const panel = await watch(page, 'c2-p2');
  s.refuse = { status: 500, only: 'card' };
  await panel.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(panel.locator('[data-stale]')).toContainText('מה שמוצג כאן לא התעדכן.');
  await expect(panel.locator('[data-why="new_number"]')).toContainText('אושר שזה אותו דייר');
  await expect(panel.locator('[data-bill]')).toHaveCount(2);
  delete s.refuse;
  await panel.locator('[data-stale] button').click();
  await expect(panel.locator('[data-stale]')).toHaveCount(0);
  await expect(panel.locator('[data-bill]')).toHaveCount(3);
});

for (const lang of ['he', 'en'] as const) {
  test(`the bills are worded as in the app: hours, a correction after a payment, nothing to pay, ${lang}`, async ({ page }) => {
    await open(page, { lang, people: [MOVED_IN] });
    const panel = await watch(page, 'c2-p6');
    const he = lang === 'he';
    await expect(panel.locator('[data-bill="m1"]')).toContainText(he ? 'אין מה לשלם' : 'Nothing to pay');
    await expect(panel.locator('[data-bill="m2"]')).toContainText(he ? 'להחזר 12.40 ₪' : 'Refund due 12.40 ₪');
    await expect(panel.locator('[data-bill="m2"]')).toContainText(he ? 'תוקן אחרי שסומן כשולם' : 'Corrected after it was marked as paid');
    while (!(await panel.locator('[data-bill="m3"]').count())) await panel.locator('.bills sw-pager button').last().click();
    await expect(panel.locator('[data-bill="m3"]')).toContainText('14:30');
    await expect(panel.locator('[data-bill="m3"]')).toContainText('12.09.2026');
    expect(await whole(page)).toEqual([]);
    await picture(page, `worded-${lang}`);
  });

  test(`a corrected bill that is to pay says that only the difference is settled, before the payment and after it, ${lang}`, async ({ page }) => {
    await open(page, { lang, people: [SETTLED] });
    const panel = await watch(page, 'c2-p7');
    const sentence = lang === 'he' ? 'החשבון הקודם כבר שולם, ולכן מסדירים רק את ההפרש: להחזר 9.00 ש״ח.' : 'The previous bill was already paid, so only the difference is settled: refund ₪9.00.';
    for (const [id, tag] of [['s1', lang === 'he' ? 'לתשלום' : 'To pay'], ['s2', lang === 'he' ? 'שולם' : 'Paid']] as const) {
      while (!(await panel.locator(`[data-bill="${id}"]`).count())) await panel.locator('.bills sw-pager button').last().click();
      await expect(panel.locator(`[data-bill="${id}"] [data-settles]`)).toHaveText(sentence);
      await expect(panel.locator(`[data-bill="${id}"] .tag`)).toHaveText(tag);
      await expect(panel.locator(`[data-bill="${id}"] small`), 'the difference is said once').not.toContainText('9.00');
    }
    expect(await whole(page)).toEqual([]);
    await picture(page, `settles-${lang}`);
  });

  // RESIDENT-VIEW-SUMS-2830: whoever answers him on the phone reads the sum and the lines that he reads
  test(`the sum to pay, and what is said of a credit, a part that was received and a payment that was taken back, ${lang}`, async ({ page }) => {
    await open(page, { lang, people: [SUMS] });
    const panel = await watch(page, 'c2-p8');
    const he = lang === 'he';
    const said: Record<string, [sum: string, note: string | null]> = {
      q1: ['414.80 ₪', he ? 'סכום החשבון 424.80 ₪. ירדו ממנו 10.00 ₪ ששולמו בעודף על חשבון קודם.' : 'The bill is 424.80 ₪. 10.00 ₪ that was overpaid on an earlier bill was taken off it.'],
      q2: ['60.00 ₪', he ? 'התקבלו 40.00 ₪ ב־09.12.2026, מתוך 100.00 ₪.' : '40.00 ₪ of 100.00 ₪ was received on 09.12.2026.'],
      q3: ['100.00 ₪', he ? 'אישור התשלום בוטל.' : 'The payment confirmation was cancelled.'],
      q4: ['90.00 ₪', null],
      q5: ['100.00 ₪', null],
    };
    const plain = async (at: Locator) => (await at.allInnerTexts()).map((t) => t.replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\s/g, ' ').trim());
    const first = panel.locator('.bills sw-pager button').first();
    for (const [id, [sum, note]] of Object.entries(said)) {
      const bill = panel.locator(`[data-bill="${id}"]`);
      while (!(await bill.count())) await panel.locator('.bills sw-pager button').last().click();
      expect(await plain(bill.locator('.sum')), id).toEqual([sum]);
      expect(await plain(bill.locator('[data-money]')), id).toEqual(note ? [note] : []);
      expect(await whole(page), id).toEqual([]);
    }
    while ((await first.count()) && (await first.isEnabled())) await first.click();
    await picture(page, `sums-${lang}`);
  });

  // CUSTOMER-NUMBER-CHANGED-2810: no bill is of the days before the number, and the card still says that it was changed and when
  test(`changed: the person's own line says that the number was changed, and so does the panel, ${lang}`, async ({ page }) => {
    const changed = newNumber({ card_id: 'c2-p1', changed_at: '2026-11-12T08:00:00Z', number: '77', number_before: '66', bills: { count: 0, first: null, last: null } });
    const s = await open(page, { lang, people: FAMILY.map((p) => (p.id === 'c2-p1' ? { ...p, view: { ...p.view, new_number: changed } } : p)) });
    const row = await rowOf(page, 'c2-p1');
    await expect(row.locator('[data-number-changed]')).toHaveText(lang === 'he' ? 'המספר שונה ב־12.11.2026' : 'Number changed on 12.11.2026');
    expect(await row.locator('[data-number-changed]').evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'read to its end').toBe(true);
    await picture(page, `changed-row-${lang}`);
    const panel = await watch(page, 'c2-p1');
    await expect(panel.locator('[data-new-number="changed"]')).toContainText('12.11.2026');
    await expect(panel.locator('[data-new-number] button')).toHaveCount(0);
    await expect(panel).not.toContainText(/66|77/);
    expect(await whole(page)).toEqual([]);
    expect(s.calls).toEqual(['card', 'one c2-p1']);
    await picture(page, `changed-panel-${lang}`);
  });

  test(`nothing that the app shows is left out in silence: periods without a bill, thirteen months, a kind that nothing was read of, ${lang}`, async ({ page }) => {
    const base = FAMILY[0]!;
    const days = (m: string) => ({ kind: 'electricity' as const, places: [HOME], period: { start: `2026-${m}-01`, end: `2026-${m}-28` } });
    const year = usageOf('electricity', [402, 470, 390, 402, 560, 690, 720, 575, 405, 386, 390, 402, 386]);
    await open(page, { lang, people: [{ ...base, one: { ...base.one, bills: { ...base.one!.bills!, unbilled: ['03', '04', '05', '06'].map(days) }, usage: [year, usageOf('water', [null, null])] } }] });
    const he = lang === 'he';
    const panel = await watch(page, 'c2-p1');
    await expect(panel.locator('[data-unbilled]')).toHaveCount(2);
    await expect(panel.locator('[data-unbilled-more]')).toHaveText(he ? 'ועוד 2 תקופות בלי חשבון.' : 'And 2 more periods without a bill.');
    await expect(panel.locator('section.use [role="listitem"]')).toHaveCount(13);
    await expect(panel.locator('section.use [role="listitem"]').first()).toHaveAttribute('aria-label', he ? /^נובמבר 2025: 402/ : /^November 2025: 402/);
    expect(await whole(page)).toEqual([]);
    await panel.locator('section.use sw-segmented').getByText(he ? 'מים' : 'Water').click();
    await expect(panel.locator('[data-no-reading]')).toHaveText(he ? 'מים: באפליקציה כתוב "אין נתונים", כי אין קריאות.' : 'Water: the app says “No data”, because there are no readings.');
    await expect(panel.locator('section.use [role="listitem"]')).toHaveCount(0);
    expect(await whole(page)).toEqual([]);
    await picture(page, `not-left-out-${lang}`);
  });

  test(`one kind of bills and none of it: nobody is told that he has no bills, and what is not here is said, ${lang}`, async ({ page }) => {
    const only = { kinds: ['electricity' as const], without: ['water' as const] };
    const him = { ...FAMILY[0]!, view: { app: true, since: '2026-03-01', why: ['no_bills' as const] } };
    await open(page, { lang, over: { ...only, issued: 0 }, people: [{ ...him, one: { ...only, usage_kinds: [], bills: { since: '2026-03-01', until: null, items: [], latest: { electricity: null, water: null }, more: false, unbilled: [] }, usage: [] } }] });
    const he = lang === 'he';
    await expect((await rowOf(page, 'c2-p1')).locator('[data-sees]')).toHaveText(he ? 'אין עדיין חשבונות חשמל' : 'No electricity bills yet');
    const panel = await watch(page, 'c2-p1');
    await expect(panel.locator('.none')).toContainText(he ? 'אין חשבונות חשמל באפליקציה שלו.' : 'There are no electricity bills in this resident’s app.');
    await expect(panel.locator('[data-without]')).toContainText(he ? 'חשבונות המים וצריכת המים אינם פתוחים לך' : 'The water bills and the water consumption are not open to you');
    await expect(panel.locator('[data-without-use]')).toContainText(he ? 'צריכת החשמל אינה פתוחה לך' : 'The electricity consumption is not open to you');
    expect(await whole(page)).toEqual([]);
    await picture(page, `one-kind-none-${lang}`);
  });

  test(`one kind of bills: the line names it, and the panel says what is not here, ${lang}`, async ({ page }) => {
    const only = { kinds: ['electricity' as const], without: ['water' as const] };
    await open(page, { lang, over: only, people: FAMILY.map((p) => ({ ...p, one: { ...p.one, ...only, other_customer: true } })) });
    await expect((await rowOf(page, 'c2-p1')).locator('[data-sees]')).toHaveText(lang === 'he' ? 'רואה 3 חשבונות חשמל' : 'Sees 3 electricity bills');
    const panel = await watch(page, 'c2-p1');
    await expect(panel.locator('[data-without]')).toBeVisible();
    await expect(panel.locator('[data-other-customer]')).toBeVisible();
    if (lang === 'en') await expect(panel.locator('.gap').first()).not.toContainText(/[א-ת]/);
    expect(await whole(page)).toEqual([]);
    await picture(page, `one-kind-${lang}`);
  });
}

test('a customer who has a part in a building of somebody else: no view of the app, and the card is as it was', async ({ page }) => {
  await open(page, { over: { kinds: [], without: ['electricity', 'water'], issued: 0, people: [], elsewhere: true } });
  await expect(page.locator(`${PEOPLE} [role="listitem"]`).first()).toContainText('נועה ברקת');
  await expect(page.locator(`${PEOPLE} [data-sees]`)).toHaveCount(0);
});

test('nobody: a customer without people says so, and nothing is asked about one', async ({ page }) => {
  const s = await open(page, { people: [] });
  await expect(page.locator(`${PEOPLE} .none`)).toContainText('אין עדיין אנשי קשר.');
  expect(s.calls.filter((c) => c !== 'card')).toEqual([]);
  await picture(page, '0-people');
});

/** The longest that people really write: names of 60 letters, thirty bills of a tower, a unit with a name of its own. */
const LONG = 'אלכסנדרה-מרגריטה ויסנייבסקה-קובלצ׳יק (משמרת לילה, קומה 11 אגף צפוני)';
const WORST: readonly OneOfThem[] = [
  { id: 'w1', name: LONG, role: 'business', channel: 'app', marked: true, billsUntil: '2027-12-31', view: { app: true, since: '2019-07-15', bills: { count: 120, first: '2019-08-01', last: '2026-11-30' }, waiting: { count: 87, first: '2019-08-01', last: '2025-10-31' }, why: ['new_number'],
    new_number: newNumber({ card_id: 'w1', bills: { count: 87, first: '2019-08-01', last: '2025-10-31' }, may_confirm: false, why_not: 'wrote_the_number' }) },
    one: { bills: { since: '2019-07-15', until: null, more: true, latest: { electricity: 'q0', water: null },
      items: Array.from({ length: 60 }, (_, i) => appBill({ id: `q${i}`, month: `${2026 - Math.floor((i + 1) / 12)}-${String(12 - ((i + 1) % 12)).padStart(2, '0')}`, total: i ? '98412.40' : '1284310.55', kind: i % 2 ? 'water' : 'electricity', due_on: '2026-12-15',
        places: i % 3 ? [HOME] : [{ id: 'u9', name: nameOf('shop', 'פינתית בכניסה הצפונית, ליד המעליות'), kind: 'shop' }, HOME] })),
      unbilled: [{ kind: 'electricity', places: [HOME], period: { start: '2019-07-15', end: '2019-07-31' } }] },
      usage: [...Array.from({ length: 6 }, (_, i) => usageOf('electricity', [912280, 902410, 992590, null, 902210, 892050, 1012330, 1192780, 1293120, 1303240, 1152690, 982140], [{ id: `s${i}`, name: nameOf('shop', `${i + 1} פינתית בכניסה הצפונית`), kind: 'shop' }])), usageOf('water', [0, 0, 0])] } },
  { id: 'w2', name: 'ג׳ו', channel: 'none', view: { why: ['not_marked', 'no_number', 'no_bills'], with_mark: { count: 0, first: null, last: null } } },
  { id: 'w3', name: 'Bartholomew Fitzgerald-Montgomery III', channel: 'wa', marked: true, view: { why: ['no_app', 'no_days'] } },
];

for (const lang of ['he', 'en'] as const) {
  test(`the extreme ones are whole, ${lang}`, async ({ page }) => {
    await open(page, { people: WORST, lang });
    await expect(page.locator(`${PEOPLE} [data-sees]`).first()).toBeVisible();
    expect(await whole(page)).toEqual([]);
    await picture(page, `worst-row-${lang}`);
    for (const id of ['w1', 'w2', 'w3']) {
      const panel = await watch(page, id);
      if (id === 'w1') await expect(panel.locator('[data-bill]').first()).toContainText('1,284,310.55');
      const title = page.locator('sw-drawer[data-watched] #dh');
      if (id === 'w1') await expect(title).toHaveText(lang === 'he' ? /^מה אלכסנדרה-מרגריטה .*… רואה$/ : /^What אלכסנדרה-מרגריטה .*… sees$/);
      expect(await title.evaluate((e) => e.scrollWidth - e.clientWidth), `the title of ${id} is whole`).toBeLessThanOrEqual(1);
      await picture(page, `worst-${id}-${lang}`);
      expect(await whole(page), id).toEqual([]);
      if (lang === 'en') expect((await panel.locator('.note-box, h3, .since').allTextContents()).join(' ').replace(LONG, '')).not.toMatch(/[א-ת]{2}/);
      await page.keyboard.press('Escape');
      await expect(page.locator(PANEL)).toHaveCount(0);
    }
  });
}
