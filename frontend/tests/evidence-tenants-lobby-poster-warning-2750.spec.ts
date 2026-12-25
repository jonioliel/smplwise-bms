import { test, expect, type Page, type Route, type TestInfo } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installGeneratorMock } from './generator-mocks';
import { gotoApp } from './helpers/app-ready';
import { named } from './helpers/unit-types';

// TENANTS-LOBBY-POSTER-WARNING-2750: the link dialog's warning about old lobby posters stays until a manager marks the posters replaced
// (the review of TENANTS-LOBBY-QR-2750, L1-3, owner answer 2a), every project (desktop 1440x900, tablet 1024x768, phone 390x844),
// against a mocked API: the warning and its "mark replaced" key; a new poster (print view or PDF) keeps the warning; the key asks first
// and sends the poster code the screen shows; the answer clears the warning; a refused mark says why and keeps it; right after a
// replacement (the dialog's fullest state) nothing scrolls and no key is cut; the English texts. Invented data only.
// Pictures: docs/design/evidence/TENANTS-LOBBY-POSTER-WARNING-2750/.

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../docs/design/evidence/TENANTS-LOBBY-POSTER-WARNING-2750');
// UNIT-TYPES-2780: every unit of an answer carries its type and its name, as the server sends them
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(named(body)) });
const LINK = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const LINK2 = 'ZyXwVuTsRqPoNmLkJiHgFeDcBa987654';
const SITE = 'https://res.example.test';
const NAME = 'מגדל הים';
const HE_STALE = 'הקישור הוחלף. כרזות עם קוד קודם כבר לא פותחות דבר.';
const EN_STALE = 'The link was replaced. Posters with an earlier code open nothing.';

interface Opts { stale?: boolean; markRefused?: boolean; en?: boolean }
interface Calls { posters: number; pdfs: number; replaces: number; marks: unknown[]; linkReads: number }

const unit = (id: string, floor: string, label: string, cards: number) =>
  ({ id, floor_id: floor, label, kind: 'apartment', entrance: '', sort_order: 0, cards, state: cards ? 'occupied' : 'empty', revision: 1 });
const FLOORS = [2, 1].map((lv) => ({ id: `f${lv}`, name: `קומה ${lv}`, level: lv, units: [unit(`u${lv}-1`, `f${lv}`, String(lv * 2 - 1), 1)] }));

const texts = (code: string) => ({
  he: { title: 'הצטרפו לדף הדיירים של הבניין', lead: 'סורקים את הקוד בטלפון.', how: 'איך מצטרפים', steps: ['אחד', 'שתיים', 'שלוש'],
    note: 'אף אחד מההנהלה לא יבקש מכם את הקוד החד־פעמי.', foot: `קוד הכרזה ${code} · 20.12.2026`, privacy: 'הודעת פרטיות:' },
  en: { title: "Join the building's residents' page", lead: 'Scan the code with your phone.', how: 'How to join', steps: ['One', 'Two', 'Three'],
    note: 'Nobody from the management will ask you for the one-time code.', foot: `Poster code ${code} · 20.12.2026`, privacy: 'Privacy notice:' },
});

function linkView(value: string, poster: { code: string; stale: boolean; last_made_at: string | null }) {
  return {
    building_id: 'b1', building: { id: 'b1', name: NAME }, url: `${SITE}/home/d#${value}`, address_ready: true, gate_on: true, page_ready: true,
    can_replace: true, privacy_notice_url: '', counts: { cards: 14, paired: 5, sent_not_paired: 3, not_sent: 6 },
    release: { available: true, version_code: 3, version_name: '1.0.2', size: 15 * 1024 * 1024, sha256: '3f'.repeat(32), problem: null },
    poster: { code: poster.code, since: '2026-12-01T08:00:00Z', last_made_at: poster.last_made_at, stale: poster.stale },
  };
}

async function install(page: Page, o: Opts = {}): Promise<Calls> {
  await installGeneratorMock(page, { perms: ['tenants.view', 'tenants.manage', 'notices.view'], count: 0,
    modules: { tickets: false, notices: true, tenants: true, tenants_kind: 'residential' } as unknown as { tickets: boolean } });
  if (o.en) {
    await page.addInitScript(() => localStorage.setItem('sw.ui.lang', 'en'));
    await page.route('**/api/v1/me/prefs', (route) => json(route, { prefs: { 'ui.lang': 'en' }, stored: [], updated_at: null }));
  }
  const calls: Calls = { posters: 0, pdfs: 0, replaces: 0, marks: [], linkReads: 0 };
  let value = o.stale ? LINK2 : LINK;
  let code = o.stale ? 'PRD-NEW' : 'KMR-TWX';
  let lastMade: string | null = '2026-12-18T09:00:00Z';
  let stale = o.stale ?? false;
  const view = () => linkView(value, { code, stale, last_made_at: lastMade });
  await page.route('**/api/v1/tenants/**', async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname.replace(/^.*\/api\/v1\//, '');
    const m = req.method();
    if (p === 'tenants/summary') {
      return json(route, { kind: 'residential', can: { view: true, manage: true, structure: true, phones: true, file: false, file_export: false, reveal: false, messages_send: false,
        messages_urgent: false, receipts: false, inbox: false, inbox_committee: false, payments_view: false, payments_manage: false, committee: false, configure: true },
        buildings: [{ id: 'b1', name: NAME, site_id: 's1', site_name: 'האתר', kind: 'residential', floors: 2, units: 2, cards: 2, committee: false, can_manage: true, sees_phones: true }] });
    }
    if (p === 'tenants/buildings/b1/structure') return json(route, { building_id: 'b1', revision: 'r1', floors: FLOORS });
    if (p === 'tenants/buildings/b1/residents') {
      return json(route, { building_id: 'b1', limits: { phones_per_unit: 4, devices_per_phone: 2 }, sees_phones: true, can_manage: true, committee: false,
        counts: { units: 2, cards: 2, app: 1, wa: 1, none: 0, link_sent: 0, former: 0 }, floors: FLOORS.map((f) => ({ id: f.id, cards: f.units.reduce((n, u) => n + u.cards, 0) })),
        units: FLOORS.flatMap((f) => f.units).map((u) => ({ id: u.id, reach: 'wa', cards: u.cards, phones: u.cards, former: 0 })) });
    }
    if (/^tenants\/units\/[^/]+\/cards$/.test(p)) return json(route, { unit: FLOORS[0].units[0], cards: [] });
    if (p === 'tenants/buildings/b1/link' && m === 'GET') {
      calls.linkReads += 1;
      return json(route, view());
    }
    if (p === 'tenants/buildings/b1/link/replace' && m === 'POST') {
      calls.replaces += 1;
      value = LINK2;
      code = 'PRD-NEW';
      stale = true;
      return json(route, view());
    }
    if (p === 'tenants/buildings/b1/link/poster' && m === 'GET') {
      calls.posters += 1;
      lastMade = '2026-12-20T10:00:00Z'; // a poster made: the warning stays (the server's rule)
      return json(route, { building: { id: 'b1', name: NAME }, url: `${SITE}/home/d#${value}`, site: 'res.example.test', code, since: '2026-12-01T08:00:00Z',
        made_at: lastMade, day: '20.12.2026', privacy_notice_url: '', ...texts(code) });
    }
    if (p === 'tenants/buildings/b1/link/poster.pdf' && m === 'GET') {
      calls.pdfs += 1;
      lastMade = '2026-12-20T10:00:00Z';
      return route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'Content-Disposition': `attachment; filename="lobby-poster-${code}.pdf"` },
        body: Buffer.from('%PDF-1.7\n% a fake poster\n') });
    }
    if (p === 'tenants/buildings/b1/link/posters-replaced' && m === 'POST') {
      const body = req.postDataJSON() as { code?: string };
      calls.marks.push(body);
      if (o.markRefused || body.code !== code) {
        if (o.markRefused) { value = LINK; code = 'KMR-TWO'; } // another manager replaced the link meanwhile: the live code moved on
        return json(route, { code: 'tenants_poster_code_changed', user_message: 'קוד הכרזה השתנה בינתיים, והחלון מציג עכשיו את הקוד החדש. בדקו שהכרזות נושאות אותו לפני הסימון.' }, 409);
      }
      stale = false;
      return json(route, view().poster);
    }
    return json(route, { code: 'not_found', user_message: 'לא נמצא' }, 404);
  });
  return calls;
}

const scr = (page: Page) => page.locator('sw-app tenants-residents');
const key = (page: Page) => scr(page).locator('tenants-invite-key');
const dialog = (page: Page) => key(page).locator('[data-invite-dialog]');
const confirmBox = (page: Page) => page.locator('sw-confirm-dialog');

async function open(page: Page, o: Opts = {}) {
  const calls = await install(page, o);
  await gotoApp(page, '/?design=a&skin=classic&scheme=light#/tenants/residents');
  await expect(scr(page)).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => { (window as unknown as { print: () => void }).print = () => undefined; });
  await key(page).locator('[data-invite-open]').click();
  await expect(dialog(page).locator('[data-invite-url]')).toBeVisible();
  return calls;
}

/** The dialog fits the screen: nothing in it, nor the page, scrolls, and no key of the link tab (the mark key too) is cut at its sides. */
async function dialogFits(page: Page) {
  const r = await key(page).evaluate((host) => {
    const dlg = host.shadowRoot!.querySelector('sw-dialog')!;
    const panel = dlg.shadowRoot!.querySelector('.body') as HTMLElement | null;
    const box = (panel ?? dlg).getBoundingClientRect();
    const cut = ['[data-invite-copy]', '[data-invite-replace]', '[data-poster-print]', '[data-poster-pdf]', '[data-poster-replaced]', '[data-invite-url]']
      .filter((sel) => { const e = host.shadowRoot!.querySelector(sel); if (!e) return false; const b = e.getBoundingClientRect(); return b.left < box.left - 1 || b.right > box.right + 1; });
    return { body: panel ? panel.scrollHeight - panel.clientHeight : 0, docW: document.documentElement.scrollWidth - innerWidth, cut };
  });
  expect(r.body, 'the dialog does not scroll').toBeLessThanOrEqual(1);
  expect(r.docW, 'no sideways scroll').toBeLessThanOrEqual(1);
  expect(r.cut, 'no key or address cut at the sides').toEqual([]);
}

async function shot(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: path.join(OUT, `${name}-${info.project.name}.png`) });
}

test.describe('TENANTS-LOBBY-POSTER-WARNING-2750 the old-poster warning stays until the posters are marked replaced', () => {
  test('the warning and its "mark replaced" key; nothing scrolls', async ({ page }, info) => {
    await open(page, { stale: true });
    const d = dialog(page);
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'stale');
    await expect(d.locator('[data-poster-stale]')).toHaveText(HE_STALE);
    await expect(d.locator('[data-poster-replaced]')).toBeVisible();
    await expect(d.locator('[data-poster-replaced]')).toContainText('סימון שהוחלפו');
    await dialogFits(page);
    await shot(page, info, 'stale');
  });

  test('a new poster - the print view and the PDF - keeps the warning', async ({ page }) => {
    const calls = await open(page, { stale: true });
    const d = dialog(page);
    await d.locator('[data-poster-print]').click();
    await expect(page.locator('body > [data-lobby-poster] [data-poster-foot]')).toContainText('PRD-NEW');
    expect(calls.posters).toBe(1);
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'stale');
    const wait = page.waitForEvent('download');
    await d.locator('[data-poster-pdf]').click();
    await wait;
    expect(calls.pdfs).toBe(1);
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'stale');
    await expect(d.locator('[data-poster-replaced]')).toBeVisible();
    expect(calls.marks).toEqual([]);
  });

  test('the key asks first, sends the code on the screen, and the warning goes', async ({ page }, info) => {
    const calls = await open(page, { stale: true });
    const d = dialog(page);
    await d.locator('[data-poster-replaced]').click();
    await expect(confirmBox(page).locator('[data-confirm-text]')).toContainText('PRD-NEW');
    await expect(confirmBox(page).locator('[data-confirm-text]')).toContainText('יירשם ביומן');
    await confirmBox(page).locator('[data-confirm-cancel]').click();
    expect(calls.marks).toEqual([]); // cancelled: nothing sent
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'stale');
    await d.locator('[data-poster-replaced]').click();
    await confirmBox(page).locator('[data-confirm-ok]').click();
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'current');
    expect(calls.marks).toEqual([{ code: 'PRD-NEW' }]);
    await expect(d.locator('[data-poster-stale]')).toHaveCount(0);
    await expect(d.locator('[data-poster-replaced]')).toHaveCount(0);
    // review P-5: the key is gone with the warning - the focus moves to "print the poster", not to the page
    await expect.poll(() => key(page).evaluate((h) => h.shadowRoot!.activeElement?.hasAttribute('data-poster-print') ?? false),
      { message: 'the focus is on the print key' }).toBe(true);
    await dialogFits(page);
    await shot(page, info, 'marked');
  });

  test('a refused mark says why, reads the live code again and keeps the warning', async ({ page }) => {
    const calls = await open(page, { stale: true, markRefused: true });
    const d = dialog(page);
    const reads = calls.linkReads;
    await d.locator('[data-poster-replaced]').click();
    await confirmBox(page).locator('[data-confirm-ok]').click();
    await expect(d.locator('[data-invite-error]')).toContainText('קוד הכרזה השתנה');
    // review P-5: the 409 means the live code moved on - the dialog reads the link again and shows the new code to check against
    await expect.poll(() => calls.linkReads, { message: 'the link is read again after the 409' }).toBeGreaterThan(reads);
    await expect(d.locator('[data-poster-code]')).toHaveText('KMR-TWO');
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'stale');
    await expect(d.locator('[data-invite-error]')).toContainText('קוד הכרזה השתנה'); // the reason stays beside the new code
  });

  test('right after a replacement (the fullest dialog): the warning, the key and the note fit', async ({ page }, info) => {
    const calls = await open(page);
    const d = dialog(page);
    await expect(d.locator('[data-poster]')).toHaveAttribute('data-poster-state', 'current');
    await d.locator('[data-invite-replace]').click();
    await confirmBox(page).locator('[data-confirm-ok]').click();
    await expect(d.locator('[data-poster-code]')).toHaveText('PRD-NEW');
    expect(calls.replaces).toBe(1); // counted once the answer is on the screen: right after the press the request may still be on its way
    await expect(d.locator('[data-poster-stale]')).toBeVisible();
    await expect(d.locator('[data-poster-replaced]')).toBeVisible();
    await expect(d.locator('[data-invite-done]')).toBeVisible();
    await dialogFits(page);
    await shot(page, info, 'replaced');
  });

  test('English', async ({ page }, info) => {
    await open(page, { stale: true, en: true });
    const d = dialog(page);
    await expect(d.locator('[data-poster-stale]')).toHaveText(EN_STALE);
    await expect(d.locator('[data-poster-replaced]')).toContainText('Mark replaced');
    await dialogFits(page);
    await shot(page, info, 'stale-en');
  });
});
