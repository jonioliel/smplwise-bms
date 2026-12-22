import { test, expect, type Page, type Route } from '@playwright/test';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { settle } from './helpers/settle';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { named } from './helpers/unit-types';

// TENANTS-FILE-2690: the resident file and the apartment file of Tenant Relations (#/tenants/residents/file/<card|unit>/<id>: the
// residents tab draws `<tenants-file>` in place of its lists), every project (desktop 1440x900, tablet 1024x768, phone 390x844),
// against a mocked API: the head and the six parts the server lists, the change history with "from -> to", the activity log with its
// "who" filter and its server pages, inquiries with their tickets only while the tickets module is on, the access part's empty state and
// the logged "show" of a hidden code, the export, the apartment file with all its residents, the committee's file as the settings allow,
// a file the caller may not open, and no scrolling in the control screen (long Hebrew names, many rows). Invented data only.

// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const LONG = 'אלכסנדרה-מרגריטה בן־שושן־וייסנברג-רוזנטל';
const PARTS = ['details', 'inquiries', 'access', 'payments', 'messages', 'activity'] as const;
type Part = (typeof PARTS)[number];

interface Opts {
  /** the server answers 404 on every file route (module off meanwhile, or a card of a building this caller may not read) */
  gone?: boolean;
  level?: 'full' | 'basic' | 'with_payments';
  ticketsOn?: boolean;
  code?: 'hidden' | 'none' | 'never';
  /** round 2 (review F2 / F7): the per-user window is full - exports and reveals answer 429 with the server's sentence */
  limited?: boolean;
}

const LIMIT = {
  reveal: 'יותר מדי הצגות של מספרי טלפון וקודים בזמן קצר. אפשר לנסות שוב בעוד 40 שניות.',
  export: 'יותר מדי ייצואים של תיקים בזמן קצר. אפשר לנסות שוב בעוד 40 שניות.',
};

interface Calls {
  parts: { part: string; scope: string; q: URLSearchParams }[];
  reveals: unknown[];
  exports: { path: string; q: URLSearchParams }[];
}

const card = (id: string, name: string, role = 'owner', i = 0) => ({
  id, unit_id: 'u5', name, role, phone_masked: `••••••${String(10 + i).slice(-2)}`, wa_consent: i ? 'unknown' : 'yes', lives_from: '2024-05-01', lives_until: null, lang: 'he', revision: 3,
  app: i === 0 ? { state: 'link_sent', link_sent_at: '2026-12-01T08:00:00Z', devices: 0 } : { state: 'none', link_sent_at: null, devices: 0 },
});
const RESIDENTS = [card('c1', LONG, 'committee_chair', 0), card('c2', 'נועם לוי', 'owner', 1), card('c3', 'מיכל אברהם-גולדשטיין', 'tenant', 2)];

function events(n: number, cardName?: string) {
  // the management edits the card and shows the number; the resident pairs, reads and asks; the system delivers
  const kinds = ['user', 'resident', 'system'] as const;
  const residentActions = ['pair.completed', 'message.read', 'inquiry.opened', 'consent.changed'];
  return Array.from({ length: n }, (_, i) => {
    const kind = kinds[i % 3];
    const action = kind === 'user' ? (i % 2 ? 'reveal.phone' : 'card.updated') : kind === 'resident' ? residentActions[i % residentActions.length] : 'message.whatsapp';
    return {
      id: String(1000 - i), at: `2026-12-${String(1 + (i % 28)).padStart(2, '0')}T0${i % 10}:15:00Z`, action, actor_kind: kind,
      actor_name: kind === 'user' ? 'אולגה מחברת הניהול' : null, sensitive: action.startsWith('reveal.'),
      detail: action === 'card.updated' ? { name: { from: 'דנה לוי', to: `דנה לוי-כהן ${i}` }, phone: { from: '··01', to: '··77' } } : {},
      about: action === 'inquiry.opened' ? 'נזילה בחדר המדרגות בקומה השנייה ליד המעלית' : null, ...(cardName ? { card_id: 'c1', card_name: cardName } : {}),
    };
  });
}

function rowsOf(part: Part, ticketsOn: boolean, unit: boolean) {
  const who = unit ? { card_id: 'c2', card_name: 'נועם לוי' } : {};
  switch (part) {
    case 'details': return events(23, unit ? LONG : undefined).filter((e) => e.action === 'card.updated' || e.action === 'consent.changed');
    case 'activity': return events(37, unit ? LONG : undefined);
    case 'inquiries': return Array.from({ length: 9 }, (_, i) => ({
      id: `i${i}`, at: `2026-11-${String(10 + i)}T10:00:00Z`, subject: i === 0 ? 'נזילה גדולה מהתקרה בחדר המדרגות של הבניין ליד דלת הכניסה' : `פנייה ${i + 1}`,
      addressed_to: i % 2 ? 'committee' : 'management', state: ['new', 'open', 'answered', 'closed'][i % 4],
      ticket: ticketsOn && i % 3 === 0 ? { id: `t${i}`, number: 1200 + i, status: 'בטיפול', final: false } : null, ...who,
    }));
    case 'payments': return Array.from({ length: 14 }, (_, i) => ({
      id: `r${i}`, at: `2027-${String(1 + (i % 12)).padStart(2, '0')}-10`, charge_id: 'ch1', title: 'דמי ועד בית חודשיים לתחזוקת הלובי והמעליות', period: `2027-${String(1 + (i % 12)).padStart(2, '0')}`,
      due_date: `2027-${String(1 + (i % 12)).padStart(2, '0')}-10`, state: ['paid', 'reported', 'late', 'unpaid', 'exempt'][i % 5], amount_minor: 25000, currency: 'ILS', means: i % 5 === 0 ? 'transfer' : null,
    }));
    case 'messages': return Array.from({ length: 11 }, (_, i) => ({
      id: `m${i}`, at: `2026-12-${String(1 + i).padStart(2, '0')}T08:00:00Z`, title: i === 0 ? 'הפסקת מים מתוכננת בכל הבניין ביום שלישי בין השעות 09:00 ל-12:00' : `הודעה ${i + 1}`,
      urgent: i === 0, state: 'sent', reach: 'app', delivered_at: i % 2 ? '2026-12-02T08:00:00Z' : null, read_at: i % 4 === 1 ? '2026-12-02T09:00:00Z' : null, whatsapp: null, ...(unit ? { card_id: 'c2', card_name: 'נועם לוי' } : {}),
    }));
    default: return [];
  }
}

function partsFor(level: Opts['level']): Part[] {
  return level === 'basic' ? ['details', 'inquiries'] : level === 'with_payments' ? ['details', 'inquiries', 'payments'] : [...PARTS];
}

async function install(page: Page, o: Opts = {}): Promise<Calls> {
  const level = o.level ?? 'full';
  const mgmt = level === 'full';
  await installGeneratorMock(page, { perms: ['tenants.view', ...(mgmt ? ['tenants.manage', 'tenants.file', 'tenants.file.export', 'tenants.reveal'] : ['tenants.committee']), 'notices.view'], count: 0,
    modules: { tickets: !!o.ticketsOn, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const calls: Calls = { parts: [], reveals: [], exports: [] };
  const ticketsOn = !!o.ticketsOn;
  const can = { export: mgmt, reveal_phone: true, reveal: mgmt };
  const counts = (unit: boolean) => partsFor(level).map((id) => ({ id, count: id === 'access' ? 0 : rowsOf(id, ticketsOn, unit).length }));
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    if (p === 'tenants/summary') {
      return json(route, { kind: 'residential', buildings: [{ id: 'b-sea', name: 'מגדל הים', site_id: 's1', site_name: 'האתר', kind: 'residential', floors: 6, units: 19, cards: 31,
        committee: !mgmt, can_manage: mgmt, sees_phones: true }], can: { view: true, manage: mgmt, structure: false, phones: true, file: mgmt, file_export: mgmt, reveal: mgmt,
        messages_send: false, messages_urgent: false, receipts: false, inbox: mgmt, inbox_committee: !mgmt, payments_view: false, payments_manage: false, committee: !mgmt, configure: false } });
    }
    if (o.gone && /\/file/.test(p)) return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
    if (p === 'tenants/cards/c1/file' || p === 'tenants/cards/c2/file') {
      const c = p.includes('c1') ? RESIDENTS[0] : RESIDENTS[1];
      return json(route, { card: { ...c, unit_label: '5', floor_id: 'f2', floor_name: 'קומה 2', building_id: 'b-sea', building_name: 'מגדל הים' }, kind: 'residential', level,
        parts: counts(false), tickets_on: ticketsOn, can, unit: { id: 'u5', label: '5', residents: 3 } });
    }
    if (p === 'tenants/units/u5/file') {
      return json(route, { unit: { id: 'u5', label: '5', kind: 'apartment', floor_id: 'f2', floor_name: 'קומה 2', building_id: 'b-sea', building_name: 'מגדל הים' }, kind: 'residential', level,
        residents: RESIDENTS, former: mgmt ? 1 : 0, parts: counts(true), tickets_on: ticketsOn, can });
    }
    const exp = /^tenants\/(cards|units)\/[^/]+\/file\/export$/.exec(p);
    if (exp) {
      calls.exports.push({ path: p, q: u.searchParams });
      if (o.limited) return json(route, { code: 'rate_limited', user_message: LIMIT.export, retryable: true, details: { retry_after_s: 40 } }, 429);
      return route.fulfill({ status: 200, contentType: 'text/csv; charset=utf-8', headers: { 'Content-Disposition': `attachment; filename="${exp[1] === 'cards' ? 'resident-file' : 'apartment-file'}.csv"` },
        body: '﻿חלק,מועד,פריט,מצב,מי,פרטים\r\n' });
    }
    if (p === 'tenants/cards/c1/file/reveal' && m === 'POST') {
      calls.reveals.push(req.postDataJSON());
      if (o.limited) return json(route, { code: 'rate_limited', user_message: LIMIT.reveal, retryable: true, details: { retry_after_s: 40 } }, 429);
      return json(route, { value: 'code', shown: '4821', hide_after_s: 20 });
    }
    const part = /^tenants\/(cards|units)\/([^/]+)\/file\/([a-z]+)$/.exec(p);
    if (part && m === 'GET') {
      const id = part[3] as Part;
      calls.parts.push({ part: id, scope: part[1], q: u.searchParams });
      if (!partsFor(level).includes(id)) return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
      const offset = Number(u.searchParams.get('offset') ?? 0);
      const limit = Number(u.searchParams.get('limit') ?? 8);
      if (id === 'access') return json(route, { part: id, offset, limit, total: 0, rows: [], access: { phase: 'door_phase', hidden: [{ value: 'code', state: o.code ?? 'none' }] } });
      if (id === 'details' && !mgmt) return json(route, { part: id, offset, limit, total: 0, rows: [], limited: true });
      let rows = rowsOf(id, ticketsOn, part[1] === 'units') as Record<string, unknown>[];
      const who = u.searchParams.get('who');
      if (id === 'activity' && who) rows = rows.filter((r) => r.actor_kind === ({ resident: 'resident', management: 'user', system: 'system' } as Record<string, string>)[who]);
      return json(route, { part: id, offset, limit, total: rows.length, rows: rows.slice(offset, offset + limit) });
    }
    if (p === 'tenants/units/u5/cards') {
      return json(route, { unit: { id: 'u5', floor_id: 'f2', label: '5', kind: 'apartment', entrance: '', sort_order: 0, cards: 3, state: 'occupied', revision: 1 }, cards: RESIDENTS });
    }
    if (p === 'tenants/cards/c1' || p === 'tenants/cards/c2') {
      const c = p.endsWith('c1') ? RESIDENTS[0] : RESIDENTS[1];
      return json(route, { card: { ...c, building_id: 'b-sea', floor_id: 'f2', phone_confirmed: mgmt ? false : null, wa_consent_via: mgmt ? 'management' : null, marketing_consent: mgmt ? 'unknown' : null,
        link_sent_count: mgmt ? 0 : null, created_at: mgmt ? '2026-12-01T08:00:00Z' : null, updated_at: mgmt ? '2026-12-01T08:00:00Z' : null } });
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const fileUrl = (scope: 'card' | 'unit', id: string) => `/?design=a&skin=classic&scheme=light#/tenants/residents/file/${scope}/${id}`;
const scr = (page: Page) => page.locator('sw-app tenants-residents tenants-file');
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 900;
const isNarrow = (page: Page) => (page.viewportSize()?.width ?? 1440) < 1100;
/** A picture for the change note's evidence (test-results/tenants-file-2690/<project>-<name>.png; not a pixel baseline). */
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/tenants-file-2690/${test.info().project.name}-${name}.png` });

async function open(page: Page, o: Opts = {}, scope: 'card' | 'unit' = 'card', id = scope === 'card' ? 'c1' : 'u5') {
  const calls = await install(page, o);
  await gotoApp(page, fileUrl(scope, id));
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  return calls;
}

/** Nothing in the screen scrolls: not the document, not the screen, not a panel, not a list (a list is one page of what it holds). */
async function noScroll(page: Page) {
  await settle(page);
  const r = await scr(page).evaluate((host) => {
    const root = host.shadowRoot!;
    const over = (el: Element) => (el as HTMLElement).scrollHeight > (el as HTMLElement).clientHeight + 1 || (el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1;
    const shown = (el: Element) => (el as HTMLElement).offsetParent !== null;
    const boxes = [...root.querySelectorAll('.panel, .rows, .list, .details > *')].filter(shown);
    return {
      doc: document.documentElement.scrollHeight - innerHeight, docW: document.documentElement.scrollWidth - innerWidth,
      host: (host as HTMLElement).scrollHeight - (host as HTMLElement).clientHeight,
      boxes: boxes.filter(over).map((p) => `${p.tagName.toLowerCase()}.${p.className}`),
    };
  });
  expect(r.doc, 'the document does not scroll').toBeLessThanOrEqual(1);
  expect(r.docW, 'no sideways scroll').toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page, 'the screen');
  expect(r.host, 'the screen does not scroll').toBeLessThanOrEqual(1);
  expect(r.boxes, 'no panel or list overflows').toEqual([]);
}

async function pick(page: Page, part: Part, label: string) {
  const s = scr(page);
  if (isPhone(page)) {
    await s.locator('sw-tabs[data-file-tabs-narrow] sw-dropdown').click();
    await page.locator(`[role="option"][data-id="${part}"]`).filter({ hasText: label }).first().click();
  } else {
    await s.locator(`sw-tabs[data-file-tabs] [data-part-tab="${part}"]`).click();
  }
  await expect(s.locator(`[data-file-part="${part}"]`)).toBeVisible();
}

test.describe('TENANTS-FILE-2690 the resident file', () => {
  test('the management opens the resident file: the head, the six parts, the details with the change history; nothing scrolls', async ({ page }) => {
    const calls = await open(page);
    const s = scr(page);
    await expect(s.locator('[data-file-head="card"] [data-file-name]')).toHaveText(LONG);
    await expect(s.locator('[data-file-phone]')).toHaveText('••••••10');
    await expect(s.locator('[data-file-export]')).toBeVisible();
    if (!isPhone(page)) await expect(s.locator('sw-tabs[data-file-tabs] [data-part-tab]')).toHaveCount(6);
    await expect(s.locator('[data-file-part="details"]')).toBeVisible();
    if (isPhone(page)) {
      await expect(s.locator('tenants-resident-card')).toBeVisible();
      await s.locator('sw-segmented.dview').getByText('היסטוריית שינויים').click();
    } else {
      await expect(s.locator('tenants-resident-card')).toBeVisible();
    }
    const first = s.locator('[data-file-row]').first();
    await expect(first).toContainText('עדכון פרטים');
    await expect(first).toContainText('דנה לוי ← דנה לוי-כהן');
    await expect(first).toContainText('אולגה מחברת הניהול');
    await expect(s.locator('[data-file-span]')).toContainText('מתוך');
    if (!isNarrow(page)) {
      await expect(s.locator('[data-file-side] [data-file-resident]')).toHaveCount(3);
      await expect(s.locator('[data-file-side] [data-file-resident="c1"]')).toHaveAttribute('aria-current', 'true');
      await expect(s.locator('[data-file-side]')).toContainText('כל הצגת קוד וכל ייצוא נרשמים ביומן');
    }
    expect(calls.parts.some((c) => c.part === 'details' && Number(c.q.get('limit')) >= 1 && Number(c.q.get('limit')) <= 50)).toBe(true);
    await noScroll(page);
    await shot(page, 'details');
  });

  test('the activity log: both directions, the "who" filter and the server pages', async ({ page }) => {
    const calls = await open(page);
    const s = scr(page);
    await pick(page, 'activity', 'יומן פעילות');
    await expect(s.locator('[data-file-row]').first()).toBeVisible();
    await expect(s.locator('[data-actor="resident"]').first()).toBeVisible();
    await expect(s.locator('[data-actor="user"]').first()).toBeVisible();
    await noScroll(page);
    const per = Number(calls.parts.filter((c) => c.part === 'activity').at(-1)!.q.get('limit'));
    expect(per).toBeGreaterThanOrEqual(1);
    await expect(s.locator('[data-file-row]')).toHaveCount(Math.min(per, 37));
    await s.locator('[data-file-pager] sw-pager [data-pager-next]').click();
    await expect.poll(() => calls.parts.filter((c) => c.part === 'activity').at(-1)!.q.get('offset')).toBe(String(per));
    await s.locator('sw-segmented[data-file-who]').getByText('הנהלה').click();
    await expect.poll(() => calls.parts.filter((c) => c.part === 'activity').at(-1)!.q.get('who')).toBe('management');
    expect(calls.parts.filter((c) => c.part === 'activity').at(-1)!.q.get('offset')).toBe('0');
    await expect(s.locator('[data-actor="resident"]')).toHaveCount(0);
    await expect(s.locator('[data-actor="user"]').first()).toBeVisible();
    await noScroll(page);
    await shot(page, 'activity');
  });

  test('inquiries carry their ticket only while the tickets module is on', async ({ page }) => {
    await open(page, { ticketsOn: true });
    const s = scr(page);
    await pick(page, 'inquiries', 'פניות וקריאות');
    await expect(s.locator('[data-ticket="1200"]')).toContainText('קריאה 1200');
    await expect(s.locator('[data-tickets-off]')).toHaveCount(0);
    await noScroll(page);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.goto('about:blank');
    await open(page, { ticketsOn: false });
    await pick(page, 'inquiries', 'פניות וקריאות');
    await expect(scr(page).locator('[data-file-row]').first()).toBeVisible();
    await expect(scr(page).locator('[data-ticket]')).toHaveCount(0);
    await expect(scr(page).locator('[data-tickets-off]')).toBeVisible();
  });

  test('access: the empty state until the door phase; a hidden code is shown once, after the server logged it', async ({ page }) => {
    const calls = await open(page, { code: 'hidden' });
    const s = scr(page);
    await pick(page, 'access', 'גישה ודלתות');
    await expect(s.locator('[data-file-door-phase]')).toBeVisible();
    const code = s.locator('[data-hidden="code"]');
    await expect(code.locator('[data-code-shown="no"]')).toHaveText('••••');
    await code.locator('[data-reveal-code]').click();
    await expect(code.locator('[data-code-shown="yes"]')).toHaveText('4821');
    expect(calls.reveals).toEqual([{ value: 'code' }]);
    await expect(code.locator('[data-reveal-code]')).toBeDisabled();
    await noScroll(page);
    await shot(page, 'access');
  });

  test('access with nothing stored: no "show" key at all', async ({ page }) => {
    const calls = await open(page, { code: 'none' });
    await pick(page, 'access', 'גישה ודלתות');
    await expect(scr(page).locator('[data-hidden="code"][data-state="none"]')).toContainText('אין קוד שמור');
    await expect(scr(page).locator('[data-reveal-code]')).toHaveCount(0);
    expect(calls.reveals).toEqual([]);
  });

  test('payments and messages: one page of what the panel holds', async ({ page }) => {
    await open(page);
    const s = scr(page);
    await pick(page, 'payments', 'תשלומים');
    await expect(s.locator('[data-file-row]').first()).toContainText('250 ₪');
    await noScroll(page);
    await pick(page, 'messages', 'הודעות');
    await expect(s.locator('[data-file-row]').first()).toContainText('דחופה');
    await noScroll(page);
  });

  test('export: the file downloads in the page language and the screen says it was logged', async ({ page }) => {
    const calls = await open(page);
    const s = scr(page);
    const download = page.waitForEvent('download');
    await s.locator('[data-file-export]').click();
    expect((await download).suggestedFilename()).toBe('resident-file.csv');
    expect(calls.exports).toHaveLength(1);
    expect(calls.exports[0].path).toBe('tenants/cards/c1/file/export');
    expect(calls.exports[0].q.get('lang')).toBe('he');
    await expect(s.locator('[data-notice]')).toContainText('נרשם ביומן');
  });

  test('round 2: past the per-user window an export or a "show" says when to try again, and nothing downloads or shows', async ({ page }) => {
    const calls = await open(page, { limited: true, code: 'hidden' });
    const s = scr(page);
    let downloads = 0;
    page.on('download', () => (downloads += 1));
    await s.locator('[data-file-export]').click();
    await expect(s.locator('[data-export-error]')).toHaveText(LIMIT.export);
    await expect(s.locator('[data-notice]')).toHaveCount(0);
    expect(calls.exports).toHaveLength(1);
    expect(downloads).toBe(0);
    await pick(page, 'access', 'גישה ודלתות');
    const code = s.locator('[data-hidden="code"]');
    await code.locator('[data-reveal-code]').click();
    await expect(s.locator('[data-code-error]')).toHaveText(LIMIT.reveal);
    await expect(code.locator('[data-code-shown="no"]')).toHaveText('••••');
    await noScroll(page);
    await shot(page, 'limited');
  });

  test('the apartment file: from the resident to the whole apartment - all its residents, each a way to their file', async ({ page }) => {
    await open(page);
    const s = scr(page);
    await s.locator('sw-segmented[data-file-scope]').getByText('כל היחידה').click();
    await expect(s.locator('[data-file-head="unit"]')).toBeVisible();
    await expect(s.locator('[data-file-head="unit"] [data-file-name]')).toHaveText('תיק דירה 5');
    await expect(s.locator('[data-file-residents]')).toHaveText('3 דיירים');
    const residents = isNarrow(page) ? s.locator('[data-file-head="unit"] [data-file-resident]') : s.locator('[data-file-side] [data-file-resident]');
    await expect(residents).toHaveCount(3);
    await pick(page, 'activity', 'יומן פעילות');
    await expect(s.locator('[data-file-row]').first()).toContainText(LONG);
    await noScroll(page);
    await shot(page, 'apartment');
    await residents.filter({ hasText: 'נועם לוי' }).first().click();
    await expect(s.locator('[data-file-head="card"] [data-file-name]')).toHaveText('נועם לוי');
  });

  test('the committee sees what the settings allow: the basic file, no export, the history stays the management\'s', async ({ page }) => {
    const calls = await open(page, { level: 'basic' });
    const s = scr(page);
    await expect(s.locator('[data-file-level="basic"]')).toBeVisible();
    await expect(s.locator('[data-file-export]')).toHaveCount(0);
    if (!isPhone(page)) await expect(s.locator('sw-tabs[data-file-tabs] [data-part-tab]')).toHaveCount(2);
    if (isPhone(page)) await s.locator('sw-segmented.dview').getByText('היסטוריית שינויים').click();
    await expect(s.locator('[data-file-limited]')).toBeVisible();
    expect(calls.parts.map((c) => c.part).every((p) => p === 'details' || p === 'inquiries')).toBe(true);
    await noScroll(page);
  });

  test('a file the caller may not open (or the module off): one quiet state, nothing else', async ({ page }) => {
    await open(page, { gone: true });
    await expect(scr(page).locator('[data-file-gone]')).toBeVisible();
    await expect(scr(page).locator('[data-file-head]')).toHaveCount(0);
  });
});
