import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { named } from './helpers/unit-types';
import { settle } from './helpers/settle';

// TENANTS-RESIDENT-LANG-AR-RU-2750 evidence: the residents' page in Arabic (right to left) and in Russian (left to right), from its BUILT
// bundle (npm run build:resident -> frontend/dist-resident, or SW_RESIDENT_BUNDLE), served by route interception on an invented https
// origin with the public listener's headers, and the gate's routes answered by a small in-memory gate (services/tenants/gate_app.py,
// gate_committee.py). The language is picked on the first screen or in settings; its pack is requested only then, once; the way in, home
// with the building's messages, inquiries, payments, settings and committee mode all speak it, with its dates and numbers; the choice
// stays after a reload; a pack that cannot load leaves the page in the language of the same direction until the connection is back.
// The gate's data is written in the language itself, so a Hebrew letter on a screen is a word of the page left untranslated.
// Owner decision 2026-12-20: both languages are marked "preliminary translation" in their own words (the pickers' marks, the note on the
// first screen and in settings), never in Hebrew or English, and the note never makes a screen scroll.
// Invented data only.
//   npm run build:resident && npx playwright test -c playwright.resident-lang.config.ts --workers=2
// Pictures: docs/design/evidence/resident-lang-2750/<project>-<lang>-<n>-<name>.png
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLE = [process.env.SW_RESIDENT_BUNDLE, path.resolve(HERE, '../dist-resident'), path.resolve(HERE, '../../smplwise_vms/www-resident')]
  .find((d) => d && fs.existsSync(path.join(d, 'index.html')));
const OUT = path.resolve(HERE, '../../docs/design/evidence/resident-lang-2750');
const ORIGIN = 'https://res-lang.arx.example.test';
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const KNOWN = '972501234567';
const CODE = '482913';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; "
  + "frame-ancestors 'none'; base-uri 'none'; manifest-src 'none'";
const HEADERS = { 'content-security-policy': CSP, 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const HEBREW = /[֐-׿]/;
const ARABIC_INDIC_DIGIT = /[٠-٩۰-۹]/;
const NAMES = ['עברית', 'English', 'العربية', 'Русский']; // the picker names every language in its own script
/** Owner decision 2026-12-20 (option b): Arabic and Russian open now, marked "preliminary translation" in their own words until a native
 * reader approves them - beside the name in both pickers (in every language: a speaker sees it before picking), and as one quiet line on
 * the first screen and in settings while the page speaks them (a line of the pack; never a banner, never a cause of scrolling). */
const MARK = { ar: 'ترجمة أولية', ru: 'предварительный перевод' } as const;
const LABELS = ['עברית', 'English', `العربية · ${MARK.ar}`, `Русский · ${MARK.ru}`];
const NOTE = { ar: 'هذه ترجمة أولية', ru: 'Это предварительный перевод' } as const;

test.skip(!BUNDLE, 'the residents\' page is not built here (npm run build:resident)');

type Lang = 'ar' | 'ru';

/** The building's data, written in each language (a management that writes in the resident's language). */
const DATA = {
  ar: {
    building: 'برج الزيتون', org: 'إدارة عقارات تجريبية', name: 'رنا خوري',
    messages: [
      { title: 'انقطاع المياه يوم الثلاثاء', body: 'بين الساعة 9:00 و13:00 تجري أعمال على خط المياه الرئيسي. يُنصح بتخزين الماء مسبقًا.' },
      { title: 'اجتماع اللجنة يوم الخميس', body: 'يُعقد الاجتماع في الردهة الساعة 19:00.' },
      { title: 'تنظيف خزانات المياه', body: 'تم التنظيف بنجاح.' },
    ],
    subjects: ['تسرب مياه في الدرج', 'المصعد يتوقف بين الطوابق', 'ضجيج المكيف على السطح ليلًا', 'تبديل مصابيح الردهة', 'موقف الشقة 12 مشغول كل مساء',
      'سؤال عن رسوم اللجنة لشهر آذار', 'اقتراح حديقة مشتركة على السطح مع مقاعد ونباتات وإضاءة موفرة للطاقة'],
    people: ['ليلى حداد', 'سامي ناصر', 'منى عيسى', '', 'خالد منصور', 'هبة صالح', 'يوسف عودة'],
    charge: 'رسوم اللجنة - آذار', charge2: 'تجديد المصعد - الدفعة الثانية', payee: 'لجنة برج الزيتون',
    msgTitle: 'انقطاع المياه يوم الثلاثاء', msgBody: 'بين الساعة 9:00 و13:00 تجري أعمال على خط المياه الرئيسي.',
  },
  ru: {
    building: 'Дом «Олива»', org: 'Управление недвижимостью (пример)', name: 'Анна Смирнова',
    messages: [
      { title: 'Отключение воды во вторник', body: 'С 9:00 до 13:00 будут работы на главном водопроводе. Рекомендуем заранее запастись водой.' },
      { title: 'Собрание комитета в четверг', body: 'Собрание пройдёт в холле в 19:00.' },
      { title: 'Чистка водяных баков', body: 'Чистка прошла успешно.' },
    ],
    subjects: ['Протечка на лестнице', 'Лифт застревает между этажами', 'Шум кондиционера на крыше по ночам', 'Замена ламп в холле',
      'Парковка квартиры 12 занята каждый вечер', 'Вопрос о взносе комитету за март', 'Предложение: общий сад на крыше со скамейками, растениями и экономным освещением'],
    people: ['Ольга Коган', 'Михаил Левин', 'Ирина Абрамова', '', 'Борис Мизрахи', 'Наталья Перец', 'Давид Битон'],
    charge: 'Взнос в домовой комитет, март', charge2: 'Ремонт лифта, второй платёж', payee: 'Комитет дома «Олива»',
    msgTitle: 'Отключение воды во вторник', msgBody: 'С 9:00 до 13:00 будут работы на главном водопроводе.',
  },
} as const;

/** A few words each screen must show in its language (and the formats of its dates and numbers). */
const SAYS = {
  ar: {
    send: 'إرسال رمز', code: 'رمز من 6 أرقام', feed: 'رسائل من المبنى', urgent: 'عاجل', inquiries: 'طلباتي', payments: 'مدفوعاتي',
    money: /1,200\.50/, due: /كانون الثاني|يناير/, settings: 'الإعدادات', language: 'اللغة',
    cHome: 'جديدة: 2 · مفتوحة: 7', cReports: 'بانتظار الموافقة: 3', cLeft: 'المتبقي اليوم: 2 من 2', cOwn: 'لكم', reach: 'المستلمون: 41 · الوحدات: 24',
    langFailed: 'لم يتم تحميل اللغة',
  },
  ru: {
    send: 'Отправить код', code: '6-значный код', feed: 'Объявления дома', urgent: 'Срочно', inquiries: 'Мои обращения', payments: 'Мои платежи',
    money: /1\s200,50\s₪/, due: /янв/, settings: 'Настройки', language: 'Язык',
    cHome: 'Новых: 2 · Открытых: 7', cReports: 'Ждут подтверждения: 3', cLeft: 'Осталось сегодня: 2 из 2', cOwn: 'Ваше', reach: 'Получателей: 41 · Помещений: 24',
    langFailed: 'Язык не загрузился',
  },
} as const;

interface Gate {
  lang: Lang;
  paired: boolean;
  session: string | null;
  n: number;
  attempts: Map<string, string>;
  member: boolean;
  /** the pack of this language does not load (a connection lost before the part reached the phone) */
  packDown: Set<string>;
  assets: string[];
}

function newGate(lang: Lang, over: Partial<Gate> = {}): Gate {
  return { lang, paired: false, session: null, n: 0, attempts: new Map(), member: false, packDown: new Set(), assets: [], ...over };
}

// UNIT-TYPES-2780: every unit of an answer carries its name, as the gate sends it
const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, headers: { ...HEADERS, 'content-type': 'application/json' }, body: JSON.stringify(named(body)) });

async function serve(page: Page, gate: Gate): Promise<void> {
  const d = () => DATA[gate.lang];
  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    if (url.search) return json(route, 404, { code: 'not_found' });
    if (p === '/home/') return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' }, body: fs.readFileSync(path.join(BUNDLE!, 'index.html')) });
    const asset = /^\/home\/assets\/([^/]+)$/.exec(p);
    if (asset) {
      gate.assets.push(asset[1]);
      if ([...gate.packDown].some((l) => asset[1].startsWith(`lang-${l}-`))) return route.abort('internetdisconnected');
      const file = path.join(BUNDLE!, 'assets', asset[1]);
      if (!fs.existsSync(file)) return json(route, 404, { code: 'not_found' });
      return route.fulfill({ status: 200, headers: { ...HEADERS, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }, body: fs.readFileSync(file) });
    }
    if (!p.startsWith('/home/api/')) return json(route, 404, { code: 'not_found' });
    const name = `${req.method()} ${p.slice('/home/api'.length)}`;
    const body = req.postData() ? JSON.parse(req.postData()!) as Record<string, unknown> : null;
    const headers = req.headers();
    switch (name) {
      case 'GET /building':
        if (headers['x-gate-building'] !== LINK) return json(route, 404, { code: 'not_found' });
        return json(route, 200, { building: d().building, organization: d().org, kind: 'residential', lang: 'he' });
      case 'POST /pair/start': {
        gate.n += 1;
        const attempt = `att${gate.n}`.padEnd(43, 'x');
        gate.attempts.set(attempt, String(body?.phone ?? '').replace(/\D/g, '').replace(/^0/, '972'));
        return json(route, 200, { attempt, expires_in: 300, resend_in: 60 });
      }
      case 'POST /pair/verify':
        if (body?.code === CODE && gate.attempts.get(String(body?.attempt)) === KNOWN) {
          gate.paired = true;
          return json(route, 200, { device_id: 'd1', state: 'active', kind: 'browser' });
        }
        return json(route, 422, { code: 'code_invalid', attempts_left: 4 });
      case 'POST /session':
        if (!gate.paired) return json(route, 401, { code: 'credential_invalid' });
        gate.session = `s${(gate.n += 1)}`;
        return json(route, 200, { session: gate.session, expires_in: 900, device_id: 'd1' });
      default:
        break;
    }
    if (headers['x-gate-session'] !== gate.session) return json(route, 401, { code: 'session_required' });
    const seat = { state: 'on', capacity: 'chair', can: { inquiries: true, messages: true, payments: true, schedules: false } };
    switch (name) {
      case 'GET /me':
        return json(route, 200, {
          device: { id: 'd1', kind: 'browser', label: 'Android · Chrome', paired_at: '2026-12-15T09:00:00Z' },
          cards: [{ id: 'c1', name: d().name, role: gate.member ? 'committee_chair' : 'tenant', building: d().building, unit: '23', lang: 'he' }],
          consent: { asked: false, answer: 'yes' }, consent_editable: true, new_devices: 0,
          features: ['messages', 'inquiries', 'payments', 'privacy', ...(gate.member ? ['committee'] : [])],
          ...(gate.member ? { committee: seat } : {}),
        });
      case 'GET /messages':
        return json(route, 200, {
          next: null,
          messages: d().messages.map((m, i) => ({
            id: `m${i + 1}`, title: m.title, body: m.body, urgent: i === 0, author: i === 1 ? 'committee' : 'management', building: d().building,
            sent_at: `2026-12-${String(19 - i).padStart(2, '0')}T08:30:00Z`, read: i === 2, read_at: i === 2 ? '2026-12-17T09:00:00Z' : null, reminded_at: null,
          })),
        });
      case 'GET /inquiries':
        return json(route, 200, {
          inquiries: d().subjects.slice(0, 2).map((subject, i) => ({
            id: `q${i + 1}`, card_id: 'c1', to: i ? 'management' : 'committee', subject, state: i ? 'in_handling' : 'answered', ticket: i ? { number: 1182 } : null,
            created_at: '2026-12-10T08:00:00Z', updated_at: `2026-12-1${8 - i}T08:00:00Z`, unread: i === 0,
          })),
          options: [{ card_id: 'c1', unit_id: 'u1', building: d().building, unit: '23', to: ['committee', 'management'] }], photo: false, unread: 1,
        });
      case 'GET /charges':
        return json(route, 200, {
          can_report: true,
          charges: [
            { id: 'ch1', title: d().charge2, amount_minor: 120050, currency: 'ILS', due_date: '2027-01-10', period: '2027-01', state: 'unpaid', notice: 'before',
              unit: '23', building: d().building, payee: d().payee, pay_link: '', can_report: true },
            { id: 'ch2', title: d().charge, amount_minor: 25000, currency: 'ILS', due_date: '2026-12-05', period: '2026-12', state: 'paid', notice: null,
              unit: '23', building: d().building, payee: d().payee, pay_link: '', can_report: false },
          ],
        });
      case 'GET /devices':
        return json(route, 200, { devices: [{ id: 'd1', kind: 'browser', label: 'Android · Chrome', state: 'active', paired_at: '2026-12-15T09:00:00Z', last_seen_at: '2026-12-19T09:00:00Z', this: true }] });
      case 'GET /privacy':
        return json(route, 200, { requests: [], copy_ready: false });
      default:
        break;
    }
    if (!gate.member || !name.includes(' /c/')) return json(route, 404, { code: 'not_found' });
    const items = d().subjects.map((subject, i) => ({
      id: `q${i + 1}`, subject, unit: i === 3 ? '23' : String(4 + i * 3), name: d().people[i], state: i < 2 ? 'new' : 'open', own: i === 3,
      updated_at: `2026-12-${String(19 - i).padStart(2, '0')}T08:00:00Z`, revision: 1,
    }));
    if (name === 'GET /c/home') {
      return json(route, 200, { capacity: 'chair', building: d().building, can: seat.can, inquiries: { open: 7, new: 2 }, payments: { reported: 3 }, messages: { left: 2, per_day: 2 } });
    }
    const list = /^GET \/c\/inquiries(?:\/page\/(\d+))?$/.exec(name);
    if (list) {
      const n = Number(list[1] ?? 0);
      return json(route, 200, { page: n, pages: 2, open: 7, new: 2, items: items.slice(n * 5, n * 5 + 5) });
    }
    if (name === 'POST /c/message/preview') {
      return json(route, 200, { people: 41, units: 24, in_app: 18, by_whatsapp: 21, not_reached: [{ reason: 'no_channel', n: 2 }], token: `${'a'.repeat(32)}.${'b'.repeat(16)}`, left: 2, per_day: 2 });
    }
    if (name === 'GET /c/messages') return json(route, 200, { messages: [], left: 2, per_day: 2 });
    return json(route, 404, { code: 'not_found' });
  });
}

async function open(page: Page, gate: Gate): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await serve(page, gate);
  await page.goto(`${ORIGIN}/home/#${LINK}`);
}

const packs = (gate: Gate) => gate.assets.filter((a) => /^lang-/.test(a));

/** The screen speaks its language: html lang and dir, no Hebrew word of the page left, no Arabic-Indic digit, no sideways scroll, every
 * control at least 44 px tall, no CSP refusal, nothing wider than the screen; a committee screen fits the window without scrolling. Then the picture. */
async function healthy(page: Page, info: TestInfo, lang: Lang | 'he', name: string, fits = false): Promise<void> {
  await page.waitForTimeout(150); // a section's answer and its redraw
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ru' ? 'ltr' : 'rtl');
  const r = await page.evaluate(() => {
    const small: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('button, input, select, [role="button"]'))) {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0 && b.height < 44 && !el.closest('[data-small-ok]')) small.push(`${el.tagName} ${el.textContent?.trim().slice(0, 20)} ${Math.round(b.height)}`);
    }
    const d = document.documentElement;
    return { side: d.scrollWidth - window.innerWidth, wide: window.innerWidth, down: d.scrollHeight - window.innerHeight, small, csp: (window as unknown as { __csp: string[] }).__csp, text: document.body.innerText };
  });
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${info.project.name}-${lang}-${name}.png`) });
  const words = NAMES.reduce((t, n) => t.split(n).join(' '), r.text);
  if (lang !== 'he') {
    expect(words.split('\n').filter((l) => HEBREW.test(l)), `${name}: a Hebrew word left on the screen`).toEqual([]);
    expect(ARABIC_INDIC_DIGIT.test(words), `${name}: Western digits`).toBe(false);
  }
  expect(r.side, `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  // a phone widens its page to fit an element wider than the screen (and draws it all smaller), so no sideways scroll alone proves nothing there
  expect(r.wide, `${name}: nothing wider than the screen`).toBe(page.viewportSize()!.width);
  if (fits) expect(r.down, `${name}: fits the window without scrolling`).toBeLessThanOrEqual(0);
  expect(r.small, `${name}: touch targets`).toEqual([]);
  expect(r.csp, `${name}: no CSP refusal`).toEqual([]);
}

/** The note of a preliminary translation (owner decision 2026-12-20): one line in the screen's own flow (not a banner, not fixed, not in
 * the header), in the language, and never the cause of a scroll - a screen that fits the window without it fits with it. */
async function noted(page: Page, lang: Lang, where: string): Promise<void> {
  const note = page.locator('[data-role="preliminary"]');
  await expect(note, `${where}: one note`).toHaveCount(1);
  await expect(note, `${where}: the note in the language`).toContainText(NOTE[lang]);
  const r = await note.evaluate((n) => {
    const d = document.documentElement;
    const position = getComputedStyle(n).position;
    const withIt = d.scrollHeight - window.innerHeight;
    const at = n.parentNode!;
    const next = n.nextSibling;
    n.remove();
    const without = d.scrollHeight - window.innerHeight;
    at.insertBefore(n, next);
    return { position, withIt, without, banner: n.closest('header, .banner, nav, [role="status"], [role="alert"]') !== null, lines: n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight) };
  });
  expect(r.position, `${where}: a line in the flow`).toBe('static');
  expect(r.banner, `${where}: not a banner`).toBe(false);
  expect(r.lines, `${where}: a short line`).toBeLessThanOrEqual(3.1);
  expect(r.withIt <= 0 || r.without > 0, `${where}: the note makes the screen scroll (${r.withIt} px)`).toBe(true);
}

/** The pickers' marks: the list on the first screen and the buttons in settings mark Arabic and Russian, never Hebrew or English. */
async function marked(page: Page): Promise<void> {
  const select = page.locator('[data-screen="first"] select[data-action="lang"]');
  if (await select.count()) await expect(select.locator('option')).toHaveText(LABELS);
  const part = page.locator('[data-screen="settings"] [data-part="language"]');
  if (await part.count()) {
    for (const l of ['he', 'en'] as const) await expect(part.locator(`[data-action="lang-${l}"] small`), l).toHaveCount(0);
    for (const l of ['ar', 'ru'] as const) await expect(part.locator(`[data-action="lang-${l}"] small`), l).toHaveText(MARK[l]);
    // a mark stays inside its button at every size (the Russian mark holds one long word, "предварительный")
    const out = await part.locator('[data-action^="lang-"] small').evaluateAll((marks) => marks.filter((s) => {
      const b = s.closest('button')!.getBoundingClientRect();
      const r = s.getBoundingClientRect();
      return s.scrollWidth > s.clientWidth + 1 || r.left < b.left - 1 || r.right > b.right + 1;
    }).map((s) => `${s.textContent} ${s.scrollWidth}/${s.clientWidth}`));
    expect(out, 'every mark inside its button').toEqual([]);
  }
}

/** The settings' language part in view, for its picture. */
const toLanguage = (page: Page) => page.locator('[data-part="language"]').evaluate((n) => n.scrollIntoView({ block: 'center' }));

for (const lang of ['ar', 'ru'] as const) {
  const says = SAYS[lang];
  const data = DATA[lang];

  test.describe(`TENANTS-RESIDENT-LANG-AR-RU-2750 the residents' page in ${lang === 'ar' ? 'Arabic' : 'Russian'}`, () => {
    test(`${lang}: picked on the first screen (its pack loads then, once); the way in, the messages, inquiries, payments and settings speak it; kept after a reload`, async ({ page }, info) => {
      const gate = newGate(lang);
      await open(page, gate);
      const first = page.locator('[data-screen="first"]');
      await expect(first).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('html')).toHaveAttribute('lang', 'he');
      expect(packs(gate), 'no pack before the pick').toEqual([]);
      await marked(page); // the list marks Arabic and Russian before either is picked
      await expect(page.locator('[data-role="preliminary"]'), 'Hebrew: no note').toHaveCount(0);
      await first.locator('select[data-action="lang"]').selectOption(lang);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(first.locator('[data-action="send-code"]')).toHaveText(says.send);
      expect(packs(gate).map((a) => a.split('-').slice(0, 2).join('-'))).toEqual([`lang-${lang}`]);
      await marked(page);
      await expect(first.locator('[data-role="lang-now"]'), 'the closed picker shows the name; the mark is in its list').toHaveText(NAMES[lang === 'ar' ? 2 : 3]);
      await noted(page, lang, 'first screen');
      const below = await first.locator('[data-role="preliminary"]').evaluate((n) =>
        n.getBoundingClientRect().top - document.querySelector('[data-action="send-code"]')!.getBoundingClientRect().bottom);
      expect(below, 'the note is at the bottom of the first screen').toBeGreaterThanOrEqual(0);
      await healthy(page, info, lang, '1-first', true);

      await first.locator('input[autocomplete="tel"]').fill('050-123-4567');
      await first.locator('[data-action="send-code"]').click();
      const code = page.locator('[data-screen="code"]');
      await expect(code).toContainText(says.code);
      await healthy(page, info, lang, '2-code');
      await code.locator('input[autocomplete="one-time-code"]').fill(CODE);

      const home = page.locator('[data-screen="home"]');
      await expect(home.locator('[data-card="messages"]')).toContainText(says.feed, { timeout: 15_000 });
      await expect(home.locator('[data-card="messages"]')).toContainText(says.urgent);
      await expect(home.locator('[data-card="messages"]')).toContainText(data.messages[0].title);
      await healthy(page, info, lang, '3-home');

      await page.locator('nav [data-tab="inquiries"]').click();
      await expect(page.locator('[data-section="inquiries"]')).toContainText(says.inquiries);
      await expect(page.locator('[data-inquiry]')).toHaveCount(2);
      await healthy(page, info, lang, '4-inquiries');

      await page.locator('nav [data-tab="payments"]').click();
      const pay = page.locator('[data-screen="payments"]');
      await expect(pay).toContainText(says.payments);
      await expect(pay).toContainText(says.money);
      await expect(pay).toContainText(says.due);
      await healthy(page, info, lang, '5-payments');

      await page.locator('nav [data-tab="settings"]').click();
      const settings = page.locator('[data-screen="settings"]');
      await expect(settings.locator('[data-part="language"] [data-action^="lang-"]')).toHaveCount(4);
      await expect(settings.locator(`[data-action="lang-${lang}"]`)).toHaveAttribute('aria-pressed', 'true');
      await expect(settings).toContainText(says.language);
      await healthy(page, info, lang, '6-settings');
      await marked(page);
      await expect(settings.locator('[data-part="language"] [data-role="preliminary"]'), 'the note in the language part').toHaveCount(1);
      await noted(page, lang, 'settings');
      await toLanguage(page);
      await healthy(page, info, lang, '10-settings-language');

      await page.reload();
      await expect(page.locator('nav [data-tab="settings"]')).toContainText(says.settings, { timeout: 30_000 });
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      expect(packs(gate).filter((a) => !a.startsWith(`lang-${lang}-`)), 'only the picked pack').toEqual([]);
    });

    test(`${lang}: committee mode in the language - its home, the inquiries five to a screen, a message's preview; no screen scrolls`, async ({ page }, info) => {
      const gate = newGate(lang, { paired: true, member: true });
      await open(page, gate);
      await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
      await page.locator('nav [data-tab="settings"]').click();
      await page.locator(`[data-action="lang-${lang}"]`).click();
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      // five tabs on a 360 px phone: the bar fits the window in every language (the Russian labels are the longest)
      await settle(page);
      const bar = await page.locator('nav.tabs').evaluate((n) => ({ nav: n.scrollWidth - n.clientWidth, page: document.documentElement.scrollWidth - window.innerWidth }));
      expect(bar, 'the tab bar fits').toEqual({ nav: 0, page: 0 });
      await page.locator('nav [data-tab="committee"]').click();
      const c = page.locator('[data-screen="committee"]');
      await expect(c.locator('[data-action="inquiries"]')).toContainText(says.cHome, { timeout: 15_000 });
      await expect(c.locator('[data-action="charges"]')).toContainText(says.cReports);
      await expect(c.locator('[data-action="message"]')).toContainText(says.cLeft);
      await healthy(page, info, lang, '7-committee', true);

      await c.locator('[data-action="inquiries"]').click();
      const inq = page.locator('[data-screen="committee"][data-view="inq"]');
      await expect(inq.locator('[data-action="open"]')).toHaveCount(5);
      await expect(inq.locator('[data-action="open"]').nth(3)).toContainText(says.cOwn);
      await healthy(page, info, lang, '8-committee-inquiries', true);

      await page.locator('[data-action="back"]').click();
      // each screen's answer first: an answer draws the whole page again, and a press whose release lands on the new button is no click
      // (finding 1 of the change note)
      await expect(c.locator('[data-action="message"]')).toContainText(says.cLeft);
      await page.locator('[data-screen="committee"] [data-action="message"]').click();
      await expect(page.locator('[data-view="compose"]')).toContainText(says.cLeft); // the day's count: the screen's own answer
      await page.locator('[data-field="title"]').fill(data.msgTitle);
      await page.locator('[data-field="body"]').fill(data.msgBody);
      await page.locator('[data-action="preview"]').click();
      await expect(page.locator('[data-view="preview"]')).toContainText(says.reach);
      await healthy(page, info, lang, '9-committee-preview', true);
    });
  });
}

test.describe('TENANTS-RESIDENT-LANG-AR-RU-2750 a pack that cannot load; Hebrew and English load none', () => {
  test('a saved Russian whose pack cannot load reads in English until the connection is back; a pick that cannot load says so and keeps the language', async ({ page }) => {
    const gate = newGate('ru', { paired: true, packDown: new Set(['ru']) });
    await page.addInitScript(() => {
      // the device kept Russian from an earlier visit (the page's own saved record)
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('arx-resident:state.v1', JSON.stringify({ lang: 'ru' }));
      }
    });
    await open(page, gate);
    await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('html')).toHaveAttribute('lang', 'en'); // the words shown are English, and the page says so
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('nav [data-tab="settings"]')).toContainText('Settings');
    await page.locator('nav [data-tab="settings"]').click();
    await expect(page.locator('[data-action="lang-ru"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-role="preliminary"]'), 'no note while the words are English').toHaveCount(0);
    gate.packDown.clear();
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.locator('nav [data-tab="settings"]')).toContainText('Настройки');
    await expect(page.locator('[data-role="preliminary"]'), 'the note once the words are Russian').toContainText(NOTE.ru);

    gate.packDown.add('ar');
    await page.locator('nav [data-tab="settings"]').click();
    await page.locator('[data-action="lang-ar"]').click();
    await expect(page.locator('[data-role="lang-refusal"]')).toContainText(SAYS.ru.langFailed);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.locator('[data-action="lang-ru"]')).toHaveAttribute('aria-pressed', 'true');
    gate.packDown.clear();
    await page.locator('[data-action="lang-ar"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('[data-role="lang-refusal"]')).toHaveCount(0);
    await expect(page.locator('[data-role="preliminary"]')).toContainText(NOTE.ar);
  });

  test('Hebrew and English never request a pack, and carry no note; their list still marks Arabic and Russian', async ({ page }, info) => {
    const gate = newGate('ru', { paired: true });
    await open(page, gate);
    await expect(page.locator('[data-screen="home"]')).toBeVisible({ timeout: 30_000 });
    await page.locator('nav [data-tab="settings"]').click();
    await healthy(page, info, 'he', '0-settings');
    await marked(page);
    await expect(page.locator('[data-role="preliminary"]'), 'Hebrew: no note').toHaveCount(0);
    await toLanguage(page);
    await healthy(page, info, 'he', '0-settings-language');
    await page.locator('[data-action="lang-en"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await marked(page);
    await expect(page.locator('[data-role="preliminary"]'), 'English: no note').toHaveCount(0);
    await page.locator('[data-action="lang-he"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'he');
    expect(packs(gate)).toEqual([]);
  });
});
