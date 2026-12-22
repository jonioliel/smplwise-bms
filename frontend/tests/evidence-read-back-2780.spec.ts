import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installMfaMock, openPolicyTab } from './mfa-screens-mocks';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { settle } from './helpers/settle';

// SCREEN-FIXES-2780 evidence, on the REAL build against a mocked backend: a switch or a save whose second read is not answered says "sent,
// but the state is not confirmed" with a key that reads again - in Hebrew and English, on a computer, a tablet and a phone; the row stays
// inside its card, nothing scrolls sideways, and its key is large enough to touch. The behaviour of every screen that uses the row is in
// tests/unit-read-back-2780.spec.ts. Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-read-back-2780.spec.ts --workers=1
// Screenshots: test-results/read-back-2780/, or docs/design/evidence/SCREEN-FIXES-2780/ with SW_WRITE_EVIDENCE=1.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SW_WRITE_EVIDENCE === '1' ? path.resolve(HERE, '../../docs/design/evidence/SCREEN-FIXES-2780') : path.resolve(HERE, '../test-results/read-back-2780');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
type Lang = 'he' | 'en';
const HEADING = { he: 'הפעולה נשלחה, אבל המצב לא אומת', en: 'Sent, but the state is not confirmed' };
const UNREAD = { he: 'אין חיבור לשרת. הנתונים לא נטענו מחדש, ולכן ייתכן שמוצג כאן המצב שלפני הפעולה.',
  en: 'No connection to the server. The data did not load again, so this may still show the state from before.' };
const AGAIN = { he: 'נסה שוב', en: 'Try again' };

async function english(page: Page, lang: Lang) {
  if (lang !== 'en') return;
  await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
  await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
}

/** The row as drawn: its words, inside its container, its key's height; the page keeps its width. */
async function check(page: Page, row: Locator, lang: Lang, name: string, project: string) {
  await expect(row.locator('h4')).toHaveText(HEADING[lang]);
  await expect(row.locator('p')).toHaveText(UNREAD[lang]);
  await expect(row.locator('sw-button')).toHaveText(AGAIN[lang]);
  await row.scrollIntoViewIfNeeded();
  await settle(page);
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${lang}-${project}.png`) });
  const box = await row.evaluate((el) => {
    const outer = el.parentElement ?? (el.getRootNode() as ShadowRoot).host;
    const [r, o] = [el.getBoundingClientRect(), outer.getBoundingClientRect()];
    const key = el.shadowRoot!.querySelector('sw-button')!.shadowRoot!.querySelector('button')!.getBoundingClientRect();
    const text = el.shadowRoot!.querySelector('.text')!.getBoundingClientRect();
    return { out: Math.max(o.left - r.left, r.right - o.right), cut: el.scrollWidth - el.clientWidth, key: Math.round(key.height), text: Math.round(text.width) };
  });
  expect(box.out, 'the row stays inside its card').toBeLessThanOrEqual(1);
  expect(box.cut, 'nothing of the row is cut').toBeLessThanOrEqual(0);
  expect(box.key, 'the key is large enough').toBeGreaterThanOrEqual(project === 'mobile' ? 40 : 28);
  expect(box.text, 'the words keep a readable column').toBeGreaterThanOrEqual(140);
  await expectNoSidewaysScroll(page);
}

for (const lang of ['he', 'en'] as const) {
  test(`${lang}: Arx users turned on, the tab could not read its data again`, async ({ page }, info) => {
    await installMfaMock(page);
    await english(page, lang);
    let on = false;
    let down = false;
    await page.route('**/api/v1/identity/local-users', (r) => (down ? r.abort('internetdisconnected')
      : json(r, { enabled: on, can_manage: true, can_switch: true, channel: 'local', users: [], public_url: null })));
    await page.route('**/api/v1/settings', (r) => {
      if (r.request().method() !== 'PATCH') return r.fallback();
      on = true;
      down = true;
      return json(r, { settings: {} });
    });
    await page.goto('/?design=a#/system/access?tab=local');
    const tab = page.locator('sw-app system-access system-local-users');
    await tab.locator('[data-local-switch="on"]').click();
    await tab.locator('[data-local-switch-confirm]').click();
    const row = tab.locator('[data-unverified]');
    await check(page, row, lang, 'local-users', info.project.name);
    await expect(tab.locator('[data-local-off]'), 'the state of before is still on the screen').toBeVisible();
    await expect(tab.locator('[data-local-switched]')).toHaveCount(0);
    down = false;
    await row.locator('sw-button').click();
    await expect(tab.locator('[data-local-switched]')).toBeVisible();
    await expect(row).toHaveCount(0);
    await expect(tab.locator('[data-local-off]')).toHaveCount(0);
  });

  test(`${lang}: the second factor policy saved, its values could not be read again`, async ({ page }, info) => {
    await installMfaMock(page);
    await english(page, lang);
    let down = false;
    await page.route('**/api/v1/security/factor-policy**', (r) => (down ? r.abort('internetdisconnected') : r.fallback()));
    const tab = await openPolicyTab(page);
    await tab.locator('sw-toggle[data-fp-passkey]').click();
    down = true;
    await tab.locator('[data-fp-save]').click();
    const row = tab.locator('[data-unverified]');
    await check(page, row, lang, 'factor-policy', info.project.name);
    await expect(tab.locator('[data-fp-message]')).toHaveCount(0);
    down = false;
    await row.locator('sw-button').click();
    await expect(tab.locator('[data-fp-message]')).toBeVisible();
    await expect(row).toHaveCount(0);
  });
}

// the plan editor says it in its own bar (the row has no room there): the demo floor, whose reload fails after the choice was saved
test('the plan editor: "the map now shows" only when the map was read again; the result stays to press again', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the behaviour does not depend on the size');
  await page.route('**/api/v1/plan-versions/pv-1', (r) => json(r, { id: 'pv-1' }));
  await page.goto('/?design=a#/explore/floors/f0/edit');
  const ed = page.locator('explore-plan-editor');
  await expect(ed.locator('.mapwrap')).toBeVisible({ timeout: 30_000 });
  const use = (fails: boolean) => ed.evaluate(async (n, down) => {
    const e = n as unknown as { bundle: Record<string, unknown>; busy: boolean; error: string; stylized: unknown; info: string; saveFirst: () => Promise<boolean>; load: () => Promise<void>;
      useRender: (m: string) => Promise<void> };
    e.bundle = { ...e.bundle, planVersionId: 'pv-1' };
    e.busy = false;
    e.stylized ??= { url: '' };
    e.saveFirst = async () => true;
    e.load = async () => { e.error = down ? 'אין חיבור לשרת.' : ''; };
    await e.useRender('stylized');
    return { error: e.error, info: e.info, result: !!e.stylized };
  }, fails);
  expect(await use(true)).toEqual({ error: 'אין חיבור לשרת. הבחירה נשמרה, אבל המפה לא נטענה מחדש. אפשר ללחוץ שוב.', info: '', result: true });
  expect(await use(false)).toEqual({ error: '', info: 'המפה מציגה עכשיו את שפת Arx', result: false });
});
