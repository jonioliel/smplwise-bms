import { test, expect, type Locator, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installMfaMock } from './mfa-screens-mocks';
import { appReady } from './helpers/app-ready';
import { expectNoSidewaysScroll } from './helpers/no-sideways-scroll';
import { settle } from './helpers/settle';

// TRUE-RESULTS-2780 evidence, on the REAL build: "sent, but the state is not confirmed" on two screens that stand for the others - a
// person's drawer in the settings (remote access) and a control screen that never scrolls (the automations list, whose rows make room for
// the message) - in Hebrew and English, on a computer, a tablet and a phone. The behaviour of every screen is in
// tests/unit-true-results-2780.spec.ts. Invented data only.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-true-results-2780.spec.ts --workers=1
// Screenshots: test-results/true-results-2780/, or docs/design/evidence/TRUE-RESULTS-2780/ with SW_WRITE_EVIDENCE=1.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SW_WRITE_EVIDENCE === '1' ? path.resolve(HERE, '../../docs/design/evidence/TRUE-RESULTS-2780') : path.resolve(HERE, '../test-results/true-results-2780');
const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
type Lang = 'he' | 'en';
const HEADING = { he: 'הפעולה נשלחה, אבל המצב לא אומת', en: 'Sent, but the state is not confirmed' };
const AGAIN = { he: 'נסה שוב', en: 'Try again' };

async function english(page: Page, lang: Lang) {
  if (lang !== 'en') return;
  await page.addInitScript(() => { try { localStorage.setItem('sw.ui.lang', 'en'); } catch { /* about:blank has no storage */ } });
}

/** The row as drawn: its words, on the screen without a scroll by hand, inside its container, its key large enough to touch. */
async function check(page: Page, row: Locator, lang: Lang, name: string, project: string) {
  await expect(row.locator('h4')).toHaveText(HEADING[lang]);
  await expect(row.locator('sw-button')).toHaveText(AGAIN[lang]);
  await settle(page);
  await expect(row, 'it comes into view by itself').toBeInViewport({ ratio: 0.99 });
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}-${lang}-${project}.png`) });
  const box = await row.evaluate((el) => {
    const outer = el.parentElement ?? (el.getRootNode() as ShadowRoot).host;
    const [r, o] = [el.getBoundingClientRect(), outer.getBoundingClientRect()];
    const key = el.shadowRoot!.querySelector('sw-button')!.shadowRoot!.querySelector('button')!.getBoundingClientRect();
    const text = el.shadowRoot!.querySelector('.text')!.getBoundingClientRect();
    const tile = el.shadowRoot!.querySelector('.icon')!.getBoundingClientRect();
    return { out: Math.max(o.left - r.left, r.right - o.right), cut: el.scrollWidth - el.clientWidth, key: Math.round(key.height), text: Math.round(text.width), tile: Math.round(tile.width - tile.height) };
  });
  expect(box.out, 'the row stays inside its container').toBeLessThanOrEqual(1);
  expect(box.cut, 'nothing of the row is cut').toBeLessThanOrEqual(0);
  expect(box.key, 'the key is large enough').toBeGreaterThanOrEqual(project === 'mobile' ? 40 : 28);
  expect(box.text, 'the words keep a readable column').toBeGreaterThanOrEqual(140);
  expect(box.tile, 'the tile keeps its shape').toBe(0);
  await expectNoSidewaysScroll(page);
}

for (const lang of ['he', 'en'] as const) {
  test(`${lang}: remote access of a person turned on, the directory could not be read again`, async ({ page }, info) => {
    await installMfaMock(page);
    if (lang === 'en') await page.route('**/api/v1/me/prefs', (r) => json(r, { prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }));
    await english(page, lang);
    let on = false;
    let down = false;
    let sent = 0;
    await page.route('**/api/v1/identity/users', async (r) => {
      if (down) return r.abort('internetdisconnected');
      const answer = { id: 'u-dana', name: 'דנה כהן', username: 'dana', is_admin: false, active: true, source: 'both', sync_status: 'verified', synced_at: '2026-12-22T08:00:00Z', first_seen_at: '2026-12-01T08:00:00Z',
        last_seen_at: '2026-12-22T08:00:00Z', groups: [], bindings: [], is_self: false, remote_access: on, remote_access_basis: on ? 'flag' : null, remote_admin_default: false, remote_last_sign_in: null, remote_sessions: 0 };
      return json(r, { users: [answer], directory: { paired: true, last_directory_at: null, users: 1 }, revision: 1, can_assign: true, delegated: false, assign_scopes: [], remote_policy: 'flag' });
    });
    await page.route('**/api/v1/access/users/u-dana/remote-access', (r) => {
      sent += 1;
      on = true;
      down = true;
      return json(r, { remote_access: true, sessions_ended: 0 });
    });
    await page.goto('/?design=a#/system/access?tab=users');
    const screen = page.locator('sw-app system-access');
    await screen.getByText('דנה כהן').first().click();
    const field = screen.locator('[data-remote-access]');
    await field.locator('sw-toggle').first().click();
    const row = screen.locator('[data-user-drawer] [data-unverified]');
    await check(page, row, lang, 'remote-access', info.project.name);
    down = false;
    await row.locator('sw-button').click();
    await expect(row).toHaveCount(0);
    await expect(screen.locator('[role="status"]').filter({ hasText: lang === 'he' ? 'הגישה מרחוק הופעלה' : /remote access/i }).first()).toBeVisible();
    expect(sent, 'the key reads; the action is sent once').toBe(1);
  });

  test(`${lang}: an automation was deleted, the list could not be read again: its rows make room for the message`, async ({ page }, info) => {
    await page.route('**/api/v1/**', (route) => route.abort()); // the demo store
    await english(page, lang);
    await page.goto('/?design=a#/devices/automations');
    await appReady(page);
    const screen = page.locator('sw-app devices-automations');
    const items = screen.locator('[data-auto-grid] > *');
    await expect(items.first()).toBeVisible();
    const offline = lang === 'he' ? 'אין חיבור לשרת.' : 'No connection to the server.';
    await screen.evaluate((el, why) => {
      const s = el as unknown as { items: { kind: string; id: string; name: string }[]; readList(): Promise<string>; onDeleted(e: unknown): void };
      const read = s.readList.bind(s);
      let down = true;
      s.readList = async () => (down ? ((down = false), why) : read());
      const it = s.items.find((x) => x.kind === 'automation')!;
      s.onDeleted({ detail: { trash_id: 't1', kind: it.kind, id: it.id, name: it.name } });
    }, offline);
    const row = screen.locator('[data-unverified]');
    await expect(row).toBeVisible();
    await expect(row.locator('p')).toContainText(offline.replace(/\.$/, ''));
    await check(page, row, lang, 'automations', info.project.name);
    await expect(items.first(), 'the list of before stays').toBeVisible();
    const over = await screen.evaluate((el) => {
      const last = [...el.shadowRoot!.querySelectorAll('[data-auto-grid] > *, [data-auto-pager]')].pop()!;
      return { scroll: el.scrollHeight - el.clientHeight, low: Math.round(last.getBoundingClientRect().bottom - window.innerHeight) };
    });
    expect(over.scroll, 'a control screen does not scroll').toBeLessThanOrEqual(1);
    expect(over.low, 'its last row or its pager is on the screen').toBeLessThanOrEqual(0);
    // the item is still in the store (this page removed nothing): the next read shows it, and the row says so in place of "deleted"
    await row.locator('sw-button').click();
    await expect(row.locator('p')).toHaveText(lang === 'he' ? 'השרת עדיין מציג את המצב הקודם.' : 'The server still shows the previous state.');
    await expect(screen.locator('[data-auto-note]')).toHaveCount(0);
  });
}
