import { expect, test, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { mockHome } from './home-simple-mocks';
import { BANNER, installCallsMock, openApp } from './incoming-call-mocks';
import type { RoomCardModel } from '../src/components/sw-room-card';

// REVIEW-FIXES-2631: the door findings of the 2.63.0 review on the door surfaces (src/api/door-result.ts) - the incoming-call banner,
// the home door (the door tile route) and the floor map's room card:
//   M1  an acknowledged release whose relay did not read back at rest - amber "check that the door is locked", never the success line;
//   L3  the signed transport's answer (`signed: true`) and an Akuvox `outcome` without facts - the neutral "received", never green;
//   L4  a 4xx on the door tile route WITHOUT the server's error body (a proxy's page) - "unknown", amber, never "refused / not sent".
// Mocked backend only (no WisKey, no station, no relay); the answers are the shapes the backend sends (smplwise_vms/backend/tests/
// test_akuvox_unlock_2621.py, test_wiskey_door_signed.py). Nothing here retries a release.
// Screenshots: docs/design/evidence/REVIEW-FIXES-2631/.

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/REVIEW-FIXES-2631');
const shot = async (page: Page, project: string, name: string, el?: ReturnType<Page['locator']>) => {
  fs.mkdirSync(SHOTS, { recursive: true });
  await settle(page);
  const file = path.join(SHOTS, `${name}_${project}.png`);
  if (el) await el.screenshot({ path: file, animations: 'disabled' });
  else await page.screenshot({ path: file, animations: 'disabled' });
};

const OPENED = /הדלת נפתחה|נפתחה בהצלחה|השער נפתח/;
const UNKNOWN = 'לא ידוע אם הפתיחה בוצעה · בדקו במקום לפני שליחה חוזרת';
const NOT_AT_REST = 'פתיחה נשלחה · הפקודה התקבלה בעמדה, אך הממסר לא נקרא שוב במצב מנוחה · בדקו שהדלת נעולה';
const RECEIVED = 'פתיחה נשלחה · הפקודה התקבלה';
const STUCK = { station_acknowledged: true, relay_state_before: 0, relay_state_after: 1, relay_returned_to_initial_state: false };

const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** The computed colour of `css` (a colour expression) beside `el`. */
async function colourOf(el: ReturnType<Page['locator']>, css: string): Promise<[string, string]> {
  return el.evaluate((node, c) => {
    const probe = document.createElement('span');
    probe.style.color = c;
    node.parentElement!.appendChild(probe);
    const ref = getComputedStyle(probe).color;
    probe.remove();
    return [getComputedStyle(node).color, ref];
  }, css);
}

// ------------------------------------------------------------------------------------------------ the incoming-call banner

const head = { state: 'ready', fresh: true, fetched_at: '2026-10-12T08:14:07Z' };
const BANNER_CASES = [
  { name: 'relay-not-at-rest', release: { accepted: true, outcome: 'accepted', verification: STUCK }, outcome: 'relay_not_restored', tone: 'warn', text: NOT_AT_REST },
  { name: 'signed-received', release: { accepted: true, signed: true }, outcome: 'received', tone: 'info', text: RECEIVED },
  { name: 'outcome-without-facts', release: { accepted: true, outcome: 'accepted' }, outcome: 'received', tone: 'info', text: RECEIVED },
] as const;

test.describe('review 2630: the incoming-call banner', () => {
  for (const c of BANNER_CASES) {
    test(`banner: ${c.name}`, async ({ page }, info) => {
      test.setTimeout(90_000);
      await installCallsMock(page);
      let releases = 0;
      await page.route('**/api/v1/intercom/stations/*/release', (r) => { releases += 1; return json(r, { ...head, release: c.release, note: 'x', command_id: 'c1' }); });
      await openApp(page, '#/explore/floors/f0');
      const banner = page.locator(BANNER);
      await expect(banner).toBeVisible({ timeout: 30_000 });
      await banner.locator('[data-call-door="1"]').click();
      await banner.locator('[data-call-door-yes] button').click();
      const line = banner.locator('[data-door-outcome]');
      await expect(line).toHaveAttribute('data-door-outcome', c.outcome, { timeout: 15_000 });
      await expect(line).toHaveAttribute('data-call-note', c.tone);
      await expect(line).toContainText(c.text);
      await expect(line).not.toHaveText(OPENED);
      const [mine, success] = await colourOf(line, 'var(--sw-success-text)');
      expect(mine, 'never the success colour').not.toBe(success);
      expect(releases).toBe(1);
      await shot(page, info.project.name, `banner-${c.name}`, banner);
    });
  }
});

// ------------------------------------------------------------------------------------------------ the home door (the door tile route)

const record = (x: Record<string, unknown>) => ({ id: 'a1', entity_id: 'lock.front', action_id: 'lock.unlock', status: 'confirmed', confirmation: 'none', ...x });
const TILE_CASES = [
  { name: 'relay-not-at-rest', answer: (r: Route) => json(r, record({ via: 'trusted_door', release: { accepted: true, outcome: 'accepted', verification: STUCK } }), 202), text: `דלת הכניסה · ${NOT_AT_REST}`, tone: 'warn' },
  { name: 'signed-received', answer: (r: Route) => json(r, record({ via: 'trusted_door', release: { accepted: true, signed: true } }), 202), text: `דלת הכניסה · ${RECEIVED}`, tone: '' },
  // L4: a proxy answers 429 with its own page after the request reached the add-on - the command may have been sent
  { name: 'proxy-4xx-unknown', answer: (r: Route) => r.fulfill({ status: 429, contentType: 'text/html', body: '<html><body>Too Many Requests</body></html>' }), text: `דלת הכניסה · ${UNKNOWN}`, tone: 'warn' },
] as const;

const inHome = (page: Page) => page.locator('sw-app sw-home');

test.describe('review 2630: the home door', () => {
  for (const c of TILE_CASES) {
    test(`home door: ${c.name}`, async ({ page }, info) => {
      test.setTimeout(90_000);
      await mockHome(page);
      const sent: unknown[] = [];
      await page.route('**/api/v1/ha/entities/*/actions', (r) => { sent.push(r.request().postDataJSON()); return c.answer(r); });
      await page.goto('/#/home/doors');
      await inHome(page).waitFor();
      await expect.poll(() => page.evaluate(() => !!document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot?.querySelector('.hs.v2')), { timeout: 30_000 }).toBe(true);
      await inHome(page).locator('.drow', { hasText: 'דלת הכניסה' }).locator('[data-act="doorAsk"]').click();
      await inHome(page).locator('[data-act="doorOpen"]').click();
      const toast = inHome(page).locator('.toast2');
      await expect(toast).toHaveText(c.text, { timeout: 15_000 });
      if (c.tone) await expect(toast).toHaveAttribute('data-tone', c.tone);
      else await expect(toast).not.toHaveAttribute('data-tone', /.+/);
      await expect(toast).not.toHaveText(OPENED);
      await expect(toast).not.toContainText('לא נשלח');
      if (c.tone === 'warn') {
        // the amber line ends with what to do: it is on screen whole (it wraps on a phone, never cut)
        const fits = await toast.evaluate((el) => {
          const line = el.querySelector('span')!;
          const box = el.getBoundingClientRect();
          return line.scrollWidth <= line.clientWidth + 1 && box.left >= 0 && box.right <= innerWidth;
        });
        expect(fits, 'the whole amber line is on screen').toBe(true);
      }
      expect(sent).toHaveLength(1);
      await shot(page, info.project.name, `home-door-${c.name}`);
    });
  }
});

// ------------------------------------------------------------------------------------------------ the floor map's room card

test('review 2630 M1: the room card shows a relay not back at rest in amber', async ({ page }, info) => {
  test.setTimeout(120_000);
  await installCallsMock(page, { active: { enabled: true, mode: 'everyone', sound: 'silent', sound_reason: null, calls: [] } });
  await openApp(page, '#/explore/floors/f0');
  await page.waitForFunction(() => !!customElements.get('sw-room-card'), undefined, { timeout: 60_000 });
  const spec = { id: 'lock.lock', label: 'נעל', sensitive: false, arguments: [], granted: true };
  const model: RoomCardModel = {
    id: 'z-entry', name: 'כניסה', levelName: 'קרקע', presence: false, quietMin: 3, open: 1,
    lights: [], climate: null, cameras: [], areaHref: null, busy: null, stale: false,
    openings: [{ entityId: 'lock.front', label: 'דלת הכניסה', words: 'לא נעול', open: true, icon: 'lock', spec, forbidden: false }],
    doorResult: { entityId: 'lock.front', label: 'דלת הכניסה', text: NOT_AT_REST, tone: 'warn', outcome: 'relay_not_restored' },
  };
  await page.evaluate((m) => {
    const box = document.createElement('div');
    box.id = 'ev-box';
    box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:var(--sw-map-bg, #eef1f5);direction:rtl';
    const card = document.createElement('sw-room-card') as unknown as HTMLElement & Record<string, unknown>;
    card.model = m; card.place = innerWidth < 700 ? 'sheet' : 'side'; card.camera = 'none'; card.sheet = 'full'; card.tab = 'opens';
    box.appendChild(card);
    document.body.appendChild(box);
  }, model);
  const line = page.locator('#ev-box sw-room-card [data-room-door-result]');
  await expect(line).toHaveAttribute('data-door-outcome', 'relay_not_restored');
  await expect(line).toHaveText(`דלת הכניסה: ${NOT_AT_REST}`);
  const [mine, warn] = await colourOf(line, 'var(--sw-warning-text)');
  expect(mine, 'the amber tone').toBe(warn);
  await shot(page, info.project.name, 'room-card-relay-not-at-rest', page.locator('#ev-box sw-room-card'));
});
