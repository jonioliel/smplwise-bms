import { test, expect, type Page } from '@playwright/test';
import { url } from './generator-mocks';
import { settle } from './helpers/settle';

// CALENDAR-DISPLACE-GUARD-2830: the screens show every booking that would be displaced, on every date, and send exactly that list.
//   The server here answers as the real one does (services/calendar/decisions.py): a list that is not exactly what stands in the window now is
//   refused with the full one, and nothing changes. The real server is covered by tests/test_calendar_displace_guard_2830.py.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/calendar-displace-guard-2830.spec.ts --project=desktop --project=mobile

test.skip(process.env.SW_LIVE === '1', 'demo data');
const P = 'sw-app calendars-page';
const LIST = 'cal-displace-list [data-displace-list]';
type Row = { event_id: string; calendar_id: string; start: string; end: string; state: string; title: string | null; buffer_only?: boolean; organizer?: { id: string; name: string } | null };
type Fake = { rows: Row[]; sent: Record<string, unknown>[]; done: number; mode: string; allow: boolean };

/** `day` in November 2026, a week apart: a Tuesday when it starts on the third. */
const row = (id: string, day: number, title: string | null, more: Partial<Row> = {}): Row => ({
  event_id: id, calendar_id: 'class2', start: `2026-11-${String(day).padStart(2, '0')}T14:00:00.000Z`, end: `2026-11-${String(day).padStart(2, '0')}T15:00:00.000Z`, state: 'confirmed', title, ...more });

async function open(page: Page, hash: string, fake: Partial<Fake>) {
  await page.clock.setFixedTime(new Date('2026-10-29T08:40:00Z'));
  await page.goto(url(hash, 'classic', 'light'));
  await page.waitForSelector(`${P} [data-cal-body]`, { timeout: 30_000 });
  await page.locator(P).evaluate(async (el, given) => {
    const host = el as HTMLElement & { api: Record<string, (...a: unknown[]) => Promise<unknown>>; requestUpdate(): void };
    const f = { rows: [], sent: [], done: 0, mode: 'override_notify', allow: true, ...given } as Fake;
    (window as unknown as { fake: Fake }).fake = f;
    const key = (r: { event_id: string; calendar_id: string; start: string }) => `${r.event_id} ${r.calendar_id} ${new Date(r.start).toISOString()}`;
    const real = host.api;
    // the error class of the application itself, so that a refusal is told from any other failure: the demo throws it for a booking that is not there
    const ApiErr = await real['event']!('no-such-booking').then(() => { throw new Error('the demo found it'); }, (e: Error) => e.constructor as new (s: number, b: unknown) => Error);
    const refuse = (code: string, details: Record<string, unknown>) => {
      return new ApiErr(409, { code, user_message: code === 'slot_held' ? 'החלון כבר תפוס על ידי אירוע שאושר קודם.' : 'ההזמנות שיידחקו אינן בדיוק אלה שהוצגו. יש לבדוק את הרשימה המעודכנת ולאשר שוב.', retryable: false, correlation_id: 'x', details });
    };
    const same = (body: Record<string, unknown>) => {
      const list = body['displace'] as Row[] | undefined;
      return !!list && list.length === f.rows.length && list.every((r) => f.rows.some((x) => key(x) === key(r)));
    };
    host.api = new Proxy(real, { get: (t, k: string) => {
      if (k === 'decide') return async (_id: string, body: Record<string, unknown>) => {
        f.sent.push(body);
        if (f.rows.length && !('displace' in body && body['displace'])) throw refuse('slot_held', { conflicts: f.rows });
        if ((f.rows.length || (body['displace'] as Row[] | undefined)?.length) && !same(body)) throw refuse('displace_changed', { conflicts: f.rows });
        f.done += 1;
        return { state: 'confirmed', displaced: f.rows.map((r) => r.event_id) };
      };
      // the dates of the asked series: the demo names them in words only
      if (k === 'occurrences') return async (from: string, to: string, cals?: string[]) => {
        const out = await real['occurrences']!(from, to, cals) as { occurrences: Record<string, unknown>[] };
        const { requests } = await real['requests']!() as { requests: { event_id: string; room_calendar_id: string; start: string; end: string; title: string }[] };
        const r = requests.find((x) => x.event_id === 'r1');
        const week = 7 * 86_400_000;
        const dates = r ? [0, 1, 2, 3].map((n) => ({ start: new Date(Date.parse(r.start) + n * week).toISOString(), end: new Date(Date.parse(r.end) + n * week).toISOString() })) : [];
        const mine = dates.filter((d) => d.start < to && d.end > from && (!cals || cals.includes(r!.room_calendar_id)))
          .map((d) => ({ ...d, occurrence_id: `r1@${d.start.slice(0, 16)}`, event_id: 'r1', calendar_id: r!.room_calendar_id, title: r!.title, state: 'pending', kind: 'booking', recurring: true, organizer: null, on_behalf_label: null }));
        return { ...out, occurrences: [...out.occurrences, ...mine] };
      };
      if (k === 'maintPreview') return async () => ({ overlaps: f.rows, mode: f.mode, alternatives: [] });
      if (k === 'maintPlace') return async (body: Record<string, unknown>) => {
        f.sent.push(body);
        if (f.rows.length && !same(body)) throw refuse('displace_changed', { overlaps: f.rows });
        f.done += 1;
        return { event: { id: 'm1', state: 'confirmed' }, displaced: f.rows.flatMap((r) => [r.event_id, `${r.event_id}-date`]) };
      };
      return t[k];
    } });
    host.requestUpdate();
  }, fake);
}
const fake = (page: Page) => page.evaluate(() => (window as unknown as { fake: Fake }).fake);
const setRows = (page: Page, rows: Row[]) => page.evaluate((r) => { (window as unknown as { fake: Fake }).fake.rows = r; }, rows);
const named = (rows: Row[]) => rows.map((r) => ({ event_id: r.event_id, calendar_id: r.calendar_id, start: r.start }));

async function fits(page: Page) {
  await settle(page);
  const m = await page.evaluate(() => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
    return { sh: main?.scrollHeight ?? 0, ch: main?.clientHeight ?? 0, w: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  expect(m.sh).toBeLessThanOrEqual(m.ch + 1);
  expect(m.w).toBeLessThanOrEqual(1);
}

/** The key that confirms is on the screen itself, not below its edge. */
async function inView(page: Page, sel: string) {
  await expect(page.locator(sel)).toBeInViewport({ ratio: 1 });
}

test.describe('the approvals', () => {
  const V = `${P} cal-view-approvals`;
  async function series(page: Page, rows: Row[]) {
    await open(page, '/calendars/approvals', { rows });
    const card = page.locator(`${V} [data-req="r1"]`);
    const next = page.locator(`${V} [data-pager]`).getByRole('button', { name: 'הבא' });
    await expect(page.locator(`${V} [data-req]`).first()).toBeVisible();
    for (let i = 0; i < 6 && !(await card.isVisible()); i += 1) await next.click();
    await card.click();
    await expect(page.locator(`${V} [data-detail="series"]`)).toBeVisible();
  }

  test('a series: the bookings of every date are listed before they are displaced, and exactly they are sent', async ({ page }) => {
    const rows = [row('b1', 10, 'ישיבת צוות'), row('b2', 24, null)];
    await series(page, rows);
    await page.locator(`${V} [data-apply]`).click();
    const list = page.locator(`${V} ${LIST}`);
    await expect(list.locator('[data-displace-row]')).toHaveCount(2);
    await expect(list.locator('[data-displace-row]').nth(0)).toContainText('ישיבת צוות');
    await expect(list.locator('[data-displace-row]').nth(0)).toContainText('10.11');
    await expect(list.locator('[data-displace-row]').nth(1)).toContainText('הזמנה אחרת'); // who may not read it gets the time and the room only
    await expect(list.locator('[data-displace-row]').nth(1)).toContainText('24.11');
    await expect(list.locator('[data-displace-row]').nth(1)).toContainText('חדר חוגים 2');
    expect((await fake(page)).done).toBe(0);
    await expect(page.locator(`${V} [data-dates]`)).toBeVisible(); // the dates can still be left out
    await expect(page.locator(`${V} [data-apply]`)).toContainText('אישור ודחיקה');
    await fits(page);
    await inView(page, `${V} [data-apply]`);
    await page.locator(`${V} [data-apply]`).click();
    await expect.poll(async () => (await fake(page)).done).toBe(1);
    expect((await fake(page)).sent[1]!['displace']).toEqual(named(rows));
  });

  test('a date that was left out stays left out after a refusal, and the list is asked for again', async ({ page }) => {
    await series(page, [row('b1', 10, 'ישיבת צוות')]);
    await page.locator(`${V} [data-date]`).nth(1).click();
    await page.locator(`${V} [data-apply]`).click();
    await expect(page.locator(`${V} ${LIST}`)).toBeVisible();
    await expect(page.locator(`${V} [data-date][aria-pressed="true"]`)).toHaveCount(1);
    await setRows(page, []);
    await page.locator(`${V} [data-date]`).nth(2).click();
    await expect(page.locator(`${V} ${LIST}`)).toHaveCount(0);
    await page.locator(`${V} [data-apply]`).click();
    await expect.poll(async () => (await fake(page)).done).toBe(1);
    const last = (await fake(page)).sent[1]!;
    expect(last['displace']).toBeUndefined();
    expect(last['except_occurrences']).toHaveLength(2);
  });

  test('a date that was left out is sent with "approve and displace" too', async ({ page }) => {
    const rows = [row('b1', 10, 'ישיבת צוות')];
    await series(page, rows);
    const date = page.locator(`${V} [data-date]`).nth(1);
    const key = await date.getAttribute('data-date');
    await date.click();
    await page.locator(`${V} [data-apply]`).click();
    await expect(page.locator(`${V} ${LIST} [data-displace-row]`)).toHaveCount(1);
    await expect(page.locator(`${V} [data-apply]`)).toContainText('אישור ודחיקה');
    await page.locator(`${V} [data-apply]`).click();
    await expect.poll(async () => (await fake(page)).done).toBe(1);
    const { sent } = await fake(page);
    expect(sent.map((b) => b['except_occurrences'])).toEqual([[key], [key]]);
    expect(sent[1]!['displace']).toEqual(named(rows));
  });

  test('many bookings: a number and a list that opens in pages, without scrolling', async ({ page }) => {
    const rows = Array.from({ length: 14 }, (_x, i) => row(`b${i}`, 3 + i, `פגישה ${i + 1}`, { buffer_only: i === 1 }));
    await series(page, rows);
    await page.locator(`${V} [data-apply]`).click();
    const list = page.locator(`${V} ${LIST}`);
    await expect(list).toContainText('14 הזמנות');
    const closed = await list.locator('[data-displace-row]').count();
    expect(closed).toBeLessThanOrEqual(3);
    await expect(list.locator('[data-displace-row]').nth(1)).toContainText('בזמן המרווח');
    await list.locator('[data-displace-all]').click();
    await expect(list.locator('[data-displace-all]')).toHaveAttribute('aria-expanded', 'true');
    const seen = new Set<string>();
    for (let i = 0; i < 14; i += 1) {
      for (const id of await list.locator('[data-displace-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-displace-row')!))) seen.add(id);
      await fits(page);
      await inView(page, `${V} [data-apply]`);
      if (await list.locator('[data-displace-next]').isDisabled()) break;
      await list.locator('[data-displace-next]').click();
    }
    expect(seen.size).toBe(14);
    await settle(page);
    const box = await list.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
    expect(box.sh).toBeLessThanOrEqual(box.ch + 1);
    await page.locator(`${V} [data-apply]`).click();
    await expect.poll(async () => (await fake(page)).done).toBe(1);
    expect((await fake(page)).sent[1]!['displace']).toHaveLength(14);
  });

  test('bookings that changed meanwhile are shown again and nothing is approved', async ({ page }) => {
    await series(page, [row('b1', 10, 'ישיבת צוות')]);
    await page.locator(`${V} [data-apply]`).click();
    await expect(page.locator(`${V} ${LIST} [data-displace-row]`)).toHaveCount(1);
    const now = [row('b1', 10, 'ישיבת צוות'), row('b9', 17, 'חוג חדש')];
    await setRows(page, now);
    await page.locator(`${V} [data-apply]`).click();
    await expect(page.locator(`${V} ${LIST} [data-displace-row]`)).toHaveCount(2);
    await expect(page.locator(`${V} [data-act-error]`)).toContainText('אינן בדיוק אלה שהוצגו');
    expect((await fake(page)).done).toBe(0);
    await setRows(page, []);
    await page.locator(`${V} [data-apply]`).click();
    await expect(page.locator(`${V} ${LIST}`)).toHaveCount(0);
    await expect(page.locator(`${V} [data-act-error]`)).toContainText('כבר לא מחזיקות את החלון');
    expect((await fake(page)).done).toBe(0);
    await page.locator(`${V} [data-apply]`).click();
    await expect.poll(async () => (await fake(page)).done).toBe(1);
  });
});

test('the list follows the scheme of the page', async ({ page }) => {
  await open(page, '/calendars/cal?view=week&date=2026-10-29', {});
  const seen = await page.locator(P).evaluate(async (el) => {
    const list = document.createElement('cal-displace-list');
    (el as HTMLElement).shadowRoot!.append(list);
    const root = document.documentElement;
    const was = root.getAttribute('data-theme');
    const read = async (theme: string) => {
      root.setAttribute('data-theme', theme);
      await new Promise((r) => setTimeout(r, 50));
      return [list.getAttribute('data-page-theme'), getComputedStyle(list).getPropertyValue('--cal-blue').trim()];
    };
    const out = [await read('light'), await read('dark'), await read('light')];
    if (was === null) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', was);
    list.remove();
    return out;
  });
  expect(seen).toEqual([['light', '#2563eb'], ['dark', '#5b8def'], ['light', '#2563eb']]);
});

test('the grid: an approval from the window of a booking names every booking that it displaces', async ({ page }) => {
  const V = `${P} cal-view-calendar`;
  const rows = [row('b1', 3, 'ישיבת צוות'), row('b2', 10, null), row('b3', 17, 'חוג'), row('b4', 24, 'חוג')];
  await open(page, '/calendars/cal?view=week&date=2026-10-29', { rows });
  await page.locator(V).evaluate((el) => Object.assign(el, { ov: 'peek', peek: { occurrence_id: 'q@x@class2', event_id: 'q', calendar_id: 'class2', room_calendar_ids: ['class2'], start: '2026-11-03T14:00:00.000Z', end: '2026-11-03T15:00:00.000Z',
    title: 'סדרה', state: 'pending', kind: 'booking', on_behalf_label: null, organizer: null, recurring: true, contested: true, revision: 1, can_edit: false, held: null } }));
  const pk = page.locator(`${V} cal-peek`);
  await pk.locator('[data-cal-pk="approve"]').click();
  await expect(pk.locator(LIST)).toContainText('4 הזמנות');
  await pk.locator('[data-displace-all]').click();
  await inView(page, `${V} cal-peek [data-cal-pk="displace"]`);
  // CALENDAR-TOLD-2830: the server sends the organizers nothing, and the manager is told so
  await expect(pk.locator('[data-cal-pk-displace]')).toContainText('המארגנים לא מקבלים הודעה, וצריך להודיע להם');
  expect((await fake(page)).done).toBe(0);
  await setRows(page, rows.slice(1));
  await pk.locator('[data-cal-pk="displace"]').click();
  await expect(pk.locator(LIST)).toContainText('3 הזמנות');
  expect((await fake(page)).done).toBe(0);
  await pk.locator('[data-cal-pk="displace"]').click();
  await expect.poll(async () => (await fake(page)).done).toBe(1);
  expect((await fake(page)).sent.at(-1)!['displace']).toEqual(named(rows.slice(1)));
  await expect(page.locator(`${P} [data-cal-grid-toast]`)).toContainText('3 הזמנות נדחקו. צריך להודיע למארגנים.');
});

test('the grid: one booking that is displaced, and a request that is rejected - the organizer has to be told', async ({ page }) => {
  const V = `${P} cal-view-calendar`;
  await open(page, '/calendars/cal?view=week&date=2026-10-29', { rows: [row('b1', 3, 'ישיבת צוות')] });
  const peek = () => page.locator(V).evaluate((el) => Object.assign(el, { ov: 'peek', peek: { occurrence_id: 'q@x@class2', event_id: 'q', calendar_id: 'class2', room_calendar_ids: ['class2'], start: '2026-11-03T14:00:00.000Z', end: '2026-11-03T15:00:00.000Z',
    title: 'בקשה', state: 'pending', kind: 'booking', on_behalf_label: null, organizer: null, recurring: false, contested: true, revision: 1, can_edit: false, held: null } }));
  const pk = page.locator(`${V} cal-peek`);
  const said = page.locator(`${P} [data-cal-grid-toast]`);
  await peek();
  await pk.locator('[data-cal-pk="approve"]').click();
  await expect(pk.locator('[data-cal-pk-displace]')).toContainText('המארגן לא מקבל הודעה, וצריך להודיע לו');
  await inView(page, `${V} cal-peek [data-cal-pk="displace"]`);
  await pk.locator('[data-cal-pk="displace"]').click();
  await expect(said).toContainText('ההזמנה הקודמת נדחקה. צריך להודיע למארגן.');
  await setRows(page, []); // nothing stands in the way: the stand-in of the server refuses any decision while something does
  await peek();
  await pk.locator('[data-cal-pk="reject"]').click();
  await expect(said).toContainText('הבקשה נדחתה. צריך להודיע למארגן.');
  await expect(said).not.toContainText('יקבל הודעה');
});

test('maintenance: the list that is shown is the list that is sent, and a refusal stays on the screen', async ({ page }) => {
  const D = `${P} cal-maint-drawer`;
  const rows = [row('b1', 3, 'ישיבת צוות'), row('b2', 3, null, { calendar_id: 'hall' })];
  await open(page, '/calendars/maint?mode=override_notify', { rows });
  await page.locator(`${P} [data-cal-new]`).click();
  await page.locator(`${D} [data-maint-title]`).fill('צביעה');
  const list = page.locator(`${D} ${LIST}`);
  await expect(list.locator('[data-displace-row]')).toHaveCount(2);
  await expect(list.locator('[data-displace-row]').nth(1)).toContainText('הזמנה אחרת');
  await expect(page.locator(`${D} [data-mode-text]`)).toContainText('המארגנים לא מקבלים הודעה');
  const now = [...rows, row('b3', 3, 'חוג')];
  await setRows(page, now);
  await page.locator(`${D} [data-maint-save]`).click();
  await expect(page.locator(`${D} [data-maint-error]`)).toContainText('השתנו');
  const all = list.locator('[data-displace-all]'); // a phone shows two and a key for the rest
  if (test.info().project.name === 'mobile') await all.click();
  await expect(list.locator('[data-displace-row]')).toHaveCount(3);
  expect((await fake(page)).done).toBe(0);
  expect((await fake(page)).sent[0]!['displace']).toEqual(named(rows));
  await page.locator(`${D} [data-maint-save]`).click();
  await expect.poll(async () => (await fake(page)).done).toBe(1);
  expect((await fake(page)).sent[1]!['displace']).toEqual(named(now));
  const said = page.locator(`${P} [data-cal-toast]`);
  await expect(said).toContainText('3 הזמנות נדחקו'); // as many as were sent, also when the server names a date and its series
  await expect(said).toContainText('צריך להודיע למארגנים');
  await expect(said).not.toContainText('קיבלו הודעה');
});
