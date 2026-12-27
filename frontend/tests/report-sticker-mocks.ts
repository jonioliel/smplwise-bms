import type { Page } from '@playwright/test';
import { installMaintenanceMock } from './maintenance-mocks';
import { installTicketsMock } from './tickets-mocks';
import type { PublicSticker } from '../src/api/maintenance';

// REPORT-STICKER-2820: the server of the sticker screens as docs/changes/REPORT-STICKER-2820.md writes it, with invented data only.

const json = (r: import('@playwright/test').Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
export const CODE = 'Q7mZr2LkT9vXc4NbW8sHd3FjQ7mZr2Lk';
export const CODE_2 = 'Z7mZr2LkT9vXc4NbW8sHd3FjQ7mZr2Lk';
const NOW = '2026-12-22T14:05:00+02:00';

const PROBLEMS: Record<string, string[]> = { elevator: ['no_come', 'between', 'door', 'noise', 'light', 'other'], gate: ['no_open', 'no_close', 'slow', 'noise', 'hit', 'other'] };
export interface PublicSite {
  /** what `sticker/check` answers */
  check_status: number;
  /** what a refused first scan still says of a live sticker */
  help?: { kind: string; emergency_phone: string };
  card: Record<string, unknown>;
  /** the answer of the card, when it is not 200 */
  card_status: number;
  first_at: string | null;
  /** the answers of `report`, one a call (the last one stays) */
  report: { status: number; body: unknown }[] | 'offline';
  delay: number;
  calls: { route: string; token: string | null; url: string; fields: Record<string, string>; photo: number }[];
}

/** The public side: `site` may be changed between the steps of a test. */
export async function installSticker(page: Page, o: Partial<PublicSite> & { kind?: string } = {}): Promise<PublicSite> {
  const kind = o.kind ?? 'elevator';
  const site: PublicSite = { card: { organization: 'מגדלי האלון', logo: null, theme: 'light', name: kind === 'gate' ? 'שער החניון' : 'מעלית 2', place: kind === 'gate' ? 'כניסה מרחוב האלון' : 'בניין א׳, קומה 3', kind, problems: PROBLEMS[kind], emergency_phone: '03-555 0100', ...o.card },
    card_status: o.card_status ?? 200, check_status: o.check_status ?? 200, help: o.help, first_at: o.first_at ?? null, report: o.report ?? [{ status: 200, body: { state: 'received' } }], delay: o.delay ?? 0, calls: [] };
  await page.clock.setFixedTime(new Date(NOW));
  await page.route('**/t/api/**', async (r) => {
    const req = r.request();
    const route = new URL(req.url()).pathname.replace(/^.*\/t\/api\//, '');
    const raw = req.postDataBuffer()?.toString('latin1') ?? '';
    const fields: Record<string, string> = {};
    for (const m of raw.matchAll(/name="([a-z_]+)"\r\n\r\n([^\r]*)/g)) fields[m[1]] = Buffer.from(m[2], 'latin1').toString('utf8');
    if (raw.startsWith('{')) Object.assign(fields, JSON.parse(raw));
    site.calls.push({ route, token: await req.headerValue('x-ticket-token'), url: req.url(), fields, photo: /name="file"/.test(raw) ? raw.length : 0 });
    if (site.delay) await new Promise((done) => setTimeout(done, site.delay));
    if (route === 'sticker') return site.card_status === 0 ? r.abort() : json(r, site.card_status === 200 ? site.card : site.card_status === 429 ? { code: 'rate_limited', retry_after_s: 40, help: site.help } : { code: 'link_unavailable' }, site.card_status);
    if (route === 'sticker/check') return json(r, site.check_status === 200 ? { first_at: site.first_at } : { code: 'rate_limited', retry_after_s: 40 }, site.check_status);
    if (site.report === 'offline') return r.abort();
    const a = site.report.length > 1 ? site.report.shift() : site.report[0];
    return json(r, a?.body, a?.status);
  });
  return site;
}

const S = (id: string, name: string, place: string, kind: PublicSticker['kind'], last: string | null, reports = 0, more: Partial<PublicSticker> = {}): PublicSticker => ({ id, name, place, kind, url: `https://arx.example.test/t/#s.${`${id}Q7mZr2LkT9vXc4NbW8sHd3FjQ7mZr2Lk`.slice(0, 32)}`, on: true,
  department_id: 'dept-maint', department: 'אחזקה', department_active: true, category_id: null, entity_id: null, location_id: null, created_at: '2026-12-01T08:00:00Z', replaced_at: null, last_scan_at: last, reports_month: reports, refused: 0, ...more });

export interface StickerSite { calls: { method: string; path: string; body: unknown }[] }
/** The management side over the maintenance mock. `mode`: demo | worst | empty | off (the setting is off) | stopped (no public page yet). */
export async function installStickers(page: Page, mode: 'demo' | 'worst' | 'empty' | 'off' | 'stopped' = 'demo'): Promise<StickerSite> {
  await page.clock.setFixedTime(new Date(NOW));
  await installMaintenanceMock(page, { role: 'mgr', empty: mode === 'empty', extraPerms: ['tenants.view', 'notices.view', 'live.view', 'map.read', 'devices.read'] });
  const hard = mode === 'worst';
  let items: PublicSticker[] = mode === 'empty' ? [] : [
    S('a1', hard ? 'מעלית משא ומעלית שבת, אגף צפון, ליד מחסן הדיירים הגדול' : 'מעלית 1', hard ? 'Building A, northern wing, basement level 3, technical corridor 14' : 'בניין א׳, לובי', 'elevator', '2026-12-22T09:20:00Z', hard ? 1284 : 1),
    S('a2', 'מעלית 2', 'בניין א׳, קומה 3', 'elevator', '2026-12-22T11:52:00Z', 3, { refused: 2 }), S('g1', 'שער החניון', 'כניסה מרחוב האלון', 'gate', '2026-12-21T16:05:00Z', 2),
    S('l1', 'תאורת לובי', 'בניין ב׳, לובי', 'light', null), S('t1', 'חדר אשפה', 'בניין ב׳, מרתף', 'waste', '2026-12-20T05:40:00Z', 1),
    S('e3', 'מעלית 3', 'בניין ב׳, לובי', 'elevator', '2026-12-21T18:12:00Z', 0, { on: false }), S('k1', 'שער הולכי רגל', 'כניסה מרחוב הדקל', 'gate', null),
    ...(hard ? Array.from({ length: 24 }, (_, i) => S(`z${i + 10}`, `ברז כיבוי ${i + 1}`, 'מדרגות', 'water', null)) : []),
  ];
  const site: StickerSite = { calls: [] };
  await page.route('**/api/v1/maintenance/stickers**', async (r) => {
    const req = r.request();
    const path = new URL(req.url()).pathname.replace(/^.*\/maintenance\/stickers\/?/, '');
    const body: unknown = req.postData() ? req.postDataJSON() : null;
    site.calls.push({ method: req.method(), path, body });
    const missing = mode === 'off' ? ['stickers_off'] : mode === 'stopped' ? ['address'] : [];
    if (!path && req.method() === 'GET') return json(r, { available: !missing.length, missing, items, departments: [{ id: 'dept-maint', name: 'אחזקה' }, { id: 'dept-guard', name: 'אבטחה' }], kinds: ['elevator', 'gate', 'light', 'power', 'water', 'waste', 'climate', 'other'] });
    const b = (body ?? {}) as Partial<PublicSticker>;
    if (!path) {
      const s = S('n1', b.name ?? '', b.place ?? '', b.kind ?? 'other', null);
      items = [s, ...items];
      return json(r, s, 201);
    }
    const [id, act] = path.split('/');
    if (req.method() === 'DELETE') {
      items = items.filter((s) => s.id !== id);
      return json(r, { id, removed: true });
    }
    items = items.map((s) => (s.id !== id ? s : act === 'state' ? { ...s, on: b.on === true } : { ...s, url: `https://arx.example.test/t/#s.${CODE_2}` }));
    return json(r, items.find((s) => s.id === id));
  });
  return site;
}

/** The approval queue with drafts from stickers. */
/** `danger`: what the draft of the elevator says of "is a person in danger now?" (absent = an older server). */
export async function installIntake(page: Page, danger?: { all: 'yes' | 'no' | 'unanswered' | null; r1?: string; r2?: string; answers?: Record<string, number> }): Promise<void> {
  await page.clock.setFixedTime(new Date(NOW));
  await installTicketsMock(page, { persona: 'manager' });
  const none = { value: null, confidence: 'none', evidence: [] };
  const draft = { id: 'i1', state: 'open', revision: 1, received_at: '2026-12-22T11:40:00Z', last_message_at: '2026-12-22T11:52:00Z', message_count: 1, urgency: 'high', flags: [], first_line: 'נעצרת בין קומות. נעצרה פעמיים היום, בפעם השנייה דקה שלמה.', ticket_id: null,
    reject_reason: null, requester: null, department_id: 'dept-maintenance', category_id: null, channel: 'sticker', sticker: { name: 'מעלית 2', place: 'בניין א׳, קומה 3', kind: 'elevator', problem: 'between', ...(danger ? { in_danger: danger.all } : {}) }, report_count: 3 };
  const rows = [draft, { ...draft, id: 'i2', urgency: 'normal', first_line: 'לא נסגר', sticker: { name: 'שער החניון', place: 'כניסה מרחוב האלון', kind: 'gate', problem: 'no_close' }, report_count: 1 },
    { ...draft, id: 'i3', urgency: 'low', first_line: 'אפשר לקבל עוד שלט לחניון?', requester: { name: 'גיא נבו', org: '', phone_masked: '052•••8810' }, channel: 'whatsapp', sticker: undefined, report_count: undefined }];
  const full = { text: draft.first_line, edited: {}, duplicates: { drafts: [], ticket_numbers: [] }, suggestion: { department_id: 'dept-maintenance', category: { value: 'cat-elec', confidence: 'high', evidence: [], candidates: [] }, location: none,
    urgency: { value: 'high', confidence: 'medium', evidence: [] }, place: { text: 'מעלית 2, בניין א׳, קומה 3', confidence: 'high', evidence: [] }, title: 'מעלית 2: נעצרת בין קומות', flags: [] } };
  const reports = [{ id: 'r1', at: '2026-12-22T11:40:00Z', details: 'נעצרה פעמיים היום, בפעם השנייה דקה שלמה.', lang: 'he', phone_masked: '•••• 0041', has_photo: true, danger: false, problem: 'between', in_danger: danger?.r1 }, { id: 'r2', at: '2026-12-22T11:52:00Z', details: 'Stopped with me inside <b>twice</b>', lang: 'en', phone_masked: null, has_photo: false, danger: true, problem: 'noise', in_danger: danger?.r2 }];
  await page.route('**/api/v1/tickets/intake/**', async (r) => {
    const p = new URL(r.request().url()).pathname.replace(/^.*\/intake\//, '');
    if (p === 'summary') return json(r, { open: 3, can: true, enabled: true });
    if (p === 'drafts') return json(r, { drafts: rows, total: 3, enabled: true });
    if (/\/photos\//.test(p)) return r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#8b98a5"/><rect x="38" y="12" width="84" height="108" fill="#c9d2da"/><rect x="42" y="16" width="36" height="104" fill="#5c6873"/><rect x="92" y="16" width="26" height="104" fill="#5c6873"/><rect x="78" y="16" width="14" height="104" fill="#1e262d"/></svg>' });
    const row = rows.find((x) => p.endsWith(x.id)) ?? draft;
    return json(r, { ...row, ...full, text: row.first_line, ...(row.sticker ? { reports: row.id === 'i1' ? reports : [], danger_more: row.id === 'i1' ? 2 : 0, ...(danger && row.id === 'i1' ? { danger_answers: danger.answers ?? null } : {}) } : {}) });
  });
}

/** Settings > the module > the message channel, with the sticker rows. `refuse` answers the next saves as a person without the permission gets. */
export async function installIntakeSettings(page: Page, o: { stickers: boolean; older?: boolean }): Promise<{ saved: unknown[]; refuse: boolean }> {
  await page.clock.setFixedTime(new Date(NOW));
  await installTicketsMock(page, { persona: 'admin' });
  const site = { saved: [] as unknown[], refuse: false };
  let revision = 1;
  let intake: Record<string, unknown> = { enabled: true, whatsapp: false, ...(o.older ? {} : { stickers: o.stickers, sticker_emergency_phone: '', sticker_reply_to: 'first3', sticker_night_ring: 'ask' }) };
  await page.route('**/api/v1/tickets/channel', (r) => json(r, { revision: 1, whatsapp: { enabled: false, use_buttons: false, reply_window_h: 72 }, email_fallback: true, uses: [], accounts: [], warnings: [], ws_connected: true,
    email: { configured: true }, inbound: { wanted: false }, test_send: { enabled: false }, health: { worker: { running: true, inbound_wanted: false }, outbox: { depth: {}, oldest_open_s: null, last_24h: {} }, inbound: { last_24h: {}, queue: 0, queue_overflow: 0 } }, accounts_href: '#/system/messaging-accounts' }));
  await page.route('**/api/v1/tickets/intake/**', (r) => json(r, { known: [], open: 0, can: true, enabled: true }));
  await page.route('**/api/v1/tickets/settings', (r) => {
    if (r.request().method() === 'PUT') {
      if (site.refuse) return json(r, { detail: 'forbidden' }, 403);
      const b = r.request().postDataJSON() as { intake: Record<string, unknown> };
      site.saved.push(b.intake);
      intake = { ...intake, ...b.intake };
      revision += 1;
    }
    return json(r, { revision, ui: {}, links: { sliding_days: 14, cap_days: 90, grace_hours: 24 }, send_hours: { from: '07:00', to: '21:00' }, urgent_is_critical: true, intake });
  });
  return site;
}
