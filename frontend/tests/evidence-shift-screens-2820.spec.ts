import { expect, test, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { url } from './generator-mocks';
import { settle } from './helpers/settle';
import { NOW, installShiftArea, type AreaOpts } from './shift-area-mocks';

// SHIFT-SCREENS-2820: the pages of the shift area - now, board, team, the setup of a team, one slot, a swap, days off, an event, the end of
// the shift, the alert of a whole shift and the settings - against the wire contract (fake people only; the real build). In every size:
// nothing scrolls, no dialog scrolls inside, and what was saved is what the contract asks for.
//   SW_BASE_URL=http://127.0.0.1:<port>/ SW_SHOTS=<dir> npx playwright test tests/evidence-shift-screens-2820.spec.ts --workers=2
const OUT = process.env.SW_SHOTS;
const size = () => test.info().project.name;
const phone = () => size() === 'mobile';
const wide = () => size() === 'desktop';

async function open(page: Page, at: string, o: AreaOpts = {}) {
  const st = await installShiftArea(page, o);
  await page.goto(url(at, 'classic', o.dark ? 'dark' : 'light'));
  await expect(page.locator('sw-app main')).toBeVisible({ timeout: 30_000 });
  await settle(page);
  return st;
}
async function shot(page: Page, name: string) {
  await settle(page);
  if (!OUT) return;
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${size()}.png`) });
}
/** Every box, in every shadow root, that holds more than it shows and lets a person scroll to it. The product's row of tabs has its own arrows. */
async function noScroll(page: Page) {
  const look = () => page.evaluate(() => {
    const out: string[] = [];
    const cut = (box: HTMLElement, el: Element, end: number) => {
      const s = getComputedStyle(el);
      if (s.position === 'fixed' || s.position === 'absolute' || s.visibility === 'hidden') return;
      const r = el.getBoundingClientRect();
      if (r.height > 1 && r.bottom > end + 1) out.push(`${box.tagName.toLowerCase()}.${box.className} cuts ${el.tagName.toLowerCase()}.${el.className} ${Math.round(r.bottom)}>${Math.round(end)}`);
      else if (s.overflowY === 'visible') for (const c of el.shadowRoot?.children ?? el.children) cut(box, c, end);
    };
    const walk = (root: Document | ShadowRoot) => {
      for (const el of root.querySelectorAll<HTMLElement>('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
        const s = getComputedStyle(el);
        if (!el.offsetParent && s.position !== 'fixed') continue;
        // a list or a card that hides the end of a row does not scroll, and is wrong all the same
        if (el.matches('.fit, .card')) { const end = el.getBoundingClientRect().bottom; for (const c of el.children) cut(el, c, end); }
        if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0) out.push(`${el.tagName.toLowerCase()}.${el.className} ${el.scrollHeight}>${el.clientHeight}`);
        if (/(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && el.tagName !== 'SW-STEPS' && (el.getRootNode() as ShadowRoot).host?.tagName !== 'SW-TABS') out.push(`${el.tagName.toLowerCase()}.${el.className} x ${el.scrollWidth}>${el.clientWidth}`);
      }
    };
    walk(document);
    const d = document.documentElement;
    if (d.scrollWidth > d.clientWidth + 1) out.push(`page x ${d.scrollWidth}>${d.clientWidth}`);
    return out;
  });
  // a list draws itself twice: what fits is known only after the first time
  await expect.poll(look, { message: 'nothing scrolls', timeout: 5000 }).toEqual([]);
}
const now = (p: Page) => p.locator('sw-app shift-now');
const board = (p: Page) => p.locator('sw-app shift-board');
const team = (p: Page) => p.locator('sw-app shift-team');
/** Turns the pages of a list until the row is there. */
async function turnTo(list: Locator, row: Locator) {
  await expect(list.getByRole('button').first()).toBeVisible(); // the host of a sheet has no box of its own
  for (let i = 0; i < 6 && !(await row.count()); i++) await list.locator('[data-pager-next]:enabled').first().click();
  await expect(row).toBeVisible();
}
/** The second press after somebody else saved: the button waits until what they saved was read. */
async function again(save: Locator) {
  await expect(save).not.toHaveAttribute('disabled');
  await save.click();
}
/** A phone shows one list of names at a time: the part of its row is pressed first. */
async function names(scope: Locator, id: 'stop' | 'start' | 'unseen') {
  if (phone()) await scope.locator('[data-lists]').getByRole('button').nth(['stop', 'start', 'unseen'].indexOf(id)).click();
  return scope.locator(`[data-impact="${id}"]`);
}
/** A new team of six, up to the step of its hours. */
async function toHours(dlg: Locator) {
  await dlg.locator('[data-name]').fill('קבלה');
  await dlg.locator('[data-kind="doors"]').click();
  await dlg.locator('[data-pick="manager"]').selectOption('u-lior');
  if (phone()) await dlg.locator('[data-next]').click();
  for (const id of ['u-david', 'u-shay', 'u-rotem', 'u-omer', 'u-noa', 'u-yael']) await dlg.locator(`[data-user="${id}"]`).click();
  await dlg.locator('[data-next]').click();
}
const LOOKS: (AreaOpts & { name: string })[] = [{ name: 'he-light' }, { name: 'he-dark', dark: true }, { name: 'en-light', en: true }, { name: 'en-dark', en: true, dark: true }];

test.describe('now', () => {
  for (const v of LOOKS) {
    if (!v.en) test(`the events stand in one order, the open ones first, the newest above: ${v.name}`, async ({ page }) => {
      await open(page, phone() ? '/shift/now?view=events' : '/shift/now', v);
      await expect.poll(() => now(page).locator('[data-events] [data-event]').evaluateAll((l) => l.map((x) => x.getAttribute('data-event')))).toEqual(['e1', 'e4', 'e3', 'e2']);
      await expect(now(page).locator('[data-event="e3"]')).toContainText('מהמשמרת הקודמת');
      await shot(page, `events-${v.name}`);
    });
    test(`the shift while it runs: ${v.name}`, async ({ page }) => {
      await open(page, '/shift/now', v);
      await expect(now(page).locator('.body').first()).toBeVisible();
      await expect(page.locator('sw-app a[href="#/shift/board"]').first()).toBeAttached();
      await noScroll(page);
      await shot(page, `now-${v.name}`);
    });
  }
  test('a worker sees who is on, takes the alert, and the others would see who', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'worker', alert: 'waiting' });
    const alert = now(page).locator('shift-alert');
    await expect(alert).toContainText('דלת חירום נפתחה');
    await expect(alert).toContainText('ליאור חן');
    await noScroll(page);
    if (phone()) {
      // the mark of the area touches its icon also when the bar holds few areas and each one is wide
      const area = page.locator('sw-app nav.bottom a[href^="#/shift"]').first();
      const [icon, mark] = [await area.locator('.ic').boundingBox(), await area.locator('.ndot').boundingBox()];
      expect(mark && icon && mark.x < icon.x + icon.width && mark.x + mark.width > icon.x).toBe(true);
    }
    await shot(page, 'alert-waiting');
    await alert.locator('[data-take]').click();
    await expect(alert).toContainText('באחריותי');
    expect(st.calls.at(-1)?.path).toBe('alerts/n1/take');
    await shot(page, 'alert-mine');
    await alert.locator('[data-pass]').click();
    await alert.locator('[data-user="u-lior"]').click();
    await expect(alert).toContainText('באחריות ליאור חן');
    expect(st.calls.at(-1)?.body).toEqual({ to_user_id: 'u-lior' });
  });
  test('a new alert does not move the one that is read: what is pressed is what was seen, and it is said that another came', async ({ page }) => {
    test.setTimeout(120_000);
    const st = await open(page, '/shift/now', { as: 'worker', alert: 'waiting' });
    const alert = now(page).locator('shift-alert');
    await expect(alert).toContainText('דלת חירום נפתחה');
    st.more.push({ ...(st.alert as NonNullable<typeof st.alert>), notification_id: 'n9', title: 'אזעקת עשן בלובי', first_at: '2026-12-29T12:04:30Z' });
    await expect(now(page).locator('[data-more-alerts]')).toContainText('הגיעה התראה חדשה', { timeout: 45_000 });
    await expect(alert).toContainText('דלת חירום נפתחה');
    await alert.locator('[data-take]').click();
    await expect.poll(() => st.calls.at(-1)?.path).toBe('alerts/n1/take');
    await expect(alert).toContainText('באחריותי');
    await expect(alert).toContainText('דלת חירום נפתחה');
    // the list of people to pass it to belongs to this alert, and does not stay open over the next one
    await alert.locator('[data-pass]').click();
    await expect(alert.locator('.pick')).toBeVisible();
    await now(page).locator('[data-more-alerts] [data-new-alert]').click();
    await expect(alert).toContainText('אזעקת עשן בלובי');
    await expect(alert.locator('.pick')).toHaveCount(0);
    await expect(now(page).locator('[data-new-alert]')).toHaveCount(0);
  });
  test('two presses at once: the second one sees the name of the first', async ({ page }) => {
    await open(page, '/shift/now', { as: 'worker', alert: 'waiting', race: true });
    await now(page).locator('shift-alert [data-take]').click();
    await expect(now(page).locator('.toast')).toContainText('דוד אזולאי כבר לקח אחריות');
    await expect(now(page).locator('shift-alert')).toContainText('באחריות דוד אזולאי');
  });
  test('nobody took it: the backup was told, and the shift may still take it', async ({ page }) => {
    await open(page, '/shift/now', { as: 'worker', alert: 'backup' });
    await expect(now(page).locator('shift-alert')).toContainText('עברה גם לשלב הבא');
    await expect(now(page).locator('shift-alert [data-take]')).toBeVisible();
    await noScroll(page);
    await shot(page, 'alert-backup');
  });
  test('an event is written once, with who handles it, and an open one is closed on its line', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'manager' });
    await now(page).locator('[data-new-event]').click();
    const dlg = now(page).locator('shift-event-dialog');
    await dlg.locator('[data-what]').fill('שער צפוני לא נסגר');
    await dlg.locator('[data-where]').selectOption('floor:f-2');
    await expect(dlg.locator('[data-user="u-noam"]')).toHaveCount(0); // of another team: the server refuses
    await dlg.locator('[data-user="u-david"]').click();
    await noScroll(page);
    await shot(page, 'event');
    await dlg.locator('[data-save]').click();
    await expect(now(page).locator('.toast')).toContainText('האירוע נרשם');
    expect(st.calls.at(-1)?.body).toEqual({ title: 'שער צפוני לא נסגר', place: { type: 'floor', id: 'f-2' }, at: '2026-12-29T12:05:00Z', handler_user_id: 'u-david', state: 'open', team_id: 't-security', client_request_id: expect.any(String) });
    if (phone()) return;
    await expect(now(page).locator('[data-events]')).toContainText('שער צפוני לא נסגר'); // the list has moved down by one before the press
    await now(page).locator('[data-event="e1"] [data-close]').click();
    await expect(now(page).locator('[data-event="e1"]')).toContainText('טופל');
    expect(st.calls.at(-1)?.body).toEqual({ revision: 1, state: 'done' });
  });
  test('a new event whose answer was lost is written once, and what was changed since is added to it', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'worker', lostAnswer: true });
    const n = st.events.length;
    await now(page).locator('[data-new-event]').click();
    const dlg = now(page).locator('shift-event-dialog');
    await dlg.locator('[data-what]').fill('שער צפוני');
    await dlg.locator('[data-save]').click();
    await expect(dlg.getByRole('alert')).not.toBeEmpty();
    await dlg.locator('[data-what]').fill('שער צפוני לא נסגר');
    await dlg.locator('[data-save]').click();
    await expect(now(page).locator('.toast')).toContainText('האירוע נרשם');
    expect(st.events).toHaveLength(n + 1);
    expect(st.events[0]?.title).toBe('שער צפוני לא נסגר');
  });
  test('a closed event is opened again before it changes, and says who changed it last', async ({ page }) => {
    const st = await open(page, phone() ? '/shift/now?view=events' : '/shift/now', { as: 'worker' });
    await now(page).locator('[data-event="e2"] .open').click();
    const dlg = now(page).locator('shift-event-dialog');
    await expect(dlg.locator('[data-what]')).toBeDisabled();
    await expect(dlg).toContainText('פותחים אותו מחדש');
    await expect(dlg.locator('[data-updated]')).toContainText('ליאור חן');
    await noScroll(page);
    await dlg.locator('sw-segmented').getByText('עדיין פתוח').click();
    await dlg.locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 1, state: 'open' });
  });
  test('an event that somebody else closed meanwhile is not opened again by the second save', async ({ page }) => {
    const st = await open(page, phone() ? '/shift/now?view=events' : '/shift/now', { as: 'manager' });
    await now(page).locator('[data-event="e1"] .open').click();
    const dlg = now(page).locator('shift-event-dialog');
    await dlg.locator('[data-what]').fill('נזילה מהתקרה, הוצב דלי');
    const e1 = st.events.find((x) => x.id === 'e1');
    Object.assign(e1 ?? {}, { state: 'done', revision: 2 });
    await dlg.locator('[data-save]').click();
    await expect(dlg.getByRole('alert')).toContainText('מישהו שינה');
    await expect(dlg.locator('[data-what]')).toHaveValue('נזילה מהתקרה, הוצב דלי');
    await expect(dlg.locator('sw-segmented')).toHaveJSProperty('value', 'done');
    await expect(dlg.locator('[data-changed-by-other]')).toContainText('מצב: טופל'); // said, and nothing to choose
    await expect(dlg.locator('[data-conflict]')).toHaveCount(0);
    await again(dlg.locator('[data-save]'));
    await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 2, title: 'נזילה מהתקרה, הוצב דלי' });
    expect(e1?.state).toBe('done');
  });
  test('an event that two people corrected: both texts are shown, and nothing is saved before one is chosen', async ({ page }) => {
    const st = await open(page, phone() ? '/shift/now?view=events' : '/shift/now', { as: 'manager' });
    await now(page).locator('[data-event="e1"] .open').click();
    const dlg = now(page).locator('shift-event-dialog');
    await dlg.locator('[data-what]').fill('נזילה, הוצב דלי');
    Object.assign(st.events.find((x) => x.id === 'e1') ?? {}, { title: 'נזילה, נקרא שרברב', revision: 2 });
    await dlg.locator('[data-save]').click();
    const both = dlg.locator('[data-conflict="what"]');
    await expect(both.locator('[data-take="mine"]')).toContainText('נזילה, הוצב דלי');
    await expect(both.locator('[data-take="now"]')).toContainText('נזילה, נקרא שרברב');
    await expect(dlg.locator('[data-what]')).toHaveValue('נזילה, נקרא שרברב');
    await expect(dlg.locator('[data-save]')).toHaveAttribute('disabled', '');
    await noScroll(page);
    await shot(page, 'event-two-people');
    await both.locator('[data-take="mine"]').click();
    await expect(dlg.locator('[data-what]')).toHaveValue('נזילה, הוצב דלי');
    await dlg.locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 2, title: 'נזילה, הוצב דלי' });
  });
  test('an open event of four days ago is corrected and closed from its dialog', async ({ page }) => {
    const st = await open(page, phone() ? '/shift/now?view=events' : '/shift/now', { as: 'manager' });
    const old = st.events.find((x) => x.id === 'e3');
    Object.assign(old ?? {}, { at: '2026-12-25T09:30:00Z', day: '2026-12-25' });
    await page.reload();
    await now(page).locator('[data-event="e3"] .open').click();
    const dlg = now(page).locator('shift-event-dialog');
    await dlg.locator('sw-segmented').getByText('טופל').click();
    await dlg.locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 1, state: 'done' });
    await expect(dlg.locator('sw-dialog')).toHaveCount(0);
  });
  test('two parts run together: the people of both are on the shift', async ({ page }) => {
    test.skip(phone(), 'the phone shows the same list as faces');
    await open(page, '/shift/now', { as: 'admin', overlap: true });
    await expect(now(page).locator('[data-on-shift] h2 small')).toHaveText('7');
  });
  test('an alert that was passed on says until when it must be opened', async ({ page }) => {
    await open(page, '/shift/now', { as: 'worker', alert: 'passed' });
    const alert = now(page).locator('shift-alert');
    await expect(alert).toContainText('14:09');
    await expect(alert.locator('[data-take]')).toBeVisible();
    await noScroll(page);
    await shot(page, 'alert-passed');
    await alert.locator('[data-take]').click();
    await expect(alert).not.toContainText('14:09');
  });
  test('the end of the shift has the open events in it, and closes the marked ones', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'manager' });
    await now(page).locator('[data-end]').click();
    const sheet = now(page).locator('shift-end-sheet');
    await expect(sheet.locator('li').first()).toBeVisible();
    await expect(sheet).toContainText('המשמרת הבאה');
    await noScroll(page);
    await shot(page, 'end');
    await sheet.locator('li').first().locator('sw-checkbox').click();
    // the same words from two places: each row says where it comes from
    for (const from of ['אירוע מהמשמרת הקודמת', 'פריט מהמסירה הקודמת']) await turnTo(sheet, sheet.locator('li', { hasText: 'תאורת הכניסה כבויה' }).filter({ hasText: from }));
    await sheet.locator('[data-shift-submit]').click();
    await expect.poll(() => st.calls.at(-1)?.path).toBe('end');
    expect(st.calls.at(-1)?.body).toMatchObject({ items: ['תאורת הכניסה כבויה'], closed: [], closed_events: [{ id: 'e1', revision: 1 }], previous_id: 'h2' });
  });
  test('an update that failed is said, with the time of what is shown, and nothing claims that nothing waits', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'worker' });
    await expect(now(page).locator('[data-new-event]')).toBeVisible();
    await expect(now(page).locator('[data-stale]')).toHaveCount(0);
    st.fail.add('now');
    await now(page).locator('[data-new-event]').click(); // closing the dialog reads the shift again
    await now(page).locator('shift-event-dialog sw-button[slot="footer"]').first().click();
    const line = now(page).locator('[data-stale]');
    await expect(line).toContainText('הנתונים מ־14:05, אין עדכון');
    await expect(now(page)).not.toContainText('נשארו 55 דקות');
    if (phone()) await expect(now(page).locator('[data-todo]')).not.toContainText('אין כרגע משהו');
    await noScroll(page);
    await shot(page, 'now-stale');
    st.fail.clear();
    await line.locator('[data-retry]').click();
    await expect(line).toHaveCount(0);
  });
  test('alerts that could not be read are said from the first time on, never "nothing waits for you"', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'worker', alert: 'waiting', fail: ['alerts'] });
    await expect(now(page).locator('[data-stale]')).toContainText('לא הצלחנו לבדוק אם יש התראות');
    if (phone()) await expect(now(page).locator('[data-todo]')).not.toContainText('אין כרגע משהו'); // what is known stays there
    await noScroll(page);
    await shot(page, 'now-alerts-unread');
    st.fail.clear();
    await now(page).locator('[data-stale] [data-retry]').click();
    await expect(now(page).locator('shift-alert')).toContainText('דלת חירום נפתחה');
    await expect(now(page).locator('[data-stale]')).toHaveCount(0);
  });
  test('the shift was not read at all: the alert that waits is still shown', async ({ page }) => {
    await open(page, '/shift/now', { as: 'worker', alert: 'waiting', fail: ['now'] });
    await expect(now(page).locator('sw-state-panel')).toContainText('המשמרת לא נטענה');
    await expect(now(page).locator('shift-alert [data-take]')).toBeVisible();
  });
  test('who has not taken the alert calls the one who did, and a refusal is said in words', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'worker', alert: 'taken', noCall: true });
    const call = now(page).locator('shift-alert [data-call]');
    await expect(call).toContainText('חיוג');
    await noScroll(page);
    await shot(page, 'alert-taken-call');
    await call.click();
    await expect.poll(() => st.calls.at(-1)?.path).toBe('people/u-david/call');
    await expect(now(page).locator('.toast')).toContainText('אפשר לחייג רק למי שבאותה משמרת');
  });
  test('a slow first read does not bring an old handover back over a newer one', async ({ page }) => {
    test.skip(phone(), 'one read for every size');
    const first = page.waitForResponse('**/api/v1/shift-handovers/current');
    await open(page, '/shift/now');
    const body = (await (await first).json()) as { latest: { notes: string } };
    let asked = 0;
    let go = () => {};
    const gate = new Promise<void>((done) => { go = done; });
    await page.route('**/api/v1/shift-handovers/current', async (r) => {
      const k = asked++;
      if (k === 0) await gate;
      await r.fulfill({ json: { ...body, latest: { ...body.latest, notes: k === 0 ? 'מסירה ישנה' : 'מסירה חדשה' } } });
    });
    await page.reload();
    await expect.poll(() => asked).toBe(1);
    await expect(now(page).locator('[data-shift-now], .card').first()).toBeVisible();
    await now(page).locator('[data-events] [data-close]').first().click(); // a read after a write is a request of its own (api/client.ts)
    await expect.poll(() => asked).toBe(2);
    await expect(now(page).locator('[data-hand]')).toContainText('מסירה חדשה');
    const late = page.waitForResponse('**/api/v1/shift-handovers/current');
    go();
    await (await late).finished();
    await settle(page);
    await expect(now(page).locator('[data-summary]')).toBeVisible();
    await expect(now(page).locator('[data-hand]')).toContainText('מסירה חדשה');
  });
  test('a summary that is slower than the refresh is asked for once, and is drawn', async ({ page }) => {
    test.skip(phone(), 'one read for every size');
    let asked = 0;
    let go = () => {};
    const gate = new Promise<void>((done) => { go = done; });
    const st = await installShiftArea(page, {});
    await page.route('**/api/v1/reports/shift**', async (r) => { asked++; await gate; await r.fallback(); });
    await page.goto(url('/shift/now', 'classic', 'light'));
    await expect.poll(() => asked).toBe(1);
    const reads = page.waitForResponse('**/api/v1/shift-handovers/current');
    await now(page).locator('[data-events] [data-close]').first().click(); // reads the shift again
    await reads;
    await expect.poll(() => st.calls.length).toBeGreaterThan(0);
    await settle(page);
    expect(asked).toBe(1);
    go();
    await expect(now(page).locator('[data-summary]')).toBeVisible();
  });
  test('who took the alert has nobody to call about it', async ({ page }) => {
    await open(page, '/shift/now', { as: 'worker', alert: 'waiting' });
    await expect(now(page).locator('shift-alert [data-call]')).toHaveCount(0);
    await now(page).locator('shift-alert [data-take]').click();
    await expect(now(page).locator('shift-alert')).toContainText('באחריותי');
    await expect(now(page).locator('shift-alert [data-call]')).toHaveCount(0);
  });
  test('a worker without the summary ends the shift: notes and open events, and no items of the site', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'worker' });
    await now(page).locator('[data-end]').click();
    const sheet = now(page).locator('shift-end-sheet');
    await expect(sheet.locator('[data-shift-start]')).toHaveCount(0);
    await expect(sheet.locator('[data-team-reads]')).toHaveCount(0);
    await expect(sheet.locator('[data-shift-new-item]')).toHaveCount(0);
    await expect(sheet.locator('li')).toHaveCount(3);
    await expect(sheet).toContainText('עד שעת הסיום שבלוח');
    await sheet.locator('[data-shift-notes]').fill('השער הצפוני תקוע');
    await sheet.locator('li').first().locator('sw-checkbox').click();
    await noScroll(page);
    await shot(page, 'end-worker');
    await sheet.locator('[data-shift-submit]').click();
    await expect.poll(() => st.calls.at(-1)?.path).toBe('end');
    expect(st.calls.at(-1)?.body).toEqual({ team_id: 't-security', slot: { day: '2026-12-29', part: 'morning' }, notes: 'השער הצפוני תקוע', items: [], closed: [], previous_id: null, closed_events: [{ id: 'e1', revision: 1 }] });
    await expect(sheet.locator('[data-shift-submit]')).toHaveCount(0);
  });
  test('who is on the shift of two teams chooses which one ends', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'worker', twoTeams: true });
    await now(page).locator('[data-end]').click();
    const sheet = now(page).locator('shift-end-sheet');
    await sheet.locator('[data-end-team]').getByText('אחזקה').click();
    await noScroll(page);
    await shot(page, 'end-two-teams');
    await sheet.locator('[data-shift-submit]').click();
    await expect.poll(() => st.calls.at(-1)?.body.team_id).toBe('t-care');
  });
  test('a refusal of the end keeps what was written, also after the page read that the time has gone by', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'worker' });
    await now(page).locator('[data-end]').click();
    const sheet = now(page).locator('shift-end-sheet');
    await expect(sheet).toContainText('בוקר, 07:00–15:00');
    await sheet.locator('[data-shift-notes]').fill('השער הצפוני תקוע');
    st.over = true;
    await sheet.locator('[data-shift-submit]').click();
    await expect(sheet.getByRole('alert')).not.toHaveText('');
    await now(page).evaluate((el) => (el as unknown as { load(first: boolean): Promise<boolean> }).load(false)); // the page reads again, as it does twice a minute
    await expect(sheet.locator('[data-shift-notes]')).toHaveValue('השער הצפוני תקוע');
  });
  test('a shift that has ended is still handed over, and the sheet says which one', async ({ page }) => {
    await open(page, '/shift/now', { as: 'worker', grace: true });
    await now(page).locator('[data-end]').click();
    await expect(now(page).locator('shift-end-sheet [data-which]')).toContainText('נגמרה ב־15:00');
    await expect(now(page).locator('shift-end-sheet li sw-checkbox')).toHaveCount(0); // after the shift its events are not closed from here
  });
  test('who ends the shift with an alert of their own is reminded, and closes it or passes it on from there', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'worker', alert: 'mine' });
    await now(page).locator('[data-end]').click();
    const sheet = now(page).locator('shift-end-sheet');
    const mine = sheet.locator('[data-my-alert]');
    await expect(mine).toContainText('דלת חירום נפתחה');
    await sheet.locator('[data-shift-notes]').fill('בדקתי את הדלת');
    await noScroll(page);
    await shot(page, 'end-my-alert');
    await mine.locator('[data-pass]').click();
    await noScroll(page);
    await mine.locator('[data-pass-to]').selectOption('u-lior');
    await mine.locator('[data-pass-go]').click();
    await expect.poll(() => st.calls.at(-1)?.path).toBe('alerts/n1/pass');
    await expect(mine).toHaveCount(0);
    await expect(sheet.locator('[data-shift-notes]')).toHaveValue('בדקתי את הדלת');
  });
  test('the photo of an event is seen in the event, and larger on a press', async ({ page }) => {
    await open(page, '/shift/now', { as: 'worker' });
    if (phone()) await now(page).locator('sw-tabs').getByText('אירועים').click();
    await now(page).locator('[data-event="e1"] .open').click();
    const dlg = now(page).locator('shift-event-dialog');
    await expect(dlg.locator('[data-photo] img')).toBeVisible();
    await noScroll(page);
    await shot(page, 'event-photo');
    await dlg.locator('[data-photo]').click();
    await expect(dlg.locator('[data-photo-large] img')).toBeVisible();
    await noScroll(page);
    await shot(page, 'event-photo-large');
    await dlg.locator('[data-photo-back]').click();
    await expect(dlg.locator('[data-what]')).toBeVisible();
  });
  test('more than one alert: each one can be reached', async ({ page }) => {
    await open(page, '/shift/now', { as: 'worker', alert: 'waiting', moreAlerts: true });
    await expect(now(page).locator('shift-alert')).toContainText('דלת חירום נפתחה');
    await noScroll(page);
    await shot(page, 'alerts-three');
    await now(page).locator('[data-more-alerts] sw-pager').getByRole('button').last().click();
    await expect(now(page).locator('shift-alert')).toContainText('אזעקת עשן בלובי');
    await noScroll(page);
  });
  test('the next shift reads every handover of its team, without the right to the summary', async ({ page }) => {
    await open(page, phone() ? '/shift/now?view=summary' : '/shift/now', { as: 'worker', longNotes: true });
    const card = now(page).locator('[data-team-hand]');
    await expect(card.locator('[data-handover]').first()).toBeVisible();
    const seen = new Set<string>();
    for (let i = 0; i < 3; i++) { // a colleague who ended the same shift without a word hides nothing
      for (const id of await card.locator('[data-handover]').evaluateAll((l) => l.map((x) => x.getAttribute('data-handover') ?? ''))) seen.add(id);
      if (seen.has('th1')) break;
      await card.locator('sw-pager').getByRole('button').last().click();
    }
    const row = card.locator('[data-handover="th1"]');
    await expect(row).toContainText('לילה');
    await expect(row).toContainText('רותם אדרי');
    await expect(row).toContainText('השער הצפוני נסגר ביד');
    await expect(row).toContainText('תאורת הכניסה כבויה');
    await noScroll(page);
    await shot(page, 'now-team-handover');
    await row.getByRole('button').click();
    const dlg = now(page).locator('shift-team-handover');
    await expect(dlg).toContainText('רותם אדרי');
    const pages = dlg.locator('sw-pager');
    await expect(pages).toBeVisible();
    await shot(page, 'team-handover-open');
    for (let i = 0; i < 12 && !(await dlg.getByText('המפתח אצל הקבלה').count()); i++) await pages.getByRole('button').last().click();
    await expect(dlg).toContainText('המפתח אצל הקבלה');
    for (let i = 0; i < 12 && !(await dlg.getByText('תאורת הכניסה כבויה').count()); i++) await pages.getByRole('button').last().click();
    await expect(dlg).toContainText('תאורת הכניסה כבויה');
  });
  test('who writes the handover of the site is told that the team reads the notes too', async ({ page }) => {
    await open(page, '/shift/now', { as: 'manager' });
    await now(page).locator('[data-end]').click();
    await expect(now(page).locator('shift-end-sheet [data-team-reads]')).toContainText('גם צוות');
  });
  test('the phone parts of the page', async ({ page }) => {
    test.skip(!phone(), 'a phone only');
    await open(page, '/shift/now?view=events', {});
    await expect(now(page).locator('[data-events]')).toBeVisible();
    await shot(page, 'now-events');
    await page.goto(url('/shift/now?view=summary', 'classic', 'light'));
    await expect(now(page).locator('[data-summary]')).toBeVisible();
    await noScroll(page);
    await shot(page, 'now-summary');
    expect((await now(page).locator('[data-team-hand] .fit').boundingBox())?.height ?? 0, 'the handover of the team has its lines').toBeGreaterThan(50);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight)).toBeLessThanOrEqual(1);
  });
  test('what the maintenance planned stands in the shift, opens there, and what is not done goes on to the next shift', async ({ page }) => {
    const st = await open(page, '/shift/now', { as: 'manager', planned: true, tickets: true });
    const task = now(page).locator('[data-task="m2"]');
    if (!phone()) await expect(now(page).locator('[data-task="m1"]')).toContainText('שי כרמל, 08:35');
    await turnTo(now(page).locator(phone() ? '[data-todo]' : 'section[data-planned]'), task);
    await expect(task).toContainText('סיור חניון');
    await expect(task.locator('time')).toHaveText('');
    await noScroll(page);
    await shot(page, 'now-planned');
    await now(page).locator('[data-end]').click();
    const sheet = now(page).locator('shift-end-sheet');
    await turnTo(sheet, sheet.locator('li', { hasText: 'סיור חניון' }));
    await expect(sheet).not.toContainText('סיור בוקר');
    await noScroll(page);
    await sheet.locator('[data-shift-submit]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toMatchObject({ items: ['תאורת הכניסה כבויה', 'סיור חניון'] });
    await page.evaluate(() => { window.addEventListener('hashchange', (e) => { document.body.dataset.went ??= e.newURL; }); });
    await task.locator('[data-start]').click(); // this reader has no maintenance area here, so the shell goes on from there
    await expect(page.locator('body')).toHaveAttribute('data-went', /#\/tickets\/maintenance.*task=m2/);
  });
  /** How many people of the shift are on one page of the list, every one of them whole. */
  const onOnePage = (page: Page) => now(page).locator('[data-fit="mates"]').evaluate((box) => {
    const end = box.getBoundingClientRect().bottom + 1;
    const all = [...box.children].map((x) => x.getBoundingClientRect());
    return all.every((b) => b.height > 0 && b.bottom <= end) ? all.length : -1;
  });
  test('a handover that waits for this reader is acknowledged beside what was planned, and everybody on shift is still listed', async ({ page }) => {
    await open(page, phone() ? '/shift/now?view=summary' : '/shift/now', { as: 'manager', planned: true, due: true });
    await expect(now(page).locator('[data-shift-ack]')).toBeVisible();
    if (!phone()) {
      await expect(now(page).locator('section[data-planned] [data-task]').first()).toBeVisible();
      await expect.poll(() => onOnePage(page), { message: 'people on one page, none of them cut' }).toBeGreaterThanOrEqual(3);
    }
    await noScroll(page);
    await shot(page, 'now-due');
  });
  test('while an alert is open and nothing was planned, the handover that waits stands beside it', async ({ page }) => {
    test.skip(phone(), 'a phone has a part of its own for the handover');
    await open(page, '/shift/now', { as: 'manager', planned: [], due: true, alert: 'taken' });
    await expect(now(page).locator('shift-alert')).toBeVisible();
    await expect(now(page).locator('[data-shift-ack]')).toBeVisible();
    await expect.poll(() => onOnePage(page), { message: 'people on one page, none of them cut' }).toBeGreaterThanOrEqual(3);
    await noScroll(page);
    await shot(page, 'now-due-alert');
  });
  test('a laptop: a whole row of who is on shift, beside both handovers and what was planned', async ({ page }) => {
    test.skip(!wide(), 'a wide and low window only');
    await page.setViewportSize({ width: 1366, height: 768 });
    for (const planned of [false, true]) {
      if (planned) await page.goto('about:blank');
      await open(page, '/shift/now', { as: 'manager', planned });
      await expect(now(page).locator('[data-fit="mates"] .mate').first()).toBeVisible();
      await expect(now(page).locator('[data-team-hand]')).toBeVisible();
      await noScroll(page);
      await shot(page, `now-laptop${planned ? '-planned' : ''}`);
    }
  });
  test('a desktop window: most of who is on shift is seen without turning a page', async ({ page }) => {
    test.skip(!wide(), 'a wide window only');
    for (const planned of [false, true]) {
      if (planned) await page.goto('about:blank');
      await open(page, '/shift/now', { as: 'manager', planned });
      await expect.poll(() => now(page).locator('[data-fit="mates"] .mate').count()).toBeGreaterThanOrEqual(3);
      await expect(now(page).locator('[data-team-hand]')).toBeVisible();
      await noScroll(page);
    }
  });
  test('a desktop window: an open alert does not take the handovers of the team away', async ({ page }) => {
    test.skip(!wide(), 'a wide window only');
    await open(page, '/shift/now', { as: 'manager', alert: 'waiting' });
    await expect(now(page).locator('shift-alert')).toContainText('דלת חירום נפתחה');
    await expect(now(page).locator('[data-hand]')).toBeVisible();
    await expect(now(page).locator('[data-team-hand]')).toBeVisible();
    await noScroll(page);
    await shot(page, 'now-alert-handovers');
  });
  test('three columns stay inside the page where the wide layout begins', async ({ page }) => {
    test.skip(!wide(), 'a wide window only');
    await open(page, '/shift/now', { as: 'manager', planned: true });
    const across = () => now(page).evaluate((el) => el.clientWidth);
    const rest = 1440 - (await across());
    for (const width of [1081, 1100]) {
      await page.setViewportSize({ width: width + rest, height: 900 });
      await expect.poll(across).toBe(width);
      await expect(now(page)).toHaveAttribute('data-layout', 'wide');
      expect(await now(page).locator('.body[data-planned]').evaluate((body) => {
        const box = body.getBoundingClientRect();
        return [...body.children].filter((x) => x.getBoundingClientRect().left < box.left - 1 || x.getBoundingClientRect().right > box.right + 1).length;
      })).toBe(0);
      await noScroll(page);
    }
    await shot(page, 'now-narrow-wide');
  });
  test('without the maintenance there is no card', async ({ page }) => {
    await open(page, '/shift/now');
    await expect(now(page).locator('[data-planned]')).toHaveCount(0);
  });
  test('without a team the page is the summary of today, and so it is on a server without the area', async ({ page }) => {
    await open(page, '/shift/now', { teams: 0 });
    await expect(page.locator('sw-app live-shift')).toBeVisible();
    await expect(now(page)).toHaveCount(0);
  });
  test('no team and no summary: the first page says how to begin and opens the setup', async ({ page }) => {
    await open(page, '/shift/now', { teams: 0, noSummary: true });
    await expect(now(page)).toContainText('עוד אין צוות');
    await noScroll(page);
    await shot(page, 'now-first-team');
    await now(page).getByRole('button', { name: 'הצוות הראשון' }).click();
    const dlg = now(page).locator('shift-team-setup');
    await expect(dlg.getByRole('dialog')).toBeVisible();
    await toHours(dlg);
    await expect(dlg.locator('[data-start]')).toHaveValue('2026-12-30'); // tomorrow, in the installation's zone
    if (phone()) await dlg.locator('[data-next]').click();
    await expect(dlg.locator('[data-checks]')).toContainText('42 משמרות מלאות');
    await expect(dlg.locator('[data-part="preview"]')).toHaveAttribute('aria-busy', 'false');
  });
  test('the first team opened before the day of the installation is known starts on its tomorrow all the same', async ({ page }) => {
    let answer = () => {};
    const held = new Promise<void>((ok) => { answer = ok; });
    await installShiftArea(page, { teams: 0, noSummary: true });
    await page.route('**/api/v1/shift/now', async (route) => { await held; await route.fallback(); });
    await page.goto(url('/shift/now', 'classic', 'light'));
    await now(page).getByRole('button', { name: 'הצוות הראשון' }).click();
    const dlg = now(page).locator('shift-team-setup');
    await toHours(dlg);
    await expect(dlg.locator('[data-start]')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
    answer();
    await expect(dlg.locator('[data-start]')).toHaveValue('2026-12-30');
  });
  test('a server without the area keeps the summary alone', async ({ page }) => {
    await open(page, '/shift/now', { old: true });
    await expect(page.locator('sw-app live-shift')).toBeVisible();
    await expect(page.locator('sw-app a[href="#/shift/board"]')).toHaveCount(0);
  });
});

test.describe('board', () => {
  for (const v of LOOKS) {
    test(`the plan of a week: ${v.name}`, async ({ page }) => {
      await open(page, '/shift/board', v);
      await expect(board(page).locator(phone() ? '[data-day-view]' : 'section[data-week]')).toBeVisible();
      await noScroll(page);
      await shot(page, `board-${v.name}`);
    });
  }
  test('a full board opens: every shift draws its people, and nothing throws', async ({ page }) => {
    const thrown: string[] = [];
    page.on('pageerror', (e) => thrown.push(String(e)));
    for (const as of ['manager', 'worker'] as const) {
      await page.goto('about:blank');
      await open(page, '/shift/board', { as });
      const slot = board(page).locator(phone() ? '.dayshift' : '.slot');
      await expect(slot.locator(phone() ? '.names .cut' : '.p').first()).toBeVisible();
      await slot.and(page.locator(':enabled')).first().click();
      await expect(board(page).locator('shift-slot-dialog').getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      expect(thrown).toEqual([]);
    }
  });
  test('a missing worker is assigned, and the version of the slot goes along', async ({ page }) => {
    const st = await open(page, `/shift/board${wide() ? '' : '?view=changes'}`, { as: 'manager' });
    await noScroll(page);
    if (!wide()) await shot(page, 'board-changes');
    await board(page).locator('[data-missing] sw-button').first().click();
    const dlg = board(page).locator('shift-slot-dialog');
    await expect(dlg.locator('[data-count]')).toHaveText('2 מתוך 3');
    await turnTo(dlg, dlg.locator('[data-user="u-tamar"]'));
    await expect(dlg.locator('[data-user="u-tamar"]')).toBeDisabled();
    if (!(await dlg.locator('[data-user="u-yael"]').count())) await dlg.locator('sw-pager').getByRole('button').first().click();
    await dlg.locator('[data-user="u-yael"]').click();
    await expect(dlg.locator('[data-count]')).toHaveText('3 מתוך 3');
    await noScroll(page);
    await shot(page, 'slot');
    await dlg.locator('[data-save]').click();
    await expect(board(page).locator('.toast')).toContainText('המשמרת עודכנה');
    expect(st.calls.at(-1)).toMatchObject({ method: 'PUT', path: 'teams/t-security/slots/2026-12-31/morning', body: { version: 'v0', need: 3, apply: 'once' } });
    expect(st.calls.at(-1)?.body.people).toContain('u-yael');
  });
  test('somebody saved the slot meanwhile: it is read again and the choice stays', async ({ page }) => {
    const st = await open(page, `/shift/board${wide() ? '' : '?view=changes'}`, { as: 'manager', race: true });
    await board(page).locator('[data-missing] sw-button').first().click();
    const dlg = board(page).locator('shift-slot-dialog');
    await dlg.locator('[data-user="u-yael"]').click();
    await dlg.locator('[data-save]').click();
    await expect(dlg.getByRole('alert')).toContainText('מישהו שינה');
    await expect(dlg.locator('.in')).toContainText('אורן דקל');
    await expect(dlg.locator('.in')).toContainText('יעל ברגר');
    await again(dlg.locator('[data-save]'));
    await expect(board(page).locator('.toast')).toBeVisible();
    expect(st.calls.at(-1)?.body).toMatchObject({ version: 'v7', people: ['u-oren', 'u-yael'] });
  });
  test('a worker answers a swap, and asks for one', async ({ page }) => {
    const st = await open(page, `/shift/board${wide() ? '' : '?view=changes'}`, { as: 'worker' });
    await shot(page, 'board-worker');
    await expect(board(page).locator('[data-swap="sw1"] [data-warned]')).toContainText('8 שעות מנוחה'); // said before the answer
    await board(page).locator('[data-swap="sw1"] [data-yes]').click();
    await expect(board(page).locator('.toast')).toContainText('החילוף נקבע');
    expect(st.calls.at(-1)).toMatchObject({ path: 'swaps/sw1/answer', body: { agree: true } });
    await board(page).locator('[data-new-swap]').click();
    const dlg = board(page).locator('shift-slot-dialog');
    const pages = dlg.locator('sw-pager');
    if (phone()) await pages.getByRole('button').last().click(); // four names on a page
    await expect(dlg.locator('[data-user="u-tamar"]')).toContainText('תפוס'); // free or busy, without why
    await expect(dlg).not.toContainText('נעדר');
    if (phone()) await pages.getByRole('button').first().click();
    await dlg.locator('[data-user="u-lior"]').click();
    await noScroll(page);
    await shot(page, 'swap');
    await dlg.locator('[data-send]').click();
    await expect.poll(() => st.calls.at(-1)?.path).toBe('swaps');
    expect(st.calls.at(-1)?.body).toMatchObject({ from_user_id: null, to_user_id: 'u-lior', team_id: 't-security' });
  });
  test('two quick presses on the next week go two weeks on', async ({ page }) => {
    await open(page, '/shift/board');
    const next = board(page).locator('[data-week="1"]');
    await expect(board(page).locator('sw-page')).toHaveAttribute('subheading', '27.12 – 2.1');
    await next.dblclick();
    await expect(board(page).locator('sw-page')).toHaveAttribute('subheading', '10.1 – 16.1');
  });
  test('a link to a swap of another week opens that week, also when the board is already open', async ({ page }) => {
    await open(page, '/shift/board', { as: 'worker' });
    await page.goto(url('/shift/board?view=changes&from=2027-01-03', 'classic', 'light'));
    await expect(board(page).locator('sw-page')).toHaveAttribute('subheading', '3.1 – 9.1');
    await expect(board(page).locator('[data-swap="sw1"] [data-yes]')).toBeVisible(); // it waits for the reader, whatever its day
    await expect(board(page).locator('[data-swap="sw2"]')).toHaveCount(0);
  });
  test('after midnight the board of a phone opens on the shift that runs', async ({ page }) => {
    test.skip(!phone(), 'one day at a time only on a phone');
    await open(page, '/shift/board', { as: 'worker', at: '2026-12-28T23:00:00Z' });
    await expect(board(page).locator('.week7 button[aria-pressed="true"]')).toHaveAttribute('aria-label', /28\.12/);
    await expect(board(page).locator('[data-day-view]')).toContainText('לילה');
    await shot(page, 'board-after-midnight');
  });
  test('a manager asks for a swap for somebody of the team', async ({ page }) => {
    const st = await open(page, `/shift/board${wide() ? '' : '?view=changes'}`, { as: 'manager' });
    await board(page).locator('[data-new-swap]').click();
    const dlg = board(page).locator('shift-slot-dialog');
    await dlg.locator('[data-which]').selectOption('t-security 2026-12-30 night');
    const giver = await dlg.locator('[data-giver]').inputValue();
    await dlg.locator('[data-user="u-oren"]').click();
    await expect(dlg).toContainText('עד שתהיה הסכמה');
    await noScroll(page);
    await shot(page, 'swap-manager');
    await dlg.locator('[data-send]').click();
    await expect.poll(() => st.calls.at(-1)?.path).toBe('swaps');
    expect(giver).toMatch(/^u-/);
    expect(st.calls.at(-1)?.body).toMatchObject({ team_id: 't-security', day: '2026-12-30', part: 'night', from_user_id: giver, to_user_id: 'u-oren' });
  });
  test('twelve teams and a shift of thirty turn pages, nothing scrolls', async ({ page }) => {
    await open(page, '/shift/board', { worst: true });
    await expect(board(page).locator(phone() ? '[data-day-view]' : 'section[data-week]')).toBeVisible();
    await noScroll(page);
    await shot(page, 'board-worst');
  });
  // the count of rows on a page decides which row is measured: a list that followed every measure drew itself for ever, and the page froze
  const turnAll = async (page: Page, list: Locator) => {
    const answers = () => Promise.race([
      page.evaluate(() => new Promise<string>((ok) => { requestAnimationFrame(() => requestAnimationFrame(() => ok('answers'))); })),
      new Promise<string>((ok) => { setTimeout(() => ok('frozen'), 5000); }),
    ]);
    const { width, height } = page.viewportSize()!;
    let turned = 0;
    for (let h = height; h >= 400; h -= 12) { // step by step: the height where two short rows fit and a high one does not is among them
      await page.setViewportSize({ width, height: h });
      expect(await answers(), `${h} high`).toBe('answers');
      for (const way of ['next', 'prev']) {
        const turn = list.locator(`[data-pager-${way}]:enabled`);
        for (let i = 0; i < 8 && (await turn.count()); i++) {
          await turn.first().evaluate((b: HTMLElement) => { setTimeout(() => b.click()); });
          expect(await answers(), `${h} high, ${way}`).toBe('answers');
          turned++;
        }
      }
    }
    expect(turned).toBeGreaterThan(0);
  };
  test('a day with a night of many workers turns its pages both ways at many heights', async ({ page }) => {
    test.skip(!phone(), 'one day at a time only on a phone');
    const st = await open(page, '/shift/board', { as: 'manager' });
    for (const [part, people] of Object.entries({ morning: ['u-shay'], evening: ['u-omer'], night: ['u-david', 'u-rotem', 'u-noa', 'u-yael', 'u-oren', 'u-tamar'] })) st.slots.set(`t-security 2026-12-29 ${part}`, { people, need: people.length, rev: 1 });
    await page.reload();
    await expect(board(page).locator('[data-day-view]')).toContainText('ועוד 3');
    await turnAll(page, board(page).locator('[data-day-view]'));
  });
  test('swaps with a note and without one turn their pages both ways at many heights', async ({ page }) => {
    const st = await open(page, `/shift/board${wide() ? '' : '?view=changes'}`, { as: 'manager', full: true });
    const one = st.swaps[0]!;
    st.swaps = [null, null, 'יש לי אירוע משפחתי', null, 'רופא'].map((note, i) => ({ ...one, id: `sw${i + 1}`, asked_by: one.from_user, note, state: 'waiting' }));
    await page.reload();
    await expect(board(page).locator('[data-swap]').first()).toBeVisible();
    await turnAll(page, board(page).locator('[data-swaps-card]'));
  });
  test('no team yet: one button opens the setup', async ({ page }) => {
    await open(page, '/shift/board', { teams: 0 });
    await shot(page, 'board-empty');
    await board(page).getByRole('button', { name: 'הצוות הראשון' }).click();
    await expect(board(page).locator('shift-team-setup [data-name]')).toBeVisible();
  });
});

test.describe('team', () => {
  for (const v of LOOKS) {
    test(`the people: ${v.name}`, async ({ page }) => {
      await open(page, '/shift/team', v);
      await expect(team(page).locator('[data-person]').first()).toBeVisible();
      await expect(team(page).locator('[data-cut]')).toBeVisible();
      // a name in the other script stands at the start of its line, above the team, and not at the far end
      const starts = await team(page).locator('[data-person]').first().evaluate((row) => [...row.querySelectorAll('button.open > .cut')].map((el) => {
        const words = document.createRange();
        words.selectNodeContents(el);
        const box = words.getBoundingClientRect();
        return Math.round(getComputedStyle(row).direction === 'rtl' ? box.right : box.left);
      }));
      expect(Math.abs((starts[0] ?? 0) - (starts[1] ?? 99))).toBeLessThan(6);
      await noScroll(page);
      await shot(page, `team-${v.name}`);
    });
  }
  test('long and short names, and one person', async ({ page }) => {
    await open(page, '/shift/team?team=t-security', { names: 'long' });
    await team(page).locator('[data-person] .open').nth(1).click();
    await expect(team(page).locator('[data-one-person]')).toBeVisible();
    await noScroll(page);
    await shot(page, 'team-person');
  });
  test('a new team: people, hours with the two weeks, and by name who stops and who starts being called', async ({ page }) => {
    const st = await open(page, '/shift/team');
    await team(page).locator('[data-new-team]').click();
    const dlg = team(page).locator('shift-team-setup');
    const next = () => dlg.locator('[data-next]').click();
    await expect(dlg.locator('[data-next]')).toHaveAttribute('disabled', '');
    await dlg.locator('[data-name]').fill('קבלה');
    await dlg.locator('[data-kind="doors"]').click();
    await dlg.locator('[data-pick="manager"]').selectOption('u-lior');
    if (phone()) { await noScroll(page); await shot(page, 'setup-about'); await next(); }
    for (const id of ['u-david', 'u-shay', 'u-rotem', 'u-omer', 'u-noa', 'u-yael']) await dlg.locator(`[data-user="${id}"]`).click();
    await expect(dlg.locator('[data-chosen]')).toHaveText('נבחרו 6');
    await noScroll(page);
    await shot(page, 'setup-people');
    await next();
    await expect(dlg.locator('[data-part="hours"]')).toBeVisible();
    if (phone()) { await noScroll(page); await shot(page, 'setup-hours'); await next(); }
    await expect(dlg.locator('[data-checks]')).toContainText('42 משמרות מלאות');
    await dlg.locator('[data-place-of="u-shay"]').click();
    await dlg.locator('[data-earlier]').click();
    await expect(dlg.locator('[data-place-of]').first()).toContainText('שי');
    await expect(dlg.locator('[data-part="preview"]')).toHaveAttribute('aria-busy', 'false'); // the answer of the server, not the days that wait for it
    await noScroll(page);
    await shot(page, 'setup-preview');
    await next();
    await expect(await names(dlg, 'stop')).toContainText('דנה פרץ');
    await expect(await names(dlg, 'start')).toContainText('שי כרמל');
    await expect(dlg.locator('[data-partial]')).toContainText('מי שרואה רק חלק מהמצלמות או מההתקנים יקבל רק את ההתראות עליהם.');
    await noScroll(page);
    await shot(page, 'setup-alerts');
    await next();
    await expect(team(page).locator('.toast')).toContainText('הצוות נשמר');
    expect(st.calls.at(-1)).toMatchObject({ path: 'teams', body: { name: 'קבלה', kinds: ['doors'], manager_user_id: 'u-lior', pattern: { from_day: '2026-12-30', rotate_days: 2, order: ['u-shay', 'u-david', 'u-rotem', 'u-omer', 'u-noa', 'u-yael'] } } });
  });
  test('people were told is written only when they were', async ({ page }) => {
    await open(page, '/shift/team?team=t-security&part=about', { as: 'manager' });
    await expect(team(page).locator('[data-name]')).toBeVisible();
    await team(page).locator('[data-name]').fill('אבטחה וקבלה');
    await team(page).locator('[data-save]').click();
    await expect(team(page).locator('.toast')).toHaveText('נשמר.');
  });
  test('days off of who is on the shift now: it is kept until its end unless it is marked', async ({ page }) => {
    const st = await open(page, '/shift/team?team=t-security', { as: 'manager', quiet: true, at: '2026-12-28T23:00:00Z' });
    const running = await page.evaluate(async () => (await (await fetch('/api/v1/shift/now')).json()).teams[0].slot.people[0].user_id as string);
    await turnTo(team(page), team(page).locator(`[data-person="${running}"]`));
    await team(page).locator(`[data-person="${running}"] .open`).click();
    await team(page).locator('[data-absence]').click();
    const dlg = team(page).locator('shift-person-dialog');
    await expect(dlg.locator('[data-running]')).toContainText('במשמרת עכשיו');
    await expect(dlg.locator('[data-save]')).toHaveText('שמירה');
    await dlg.locator('[data-from-running]').click();
    await noScroll(page);
    await shot(page, 'absence-running');
    await dlg.locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toMatchObject({ user_id: running, from_running: true, dry_run: false });
    await expect(team(page).locator('.toast')).not.toContainText('הודעה');
  });
  test('the key to the settings opens the part of the teams', async ({ page }) => {
    test.skip(phone(), 'the key is not on a phone');
    await open(page, '/shift/team');
    await team(page).locator('[data-settings]').click();
    await expect(page.locator('shift-area-settings')).toBeVisible();
  });
  test('a new team does not go on without a manager, and says why', async ({ page }) => {
    await open(page, '/shift/team');
    await team(page).locator('[data-new-team]').click();
    const dlg = team(page).locator('shift-team-setup');
    await dlg.locator('[data-name]').fill('קבלה');
    if (!phone()) await dlg.locator('[data-user="u-david"]').click();
    await expect(dlg).toContainText('צריך לבחור מי מנהל את הצוות');
    await expect(dlg.locator('[data-next]')).toHaveAttribute('disabled', '');
    await dlg.locator('[data-pick="manager"]').selectOption('u-lior');
    await expect(dlg.locator('[data-next]')).not.toHaveAttribute('disabled');
  });
  test('with more users than one page holds, the manager and the replacement are found by name', async ({ page }) => {
    const st = await open(page, '/shift/team?team=t-security', { many: true });
    await team(page).locator('[data-person="u-tamar"] .open').click();
    await team(page).locator('[data-leave]').click();
    const leave = team(page).locator('shift-person-dialog');
    await leave.locator('[data-mode="replace"]').click();
    await leave.locator('[data-pick-search]').locator('input').fill('תמיר 60');
    await leave.locator('[data-pick="successor"]').selectOption('תמיר 60');
    await noScroll(page);
    await shot(page, 'leave-replace-search');
    await leave.locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toMatchObject({ mode: 'replace', replace_with: 'תמיר 60', dry_run: false });
    await page.goto(url('/shift/team', 'classic', 'light'));
    await team(page).locator('[data-new-team]').click();
    const dlg = team(page).locator('shift-team-setup');
    await expect(dlg.locator('[data-pick-more]')).toContainText('50');
    await dlg.locator('[data-pick-search]').locator('input').fill('תמיר 59');
    await dlg.locator('[data-pick="manager"]').selectOption('תמיר 59');
    await dlg.locator('[data-pick-search]').locator('input').fill('');
    await expect(dlg.locator('[data-pick="manager"]')).toHaveValue('תמיר 59');
    await noScroll(page);
    await shot(page, 'setup-many-users');
  });
  test('the hours of a team are changed, and a save by somebody else keeps what was typed', async ({ page }) => {
    const st = await open(page, '/shift/team?team=t-security&part=hours', { race: true });
    await expect(team(page).locator('[data-save]')).toHaveAttribute('disabled', '');
    await team(page).locator('[data-need="night"]').getByRole('button', { name: /יותר/ }).click();
    if (!phone()) await expect(team(page).locator('[data-part="preview"]')).toHaveAttribute('aria-busy', 'false');
    await noScroll(page);
    await shot(page, 'team-hours');
    await team(page).locator('[data-save]').click();
    await expect(team(page).getByRole('alert')).toContainText('מישהו שינה');
    await again(team(page).locator('[data-save]'));
    await expect(team(page).locator('.toast')).toContainText('נשמר');
    expect(st.calls.filter((c) => c.path.endsWith('/pattern')).at(-1)?.body).toMatchObject({ revision: 5, pattern: { parts: [{ need: 3 }, { need: 2 }, { need: 2 }] } });
  });
  test('the second save after somebody else saved does not take back what they changed', async ({ page }) => {
    const st = await open(page, '/shift/team?team=t-security&part=about');
    await team(page).locator('[data-name]').fill('אבטחה ושמירה');
    const own = st.teams.find((t) => t.id === 't-security');
    Object.assign(own ?? {}, { kinds: [...(own?.kinds ?? []), 'temperature'], revision: 5 });
    await team(page).locator('[data-save]').click();
    await expect(team(page).getByRole('alert')).toContainText('מישהו שינה');
    await noScroll(page);
    if (phone()) await team(page).locator('[data-go-on]').click(); // on a phone it stands in place of the form
    await expect(team(page).locator('[data-kind="temperature"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(team(page).locator('[data-name]')).toHaveValue('אבטחה ושמירה');
    await again(team(page).locator('[data-save]'));
    await expect(team(page).locator('.toast')).toContainText('נשמר');
    expect(st.calls.at(-1)?.body).toEqual({ revision: 5, name: 'אבטחה ושמירה' });
    expect(own?.kinds).toContain('temperature');
  });
  test('two managers renamed the team and changed its hours: each one is chosen', async ({ page }) => {
    const st = await open(page, '/shift/team?team=t-security&part=about');
    await team(page).locator('[data-name]').fill('אבטחה ושמירה');
    const own = st.teams.find((t) => t.id === 't-security');
    Object.assign(own ?? {}, { name: 'אבטחה, בניין צפוני', backup: 'u-noa', revision: 5 });
    await team(page).locator('[data-save]').click();
    const both = team(page).locator('[data-conflict="name"]');
    await expect(both.locator('[data-take="mine"]')).toContainText('אבטחה ושמירה');
    await expect(both.locator('[data-take="now"]')).toContainText('אבטחה, בניין צפוני');
    await expect(team(page).locator('[data-changed-by-other]')).toContainText('גיבוי');
    await expect(team(page).getByRole('alert')).toHaveCount(0); // not "save again" while a choice waits
    await expect(team(page).locator('[data-save]')).toHaveAttribute('disabled', '');
    await shot(page, 'team-two-people');
    await noScroll(page);
    await both.locator('[data-take="now"]').click();
    if (phone()) await team(page).locator('[data-go-on]').click();
    await expect(team(page).locator('[data-name]')).toHaveValue('אבטחה, בניין צפוני');
    await expect(team(page).locator('[data-save]')).toHaveAttribute('disabled', ''); // nothing of one's own is left to save
    expect(own?.name).toBe('אבטחה, בניין צפוני');
  });
  test('a worker is never added to the team that was open before, when the chosen one could not be read', async ({ page }) => {
    const st = await open(page, '/shift/team?team=t-security&part=hours');
    await expect(team(page).locator('[data-need="night"]')).toBeVisible();
    st.fail.add('teams/t-care');
    await page.goto(url('/shift/team?team=t-care', 'classic', 'light'));
    await team(page).locator('[data-add]').click();
    await expect(team(page).locator('.toast')).not.toBeEmpty();
    await expect(team(page).locator('[data-add-dialog]')).toHaveCount(0);
    expect(st.calls.filter((c) => c.path.includes('members'))).toEqual([]);
    st.fail.clear();
    await team(page).locator('[data-add]').click();
    await expect(team(page).locator('[data-add-dialog]')).toHaveAttribute('subheading', 'אחזקה');
  });
  test('what a team receives, and who is called because of it', async ({ page }) => {
    const st = await open(page, '/shift/team?team=t-security&part=about', { marked: true });
    await expect(team(page).locator('[data-close-team]')).toBeVisible();
    await noScroll(page);
    await shot(page, 'team-about');
    await page.goto(url('/shift/team?team=t-security&part=alerts', 'classic', 'light'));
    await expect(team(page).locator('[data-marked] a')).toHaveAttribute('href', '#/system/notifications?mark=door.emergency.started');
    await expect(await names(team(page), 'unseen')).toContainText('עידו רז');
    const take = team(page).locator('[data-take]');
    await expect(take).toHaveValue('');
    await take.fill('90');
    await take.blur();
    await expect(take).toHaveValue('60');
    await team(page).locator('[data-save]').click();
    await expect(team(page).locator('.toast')).toContainText('נשמר');
    expect(st.calls.at(-1)).toMatchObject({ method: 'PUT', path: 'teams/t-security', body: { take_minutes: 60, revision: 4 } });
    await take.fill('');
    await take.blur();
    await team(page).locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toEqual({ take_minutes: null, revision: 5 });
    await noScroll(page);
    await shot(page, 'team-alerts');
  });
  test('the names are of whoever may see such alerts at all: whoever sees some of the cameras receives theirs only, and it is written', async ({ page }) => {
    if (phone()) await page.setViewportSize({ width: 390, height: 667 }); // the fullest case: three lists and the marked alerts on a low phone
    for (const en of [false, true]) {
      if (en) await page.goto('about:blank'); // another hash alone does not load the page again in its language
      await open(page, '/shift/team?team=t-security&part=alerts', { marked: true, en });
      for (const id of ['start', 'unseen', 'stop'] as const) { // the last one is the longest: it has a sentence of its own
        await expect(await names(team(page), id)).toBeVisible();
        await noScroll(page);
      }
      await expect(team(page).locator('[data-marked]')).toBeVisible();
      await expect(team(page).locator('[data-partial]')).toContainText(en ? 'Whoever sees only some of the cameras or devices will receive only the alerts about them.' : 'מי שרואה רק חלק מהמצלמות או מההתקנים יקבל רק את ההתראות עליהם.');
      if (phone()) {
        const save = await team(page).locator('[data-save]').boundingBox();
        const last = await team(page).locator('[data-marked]').boundingBox();
        expect((last?.y ?? 0) + (last?.height ?? 0), 'nothing lies under the save button').toBeLessThanOrEqual(save?.y ?? 0);
      }
      await shot(page, `team-alerts-partial-${en ? 'en' : 'he'}`);
    }
  });
  test('a server without the alerts of a shift says so and does not block', async ({ page }) => {
    await open(page, '/shift/team?team=t-security&part=alerts', { noAlerts: true });
    await expect(team(page).locator('[data-part="alerts"]')).toContainText('עוד לא מעביר');
  });
  test('days off, leaving the team and WhatsApp', async ({ page }) => {
    const st = await open(page, '/shift/team?team=t-security');
    const row = team(page).locator('[data-person="u-tamar"]');
    await row.locator('.open').click();
    await team(page).locator('[data-absence]').click();
    const dlg = team(page).locator('shift-person-dialog');
    await expect(dlg.locator('[data-moves] li')).toHaveCount(2);
    await dlg.locator('[data-moves] select').first().selectOption('u-oren');
    await noScroll(page);
    await shot(page, 'absence');
    await dlg.locator('[data-save]').click();
    await expect(team(page).locator('.toast')).toContainText('ההיעדרות נשמרה');
    expect(st.calls.at(-1)?.body).toMatchObject({ user_id: 'u-tamar', dry_run: false, replacements: [{ user_id: 'u-oren', version: 'v0' }, { user_id: 'u-yael' }] });
    if (phone()) await row.locator('.open').click();
    await team(page).locator('[data-leave]').click();
    await expect(dlg.locator('[data-moves] li')).toHaveCount(2);
    await noScroll(page);
    await shot(page, 'leave');
    await dlg.locator('[data-mode="empty"]').click();
    await dlg.locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toMatchObject({ mode: 'empty', dry_run: false, replacements: null });
    await team(page).locator('[data-connect="u-ido"]').click();
    await dlg.locator('[data-phone]').fill('050-000-0000');
    await noScroll(page);
    await shot(page, 'whatsapp');
    await dlg.locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)).toMatchObject({ path: 'people/u-ido/whatsapp', body: { phone: '050-000-0000' } });
  });
  test('leaving the team in the middle of a shift: the running shift is kept until its end unless it is marked', async ({ page }) => {
    const st = await open(page, '/shift/team?team=t-security');
    const leave = async (id: string) => {
      await team(page).locator(`[data-person="${id}"] .open`).click();
      await team(page).locator('[data-leave]').click();
    };
    const dlg = team(page).locator('shift-person-dialog');
    await leave('u-david');
    await expect(dlg.locator('[data-running]')).toContainText('15:00');
    await expect(dlg.locator('[data-alone]')).toHaveCount(0);
    await expect(dlg.locator('[data-from-running]')).toHaveJSProperty('checked', false);
    await noScroll(page);
    await shot(page, 'leave-running');
    await dlg.locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toMatchObject({ dry_run: false, from_running: false });
    await expect(team(page).locator('.toast')).toContainText('נשאר עד 15:00');
    await page.goto(url('/shift/team?team=t-care', 'classic', 'light'));
    await leave('u-gil');
    await expect(dlg.locator('[data-alone]')).toContainText('אין במשמרת הזו אף אחד נוסף');
    await dlg.locator('[data-from-running]').click();
    await expect(dlg.locator('[data-running]')).toContainText('נגמר עם השמירה');
    await expect(dlg.locator('[data-running]')).not.toContainText('נשאר עד');
    await noScroll(page);
    await shot(page, 'leave-running-alone');
    await dlg.locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toMatchObject({ dry_run: false, from_running: true });
  });
  test('leaving the team says nothing of a running shift to who is not on it', async ({ page }) => {
    const st = await open(page, '/shift/team?team=t-security');
    await team(page).locator('[data-person="u-tamar"] .open').click();
    await team(page).locator('[data-leave]').click();
    const dlg = team(page).locator('shift-person-dialog');
    await expect(dlg.locator('[data-moves] li')).toHaveCount(2);
    await expect(dlg.locator('[data-running]')).toHaveCount(0);
    await dlg.locator('[data-save]').click();
    await expect.poll(() => st.calls.at(-1)?.body.dry_run).toBe(false);
    expect(st.calls.at(-1)?.body.from_running).toBeUndefined();
  });
  test('after a restore: who has no account here is marked, and a team without anybody says where its alerts go', async ({ page }) => {
    await open(page, '/shift/team', { unlinked: true });
    await expect(team(page).locator('[data-person="u-lior"]')).toContainText('אין חשבון במערכת הזו');
    await noScroll(page);
    await shot(page, 'team-unlinked');
    await page.goto(url('/shift/team?team=t-security&part=alerts', 'classic', 'light'));
    await expect(team(page).locator('[data-uncovered]')).toContainText('בלי הצוות');
  });
  test('a worker reads the people and changes nothing', async ({ page }) => {
    await open(page, '/shift/team?team=t-security', { as: 'worker' });
    await expect(team(page).locator('[data-person]').first()).toBeVisible();
    for (const x of ['[data-connect]', '[data-absence]', '[data-leave]', '[data-new-team]', '[data-add]', '[data-hours]']) await expect(team(page).locator(x)).toHaveCount(0);
  });
  test('a worker reads how alerts reach them, and of the others not even that nothing is connected', async ({ page }) => {
    await open(page, '/shift/team?team=t-security', { as: 'worker' });
    const list = team(page).locator('[data-people]');
    await expect(list.locator('[data-person="u-omer"]')).toBeVisible();
    await expect(list.locator('[data-person="u-omer"] .wa .tag')).toHaveCount(0);
    await expect(list).not.toContainText('לא מחובר');
    await expect(list.locator('h2')).not.toContainText('וואטסאפ'); // no sum of what is not told
    await expect(list.locator('[data-cut]')).toHaveCount(0);
    await list.locator('[data-person="u-omer"] .open').click();
    const one = team(page).locator('[data-one-person="u-omer"]');
    await expect(one).toBeVisible();
    await expect(one.locator('.way')).toHaveCount(0);
    await expect(one).not.toContainText('איך ההתראה מגיעה');
    await noScroll(page);
    await settle(page);
    if (phone()) expect((await one.boundingBox())?.width ?? 0).toBeGreaterThan(330); // the card fills the phone
    await shot(page, 'team-worker');
  });
});

test.describe('an alert that goes on waking everybody', () => {
  const rule = { id: 'r1', name: 'תנועה בלילה בחניון', description: '', enabled: true, owner: 'local', ha_automation_id: null, trigger: { types: ['motion'], sources: [], severity_min: 'info' }, scope: { site_ids: [], building_ids: [], floor_ids: [], zone_ids: [], camera_ids: [], entity_ids: [] }, window: { days: [], from: null, to: null }, cooldown_s: 60, actions: [{ kind: 'notify', message: '' }], hidden_cameras: 0, revision: 1, last_fired_at: null, alerts: { open: 0, total: 0 }, created_by_username: null, updated_by_username: null, updated_at: NOW };
  const reply = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  test('the mark beside an alert rule is off, is saved with the other settings, and stays', async ({ page }) => {
    const st = await installShiftArea(page, { race: true });
    await page.route('**/api/v1/rules', (r) => r.fulfill(reply({ rules: [rule], types: ['motion'], sources: [], days: [] })));
    await page.route('**/api/v1/rules/alerts**', (r) => r.fulfill(reply({ alerts: [], unacked: 0 })));
    await page.goto(url('/investigate/rules?mark=rule%3Ar1', 'classic', 'light'));
    const box = page.locator('sw-app investigate-rules shift-ring-mark sw-checkbox');
    await expect(box).toHaveJSProperty('checked', false);
    await box.click();
    await expect(box).toHaveJSProperty('checked', true); // the first save met somebody else's
    await expect.poll(() => st.calls.filter((c) => c.path === 'settings').map((c) => c.body.revision)).toEqual([1, 2]);
    expect(st.calls.at(-1)?.body).toMatchObject({ revision: 2, alerts: { ring_everyone: ['rule:r1'] } });
    await shot(page, 'ring-rule');
  });
  for (const read of ['answers', 'fails'] as const) {
    test(`a mark that was not saved shows what the server keeps and says so until it is closed: the read after it ${read}`, async ({ page }) => {
      const st = await installShiftArea(page);
      await page.route('**/api/v1/rules', (r) => r.fulfill(reply({ rules: [rule], types: ['motion'], sources: [], days: [] })));
      await page.route('**/api/v1/rules/alerts**', (r) => r.fulfill(reply({ alerts: [], unacked: 0 })));
      let down = false;
      const cut: string[] = [];
      await page.route('**/api/v1/shift/settings', (r) => {
        const method = r.request().method();
        if (!down || (method === 'GET' && read === 'answers')) return r.fallback();
        cut.push(method);
        return r.abort();
      });
      await page.goto(url('/investigate/rules', 'classic', 'light'));
      const mark = page.locator('sw-app investigate-rules shift-ring-mark');
      const box = mark.locator('sw-checkbox');
      const said = mark.getByRole('alert');
      await expect(box).toHaveJSProperty('checked', false);
      for (const kept of [false, true]) {
        down = true;
        cut.length = 0;
        await box.click();
        await expect(said).toBeVisible();
        await expect.poll(() => cut.slice(0, 2)).toEqual(read === 'fails' ? ['PUT', 'GET'] : ['PUT']);
        await expect(box).toHaveJSProperty('disabled', false);
        await expect(box).toHaveJSProperty('checked', kept);
        await settle(page);
        await expect(said).toBeVisible(); // it does not go by itself
        if (!kept) await shot(page, `ring-lost-${read}`);
        await said.getByRole('button').click();
        await expect(said).toHaveCount(0);
        await expect(box).toHaveJSProperty('checked', kept);
        await expect(box.getByRole('checkbox')).toBeFocused();
        down = false;
        await box.click(); // the same page, not opened again
        await expect.poll(() => st.settings.alerts.ring_everyone).toEqual(kept ? [] : ['rule:r1']);
        await expect(box).toHaveJSProperty('checked', !kept);
        await expect(said).toHaveCount(0);
      }
    });
  }
  /** Two rules, and only the first goes on waking everybody. The answer of the list is `now.rules`. */
  const two = async (page: Page, mark = '') => {
    const st = await installShiftArea(page);
    st.settings.alert_choices.push({ ...st.settings.alert_choices[1], key: 'rule:r2', name: 'דלת המחסן' });
    st.settings.alerts.ring_everyone = ['rule:r1'];
    for (const c of st.settings.alert_choices) c.on = c.key === 'rule:r1';
    const now = { rules: [rule, { ...rule, id: 'r2', name: 'דלת המחסן' }] };
    await page.route('**/api/v1/rules', (r) => r.fulfill(reply({ rules: now.rules, types: ['motion'], sources: [], days: [] })));
    await page.route('**/api/v1/rules/alerts**', (r) => r.fulfill(reply({ alerts: [], unacked: 0 })));
    await page.goto(url(`/investigate/rules${mark}`, 'classic', 'light'));
    const row = (id: string) => page.locator(`sw-app investigate-rules [data-rule-row][data-rule-id="${id}"]`);
    const box = (id: string) => row(id).locator('shift-ring-mark sw-checkbox');
    await expect(box('r1')).toHaveJSProperty('checked', true);
    await expect(box('r2')).toHaveJSProperty('checked', false);
    return { st, now, row, box };
  };
  test('a marked rule that is deleted does not leave its mark on the next one, and what a row says stays with it', async ({ page }) => {
    const { now, row, box } = await two(page);
    await page.route('**/api/v1/shift/settings', (r) => (r.request().method() === 'PUT' ? r.abort() : r.fallback()));
    await box('r2').click();
    await expect(row('r2').getByRole('alert')).toBeVisible();
    await page.route('**/api/v1/rules/r1', (r) => { now.rules = now.rules.filter((x) => x.id !== 'r1'); return r.fulfill({ status: 204, body: '' }); });
    await row('r1').locator('[data-rule-delete]').click();
    await page.locator('sw-app investigate-rules [data-rule-delete-confirm]').click();
    await expect(row('r1')).toHaveCount(0);
    await settle(page);
    await expect(box('r2')).toHaveJSProperty('checked', false);
    await expect(row('r2').getByRole('alert')).toBeVisible();
    await shot(page, 'ring-deleted');
  });
  test('when the order of the rules changes, every mark stays with its rule', async ({ page }) => {
    const { now, row, box } = await two(page);
    await page.route('**/api/v1/rules/r1', (r) => { now.rules = [now.rules[1], now.rules[0]]; return r.fulfill(reply(rule)); });
    await row('r1').locator('[data-rule-toggle]').click();
    await expect.poll(() => page.locator('sw-app investigate-rules [data-rule-row]').evaluateAll((all) => all.map((el) => el.getAttribute('data-rule-id')))).toEqual(['r2', 'r1']);
    await settle(page);
    await expect(box('r1')).toHaveJSProperty('checked', true);
    await expect(box('r2')).toHaveJSProperty('checked', false);
  });
  test('the page goes to the mark of its link once: another mark that is saved keeps the page where it is', async ({ page }) => {
    const { st, row, box } = await two(page, '?mark=rule%3Ar1');
    await expect(box('r1').getByRole('checkbox')).toBeFocused();
    const went = await row('r1').locator('shift-ring-mark').evaluateHandle((el) => {
      const n = { times: 0 };
      el.scrollIntoView = () => { n.times += 1; };
      return n;
    });
    await box('r2').click();
    await expect.poll(() => st.settings.alerts.ring_everyone).toEqual(['rule:r1', 'rule:r2']);
    await expect(box('r2')).toHaveJSProperty('disabled', false);
    await expect(box('r2')).toHaveJSProperty('checked', true);
    await settle(page);
    expect(await went.evaluate((n) => n.times)).toBe(0);
    await expect(box('r1').getByRole('checkbox')).not.toBeFocused();
  });
  test('a rule that was written now has its mark without opening the page again', async ({ page }) => {
    const { st, now, row, box } = await two(page);
    await page.route('**/api/v1/rules', (r) => {
      if (r.request().method() !== 'POST') return r.fallback();
      now.rules = [...now.rules, { ...rule, id: 'r3', name: 'שער הספקים' }];
      st.settings.alert_choices.push({ ...st.settings.alert_choices[1], key: 'rule:r3', name: 'שער הספקים', on: false });
      return r.fulfill(reply(now.rules.at(-1)));
    });
    await page.locator('sw-app investigate-rules [data-rule-new]').click();
    await page.locator('sw-app investigate-rules [data-rule-name]').fill('שער הספקים');
    await page.locator('sw-app investigate-rules [data-rule-save]').click();
    await expect(row('r3')).toBeVisible();
    await expect(box('r3')).toHaveJSProperty('checked', false);
    await box('r3').click();
    await expect.poll(() => st.settings.alerts.ring_everyone).toEqual(['rule:r1', 'rule:r3']);
  });
  test('a mark that is given another alert shows the state of that one', async ({ page }) => {
    const { row } = await two(page);
    const mark = row('r1').locator('shift-ring-mark');
    await mark.evaluate((el) => { (el as HTMLElement & { key: string }).key = 'rule:r2'; });
    await expect(mark.locator('sw-checkbox')).toHaveJSProperty('checked', false);
    await expect(mark).toBeVisible();
  });
  test('without a team there is no mark', async ({ page }) => {
    await installShiftArea(page, { teams: 0 });
    await page.route('**/api/v1/rules', (r) => r.fulfill(reply({ rules: [rule], types: ['motion'], sources: [], days: [] })));
    await page.route('**/api/v1/rules/alerts**', (r) => r.fulfill(reply({ alerts: [], unacked: 0 })));
    await page.goto(url('/investigate/rules', 'classic', 'light'));
    await expect(page.locator('sw-app investigate-rules [data-rule-row]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('sw-app investigate-rules shift-ring-mark sw-checkbox')).toHaveCount(0);
    await expect(page.locator('sw-app investigate-rules shift-ring-mark')).toBeHidden();
  });
  /** The marks that take a place on the page of the notifications: one that draws nothing leaves none, also not a gap. */
  const placed = (page: Page) => page.locator('sw-app system-notifications shift-ring-mark').evaluateAll((all) => all.filter((el) => getComputedStyle(el).display !== 'none').map((el) => el.getAttribute('key')));
  test('without a team the rows of the alerts are as they were, with no room for a mark', async ({ page }) => {
    await open(page, '/system/notifications', { teams: 0 });
    await expect(page.locator('sw-app system-notifications [data-pol-row]').first()).toBeVisible();
    await expect(page.locator('sw-app system-notifications shift-ring-mark').first()).toBeAttached();
    await expect.poll(() => placed(page)).toEqual([]);
  });
  test('a link to the mark of an alert brings its row into view, and only an alert of a shift has one', async ({ page }) => {
    await open(page, '/system/notifications?mark=opening.left_open');
    const box = page.locator('sw-app system-notifications shift-ring-mark[key="opening.left_open"] sw-checkbox');
    await expect(box).toBeVisible();
    await expect(box).toBeInViewport();
    await expect.poll(() => placed(page)).toEqual(['opening.left_open']);
    await shot(page, 'ring-alert');
  });
  /** The critical alerts that can go to a shift, as the server lists them: tests/test_shift_alerts_2820.py of the backend fails when this file is behind. */
  const critical = JSON.parse(fs.readFileSync(fileURLToPath(new URL('./fixtures/shift-critical-alerts.json', import.meta.url)), 'utf8')) as NonNullable<AreaOpts['sources']>;
  const bare = (page: Page) => page.locator('sw-app system-notifications [data-mark-row]');
  for (const en of [false, true]) {
    test(`every critical alert of a shift can be marked, and a row without controls has its name and its mark: ${en ? 'en' : 'he'}`, async ({ page }) => {
      const st = await open(page, '/system/notifications', { sources: critical, en, dark: en });
      await expect.poll(async () => [...new Set(await placed(page))].sort()).toEqual([...critical.map((s) => s.key), 'opening.left_open'].sort());
      expect(await bare(page).count()).toBeGreaterThan(20);
      await expect(bare(page).locator('sw-toggle, sw-segmented, sw-field, select, .ch')).toHaveCount(0);
      const row = bare(page).filter({ has: page.locator('shift-ring-mark[key="door.emergency.started"]') });
      await expect(row).toContainText('מצב חירום בדלתות');
      const out = await bare(page).evaluateAll((all) => all.filter((el) => {
        const box = el.getBoundingClientRect();
        const name = el.querySelector('b')!;
        const inside = (x: Element) => { const b = x.getBoundingClientRect(); return b.width > 0 && b.left >= Math.max(box.left, 0) - 1 && b.right <= Math.min(box.right, innerWidth) + 1 && b.top >= box.top - 1 && b.bottom <= box.bottom + 1; };
        return name.scrollWidth > name.clientWidth + 1 || !inside(name) || !inside(el.querySelector('shift-ring-mark')!);
      }).map((el) => el.getAttribute('data-mark-row')));
      expect(out).toEqual([]);
      await row.locator('sw-checkbox').click();
      await expect.poll(() => st.settings.alerts.ring_everyone).toEqual(['door.emergency.started']);
      await expect(row.locator('sw-checkbox')).toHaveJSProperty('checked', true);
      await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await shot(page, `ring-critical-${en ? 'en' : 'he'}`);
      await bare(page).filter({ has: page.locator('shift-ring-mark[key="generator.overspeed"]') }).evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await shot(page, `ring-generator-${en ? 'en' : 'he'}`);
    });
  }
  test('without a team no row is added for a mark', async ({ page }) => {
    await open(page, '/system/notifications', { sources: critical, teams: 0 });
    await expect(page.locator('sw-app system-notifications [data-pol-row]').first()).toBeVisible();
    await expect(bare(page).first()).toBeAttached();
    await expect.poll(() => bare(page).evaluateAll((all) => all.filter((el) => getComputedStyle(el).display !== 'none').length)).toBe(0);
  });
});

test.describe('settings', () => {
  for (const v of LOOKS) {
    test(`who writes and closes, rest and alerts: ${v.name}`, async ({ page }) => {
      const st = await open(page, '/system/shift', v);
      const at = page.locator('sw-app system-shift');
      await expect(at.locator('sw-page')).toHaveAttribute('heading', v.en ? 'Shift' : 'משמרת');
      await expect(page.locator('sw-app system-security')).toHaveCount(0);
      const summary = at.locator('[data-card="summary"]'); // the third card of the approved picture leads to the summary and the handover
      await expect(summary).toContainText(v.en ? 'Shift summary and handover' : 'סיכום ומסירת משמרת');
      await expect(at.locator('shift-settings-form')).toBeHidden();
      await summary.locator('[data-open-summary]').click();
      await expect(page).toHaveURL(/#\/system\/shift\?pane=summary$/);
      await expect(at.locator('sw-page')).toHaveAttribute('heading', v.en ? 'Shift summary and handover' : 'סיכום ומסירת משמרת');
      await expect(at.locator('shift-settings-form')).toBeVisible();
      await expect(at.locator('shift-area-settings')).toBeHidden();
      await noScroll(page);
      await shot(page, `settings-page-${v.name}`);
      await at.locator('sw-page [data-page-back]').click();
      await expect(page).toHaveURL(/#\/system\/shift$/);
      const cards = at.locator('shift-area-settings');
      const pane = async (n: number) => { if (!wide()) await cards.locator('[data-area-panes]').getByRole('button').nth(n).click(); };
      /** The page itself does not scroll either: the whole card and the save button stand above the bottom bar. */
      const whole = async () => {
        await settle(page);
        const save = await cards.locator('[data-area-save]').boundingBox();
        const bar = phone() ? await page.evaluate(() => parseFloat(document.querySelector('sw-app')?.style.getPropertyValue('--sw-bottomnav-h') ?? '') || 0) : 0;
        expect((save?.y ?? 1e6) + (save?.height ?? 0), 'the save button stands above the bottom bar').toBeLessThanOrEqual((page.viewportSize()?.height ?? 0) - bar);
      };
      await expect(cards.locator('[data-setting="remind_workers"]')).toBeVisible();
      await whole();
      await shot(page, `settings-${v.name}`);
      await pane(1); // who ends a shift stands with who writes and closes events (SHIFT-FOLLOWUPS-2850)
      await expect(cards.locator('[data-setting="end_by"]')).toBeVisible();
      await whole();
      if (!wide()) await shot(page, `settings-events-${v.name}`);
      await cards.locator('[data-setting="end_by"]').getByRole('button').last().click();
      await cards.locator('[data-may="backup.record"]').click();
      await pane(2);
      await whole();
      await cards.locator('[data-setting="rest_hours"]').getByRole('button').last().click();
      await shot(page, `settings-alerts-${v.name}`);
      await cards.locator('[data-area-save]').click();
      await expect.poll(() => st.calls.at(-1)?.path).toBe('settings');
      expect(st.calls.at(-1)?.body).toMatchObject({ revision: 1, end_by: 'manager', rest: { warn: true, hours: 12 }, events: { record: { backup: true }, close: { backup: false } } });
    });
  }
});

test('the second save of the settings does not take back what somebody else saved', async ({ page }) => {
  const st = await open(page, '/system/shift');
  const cards = page.locator('sw-app system-shift shift-area-settings');
  if (!wide()) await cards.locator('[data-area-panes]').getByRole('button').last().click();
  await cards.locator('[data-setting="rest_hours"]').getByRole('button').last().click();
  Object.assign(st.settings, { tell_changes: false, revision: 2 });
  await cards.locator('[data-area-save]').click();
  const said = cards.locator('.bar [role="status"]');
  await expect(said).toContainText('מישהו שינה');
  await expect(cards.locator('[data-changed-by-other]')).toContainText('כבוי');
  await expect(cards.locator('[data-area-save]')).not.toHaveAttribute('disabled');
  await noScroll(page);
  await cards.locator('[data-area-save]').click();
  await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 2, rest: { warn: true, hours: 12 } });
  expect(st.settings.tell_changes).toBe(false);
});
test('the manager of a team is told that nobody is on shift for a task: a switch of its own', async ({ page }) => {
  const st = await open(page, '/system/shift');
  const cards = page.locator('sw-app system-shift shift-area-settings');
  const key = cards.locator('[data-setting="tell_nobody"]');
  await expect(key).toBeVisible();
  await noScroll(page);
  await shot(page, 'settings-tell-nobody');
  await key.click();
  await cards.locator('[data-area-save]').click();
  await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 1, tasks: { tell_nobody: false } }); // 'נשמר' stands in "was not saved" as well
});
test('two people changed the hours of rest: both are shown, and one is chosen', async ({ page }) => {
  const st = await open(page, '/system/shift');
  const cards = page.locator('sw-app system-shift shift-area-settings');
  if (!wide()) await cards.locator('[data-area-panes]').getByRole('button').last().click();
  await cards.locator('[data-setting="rest_hours"]').getByRole('button').last().click();
  Object.assign(st.settings, { rest: { warn: true, hours: 9 }, revision: 2 });
  await cards.locator('[data-area-save]').click();
  const both = cards.locator('[data-conflict="hours"]');
  await expect(both.locator('[data-take="now"]')).toContainText('9');
  await expect(both.locator('[data-take="mine"]')).toContainText('12');
  await expect(cards.locator('[data-area-save]')).toHaveAttribute('disabled', '');
  await noScroll(page);
  await shot(page, 'settings-two-people');
  await expect(cards.locator('.bar [data-bad]')).toHaveCount(0); // nothing failed: a choice is waiting
  await both.locator('[data-take="mine"]').click();
  await cards.locator('[data-area-save]').click();
  await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 2, rest: { warn: true, hours: 12 } });
});

test('what was changed and not saved waits while the summary is open', async ({ page }) => {
  await open(page, '/system/shift');
  const cards = page.locator('sw-app system-shift shift-area-settings');
  const key = cards.locator('[data-setting="tell_nobody"]');
  await key.click();
  await cards.locator('[data-open-summary]').click();
  await expect(cards).toBeHidden();
  await page.goBack();
  await expect(cards.locator('.bar [role="status"]')).toContainText('יש שינויים שלא נשמרו');
  await expect(key).toHaveJSProperty('checked', false);
});
test('the settings of the shift stand in the settings as a page of their own; the old address leads there', async ({ page }) => {
  await open(page, '/system/security/shift?pane=summary');
  await expect(page).toHaveURL(/#\/system\/shift\?pane=summary$/);
  await expect(page.locator('sw-app system-shift shift-settings-form')).toBeVisible();
  await page.goto(url('/system/shift', 'classic', 'light'));
  await expect(page.locator('sw-app system-shift shift-area-settings')).toBeVisible();
  if (wide()) {
    await expect(page.locator('sw-app a[href="#/system/shift"]').filter({ visible: true })).toHaveCount(2); // the row above and the list beside
    await expect(page.locator('sw-app a[href="#/system/security/shift"]')).toHaveCount(0);
  }
});

test.describe('the steps of an alert', () => {
  const at = '/system/notifications?section=esc';
  const card = (p: Page) => p.locator('sw-app shift-escalation');
  /** On a phone the two columns are two parts. */
  const seeNow = async (p: Page) => { if (phone()) await card(p).locator('[data-part]').getByText('כך זה יוצא עכשיו').click(); };
  for (const v of LOOKS) {
    test(`three steps, each with its people, and how it goes out now: ${v.name}`, async ({ page }) => {
      await open(page, at, v);
      await expect(card(page).locator('[data-step]')).toHaveCount(3);
      await expect(card(page).locator('[data-now] [data-line]')).toHaveCount(4); // three steps and the stop
      if (!v.en) {
        await expect(card(page).locator('[data-now]')).toContainText('14:05');
        await expect(card(page).locator('[data-now]')).toContainText('14:10');
        await expect(card(page).locator('[data-now]')).toContainText('ליאור חן');
        await expect(card(page).locator('[data-locked]')).toHaveCount(2);
      }
      // what is chosen is read whole, beside the arrow of the box
      expect(await card(page).locator('[data-step] select').evaluateAll((all) => all.filter((el): el is HTMLSelectElement => el instanceof HTMLSelectElement).filter((el) => {
        const s = getComputedStyle(el);
        const pen = document.createElement('canvas').getContext('2d');
        if (!pen) return true;
        pen.font = s.font;
        return pen.measureText(el.selectedOptions[0]?.text ?? '').width > el.clientWidth - Number.parseFloat(s.paddingLeft) - Number.parseFloat(s.paddingRight) - 16;
      }).map((el) => el.selectedOptions[0]?.text))).toEqual([]);
      await noScroll(page);
      await shot(page, `steps-${v.name}`);
      if (phone() && !v.en) {
        await seeNow(page);
        await noScroll(page);
        await shot(page, `steps-now-${v.name}`);
      }
    });
  }
  test('the minutes and the people are saved at once; a role that moves leaves its place to the other', async ({ page }) => {
    const st = await open(page, at);
    await card(page).locator('[data-step="1"] need-stepper').getByRole('button').last().click();
    await expect.poll(() => st.calls.at(-1)?.body.steps).toEqual([{ after: 0, to: 'shift', users: [] }, { after: 6, to: 'backup', users: [] }, { after: 10, to: 'managers', users: [] }]);
    await expect(card(page).locator('[data-now]')).toContainText('14:11');
    await card(page).locator('[data-step="1"] [data-to]').selectOption('managers');
    await expect.poll(() => (st.calls.at(-1)?.body.steps as { to: string }[] | undefined)?.map((s) => s.to)).toEqual(['shift', 'managers', 'backup']);
    expect(st.calls.at(-1)?.body.revision).toBe(2);
    await card(page).locator('[data-severities]').getByText('גם חשובות').click();
    await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 3, severities: 'alert' });
  });
  test('chosen users: picked by name, and the step says who', async ({ page }) => {
    const st = await open(page, at);
    await card(page).locator('[data-step="2"] [data-to]').selectOption('users');
    const pick = page.locator('sw-app shift-escalation sw-dialog');
    await expect(pick.locator('[data-users-save]')).toHaveAttribute('disabled', '');
    await pick.locator('[data-pick="step-user"]').selectOption('u-noa');
    await pick.locator('[data-pick="step-user"]').selectOption('u-gil');
    await noScroll(page);
    await shot(page, 'steps-users');
    await pick.locator('[data-users-save]').click();
    await expect.poll(() => (st.calls.at(-1)?.body.steps as unknown[] | undefined)?.[2]).toEqual({ after: 10, to: 'users', users: ['u-noa', 'u-gil'] });
    await expect(card(page).locator('[data-step="2"]')).toContainText('נועה פרידמן');
  });
  test('a team without a backup goes on to the next step at once, and says so; the team is chosen', async ({ page }) => {
    await open(page, at);
    await seeNow(page);
    await card(page).locator('[data-team]').getByText('אחזקה').click();
    await expect(card(page).locator('[data-now]')).toContainText('גיל סער');
    await expect(card(page).locator('[data-now] [data-skipped]')).toContainText('אין גיבוי');
    await noScroll(page);
    await shot(page, 'steps-no-backup');
  });
  test('nobody can be reached: everybody who receives it today', async ({ page }) => {
    await open(page, at, { steps: 'nobody' });
    await seeNow(page);
    await expect(card(page).locator('[data-now]')).toContainText('כל מי שמקבל אותה היום');
    await noScroll(page);
  });
  test('twelve teams and a full shift fit, nothing scrolls', async ({ page }) => {
    await open(page, at, { worst: true, steps: 'many', names: 'long' });
    await noScroll(page);
    await seeNow(page);
    await expect(card(page).locator('[data-now] [data-line]').first()).toContainText('ועוד');
    await noScroll(page);
    await shot(page, 'steps-worst');
  });
  test('switched off: only the shift is called', async ({ page }) => {
    const st = await open(page, at);
    await card(page).locator('[data-escalate]').click();
    await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 1, escalate: false });
    await expect(card(page).locator('[data-now] [data-line]')).toHaveCount(2);
  });
  test('somebody saved meanwhile: read again, and said', async ({ page }) => {
    await open(page, at, { race: true });
    await card(page).locator('[data-step="1"] need-stepper').getByRole('button').last().click();
    await expect(card(page).locator('.note[role="status"]')).toContainText('מישהו שינה את זה בינתיים');
    await expect(card(page).locator('[data-step="1"] output')).toHaveText('5');
  });
  test('the switch goes back to what the server holds when the save fails, and it is said', async ({ page }) => {
    const st = await open(page, at, { stepsLost: true });
    const sw = card(page).locator('[data-escalate]');
    await expect(sw).toHaveJSProperty('checked', true);
    await sw.click();
    await expect.poll(() => st.calls.at(-1)?.body).toEqual({ revision: 1, escalate: false });
    await expect(card(page).locator('header [role="status"]')).not.toBeEmpty();
    await expect(sw).toHaveJSProperty('checked', true);
    await expect(sw.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    await card(page).locator('[data-step="1"] need-stepper').getByRole('button').last().click();
    await expect(card(page).locator('[data-step="1"] output')).toHaveText('5');
  });
  /** The saves of the steps, each held for a moment, so the next change is made while one is on its way. */
  const slowly = (page: Page) => page.route('**/api/v1/shift/alerts/steps', async (route) => {
    if (route.request().method() === 'PUT') await new Promise((r) => setTimeout(r, 800));
    await route.fallback();
  });
  test('two quick changes are saved one after the other, each on the revision of the one before it', async ({ page }) => {
    const st = await open(page, at);
    await slowly(page);
    const saves = () => st.calls.filter((c) => c.path === 'alerts/steps').map((c) => c.body as { revision: number; escalate?: boolean; steps?: { after: number }[] });
    const minutes = card(page).locator('[data-step="1"]');
    const before = Number(await minutes.locator('output').innerText());
    await minutes.locator('need-stepper').getByRole('button').last().click();
    await card(page).locator('[data-escalate]').click();
    await expect.poll(() => saves().length).toBe(2);
    expect(saves().map((s) => [s.revision, s.steps?.[1]?.after, s.escalate])).toEqual([[1, before + 1, undefined], [2, undefined, false]]);
    await expect(minutes.locator('output')).toHaveText(String(before + 1));
    await expect(card(page).locator('[data-escalate]')).toHaveJSProperty('checked', false);
  });
  test('a change that waited behind a refused save is not sent, and nothing that was not saved stays drawn', async ({ page }) => {
    const st = await open(page, at, { stepsLost: true });
    await slowly(page);
    const minutes = card(page).locator('[data-step="1"]');
    const before = await minutes.locator('output').innerText();
    await minutes.locator('need-stepper').getByRole('button').last().click();
    await card(page).locator('[data-escalate]').click();
    await expect(card(page).locator('header [role="status"]')).not.toBeEmpty();
    await expect(minutes.locator('output')).toHaveText(before);
    await expect(card(page).locator('[data-escalate]')).toHaveJSProperty('checked', true);
    expect(st.calls.filter((c) => c.path === 'alerts/steps')).toHaveLength(1);
  });
  test('no way to the board for who does not have it', async ({ page }) => {
    await open(page, at, { noBoard: true });
    await seeNow(page);
    await expect(card(page).locator('[data-now]')).toBeVisible();
    await expect(card(page).locator('a[href="#/shift/board"]')).toHaveCount(0);
  });
  test('who manages the alerts and sees no team still reads the steps of the teams', async ({ page }) => {
    await open(page, at, { blind: true });
    await expect(card(page).locator('[data-step]')).toHaveCount(3);
  });
  test('who may not read the steps is told that the teams have their own', async ({ page }) => {
    await open(page, at, { stepsShut: true });
    await expect(card(page).locator('[data-barred]')).toContainText('שלבים משלה');
    await expect(page.locator('sw-app system-notifications [data-set-section="esc"] [data-esc-min]')).toBeVisible();
  });
  test('without the area the card of today stays', async ({ page }) => {
    await open(page, at, { noAlerts: true });
    await expect(page.locator('sw-app system-notifications [data-set-section="esc"] [data-esc-min]')).toBeVisible();
    await expect(card(page).locator('[data-step]')).toHaveCount(0);
  });
  test('the settings of the shift lead there', async ({ page }) => {
    await open(page, '/system/security/shift?pane=area');
    const area = page.locator('shift-area-settings');
    if (!wide()) await area.locator('[data-area-panes]').getByRole('button').last().click();
    await area.locator('a[href="#/system/notifications?section=esc"]').click();
    await expect(card(page).locator('[data-step]')).toHaveCount(3);
  });
});

/** The server decides (GET /shift/access), the menu only reads it: `shift.view` shows the area from the first team that the reader may see. */
test.describe('who sees the area', () => {
  const links = (page: Page) => page.locator('sw-app a[href^="#/shift/"]');
  const come = async (page: Page, at: string, o: AreaOpts) => {
    const said = page.waitForResponse('**/api/v1/shift/access');
    await open(page, at, o);
    await said;
    await settle(page);
  };
  test('an operator on a site without a team does not see it', async ({ page }) => {
    await come(page, '/live', { as: 'operator', teams: 0 });
    await expect(links(page)).toHaveCount(0);
  });
  test('an operator sees it with a team that they may see', async ({ page }) => {
    await come(page, '/shift/now', { as: 'operator' });
    await expect(now(page)).toBeVisible();
    await expect(links(page).filter({ visible: true }).first()).toBeVisible();
    await expect(now(page).locator('[data-end]')).toHaveCount(0);
  });
  test('an operator does not see it when the team is not theirs to see', async ({ page }) => {
    await come(page, '/live', { as: 'operator', blind: true });
    await expect(links(page)).toHaveCount(0);
  });
  for (const o of [{ teams: 0 }, { blind: true }]) {
    test(`whoever has the summary and the handover keeps them ${o.blind ? 'beside a team that is not theirs' : 'without a team'}`, async ({ page }) => {
      await come(page, '/shift/now', { as: 'reader', ...o });
      await expect(page.locator('sw-app live-shift')).toBeVisible();
      await expect(links(page).filter({ visible: true }).first()).toHaveAttribute('href', '#/shift/now');
      await expect(page.locator('sw-app a[href="#/shift/board"], sw-app a[href="#/shift/team"]')).toHaveCount(0);
      await expect(page.locator('sw-app live-shift')).toContainText('תאורת הכניסה');
      await expect(page.locator('sw-app live-shift [data-shift-end]')).toBeVisible();
    });
  }
});
