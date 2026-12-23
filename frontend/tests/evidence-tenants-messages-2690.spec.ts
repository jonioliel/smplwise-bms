import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock, url } from './generator-mocks';
import { settle } from './helpers/settle';
import type { TenantMessageCompose, TenantMessageDetail, TenantMessagePreview, TenantMessageSent, TenantRemindPreview } from '../src/api/tenants-messages';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { named } from './helpers/unit-types';

// TENANTS-MSG-2690: the messages screen of Tenant Relations on the REAL build against mocked routes (invented buildings and names, no
// phone number anywhere) - who (a ready rule, a floor and a unit on the building picture), what (a template, the channels), who gets it
// (the server's preview: people, in the app, by WhatsApp, on the board, who will not get it and why, the WhatsApp estimate), the second
// press, the send with the preview's token, a changed audience answered with the new preview, and the sent messages (counts, every
// WhatsApp refusal, names, the reminder, the withdrawal). Review fixes 2026-12-15: the preview counts who will not get it (no names),
// the reminder says who it will not reach and why, and a counts-only reader of an audience under three people sees no read counts and
// no reminder. Desktop: three columns; tablet and phone: one step at a time. Nothing scrolls.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-tenants-messages-2690.spec.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../test-results/tenants-msg-2690');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const NOW = '2026-12-15T08:00:00Z';
const PERMS = ['tenants.view', 'tenants.manage', 'tenants.messages.send', 'tenants.messages.urgent', 'tenants.receipts', 'notices.view'];

const unit = (id: string, label: string, cards = 1) => ({ id, label, kind: 'apartment', cards });
const COMPOSE: TenantMessageCompose = {
  buildings: [{ id: 'b1', name: 'בניין הדקל', site_name: 'אתר לדוגמה' }, { id: 'b2', name: 'בניין התמר', site_name: 'אתר לדוגמה' }],
  building_id: 'b1',
  rules: ['all', 'owners', 'tenants', 'committee', 'business', 'without_app'],
  templates: [{ id: 't1', label: 'הפסקת מים', title: 'הפסקת מים מחר', body: 'בין 09:00 ל-12:00 לא יהיו מים.', urgent: false }],
  limits: { title: 120, body: 850, board_days: [1, 30, 7], remind: 3 },
  floors: [
    { id: 'f2', name: '2', level: 2, units: [unit('u6', '6'), unit('u7', '7')] },
    { id: 'f1', name: '1', level: 1, units: [unit('u3', '3'), unit('u4', '4'), unit('u5', '5', 0)] },
    { id: 'f0', name: '0', level: 0, units: [unit('u1', '1'), unit('u2', '2')] },
  ],
  boards: [{ id: 'bd1', name: 'לובי' }],
  notices_on: true,
  whatsapp: { mode: 'unpaired_or_urgent', share_pct: 50, mapped: true },
  may_urgent: true,
  receipts: 'names',
  confirm_over: 1,
  may_templates: true,
  author: 'management',
};
// one person per unit: how each would be reached under the default setting
const PEOPLE: Record<string, { card: string; name: string; unit: string; reach: 'app' | 'whatsapp' | 'none'; reason?: string; role: string }> = {
  u1: { card: 'c1', name: 'נועה לדוגמה', unit: '1', reach: 'app', role: 'owner' },
  u2: { card: 'c2', name: 'אורי לדוגמה', unit: '2', reach: 'none', reason: 'no_phone', role: 'tenant' },
  u3: { card: 'c3', name: 'מאיה לדוגמה', unit: '3', reach: 'whatsapp', role: 'tenant' },
  u4: { card: 'c4', name: 'יואב לדוגמה', unit: '4', reach: 'app', role: 'owner' },
  u6: { card: 'c6', name: 'שירה לדוגמה', unit: '6', reach: 'none', reason: 'no_consent', role: 'tenant' },
  u7: { card: 'c7', name: 'עידו לדוגמה', unit: '7', reach: 'whatsapp', role: 'tenant' },
};
type Input = { building_id: string; audience: { rule: string; floors?: string[]; units?: string[] }; title: string; body: string; urgent: boolean; board: boolean; whatsapp: boolean; board_days?: number;
  site_boards?: boolean };

function hash(s: string): string {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return `tok${(h >>> 0).toString(16)}`;
}

function previewOf(input: Input, extra = 0, names = false): TenantMessagePreview {
  const floors = new Set(input.audience.floors ?? []);
  const units = new Set(input.audience.units ?? []);
  const all = !floors.size && !units.size;
  const ids = COMPOSE.floors!.flatMap((f) => f.units.filter((u) => all || floors.has(f.id) || units.has(u.id)).map((u) => u.id));
  let people = ids.map((id) => PEOPLE[id]).filter(Boolean);
  if (input.audience.rule === 'owners') people = people.filter((p) => p.role === 'owner');
  const wa = input.whatsapp ? people.filter((p) => p.reach === 'whatsapp' || (input.urgent && p.reach === 'app')) : [];
  const none = people.filter((p) => p.reach === 'none' || (!input.whatsapp && p.reach === 'whatsapp'));
  const groups = new Map<string, typeof people>();
  for (const p of none) {
    const r = p.reach === 'none' ? p.reason! : 'whatsapp_off';
    groups.set(r, [...(groups.get(r) ?? []), p]);
  }
  const n = people.length + extra;
  const key = JSON.stringify({ ...input, extra });
  return {
    building_id: 'b1', people: n, units: new Set(people.map((p) => p.unit)).size + extra, in_app: people.filter((p) => p.reach === 'app').length + extra,
    by_whatsapp: wa.length, on_board: input.board ? (input.site_boards ? 2 : 1) : 0,
    boards: input.board ? [{ id: 'bd1', name: 'לובי' }, ...(input.site_boards ? [{ id: 'gb1', name: 'כניסה למתחם' }] : [])] : [],
    // counts only - unless the setting messages.preview_names is on (TENANTS-ANSWERS-B-2690 Q47): then each reason lists its people
    not_reached: [...groups].map(([reason, ps]) => (names ? { reason, n: ps.length, people: ps.map((x) => ({ card_id: x.card, name: x.name, unit: x.unit })) } : { reason, n: ps.length })),
    ...(names ? { names: true } : {}),
    whatsapp: { count: wa.length, mapped: true, minutes: wa.length ? 2 : 0, share_pct: 50, urgent: input.urgent, late: false },
    confirm_needed: n > 1, token: hash(key),
  };
}

const message = (over: Partial<TenantMessageSent['message']> = {}): TenantMessageSent['message'] => ({
  id: 'm1', building_id: 'b1', title: 'הפסקת מים מחר', body: 'בין 09:00 ל-12:00 לא יהיו מים.', urgent: false, publishing: false,
  audience: { rule: 'all', floors: [], units: [], roles: [] }, channels: { app: true, board: true, whatsapp: true }, author: 'management', mine: true, state: 'sent',
  people: 6, in_app: 2, by_whatsapp: 2, on_board: 1, not_reached: [{ reason: 'no_phone', n: 1 }, { reason: 'no_consent', n: 1 }], whatsapp_minutes: 2,
  sent_at: NOW, withdrawn_at: null, reminders: 0, reminded_at: null, revision: 1,
  whatsapp: { queued: 0, sent: 1, refused: 1, not_sent: 0, unknown: 0, undelivered: 0, cancelled: 0, interrupted: 0 }, whatsapp_refused_why: { allowance: 1 },
  delivered: 2, read: 1, ...over,
});
const detailOf = (m: TenantMessageSent['message'], receipts: TenantMessageDetail['receipts'] = 'names'): TenantMessageDetail => ({
  message: m, receipts,
  recipients: receipts !== 'names' ? [] : Object.values(PEOPLE).map((p, i) => ({ card_id: p.card, name: p.name, unit: p.unit, reach: p.reach, reason: p.reason ?? null,
    delivered_at: p.reach === 'app' ? NOW : null, read_at: i === 0 ? NOW : null, whatsapp: p.reach === 'whatsapp' ? (i === 2 ? 'sent' : 'refused') : 'none', reminders: m.reminders })),
  may_withdraw: m.state === 'sent', may_remind: m.state === 'sent' && m.reminders < 3 && (receipts === 'names' || receipts === 'counts'),
});

type Call = { method: string; path: string; body: unknown };

async function install(page: Page, o: { changeOnce?: boolean; small?: boolean; remindMiss?: boolean; names?: boolean; site?: boolean } = {}): Promise<Call[]> {
  const calls: Call[] = [];
  let changed = !o.changeOnce;
  const receipts: TenantMessageDetail['receipts'] = o.small ? 'small' : 'names';
  let current = o.small ? message({ people: 2, in_app: 1, by_whatsapp: 0, on_board: 0, not_reached: [{ reason: 'no_phone', n: 1 }], delivered: null, read: null }) : message();
  await page.clock.setFixedTime(new Date(NOW));
  await installGeneratorMock(page, { perms: PERMS, count: 0, modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const p = u.pathname.replace(/^.*\/api\/v1\//, '');
    const method = req.method();
    const body = (method === 'GET' ? null : (() => { try { return req.postDataJSON(); } catch { return null; } })()) as Record<string, unknown> | null;
    calls.push({ method, path: p, body });
    // Q21: the management of a site with several buildings is offered the boards of no building
    if (p === 'tenants/messages/compose') return json(route, o.site ? { ...COMPOSE, site_boards: [{ id: 'gb1', name: 'כניסה למתחם' }] } : COMPOSE);
    if (p === 'tenants/messages/preview') return json(route, previewOf(body as unknown as Input, 0, !!o.names));
    if (p === 'tenants/messages' && method === 'POST') {
      const { token, confirm, ...input } = body as Input & { token: string; confirm: boolean };
      const want = previewOf(input as Input, changed ? 0 : 1);
      if (!changed) {
        changed = true;
        return json(route, { code: 'tenants_preview_changed', user_message: 'x', retryable: false, correlation_id: 'm', details: { preview: want } }, 409);
      }
      if (token !== previewOf(input as Input).token) return json(route, { code: 'tenants_preview_changed', user_message: 'x', retryable: false, correlation_id: 'm', details: { preview: want } }, 409);
      if (want.confirm_needed && !confirm) return json(route, { code: 'tenants_confirm_needed', user_message: 'x', retryable: false, correlation_id: 'm', details: { people: want.people } }, 409);
      current = message({ people: want.people, in_app: want.in_app, by_whatsapp: want.by_whatsapp, on_board: want.on_board });
      return json(route, { ...detailOf(current, receipts), preview: want } satisfies TenantMessageSent, 201);
    }
    if (p === 'tenants/messages' && method === 'GET') return json(route, { messages: [current], total: 1, offset: 0, limit: 8 });
    if (p === 'tenants/messages/m1' && method === 'GET') return json(route, detailOf(current, receipts));
    if (p === 'tenants/messages/m1/remind/preview') {
      // remindMiss: two people's WhatsApp of the message is still on its way and one has no phone - the reminder reaches the other two
      const miss = o.remindMiss ? [{ reason: 'whatsapp_pending', n: 2, people: [] }, { reason: 'no_phone', n: 1, people: [] }] : [];
      return json(route, { message_id: 'm1', unread: 5, people: 5, in_app: o.remindMiss ? 2 : 1, by_whatsapp: o.remindMiss ? 0 : 2, not_reached: miss,
        whatsapp: { count: o.remindMiss ? 0 : 2, mapped: true, minutes: 2, share_pct: 50, urgent: false, late: false },
        reminders: current.reminders, limit: 3, token: `r${current.reminders}` } satisfies TenantRemindPreview);
    }
    if (p === 'tenants/messages/m1/remind') {
      current = message({ ...current, reminders: current.reminders + 1, revision: current.revision + 1, reminded_at: NOW });
      return json(route, detailOf(current, receipts));
    }
    if (p === 'tenants/messages/m1/withdraw') {
      current = message({ ...current, state: 'withdrawn', withdrawn_at: NOW, revision: current.revision + 1 });
      return json(route, detailOf(current, receipts));
    }
    return json(route, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
  return calls;
}

async function noScroll(page: Page) {
  await settle(page);
  const over = await page.evaluate(() => ({ x: document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth, y: document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight }));
  expect(over.x).toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page, 'the messages screen');
  expect(over.y, 'the messages screen does not scroll the page').toBeLessThanOrEqual(1);
}

const wide = () => test.info().project.name === 'desktop';
async function step(page: Page, id: 'who' | 'what' | 'preview') {
  if (wide()) return;
  await page.locator(`sw-app tenants-messages sw-segmented[data-steps] button[data-step-key="${id}"]`).click();
}

test.describe('Tenant Relations - messages to residents', () => {
  test.beforeAll(() => fs.mkdirSync(OUT, { recursive: true }));

  test('who, what, who gets it: the preview, the second press and the send with the token', async ({ page }) => {
    const calls = await install(page);
    await page.goto(url('/tenants/messages'));
    const screen = page.locator('sw-app tenants-index tenants-messages');
    await expect(screen.locator('[data-tenants-who]')).toBeVisible();
    await expect(screen.locator('button.cell')).toHaveCount(7);
    await expect(screen.locator('[data-chosen]')).toHaveText('כל הבניין');
    // a floor and one unit on the picture
    await screen.locator('button[data-floor-pick="f1"]').click();
    await expect(screen.locator('button.cell[data-unit="u3"]')).toHaveAttribute('aria-pressed', 'true');
    await screen.locator('button.cell[data-unit="u2"]').click();
    await expect(screen.locator('[data-chosen]')).toContainText('4 דירות נבחרו');
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `who-${test.info().project.name}.png`) });
    // what: the template fills the text
    await step(page, 'what');
    await screen.locator('button[data-template="t1"]').click();
    await expect(screen.locator('input[data-subject]')).toHaveValue('הפסקת מים מחר');
    await expect(screen.locator('[data-board-row]')).toContainText('לוח אחד'); // RELEASE-2690-TRAIN: the count form for one (count_forms_check)
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `what-${test.info().project.name}.png`) });
    // who gets it
    await step(page, 'preview');
    const pv = screen.locator('[data-tenants-preview]');
    await expect(pv.locator('[data-recipients="3"]')).toBeVisible();
    await expect(pv.locator('[data-in-app="1"]')).toBeVisible();
    // RELEASE-2690-TRAIN: one by WhatsApp - the WhatsApp user (3); the app user (4) gets WhatsApp only for an urgent message under
    // 'unpaired_or_urgent', and the template is not urgent. The 2 was left from the first audience (3, 4, 5, 7: two WhatsApp users)
    // when the audience became a floor and a unit
    await expect(pv.locator('[data-by-wa="1"]')).toBeVisible();
    await expect(pv.locator('[data-on-board="1"]')).toBeVisible();
    await expect(pv.locator('[data-not-reached="1"]')).toContainText('אין מספר טלפון');
    await expect(pv.locator('[data-wa-estimate]')).toContainText('הודעה אחת בוואטסאפ'); // the count form for one
    expect(await screen.evaluate((el) => (el.shadowRoot?.textContent ?? '').match(/05\d[-\s]?\d/g))).toBeNull(); // no phone number on the screen
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `preview-${test.info().project.name}.png`) });
    // RELEASE-2690-TRAIN: the counts above do not depend on the text, so they already show from the preview asked before the template
    // (the template's text is asked after the typing pause). The send key is enabled only once the preview matches what is written:
    // wait for it before taking the last preview - on the runner `last` was still the one without the template, and the send carried
    // the template's token
    await expect(pv.locator('button[data-send]')).toBeEnabled();
    const last = calls.filter((c) => c.path === 'tenants/messages/preview').at(-1)!.body as Input;
    expect(last).toMatchObject({ title: 'הפסקת מים מחר', body: 'בין 09:00 ל-12:00 לא יהיו מים.' });
    expect(last.audience).toEqual({ rule: 'all', floors: ['f1'], units: ['u2'] });
    // the second press
    await pv.locator('button[data-send]').click();
    await expect(pv.locator('button[data-send-confirm]')).toHaveText(/כן, לשלוח ל-3/);
    expect(calls.filter((c) => c.method === 'POST' && c.path === 'tenants/messages')).toEqual([]);
    await pv.locator('button[data-send-confirm]').click();
    await expect(pv.locator('[data-sent="m1"]')).toContainText('ההודעה נשלחה ל-3');
    const sent = calls.find((c) => c.method === 'POST' && c.path === 'tenants/messages')!.body as Record<string, unknown>;
    expect(sent.confirm).toBe(true);
    expect(sent.token).toBe(previewOf(last).token);
    await page.screenshot({ path: path.join(OUT, `sent-${test.info().project.name}.png`) });
  });

  // TENANTS-ANSWERS-B-2690 Q21 + Q47 (owner 16.12): the boards of the whole complex as a switch for the management, and the names of who
  // will not get it while the setting is on - one line per reason, the first names and "and N more"; still no number. Nothing scrolls.
  test('the complex boards switch and the names of who will not get it while the setting is on', async ({ page }) => {
    const calls = await install(page, { names: true, site: true });
    await page.goto(url('/tenants/messages'));
    const screen = page.locator('sw-app tenants-index tenants-messages');
    await expect(screen.locator('[data-tenants-who]')).toBeVisible();
    await step(page, 'what');
    await screen.locator('button[data-template="t1"]').click();
    const row = screen.locator('[data-site-boards-row]');
    await expect(row).toContainText('כל המתחם');
    await row.locator('sw-toggle[data-site-boards]').click();
    await expect.poll(() => (calls.filter((c) => c.path === 'tenants/messages/preview').at(-1)?.body as Input | undefined)?.site_boards).toBe(true);
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `site-boards-${test.info().project.name}.png`) });
    await step(page, 'preview');
    const pv = screen.locator('[data-tenants-preview]');
    await expect(pv.locator('[data-on-board="2"]')).toContainText('כניסה למתחם');
    await expect(pv.locator('[data-not-reached-names]')).toBeVisible();
    await expect(pv.locator('[data-miss-reason="no_phone"]')).toContainText('אורי לדוגמה, דירה 2');
    await expect(pv.locator('[data-miss-reason="no_consent"]')).toContainText('שירה לדוגמה, דירה 6');
    expect(await screen.evaluate((el) => (el.shadowRoot?.textContent ?? '').match(/05\d[-\s]?\d/g))).toBeNull(); // no phone number on the screen
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `preview-names-${test.info().project.name}.png`) });
  });

  test('without the setting the preview stays counts only and no complex switch is offered', async ({ page }) => {
    await install(page);
    await page.goto(url('/tenants/messages'));
    const screen = page.locator('sw-app tenants-index tenants-messages');
    await step(page, 'what');
    await screen.locator('button[data-template="t1"]').click();
    await expect(screen.locator('[data-site-boards-row]')).toHaveCount(0);
    await step(page, 'preview');
    const pv = screen.locator('[data-tenants-preview]');
    await expect(pv.locator('[data-not-reached]').first()).toBeVisible();
    await expect(pv.locator('[data-not-reached-names]')).toHaveCount(0);
    await expect(pv).not.toContainText('אורי לדוגמה');
  });

  test('a changed audience answers with the new preview and nothing is sent until the next press', async ({ page }) => {
    const calls = await install(page, { changeOnce: true });
    await page.goto(url('/tenants/messages'));
    const screen = page.locator('sw-app tenants-index tenants-messages');
    await step(page, 'what');
    await screen.locator('button[data-template="t1"]').click();
    await step(page, 'preview');
    const pv = screen.locator('[data-tenants-preview]');
    await expect(pv.locator('[data-recipients="6"]')).toBeVisible();
    await pv.locator('button[data-send]').click();
    await pv.locator('button[data-send-confirm]').click();
    await expect(pv.locator('[data-notice]')).toContainText('השתנה');
    await expect(pv.locator('[data-recipients="7"]')).toBeVisible(); // the server's new preview
    await expect(pv.locator('[data-sent]')).toHaveCount(0);
    expect(calls.filter((c) => c.method === 'POST' && c.path === 'tenants/messages')).toHaveLength(1);
  });

  test('sent messages: counts, every WhatsApp refusal, names, the reminder and the withdrawal', async ({ page }) => {
    const calls = await install(page);
    await page.goto(url('/tenants/messages'));
    const screen = page.locator('sw-app tenants-index tenants-messages');
    await screen.locator('button[data-history]').click();
    const dlg = screen.locator('sw-dialog[data-history-dialog]');
    await expect(dlg.locator('[data-history-row="m1"]')).toContainText('1/6 קראו');
    await dlg.locator('[data-history-row="m1"]').click();
    await expect(dlg.locator('[data-read="1"]')).toBeVisible();
    await expect(dlg.locator('[data-wa-state="refused"]')).toContainText('נדחו');
    await expect(dlg.locator('[data-refused-why]')).toContainText('מכסת הוואטסאפ של הדיירים נוצלה (1)'); // the overall allowance, said honestly
    await expect(dlg.locator('[data-recipient]')).toHaveCount(6);
    await page.screenshot({ path: path.join(OUT, `detail-${test.info().project.name}.png`) });
    await dlg.locator('button[data-remind]').click();
    await expect(dlg.locator('[data-remind-line]')).toContainText('5 לא קראו');
    await dlg.locator('button[data-remind-confirm]').click();
    await expect.poll(() => calls.filter((c) => c.path === 'tenants/messages/m1/remind').length).toBe(1);
    expect(calls.find((c) => c.path === 'tenants/messages/m1/remind')!.body).toEqual({ revision: 1, token: 'r0' });
    await dlg.locator('button[data-withdraw]').click();
    await dlg.locator('button[data-withdraw-confirm]').click();
    await expect(dlg.locator('[data-withdrawn]')).toBeVisible();
    expect(calls.find((c) => c.path === 'tenants/messages/m1/withdraw')!.body).toEqual({ revision: 2 });
    await expect(dlg.locator('button[data-withdraw]')).toHaveCount(0);
  });

  test('the reminder says who it will not reach and why, and asks for the people it does reach', async ({ page }) => {
    const calls = await install(page, { remindMiss: true });
    await page.goto(url('/tenants/messages'));
    const screen = page.locator('sw-app tenants-index tenants-messages');
    await screen.locator('button[data-history]').click();
    const dlg = screen.locator('sw-dialog[data-history-dialog]');
    await dlg.locator('[data-history-row="m1"]').click();
    await dlg.locator('button[data-remind]').click();
    await expect(dlg.locator('[data-remind-miss="3"]')).toContainText('הוואטסאפ של ההודעה עוד בדרך 2');
    await expect(dlg.locator('button[data-remind-confirm]')).toHaveText(/ל-2/);
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `remind-miss-${test.info().project.name}.png`) });
    await dlg.locator('button[data-remind-confirm]').click();
    await expect.poll(() => calls.filter((c) => c.path === 'tenants/messages/m1/remind').length).toBe(1);
  });

  test('a counts-only reader of an audience under three people sees no read counts and no reminder', async ({ page }) => {
    await install(page, { small: true });
    await page.goto(url('/tenants/messages'));
    const screen = page.locator('sw-app tenants-index tenants-messages');
    await screen.locator('button[data-history]').click();
    const dlg = screen.locator('sw-dialog[data-history-dialog]');
    await expect(dlg.locator('[data-history-row="m1"]')).not.toContainText('קראו');
    await dlg.locator('[data-history-row="m1"]').click();
    await expect(dlg.locator('[data-receipts-small]')).toContainText('פחות משלושה');
    await expect(dlg.locator('[data-read]')).toHaveCount(0);
    await expect(dlg.locator('[data-recipient]')).toHaveCount(0);
    await expect(dlg.locator('button[data-remind]')).toHaveCount(0);
    await noScroll(page);
    await page.screenshot({ path: path.join(OUT, `small-${test.info().project.name}.png`) });
  });
});

// The residents' feed is a home part of the residents' page (its own bundle, row PAGE). Until that page is on this branch, the part is
// bundled here from its own module and drawn in a blank page against a fake gate: the same DOM the page will host.
test.describe('the residents\' messages feed', () => {
  test('unread, urgent and reminder marks; opening marks read once; the older page; no sideways scroll', async ({ page }) => {
    const res = path.resolve(HERE, '../src/resident');
    const esbuild = createRequire(path.resolve(HERE, '../package.json'))('esbuild') as typeof import('esbuild');
    const out = await esbuild.build({
      stdin: { resolveDir: res, loader: 'ts', contents: `import { renderMessages } from './section-messages';
        const w = window as unknown as { __start(d: { lang: 'he' | 'en'; pages: Record<string, unknown> }): void; __calls: unknown[] };
        w.__start = (d) => {
          const calls: unknown[] = []; w.__calls = calls;
          const ctx = { lang: d.lang, online: true, api: {
            get: async (p: string) => { calls.push(['GET', p]); const v = d.pages[p]; return v ? { ok: true as const, value: v as never } : { ok: false as const, failure: {} }; },
            send: async (m: string, p: string, b?: Record<string, unknown>) => { calls.push([m, p, b]); return { ok: true as const, value: { ok: true, id: p.split('/')[1], read_at: '2026-12-15T09:00:00Z' } as never }; } } };
          document.getElementById('root')!.append(renderMessages(ctx as never));
        };` },
      bundle: true, write: false, format: 'iife', loader: { '.css': 'text' }, logLevel: 'silent',
    });
    const css = fs.readFileSync(path.join(res, 'section-messages.css'), 'utf8');
    const tokens = ':root{--sw-r-md:12px;--sw-r-sm:6px;--sw-hair:1px;--sw-border:#d4d4d8;--sw-surface:#fff;--sw-accent:#2563eb;--sw-text:#18181b;--sw-text-3:#71717a;'
      + '--sw-focus:#2563eb;--sw-danger:#b91c1c;--sw-danger-soft:#fee2e2;--sw-r-pill:999px}.tag{padding:2px 10px;border-radius:999px;background:#e0e7ff}'
      + 'body{margin:0;font-family:system-ui}main{max-inline-size:30rem;margin:auto;padding:1rem}';
    await page.setContent('<!doctype html><html lang="he" dir="rtl"><head><meta name="viewport" content="width=device-width"></head><body><main id="root"></main></body></html>');
    await page.addStyleTag({ content: tokens + css });
    await page.addScriptTag({ content: out.outputFiles[0].text });
    const newest = { messages: [
      { id: 'm3', title: 'הפסקת מים מחר', body: 'בין 09:00 ל-12:00 לא יהיו מים.', urgent: true, author: 'management', building: 'בניין הדקל', sent_at: NOW, read: false, read_at: null, reminded_at: null },
      { id: 'm2', title: 'אסיפת דיירים', body: 'ביום ראשון בלובי.', urgent: false, author: 'committee', building: 'בניין הדקל', sent_at: NOW, read: false, read_at: null, reminded_at: NOW },
    ], next: 'm2' };
    const older = { messages: [{ id: 'm1', title: 'ניקיון חדר המדרגות', body: '', urgent: false, author: 'management', building: 'בניין הדקל', sent_at: NOW, read: true, read_at: NOW, reminded_at: null }], next: null };
    await page.evaluate((pages) => (window as unknown as { __start(d: unknown): void }).__start({ lang: 'he', pages }), { messages: newest, 'messages/before/m2': older });
    const card = page.locator('[data-card="messages"]');
    await expect(card.locator('[data-item]')).toHaveCount(2);
    await expect(card.locator('[data-unread-count="2"]')).toHaveText('2 הודעות חדשות');
    await expect(card.locator('[data-item="m3"] [data-urgent]')).toHaveText('דחוף');
    await expect(card.locator('[data-item="m2"] [data-unread-tag]')).toHaveText('תזכורת');
    await expect(card.locator('[data-item="m2"]')).toContainText('הוועד');
    await page.screenshot({ path: path.join(OUT, `resident-feed-${test.info().project.name}.png`) });
    await card.locator('button[data-message="m3"]').click();
    await expect(card.locator('[data-open="m3"]')).toHaveText('בין 09:00 ל-12:00 לא יהיו מים.');
    await expect(card.locator('[data-item="m3"] [data-read]')).toHaveText('נקראה');
    await expect(card.locator('[data-unread-count="1"]')).toBeVisible();
    await card.locator('button[data-action="older"]').click();
    await expect(card.locator('[data-item]')).toHaveCount(3);
    await expect(card.locator('button[data-action="older"]')).toHaveCount(0);
    const calls = await page.evaluate(() => (window as unknown as { __calls: unknown[] }).__calls);
    expect(calls).toEqual([['GET', 'messages'], ['POST', 'messages/m3/read', { client_request_id: expect.any(String) }], ['GET', 'messages/before/m2']]);
    await settle(page);
    await expectNoSidewaysScroll(page, 'the message list');
    await page.screenshot({ path: path.join(OUT, `resident-feed-open-${test.info().project.name}.png`) });
  });
});
