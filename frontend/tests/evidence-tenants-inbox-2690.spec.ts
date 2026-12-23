import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import type { TenantInquiry, TenantInquiryDetail, TenantInquiryMessage, TenantInquiryPage, TenantInquiryPhotoStorage, TenantInquiryReplies } from '../src/api/tenants-inquiries';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { named } from './helpers/unit-types';

// TENANTS-INBOX-2690: the operator's inquiries tab of Tenant Relations on the REAL build against mocked routes (fake buildings and
// names only) - the tab under the category, the filters with the new count, the list and the conversation (two columns on a wide
// screen, list then conversation on a phone), a canned answer sent with the inquiry's revision, "open a service ticket" (offered only
// when the server says so; the dialog reads the departments the user may open a ticket in), close on the second press, a stale
// revision read again with a note, a user without the inbox permissions never offered the tab, and the photo storage warning with
// the management's "free space". Nothing scrolls sideways; on desktop and tablet the list does not scroll the page either.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-inbox-2690.spec.ts --workers=2
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test-results/tenants-inbox-2690');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const notFound = (route: Route) => json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
const NOW = '2026-12-15T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.inbox', 'tickets.create', 'notices.view'];
// a 1x1 picture for the conversation's photo (the browser draws it from the blob; the server's own answer is a re-encoded JPEG)
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const inquiry = (id: string, subject: string, state: TenantInquiry['state'], at: string, o: Partial<TenantInquiry> = {}): TenantInquiry => ({
  id, building_id: 'b1', building: 'בניין הדקל', unit_id: 'u3', unit: '3', card_id: 'c3', card_name: 'נועה לדוגמה', card_removed: false,
  addressed_to: 'committee', subject, state, new: state === 'new', photos: 0, ticket: null, created_at: at, updated_at: at, last_resident_at: at, revision: 1, ...o,
});
const resident = (id: string, body: string, at: string, photo = false): TenantInquiryMessage => ({
  id, author_kind: 'resident', author_name: '', body, at, canned: false, photo: photo ? { id: 'p1', width: 640, height: 480 } : null,
});

type Call = { method: string; path: string; body: unknown };

interface World {
  calls: Call[];
  /** the next write answers 409 (a stale revision: someone else answered first) */
  staleOnce: boolean;
}

async function install(page: Page, o: { perms?: string[]; ticketAction?: boolean; storage?: TenantInquiryPhotoStorage } = {}): Promise<World> {
  const w: World = { calls: [], staleOnce: false };
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: o.perms ?? PERMS, count: 0,
    modules: { tickets: true, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  const rows: TenantInquiry[] = [
    inquiry('q1', 'נזילה בחדר המדרגות', 'new', '2026-12-15T07:40:00Z', { photos: 1 }),
    inquiry('q2', 'רעש מהגג בלילות', 'open', '2026-12-14T19:10:00Z', { unit: '5', unit_id: 'u5', card_id: 'c5', card_name: 'אורי לדוגמה', addressed_to: 'management' }),
    inquiry('q3', 'מנורה שרופה בלובי', 'answered', '2026-12-13T09:00:00Z', { unit: '6', unit_id: 'u6', card_id: 'c6', card_name: 'שירה לדוגמה' }),
    inquiry('q4', 'שלט חניה', 'closed', '2026-12-10T09:00:00Z', { unit: '1', unit_id: 'u1', card_id: 'c1', card_name: 'רון לדוגמה' }),
  ];
  const messages: Record<string, TenantInquiryMessage[]> = {
    q1: [resident('m1', 'יש נזילה מהתקרה בקומה 2, ליד המעלית.', '2026-12-15T07:40:00Z', true)],
    q2: [resident('m2', 'כבר שלושה לילות יש רעש של מנוע מהגג.', '2026-12-14T19:10:00Z')],
    q3: [resident('m3', 'המנורה בלובי לא דולקת.', '2026-12-13T09:00:00Z'),
      { id: 'm4', author_kind: 'user', author_name: 'דנה', body: 'תודה, החשמלאי יגיע מחר.', at: '2026-12-13T10:00:00Z', canned: false, photo: null }],
    q4: [resident('m5', 'השלט נפל.', '2026-12-10T09:00:00Z')],
  };
  const replies: TenantInquiryReplies = {
    can_edit: true,
    replies: [{ id: 'r1', title: 'קיבלנו', body: 'קיבלנו את הפנייה ונטפל בה בהקדם.', lang: 'he', sort_order: 1, revision: 1 }],
  };
  const counts = () => ({
    new: rows.filter((q) => q.state === 'new').length, open: rows.filter((q) => q.state === 'open').length,
    answered: rows.filter((q) => q.state === 'answered').length, closed: rows.filter((q) => q.state === 'closed').length,
  });
  const detail = (q: TenantInquiry): TenantInquiryDetail => ({
    inquiry: q, messages: messages[q.id],
    actions: { reply: q.state !== 'closed', close: q.state !== 'closed', ticket: (o.ticketAction ?? true) && !q.ticket && q.state !== 'closed' },
  });
  const bump = (q: TenantInquiry, patch: Partial<TenantInquiry>) => Object.assign(q, patch, { revision: q.revision + 1, updated_at: NOW });

  await page.route('**/api/v1/tickets/meta', (route) => json(route, { departments: [
    { id: 'd1', name: 'אחזקה', can_create: true, categories: [{ id: 'k1', name: 'אינסטלציה' }] },
    { id: 'd2', name: 'גבייה', can_create: false, categories: [] },
  ] }));
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body: unknown = method === 'GET' || method === 'DELETE' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })();
    w.calls.push({ method, path: p + u.search, body });
    if (p === 'tenants/summary') return json(route, { kind: 'residential', buildings: [], can: {} });
    if (p === 'tenants/inquiry-replies' && method === 'GET') return json(route, replies);
    // TENANTS-ANSWERS-B-2690 Q45: editing a canned answer sends its revision back; the server raises it by one
    const rp = /^tenants\/inquiry-replies\/([a-z0-9]+)$/.exec(p);
    if (rp && method === 'PATCH') {
      const r = replies.replies.find((x) => x.id === rp[1]);
      const b = body as { revision?: number; title?: string; body?: string };
      if (!r) return notFound(route);
      if (b.revision !== r.revision) return json(route, { code: 'tenants_canned_moved', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 409);
      Object.assign(r, { title: b.title ?? r.title, body: b.body ?? r.body, revision: r.revision + 1 });
      return json(route, { reply: r });
    }
    if (p === 'tenants/inquiry-photos' && method === 'GET') return o.storage ? json(route, o.storage) : notFound(route);
    if (p === 'tenants/inquiry-photos/purge' && method === 'POST' && o.storage) {
      const days = (body as { closed_days?: number }).closed_days;
      const gone = o.storage.purgeable.find((x) => x.days === days) ?? { photos: 0, bytes: 0 };
      o.storage = { ...o.storage, used: o.storage.used - gone.bytes, photos: o.storage.photos - gone.photos, level: 'ok',
        purgeable: o.storage.purgeable.map((x) => (x.days >= (days ?? 0) ? { ...x, photos: 0, bytes: 0 } : x)) };
      return json(route, { photos: gone.photos, bytes: gone.bytes, failed: 0 });
    }
    if (p === 'tenants/inquiries' && method === 'GET') {
      const state = u.searchParams.get('state') ?? 'active';
      const shown = rows.filter((q) => (state === 'active' ? q.state !== 'closed' : q.state === state));
      const page: TenantInquiryPage = { inquiries: shown, next: null, counts: counts() };
      return json(route, page);
    }
    const m = /^tenants\/inquiries\/([a-z0-9]+)(?:\/(reply|close|ticket|photos\/p1))?$/.exec(p);
    const q = m && rows.find((x) => x.id === m[1]);
    if (!m || !q) return notFound(route);
    if (m[2] === 'photos/p1') return route.fulfill({ status: 200, contentType: 'image/jpeg', body: PIXEL });
    if (!m[2] && method === 'GET') {
      if (q.state === 'new') bump(q, { state: 'open', new: false }); // opened by an addressee: no longer new for anyone
      return json(route, detail(q));
    }
    const b = body as { revision?: number; text?: string; canned_id?: string; department_id?: string; title?: string };
    if (w.staleOnce || b.revision !== q.revision) {
      w.staleOnce = false;
      bump(q, {}); // someone else wrote meanwhile
      return json(route, { code: 'tenants_inquiry_moved', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 409);
    }
    if (m[2] === 'reply') {
      messages[q.id] = [...messages[q.id], { id: `m${Date.now()}`, author_kind: 'user', author_name: 'דנה', body: b.text ?? '', at: NOW, canned: !!b.canned_id, photo: null }];
      bump(q, { state: 'answered' });
    } else if (m[2] === 'close') bump(q, { state: 'closed' });
    else if (m[2] === 'ticket') bump(q, { ticket: { id: 't1', number: 1042, status: 'new', final: false } });
    return json(route, detail(q));
  });
  return w;
}

async function noSidewaysScroll(page: Page) {
  await expectNoSidewaysScroll(page);
}

const wide = () => test.info().project.name !== 'mobile';
const inbox = (page: Page) => page.locator('sw-app tenants-inbox');

test.describe("Tenant Relations: residents' inquiries (operator)", () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('the tab: filters with the new count, the list, the conversation with its photo; the page does not scroll', async ({ page }) => {
    const w = await install(page);
    await page.goto(url('/tenants/inquiries'));
    const root = inbox(page);
    await expect(root.locator('[data-inquiry]')).toHaveCount(3); // the open ones: new, open, answered
    await expect(root.locator('[data-filter="new"]')).toContainText('חדשות (1)');
    await expect(root.locator('[data-inquiry="q1"] .tag')).toHaveText('חדשה');
    await expect(root.locator('[data-inquiry="q2"]')).toContainText('לניהול');
    if (wide()) {
      await expect(page.locator('sw-app sw-tabs[data-area-tabs]').first().locator('[role="tab"]')).toHaveText(['דיירים', 'פניות', 'לוח הודעות']);
      await expect(root.locator('[data-inbox-reader]')).toBeVisible(); // two columns: the reader waits beside the list
      const tall = await page.evaluate(() => document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight);
      expect(tall).toBeLessThanOrEqual(1);
    }
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `list-${test.info().project.name}.png`) });

    await root.locator('[data-inquiry="q1"]').click();
    await expect(root.locator('[data-conversation] [data-message]')).toHaveCount(1);
    await expect(root.locator('[data-conversation] [data-author="resident"]')).toContainText('נועה לדוגמה');
    await expect(root.locator('img[data-photo="p1"]')).toBeVisible();
    await expect(root.locator('[data-inquiry="q1"] .tag')).toHaveText('נפתחה'); // opened: no longer new (the list is read again)
    expect(w.calls.some((c) => c.method === 'GET' && c.path === 'tenants/inquiries/q1/photos/p1')).toBe(true);
    if (!wide()) await expect(root.locator('[data-inbox-list]')).toBeHidden(); // the phone: the conversation alone, with a way back
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `conversation-${test.info().project.name}.png`) });

    await root.locator('[data-filter="closed"]').click();
    if (!wide()) await root.locator('sw-button.back').click();
    await expect(root.locator('[data-inquiry]')).toHaveCount(1);
    await expect(root.locator('[data-inquiry="q4"]')).toContainText('שלט חניה');
  });

  test('a canned answer goes with the revision; a stale revision is read again with a note', async ({ page }) => {
    const w = await install(page);
    await page.goto(url('/tenants/inquiries'));
    const root = inbox(page);
    await root.locator('[data-inquiry="q2"]').click();
    await expect(root.locator('[data-conversation] [data-message]')).toHaveCount(1);
    await root.locator('select[data-canned]').selectOption('r1');
    await expect(root.locator('textarea[data-reply]')).toHaveValue('קיבלנו את הפנייה ונטפל בה בהקדם.');
    await root.locator('sw-button[data-send]').click();
    await expect(root.locator('[data-conversation] [data-author="user"]')).toHaveCount(1);
    const sent = w.calls.find((c) => c.method === 'POST' && c.path === 'tenants/inquiries/q2/reply');
    expect(sent?.body).toEqual({ revision: 1, text: 'קיבלנו את הפנייה ונטפל בה בהקדם.', canned_id: 'r1' }); // an open inquiry: reading it moves nothing
    await expect(root.locator('textarea[data-reply]')).toHaveValue('');
    await expect(root.locator('[data-inquiry="q2"] .tag')).toHaveText('נענתה');

    w.staleOnce = true;
    await root.locator('textarea[data-reply]').fill('עוד פרט');
    await root.locator('sw-button[data-send]').click();
    await expect(root.locator('[data-note]')).toHaveText('הפנייה השתנתה בינתיים. הנתונים רועננו');
    await expect(root.locator('[data-conversation] [data-author="user"]')).toHaveCount(1); // nothing was added
    await expect(root.locator('textarea[data-reply]')).toHaveValue('עוד פרט'); // the draft stays for a second try
    await noSidewaysScroll(page);
  });

  test('a canned answer is edited in the same form, with its revision (owner answer Q45)', async ({ page }) => {
    const w = await install(page);
    await page.goto(url('/tenants/inquiries'));
    const root = inbox(page);
    await root.locator('sw-button[data-canned-manage]').click();
    const dlg = root.locator('sw-dialog[data-canned-dialog]');
    await dlg.locator('sw-button[data-canned-edit="r1"]').click();
    await expect(dlg.locator('input[maxlength="60"]')).toHaveValue('קיבלנו');
    await dlg.locator('textarea[maxlength="1000"]').fill('קיבלנו, נחזור אליכם עוד היום.');
    await expect(dlg.locator('sw-button[data-canned-save]')).toContainText('שמירת השינוי');
    await page.screenshot({ path: path.join(OUT, `canned-edit-${test.info().project.name}.png`) });
    await dlg.locator('sw-button[data-canned-save]').click();
    await expect.poll(() => w.calls.find((c) => c.method === 'PATCH')?.body).toEqual({ revision: 1, title: 'קיבלנו', body: 'קיבלנו, נחזור אליכם עוד היום.' });
    await expect(dlg.locator('sw-button[data-canned-save]')).toContainText('הוספה'); // back to adding a new one
    await expect(dlg.locator('[data-canned-reply="r1"] span')).toHaveAttribute('title', 'קיבלנו, נחזור אליכם עוד היום.');
    if (wide()) expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight)).toBeLessThanOrEqual(1);
    await noSidewaysScroll(page);
  });

  test('open a service ticket: the departments the user may open in, one ticket, the number shown; close on the second press', async ({ page }) => {
    const w = await install(page);
    await page.goto(url('/tenants/inquiries'));
    const root = inbox(page);
    await root.locator('[data-inquiry="q1"]').click();
    await root.locator('sw-button[data-ticket]').click();
    const dialog = root.locator('sw-dialog[data-ticket-dialog]');
    await expect(dialog.locator('select[data-department] option')).toHaveText(['אחזקה']); // not the department without tickets.create
    await expect(dialog.locator('input[data-ticket-title]')).toHaveValue('נזילה בחדר המדרגות');
    await page.screenshot({ path: path.join(OUT, `ticket-${test.info().project.name}.png`) });
    await dialog.locator('sw-button[data-create]').click();
    await expect(root.locator('sw-dialog[data-ticket-dialog]')).toHaveCount(0);
    await expect(root.locator('[data-note]')).toHaveText('נפתחה קריאה 1042');
    await expect(root.locator('[data-inbox-reader] .tag').first()).toHaveText('בטיפול · קריאה 1042');
    await expect(root.locator('sw-button[data-ticket]')).toHaveCount(0); // one ticket per inquiry
    const made = w.calls.filter((c) => c.method === 'POST' && c.path === 'tenants/inquiries/q1/ticket');
    expect(made).toHaveLength(1);
    // revision 2: the first opening by an addressee moved it
    expect(made[0].body).toEqual({ revision: 2, department_id: 'd1', title: 'נזילה בחדר המדרגות', description: 'יש נזילה מהתקרה בקומה 2, ליד המעלית.',
      category_id: null, place_text: 'בניין הדקל · דירה 3' });

    const close = root.locator('sw-button[data-close]');
    await close.click();
    await expect(close).toHaveText('לחיצה נוספת סוגרת');
    expect(w.calls.some((c) => c.path === 'tenants/inquiries/q1/close')).toBe(false); // the first press only asks
    await close.click();
    await expect(root.locator('[data-closed]')).toBeVisible();
    await expect(root.locator('[data-answer]')).toHaveCount(0);
  });

  test('the ticket action is absent when the server does not offer it (tickets module off or no tickets.create)', async ({ page }) => {
    await install(page, { ticketAction: false });
    await page.goto(url('/tenants/inquiries'));
    const root = inbox(page);
    await root.locator('[data-inquiry="q2"]').click();
    await expect(root.locator('[data-answer]')).toBeVisible();
    await expect(root.locator('sw-button[data-ticket]')).toHaveCount(0);
  });

  test('a user without the inbox permissions is never offered the tab', async ({ page }) => {
    const w = await install(page, { perms: ['tenants.view', 'notices.view'] });
    await page.goto(url('/tenants/inquiries'));
    await expect(page).not.toHaveURL(/#\/tenants\/inquiries$/);
    if (wide()) await expect(page.locator('sw-app sw-tabs[data-area-tabs]').first().locator('[role="tab"]')).toHaveText(['דיירים', 'לוח הודעות']);
    expect(w.calls.filter((c) => c.path.startsWith('tenants/inquir'))).toEqual([]);
  });

  test('photo storage: a warning when it is near full or photos were refused; the management frees space from old closed inquiries', async ({ page }) => {
    const GB = 1024 ** 3;
    const w = await install(page, { storage: { used: Math.round(1.7 * GB), cap: 2 * GB, level: 'near', photos: 640, refused_7d: 3, can_purge: true, purgeable: [
      { days: 30, photos: 40, bytes: 90 * 1024 ** 2 }, { days: 90, photos: 25, bytes: 60 * 1024 ** 2 }, { days: 180, photos: 10, bytes: 20 * 1024 ** 2 }, { days: 365, photos: 0, bytes: 0 },
    ] } });
    await page.goto(url('/tenants/inquiries'));
    const root = inbox(page);
    const line = root.locator('[data-storage]');
    await expect(line).toHaveAttribute('data-storage', 'near');
    await expect(line).toContainText('כמעט מלא');
    await expect(line.locator('[data-storage-refused]')).toHaveText('השבוע נדחו 3 תמונות');
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `storage-${test.info().project.name}.png`) });
    await root.locator('sw-button[data-purge-open]').click();
    const dialog = root.locator('sw-dialog[data-purge-dialog]');
    await expect(dialog.locator('[data-purge-count]')).toContainText('יימחקו 25 תמונות'); // 90 days unless chosen otherwise
    await dialog.locator('[data-days="365"]').click();
    await expect(dialog.locator('[data-purge-count]')).toHaveText('אין תמונות של פניות שנסגרו לפני זמן רב כל כך');
    await dialog.locator('[data-days="30"]').click();
    await expect(dialog.locator('[data-purge-count]')).toContainText('יימחקו 40 תמונות');
    await noSidewaysScroll(page);
    await page.screenshot({ path: path.join(OUT, `purge-${test.info().project.name}.png`) });
    await dialog.locator('sw-button[data-purge]').click();
    await expect(root.locator('sw-dialog[data-purge-dialog]')).toHaveCount(0);
    await expect(root.locator('[data-storage-note]')).toContainText('נמחקו 40 תמונות');
    await expect(line).toHaveAttribute('data-storage', 'ok');
    expect(w.calls.filter((c) => c.method === 'POST' && c.path === 'tenants/inquiry-photos/purge').map((c) => c.body)).toEqual([{ closed_days: 30 }]);
  });

  test('photo storage: a committee member sees the warning and is told the management frees space', async ({ page }) => {
    const storage: TenantInquiryPhotoStorage = { used: 2 * 1024 ** 3, cap: 2 * 1024 ** 3, level: 'full', photos: 700, refused_7d: 0, can_purge: false, purgeable: [] };
    await install(page, { storage });
    await page.goto(url('/tenants/inquiries'));
    const root = inbox(page);
    await expect(root.locator('[data-storage]')).toHaveAttribute('data-storage', 'full');
    await expect(root.locator('[data-storage]')).toContainText('דיירים לא יכולים לצרף תמונות');
    await expect(root.locator('[data-purge-ask]')).toBeVisible();
    await expect(root.locator('sw-button[data-purge-open]')).toHaveCount(0);
    await noSidewaysScroll(page);
  });

  test('photo storage: no warning line while all is well', async ({ page }) => {
    const w = await install(page, { storage: { used: 1024 ** 3, cap: 2 * 1024 ** 3, level: 'ok', photos: 300, refused_7d: 0, can_purge: true, purgeable: [] } });
    await page.goto(url('/tenants/inquiries'));
    const root = inbox(page);
    await expect(root.locator('[data-inquiry]')).toHaveCount(3);
    await expect.poll(() => w.calls.some((c) => c.path === 'tenants/inquiry-photos')).toBe(true);
    await expect(root.locator('[data-storage]')).toHaveCount(0);
  });
});
