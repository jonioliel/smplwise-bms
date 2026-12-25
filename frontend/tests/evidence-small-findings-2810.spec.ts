import { test, expect, type Page, type TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mockHome } from './home-simple-mocks';
import { settle } from './helpers/settle';
import { settlePage } from './pixel-settle';
import { installStationsMock, newMock, openStations } from './wiskey-stations-mocks';

// SMALL-FINDINGS-2810 - against MOCKED backends (invented stations and doors, recorded writes; nothing physical). It pins:
//   - a guest is invited to any door the person may invite to, however many there are, without scrolling; and the invitation says which lock;
//   - the open key of a station works while the copy of the stations waits for an announcement to end, as the server does.
// Evidence screenshots (SW_SHOTS=1): docs/design/evidence/SMALL-FINDINGS-2810/.
//   SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-small-findings-2810.spec.ts

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE = path.resolve(HERE, '..', '..', 'docs', 'design', 'evidence', 'SMALL-FINDINGS-2810');
const LONG = 'הכניסה הראשית של הבניין מכיוון החניון התחתון, ליד המעליות';

async function shot(page: Page, info: TestInfo, name: string) {
  if (!process.env.SW_SHOTS) return;
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await settlePage(page);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}-${info.project.name}.png`) });
}

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

interface Door { station_id: string; relay: number; name: string; station_name: string }
/** Two locks without a name at every entrance, and one named gate at the end. */
const doorsOf = (stations: number): Door[] => [
  ...Array.from({ length: stations }, (_, i) => [1, 2].map((relay) => ({ station_id: `s${i + 1}`, relay, name: '', station_name: i ? `כניסה ${i + 1}` : LONG }))).flat(),
  { station_id: 'gate', relay: 1, name: 'שער החניון', station_name: 'חניה' },
];
const home = (page: Page) => page.locator('sw-home');
const form = (page: Page) => home(page).locator('[data-home-guest-new]');
const picker = (page: Page) => home(page).locator('[data-home-guest-doors]');
const rows = (page: Page) => picker(page).locator('[data-act="guestDoor"]');
const chosen = (page: Page) => form(page).locator('[data-act="guestDoors"]');

async function invite(page: Page, doors: Door[]) {
  const sent: Record<string, unknown>[] = [];
  const answer = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  await mockHome(page, { perms: ['access.visitor.invite', 'access.read', 'access.events.read', 'devices.read', 'video.live'], policy: { guests: true } });
  await page.route('**/api/v1/home/guest-doors', (r) => r.fulfill(answer({ doors })));
  await page.route('**/api/v1/access/visitors?**', (r) => r.fulfill(answer({ visitors: [], settings: {} })));
  await page.route('**/api/v1/access/visitors', (r) => {
    const body = r.request().postDataJSON() as { visitor_name: string; doors: Record<string, number[]>; valid_from: string; valid_until: string };
    sent.push(body);
    return r.fulfill(answer({ visitor: { id: 'i1', state: 'approved', confirmed: true, valid_from: body.valid_from, valid_until: body.valid_until, own: true, visitor: { name: body.visitor_name, number: null },
      doors: Object.entries(body.doors).map(([id, relays]) => ({ station_id: id, name: doors.find((d) => d.station_id === id)?.station_name ?? '', relays })) } }));
  });
  await page.goto('/#/home/intercom/guests');
  await home(page).locator('[data-act="guestNew"]').first().click();
  await expect(form(page)).toBeVisible({ timeout: 30_000 });
  await settle(page);
  return sent;
}
/** Nothing of the open sheet is outside of it, and it is inside the window. */
const fits = (page: Page) => page.evaluate(() => {
  const el = document.querySelector('sw-app')!.shadowRoot!.querySelector('sw-home')!.shadowRoot!.querySelector('.ovl .sheet')!;
  const box = el.getBoundingClientRect();
  return el.scrollHeight - el.clientHeight <= 1 && el.scrollWidth - el.clientWidth <= 1 && box.top >= 0 && box.bottom <= window.innerHeight + 0.5 && document.documentElement.scrollWidth <= window.innerWidth;
});
const still = (page: Page) => page.evaluate(() => Promise.all((document.querySelector('sw-app')!.shadowRoot!.querySelector('sw-home')!.shadowRoot!.getAnimations?.() ?? []).map((x) => x.finished.catch(() => undefined))));

test.describe('the doors of a guest invitation', () => {
  test('every door can be chosen: page by page, or by its name; what was typed stays', async ({ page }, info) => {
    const sent = await invite(page, doorsOf(20));
    await form(page).locator('input').nth(0).fill('אורי');
    await form(page).locator('input').nth(1).fill('050-1234567');
    await expect(form(page).locator('[data-act="guestDoor"]')).toHaveCount(0);
    await expect(form(page)).toContainText('41 דלתות');
    await expect(chosen(page)).toHaveText(`מנעול 1 · ${LONG}`);
    await still(page);
    expect(await fits(page)).toBe(true);
    await shot(page, info, 'guest-many-doors');
    await chosen(page).click();
    await still(page);
    expect(await fits(page)).toBe(true);
    await shot(page, info, 'guest-door-list');
    // all of them are there, each once
    const seen = new Set<string>();
    const next = picker(page).locator('.pager .rb').last();
    for (let i = 0; i < 41; i += 1) {
      for (const v of await rows(page).evaluateAll((all) => all.map((e) => (e as HTMLElement).dataset.v ?? ''))) seen.add(v);
      if (await next.isDisabled()) break;
      await next.click();
    }
    expect(seen.size).toBe(41);
    // by name, and the sheet does not move while its list gets shorter
    await settle(page);
    const tall = async () => (await picker(page).boundingBox())!.height;
    const before = await tall();
    await picker(page).locator('[data-home-door-search]').fill('כניסה 17');
    await expect(rows(page)).toHaveText(['מנעול 1 · כניסה 17', 'מנעול 2 · כניסה 17']);
    expect(Math.abs((await tall()) - before)).toBeLessThan(1);
    await picker(page).locator('[data-home-door-search]').fill('אין כזאת');
    await expect(rows(page)).toHaveCount(0);
    await expect(picker(page)).toContainText('אין דלת בשם הזה');
    await shot(page, info, 'guest-door-search-empty');
    await picker(page).locator('[data-home-door-search]').fill('כניסה 17');
    await rows(page).nth(1).click();
    await expect(picker(page)).toHaveCount(0);
    await expect(chosen(page)).toHaveText('מנעול 2 · כניסה 17');
    await expect(form(page).locator('input').nth(0)).toHaveValue('אורי');
    await form(page).locator('[data-act="guestSave"]').click();
    await expect(home(page).locator('[data-home-guest-show]')).toContainText('מנעול 2 · כניסה 17');
    expect(sent.map((s) => s.doors)).toEqual([{ s17: [2] }]);
    await shot(page, info, 'guest-invitation');
  });

  test('the list opens at the chosen door, and closing it goes back to the invitation', async ({ page }) => {
    await invite(page, doorsOf(20));
    await chosen(page).click();
    await picker(page).locator('[data-home-door-search]').fill('שער');
    await rows(page).first().click();
    await expect(chosen(page)).toHaveText('שער החניון');
    await chosen(page).click();
    await expect(picker(page).locator('[data-home-door-search]')).toHaveValue('');
    await expect(rows(page).and(home(page).locator('[aria-pressed="true"]'))).toHaveText('שער החניון');
    await page.keyboard.press('Escape');
    await expect(picker(page)).toHaveCount(0);
    await expect(chosen(page)).toHaveText('שער החניון');
    await page.keyboard.press('Escape');
    await expect(form(page)).toHaveCount(0);
  });

  test('three doors stay on the invitation; from four a list opens, and the search comes with a second page', async ({ page }) => {
    await invite(page, doorsOf(1));
    await expect(form(page).locator('[data-act="guestDoor"]')).toHaveCount(3);
    await expect(chosen(page)).toHaveCount(0);
    await page.goto('about:blank');
    await invite(page, doorsOf(2).slice(0, 4));
    await expect(form(page).locator('[data-act="guestDoor"]')).toHaveCount(0);
    await chosen(page).click();
    await expect(rows(page)).toHaveCount(4);
    await expect(picker(page).locator('[data-home-door-search]')).toHaveCount(0);
    await expect(picker(page).locator('.pager')).toHaveCount(0);
  });

  test('by keyboard: the focus goes into the list and comes back to the key', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'a keyboard');
    await invite(page, doorsOf(20));
    const focused = () => page.evaluate(() => (document.querySelector('sw-app')!.shadowRoot!.querySelector('sw-home')!.shadowRoot!.activeElement as HTMLElement | null)?.dataset.act ?? null);
    await chosen(page).focus();
    await page.keyboard.press('Enter');
    await expect.poll(focused).toBe('guestDoor');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(chosen(page)).toHaveText(`מנעול 2 · ${LONG}`);
    await expect.poll(focused).toBe('guestDoors');
    await page.keyboard.press('Enter');
    await expect.poll(focused).toBe('guestDoor');
    await page.keyboard.press('Escape');
    await expect.poll(focused).toBe('guestDoors');
  });
});

test.describe('the open key of a station', () => {
  test('works while the copy waits for an announcement; what the server would not send stays off', async ({ page }) => {
    const mock = await installStationsMock(page, newMock({ feed: 'waiting' }));
    await openStations(page);
    const key = page.locator('wiskey-stations [data-wk-station="lobby"] [data-wk-door="lobby/1"]').first();
    await expect(key).toBeVisible({ timeout: 30_000 });
    await expect(key).not.toHaveAttribute('disabled', '');
    await expect(page.locator('wiskey-stations [data-wk-announce]')).toHaveAttribute('disabled', '');
    await key.click();
    const send = page.locator('wiskey-stations [data-wk-release-confirm]');
    await expect(send).not.toHaveAttribute('disabled', '');
    await send.click();
    await expect.poll(() => mock.released.length).toBe(1);
  });
});
