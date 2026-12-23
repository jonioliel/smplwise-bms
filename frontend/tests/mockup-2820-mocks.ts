import type { Page, Route } from '@playwright/test';
import { ADMIN, type Lang } from './page-access-fixtures';
import { installMaintenanceMock } from './maintenance-mocks';
import { installPageAccessMock } from './page-access-mock';
import { installTicketsMock } from './tickets-mocks';

// MOCKUP-2820: the backend of the mockup's pictures - the shell's session (page-access-mock.ts) with the modules a picture needs. Every
// name, number and document is invented. The time stands still: Tuesday, 22.12.2026, 14:05.
export const NOW = '2026-12-22T14:05:00+02:00';
export const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const MORE = ['reports.shift', 'tenants.view', 'tenants.manage', 'tenants.messages.send', 'tenants.receipts', 'tenants.inbox', 'tenants.payments.view', 'tenants.structure', 'tenants.committee.manage', 'notices.view',
  'maintenance.view', 'maintenance.perform', 'maintenance.manage', 'tickets.view', 'tickets.create', 'tickets.manage', 'notify.manage'];

export async function installShell(page: Page, o: { lang?: Lang; modules?: Record<string, unknown>; settings?: Record<string, unknown>; extra?: Record<string, unknown>; perms?: string[] } = {}): Promise<void> {
  const lang = o.lang ?? 'he';
  const perms = o.perms ?? [...new Set([...ADMIN, ...MORE])];
  await page.clock.setFixedTime(new Date(NOW));
  await installPageAccessMock(page, {
    lang, settings: o.settings,
    extra: {
      me: {
        user: { id: 'uri', username: 'uri', display_name: lang === 'en' ? 'Uri' : 'אורי', source: 'ingress' }, channel: 'local', remote: null, active: true,
        bindings: [{ id: 'b1', role_id: 'system_admin', role_name: '', scope_type: 'installation', scope_id: '*', scope_name: '', effect: 'allow' }],
        permissions_installation: perms, permissions_any: perms, has_access: true, permission_revision: 1, permissions_fingerprint: 'fp', bootstrap_state: 'done', mode: 'full',
        capabilities: { nvr: true, go2rtc: true, ha: true, live_video: true, playback: true, events_recorder: true, events_ha: true, ha_cameras_still: true, ha_cameras_live: true, cameras_available: true, supported: true, unsupported_reason: null, recorders: [{ id: 'main', vendor: 'hikvision', live: true, playback: true, events: true, write_encodings: true }] },
        interface: null, page_access: null,
        modules: { notices: true, notices_name: '', tickets: false, incidents: false, shift: true, calendars: false, ...o.modules },
      },
      ...o.extra,
    },
  });
}

/** Tenant Relations on; for the "today" picture also the messages screen with one message that was sent. */
export async function installTenants(page: Page, lang: Lang): Promise<void> {
  await installShell(page, { lang, modules: { tenants: true, tenants_kind: 'residential' } });
  const unit = (id: string, label: string) => ({ id, label, kind: 'apartment', cards: 1 });
  const compose = {
    buildings: [{ id: 'b1', name: 'בניין הדקל', site_name: 'אתר לדוגמה' }], building_id: 'b1', rules: ['all', 'owners', 'tenants', 'committee', 'business'], templates: [],
    limits: { title: 120, body: 850, board_days: [1, 30, 7], remind: 3 },
    floors: [2, 1, 0].map((f) => ({ id: `f${f}`, name: String(f), level: f, units: [unit(`u${f * 2 + 1}`, String(f * 2 + 1)), unit(`u${f * 2 + 2}`, String(f * 2 + 2))] })),
    boards: [{ id: 'bd1', name: 'לובי' }], notices_on: true, whatsapp: { mode: 'unpaired_or_urgent', share_pct: 50, mapped: true }, may_urgent: true, receipts: 'names', confirm_over: 1, may_templates: true, author: 'management',
  };
  const message = {
    id: 'm1', building_id: 'b1', title: 'התקנון החדש אצל אב הבית', body: 'אפשר לקבל עותק בלובי.', urgent: false, publishing: false, audience: { rule: 'all', floors: [], units: [], roles: [] },
    channels: { app: true, board: true, whatsapp: false }, author: 'management', mine: true, state: 'sent', people: 52, in_app: 41, by_whatsapp: 0, on_board: 1, not_reached: [], whatsapp_minutes: 0,
    sent_at: '2026-12-20T08:00:00Z', withdrawn_at: null, reminders: 0, reminded_at: null, revision: 1, whatsapp: { queued: 0, sent: 0, refused: 0, not_sent: 0, unknown: 0, undelivered: 0, cancelled: 0, interrupted: 0 },
    whatsapp_refused_why: {}, delivered: 41, read: 26,
  };
  await page.route('**/api/v1/tenants/**', (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'tenants/messages/compose') return json(r, compose);
    if (p === 'tenants/messages') return json(r, { messages: [message], total: 1, offset: 0, limit: 8 });
    return json(r, { code: 'not_found', user_message: 'x', retryable: false, correlation_id: 'm', details: {} }, 404);
  });
}

const prefs = (page: Page, lang: Lang) => page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: lang === 'en' ? { 'ui.lang': 'en' } : {}, stored: lang === 'en' ? ['ui.lang'] : [] }));

/** The maintenance module with its tags; `tickets` false = the requests module is off (no sticker may be open to everybody then). */
export async function installMaint(page: Page, lang: Lang, tickets: boolean): Promise<void> {
  await page.clock.setFixedTime(new Date(NOW));
  await installMaintenanceMock(page, { role: 'mgr', tickets, extraPerms: ['tenants.view', 'notices.view', 'live.view', 'map.read', 'devices.read'] });
  await prefs(page, lang);
}

/** No server at all: the static demo, whose notifications live in the page's memory (api/notifications-mock.ts). */
export async function demo(page: Page, lang: Lang): Promise<void> {
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!doctype html>' }));
  await page.addInitScript((l) => {
    sessionStorage.setItem('sw-notify-mock', JSON.stringify({}));
    localStorage.setItem('sw.ui.lang', l);
  }, lang);
}

/** The shift screen as it is today: the summary of the shift that ended and the note of the person who left. */
export async function installShift(page: Page, lang: Lang): Promise<void> {
  await installShell(page, { lang });
  const he = lang === 'he';
  const window = { from: '2026-12-21T17:00:00Z', to: '2026-12-22T05:00:00Z', minutes: 720 };
  const section = (key: string, title: string, counts: Record<string, number>, attention: number) => ({ key, title, lines: [{ id: `${key}.x`, n: attention, text: '·' }], attention, truncated: false, counts });
  const latest = { id: 'h2', created_at: window.to, window, author: { name: he ? 'רותם לביא' : 'Rotem Lavi', me: false }, notes: he ? 'הדלת האחורית בחניון נתקעת, דווח לאחזקה.' : 'The back door of the car park sticks; maintenance knows.',
    items: [he ? 'לוודא שהטכנאי הגיע לדלת החניון' : 'Check that the technician came to the car park door'], closed: [], previous_id: 'h1', reads: [], state: 'waiting', read_by_me: false, can_read: true, summary_available: true };
  await page.route('**/api/v1/reports/shift**', (r) => json(r, { v: 1, lang, quiet: false, truncated: false, text: '',
    window: { ...window, ends_now: !new URL(r.request().url()).searchParams.get('to'), zone: 'Asia/Jerusalem', start_label: '21.12 19:00', end_label: '22.12 07:00', duration_text: he ? '12 שעות' : '12 hours' },
    sections: [section('alarms', he ? 'אזעקות והתראות בטיחות' : 'Alarms and safety alerts', { raised: 3, active: 1, safety: 1, safety_active: 0 }, 5), section('doors', he ? 'דלתות' : 'Doors', { emergency: 0, relock_unconfirmed: 1, window_not_started: 0, left_open: 2, rings: 14 }, 3),
      section('devices', he ? 'התקנים שאינם זמינים' : 'Unavailable devices', { dropped: 4, unavailable_now: 1 }, 5), section('elevators', he ? 'מעליות' : 'Elevators', { affected: 1, down_minutes: 95, fire_service: 0, down_now: 0 }, 1)] }));
  await page.route('**/api/v1/shift-handovers**', (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^.*\/api\/v1\//, '');
    if (p === 'shift-handovers/pending') return json(r, { enabled: true, pending: true, latest_id: 'h2' });
    if (p === 'shift-handovers/current') return json(r, { zone: 'Asia/Jerusalem', access: 'site', previous: { ...window, summary_available: true }, latest, pending: true, draft: { from: window.to, source: 'last_handover', default_hours: 12, items: latest.items, previous_id: 'h2' } });
    return json(r, { zone: 'Asia/Jerusalem', handovers: [latest], total: 1, page: 1, pages: 1, size: 8 });
  });
}

/** One report that waits for approval: the same fault as a WhatsApp message (today) and from the elevator's sticker (after). */
export async function installIntake(page: Page, sticker: boolean): Promise<void> {
  await page.clock.setFixedTime(new Date('2026-10-13T13:42:00+03:00'));
  await installTicketsMock(page, { persona: 'manager' });
  const none = { value: null, confidence: 'none', evidence: [] };
  const text = sticker ? 'נעצרת בין קומות. נעצרה פעמיים היום, בפעם השנייה דקה שלמה.' : 'שלום, המעלית שוב נתקעת. מישהו יכול לבוא?';
  const thing = { name: 'מעלית 2', place: 'בניין א׳, קומה 3', reports: 3, last: '13:35', photo: true };
  const draft = {
    id: 'i1', state: 'open', revision: 1, received_at: '2026-10-13T10:20:00Z', last_message_at: '2026-10-13T10:35:00Z', message_count: 1, urgency: 'high', flags: [], first_line: text, ticket_id: null, reject_reason: null,
    requester: sticker ? { name: 'מי שסרק השאיר טלפון', org: '', phone_masked: '050•••4567' } : { name: 'דנה לוי', org: '', phone_masked: '050•••4567' }, department_id: 'dept-maintenance', category_id: null, ...(sticker ? { sticker: thing } : {}),
  };
  const more = [
    { ...draft, id: 'i2', urgency: 'normal', first_line: sticker ? 'לא נסגר. כבר חצי שעה פתוח' : 'השער של החניון נשאר פתוח', ...(sticker ? { sticker: { name: 'שער החניון', place: 'כניסה מרחוב האלון', reports: 1, last: '12:10', photo: false } } : {}) },
    { ...draft, id: 'i3', urgency: 'low', first_line: 'אפשר לקבל עוד שלט לחניון?', requester: { name: 'גיא נבו', org: '', phone_masked: '052•••8810' }, sticker: undefined },
  ];
  const full = {
    ...draft, text, edited: {}, duplicates: { drafts: [], ticket_numbers: [] },
    suggestion: { department_id: 'dept-maintenance', category: { value: 'cat-elec', confidence: sticker ? 'high' : 'low', evidence: [], candidates: [] }, location: none, urgency: { value: 'high', confidence: 'medium', evidence: [] },
      place: sticker ? { text: 'מעלית 2, בניין א׳, קומה 3', confidence: 'high', evidence: [] } : { text: '', confidence: 'none', evidence: [] }, title: sticker ? 'מעלית 2: נעצרת בין קומות' : 'המעלית שוב נתקעת', flags: [] },
  };
  await page.route('**/api/v1/tickets/intake/**', (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^.*\/intake\//, '');
    if (p === 'summary') return json(r, { open: 3, can: true, enabled: true });
    if (p === 'drafts') return json(r, { drafts: [draft, ...more], total: 3, enabled: true });
    return json(r, full);
  });
}

export const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
/** The residents' app from its source (the dev server), under the gate's prefix, with a gate that knows one invented resident. */
export async function installResident(page: Page, lang: Lang, features: string[]): Promise<void> {
  await page.clock.setFixedTime(new Date(NOW));
  const he = lang === 'he';
  let session = false;
  const messages = [
    { id: 'm1', title: he ? 'הפסקת מים מחר' : 'No water tomorrow', body: '', urgent: false, author: 'management', building: he ? 'מגדל האלה' : 'Oak Tower', sent_at: '2026-12-21T15:00:00Z', read: true, read_at: '2026-12-21T16:00:00Z', reminded_at: null },
    { id: 'm2', title: he ? 'ניקיון חלונות בלובי' : 'Lobby windows are cleaned', body: '', urgent: false, author: 'committee', building: he ? 'מגדל האלה' : 'Oak Tower', sent_at: '2026-12-18T09:00:00Z', read: true, read_at: '2026-12-18T16:00:00Z', reminded_at: null },
  ];
  await page.route(/\/home\/(?:$|#|\?)/, async (r) => {
    const res = await r.fetch({ url: new URL('/resident.html', r.request().url()).href });
    await r.fulfill({ response: res, body: (await res.text()).replaceAll('./src/', '/src/') });
  });
  await page.route('**/home/api/**', (r) => {
    const name = `${r.request().method()} ${new URL(r.request().url()).pathname.replace(/^.*\/home\/api/, '')}`;
    if (name === 'GET /building') return json(r, { building: he ? 'מגדל האלה' : 'Oak Tower', organization: he ? 'ניהול נכסים לדוגמה' : 'Example management', kind: 'residential', lang });
    if (name === 'POST /pair/start') return json(r, { attempt: 'a'.repeat(43), expires_in: 300, resend_in: 60 });
    if (name === 'POST /pair/verify') return json(r, { device_id: 'd1', state: 'active', kind: 'browser' });
    if (name === 'POST /session') { session = true; return json(r, { session: 's1', expires_in: 900, device_id: 'd1' }); }
    if (!session) return json(r, { code: 'session_required' }, 401);
    if (name === 'GET /me') {
      return json(r, { device: { id: 'd1', kind: 'browser', label: 'Android', paired_at: '2026-12-15T09:00:00Z' }, cards: [{ id: 'c1', name: he ? 'דנה לוי' : 'Dana Levi', role: 'tenant', building: he ? 'מגדל האלה' : 'Oak Tower', unit: '23', lang }],
        consent: { asked: false, answer: 'yes' }, new_devices: 0, features: ['messages', 'inquiries', ...features] });
    }
    if (name === 'GET /messages') return json(r, { messages, next: null });
    return json(r, { code: 'not_found' }, 404);
  });
}
/** The mocked session answers at once, so the app opens on home; a slow start may still show the phone step first. */
export async function signIn(page: Page): Promise<void> {
  const home = page.locator('[data-screen="home"]');
  const phone = page.locator('input[autocomplete="tel"]');
  await home.or(phone).first().waitFor();
  if (await phone.count()) {
    await phone.fill('050-123-4567');
    await page.locator('[data-action="send-code"]').click();
    await page.locator('input[autocomplete="one-time-code"]').pressSequentially('482913');
  }
  await home.waitFor();
  // Windows has no Hebrew letters at weight 800 and falls back to a serif; a phone shows its own sans, so the picture does too
  await page.addStyleTag({ content: 'h1, .section-title { font-weight: 700 !important; }' });
}
