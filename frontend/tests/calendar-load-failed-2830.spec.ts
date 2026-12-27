import { test, expect, type Page } from '@playwright/test';
import { url } from './generator-mocks';

// CALENDAR-LOAD-FAILED-2830: what the calendar did not read is not shown as free.
//   - the grid: a week that did not come says so, no selection in it reads "free", and the same week can be read again;
//   - the approvals: a holder that was not read is said, an approval then never displaces it, and a late answer of another request is dropped;
//   - a new booking: "free" goes at once when the time changes, only the last answer counts, and a check that failed is said.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/calendar-load-failed-2830.spec.ts --project=desktop --project=mobile

test.skip(process.env.SW_LIVE === '1', 'demo data');
const P = 'sw-app calendars-page';
const FAILED = '[data-load-failed]';
type Calls = { down: string[]; held: { name: string; args: unknown[]; go: () => void }[]; hold: string[]; log: { name: string; args: unknown[] }[] };

/** The demo's own data behind a switch: a call named in `down` fails, one named in `hold` waits for its `go`, every call is in `log`. */
async function open(page: Page, hash: string) {
  await page.clock.setFixedTime(new Date('2026-10-29T08:40:00Z'));
  await page.goto(url(hash, 'classic', 'light'));
  await page.waitForSelector(`${P} [data-cal-body]`, { timeout: 30_000 });
  await page.locator(P).evaluate((el) => {
    const host = el as HTMLElement & { api: Record<string, (...a: unknown[]) => Promise<unknown>>; requestUpdate(): void };
    const real = host.api;
    const c: Calls = { down: [], held: [], hold: [], log: [] };
    (window as unknown as { cal: Calls }).cal = c;
    host.api = new Proxy(real, { get: (t, k: string) => (typeof t[k] !== 'function' ? t[k] : async (...args: unknown[]) => {
      c.log.push({ name: k, args });
      if (c.hold.includes(k)) await new Promise<void>((go) => c.held.push({ name: k, args, go }));
      if (c.down.includes(k)) throw new Error('down');
      return t[k]!.apply(t, args);
    }) });
    host.requestUpdate();
  });
}
const set = (page: Page, patch: { down?: string[]; hold?: string[] }) => page.evaluate((p) => { Object.assign((window as unknown as { cal: Calls }).cal, p); }, patch);
const held = (page: Page) => page.evaluate(() => (window as unknown as { cal: Calls }).cal.held.length);
const release = (page: Page, i: number) => page.evaluate((n) => (window as unknown as { cal: Calls }).cal.held[n]!.go(), i);
const desktopOnly = () => test.skip(test.info().project.name !== 'desktop', 'the behaviour runs once');

async function noScroll(page: Page) {
  const m = await page.evaluate(() => {
    const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main') as HTMLElement | null;
    return { sh: main?.scrollHeight ?? 0, ch: main?.clientHeight ?? 0, w: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  expect(m.sh).toBeLessThanOrEqual(m.ch + 1);
  expect(m.w).toBeLessThanOrEqual(1);
}

test.describe('the grid', () => {
  const V = `${P} cal-view-calendar`;
  test('a week that was not read is said, and the same week is read again', async ({ page }) => {
    await open(page, '/calendars/cal?view=week&date=2026-10-29');
    await expect(page.locator(`${V} [data-cal-entry]`).first()).toBeVisible();
    await set(page, { down: ['occurrences'] });
    await page.locator(`${V} [data-cal-next]`).click();
    await expect(page.locator(V).locator(FAILED)).toContainText('ההזמנות לא נטענו');
    await noScroll(page);
    await set(page, { down: [] });
    await page.locator(V).locator(FAILED).getByRole('button').click();
    await expect(page.locator(V).locator(FAILED)).toHaveCount(0);
    await expect(page.locator(`${V} [data-cal-entry]`).first()).toBeVisible();
  });
  test('a selection in a week that was not read does not read "free"', async ({ page }) => {
    desktopOnly();
    await open(page, '/calendars/cal?view=week&date=2026-10-29');
    await set(page, { down: ['occurrences'] });
    await page.locator(`${V} [data-cal-next]`).click();
    await expect(page.locator(V).locator(FAILED)).toBeVisible();
    await page.locator(`${V} [data-cal-week]`).focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+ArrowDown');
    await expect(page.locator(`${V} [data-cal-sel]`)).toBeVisible();
    await page.keyboard.press('Enter');
    const status = page.locator(`${V} cal-quick-create [data-cal-qc-status]`);
    await expect(status).toContainText('לא נבדק אם המועד פנוי');
    await expect(status).not.toHaveAttribute('data-cal-qc-status', 'ok');
  });
  test('a refresh that failed keeps the bookings and says that they may be old', async ({ page }) => {
    await open(page, '/calendars/cal?view=week&date=2026-10-29');
    const before = await page.locator(`${V} [data-cal-entry]`).count();
    expect(before).toBeGreaterThan(0);
    await set(page, { down: ['occurrences'] });
    await page.locator(V).evaluate((el) => (el as HTMLElement & { reload(): void }).reload());
    await expect(page.locator(V).locator(FAILED)).toContainText('לא התעדכנו');
    await expect(page.locator(`${V} [data-cal-entry]`)).toHaveCount(before);
  });
});

test.describe('the approvals', () => {
  test.beforeEach(() => desktopOnly());
  const V = `${P} cal-view-approvals`;
  const taken = `${V} [data-req]:has([data-chip="contest"])`;
  test('a holder that was not read is said, and the approval does not displace it', async ({ page }) => {
    await open(page, '/calendars/approvals');
    await expect(page.locator(`${V} [data-lane="holder"]`)).toHaveCount(1);
    await set(page, { down: ['occurrences'] });
    await page.locator(taken).nth(1).click();
    await expect(page.locator(V).locator(`[data-detail] ${FAILED}`)).toContainText('לא נטען אם המועד כבר תפוס');
    await expect(page.locator(`${V} [data-lane="request"]`).first()).toBeVisible();
    await page.locator(`${V} [data-apply]`).click();
    await expect(page.locator(`${V} [data-act-error]`)).toBeVisible();
    const sent = await page.evaluate(() => (window as unknown as { cal: Calls }).cal.log.filter((x) => x.name === 'decide').map((x) => (x.args[1] as { displace_existing?: boolean }).displace_existing ?? false));
    expect(sent).toEqual([false]);
    await set(page, { down: [] });
    await page.locator(V).locator(`[data-detail] ${FAILED}`).getByRole('button').click();
    await expect(page.locator(`${V} [data-lane="holder"]`)).toHaveCount(1);
    await expect(page.locator(V).locator(`[data-detail] ${FAILED}`)).toHaveCount(0);
  });
  test('the approve key stays readable under the mouse', async ({ page }) => {
    await open(page, '/calendars/approvals');
    const key = page.locator(`${V} [data-apply]`);
    await expect(key).toBeEnabled();
    const accent = await key.evaluate((el) => {
      const probe = el.parentElement!.appendChild(document.createElement('i'));
      probe.style.background = 'var(--sw-accent-hover)';
      const c = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return c;
    });
    await key.hover();
    await expect.poll(() => key.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(accent);
  });
  test('a late answer of the request before does not replace the one that is open', async ({ page }) => {
    await open(page, '/calendars/approvals');
    await expect(page.locator(`${V} [data-lane="holder"]`)).toHaveCount(1);
    await set(page, { hold: ['occurrences'] });
    await page.locator(taken).first().click();
    await expect.poll(() => held(page)).toBe(1);
    const other = page.locator(`${V} [data-req]:not(:has([data-chip="contest"]))`).first();
    await other.click();
    await expect.poll(() => held(page)).toBe(2);
    await set(page, { hold: [] });
    await release(page, 1);
    const detail = page.locator(`${V} [data-detail]`);
    await expect(detail).not.toHaveAttribute('data-detail', 'contested');
    await release(page, 0);
    await page.waitForTimeout(400);
    await expect(detail).not.toHaveAttribute('data-detail', 'contested');
    await expect(page.locator(`${V} [data-lane="holder"]`)).toHaveCount(0);
  });
});

test.describe('an approval, on a computer and on a phone', () => {
  const V = `${P} cal-view-approvals`;
  for (const [how, seen] of [['could not be read', 'down'], ['holds only the window of another request in the same queue', 'beside']] as const) {
    test(`an approval does not displace a booking that the approver was not shown: it ${how}`, async ({ page }) => {
      await open(page, '/calendars/approvals');
      await expect(page.locator(`${V} [data-req]`).first()).toBeVisible();
      // the demo's own data: several requests for a window that one approved booking holds; in the second case it ends before the opened one starts
      const { id, rival, holders } = await page.locator(P).evaluate(async (el, mode) => {
        const w = window as unknown as { cal: Calls; states: () => Promise<string[]> };
        const host = el as HTMLElement & { api: Record<string, (...a: unknown[]) => Promise<never>>; requestUpdate(): void };
        const api = host.api;
        type Row = { event_id: string; start: string; end: string; state: string; kind: string; calendar_id: string };
        const { requests } = (await api['requests']!()) as unknown as { requests: (Row & { conflicts_now: number; suggested: boolean; room_calendar_id: string | null; calendar: { id: string } })[] };
        const r = requests.find((q) => q.conflicts_now === 1 && q.suggested)!;
        const day = [new Date(new Date(r.start).getTime() - 864e5).toISOString(), new Date(new Date(r.end).getTime() + 864e5).toISOString()];
        const read = async () => ((await api['occurrences']!(day[0], day[1], [r.room_calendar_id ?? r.calendar.id])) as unknown as { occurrences: Row[] }).occurrences;
        const over = (o: Row) => o.state === 'confirmed' && o.start < r.end && o.end > r.start;
        const holders = (await read()).filter(over).map((o) => o.event_id);
        w.states = async () => { w.cal.down = []; return (await read()).filter((o) => holders.includes(o.event_id)).map((o) => o.state); };
        if (mode === 'down') w.cal.down = ['occurrences'];
        else {
          host.api = new Proxy(api, { get: (t, k: string) => (k !== 'occurrences' ? t[k] : async (...a: unknown[]) => {
            const out = (await t['occurrences']!(...a)) as unknown as { occurrences: Row[] };
            return { ...out, occurrences: out.occurrences.map((o) => (over(o) ? { ...o, end: r.start } : o)) };
          }) });
          host.requestUpdate();
        }
        const rival = requests.find((q) => q.start < r.start && q.end > r.start && (q.room_calendar_id ?? q.calendar.id) === (r.room_calendar_id ?? r.calendar.id))!;
        return { id: r.event_id, rival: rival.event_id, holders: holders.length };
      }, seen);
      expect(holders).toBe(1);
      const next = page.locator(`${V} [data-pager]`).getByRole('button', { name: 'הבא' });
      for (let i = 0; i < 6 && !(await page.locator(`${V} [data-req="${id}"]`).isVisible()); i += 1) await next.click();
      await page.locator(`${V} [data-req="${id}"]`).click();
      await expect(page.locator(`${V} [data-lane-id="${id}"]`)).toBeVisible();
      await expect(page.locator(`${V} [data-lane="holder"]`)).toHaveCount(0);
      if (seen === 'beside') await page.locator(`${V} [data-pick]`).selectOption(rival);
      await expect(page.locator(`${V} [data-apply]`)).toHaveText('אישור'); // not "אישור ודחיקה"
      await page.locator(`${V} [data-apply]`).click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { cal: Calls }).cal.log.filter((x) => x.name === 'decide').length)).toBe(1);
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => (window as unknown as { states: () => Promise<string[]> }).states())).toEqual(['confirmed']);
      // the refusal names the booking: now the approver sees it, and may displace it knowingly
      await expect(page.locator(`${V} [data-lane="holder"]`)).toHaveCount(1);
      await expect(page.locator(`${V} [data-apply]`)).toHaveText('אישור ודחיקה');
      if (seen === 'beside') await expect(page.locator(`${V} [data-pick]`)).toHaveValue(rival); // still the request that was refused
      await page.locator(`${V} [data-apply]`).click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { states: () => Promise<string[]> }).states())).toEqual(['displaced']);
    });
  }
});

test.describe('a new booking', () => {
  const D = `${P} cal-event-drawer`;
  async function fresh(page: Page) {
    await open(page, '/calendars/cal?view=week&date=2026-10-29');
    await page.locator(P).evaluate((el) => { (el as HTMLElement & { drawer: unknown }).drawer = { kind: 'event', d: {} }; });
    await expect(page.locator(`${D} [data-cal-drawer="new"]`)).toBeVisible();
    await page.locator(`${D} [data-cal-field="from"]`).fill('20:00');
    await page.locator(`${D} [data-cal-field="to"]`).fill('21:00');
    await expect(page.locator(`${D} [data-cal-avail="free"]`)).toBeVisible();
  }
  test('"free" goes at once when the time changes, and only the last answer is shown', async ({ page }) => {
    desktopOnly();
    await fresh(page);
    await set(page, { hold: ['previewEvent'] });
    await page.locator(`${D} [data-cal-field="to"]`).fill('21:30');
    await expect(page.locator(`${D} [data-cal-avail="free"]`)).toHaveCount(0);
    await expect.poll(() => held(page)).toBe(1);
    await page.locator(`${D} [data-cal-field="to"]`).fill('21:45');
    await expect.poll(() => held(page)).toBe(2);
    await release(page, 0);
    await page.waitForTimeout(300);
    await expect(page.locator(`${D} [data-cal-avail="free"]`)).toHaveCount(0);
    await release(page, 1);
    await expect(page.locator(`${D} [data-cal-avail="free"]`)).toBeVisible();
  });
  test('a check that failed is said, and can be tried again', async ({ page }) => {
    await fresh(page);
    await set(page, { down: ['previewEvent'] });
    await page.locator(`${D} [data-cal-field="to"]`).fill('21:30');
    await expect(page.locator(D).locator(FAILED)).toContainText('לא נבדק אם המועד פנוי');
    await expect(page.locator(`${D} [data-cal-avail="free"]`)).toHaveCount(0);
    await set(page, { down: [] });
    await page.locator(D).locator(FAILED).getByRole('button').click();
    await expect(page.locator(`${D} [data-cal-avail="free"]`)).toBeVisible();
    await expect(page.locator(D).locator(FAILED)).toHaveCount(0);
  });
});

test.describe('the rooms by hour', () => {
  const V = `${P} cal-view-rooms`;
  const rows = `${V} [data-cal-room]`;
  test('a day that was not read does not show the day before under its date, and is read again', async ({ page }) => {
    await open(page, '/calendars/rooms?date=2026-10-29');
    await expect(page.locator(rows).first()).toBeVisible();
    await set(page, { down: ['roomsDay'] });
    await page.locator(`${V} [data-cal-next]`).click();
    await expect(page.locator(V).locator(FAILED)).toContainText('ההזמנות של היום הזה לא נטענו');
    await expect(page.locator(rows)).toHaveCount(0);
    await expect(page.locator(`${V} [data-cal-find]`)).toBeDisabled();
    await noScroll(page);
    await set(page, { down: [] });
    await page.locator(V).locator(FAILED).getByRole('button').click();
    await expect(page.locator(V).locator(FAILED)).toHaveCount(0);
    await expect(page.locator(rows).first()).toBeVisible();
    await expect(page.locator(`${V} [data-cal-find]`)).toBeEnabled();
  });
  test('while the next day is read the day before is not under its date, and a late failure of a day that was left is dropped', async ({ page }) => {
    await open(page, '/calendars/rooms?date=2026-10-29');
    await expect(page.locator(rows).first()).toBeVisible();
    await set(page, { hold: ['roomsDay'] });
    await page.locator(`${V} [data-cal-next]`).click();
    await expect.poll(() => held(page)).toBe(1);
    await expect(page.locator(rows)).toHaveCount(0);
    await page.locator(`${V} [data-cal-next]`).click();
    await expect.poll(() => held(page)).toBe(2);
    await release(page, 1);
    await expect(page.locator(rows).first()).toBeVisible();
    await set(page, { down: ['roomsDay'] });
    await release(page, 0);
    await page.waitForTimeout(400);
    await expect(page.locator(V).locator(FAILED)).toHaveCount(0);
    await expect(page.locator(`${V} [role="alert"]`)).toHaveCount(0);
    await expect(page.locator(rows).first()).toBeVisible();
  });
  test('a refresh that failed keeps the rooms and says that new bookings may be missing', async ({ page }) => {
    await open(page, '/calendars/rooms?date=2026-10-29');
    await expect(page.locator(rows).first()).toBeVisible();
    const first = await page.locator(rows).first().getAttribute('data-cal-room');
    await set(page, { down: ['roomsDay'] });
    await page.locator(V).evaluate((el) => (el as unknown as { onChanged(): void }).onChanged());
    await expect(page.locator(V).locator(FAILED)).toContainText('לא התעדכנו');
    await expect(page.locator(rows).first()).toHaveAttribute('data-cal-room', first!); // the line takes the place of a room or two: the rest are on the next page
    await noScroll(page);
  });
  test('"no free room" of another day does not stay after a jump to today', async ({ page }) => {
    desktopOnly();
    await open(page, '/calendars/rooms?date=2026-10-30');
    await expect(page.locator(rows).first()).toBeVisible();
    await page.locator(V).evaluate((el) => { (el as unknown as { free: null }).free = null; });
    await expect(page.locator(`${V} [data-cal-free-none]`)).toBeVisible();
    await page.locator(`${V} [data-cal-today]`).click();
    await expect(page.locator(`${V} [data-cal-free-none]`)).toHaveCount(0);
  });
});

test.describe('a new maintenance window', () => {
  const D = `${P} cal-maint-drawer`;
  test('what the window overlaps goes at once when its hours change, and only the last answer is shown', async ({ page }) => {
    desktopOnly();
    await open(page, '/calendars/maint');
    await page.locator(P).evaluate((el) => {
      (el as HTMLElement & { drawer: unknown }).drawer = { kind: 'maint', d: { rooms: ['alon'], start: '2026-10-29T02:00:00+02:00', end: '2026-10-29T03:00:00+02:00' } };
    });
    const free = page.locator(`${D} [data-no-overlap]`);
    const over = page.locator(`${D} [data-overlaps]`);
    await expect(free).toBeVisible();
    await set(page, { hold: ['maintPreview'] });
    await page.locator(`${D} [data-maint-to]`).fill('04:00');
    await page.locator(`${D} [data-maint-to]`).dispatchEvent('change');
    await expect(free).toHaveCount(0);
    await expect.poll(() => held(page)).toBe(1);
    await page.locator(`${D} [data-maint-to]`).fill('23:00');
    await page.locator(`${D} [data-maint-to]`).dispatchEvent('change');
    await expect.poll(() => held(page)).toBe(2);
    await release(page, 1);
    await expect(over).toBeVisible();
    await release(page, 0);
    await page.waitForTimeout(400);
    await expect(over).toBeVisible();
    await expect(free).toHaveCount(0);
  });
});

test.describe('the resident on a phone', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'mobile', 'the page of a resident is the phone\'s'));
  const R = `${P} cal-resident`;
  async function mine(page: Page) {
    await open(page, '/calendars?role=resident');
    await page.locator(`${R} [data-res-tab="mine"]`).click();
    await expect(page.locator(`${R} [data-res-booking]`).first()).toBeVisible();
  }
  test('other times that were not read are not "there is no other time", and can be read again', async ({ page }) => {
    await mine(page);
    await set(page, { down: ['roomsDay'] });
    await page.locator(`${R} [data-res-alts]`).first().click();
    const sheet = page.locator(`${R} [data-res-sheet="displaced"]`);
    await expect(sheet.locator(FAILED)).toBeVisible();
    await expect(sheet).not.toContainText('אין כרגע זמן חלופי');
    await set(page, { down: [] });
    await sheet.locator(FAILED).getByRole('button').click();
    await expect(sheet.locator('[data-res-alt]').first()).toBeVisible();
    await expect(sheet.locator(FAILED)).toHaveCount(0);
  });
  test('a late answer of a sheet that was closed does not replace the times of the one that is open', async ({ page }) => {
    await mine(page);
    const sheet = page.locator(`${R} [data-res-sheet="displaced"]`);
    await set(page, { hold: ['roomsDay'] });
    await page.locator(`${R} [data-res-alts]`).first().click();
    await expect.poll(() => held(page)).toBe(2);
    await sheet.locator('.x').click();
    await page.locator(`${R} [data-res-alts]`).first().click();
    await expect.poll(() => held(page)).toBe(4);
    await release(page, 2);
    await release(page, 3);
    await expect(sheet.locator('[data-res-alt]').first()).toBeVisible();
    await set(page, { down: ['roomsDay'] });
    await release(page, 0);
    await release(page, 1);
    await page.waitForTimeout(400);
    await expect(sheet.locator('[data-res-alt]').first()).toBeVisible();
    await expect(sheet.locator(FAILED)).toHaveCount(0);
    await expect(sheet.locator('[data-res-error]')).toHaveCount(0);
  });
  test('a late answer of the ended bookings does not replace the coming ones', async ({ page }) => {
    await mine(page);
    await set(page, { hold: ['mine'] });
    await page.locator(`${R} [data-res-past]`).click();
    await expect.poll(() => held(page)).toBe(1);
    // the keys are not drawn while a list is read; a booking that is made meanwhile opens the coming ones, in these two steps
    await page.locator(R).evaluate((el) => { const x = el as unknown as { past: boolean; loadMine(): Promise<void> }; x.past = false; void x.loadMine(); });
    await expect.poll(() => held(page)).toBe(2);
    await release(page, 1);
    await expect(page.locator(`${R} [data-res-booking]`).first()).toBeVisible();
    await set(page, { down: ['mine'] });
    await release(page, 0);
    await page.waitForTimeout(400);
    await expect(page.locator(`${R} [data-res-booking]`).first()).toBeVisible();
    await expect(page.locator(`${R} [data-res-state="mine-error"]`)).toHaveCount(0);
  });
});
