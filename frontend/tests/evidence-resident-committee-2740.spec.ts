import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// TENANTS-COMMITTEE-MODE-2740 evidence: committee mode of the residents' page from its BUILT bundle (npm run build:resident ->
// frontend/dist-resident, or SW_RESIDENT_BUNDLE), served by route interception on an invented https origin with the public listener's
// headers, and the gate's committee routes (services/tenants/gate_committee.py, `api/c/...`) answered by a small in-memory gate. A member's
// phone gets the committee tab and loads committee mode as a part of its own; a resident's phone never loads it. The inquiries to the
// committee five to a screen, a conversation, an answer and closing it; the member's own unit has no actions; "I paid" reports approved
// with how it was paid and a reference, or sent back; a message to the whole building with its preview and a second press, within the
// day's cap; the phone that is not approved yet; a seat that closed; a page opened offline shows nothing of committee mode. Every
// committee screen fits the window without scrolling (360 x 640 included). Invented data only.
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
interface Msg { id: string; author: 'resident' | 'committee'; mine: boolean; text: string; at: string; photo: null }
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

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(body) });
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
        cards: [{ id: 'c1', name: 'דנה לוי', role: 'committee_chair', building: 'מגדל האלה', unit: '23', lang: 'he' }],
        consent: { asked: true, answer: 'yes' }, new_devices: 0, features: ['inquiries', 'payments', 'committee'],
        ...(gate.committee ? { committee: gate.committee } : {}),
      });
    }
    if (name.startsWith('GET /inquiries') || name.startsWith('GET /charges')) return json(route, 200, name.startsWith('GET /charges') ? { charges: [], can_report: true } : { inquiries: [], options: [], photo: false, unread: 0 });
    if (!name.includes(' /c/')) return json(route, 404, { code: 'not_found' });
    // ---------------------------------------------------------------- the committee routes: the uniform not-found unless the seat is open
    if (name === 'POST /c/device' && gate.committee?.state === 'ask') {
      gate.committee = { ...gate.committee, state: 'pending' };
      return json(route, 200, { state: 'pending' });
    }
    if (gate.closed || gate.committee?.state !== 'on') return json(route, 404, { code: 'not_found' });
    const open = gate.inquiries.filter((i) => i.state !== 'closed');
    if (name === 'GET /c/home') {
      return json(route, 200, { capacity: 'chair', building: 'מגדל האלה', can: gate.committee.can, inquiries: { open: open.length, new: open.filter((i) => i.state === 'new').length },
        payments: { reported: gate.rows.filter((r) => r.state === 'reported').length }, messages: { left: gate.left, per_day: gate.perDay } });
    }
    const list = /^GET \/c\/inquiries(?:\/page\/(\d+))?$/.exec(name);
    if (list) {
      const n = Number(list[1] ?? 0);
      return json(route, 200, { page: n, pages: Math.ceil(open.length / 5), open: open.length, new: open.filter((i) => i.state === 'new').length,
        items: open.slice(n * 5, n * 5 + 5).map(item) });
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
    await expect(page.locator('[data-view="conv"]')).toContainText('זו פנייה של הדירה שלכם');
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
    await expect(page.locator('[data-view="row"]')).toContainText('זו הדירה שלכם');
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
    await expect(pv).toContainText('תגיע ל-41 אנשים ב-24 דירות');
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
