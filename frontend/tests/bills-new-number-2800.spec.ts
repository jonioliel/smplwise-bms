import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { CUSTOMERS } from '../src/customer-card/fixtures';
import { bills } from './customer-card-bills-mock';
import { residents } from './customer-card-residents-mock';
import { cardWire } from './customer-card-wire';
import { gotoApp } from './helpers/app-ready';
import { newNumber, SAID, serveNumber, watchOf, type NumberServer } from './helpers/new-number-data';
import { at } from './page-access-mock';

// RESIDENT-BILLS-PHONE-OK-2800, the office's side: after a phone number was replaced on a resident's card, the card and his customer's card say whether
// the bills of the days before are shown to the new number, and who may say that it is the same resident. The built app; invented data only.
// SW_BILLS_OUT=<folder> keeps a picture.
const BILLS = ['energy.view', 'energy.bills', 'water.view', 'water.bills'];
const KEEPER = { id: 'dana', name: 'דנה לוי', permissions: [...BILLS, 'energy.manage', 'tenants.view', 'tenants.manage'] };
const RESIDENT = '/tenants/residents?building=b1&unit=u412';
const row = 'new-number-bills [data-new-number]';
const dlg = '[data-confirm-dialog]';
const picture = async (page: Page, name: string) => {
  if (!process.env.SW_BILLS_OUT) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(process.env.SW_BILLS_OUT, `${name}-${test.info().project.name}.png`) });
};
/** The row is whole inside its card, and the page does not scroll sideways. */
const whole = async (page: Page, r: Locator) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  expect(await r.evaluate((el) => {
    const mine = el.getBoundingClientRect();
    let up: Element | null = (el.getRootNode() as ShadowRoot).host;
    while (up && !(up as HTMLElement).matches('.rcard, .panel, [data-part]')) up = up.parentElement ?? (up.getRootNode() as ShadowRoot).host ?? null;
    const card = up!.getBoundingClientRect();
    if (up!.matches('.rcard') && up!.scrollHeight > up!.clientHeight + 1) return `the card is cut by ${up!.scrollHeight - up!.clientHeight} px`;
    return mine.width > 0 && mine.left >= card.left - 1 && mine.right <= card.right + 1 && mine.bottom <= card.bottom + 1 && [...el.querySelectorAll<HTMLElement>('.v, button')].every((x) => x.scrollWidth <= x.clientWidth + 1);
  }), 'nothing of the row is cut').toBe(true);
};
/** The invented server of the residents first: what is registered later answers first. `set`: before the screen opens, for a card in the
 *  watch week of its new number. */
async function openResident(page: Page, number: Parameters<typeof serveNumber>[1] = {}, more = BILLS, lang: 'he' | 'en' = 'he', scheme: 'light' | 'dark' = 'light', set?: (s: NumberServer) => void) {
  let s: NumberServer | undefined;
  await residents(page, true, lang, more, undefined, () => (s ? { revision: s.now.revision, ...(set ? { number_watch: watchOf(s.now) } : {}) } : {}));
  s = await serveNumber(page, number);
  set?.(s);
  await gotoApp(page, at(RESIDENT, scheme));
  const card = page.locator('tenants-resident-card [data-tenants-card]');
  await page.locator('tenants-residents').first().waitFor();
  if (!(await card.count())) await page.locator('[data-person]').first().click();
  await expect(card).toBeVisible({ timeout: 20_000 });
  return s;
}

test('resident: the bills wait for the word, it is given after a question that names what it opens, and it may be taken back', async ({ page }) => {
  const s = await openResident(page);
  const r = page.locator(row);
  await expect(r).toContainText('2 חשבונות מחכים לאישור שזה אותו דייר');
  await whole(page, r);
  await picture(page, 'resident-waiting');
  await r.locator('[data-number-confirm]').click();
  await expect(page.locator(dlg)).toContainText('זה אותו דייר?');
  await expect(page.locator(dlg)).toContainText('מ־01.10.2026 עד 30.11.2026');
  await expect(page.locator(dlg)).toContainText('אם המספר עבר לאדם אחר, אין לאשר');
  await picture(page, 'resident-question');
  await page.keyboard.press('Enter');
  await expect(page.locator(dlg), 'a key pressed by mistake gives no word').toHaveCount(0);
  expect(s.calls.filter((c) => !c.startsWith('read'))).toEqual([]);

  await r.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(r).toContainText('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  await expect(r).toContainText('מנהל לדוגמה');
  await expect(r.locator('[data-number-withdraw]'), 'the keyboard stays at the row').toBeFocused();
  await whole(page, r);
  await picture(page, 'resident-confirmed');
  await r.locator('[data-number-withdraw]').click();
  await expect(page.locator(dlg)).toContainText('ייסגרו למספר החדש');
  await page.locator('[data-confirm-ok]').click();
  await expect(r).toContainText('2 חשבונות סגורים, האישור הוסר');
  expect(s.calls.filter((c) => !c.startsWith('read')).map((c) => c.replace(/u412-0/, 'card')), 'the second write has the revision of the first answer').toEqual(['confirm card {"revision":7}', 'withdraw card {"revision":8}']);
});

for (const [why, said] of [['wrote_the_number', 'המספר נכתב על ידך, ולכן מנהל אחר מאשר.'], ['writer_unknown', 'לא ידוע מי כתב את המספר, ולכן אי אפשר לאשר.']] as const) {
  test(`resident: who may not give the word reads why, and has no button, ${why}`, async ({ page }) => {
    await openResident(page, { may_confirm: false, why_not: why });
    await expect(page.locator(row)).toContainText(said);
    await expect(page.locator(`${row} button`)).toHaveCount(0);
    await whole(page, page.locator(row));
    await picture(page, `resident-${why}`);
  });
}

test('resident: a card that changed in the meantime is read again, and the refusal is said', async ({ page }) => {
  const s = await openResident(page);
  s.refuse = { status: 409, code: 'tenants_card_moved', user_message: 'הכרטיס השתנה בינתיים.' };
  await expect(page.locator(row)).toContainText('מחכים לאישור');
  s.now = { ...s.now, revision: 9 };
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator('new-number-bills [role="alert"]')).toHaveText('הכרטיס השתנה בינתיים.');
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator(row)).toContainText('אושר שזה אותו דייר');
  expect(s.calls.at(-1), 'with the revision that was read again').toMatch(/^confirm \S+ \{"revision":9\}$/);
});

test('resident: no number was replaced, he may not see it, or residents get no bills here: the card is as it was', async ({ page }) => {
  const s = await openResident(page, { state: 'none' });
  await expect.poll(() => s.calls.length).toBeGreaterThan(0);
  await expect(page.locator(row)).toHaveCount(0);
  s.refuse = { status: 404, code: 'not_found', user_message: 'לא נמצא' };
  const before = s.calls.length;
  await page.reload();
  await expect.poll(() => s.calls.length).toBeGreaterThan(before);
  await expect(page.locator('tenants-resident-card')).toHaveCount(1);
  await expect(page.locator(row)).toHaveCount(0);
  s.refuse = { status: 500, code: 'internal', user_message: 'תקלה' };
  await page.reload();
  await expect(page.locator(row), 'a reading that failed says so').toContainText('המצב לא נטען');
  delete s.refuse;
  s.now = { ...s.now, state: 'waiting' };
  await page.locator(`${row} button`).click();
  await expect(page.locator(row)).toContainText('מחכים לאישור');
});

test('resident: who does not keep the bills does not ask at all', async ({ page }) => {
  const s = await openResident(page, {}, []);
  await expect(page.locator(row)).toHaveCount(0);
  expect(s.calls).toEqual([]);
});

const WATCH = 'tenants-resident-card [data-watch-row]';
const OLD_WORD = 'tenants-resident-card [data-same-person]';
const watched = (page: Page, set: (s: NumberServer) => void = () => {}, number: Parameters<typeof serveNumber>[1] = {}, more = BILLS) => openResident(page, number, more, 'he', 'light', set);
const readAgain = (page: Page) => page.locator('tenants-resident-card').evaluate((el) => el.dispatchEvent(new CustomEvent('card-changed', { bubbles: true, composed: true })));
/** One word on the card at most: the row of the watch week has no second one. */
const oneWord = async (page: Page, inRow: number) => {
  await expect(page.locator(WATCH)).toBeVisible();
  await expect(page.locator(OLD_WORD), 'no word without the question').toHaveCount(0);
  await expect(page.locator('[data-number-confirm]')).toHaveCount(inRow);
};

test('resident, in the watch week: another screen said it first, and both rows of the card say so', async ({ page }) => {
  const s = await watched(page);
  await expect(page.locator(row)).toContainText('מחכים לאישור');
  await oneWord(page, 1);
  s.now = { ...s.now, ...SAID, revision: 8 };
  s.refuse = { status: 409, code: 'tenants_card_moved', user_message: 'הכרטיס השתנה בינתיים.' };
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator(row)).toContainText('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  await expect(page.locator(WATCH)).toContainText('אושר שזה אותו דייר');
  await oneWord(page, 0);
  const reads = s.calls.length;
  await page.waitForTimeout(700);
  expect(s.calls.length, 'and it reads no more').toBe(reads);
});

test('resident, in the watch week: a slow reading offers no other word, and what it answers late does not cover a newer answer', async ({ page }) => {
  let first = () => {};
  const s = await watched(page, (it) => { it.hold = new Promise<void>((ok) => { first = ok; }); });
  await expect.poll(() => s.calls.length).toBeGreaterThan(0);
  await oneWord(page, 0);
  delete s.hold;
  s.now = { ...s.now, ...SAID, revision: 8 };
  await readAgain(page);
  await expect(page.locator(WATCH)).toContainText('אושר שזה אותו דייר');
  first();
  await expect(page.locator(row), 'the first reading was asked before the word').toContainText('אושר שזה אותו דייר');
  await page.waitForTimeout(500);
  await expect(page.locator(row)).toContainText('אושר שזה אותו דייר');
  await oneWord(page, 0);
});

test('resident, in the watch week: a reading that failed offers no other word, and is read again', async ({ page }) => {
  const s = await watched(page, (it) => { it.refuse = { status: 500, code: 'internal', user_message: 'תקלה' }; });
  await expect(page.locator(row)).toContainText('המצב לא נטען');
  await oneWord(page, 0);
  await picture(page, 'resident-watch-failed');
  delete s.refuse;
  await page.locator(`${row} button`).click();
  await expect(page.locator(row)).toContainText('מחכים לאישור');
  await oneWord(page, 1);
});

test('resident, in the watch week: the word was written and its answer was lost, so the card is read again', async ({ page }) => {
  const s = await watched(page);
  s.lost = true;
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator(row)).toContainText('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  await expect(page.locator(WATCH)).toContainText('אושר שזה אותו דייר');
  await oneWord(page, 0);
  expect(s.calls.filter((c) => c.startsWith('confirm'))).toHaveLength(1);
});

test('resident, in the watch week: who keeps the bills of electricity only reads who confirms, and has no word', async ({ page }) => {
  await watched(page, undefined, { may_confirm: false }, ['energy.view', 'energy.bills']);
  await expect(page.locator(row)).toContainText('רק מי שאחראי על כל החשבונות, חשמל ומים, מאשר.');
  await oneWord(page, 0);
  await whole(page, page.locator(row));
  await picture(page, 'resident-one-kind');
});

const NO = { may_confirm: false };
const STATES: Record<string, Partial<ReturnType<typeof newNumber>>> = {
  waiting: {}, opens: { rule: 'after_week', opens_on: '2026-12-08T08:00:00Z' }, withdrawn: { state: 'withdrawn', said_by: 'מנהל לדוגמה' }, restored: { state: 'withdrawn' }, confirmed: SAID, open: { state: 'open', rule: 'after_week' },
  mine: { ...NO, why_not: 'wrote_the_number' }, unknown: { ...NO, why_not: 'writer_unknown' }, 'one kind': NO, 'one kind, withdrawn': { ...NO, state: 'withdrawn', said_by: 'מנהל לדוגמה' },
  unmarked: { receives_bills: false }, 'unmarked, withdrawn': { receives_bills: false, state: 'withdrawn', said_by: 'מנהל לדוגמה' }, 'unmarked, confirmed': { ...SAID, receives_bills: false },
};
for (const lang of ['he', 'en'] as const) {
  test(`resident: the card is whole in every state of the row, in the watch week and after it, ${lang}`, async ({ page }) => {
    const cut: string[] = [];
    for (const week of [true, false]) {
      const s = await openResident(page, {}, BILLS, lang, 'light', week ? () => {} : undefined);
      await expect(page.locator(row)).toBeVisible();
      let count = 10;
      for (const [name, over] of Object.entries(STATES)) {
        s.now = newNumber({ ...over, revision: 100 + ++count, bills: { count, first: '2026-10-01', last: '2026-11-30' } });
        await readAgain(page);
        await expect(page.locator(row), name).toContainText(String(count));
        const left = await page.locator('tenants-resident-card').evaluate((el) => {
          const card = el.shadowRoot!.querySelector('.rcard')!, date = el.shadowRoot!.querySelector('[data-watch-row] .v');
          return `${card.scrollHeight - card.clientHeight} px of the card, ${date ? date.scrollWidth - date.clientWidth : 0} px of the date`;
        });
        if (left !== '0 px of the card, 0 px of the date') cut.push(`${week ? 'in the week' : 'after it'}, ${name}: ${left}`);
        if (week && ['waiting', 'unmarked, withdrawn'].includes(name)) await picture(page, `resident-week-${name.replace(/\W+/g, '-')}-${lang}`);
      }
    }
    expect(cut).toEqual([]);
  });
}

test('resident, in the watch week: who keeps no bills has the word of the week as before', async ({ page }) => {
  const s = await watched(page, undefined, {}, []);
  await page.locator(OLD_WORD).click();
  await expect(page.locator(WATCH)).toContainText('אושר שזה אותו דייר');
  expect(s.calls).toEqual(['same-person']);
});

/** CUSTOMER-CARD-RESIDENT-VIEW-2810: the customer's card asks about all his people at once; the answer about each number is the server's own of now. */
async function serveCard(page: Page, s: NumberServer, asked: string[]) {
  const none = { count: 0, first: null, last: null };
  await page.route('**/api/v1/customers/*/resident-view', (route) => {
    asked.push(new URL(route.request().url()).pathname);
    const people = ['c1-p1', 'c1-p2'].map((card_id) => ({ card_id, app: true, starts_on: null, since: null, until: null, bills: none, with_mark: null, waiting: none, opens_on: null, why: [], new_number: card_id === 'c1-p1' ? { ...s.now, card_id } : null }));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ customer_id: 'c1', kinds: ['electricity', 'water'], app_on: true, issued: 2, people, elsewhere: false, hidden: [] }) });
  });
}

/** One more request to the same server: whatever the drawn card asked was counted before its answer. */
const answered = (page: Page) => page.evaluate(() => fetch('/api/v1/customers/c1').then((r) => r.text()));

test('customer: who has the card without the residents\' page does not ask', async ({ page }) => {
  await bills(page, 'he', true, { ...KEEPER, page_access: { open: ['#/infra/electricity/customers', '#/infra/electricity/bills'], home: '', recordings: false, views: null, sources_limited: false } });
  const s = await serveNumber(page);
  const asked: string[] = [];
  await serveCard(page, s, asked);
  await gotoApp(page, at('/infra/electricity/customers/e-c1'));
  await expect(page.locator('customer-card-view [data-customer], customer-card-view [data-part]').first()).toBeVisible({ timeout: 20_000 });
  await answered(page);
  await expect(page.locator(row)).toHaveCount(0);
  expect([...s.calls, ...asked]).toEqual([]);
});

test('customer: nobody of his receives bills, so nothing is asked about new numbers', async ({ page }) => {
  await bills(page);
  const s = await serveNumber(page);
  const asked: string[] = [];
  await serveCard(page, s, asked);
  const card = cardWire(CUSTOMERS.find((c) => c.id === 'c1')!);
  await page.route(/\/api\/v1\/customers\/c1(\?|$)/, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...card, contacts: card.contacts.map((p) => ({ ...p, sees_bills: false })) }) }));
  await gotoApp(page, at('/infra/electricity/customers/e-c1'));
  await expect(page.locator('customer-card-view [data-customer], customer-card-view [data-part]').first()).toBeVisible({ timeout: 20_000 });
  await answered(page);
  await expect(page.locator(row)).toHaveCount(0);
  expect([...s.calls, ...asked]).toEqual([]);
});

test('customer: the same row stands over his people, with the name of whose number it is; one request for all of them', async ({ page }) => {
  await bills(page);
  const s = await serveNumber(page);
  const asked: string[] = [];
  await serveCard(page, s, asked);
  await gotoApp(page, at('/infra/electricity/customers/e-c1'));
  const card = page.locator('customer-card-view');
  await expect(card.locator('[data-customer], [data-part]').first()).toBeVisible({ timeout: 20_000 });
  if (test.info().project.name === 'mobile') await card.locator('[data-open="people"]').click();
  const r = card.locator('[data-new-number]').first();
  await expect(r).toContainText('2 חשבונות מחכים לאישור שזה אותו דייר');
  await whole(page, r);
  await picture(page, 'customer-waiting');
  await r.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(r).toContainText('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  await picture(page, 'customer-confirmed');
  expect(s.calls.map((c) => c.split(' ')[0]), 'the word, and no reading of one person').toEqual(['confirm']);
  await expect.poll(() => asked.length, 'the card, and once more after the word').toBe(2);
});

test('customer: a word that was refused, because the card changed in the meantime, reads the whole card again', async ({ page }) => {
  await bills(page);
  const s = await serveNumber(page);
  const asked: string[] = [];
  await serveCard(page, s, asked);
  await gotoApp(page, at('/infra/electricity/customers/e-c1'));
  const card = page.locator('customer-card-view');
  await expect(card.locator('[data-customer], [data-part]').first()).toBeVisible({ timeout: 20_000 });
  if (test.info().project.name === 'mobile') await card.locator('[data-open="people"]').click();
  const r = card.locator('[data-new-number]').first();
  await expect(r).toContainText('מחכים לאישור');
  s.now = { ...s.now, ...SAID, revision: 9 };
  s.refuse = { status: 409, code: 'tenants_card_moved', user_message: 'הכרטיס השתנה בינתיים.' };
  await r.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(r).toContainText('אושר שזה אותו דייר');
  await expect.poll(() => asked.length).toBe(2);
});

test('in English, on a dark screen: the row and the question', async ({ page }) => {
  await openResident(page, { changed_by: 'Example Manager' }, BILLS, 'en', 'dark');
  const r = page.locator(row);
  await expect(r).toContainText('2 earlier bills wait for confirmation');
  await picture(page, 'resident-en');
  await whole(page, r);
  await r.locator('[data-number-confirm]').click();
  await expect(page.locator(dlg)).toContainText('Is it the same resident?');
  await expect(page.locator(dlg)).not.toContainText(/[א-ת]/);
  await picture(page, 'resident-question-en');
  await page.locator('[data-confirm-ok]').click();
  await expect(r).toContainText('Confirmed, 2 earlier bills are open');
  await whole(page, r);
});

