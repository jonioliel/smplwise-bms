import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { named as withNames } from './helpers/unit-types';
import { settle } from './helpers/settle';

// TENANTS-COMMITTEE-MODE-2740 evidence: committee mode of the residents' page from its BUILT bundle (npm run build:resident ->
// frontend/dist-resident, or SW_RESIDENT_BUNDLE), served by route interception on an invented https origin with the public listener's
// headers, and the gate's committee routes (services/tenants/gate_committee.py, `api/c/...`) answered by a small in-memory gate. A member's
// phone gets the committee tab and loads committee mode as a part of its own; a resident's phone never loads it. The inquiries to the
// committee five to a screen, a conversation, an answer and closing it; the member's own unit has no actions; "I paid" reports approved
// with how it was paid and a reference, or sent back; a message to the whole building with its preview and a second press, within the
// day's cap; the phone that is not approved yet; a seat that closed; a page opened offline shows nothing of committee mode. Every
// committee screen fits the window without scrolling (360 x 640 included). Invented data only.
// TENANTS-COMMITTEE-PHOTOS-PHONE-2750 (the last describe): a committee inquiry's photo in the conversation - a thumbnail beside its
// message, tap to enlarge, close returns to the same place - asked only from the committee photo route of the conversation on the screen;
// the pictures are drawn by the browser for the test, never real photos. Security review F1/F2: the page's live object URLs are counted
// (an init script wraps URL.createObjectURL / URL.revokeObjectURL) - a photo lives only while its conversation is on the screen.
// TENANTS-COMMITTEE-BUILDING-PICKER-2750 (after it): a member of two buildings picks the building on the committee home; every committee
// request names the picked building (`X-Gate-Committee`) and the in-memory gate answers that building's seat only; a membership that
// ends drops its building at the next request; one building - no picker; an older gate (no list of buildings) - no building named.
// Security review P1: the picker shows full names (wrapped, never cut; four or more: a list of full names to open), the page's header
// names the picked building, and the send confirmation and a payment decision name it in full - two buildings whose names differ only
// at their end, in Hebrew and English.
//   npm run build:resident && npx playwright test -c playwright.resident-committee.config.ts --workers=2
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const OUT = path.resolve(HERE, '../test-results/committee-mode-2740');
const ORIGIN = 'https://res-committee.arx.example.test';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const PHONE = /(?:\+?972|0)5\d[-\s]?\d{3}[-\s]?\d{4}/;

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

type Seat = { state: 'on' | 'ask' | 'pending'; capacity: 'chair' | 'treasurer' | 'member'; can: Record<string, boolean> } | null;
interface Msg { id: string; author: 'resident' | 'committee'; mine: boolean; text: string; at: string; photo: { id: string } | null }
interface Inq { id: string; subject: string; unit: string; name: string; state: string; own: boolean; created_at: string; updated_at: string; revision: number; messages: Msg[] }
interface PayRow { id: string; unit: string; state: string; means: string | null; reported_at: string | null; own: boolean; revision: number }
interface Gate {
  committee: Seat;
  closed: boolean;
  down: boolean;
  inquiries: Inq[];
  rows: PayRow[];
  left: number;
  perDay: number;
  links: boolean; // committee.app_links of the building (owner answer to question 8)
  sent: Array<{ id: string; title: string; state: string; people: number; in_app: number; by_whatsapp: number; at: string; mine: boolean }>;
  bodies: Array<{ route: string; body: Record<string, unknown> }>;
  assets: string[];
  /** TENANTS-COMMITTEE-PHOTOS-PHONE-2750: every gate request the page made (`GET /c/home`, ...), the photo bytes the gate serves, the
   * photo ids it answers with the uniform not-found, and the card's language */
  calls: string[];
  jpeg: Buffer | null;
  photoDown: Set<string>;
  lang: 'he' | 'en';
  /** TENANTS-COMMITTEE-BUILDING-PICKER-2750: the buildings where this phone has a place, each with its own inquiries (null: an older
   * gate - `committee` alone, no list); the building each committee request named (`X-Gate-Committee`, '-' for none) */
  buildings: Array<{ id: string; name: string; state: 'on' | 'ask' | 'pending'; inquiries: Inq[] }> | null;
  picks: string[];
}

const SEAT: Seat = { state: 'on', capacity: 'chair', can: { inquiries: true, messages: true, payments: true, schedules: false } };
const SUBJECTS = ['נזילה בחדר המדרגות בקומה השלישית', 'המעלית נתקעת בין הקומות', 'רעש מהמזגן על הגג בלילה', 'החלפת נורות בלובי',
  'החניה של דירה 12 תפוסה כל ערב', 'שאלה על דמי הוועד של מרץ', 'הצעה לגינה משותפת על הגג, עם ספסלים, צמחייה ותאורה חסכונית לכל הדיירים'];
const LONG = 'שלום לוועד, כבר שבועיים יש נזילה מהתקרה ליד דלת הכניסה לחדר המדרגות. בבוקר יש שלולית גדולה, והילדים כמעט החליקו. '
  + 'ניסיתי לנגב ולשים דלי, אבל זה חוזר כל לילה. אפשר להזמין אינסטלטור השבוע? אני בבית בימים ראשון ושלישי אחרי הצהריים.';

function newGate(over: Partial<Gate> = {}): Gate {
  const inquiries: Inq[] = SUBJECTS.map((subject, i) => ({
    id: `q${i + 1}`, subject, unit: String(4 + i * 3), name: ['יעל כהן', 'משה לוי', 'רונית אברהם', '', 'אבי מזרחי', 'נועה פרץ', 'דוד ביטון'][i],
    state: i < 2 ? 'new' : 'open', own: i === 3, created_at: `2027-02-${String(20 + i).padStart(2, '0')}T08:00:00Z`,
    updated_at: `2027-02-${String(27 - i).padStart(2, '0')}T08:00:00Z`, revision: 1,
    messages: [{ id: `m${i}a`, author: 'resident', mine: false, text: i === 0 ? LONG : `${subject}. תודה.`, at: '2027-02-27T07:30:00Z', photo: null }],
  }));
  inquiries[0].messages.push({ id: 'm0b', author: 'committee', mine: false, text: 'קיבלנו, נבדוק מחר בבוקר.', at: '2027-02-27T09:00:00Z', photo: null },
    { id: 'm0c', author: 'resident', mine: false, text: 'תודה רבה! עדיין מטפטף.', at: '2027-02-27T18:10:00Z', photo: null });
  inquiries[3].unit = '23'; // the member's own apartment
  return {
    committee: SEAT, closed: false, down: false, inquiries, left: 2, perDay: 2, links: true, sent: [], bodies: [], assets: [],
    calls: [], jpeg: null, photoDown: new Set(), lang: 'he', buildings: null, picks: [],
    rows: [
      { id: 'p1', unit: '4', state: 'reported', means: 'transfer', reported_at: '2027-03-02T10:00:00Z', own: false, revision: 2 },
      { id: 'p2', unit: '7', state: 'reported', means: 'cash', reported_at: '2027-03-03T10:00:00Z', own: false, revision: 2 },
      { id: 'p3', unit: '23', state: 'reported', means: 'app', reported_at: '2027-03-03T11:00:00Z', own: true, revision: 2 },
      { id: 'p4', unit: '10', state: 'unpaid', means: null, reported_at: null, own: false, revision: 1 },
      { id: 'p5', unit: '13', state: 'paid', means: null, reported_at: null, own: false, revision: 3 },
    ],
    ...over,
  };
}

// UNIT-TYPES-2780: every unit of an answer carries its name, as the gate sends it
const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(withNames(body)) });
const item = (q: Inq): Omit<Inq, 'messages'> => {
  const { messages, ...rest } = q;
  void messages;
  return rest;
};

async function serve(page: Page, gate: Gate): Promise<void> {
  let session: string | null = null;
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    if (url.search) return json(route, 404, { code: 'not_found' });
    if (p === '/home/') return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(BUNDLE!, 'index.html')) });
    const asset = /^\/home\/assets\/([^/]+)$/.exec(p);
    if (asset) {
      gate.assets.push(asset[1]);
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    if (!p.startsWith('/home/api/')) return json(route, 404, { code: 'not_found' });
    if (gate.down) return route.abort('internetdisconnected');
    const name = `${req.method()} ${p.slice('/home/api'.length)}`;
    gate.calls.push(name);
    const body = req.postData() ? JSON.parse(req.postData()!) as Record<string, unknown> : null;
    if (body) gate.bodies.push({ route: name, body });
    if (name === 'POST /session') {
      session = 's1';
      return json(route, 200, { session, expires_in: 900, device_id: 'd1' });
    }
    if (req.headers()['x-gate-session'] !== session) return json(route, 401, { code: 'session_required' });
    if (name === 'GET /me') {
      return json(route, 200, {
        device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: '2026-12-15T09:00:00Z' },
        // a card in each building where the number is a member (TENANTS-COMMITTEE-BUILDING-PICKER-2750), else the one card
        cards: gate.buildings?.length
          ? gate.buildings.map((b, i) => ({ id: `c${i + 1}`, name: 'דנה לוי', role: 'committee_chair', building: b.name, unit: i ? String(5 + i) : '23', lang: gate.lang }))
          : [{ id: 'c1', name: 'דנה לוי', role: 'committee_chair', building: 'מגדל האלה', unit: '23', lang: gate.lang }],
        consent: { asked: true, answer: 'yes' }, new_devices: 0, features: ['inquiries', 'payments', 'committee'],
        ...(gate.buildings
          ? gate.buildings.length ? { committee: { state: gate.buildings[0].state, capacity: 'chair', can: SEAT!.can,
            buildings: gate.buildings.map((b) => ({ id: b.id, name: b.name, state: b.state, capacity: 'chair', can: SEAT!.can })) } } : {}
          : gate.committee ? { committee: gate.committee } : {}),
      });
    }
    if (name.startsWith('GET /inquiries') || name.startsWith('GET /charges')) return json(route, 200, name.startsWith('GET /charges') ? { charges: [], can_report: true } : { inquiries: [], options: [], photo: false, unread: 0 });
    if (!name.includes(' /c/')) return json(route, 404, { code: 'not_found' });
    // ---------------------------------------------------------------- the committee routes: the uniform not-found unless the seat is open
    const named = req.headers()['x-gate-committee'];
    gate.picks.push(named ?? '-');
    let where = 'מגדל האלה';
    if (gate.buildings) {
      // TENANTS-COMMITTEE-BUILDING-PICKER-2750: the seat of the named building only (its state, its inquiries); a building the phone
      // has no place in - or none named - is the uniform not-found (gate_committee._picked)
      const b = gate.buildings.find((x) => x.id === named);
      if (!b) return json(route, 404, { code: 'not_found' });
      if (name === 'POST /c/device' && b.state === 'ask') {
        b.state = 'pending';
        return json(route, 200, { state: 'pending' });
      }
      if (gate.closed || b.state !== 'on') return json(route, 404, { code: 'not_found' });
      gate.inquiries = b.inquiries;
      where = b.name;
    } else {
      if (name === 'POST /c/device' && gate.committee?.state === 'ask') {
        gate.committee = { ...gate.committee, state: 'pending' };
        return json(route, 200, { state: 'pending' });
      }
      if (gate.closed || gate.committee?.state !== 'on') return json(route, 404, { code: 'not_found' });
    }
    const open = gate.inquiries.filter((i) => i.state !== 'closed');
    if (name === 'GET /c/home') {
      return json(route, 200, { capacity: 'chair', building: where, can: (gate.committee ?? SEAT)!.can, inquiries: { open: open.length, new: open.filter((i) => i.state === 'new').length },
        payments: { reported: gate.rows.filter((r) => r.state === 'reported').length }, messages: { left: gate.left, per_day: gate.perDay } });
    }
    const list = /^GET \/c\/inquiries(?:\/page\/(\d+))?$/.exec(name);
    if (list) {
      const n = Number(list[1] ?? 0);
      return json(route, 200, { page: n, pages: Math.ceil(open.length / 5), open: open.length, new: open.filter((i) => i.state === 'new').length,
        items: open.slice(n * 5, n * 5 + 5).map(item) });
    }
    // TENANTS-COMMITTEE-PHOTOS-PHONE-2750: the committee photo route - a photo of a message of that committee inquiry, else the uniform
    // not-found (gate_committee.r_photo); the bytes are an image the test drew, never a real photo
    const photo = /^GET \/c\/inquiries\/(q\d+)\/photos\/([A-Za-z0-9_-]+)$/.exec(name);
    if (photo) {
      const q = gate.inquiries.find((i) => i.id === photo[1]);
      const known = q?.messages.some((m) => m.photo?.id === photo[2]);
      if (!known || !gate.jpeg || gate.photoDown.has(photo[2])) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'image/jpeg' }, body: gate.jpeg });
    }
    const one = /^(GET|POST) \/c\/inquiries\/(q\d+)(?:\/(reply|close))?$/.exec(name);
    if (one) {
      const q = gate.inquiries.find((i) => i.id === one[2]);
      if (!q) return json(route, 404, { code: 'not_found' });
      if (one[3]) {
        if (q.own) return json(route, 409, { code: 'own_item' });
        if (body?.revision !== q.revision) return json(route, 409, { code: 'inquiry_moved' });
        q.revision += 1;
        if (one[3] === 'reply') {
          q.messages.push({ id: `m${q.messages.length}x`, author: 'committee', mine: true, text: String(body.text), at: '2027-03-01T10:00:00Z', photo: null });
          q.state = 'answered';
        } else q.state = 'closed';
      } else if (q.state === 'new' && !q.own) q.state = 'open';
      return json(route, 200, { inquiry: item(q), messages: q.messages });
    }
    if (name === 'GET /c/charges') {
      const counts = { unpaid: 1, late: 0, reported: gate.rows.filter((r) => r.state === 'reported').length, paid: gate.rows.filter((r) => r.state === 'paid').length, exempt: 0, total: 24 };
      return json(route, 200, { mode: 'committee', charges: [
        { id: 'ch1', title: 'ועד בית מרץ', amount_minor: 25000, currency: 'ILS', recurrence: 'monthly', period: '2027-03', counts },
        { id: 'ch2', title: 'שיפוץ המעלית - תשלום שני', amount_minor: 120050, currency: 'ILS', recurrence: 'once', period: '2027-03', counts: { ...counts, reported: 0, paid: 20 } },
      ] });
    }
    if (/^GET \/c\/charges\/ch\d\/page\/0$/.test(name)) {
      return json(route, 200, { charge: { id: 'ch1', title: 'ועד בית מרץ', amount_minor: 25000, currency: 'ILS', recurrence: 'monthly', period: '2027-03', counts: {} },
        page: 0, pages: 5, rows: gate.rows });
    }
    const dec = /^POST \/c\/charges\/rows\/(p\d)$/.exec(name);
    if (dec) {
      const r = gate.rows.find((x) => x.id === dec[1]);
      if (!r) return json(route, 404, { code: 'not_found' });
      if (r.own) return json(route, 409, { code: 'own_item' });
      if (body?.revision !== r.revision) return json(route, 409, { code: 'row_moved' });
      if (r.state !== 'reported') return json(route, 409, { code: 'not_reported' });
      // the real rule: services/tenants/payments.refused_text (a card-like number is refused)
      if (typeof body.reference === 'string' && /\d{4}[\s-]?\d{4}[\s-]?\d{4}/.test(body.reference)) return json(route, 422, { code: 'invalid', fields: ['reference'] });
      r.state = body.action === 'approve' ? 'paid' : 'unpaid';
      r.means = null;
      r.revision += 1;
      return json(route, 200, { row: r });
    }
    const linked = !gate.links && body ? ['title', 'body'].filter((f) => /[a-z]+:\/\/|www\./i.test(String(body[f] ?? ''))) : [];
    if ((name === 'POST /c/message/preview' || name === 'POST /c/message') && linked.length) return json(route, 422, { code: 'links_not_allowed', fields: linked });
    if (name === 'POST /c/message/preview') {
      if (gate.left <= 0) return json(route, 409, { code: 'message_limit' });
      return json(route, 200, { people: 41, units: 24, in_app: 18, by_whatsapp: 21, not_reached: [{ reason: 'no_channel', n: 2 }], token: `${'a'.repeat(32)}.${'b'.repeat(16)}`, left: gate.left, per_day: gate.perDay });
    }
    if (name === 'POST /c/message') {
      if (gate.left <= 0) return json(route, 409, { code: 'message_limit' });
      if (body?.confirm !== true) return json(route, 409, { code: 'confirm_needed' });
      gate.left -= 1;
      const m = { id: `msg${gate.sent.length + 1}`, title: String(body.title), state: 'sent', people: 41, in_app: 18, by_whatsapp: 21, at: '2027-03-01T10:00:00Z', mine: true };
      gate.sent.unshift(m);
      return json(route, 201, { message: m, left: gate.left, per_day: gate.perDay });
    }
    if (name === 'GET /c/messages') return json(route, 200, { messages: gate.sent, left: gate.left, per_day: gate.perDay });
    return json(route, 404, { code: 'not_found' });
  });
}

async function open(page: Page, gate: Gate): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
    // TENANTS-COMMITTEE-PHOTOS-PHONE-2750 (review F1/F2): the object URLs the page made and has not revoked yet
    const live = new Set<string>();
    const make = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (o: Blob | MediaSource) => { const u = make(o); live.add(u); return u; };
    URL.revokeObjectURL = (u: string) => { live.delete(u); revoke(u); };
    (window as unknown as { __blobs: () => number }).__blobs = () => live.size;
  });
  await serve(page, gate);
  await page.goto(`${ORIGIN}/home/`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
}

async function committee(page: Page, view = 'home'): Promise<void> {
  await page.locator('nav [data-tab="committee"]').click();
  await expect(page.locator(`[data-screen="committee"][data-view="${view}"]`)).toBeVisible({ timeout: 15_000 });
}

/** No scroll either way (the screen fits the window), every control at least 44 px tall, no CSP refusal, no phone number. */
async function fits(page: Page, info: TestInfo, name: string, committeeScreen = true): Promise<void> {
  await page.waitForTimeout(150); // the part's answer and its redraw
  const r = await page.evaluate(() => {
    const small: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('button, input, select, [role="button"]'))) {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0 && b.height < 44) small.push(`${el.tagName} ${el.textContent?.trim().slice(0, 20)} ${Math.round(b.height)}`);
    }
    const d = document.documentElement;
    return { side: d.scrollWidth - window.innerWidth, down: d.scrollHeight - window.innerHeight, small, csp: (window as unknown as { __csp: string[] }).__csp, text: document.body.innerText };
  });
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`) });
  expect(r.side, `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  if (committeeScreen) expect(r.down, `${name}: fits the window without scrolling`).toBeLessThanOrEqual(0);
  expect(r.small, `${name}: touch targets`).toEqual([]);
  expect(r.csp, `${name}: no CSP refusal`).toEqual([]);
  expect(r.text, `${name}: no phone number`).not.toMatch(PHONE);
}

const sent = (gate: Gate, route: string) => gate.bodies.filter((b) => b.route === route).map((b) => b.body);

test.describe('TENANTS-COMMITTEE-MODE-2740 committee mode on the residents\' page', () => {
  test('a member\'s phone loads committee mode as a part of its own; a resident\'s phone never does; nothing of it is saved', async ({ page }, info) => {
    const gate = newGate({ committee: null });
    await open(page, gate);
    expect(await page.locator('nav [data-tab]').evaluateAll((els) => els.map((e) => e.getAttribute('data-tab')))).toEqual(['home', 'inquiries', 'payments', 'settings']);
    expect(gate.assets.filter((a) => a.startsWith('committee-mode-'))).toEqual([]);
    gate.committee = SEAT;
    await page.goto('about:blank');
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
    expect(await page.locator('nav [data-tab]').evaluateAll((els) => els.map((e) => e.getAttribute('data-tab')))).toEqual(['home', 'inquiries', 'payments', 'committee', 'settings']);
    expect(gate.assets.filter((a) => a.startsWith('committee-mode-'))).toEqual([]); // not before the tab is opened
    await committee(page);
    expect(gate.assets.filter((a) => a.startsWith('committee-mode-'))).toHaveLength(1);
    const s = page.locator('[data-screen="committee"]');
    await expect(s.locator('[data-action="inquiries"]')).toContainText('2 חדשות · 7 פתוחות');
    await expect(s.locator('[data-action="charges"]')).toContainText('3 ממתינים לאישור');
    await expect(s.locator('[data-action="message"]')).toContainText('נשארו היום 2 מתוך 2');
    await fits(page, info, '1-home');
    const saved = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k) ?? '').join('\n'));
    expect(saved).not.toMatch(/"committee"\s*:|"capacity"|נזילה|ועד בית מרץ/);
    expect(saved).toMatch(/"tab":"home"/);
  });

  test('inquiries to the committee: five to a screen, a conversation, an answer and closing it; the member\'s own unit has no actions', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    await committee(page);
    await page.locator('[data-action="inquiries"]').click();
    const s = page.locator('[data-screen="committee"][data-view="inq"]');
    await expect(s.locator('[data-action="open"]')).toHaveCount(5);
    await expect(s.locator('[data-action="open"]').nth(3)).toContainText('שלכם');
    await fits(page, info, '2-inquiries');
    await s.locator('[data-action="next"]').click();
    await expect(page.locator('[data-view="inq"] [data-action="open"]')).toHaveCount(2);
    await fits(page, info, '3-inquiries-page-2');
    await page.locator('[data-view="inq"] [data-action="prev"]').click();
    await page.locator('[data-view="inq"] [data-action="open"]').first().click();
    const c = page.locator('[data-screen="committee"][data-view="conv"]');
    await expect(c.locator('[data-msg]')).toHaveCount(2); // the newest two of three
    await fits(page, info, '4-conversation');
    await c.locator('[data-action="reply"]').click();
    await page.locator('[data-field="reply"]').fill('האינסטלטור יגיע ביום ראשון בעשר בבוקר.');
    await fits(page, info, '5-reply');
    await page.locator('[data-action="send"]').click();
    await expect(page.locator('[data-view="conv"] [data-msg="committee"]').last()).toContainText('האינסטלטור יגיע');
    const reply = sent(gate, 'POST /c/inquiries/q1/reply');
    expect(reply).toHaveLength(1);
    expect(Object.keys(reply[0]).sort()).toEqual(['client_request_id', 'revision', 'text']);
    await page.locator('[data-view="conv"] [data-action="close"]').click();
    await page.locator('[data-view="conv"] [data-action="close-confirm"]').click();
    await expect(page.locator('[data-view="conv"]')).toContainText('הפנייה סגורה');
    expect(sent(gate, 'POST /c/inquiries/q1/close')).toHaveLength(1);
    await page.locator('[data-action="back"]').click();
    await page.locator('[data-view="inq"] [data-action="open"]', { hasText: 'שלכם' }).click();
    await expect(page.locator('[data-view="conv"]')).toContainText('זו פנייה של היחידה שלכם');
    await expect(page.locator('[data-view="conv"] [data-action="reply"], [data-view="conv"] [data-action="close"]')).toHaveCount(0);
    await fits(page, info, '6-own-inquiry');
  });

  test('"I paid" reports: approved with how it was paid and a reference, a card-like reference refused, sent back, never the own unit', async ({ page }, info) => {
    const gate = newGate();
    await open(page, gate);
    await committee(page);
    await page.locator('[data-action="charges"]').click();
    await expect(page.locator('[data-view="charges"] [data-action="charge"]')).toHaveCount(2);
    await fits(page, info, '7-charges');
    await page.locator('[data-view="charges"] [data-action="charge"]').first().click();
    const rows = page.locator('[data-view="rows"] [data-action="row"]');
    await expect(rows).toHaveCount(5);
    await expect(rows.first()).toContainText('העברה בנקאית');
    await fits(page, info, '8-rows');
    await rows.first().click();
    const d = page.locator('[data-view="row"]');
    await d.locator('[data-field="reference"]').fill('');
    await d.locator('[data-action="approve"]').click();
    await expect(d).toContainText('כתבו אסמכתא');
    expect(sent(gate, 'POST /c/charges/rows/p1')).toHaveLength(0); // nothing went to the gate
    await d.locator('[data-field="reference"]').fill('4580 4580 4580 4580');
    await d.locator('[data-action="approve"]').click();
    await expect(d).toContainText('נראית כמו מספר כרטיס');
    await d.locator('[data-field="reference"]').fill('קבלה 1182');
    await fits(page, info, '9-approve');
    await d.locator('[data-action="approve"]').click();
    await expect(page.locator('[data-view="rows"]')).toContainText('התשלום אושר');
    const approve = sent(gate, 'POST /c/charges/rows/p1');
    expect(approve).toHaveLength(2);
    expect(approve[1]).toMatchObject({ action: 'approve', means: 'transfer', reference: 'קבלה 1182', revision: 2 });
    await page.locator('[data-view="rows"] [data-action="row"]').nth(1).click();
    await page.locator('[data-view="row"] [data-action="reset"]').click();
    await page.locator('[data-view="row"] [data-action="reset-confirm"]').click();
    await expect(page.locator('[data-view="rows"]')).toContainText('הוחזר ל"לא שולם"');
    expect(sent(gate, 'POST /c/charges/rows/p2')[0]).toMatchObject({ action: 'reset', revision: 2 });
    expect(Object.keys(sent(gate, 'POST /c/charges/rows/p2')[0]).sort()).toEqual(['action', 'client_request_id', 'revision']);
    await page.locator('[data-view="rows"] [data-action="row"]', { hasText: 'שלכם' }).click();
    await expect(page.locator('[data-view="row"]')).toContainText('זו היחידה שלכם');
    await expect(page.locator('[data-view="row"] [data-action="approve"]')).toHaveCount(0);
    await fits(page, info, '10-own-unit');
  });

  test('a message to the whole building: a preview of who gets it, a second press, never urgent; the day\'s cap', async ({ page }, info) => {
    const gate = newGate({ left: 1 });
    await open(page, gate);
    await committee(page);
    await page.locator('[data-action="message"]').click();
    await page.locator('[data-action="preview"]').click();
    await expect(page.locator('[data-view="compose"]')).toContainText('כתבו כותרת');
    expect(sent(gate, 'POST /c/message/preview')).toHaveLength(0);
    await page.locator('[data-field="title"]').fill('המים יופסקו ביום שלישי');
    await page.locator('[data-field="body"]').fill('בין 9:00 ל-13:00 תהיה עבודה על צנרת המים הראשית. מומלץ למלא מים מראש.');
    await fits(page, info, '11-compose');
    await page.locator('[data-action="preview"]').click();
    const pv = page.locator('[data-view="preview"]');
    await expect(pv).toContainText('תגיע ל-41 אנשים ב-24 יחידות');
    await expect(pv).toContainText('לא יקבלו: 2');
    await fits(page, info, '12-preview');
    await pv.locator('[data-action="send"]').click();
    await expect(page.locator('[data-view="home"]')).toContainText('ההודעה נשלחה');
    const msg = sent(gate, 'POST /c/message');
    expect(msg).toHaveLength(1);
    expect(Object.keys(msg[0]).sort()).toEqual(['body', 'client_request_id', 'confirm', 'title', 'token']);
    expect(msg[0].confirm).toBe(true);
    await expect(page.locator('[data-action="message"]')).toContainText('נשארו היום 0 מתוך 2');
    await page.locator('[data-action="message"]').click();
    await page.locator('[data-field="title"]').fill('עוד הודעה');
    await page.locator('[data-action="preview"]').click();
    await expect(page.locator('[data-view="compose"]')).toContainText('הגעתם למכסת ההודעות');
    expect(sent(gate, 'POST /c/message')).toHaveLength(1);
    await fits(page, info, '13-limit');
  });

  test('a building that keeps links out of a phone message: the preview names it, nothing is sent, the day\'s cap stays', async ({ page }, info) => {
    const gate = newGate({ links: false });
    await open(page, gate);
    await committee(page);
    await page.locator('[data-action="message"]').click();
    await page.locator('[data-field="title"]').fill('הרשמה לחוג הגינון');
    await page.locator('[data-field="body"]').fill('מלאו את הטופס בכתובת https://example.com/form עד יום חמישי.');
    await page.locator('[data-action="preview"]').click();
    const compose = page.locator('[data-view="compose"]');
    await expect(compose).toContainText('בבניין הזה אין קישורים בהודעה מהטלפון');
    await expect(page.locator('[data-view="preview"]')).toHaveCount(0);
    expect(sent(gate, 'POST /c/message')).toHaveLength(0);
    await fits(page, info, '17-links');
    await page.locator('[data-field="body"]').fill('מלאו את הטופס שבלוח המודעות עד יום חמישי.');
    await page.locator('[data-action="preview"]').click();
    await expect(page.locator('[data-view="preview"]')).toContainText('תגיע ל-41 אנשים');
    expect(gate.left).toBe(2);
  });

  test('a phone not approved yet asks the management once; a seat that closed takes the tab away; offline shows nothing of it', async ({ page }, info) => {
    const gate = newGate({ committee: { ...SEAT!, state: 'ask' } });
    await open(page, gate);
    await committee(page, 'ask');
    await fits(page, info, '14-ask');
    await page.locator('[data-action="ask"]').click();
    await expect(page.locator('[data-screen="committee"][data-view="pending"]')).toBeVisible();
    expect(sent(gate, 'POST /c/device')).toHaveLength(1);
    await fits(page, info, '15-pending');
    gate.committee = SEAT; // the management approved it
    await page.locator('[data-action="check"]').click();
    await expect(page.locator('[data-screen="committee"][data-view="home"]')).toBeVisible();
    // the membership ended meanwhile: the next committee answer is the uniform not-found, `me` has no committee, the tab goes
    gate.closed = true;
    gate.committee = null;
    await page.locator('[data-action="inquiries"]').click();
    await expect(page.locator('nav [data-tab="committee"]')).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    // a member's page opened again without a connection: the saved person has no committee, so there is no committee tab
    gate.closed = false;
    gate.committee = SEAT;
    await page.goto('about:blank');
    await page.goto(`${ORIGIN}/home/`);
    await committee(page);
    gate.down = true; // the page itself is served by the test; the gate's calls fail as a lost connection does
    await page.goto('about:blank');
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('[data-banner="offline"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('nav [data-tab="committee"]')).toHaveCount(0);
    expect(await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k) ?? '').join('\n'))).not.toMatch(/"committee"\s*:/);
    await fits(page, info, '16-offline', false); // the resident's own home, not a committee screen
  });
});

// ---------------------------------------------------------------- TENANTS-COMMITTEE-PHOTOS-PHONE-2750: a committee inquiry's photo

/** The second inquiry carries two photos - one on its first message, one on its newest - with the committee's answer between them, so
 * its conversation has two pages and opens on the newest. */
function withPhotos(gate: Gate): Gate {
  gate.inquiries[1].messages = [
    { id: 'm1a', author: 'resident', mine: false, text: 'המעלית נעצרה בין הקומה השנייה לשלישית. מצרפת תמונה של הלוח בכניסה.', at: '2027-02-26T07:30:00Z', photo: { id: 'ph1' } },
    { id: 'm1b', author: 'committee', mine: false, text: 'תודה, הזמנו טכנאי למחר.', at: '2027-02-26T09:00:00Z', photo: null },
    { id: 'm1c', author: 'resident', mine: false, text: 'זה קרה שוב הבוקר.', at: '2027-02-27T07:10:00Z', photo: { id: 'ph2' } },
  ];
  return gate;
}

/** An invented picture (a gradient and two shapes, 960 x 720) that the browser draws as a JPEG - never a real photo. */
async function drawnJpeg(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 960;
    c.height = 720;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 960, 720);
    grad.addColorStop(0, '#9ec5e8');
    grad.addColorStop(1, '#2f5d7c');
    g.fillStyle = grad;
    g.fillRect(0, 0, 960, 720);
    g.fillStyle = '#f4f1ea';
    g.fillRect(300, 110, 360, 500);
    g.fillStyle = '#c0392b';
    g.beginPath();
    g.arc(480, 300, 64, 0, Math.PI * 2);
    g.fill();
    return c.toDataURL('image/jpeg', 0.85);
  });
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}

const photoCalls = (gate: Gate) => gate.calls.filter((c) => c.includes('photos'));
/** the object URLs the page holds now (review F1/F2) */
const blobs = (page: Page) => page.evaluate(() => (window as unknown as { __blobs: () => number }).__blobs());
const meCalls = (gate: Gate) => gate.calls.filter((c) => c === 'GET /me').length;
/** The picture is decoded, as wide as asked, and drawn from an object URL (never an address of the gate). */
const drawn = (img: ReturnType<Page['locator']>, width: number) =>
  img.evaluate((el: HTMLImageElement, w) => el.complete && el.naturalWidth === w && el.src.startsWith('blob:'), width);

test.describe('TENANTS-COMMITTEE-PHOTOS-PHONE-2750 a committee inquiry\'s photo in the conversation', () => {
  test('a thumbnail beside its message, tap to enlarge, close returns to the same place; only the committee photo route of this conversation', async ({ page }, info) => {
    const gate = withPhotos(newGate());
    gate.jpeg = await drawnJpeg(page);
    await open(page, gate);
    await committee(page);
    await page.locator('[data-action="inquiries"]').click();
    // a conversation without a photo asks for none
    await page.locator('[data-view="inq"] [data-action="open"]').first().click();
    await expect(page.locator('[data-view="conv"] [data-msg]')).toHaveCount(2);
    await expect(page.locator('[data-view="conv"] [data-photo]')).toHaveCount(0);
    await page.locator('[data-action="back"]').click();
    await page.locator('[data-view="inq"] [data-action="open"]').nth(1).click();
    const c = page.locator('[data-screen="committee"][data-view="conv"]');
    // it opens on the newest two messages: the committee's answer, and the resident's message with the second photo beside it
    await expect(c.locator('[data-msg]')).toHaveCount(2);
    const t2 = c.locator('[data-photo="ph2"]');
    await expect(t2).toHaveAttribute('data-state', 'ready');
    await expect(t2).toHaveAttribute('aria-label', 'להגדיל את התמונה');
    await expect.poll(() => drawn(t2.locator('img'), 960)).toBe(true); // decoded (an image decodes after it is placed)
    expect(photoCalls(gate)).toEqual(['GET /c/inquiries/q2/photos/ph2']); // only the photo on the screen
    await fits(page, info, 'p1-conversation-photo');
    // the older page: the first message and its photo
    await c.locator('[data-action="prev"]').click();
    const t1 = page.locator('[data-view="conv"] [data-photo="ph1"]');
    await expect(t1).toHaveAttribute('data-state', 'ready');
    const where = await page.locator('[data-view="conv"] .cm-bar small').last().textContent();
    expect(where).toBe('1 מתוך 2');
    // tap to enlarge: the photo alone, as wide as the column, the close button focused
    await settle(page);
    const small = (await t1.boundingBox())!.width;
    await t1.click();
    const big = page.locator('[data-screen="committee"][data-view="photo"]');
    await expect(big).toBeVisible();
    await expect(big.locator('h2')).toHaveText('תמונה מהפנייה');
    await expect.poll(() => drawn(big.locator('img'), 960)).toBe(true);
    await expect(big.locator('[data-action="photo-close"]')).toBeFocused();
    const box = await big.locator('img').boundingBox();
    expect(box!.width).toBeGreaterThan(3 * small); // enlarged: several times the thumbnail
    await fits(page, info, 'p2-photo-enlarged');
    // close: the same conversation on the same page, the focus back on the same photo, nothing asked again
    await big.locator('[data-action="photo-close"]').click();
    await expect(page.locator('[data-view="conv"] [data-photo="ph1"]')).toBeFocused();
    expect(await page.locator('[data-view="conv"] .cm-bar small').last().textContent()).toBe(where);
    // Escape closes it as well
    await page.locator('[data-view="conv"] [data-photo="ph1"]').click();
    await expect(page.locator('[data-screen="committee"][data-view="photo"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-view="conv"] [data-photo="ph1"]')).toBeFocused();
    expect(photoCalls(gate)).toEqual(['GET /c/inquiries/q2/photos/ph2', 'GET /c/inquiries/q2/photos/ph1']);
    expect(await blobs(page)).toBe(2); // the conversation's two photos, while it is on the screen
    // the member's own unit's inquiry, the payments and the message screens ask for no photo; nothing of a photo is saved on the phone
    await page.locator('[data-action="back"]').click();
    await expect(page.locator('[data-screen="committee"][data-view="inq"]')).toBeVisible();
    await expect.poll(() => blobs(page)).toBe(0); // back to the list: the photos are revoked (review F1)
    await page.locator('[data-view="inq"] [data-action="open"]', { hasText: 'שלכם' }).click();
    await expect(page.locator('[data-view="conv"]')).toContainText('זו פנייה של היחידה שלכם');
    await page.locator('nav [data-tab="home"]').click();
    await page.locator('nav [data-tab="committee"]').click();
    expect(photoCalls(gate)).toEqual(['GET /c/inquiries/q2/photos/ph2', 'GET /c/inquiries/q2/photos/ph1']);
    for (const call of photoCalls(gate)) expect(call).toMatch(/^GET \/c\/inquiries\/q2\/photos\/ph[12]$/); // never the resident's own route
    const saved = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k) ?? '').join('\n'));
    expect(saved).not.toMatch(/ph1|ph2|blob:|photos/);
    // another tab while a conversation with a photo is open: the photo is revoked; back on the committee tab it is read again
    await page.locator('[data-action="back"]').click();
    await page.locator('[data-view="inq"] [data-action="open"]').nth(1).click();
    await expect(page.locator('[data-view="conv"] [data-photo="ph2"]')).toHaveAttribute('data-state', 'ready');
    expect(await blobs(page)).toBe(1);
    await page.locator('nav [data-tab="home"]').click();
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await expect.poll(() => blobs(page)).toBe(0);
    await page.locator('nav [data-tab="committee"]').click();
    await expect(page.locator('[data-view="conv"] [data-photo="ph2"]')).toHaveAttribute('data-state', 'ready');
    expect(await blobs(page)).toBe(1);
    expect(photoCalls(gate)).toEqual(['GET /c/inquiries/q2/photos/ph2', 'GET /c/inquiries/q2/photos/ph1', 'GET /c/inquiries/q2/photos/ph2', 'GET /c/inquiries/q2/photos/ph2']);
  });

  test('in English; a photo that does not load is a tile to try again, `me` is asked again and committee mode stays', async ({ page }, info) => {
    const gate = withPhotos(newGate({ lang: 'en' }));
    gate.jpeg = await drawnJpeg(page);
    gate.photoDown.add('ph2');
    await open(page, gate);
    await committee(page);
    await page.locator('[data-action="inquiries"]').click();
    const before = meCalls(gate);
    await page.locator('[data-view="inq"] [data-action="open"]').nth(1).click();
    const t2 = page.locator('[data-view="conv"] [data-photo="ph2"]');
    await expect(t2).toHaveAttribute('data-state', 'failed');
    await expect(t2).toHaveAttribute('aria-label', 'The photo did not load. Try again');
    // the same not-found as a closed seat: the page asks for `me` again; the seat is still open, so the conversation stays
    await expect.poll(() => meCalls(gate)).toBe(before + 1);
    await expect(page.locator('nav [data-tab="committee"]')).toHaveCount(1);
    await expect(page.locator('[data-screen="committee"][data-view="conv"] [data-photo="ph2"]')).toHaveAttribute('data-state', 'failed');
    await fits(page, info, 'p3-photo-retry-en');
    // the photo is back: a press on the tile asks once more
    gate.photoDown.clear();
    await page.locator('[data-view="conv"] [data-photo="ph2"]').click();
    await expect(page.locator('[data-view="conv"] [data-photo="ph2"]')).toHaveAttribute('data-state', 'ready');
    await expect(page.locator('[data-view="conv"] [data-photo="ph2"]')).toHaveAttribute('aria-label', 'Enlarge the photo');
    await page.locator('[data-view="conv"] [data-photo="ph2"]').click();
    const big = page.locator('[data-screen="committee"][data-view="photo"]');
    await expect(big.locator('h2')).toHaveText('Photo from the inquiry');
    await expect(big.locator('img')).toHaveAttribute('alt', 'The photo attached to the inquiry');
    await fits(page, info, 'p4-photo-enlarged-en');
    await big.locator('[data-action="photo-close"]').click();
    await expect(page.locator('[data-view="conv"] [data-photo="ph2"]')).toBeFocused();
    expect(photoCalls(gate)).toEqual(['GET /c/inquiries/q2/photos/ph2', 'GET /c/inquiries/q2/photos/ph2']);
    expect(await blobs(page)).toBe(1);
    // the membership ends, then the older page's photo answers with the not-found: `me` has no committee, the tab goes away, and the
    // photo already drawn is revoked with it (review F1)
    gate.committee = null;
    await page.locator('[data-view="conv"] [data-action="prev"]').click();
    await expect(page.locator('nav [data-tab="committee"]')).toHaveCount(0);
    await expect(page.locator('[data-screen="home"]')).toBeVisible();
    await expect.poll(() => blobs(page)).toBe(0);
    expect(photoCalls(gate)).toEqual(['GET /c/inquiries/q2/photos/ph2', 'GET /c/inquiries/q2/photos/ph2', 'GET /c/inquiries/q2/photos/ph1']);
  });
});

// ---------------------------------------------------------------- TENANTS-COMMITTEE-BUILDING-PICKER-2750: the picked building

const NAME_B = 'בית הדקל, רחוב הנרקיסים 14';
const other = (id: string, subject: string, unit: string, name: string, state: string): Inq => ({
  id, subject, unit, name, state, own: false, created_at: '2027-02-25T08:00:00Z', updated_at: '2027-02-28T08:00:00Z', revision: 1,
  messages: [{ id: `${id}m`, author: 'resident', mine: false, text: `${subject}. תודה.`, at: '2027-02-28T07:30:00Z', photo: null }],
});

/** The phone's number is a member in a second building too, with inquiries of its own; `more` adds buildings after them. */
function withBuildings(gate: Gate, second: 'on' | 'ask' = 'on', more: Array<{ id: string; name: string }> = []): Gate {
  gate.buildings = [
    { id: 'b1', name: 'מגדל האלה', state: 'on', inquiries: gate.inquiries },
    { id: 'b2', name: NAME_B, state: second, inquiries: [other('q8', 'הדלת של הכניסה האחורית לא ננעלת', '3', 'שירה גולן', 'new'),
      other('q9', 'ניקיון חדר האשפה', '8', 'עמית רוזן', 'open')] },
    ...more.map((b, i) => ({ ...b, state: 'on' as const, inquiries: [other(`q${20 + i}`, `פנייה בבניין ${b.name}`, '2', 'יונתן שגב', 'open')] })),
  ];
  return gate;
}

const picker = (page: Page) => page.locator('[data-screen="committee"] [data-building-picker]');
const heading = (page: Page) => page.locator('header.top h1');
/** Each choice of the picker shows its whole name: nothing hidden, nothing cut with an ellipsis (security review P1). */
const whole = (page: Page) => picker(page).locator('[data-building]').evaluateAll((els) => els.map((e) => {
  const st = getComputedStyle(e);
  return { text: e.textContent, cut: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1, ellipsis: st.textOverflow === 'ellipsis' && st.overflow !== 'visible' && st.whiteSpace === 'nowrap' };
}));
const choices = (page: Page) => picker(page).locator('[data-building]')
  .evaluateAll((els) => els.map((e) => [e.getAttribute('data-building'), e.textContent, e.getAttribute('aria-pressed')]));
const named = (gate: Gate, from = 0) => [...new Set(gate.picks.slice(from))];

test.describe('TENANTS-COMMITTEE-BUILDING-PICKER-2750 a member of two buildings picks the building', () => {
  test('a picker on the committee home; every committee request names the picked building; a membership that ends drops it', async ({ page }, info) => {
    const gate = withBuildings(newGate());
    await open(page, gate);
    await committee(page);
    await expect(picker(page)).toHaveAttribute('aria-label', 'הבניין');
    expect(await choices(page)).toEqual([['b1', 'מגדל האלה', 'true'], ['b2', NAME_B, 'false']]);
    await expect(page.locator('[data-action="inquiries"]')).toContainText('2 חדשות · 7 פתוחות');
    expect(named(gate)).toEqual(['b1']); // the first building, named from the first committee request
    await expect(heading(page)).toHaveText('מגדל האלה');
    expect((await whole(page)).filter((c) => c.cut || c.ellipsis)).toEqual([]); // the long name wraps, whole
    await fits(page, info, 'p5-two-buildings');

    let from = gate.picks.length;
    await picker(page).locator('[data-building="b2"]').click();
    await expect(picker(page).locator('[data-building="b2"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(picker(page).locator('[data-building="b2"]')).toBeFocused();
    await expect(page.locator('[data-action="inquiries"]')).toContainText('1 חדשות · 2 פתוחות');
    expect(named(gate, from)).toEqual(['b2']);
    await expect(heading(page)).toHaveText(NAME_B); // the page's header names the picked building (review P1)
    await expect(page.locator('header.top .units')).toHaveText('דירה 6');
    await fits(page, info, 'p6-picked-building');
    await page.locator('[data-action="inquiries"]').click();
    const list = page.locator('[data-screen="committee"][data-view="inq"]');
    await expect(list).toContainText('הדלת של הכניסה האחורית לא ננעלת');
    await expect(list).not.toContainText('נזילה בחדר המדרגות');
    await expect(picker(page)).toHaveCount(0); // the picker is on the committee home only
    await page.locator('[data-action="back"]').click();
    await expect(page.locator('[data-action="inquiries"]')).toContainText('1 חדשות · 2 פתוחות'); // the home's answer is in
    expect(named(gate, from)).toEqual(['b2']);

    // the membership in the second building ended: the next committee request is the uniform not-found, `me` lists one building, the
    // page uses it and shows no picker
    gate.buildings = gate.buildings!.filter((b) => b.id !== 'b2');
    from = gate.picks.length;
    await page.locator('[data-action="inquiries"]').click();
    await expect(page.locator('[data-screen="committee"][data-view="home"]')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-action="inquiries"]')).toContainText('2 חדשות · 7 פתוחות');
    await expect(picker(page)).toHaveCount(0);
    await expect(heading(page)).toHaveText('מגדל האלה');
    expect(gate.picks.slice(from)[0]).toBe('b2');
    expect(named(gate, from + 1)).toEqual(['b1']);
    expect(await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k) ?? '').join('\n'))).not.toMatch(/הדקל|"b2"/);
  });

  test('in English: a building where this phone waits for an approval shows the request there, the picker stays', async ({ page }, info) => {
    const gate = withBuildings(newGate({ lang: 'en' }), 'ask');
    await open(page, gate);
    await committee(page);
    await expect(picker(page)).toHaveAttribute('aria-label', 'Building');
    await picker(page).locator('[data-building="b2"]').click();
    await expect(page.locator('[data-screen="committee"][data-view="ask"]')).toBeVisible();
    await expect(picker(page).locator('[data-building="b2"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(heading(page)).toHaveText(NAME_B);
    expect((await whole(page)).filter((c) => c.cut || c.ellipsis)).toEqual([]);
    await fits(page, info, 'p7-building-ask-en');
    const from = gate.picks.length;
    await page.locator('[data-action="ask"]').click();
    await expect(page.locator('[data-screen="committee"][data-view="pending"]')).toBeVisible();
    expect(gate.picks.slice(from)).toEqual(['b2']); // the request is the second building's
    expect(gate.buildings![0].state).toBe('on');
    await picker(page).locator('[data-building="b1"]').click();
    await expect(page.locator('[data-screen="committee"][data-view="home"]')).toBeVisible();
    await expect(page.locator('[data-action="inquiries"]')).toContainText('2 new · 7 open');
  });

  test('four buildings: the picker is a list of full names to open; one building or an older gate: no picker', async ({ page }, info) => {
    const gate = withBuildings(newGate(), 'on', [{ id: 'b3', name: 'גבעת הברושים 3' }, { id: 'b4', name: 'שדרות האלונים 22, הכניסה הצפונית ליד הגינה' }]);
    await open(page, gate);
    await committee(page);
    await expect(page.locator('[data-screen="committee"] select')).toHaveCount(0); // never a select that cuts a long name
    await expect(picker(page)).toHaveAttribute('aria-label', 'הבניין');
    const toggle = picker(page).locator('[data-action="buildings"]');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toContainText('מגדל האלה');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(await choices(page)).toEqual([['b1', 'מגדל האלה', 'true'], ['b2', NAME_B, 'false'], ['b3', 'גבעת הברושים 3', 'false'],
      ['b4', 'שדרות האלונים 22, הכניסה הצפונית ליד הגינה', 'false']]);
    expect((await whole(page)).filter((c) => c.cut || c.ellipsis)).toEqual([]);
    await fits(page, info, 'p8-four-buildings');
    const from = gate.picks.length;
    await picker(page).locator('[data-building="b3"]').click();
    await expect(page.locator('[data-action="inquiries"]')).toContainText('0 חדשות · 1 פתוחות');
    expect(named(gate, from)).toEqual(['b3']);
    await expect(picker(page).locator('[data-action="buildings"]')).toHaveAttribute('aria-expanded', 'false');
    await expect(picker(page).locator('[data-action="buildings"]')).toBeFocused();
    await expect(heading(page)).toHaveText('גבעת הברושים 3');

    // one building: no picker, and its id is named on every committee request
    gate.buildings = gate.buildings!.slice(0, 1);
    await page.goto('about:blank');
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
    let mark = gate.picks.length;
    await committee(page);
    await expect(page.locator('[data-action="inquiries"]')).toContainText('2 חדשות · 7 פתוחות');
    await expect(picker(page)).toHaveCount(0);
    expect(named(gate, mark)).toEqual(['b1']);

    // an older gate - `committee` without a list of buildings: no picker, no building named (the gate serves the first seat)
    gate.buildings = null;
    await page.goto('about:blank');
    await page.goto(`${ORIGIN}/home/`);
    await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
    mark = gate.picks.length;
    await committee(page);
    await expect(page.locator('[data-action="inquiries"]')).toContainText('2 חדשות · 7 פתוחות');
    await expect(picker(page)).toHaveCount(0);
    expect(named(gate, mark)).toEqual(['-']);
  });
});

// ---------------------------------------------------------------- security review P1: say which building, in full

const NEAR_A = 'שדרות הנשיא 12, כניסה א';
const NEAR_B = 'שדרות הנשיא 12, כניסה ב';

/** Two buildings whose names differ only at their end (the same street and number, another entrance). */
function nearNames(gate: Gate): Gate {
  withBuildings(gate);
  gate.buildings![0].name = NEAR_A;
  gate.buildings![1].name = NEAR_B;
  return gate;
}

const where = (page: Page) => page.locator('[data-screen="committee"] [data-where]');

for (const lang of ['he', 'en'] as const) {
  test.describe(`TENANTS-COMMITTEE-BUILDING-PICKER-2750 security review P1: names that differ only at the end (${lang})`, () => {
    test('the picker and the header show the whole name; the send confirmation and the payment decision name the building', async ({ page }, info) => {
      const gate = nearNames(newGate({ lang }));
      const at = (n: string) => (lang === 'he' ? `הבניין: ${n}` : `Building: ${n}`);
      await open(page, gate);
      await committee(page);
      expect(await choices(page)).toEqual([['b1', NEAR_A, 'true'], ['b2', NEAR_B, 'false']]);
      expect((await whole(page)).filter((c) => c.cut || c.ellipsis)).toEqual([]);
      await expect(heading(page)).toHaveText(NEAR_A);
      await picker(page).locator('[data-building="b2"]').click();
      await expect(picker(page).locator('[data-building="b2"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(heading(page)).toHaveText(NEAR_B);
      await expect(page.locator('[data-action="inquiries"]')).toContainText(lang === 'he' ? '1 חדשות · 2 פתוחות' : '1 new · 2 open');
      await fits(page, info, lang === 'he' ? 'p9-names-differ-at-end' : 'p12-names-differ-at-end-en');
      // a message to the whole building: its confirmation names the building in full, in the name's own direction
      await page.locator('[data-action="message"]').click();
      await page.locator('[data-field="title"]').fill(lang === 'he' ? 'אסיפת דיירים ביום שלישי' : 'Residents\' meeting on Tuesday');
      await page.locator('[data-action="preview"]').click();
      await expect(page.locator('[data-screen="committee"][data-view="preview"]')).toBeVisible();
      await expect(where(page)).toHaveText(at(NEAR_B));
      await expect(where(page).locator('[dir="auto"]')).toHaveText(NEAR_B);
      await expect(heading(page)).toHaveText(NEAR_B);
      await fits(page, info, lang === 'he' ? 'p10-message-confirm' : 'p13-message-confirm-en');
      expect(named(gate, 0).slice(-1)).toEqual(['b2']);
      await page.locator('[data-action="back"]').click();
      await page.locator('[data-action="back"]').click();
      // an "I paid" report: the decision names the building
      await page.locator('[data-action="charges"]').click();
      await page.locator('[data-action="charge"]').first().click();
      await page.locator('[data-action="row"]').first().click();
      await expect(page.locator('[data-screen="committee"][data-view="row"]')).toBeVisible();
      await expect(where(page)).toHaveText(at(NEAR_B));
      if (lang === 'he') await fits(page, info, 'p11-payment-decision');
      // an answer to an inquiry names it too
      for (let i = 0; i < 3; i++) await page.locator('[data-action="back"]').click();
      await page.locator('[data-action="inquiries"]').click();
      await page.locator('[data-view="inq"] [data-action="open"]').first().click();
      await page.locator('[data-action="reply"]').click();
      await expect(page.locator('[data-screen="committee"][data-view="reply"]')).toBeVisible();
      await expect(where(page)).toHaveText(at(NEAR_B));
    });
  });
}
