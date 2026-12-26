import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { CUSTOMERS } from '../src/customer-card/fixtures';
import { bills } from './customer-card-bills-mock';
import { residents } from './customer-card-residents-mock';
import { cardWire } from './customer-card-wire';
import { appReady, gotoApp } from './helpers/app-ready';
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
/** What is cut on the card, read in every frame until six frames in a row say the same: the row grows first, and the card fits its lines a frame later.
 *  A card that does not come to rest in two seconds says so. `first` is what the first frame said. */
const atRest = (page: Page) => page.locator('tenants-resident-card').evaluate(async (el) => {
  const look = () => {
    const card = el.shadowRoot!.querySelector('.rcard')!, date = el.shadowRoot!.querySelector('[data-watch-row] .v');
    return `${card.scrollHeight - card.clientHeight} px of the card, ${date ? date.scrollWidth - date.clientWidth : 0} px of the date`;
  };
  const place = () => `${look()} ${el.getBoundingClientRect().height}`;
  const first = look();
  let last = place(), same = 0;
  for (const t0 = performance.now(); same < 6 && performance.now() - t0 < 2000;) {
    await new Promise((ok) => requestAnimationFrame(ok));
    const now = place();
    same = now === last ? same + 1 : 0;
    last = now;
  }
  return { first, left: same < 6 ? `not at rest, ${last}` : look() };
});

/** The row is whole inside its card, and the page does not scroll sideways. */
const whole = async (page: Page, r: Locator) => {
  if (await page.locator('tenants-resident-card').count()) expect((await atRest(page)).left).not.toContain('not at rest');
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
  await residents(page, true, lang, more, undefined, () => (s ? { revision: s.now.revision, ...(set ? { number_watch: watchOf(s.now, s.closed) } : {}) } : {}));
  s = await serveNumber(page, number);
  set?.(s);
  await gotoApp(page, at(RESIDENT, scheme));
  // the screen opens the first resident of the unit by itself: a press on his name here would read the card once more, under the test. The card of the
  // first unit of the building can stand for a moment before the one of the address.
  const card = page.locator('tenants-resident-card [data-tenants-card="u412-0"]');
  await page.locator('tenants-residents').first().waitFor();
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
  expect(s.calls.filter((c) => c.startsWith('confirm')).at(-1), 'with the revision that was read again').toMatch(/^confirm \S+ \{"revision":9\}$/);
});

test('resident: no number was replaced, he may not see it, or residents get no bills here: the card is as it was', async ({ page }) => {
  const s = await openResident(page, { state: 'none' });
  const reads = () => s.calls.filter((c) => c === 'read u412-0').length; // of this resident: a read of another one is no answer
  /** As `openResident` waits: the start of the application, and the card of the address, are not in the time of the row. */
  const again = async () => {
    await page.reload();
    await appReady(page);
    await expect(page.locator('tenants-resident-card [data-tenants-card="u412-0"]')).toBeVisible({ timeout: 20_000 });
  };
  await expect.poll(reads).toBeGreaterThan(0);
  await expect(page.locator(row)).toHaveCount(0);
  s.refuse = { status: 404, code: 'not_found', user_message: 'לא נמצא' };
  const before = reads();
  await again();
  await expect.poll(reads).toBeGreaterThan(before);
  await expect(page.locator('tenants-resident-card')).toHaveCount(1);
  await expect(page.locator(row)).toHaveCount(0);
  s.refuse = { status: 500, code: 'internal', user_message: 'תקלה' };
  await again();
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
        const { left } = await atRest(page);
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

// ---------------------------------------------------------------- RESIDENT-BILLS-PHONE-OK-REST-2810

const pressed = (page: Page, sel: string) => page.locator(sel).evaluate((el) => { (el as HTMLElement).click(); (el as HTMLElement).click(); });

test('rest: two presses at once ask one question', async ({ page }) => {
  await openResident(page);
  await expect(page.locator('[data-number-confirm]')).toBeVisible();
  await pressed(page, '[data-number-confirm]');
  await expect(page.locator(dlg)).toHaveCount(1);
  await page.waitForTimeout(300);
  await expect(page.locator(dlg)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator(dlg), 'and nothing waits behind it').toHaveCount(0);
  await page.locator('[data-number-confirm]').click();
  await expect(page.locator(dlg), 'after it was closed the button asks again').toHaveCount(1);
});

test('rest: the word was written and its answer was lost: the row says so, and no error stays under it', async ({ page }) => {
  const s = await openResident(page);
  s.lost = true;
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator(row)).toContainText('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  await expect(page.locator('new-number-bills [role="alert"]')).toHaveCount(0);
  await expect(page.locator('[data-number-withdraw]')).toBeFocused();
  s.refuse = { status: 409, code: 'tenants_card_moved', user_message: 'הכרטיס השתנה בינתיים.' };
  await page.locator('[data-number-withdraw]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect(page.locator('new-number-bills [role="alert"]'), 'what was asked for is not there: it is said').toHaveText('הכרטיס השתנה בינתיים.');
});

test('rest: the row says that it was confirmed only when the card was read after it', async ({ page }) => {
  const s = await openResident(page);
  await expect(page.locator('[data-number-confirm]'), 'the first reading is answered: only the one after the word is held').toBeVisible();
  let go = () => {};
  s.hold = new Promise<void>((ok) => { go = ok; });
  const reads = s.calls.filter((c) => c.startsWith('read')).length;
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect.poll(() => s.calls.filter((c) => c.startsWith('read')).length).toBeGreaterThan(reads);
  await expect(page.locator(row), 'written, and not read yet').toContainText('2 חשבונות מחכים לאישור שזה אותו דייר');
  await expect(page.locator('[data-number-confirm]'), 'and it cannot be sent again').toBeDisabled();
  go();
  await expect(page.locator(row)).toContainText('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  await expect(page.locator('[data-number-withdraw]')).toBeFocused();
});

test('rest: it was written and the reading after it failed: the row does not say that it was confirmed', async ({ page }) => {
  const s = await openResident(page);
  let go = () => {};
  s.slowWrite = new Promise<void>((ok) => { go = ok; });
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect.poll(() => s.calls.some((c) => c.startsWith('confirm'))).toBe(true);
  s.refuse = { status: 500, code: 'internal', user_message: 'תקלה' };
  go();
  await expect(page.locator(row)).toContainText('המצב לא נטען');
  delete s.refuse;
  await page.locator(`${row} button`).click();
  await expect(page.locator(row)).toContainText('אושר שזה אותו דייר, 2 חשבונות פתוחים');
  expect(s.calls.filter((c) => c.startsWith('confirm')), 'reading again sends nothing again').toHaveLength(1);
});

test('rest: after a reading that failed, "try again" keeps the row and the place of the keyboard', async ({ page }) => {
  const s = await openResident(page, {}, BILLS, 'he', 'light', (it) => { it.refuse = { status: 500, code: 'internal', user_message: 'תקלה' }; });
  const again = page.locator(`${row} button`);
  await expect(page.locator(row)).toContainText('המצב לא נטען');
  let go = () => {};
  s.hold = new Promise<void>((ok) => { go = ok; });
  delete s.refuse;
  await again.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await expect(again, 'while it reads').toBeFocused();
  go();
  await expect(page.locator('[data-number-confirm]')).toBeFocused();
});

/** The panel at a height that is set here: one in which the card is whole, and one in which it is in pages and the row of `again` is not on the first. */
async function heights(page: Page, again: Locator) {
  const pager = page.locator('tenants-resident-card [data-card-pager]');
  const set = (px: number) => page.locator('tenants-residents').first().evaluate((el, h) => { (el as HTMLElement).style.flex = 'none'; (el as HTMLElement).style.blockSize = `${h}px`; }, px);
  const whole = 960;
  await set(whole);
  await atRest(page);
  await expect(pager, 'whole').toHaveCount(0);
  let low = 0;
  for (let h = 700; h >= 300 && !low; h -= 20) {
    await set(h);
    await atRest(page);
    if ((await pager.count()) && !(await again.isVisible())) low = h;
  }
  expect(low, 'a height in which the row is not on the first page').toBeGreaterThan(0);
  await set(whole);
  await atRest(page);
  return { set, whole, low, pager };
}

// RETRY-KEEPS-FOCUS-2820: the figures of the customer come while the keyboard is on "try again", and the card has no room for a moment and shows its lines
// in pages. The row of the button is on another page than the first, and a button that is not drawn loses the keyboard. The line of the customer itself no
// longer does it (UNIT-STRIP-ONE-FRAME-2820: it is measured before it is painted), so the height is made low here and high again while the row reads. The
// card being in pages on the way is checked, so a pass says something.
test('rest: "try again" keeps the keyboard when the card is in pages for a moment', async ({ page }) => {
  test.skip(test.info().project.name !== 'tablet', 'one size is enough: the height is set by the test');
  let free = () => {};
  const held = new Promise<void>((ok) => { free = ok; });
  const s = await openResident(page, {}, BILLS, 'he', 'light', (it) => {
    it.refuse = { status: 500, code: 'internal', user_message: 'תקלה' };
    void page.route('**/api/v1/customers/units/**', async (r) => { await held; await r.fallback(); }); // after the invented server, so it is asked first
  });
  const again = page.locator(`${row} button`);
  await expect(page.locator(row)).toContainText('המצב לא נטען');
  expect((await atRest(page)).left).not.toContain('not at rest');
  const { set, whole, low } = await heights(page, again);
  let go = () => {};
  s.hold = new Promise<void>((ok) => { go = ok; });
  delete s.refuse;
  await again.focus();
  await page.keyboard.press('Enter');
  await expect(again, 'before the figures come').toBeFocused();
  // from here every drawing is looked at: whether the card is in pages, and who has the keyboard
  const card = page.locator('tenants-resident-card');
  await card.evaluate((el) => { (el as HTMLElement & { seen?: Promise<unknown> }).seen = (async () => {
    const root = el.shadowRoot!;
    const button = root.querySelector('new-number-bills')!.shadowRoot!;
    let pages = false, lost = 0;
    const paged = new MutationObserver(() => { pages ||= !!root.querySelector('[data-card-pager]'); });
    paged.observe(root, { childList: true, subtree: true });
    for (let still = 0, t0 = performance.now(); performance.now() - t0 < 10_000 && still < 60;) {
      await new Promise((ok) => requestAnimationFrame(ok));
      if (!button.activeElement) lost++;
      still = pages && !root.querySelector('[data-card-pager]') ? still + 1 : 0; // one page again, for a second
    }
    paged.disconnect();
    return { pages, lost };
  })(); });
  free();
  await set(low);
  await atRest(page);
  await set(whole);
  expect(await card.evaluate((el) => (el as HTMLElement & { seen?: Promise<unknown> }).seen)).toEqual({ pages: true, lost: 0 });
  await expect(again, 'while it reads').toBeFocused();
  go();
  await expect(page.locator('[data-number-confirm]')).toBeFocused();
});

test('rest: a card that goes into pages opens the page of the keyboard, and the page of before when it is whole again', async ({ page }) => {
  test.skip(test.info().project.name !== 'tablet', 'one size is enough: the height is set by the test');
  await openResident(page, {}, BILLS, 'he', 'light', (it) => { it.refuse = { status: 500, code: 'internal', user_message: 'תקלה' }; });
  const again = page.locator(`${row} button`);
  await expect(page.locator(row)).toContainText('המצב לא נטען');
  const { set: height, whole, low, pager } = await heights(page, again);
  await again.focus();
  await height(low);
  await atRest(page);
  await expect(pager).toHaveCount(1);
  await expect(again, 'its page is open').toBeVisible();
  await expect(again).toBeFocused();

  await again.blur();
  await height(whole);
  await atRest(page);
  await expect(pager).toHaveCount(0);
  await height(low);
  await atRest(page);
  await expect(pager).toHaveCount(1);
  await expect(again, 'the page that was open before, not the one that was opened for the keyboard').toBeHidden();
});

test('rest: an answer of a write that comes after a newer reading does not cover it', async ({ page }) => {
  const s = await watched(page);
  let go = () => {};
  s.slowWrite = new Promise<void>((ok) => { go = ok; });
  await page.locator('[data-number-confirm]').click();
  await page.locator('[data-confirm-ok]').click();
  await expect.poll(() => s.calls.some((c) => c.startsWith('confirm'))).toBe(true);
  // another screen took it back before the answer came
  s.now = { ...s.now, state: 'withdrawn', said_at: null, said_by: 'מנהלת אחרת', may_confirm: true, may_withdraw: false, revision: 9 };
  await readAgain(page);
  await expect(page.locator(row)).toContainText('2 חשבונות סגורים, האישור הוסר');
  go();
  await page.waitForTimeout(600);
  await expect(page.locator(row), 'the write was of revision 8, the reading of 9').toContainText('2 חשבונות סגורים, האישור הוסר');
});

test('rest, in the watch week: a refusal on the row of the week reads the card again', async ({ page }) => {
  const s = await watched(page, undefined, {}, []);
  s.refuse = { status: 409, code: 'tenants_card_moved', user_message: 'הכרטיס השתנה בינתיים.' };
  s.now = { ...s.now, revision: 9 };
  await page.locator(OLD_WORD).click();
  await expect(page.locator('tenants-resident-card [role="alert"]')).toHaveText('הכרטיס השתנה בינתיים.');
  // the refusal is said first, and the card is read after it
  await expect.poll(() => page.locator('tenants-resident-card').evaluate((el) => (el as HTMLElement & { card: { revision: number } }).card.revision)).toBe(9);
  const sent = page.waitForRequest('**/same-person');
  await page.locator(OLD_WORD).click();
  expect((await sent).postDataJSON(), 'with the revision that was read again').toMatchObject({ revision: 9 });
  await expect(page.locator(WATCH)).toContainText('אושר שזה אותו דייר');
  await expect(page.locator('tenants-resident-card [role="alert"]')).toHaveCount(0);
});

test('rest, in the watch week: somebody else said it first, and the row of the week says it without an error', async ({ page }) => {
  const s = await watched(page, undefined, {}, []);
  s.refuse = { status: 409, code: 'tenants_card_moved', user_message: 'הכרטיס השתנה בינתיים.' };
  s.now = { ...s.now, ...SAID, revision: 9 };
  await page.locator(OLD_WORD).click();
  await expect(page.locator(WATCH)).toContainText('אושר שזה אותו דייר');
  await expect(page.locator('tenants-resident-card [role="alert"]')).toHaveCount(0);
});

test('rest, in the watch week: who may not open what was closed reads who confirms, and has no button', async ({ page }) => {
  await openResident(page, { state: 'withdrawn', said_by: 'מנהלת אחרת' }, [], 'he', 'light', (s) => { s.closed = true; });
  await expect(page.locator(WATCH)).toContainText('הנהלת החשבונות מאשרת');
  await expect(page.locator(OLD_WORD)).toHaveCount(0);
  await whole(page, page.locator(WATCH));
  await picture(page, 'resident-watch-closed');
});

test('rest, on the customer\'s card: a person whose residents he only reads is not asked about', async ({ page }) => {
  await bills(page);
  const card = cardWire(CUSTOMERS.find((c) => c.id === 'c1')!);
  await page.route(/\/api\/v1\/customers\/c1$/, (route) => route.fulfill({ json: { ...card, contacts: card.contacts.map((p) => ({ ...p, read_only: true })) } }));
  const s = await serveNumber(page);
  await gotoApp(page, at('/infra/electricity/customers/e-c1'));
  await expect(page.locator('customer-card-view [data-customer], customer-card-view [data-part]').first()).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(600);
  await expect(page.locator(row)).toHaveCount(0);
  expect(s.calls).toEqual([]);
});

test('customer: who has the card without the residents\' page does not ask', async ({ page }) => {
  await bills(page, 'he', true, { ...KEEPER, page_access: { open: ['#/infra/electricity/customers', '#/infra/electricity/bills'], home: '', recordings: false, views: null, sources_limited: false } });
  const s = await serveNumber(page);
  await gotoApp(page, at('/infra/electricity/customers/e-c1'));
  await expect(page.locator('customer-card-view [data-customer], customer-card-view [data-part]').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(row)).toHaveCount(0);
  expect(s.calls).toEqual([]);
});

test('customer: the same row stands over his people, with the name of whose number it is', async ({ page }) => {
  await bills(page);
  const s = await serveNumber(page);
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
  expect(s.calls.filter((c) => c.startsWith('confirm'))).toHaveLength(1);
});

// CUSTOMER-NUMBER-CHANGED-2810 (the owner, 24.12): no bill is of the days before the number, and the card still says that it was changed and when
const NO_BILLS = { bills: { count: 0, first: null, last: null }, number: '77', number_before: '66', changed_at: '2026-11-12T08:00:00Z' };
const cardWhole = (page: Page) => page.locator('tenants-resident-card').evaluate((el) => { const c = el.shadowRoot!.querySelector('.rcard')!; return c.scrollHeight - c.clientHeight; });
for (const lang of ['he', 'en'] as const) {
  const says = { he: ['המספר שונה', 'המספר שונה ב־12.11.2026'], en: ['Number changed', 'Number changed on 12.11.2026'] }[lang];
  test(`changed: the resident's card says that the number was changed and when, without the number, ${lang}`, async ({ page }) => {
    await openResident(page, NO_BILLS, BILLS, lang);
    const r = page.locator(row);
    await expect(r).toHaveAttribute('data-new-number', 'changed');
    await expect(r).toContainText(says[0]);
    await expect(r).toContainText('12.11.2026');
    await expect(r).not.toContainText(/66|77/);
    await expect(r.locator('button')).toHaveCount(0);
    await expect(r.locator('.k'), 'its name is read on a small screen too').toBeVisible();
    await whole(page, r);
    expect(await cardWhole(page)).toBe(0);
    await picture(page, `changed-resident-${lang}`);
  });

  test(`changed: in the watch week the row of the week says the date, and keeps its word, ${lang}`, async ({ page }) => {
    await openResident(page, NO_BILLS, BILLS, lang, 'light', () => {});
    await expect(page.locator(WATCH)).toContainText(lang === 'he' ? 'המספר שונה ב־12.11.2026' : 'Number changed on 12.11.2026');
    await expect(page.locator(OLD_WORD)).toBeVisible();
    await expect(page.locator(row), 'it is said once').toHaveCount(0);
    await expect(page.locator(WATCH)).toContainText('30.12.2026');
    expect(await page.locator(`${WATCH} .v`).evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1), 'until when, to its end').toBe(true);
    expect(await cardWhole(page)).toBe(0);
    await picture(page, `changed-week-${lang}`);
  });

  test(`changed: the customer's card says it in the person's own line, ${lang}`, async ({ page }) => {
    await bills(page, lang);
    await serveNumber(page, NO_BILLS);
    await gotoApp(page, at('/infra/electricity/customers/e-c1'));
    const card = page.locator('customer-card-view');
    await expect(card.locator('[data-customer], [data-part]').first()).toBeVisible({ timeout: 20_000 });
    if (test.info().project.name === 'mobile') await card.locator('[data-open="people"]').click();
    const r = card.locator('.well', { has: page.locator('[data-number-changed]') }).first();
    await expect(r).toContainText('ענבר גל');
    await expect(r.locator('small')).toContainText(says[1]);
    await expect(r.locator('[data-number-changed]')).not.toContainText(/66|77/);
    await expect(card.locator('[data-new-number]'), 'it takes no row of its own from the list').toHaveCount(0);
    expect(await r.evaluate((el) => [el, ...el.querySelectorAll('small')].every((x) => x.scrollWidth <= x.clientWidth + 1 && x.scrollHeight <= x.clientHeight + 1)), 'read to its end').toBe(true);
    await picture(page, `changed-customer-${lang}`);
  });
}

for (const lang of ['he', 'en'] as const) {
  test(`changed: pictures of a build without it, for the comparison only, ${lang}`, async ({ page, context }) => {
    test.skip(!process.env.SW_NUMBER_TODAY, 'SW_NUMBER_TODAY=1, on the build of before');
    await openResident(page, NO_BILLS, BILLS, lang);
    await picture(page, `changed-resident-${lang}`);
    const week = await context.newPage();
    await openResident(week, NO_BILLS, BILLS, lang, 'light', () => {});
    await picture(week, `changed-week-${lang}`);
    console.log(`week ${lang} ${test.info().project.name}: cut by ${await cardWhole(week)} px`);
    const customer = await context.newPage();
    await bills(customer, lang);
    await serveNumber(customer, NO_BILLS);
    await gotoApp(customer, at('/infra/electricity/customers/e-c1'));
    await expect(customer.locator('customer-card-view').locator('[data-customer], [data-part]').first()).toBeVisible({ timeout: 20_000 });
    if (test.info().project.name === 'mobile') await customer.locator('customer-card-view [data-open="people"]').click();
    await picture(customer, `changed-customer-${lang}`);
  });
}

test('changed: the first number of a card changed nothing, and of a number whose past is not known it is said that it is new', async ({ page }) => {
  const s = await openResident(page, { ...NO_BILLS, number_before: '' });
  await expect.poll(() => s.calls.length).toBeGreaterThan(0);
  await page.waitForTimeout(400);
  await expect(page.locator(row)).toHaveCount(0);
  s.now = { ...s.now, number_before: null, revision: 9 };
  await readAgain(page);
  await expect(page.locator(row)).toContainText('מספר חדש');
  await expect(page.locator(row)).toContainText('12.11.2026');
  s.now = { ...s.now, bills: { count: 1, first: '2026-10-01', last: '2026-10-31' }, revision: 10 };
  await readAgain(page);
  await expect(page.locator(row), 'a bill of those days came: the row of the bills').toContainText('חשבון אחד מחכה לאישור');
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

