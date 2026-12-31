import { expect, test, type Page } from '@playwright/test';
import type { WaCandidate, WaNotifyView } from '../src/api/notify-whatsapp';
import { deliveryReasonText } from '../src/api/notifications';
import { waLogic } from '../src/components/notify-whatsapp-logic';
import { mount, openForms, type Sent } from './helpers/form-page';
import { settle } from './helpers/settle';

// WHATSAPP-WHO-GETS-2870: who receives alerts in WhatsApp, chosen by name. The real section on a mocked page; the names are invented.
//   npx playwright test -c playwright.unit.config.ts tests/unit-whatsapp-who-gets-2870.spec.ts --workers=1
const person = (id: string, name: string, number: WaCandidate['number'] = 'confirmed', on_shift = false, role = 'אחזקה'): WaCandidate => ({ id, name, roles: [role], number, on_shift });
const PEOPLE = [
  person('1', 'מאיה ברק'), person('2', 'יונתן שלו', 'confirmed', true, 'ביטחון'), person('3', 'נועה פרידמן', 'confirmed', true, 'קבלה'), person('4', 'סאמי חדאד'), person('5', 'דנה אלון'),
  person('6', 'רותם כהן־לוי', 'waiting'), person('7', 'תמר אשכנזי', 'none'), person('8', 'Alexandra Konstantinopolskaya-Whitfield', 'waiting', true, 'ניהול המתחם והשטחים הציבוריים'),
];
const view = (over: Partial<WaNotifyView> = {}): WaNotifyView => ({
  enabled: true, per_user_hour: 4, dedupe_min: 30, budget_pct: 50, budget_critical_pct: 80, detail: 'type_place', detail_levels: ['generic', 'type_place'], normalized: [], warnings: [], revision: 3,
  ranges: { per_user_hour: [1, 30], dedupe_min: [5, 1440], budget_pct: [10, 90], budget_critical_pct: [10, 90] }, account: { mapped: true, label: 'וואטסאפ ····0191', state: 'connected' },
  reachable_users: 5, people: null, candidates: PEOPLE, accounts_href: '#/system/messaging-accounts', test: { own_number: true, masked: '····0191' }, ...over,
});
const PHONE = { width: 390, height: 844 };
const WIDE = { width: 1440, height: 900 };
const SMALL = { width: 320, height: 568 };

/** A server that holds one view; `clash`: somebody else changed the same before the first save. */
async function open(page: Page, size: { width: number; height: number }, start: Partial<WaNotifyView> = {}, o: { lang?: 'he' | 'en'; dark?: boolean; clash?: Partial<WaNotifyView>; fails?: boolean } = {}) {
  let v = view(start);
  let clash = o.clash;
  const puts: Record<string, unknown>[] = [];
  await page.setViewportSize(size);
  if (o.dark) await page.addInitScript(() => localStorage.setItem('sw.ui.scheme', 'dark')); // the choice of this browser, as the settings write it
  await openForms(page, ["import '../components/notify-whatsapp-section';", "import { applyMediaGlass } from '../styles/media-glass'; window.__glass = applyMediaGlass;"], (s: Sent) => {
    if (s.path === 'me/prefs') return { body: { prefs: o.lang === 'en' ? { 'ui.lang': 'en' } : {}, stored: [], updated_at: null } };
    if (s.path !== 'notify/whatsapp') return undefined;
    if (s.method === 'PUT') {
      puts.push(s.body!);
      if (o.fails) return { status: 500, body: { code: 'internal', user_message: 'השמירה נכשלה', retryable: true, correlation_id: 'c', details: {} } };
      if (clash) {
        v = { ...v, ...clash, revision: v.revision + 1 };
        clash = undefined;
        return { status: 409, body: { code: 'changed_meanwhile', user_message: 'מישהו אחר שינה את זה בינתיים. הנתונים נטענו מחדש, בדקו ושמרו שוב.', retryable: false, correlation_id: 'c', details: {} } };
      }
      const { people_was: _was, revision: _rev, ...patch } = s.body as Record<string, unknown>;
      v = { ...v, ...patch, revision: v.revision + 1 };
    }
    return { body: v };
  }, ['notify.manage', 'system.configure']);
  if (o.lang === 'en') await page.evaluate(() => Object.assign(document.documentElement, { lang: 'en', dir: 'ltr' })); // the words of the language are fetched, and what is on the page is drawn again
  await mount(page, 'notify-whatsapp-section', {});
  await page.locator('notify-whatsapp-section').evaluate((e) => (window as unknown as { __glass: (h: Element) => Promise<unknown> }).__glass(e).then(() => undefined)); // as the settings screen gives it
  await expect(page.locator('[data-wa-section]')).toHaveAttribute('data-wa-phase', 'ready');
  return { puts };
}
const line = (page: Page) => page.locator('[data-who-line]');
const box = (page: Page, id: string) => page.locator(`[data-who="${id}"]`);
const sum = (page: Page) => page.locator('[data-who-sum]');
const wider = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const shot = async (page: Page, name: string) => { if (process.env.SW_SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.SW_SHOTS}/19-${name}.png` }); } };

test('the rules: who receives, who stops, and the words of it', () => {
  const v = view();
  expect(waLogic.receivers(v).map((p) => p.id)).toEqual(['1', '2', '3', '4', '5']);
  expect(waLogic.receivers(view({ people: ['1', '6'] })).map((p) => p.id)).toEqual(['1']); // chosen, and never confirmed
  expect(waLogic.stopping(view({ people: ['1', '2'] }), new Set(['1'])).map((p) => p.id)).toEqual(['2']); // whoever did not receive before does not stop
  const text = (...ids: string[]) => waLogic.stopText(PEOPLE.filter((p) => ids.includes(p.id)));
  expect(text()).toBe('');
  expect(text('1')).toBe('אדם אחד יפסיק לקבל בוואטסאפ. באפליקציה ובמייל לא משתנה דבר.');
  expect(text('2')).toBe('אדם אחד יפסיק לקבל בוואטסאפ, והוא במשמרת בשבוע הקרוב. באפליקציה ובמייל לא משתנה דבר.');
  expect(text('1', '2')).toBe('שני אנשים יפסיקו לקבל בוואטסאפ, אחד מהם במשמרת בשבוע הקרוב. באפליקציה ובמייל לא משתנה דבר.');
  expect(text('1', '2', '3')).toBe('3 אנשים יפסיקו לקבל בוואטסאפ, 2 מהם במשמרת בשבוע הקרוב. באפליקציה ובמייל לא משתנה דבר.');
  expect(deliveryReasonText('not_chosen', 'whatsapp')).toBe('לא נבחר לקבל בוואטסאפ');
  const mine = { channel_enabled: true, has_number: true, masked: '····0191', source: 'directory', opted_in: true, number_changed: false, directory_declined: false, consent: 'granted', confirm: 'a', stored_opt_in: true } as const;
  expect([waLogic.mineState(mine), waLogic.mineState({ ...mine, chosen: true }), waLogic.mineState({ ...mine, chosen: false })]).toEqual(['on', 'on', 'not_chosen']);
});

for (const [name, size] of [['desktop', WIDE], ['tablet on its side', { width: 1024, height: 768 }], ['tablet', { width: 768, height: 1024 }], ['phone', PHONE], ['small phone', SMALL]] as const)
  test(`${name}: the first choice starts with everybody who receives today, and says who stops`, async ({ page }) => {
    const { puts } = await open(page, size);
    await expect(line(page)).toHaveText('5 אנשים אישרו את המספר שלהם');
    await expect(page.locator('[data-who-edit]')).toHaveCount(0);
    await page.locator('notify-whatsapp-who').scrollIntoViewIfNeeded();
    await shot(page, `1-everybody-${size.width}`);
    await page.locator('[data-who-mode="some"]').click();
    await expect(page.locator('[data-who-count]')).toHaveText('נבחרו 5 מתוך 8');
    await expect(sum(page)).toHaveCount(0);
    expect(puts, 'opening the window saves nothing').toEqual([]);
    for (const id of ['1', '3']) await box(page, id).click();
    await expect(sum(page)).toHaveText('שני אנשים יפסיקו לקבל בוואטסאפ, אחד מהם במשמרת בשבוע הקרוב. באפליקציה ובמייל לא משתנה דבר.');
    await expect(sum(page), 'seen without scrolling').toBeInViewport({ ratio: 1 });
    expect(await sum(page).evaluate((e) => getComputedStyle(e).backgroundColor), 'no name shows through it').toMatch(/^rgb\(/);
    expect(await wider(page)).toBeLessThanOrEqual(0);
    await shot(page, `2-window-${size.width}`);
    await page.locator('[data-who-save]').click();
    await expect(line(page)).toHaveText('יקבלו: יונתן שלו, סאמי חדאד, דנה אלון');
    expect(puts).toEqual([{ people: ['2', '4', '5'], people_was: null, revision: 3 }]);
    await expect(page.locator('sw-dialog[open]')).toHaveCount(0);
    await page.locator('notify-whatsapp-who').scrollIntoViewIfNeeded();
    await shot(page, `3-saved-${size.width}`);
  });

for (const [name, size] of [['desktop', WIDE], ['small phone', SMALL]] as const)
  test(`${name}, dark: the window and its warning are dark, and no name shows through`, async ({ page }) => {
    await open(page, size, {}, { dark: true });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.evaluate(() => { document.body.style.background = 'var(--sw-bg)'; });
    await page.locator('[data-who-mode="some"]').click();
    for (const id of ['1', '3']) await box(page, id).click();
    await expect(sum(page)).toBeInViewport({ ratio: 1 });
    const [r, g, b] = (await sum(page).evaluate((e) => getComputedStyle(e).backgroundColor)).match(/^rgb\((\d+), (\d+), (\d+)\)$/)!.slice(1).map(Number);
    expect(Math.max(r, g, b), 'a dark surface').toBeLessThan(110);
    const name = (await page.locator('.who b').first().evaluate((e) => getComputedStyle(e).color)).match(/\d+/g)!.slice(0, 3).map(Number);
    expect(Math.min(...name), 'a light name on the dark window').toBeGreaterThan(180);
    expect(await wider(page)).toBeLessThanOrEqual(0);
    await shot(page, `5-dark-${size.width}`);
  });

test('small phone: a long name takes a second line and is whole', async ({ page }) => {
  await open(page, SMALL, { candidates: [person('1', 'אלכסנדרה קונסטנטינובה'), person('2', 'יונתן שלו', 'confirmed', true)] });
  await page.locator('[data-who-mode="some"]').click();
  const name = page.locator('.who b').first();
  await expect(name).toHaveText('אלכסנדרה קונסטנטינובה');
  await settle(page);
  expect(await name.evaluate((e) => [e.scrollHeight <= e.clientHeight + 1, e.scrollWidth <= e.clientWidth + 1])).toEqual([true, true]);
  expect(await wider(page)).toBeLessThanOrEqual(0);
  await shot(page, '6-long-name-320');
});

test('a phone turns pages, and what was marked on one page stays', async ({ page }) => {
  const { puts } = await open(page, PHONE);
  await page.locator('[data-who-mode="some"]').click();
  await expect(page.locator('[data-who]')).toHaveCount(6);
  await box(page, '1').click();
  await page.locator('sw-pager button').last().click();
  await expect(page.locator('[data-who]')).toHaveCount(2);
  await box(page, '8').click();
  await page.locator('[data-who-search] input, sw-field[data-who-search] input').first().fill('מאיה');
  await expect(page.locator('[data-who]')).toHaveCount(1);
  await expect(page.locator('[data-who-count]')).toHaveText('נבחרו 5 מתוך 8');
  await page.locator('[data-who-save]').click();
  await expect.poll(() => puts.length).toBe(1);
  expect((puts[0].people as string[]).sort()).toEqual(['2', '3', '4', '5', '8']);
});

test('a choice that nobody of it receives is said, and an empty one is not saved', async ({ page }) => {
  await open(page, PHONE, { people: ['1'] });
  await page.locator('[data-who-edit]').click();
  await box(page, '6').click();
  await box(page, '1').click();
  await expect(sum(page)).toHaveAttribute('data-who-sum', 'nobody');
  await shot(page, '4-nobody-390');
  await expect(page.locator('[data-who-save]')).not.toHaveAttribute('disabled', /.*/);
  await box(page, '6').click();
  await expect(page.locator('[data-who-count]')).toHaveText('נבחרו 0 מתוך 8');
  await expect(page.locator('[data-who-save]')).toHaveAttribute('disabled', /.*/);
});

test('a window that is closed changes nothing; everybody again is one press', async ({ page }) => {
  const { puts } = await open(page, WIDE);
  await page.locator('[data-who-mode="some"]').click();
  await box(page, '1').click();
  await page.locator('[data-who-cancel]').click();
  await expect(line(page)).toHaveText('5 אנשים אישרו את המספר שלהם');
  expect(puts).toEqual([]);
  await page.locator('[data-who-mode="some"]').click();
  await expect(page.locator('[data-who-count]')).toHaveText('נבחרו 5 מתוך 8');
  await box(page, '1').click();
  await page.locator('[data-who-save]').click();
  await expect(page.locator('[data-who-edit]')).toBeVisible();
  await page.locator('[data-who-mode="all"]').click();
  await expect(page.locator('[data-who-edit]')).toHaveCount(0);
  expect(puts[1]).toMatchObject({ people: null, people_was: ['2', '3', '4', '5'] });
});

test('two managers: a clash is said in the window, which shows what is stored now', async ({ page }) => {
  await open(page, WIDE, { people: ['1', '2'] }, { clash: { people: ['4'] } });
  await page.locator('[data-who-edit]').click();
  await box(page, '1').click();
  await page.locator('[data-who-save]').click();
  await expect(page.locator('sw-dialog [data-who-error]')).toContainText('מישהו אחר שינה את זה בינתיים');
  await expect(page.locator('[data-who-count]')).toHaveText('נבחרו 1 מתוך 8');
});

test('a save that fails keeps the window and what was marked in it', async ({ page }) => {
  await open(page, PHONE, {}, { fails: true });
  await page.locator('[data-who-mode="some"]').click();
  await box(page, '1').click();
  await page.locator('[data-who-save]').click();
  await expect(page.locator('sw-dialog [data-who-error]')).toHaveText('השמירה נכשלה');
  await expect(page.locator('[data-who-count]')).toHaveText('נבחרו 4 מתוך 8');
});

test('English on the smallest phone', async ({ page }) => {
  await open(page, SMALL, {}, { lang: 'en' });
  await expect(line(page)).toHaveText('5 people confirmed their number');
  await page.locator('[data-who-mode="some"]').click();
  await box(page, '2').click();
  await expect(sum(page)).toHaveText('One person will stop receiving in WhatsApp, and works a shift in the coming week. Nothing changes in the app and by email.');
  expect(await wider(page)).toBeLessThanOrEqual(0);
  await shot(page, '5-window-en-320');
});
