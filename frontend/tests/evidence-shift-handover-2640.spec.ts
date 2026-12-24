import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import type { ShiftHandover } from '../src/api/shift-handover';

// SHIFT-HANDOVER-2640 evidence: the REAL build of ביטחון › חי › משמרת against the wire contract of routers/shift_handover.py and
// routers/shift_summary.py (fake data only; the generator mock layer serves the session, the shift routes are layered on top).
// States: loading, error, empty (no handover yet, no section), ready (Hebrew RTL and English LTR), the end-of-shift sheet, the history,
// the acknowledgement, a holder bound to floors, a shift in its first minute, the worst case (2,000 characters of notes, 10 long items)
// in the sheets; every project (desktop 1440x900, tablet, phone 390x844) plus a 1366x768 desktop check: nothing scrolls, the sheets'
// bodies included.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-shift-handover-2640.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/evidence/SHIFT-HANDOVER-2640');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const err = (route: Route, status: number, code: string, msg = code) => json(route, { code, user_message: msg, retryable: false, correlation_id: 'mock', details: {} }, status);

const T = (hAgo: number) => new Date(Date.now() - hAgo * 3600_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
const ZONE = 'Asia/Jerusalem';
const PERMS = ['reports.shift', 'video.live', 'events.read'];

const handover = (over: Partial<ShiftHandover> = {}): ShiftHandover => ({
  id: 'h2', created_at: T(1), window: { from: T(13), to: T(1), minutes: 720 }, author: { name: 'יוסי כהן', me: false },
  notes: 'הדלת האחורית בחניון נתקעת, דווח לחברת האחזקה.\nמעלית 2 הושבתה לבדיקה ב־22:00 וחזרה לפעול.\nמשלוח צפוי בשער הצפוני ב־07:30.',
  items: ['לוודא שהטכנאי הגיע לדלת החניון', 'לבדוק את מצלמה 14 בלובי', 'להחזיר את המפתח של חדר החשמל'], closed: ['לסגור את חלון הקומה השלישית'],
  previous_id: 'h1', reads: [], state: 'waiting', read_by_me: false, can_read: true, summary_available: true, ...over,
});

/** SHIFT-AUTO-2670: the settings page's second card as it ships (off, nobody chosen). */
const DELIVERY_OFF = {
  config: { enabled: false, when: 'handover', at: '07:00', unattended: false, email_users: [], whatsapp_users: [] }, problems: ['no_recipients'], email_ready: true, recipients: [],
  ineligible: 0, zone: ZONE, next_send: null, shift_hours: 12, last: null, last_test: null, me: { email: null, whatsapp: 'no_address' },
};

const section = (key: string, title: string, counts: Record<string, number>, attention: number) => ({ key, title, lines: [{ id: `${key}.x`, n: attention, text: '·' }], attention, truncated: false, counts });
const SECTIONS_HE = [
  section('tickets', 'בקשות שירות', { opened: 7, closed: 5, open: 11, overdue: 2 }, 25),
  section('alarms', 'אזעקות והתראות בטיחות', { raised: 3, active: 1, safety: 1, safety_active: 0 }, 5),
  section('incidents', 'אירועים חיים', { opened: 1, closed: 1, open: 0 }, 2),
  section('doors', 'דלתות', { emergency: 0, relock_unconfirmed: 1, window_not_started: 0, left_open: 2, rings: 14 }, 3),
  section('devices', 'התקנים שאינם זמינים', { dropped: 4, unavailable_now: 1 }, 5),
  section('temperature', 'טמפרטורות', { excursions: 0, alarm: 0, ongoing: 0 }, 0),
  section('elevators', 'מעליות', { affected: 1, down_minutes: 95, fire_service: 0, down_now: 0 }, 1),
  section('generator', 'גנרטור', { alerts: 0, critical: 0, active: 0 }, 0),
];
const EN_TITLES: Record<string, string> = { tickets: 'Service requests', alarms: 'Alarms and safety alerts', incidents: 'Live incidents', doors: 'Doors', devices: 'Unavailable devices', temperature: 'Temperatures', elevators: 'Elevators', generator: 'Generator' };
const summary = (en: boolean, sections = SECTIONS_HE, endsNow = true) => ({
  v: 1, lang: en ? 'en' : 'he', quiet: sections.length > 0 && sections.every((s) => s.attention === 0), // the server's rule truncated: false, text: en ? 'Shift summary: what happened in the building' : 'סיכום משמרת: מה קרה בבניין',
  window: { from: T(13), to: T(1), minutes: 720, ends_now: endsNow, zone: ZONE, start_label: en ? '12/10 03:00' : '12.10 03:00', end_label: en ? '12/10 15:00' : '12.10 15:00', duration_text: en ? '12 hours' : '12 שעות' },
  sections: sections.map((s) => (en ? { ...s, title: EN_TITLES[s.key] } : s)),
});

interface Opts {
  en?: boolean; latest?: 'waiting' | 'none' | 'mine' | 'fresh'; sections?: 'all' | 'none'; fail?: 'current' | 'summary'; slow?: boolean; history?: number;
  /** review M1: a holder bound to floors - the periods and the own tiles, never the handovers' text */
  scoped?: boolean;
  /** review M3: the worst case - 2,000 characters of notes and 10 long open items, carried in and handed on */
  worst?: boolean;
}

/** review M3: the longest handover the server keeps - 2,000 characters of notes, 10 open items of up to 200 characters each. */
const WORST_NOTES = Array.from({ length: 16 }, (_x, i) => `${i + 1}. בסיבוב של חצות נמצאה דלת היציאה לחניון פתוחה ונסגרה ידנית; המנעול לא חזר לנעילה בפעם הראשונה ויש לבקש מחברת האחזקה לבדוק אותו מחר בבוקר.`).join('\n').slice(0, 2000);
const WORST_ITEMS = Array.from({ length: 10 }, (_x, i) => `${i + 1}. לבדוק עם הקבלן את מצב משאבת הניקוז בחדר המכונות בקומה מינוס שתיים, לוודא שהאזעקה חזרה למצב רגיל ולעדכן את מנהל האחזקה בכתב לפני סוף המשמרת הבאה ולצרף תמונות של הלוח ובמקביל לתאם עם השומר בכניסה הראשית`.slice(0, 200).trim());

async function install(page: Page, o: Opts = {}) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  await page.addInitScript((en) => {
    if (en) localStorage.setItem('sw.ui.lang', 'en');
    else localStorage.removeItem('sw.ui.lang');
  }, !!o.en);
  await installGeneratorMock(page, { perms: PERMS, count: 0, modules: { tickets: false, shift: true } as unknown as { tickets: boolean } });
  const base = o.worst ? { notes: WORST_NOTES, items: WORST_ITEMS } : {};
  let latest: ReturnType<typeof handover> | null = o.latest === 'none' ? null
    : o.latest === 'mine' ? handover({ ...base, author: { name: 'דנה', me: true }, can_read: false })
      : o.latest === 'fresh' ? handover({ ...base, created_at: T(0), window: { from: T(12), to: T(0), minutes: 720 }, author: { name: 'דנה', me: true }, can_read: false })
        : handover(base);
  if (o.en) await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'nav.order': [], 'ui.lang': 'en' }, stored: [], updated_at: null }));
  const shiftCurrent = () => ({
    zone: ZONE, access: o.scoped ? 'scoped' : 'site',
    previous: latest ? { ...latest.window, summary_available: latest.summary_available } : null,
    latest: o.scoped ? null : latest, pending: !o.scoped && !!latest && latest.can_read && latest.state === 'waiting',
    draft: latest ? { from: latest.created_at, source: 'last_handover', default_hours: 12, items: o.scoped ? [] : latest.items, previous_id: o.scoped ? null : latest.id }
      : { from: T(12), source: 'default', default_hours: 12, items: [], previous_id: null },
  });
  const current = () => {
    // a handover written "just now" stays just now however slow the page is to load (review L4: the shift's first minute)
    if (o.latest === 'fresh' && latest) latest = { ...latest, created_at: T(0), window: { ...latest.window, to: T(0) } };
    return shiftCurrent();
  };
  await page.route('**/api/v1/reports/shift**', async (route) => {
    const u = new URL(route.request().url());
    calls.push({ method: 'GET', path: u.search, body: null });
    if (o.slow) await new Promise((r) => setTimeout(r, 20_000));
    if (o.fail === 'summary') return err(route, 500, 'internal', 'שגיאה פנימית');
    return json(route, summary(!!o.en, o.sections === 'none' ? [] : SECTIONS_HE, !u.searchParams.get('to')));
  });
  await page.route('**/api/v1/shift-handovers**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const body = req.method() === 'GET' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })();
    calls.push({ method: req.method(), path: p + u.search, body });
    if (o.slow) await new Promise((r) => setTimeout(r, 20_000));
    if (p === 'shift-handovers/pending') return json(route, { enabled: true, pending: current().pending, latest_id: o.scoped ? null : latest?.id ?? null });
    if (o.fail === 'current') return err(route, 500, 'internal', 'שגיאה פנימית');
    if (p === 'shift-handovers/current') return json(route, current());
    if (o.scoped) return err(route, 403, 'forbidden', 'אין הרשאה.');
    if (p === 'shift-handovers' && req.method() === 'POST') {
      const b = body as { notes: string; items: string[]; closed: string[]; start: string };
      const from = b.start === 'since_last' && latest ? latest.created_at : T(Number(b.start.replace('h', '')) || 12);
      latest = handover({ id: 'h3', created_at: T(0), window: { from, to: T(0), minutes: 600 }, author: { name: 'דנה', me: true }, notes: b.notes, items: b.items, closed: b.closed, can_read: false, previous_id: 'h2' });
      return json(route, { zone: ZONE, handover: latest }, 201);
    }
    if (p === 'shift-handovers') {
      const n = o.history ?? 9;
      const all = Array.from({ length: n }, (_x, i) => handover({ id: `h${n - i}`, created_at: T(1 + i * 12), window: { from: T(13 + i * 12), to: T(1 + i * 12), minutes: 720 },
        author: { name: ['יוסי כהן', 'דנה', 'מיכל לוי'][i % 3], me: i % 3 === 1 }, state: i ? 'read' : 'waiting',
        reads: i ? [{ name: 'מיכל לוי', at: T(i * 12), me: false }, { name: 'אבי', at: T(i * 12 - 0.2), me: false }] : [],
        ...(o.worst && i === 1 ? { notes: WORST_NOTES, items: WORST_ITEMS } : { items: i % 2 ? [] : ['פריט פתוח'] }), can_read: !i }));
      const page2 = Number(u.searchParams.get('page') ?? '1');
      const size = Number(u.searchParams.get('size') ?? '8');
      return json(route, { zone: ZONE, handovers: all.slice((page2 - 1) * size, page2 * size), total: n, page: page2, pages: Math.max(1, Math.ceil(n / size)), size });
    }
    if (p === 'shift-handovers/h2/read' && latest) {
      latest = { ...latest, state: 'read', read_by_me: true, can_read: false, reads: [{ name: 'מיכל לוי', at: T(0.5), me: false }, { name: 'דנה', at: T(0), me: true }] };
      return json(route, { zone: ZONE, handover: latest });
    }
    return err(route, 404, 'not_found', 'הפריט לא נמצא.');
  });
  return calls;
}

const scr = (page: Page) => page.locator('sw-app live-shift');
async function open(page: Page) {
  await page.goto('about:blank');
  await page.goto(url('/shift/now'));
  await expect(scr(page).locator('sw-page')).toBeVisible({ timeout: 30_000 });
}
const shot = (page: Page, name: string) => page.screenshot({ path: path.join(OUT, `${name}-${test.info().project.name}.png`) });
/** Below 1200 px the summary and the handover are two panes: pick one (a no-op on a wide screen). */
async function pane(page: Page, p: 'summary' | 'handover') {
  const key = scr(page).locator(`[data-shift-panes] [data-pane="${p}"]`);
  if (await key.isVisible()) {
    await key.click();
    await settle(page); // the pane switch has settled before a caller measures the layout
  }
}
/** How far each place that must never scroll overflows vertically (px): the document, the shell's main, the screen and the body of an
 * open sheet (nothing may scroll on a control screen, nor inside its sheets - review M3). */
const overflows = (page: Page) => page.evaluate(() => {
  const main = document.querySelector('sw-app')?.shadowRoot?.querySelector('main');
  const s = main?.querySelector('live-shift');
  const over = (el: Element | null | undefined) => (el ? el.scrollHeight - el.clientHeight : 0);
  const sheet = (t: string) => s?.shadowRoot?.querySelector(t)?.shadowRoot?.querySelector('sw-sheet')?.shadowRoot?.querySelector('.body');
  return { page: over(document.scrollingElement), main: over(main), screen: over(s), end: over(sheet('shift-end-sheet')), history: over(sheet('shift-history-sheet')) };
});
/** No place scrolls; the failure message names the place. */
const expectNoScroll = async (page: Page, what = '') => {
  const o = await overflows(page);
  expect(Math.max(...Object.values(o)), `${what} ${JSON.stringify(o)}`).toBeLessThanOrEqual(1);
};
/** The body of the open sheet is there and laid out (its overflow is measured, not a missing element). */
const sheetBody = (page: Page, tag: 'shift-end-sheet' | 'shift-history-sheet') => page.evaluate((t) => {
  const s = document.querySelector('sw-app')?.shadowRoot?.querySelector('main')?.querySelector('live-shift');
  const b = s?.shadowRoot?.querySelector(t)?.shadowRoot?.querySelector('sw-sheet')?.shadowRoot?.querySelector('.body');
  return b ? b.clientHeight : 0;
}, tag);

test.describe('shift handover evidence', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('ready (Hebrew, RTL): the handover waits for me, the previous shift is shown, the tab has its dot; nothing scrolls', async ({ page }) => {
    await install(page);
    await open(page);
    const s = scr(page);
    await expect(s.locator('[data-shift-period] [data-period="previous"][aria-pressed="true"]')).toBeVisible();
    await expect(page.locator('sw-app [data-nav-dot="shift"]').first()).toBeAttached();
    await pane(page, 'handover');
    await expect(s.locator('.hand[data-for-me]')).toBeVisible();
    await expect(s.locator('[data-handover="h2"] [data-state="waiting"]')).toBeVisible();
    await expect(s.locator('[data-shift-ack]')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const wide = (page.viewportSize()?.width ?? 0) >= 1200;
    if (wide) await expect(s.locator('[data-section="alarms"]')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expectNoScroll(page);
    await shot(page, wide ? 'ready-rtl' : 'ready-rtl-handover');
    if (!wide) {
      await pane(page, 'summary');
      await expect(s.locator('[data-section="alarms"][data-tone="alarm"]')).toBeVisible();
      await expectNoScroll(page);
      await shot(page, 'ready-rtl-summary');
    }
  });

  test('review L10: the previous shift\'s "now" figures read "at the end of the shift"; the current shift\'s read "now"', async ({ page }) => {
    await install(page);
    await open(page);
    const s = scr(page);
    await pane(page, 'summary');
    await expect(s.locator('.tiles[data-past]')).toBeAttached();
    await expect(s.locator('[data-section="tickets"] [data-fig="open"] dt')).toHaveText('פתוחות בסוף המשמרת');
    await expect(s.locator('[data-section="alarms"] [data-fig="active"] dt')).toHaveText('פעילות בסוף המשמרת');
    await expect(s.locator('[data-section="tickets"] [data-fig="opened"] dt')).toHaveText('נפתחו');
    await s.locator('[data-shift-period] [data-period="current"]').click();
    await expect(s.locator('.tiles:not([data-past])')).toBeAttached();
    await expect(s.locator('[data-section="tickets"] [data-fig="open"] dt')).toHaveText('פתוחות עכשיו');
  });

  test('review L10 in English: "at shift end", never "now", for a past window', async ({ page }) => {
    await install(page, { en: true });
    await open(page);
    const s = scr(page);
    await pane(page, 'summary');
    await expect(s.locator('[data-section="tickets"] [data-fig="open"] dt')).toHaveText('Open at shift end');
  });

  test('the tiles: tones and figures; 1366x768 fits without scrolling', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one desktop size check');
    await page.setViewportSize({ width: 1366, height: 768 });
    await install(page);
    await open(page);
    const s = scr(page);
    await expect(s.locator('[data-section="alarms"]')).toHaveAttribute('data-tone', 'alarm');
    await expect(s.locator('[data-section="tickets"]')).toHaveAttribute('data-tone', 'warn');
    await expect(s.locator('[data-section="temperature"]')).toHaveAttribute('data-tone', 'quiet');
    await expect(s.locator('[data-section="elevators"] [data-fig="down_minutes"] dd')).toHaveText('1 ש׳ 35 ד׳');
    await expect(s.locator('[data-section="tickets"] [data-fig="opened"] dd')).toHaveText('7');
    await page.evaluate(() => document.fonts.ready);
    await expectNoScroll(page);
    await shot(page, 'ready-1366');
  });

  test('English (LTR): the server sends the titles in English, the figures are the screen\'s own words', async ({ page }) => {
    await install(page, { en: true });
    await open(page);
    const s = scr(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await pane(page, 'summary');
    await expect(s.locator('[data-section="tickets"] h3')).toHaveText('Service requests');
    await expect(s.locator('[data-section="tickets"] [data-fig="overdue"] dt')).toHaveText('Overdue');
    await expectNoScroll(page);
    await shot(page, 'ready-ltr-en');
  });

  test('acknowledge: "קראתי" marks it read, the screen reads the server again (review L6), each reader is listed with the time', async ({ page }) => {
    const calls = await install(page);
    await open(page);
    const s = scr(page);
    await pane(page, 'handover');
    const before = calls.filter((c) => c.path === 'shift-handovers/current').length;
    await s.locator('[data-shift-ack]').click();
    await expect(s.locator('[data-handover="h2"] [data-state="read"]')).toBeVisible();
    await expect(s.locator('[data-shift-ack]')).toHaveCount(0);
    expect(calls.some((c) => c.method === 'POST' && c.path === 'shift-handovers/h2/read')).toBe(true);
    await expect.poll(() => calls.filter((c) => c.path === 'shift-handovers/current').length).toBeGreaterThan(before);
    await expect(s.locator('[data-reads] [data-reader]')).toHaveText(['מיכל לוי', 'אני']);
    await expect(s.locator('[data-reads]')).toContainText('אישורי קריאה');
    await expectNoScroll(page);
    await shot(page, 'acknowledged');
  });

  test('review M1: a holder bound to floors sees the own tiles and one quiet line, no handover and no handover action', async ({ page }) => {
    const calls = await install(page, { scoped: true });
    await open(page);
    const s = scr(page);
    await expect(s.locator('[data-shift-scoped]')).toHaveText('מסירות המשמרת מיועדות למפעילים של כל האתר');
    await expect(s.locator('.hand')).toHaveCount(0);
    await expect(s.locator('[data-shift-panes]')).toHaveCount(0);
    await expect(s.locator('[data-shift-end]')).toHaveCount(0);
    await expect(s.locator('[data-shift-history]')).toHaveCount(0);
    await expect(s.locator('[data-shift-period] [data-period="previous"]')).toBeVisible(); // the previous shift's window, without its text
    await expect(s.locator('[data-section="alarms"]')).toBeVisible();
    await expect(page.locator('sw-app [data-nav-dot="shift"]')).toHaveCount(0);
    expect(calls.filter((c) => c.path.startsWith('shift-handovers') && !/^shift-handovers\/(current|pending)/.test(c.path))).toEqual([]);
    await page.evaluate(() => document.fonts.ready);
    await expectNoScroll(page);
    await shot(page, 'scoped');
  });

  test('review L4: right after a handover the current shift is empty ("just begun") and its summary is not asked for yet', async ({ page }) => {
    const calls = await install(page, { latest: 'fresh' });
    await open(page);
    const s = scr(page);
    await pane(page, 'summary');
    await expect(s.locator('[data-shift-period] [data-period="current"][aria-pressed="true"]')).toBeVisible();
    await expect(s.locator('[data-pane-body="summary"] sw-state-panel[data-state="young"]')).toBeVisible();
    expect(calls.filter((c) => c.path.startsWith('?range=custom') && !c.path.includes('to='))).toEqual([]);
    await expectNoScroll(page);
    await shot(page, 'just-begun');
  });

  test('review M2: the minute\'s poll reads only the current state; the summary is read again only for a new window', async ({ page }) => {
    await page.clock.install();
    const calls = await install(page, { latest: 'mine' });
    await open(page);
    const s = scr(page);
    await pane(page, 'summary');
    await expect(s.locator('.tiles[data-state="ready"]')).toBeVisible();
    const count = (pred: (c: { path: string }) => boolean) => calls.filter(pred).length;
    const cur0 = count((c) => c.path === 'shift-handovers/current');
    const sum0 = count((c) => c.path.startsWith('?range='));
    for (let i = 1; i <= 3; i += 1) {
      // one minute at a time: the screen sets its next poll when the answer arrives (real network time), not on a fixed beat.
      // GATE-FLAKES-2720 (2.70 full run, phone: 2 reads, 3 expected): the next minute was run while this read's answer was still on its
      // way; the answer then set the next poll a minute after a moment inside that run, past its end. The clock moves on only once the
      // answer has arrived.
      const answer = page.waitForResponse((r) => r.url().endsWith('/api/v1/shift-handovers/current'));
      await page.clock.runFor(61_000);
      await expect.poll(() => count((c) => c.path === 'shift-handovers/current')).toBeGreaterThanOrEqual(cur0 + i);
      await (await answer).finished();
    }
    expect(count((c) => c.path.startsWith('?range='))).toBe(sum0); // the same window: no new read (and no new audit row)
    await s.locator('[data-shift-period] [data-period="day"]').click();
    await expect.poll(() => count((c) => c.path === '?range=24h')).toBe(1); // the reader's own action reads it
  });

  test('end shift: the open items of the previous shift are carried, one marked done, a new one added, the handover is sent', async ({ page }) => {
    const calls = await install(page, { latest: 'waiting' });
    await open(page);
    const s = scr(page);
    await s.locator('sw-page [data-shift-end]').click();
    const sheet = s.locator('shift-end-sheet');
    await expect(sheet.locator('[data-shift-rows] li[data-carried]')).toHaveCount(3);
    await expect(sheet.locator('[data-start="since_last"][aria-pressed="true"]')).toBeVisible();
    await sheet.locator('[data-shift-notes]').fill('הלילה עבר בשקט. השער הצפוני נבדק.');
    await sheet.locator('sw-checkbox[data-item="לבדוק את מצלמה 14 בלובי"]').click();
    await sheet.locator('[data-shift-new-item]').fill('להזמין נורות לחדר המדרגות');
    await sheet.locator('[data-shift-add]').click();
    await expect(sheet.locator('[data-shift-rows] li[data-added]')).toHaveCount(1);
    expect(await sheetBody(page, 'shift-end-sheet')).toBeGreaterThan(0);
    await expectNoScroll(page);
    await shot(page, 'end-shift-sheet');
    await sheet.locator('[data-shift-submit]').click();
    await expect(sheet.locator('[data-shift-end-sheet]')).toHaveCount(0);
    const sent = calls.find((c) => c.method === 'POST' && c.path === 'shift-handovers');
    expect(sent?.body).toEqual({
      start: 'since_last', notes: 'הלילה עבר בשקט. השער הצפוני נבדק.', closed: ['לבדוק את מצלמה 14 בלובי'], previous_id: 'h2',
      items: ['לוודא שהטכנאי הגיע לדלת החניון', 'להחזיר את המפתח של חדר החשמל', 'להזמין נורות לחדר המדרגות'],
    }); // review L7: a choice, never an instant from the client's clock
    await pane(page, 'handover');
    await expect(s.locator('[data-handover="h3"] [data-author]')).toHaveText('אני');
    await expect(s.locator('[data-shift-ack]')).toHaveCount(0); // never the author's own
  });

  test('history: newest first, paged, a handover opens whole and its shift can be shown', async ({ page }) => {
    const calls = await install(page);
    await open(page);
    const s = scr(page);
    await s.locator('[data-shift-history]').click();
    const sheet = s.locator('shift-history-sheet');
    await expect(sheet.locator('[data-history-row]')).toHaveCount(6);
    await expect(sheet.locator('[data-history-pager]')).toBeVisible();
    await shot(page, 'history');
    await sheet.locator('[data-history-row="h8"]').click();
    await expect(sheet.locator('[data-history-detail="h8"]')).toHaveAttribute('data-parts', '1'); // a short handover is one page
    await expect(sheet.locator('[data-history-detail="h8"] [data-reads] [data-reader]')).toHaveText(['מיכל לוי', 'אבי']);
    await expectNoScroll(page);
    await sheet.locator('[data-history-show]').click();
    await expect(s.locator('[data-shift-period] [data-period="handover"][aria-pressed="true"]')).toBeVisible();
    await expect.poll(() => calls.filter((c) => c.path.startsWith('?range=custom')).length).toBeGreaterThan(1); // asked for after the period is marked
  });

  test('review M3, worst case: 2,000 characters of notes and 10 long items - the end-of-shift sheet pages its rows, nothing scrolls', async ({ page }) => {
    const calls = await install(page, { worst: true });
    await open(page);
    const s = scr(page);
    await s.locator('sw-page [data-shift-end]').click();
    const sheet = s.locator('shift-end-sheet');
    await expect(sheet.locator('[data-shift-items]')).toHaveAttribute('data-rows', '10');
    await expect(sheet.locator('[data-shift-rows] li')).toHaveCount(5);
    await expect(sheet.locator('[data-shift-rows-pager]')).toBeVisible();
    await sheet.locator('[data-shift-notes]').fill(WORST_NOTES);
    await expect(sheet.locator('.count')).toHaveText(`${WORST_NOTES.length}/2000`);
    await page.evaluate(() => document.fonts.ready);
    expect(await sheetBody(page, 'shift-end-sheet')).toBeGreaterThan(0);
    await expectNoScroll(page, 'row page 1');
    await shot(page, 'end-shift-worst');
    await sheet.locator('[data-shift-rows-pager] [data-pager-next]').click();
    await expect(sheet.locator('[data-shift-items]')).toHaveAttribute('data-row-page', '2');
    await expect(sheet.locator('[data-shift-rows] li')).toHaveCount(5);
    await expectNoScroll(page);
    await sheet.locator('[data-shift-submit]').click();
    await expect(sheet.locator('[data-shift-end-sheet]')).toHaveCount(0);
    const sent = calls.find((c) => c.method === 'POST' && c.path === 'shift-handovers');
    expect(sent?.body).toMatchObject({ start: 'since_last', notes: WORST_NOTES, items: WORST_ITEMS, closed: [] }); // all ten handed on
  });

  test('review M3, worst case: the history\'s detail is paged - the notes first ("continued" as needed), then the items', async ({ page }) => {
    await install(page, { worst: true });
    await open(page);
    const s = scr(page);
    await s.locator('[data-shift-history]').click();
    const sheet = s.locator('shift-history-sheet');
    await sheet.locator('[data-history-row="h8"]').click();
    const detail = sheet.locator('[data-history-detail="h8"]');
    const parts = Number(await detail.getAttribute('data-parts'));
    expect(parts).toBeGreaterThan(2);
    await page.evaluate(() => document.fonts.ready);
    let notes = '';
    const items: string[] = [];
    for (let i = 1; i <= parts; i += 1) {
      await expect(detail).toHaveAttribute('data-part', String(i));
      expect(await sheetBody(page, 'shift-history-sheet')).toBeGreaterThan(0);
      await expectNoScroll(page, `part ${i}`);
      if (await detail.locator('[data-notes]').count()) notes += (notes ? '\n' : '') + (await detail.locator('[data-notes]').evaluate((e) => e.textContent ?? ''));
      items.push(...(await detail.locator('[data-items] li').allTextContents()).map((t) => t.trim()));
      if (i === 1) await shot(page, 'history-worst-notes');
      if (i === 2) await expect(detail.locator('[data-cont]')).toHaveText('הערות (המשך)');
      if (i === parts) {
        await expect(detail.locator('[data-reads]')).toBeVisible();
        await shot(page, 'history-worst-items');
      } else await sheet.locator('[data-history-parts] [data-pager-next]').click();
    }
    expect(notes.replace(/\s+/g, ' ')).toBe(WORST_NOTES.replace(/\s+/g, ' ')); // every word, once
    expect(items).toEqual(WORST_ITEMS);
  });

  test('empty: no handover yet, and a reader offered no section', async ({ page }) => {
    await install(page, { latest: 'none', sections: 'none' });
    await open(page);
    const s = scr(page);
    await expect(s.locator('[data-shift-period] [data-period="previous"]')).toHaveCount(0);
    await pane(page, 'summary');
    await expect(s.locator('[data-pane-body="summary"] sw-state-panel[data-state="empty"]')).toBeVisible();
    await pane(page, 'handover');
    await expect(s.locator('.hand sw-state-panel[data-state="empty"]')).toBeVisible();
    await shot(page, 'empty');
  });

  test('loading: still wells where the tiles and the handover will be', async ({ page }) => {
    await install(page, { slow: true });
    await page.goto('about:blank');
    await page.goto(url('/shift/now'));
    await expect(scr(page).locator('[data-state="loading"]')).toBeVisible({ timeout: 30_000 });
    await shot(page, 'loading');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('error: the current state cannot be read; the summary alone fails', async ({ page }) => {
    await install(page, { fail: 'current' });
    await open(page);
    await expect(scr(page).locator('sw-state-panel[data-state="error"]')).toBeVisible();
    await shot(page, 'error');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await install(page, { fail: 'summary' });
    await open(page);
    await pane(page, 'summary');
    await expect(scr(page).locator('[data-pane-body="summary"] sw-state-panel[data-state="error"]')).toBeVisible();
    await shot(page, 'error-summary');
  });

  test('the settings page: the part ships off; the administrator turns it on, picks the shift length and the history kept (system.configure)', async ({ page }) => {
    await installGeneratorMock(page, { perms: ['system.configure', 'reports.shift'], count: 0, modules: { tickets: false, shift: false } as unknown as { tickets: boolean } });
    let values = { enabled: false, default_hours: 12, keep_days: 365 }; // the shipped default (owner 13.12): off until an administrator turns it on
    const puts: unknown[] = [];
    await page.route('**/api/v1/shift-handovers/delivery', (route) => json(route, DELIVERY_OFF)); // SHIFT-AUTO-2670: the card beside it
    await page.route('**/api/v1/shift-handovers/settings', async (route) => {
      if (route.request().method() === 'PUT') {
        const b = route.request().postDataJSON();
        puts.push(b);
        values = { ...values, ...b };
      }
      return json(route, { values, ranges: { hours: [8, 12, 24], keep_days: { default: 365, min: 30, max: 1095 } } });
    });
    await page.route('**/api/v1/shift-handovers/pending', (route) => json(route, { enabled: true, pending: false, latest_id: null }));
    await page.goto('about:blank');
    await page.goto(url('/system/security/shift'));
    const form = page.locator('sw-app system-security shift-settings-form');
    await expect(form.locator('[data-shift-settings]')).toBeVisible({ timeout: 30_000 });
    const enabled = form.locator('sw-toggle[data-setting="enabled"]');
    await expect(enabled).not.toHaveAttribute('checked', '');
    await shot(page, 'settings-off');
    await enabled.click();
    await expect(enabled).toHaveAttribute('checked', '');
    await form.locator('[data-hours="8"]').click();
    await form.locator('[data-setting="keep_days"]').fill('90');
    await form.locator('[data-settings-save]').click();
    await expect.poll(() => puts.length).toBe(1);
    expect(puts[0]).toEqual({ enabled: true, default_hours: 8, keep_days: 90 });
    await expect(enabled).toHaveAttribute('checked', '');
    await shot(page, 'settings');
  });

  test('review L9: an administrator without reports.shift saves the settings and starts no handover poll', async ({ page }) => {
    await installGeneratorMock(page, { perms: ['system.configure'], count: 0, modules: { tickets: false, shift: true } as unknown as { tickets: boolean } });
    const values = { enabled: true, default_hours: 12, keep_days: 365 };
    let pending = 0;
    let saved = 0;
    await page.route('**/api/v1/shift-handovers/delivery', (route) => json(route, DELIVERY_OFF)); // SHIFT-AUTO-2670: the card beside it
    await page.route('**/api/v1/shift-handovers/settings', async (route) => {
      if (route.request().method() === 'PUT') saved += 1;
      return json(route, { values, ranges: { hours: [8, 12, 24], keep_days: { default: 365, min: 30, max: 1095 } } });
    });
    await page.route('**/api/v1/shift-handovers/pending', (route) => {
      pending += 1;
      return json(route, { enabled: true, pending: false, latest_id: null });
    });
    await page.goto('about:blank');
    await page.goto(url('/system/security/shift'));
    const form = page.locator('sw-app system-security shift-settings-form');
    await expect(form.locator('[data-shift-settings]')).toBeVisible({ timeout: 30_000 });
    await form.locator('[data-hours="8"]').click();
    await form.locator('[data-settings-save]').click();
    await expect.poll(() => saved).toBe(1);
    await expect(form.locator('[data-settings-save]')).toBeVisible();
    await page.waitForTimeout(1500);
    expect(pending).toBe(0);
  });
});
