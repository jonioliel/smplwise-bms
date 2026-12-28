import { expect, test, type Page, type Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settle } from './helpers/settle';
import { mockHome } from './home-simple-mocks';
import { BANNER, installCallsMock, openApp } from './incoming-call-mocks';
import type { RoomCardModel } from '../src/components/sw-room-card';

// DOOR-RESULT-2630: every place that opens a door says what the answer says, in the stations screen's words and tones
// (src/api/door-result.ts) - the incoming-call banner (every size), the home door (every size) and the floor map's room card. Mocked
// backend only (no WisKey, no station, no relay): the release route's / the door tile's answers are the shapes the backend sends
// (tests/fixtures/akuvox_unlock_2621.json, smplwise_vms/backend/tests/test_door_result_2630.py). Nothing here retries a release.
// Screenshots: docs/design/evidence/DOOR-RESULT-2630/.

test.skip(process.env.SW_LIVE === '1', 'mocked-backend spec');

const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/design/evidence/DOOR-RESULT-2630');
const shot = async (page: Page, project: string, name: string, el?: ReturnType<Page['locator']>) => {
  fs.mkdirSync(SHOTS, { recursive: true });
  await settle(page);
  const file = path.join(SHOTS, `${name}_${project}.png`);
  if (el) await el.screenshot({ path: file, animations: 'disabled' });
  else await page.screenshot({ path: file, animations: 'disabled' });
};

/** No success line claims a moved door. */
const OPENED = /הדלת נפתחה|נפתחה בהצלחה|השער נפתח/;
const UNKNOWN = 'לא ידוע אם הפתיחה בוצעה · בדקו במקום לפני שליחה חוזרת';
const FACTS = { station_acknowledged: true, relay_state_before: 0, relay_state_after: 0, relay_returned_to_initial_state: true };

const json = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const fail = (r: Route, status: number, code: string, msg: string, details: Record<string, unknown>) =>
  json(r, { code, user_message: msg, retryable: false, correlation_id: 'door-result-2630', details }, status);

// ------------------------------------------------------------------------------------------------ the incoming-call banner

interface BannerCase { name: string; answer: (r: Route) => Promise<void>; outcome: string; tone: 'ok' | 'info' | 'warn' | 'error'; text: string }
const head = { state: 'ready', fresh: true, fetched_at: '2026-10-12T08:14:07Z' };
const BANNER_CASES: BannerCase[] = [
  { name: 'completed', answer: (r) => json(r, { ...head, release: { accepted: true, outcome: 'completed', verification: FACTS }, note: 'x', command_id: 'c1' }), outcome: 'completed', tone: 'ok', text: 'פתיחה נשלחה · הפקודה התקבלה בעמדה והושלמה: הממסר נקרא שוב במצבו ההתחלתי' },
  { name: 'accepted', answer: (r) => json(r, { ...head, release: { accepted: true }, note: 'x', command_id: 'c1' }), outcome: 'accepted', tone: 'ok', text: 'פתיחה נשלחה · הפקודה התקבלה בעמדה' },
  { name: 'received', answer: (r) => json(r, { ...head, release: { accepted: true, outcome: 'completed', verification: { ...FACTS, station_acknowledged: null } }, note: 'x', command_id: 'c1' }), outcome: 'received', tone: 'info', text: 'פתיחה נשלחה · הפקודה התקבלה' },
  { name: 'refused', answer: (r) => fail(r, 409, 'intercom_firmware_too_old', 'קושחת העמדה ישנה מדי לפתיחה מכאן (בדיקה).', { outcome: 'refused' }), outcome: 'refused', tone: 'error', text: 'קושחת העמדה ישנה מדי לפתיחה מכאן (בדיקה).' },
  { name: 'unknown', answer: (r) => fail(r, 504, 'door_outcome_unknown', 'לא ידוע אם הפקודה בוצעה (בדיקה).', { outcome: 'unknown', retry_after_s: 12 }), outcome: 'unknown', tone: 'warn', text: UNKNOWN },
];

test.describe('the incoming-call banner says what the release answer says', () => {
  for (const c of BANNER_CASES) {
    test(`banner: ${c.name}`, async ({ page }, info) => {
      test.setTimeout(90_000);
      await installCallsMock(page);
      let releases = 0;
      await page.route('**/api/v1/intercom/stations/*/release', (r) => { releases += 1; return c.answer(r); });
      await openApp(page, '#/explore/floors/f0');
      const banner = page.locator(BANNER);
      await expect(banner).toBeVisible({ timeout: 30_000 });
      await banner.locator('[data-call-door="1"]').click();
      await banner.locator('[data-call-door-yes] button').click();
      const line = banner.locator('[data-door-outcome]');
      await expect(line).toHaveAttribute('data-door-outcome', c.outcome, { timeout: 15_000 });
      await expect(line).toHaveAttribute('data-call-note', c.tone);
      await expect(line).toContainText(c.text);
      if (c.tone !== 'error') await expect(line).not.toHaveText(OPENED);
      if (c.tone === 'info') {
        // "received" is neutral: never the success colour of an accepted / completed release
        const [mine, success] = await line.evaluate((el) => {
          const probe = document.createElement('span');
          probe.style.color = 'var(--sw-success-text)';
          el.parentElement!.appendChild(probe);
          const s = getComputedStyle(probe).color;
          probe.remove();
          return [getComputedStyle(el).color, s];
        });
        expect(mine, 'received is not shown in the success colour').not.toBe(success);
      }
      expect(releases).toBe(1);
      if (c.outcome === 'unknown') {
        // the relay is held: the door button waits, and nothing was sent again
        await expect(banner.locator('[data-call-door="1"]')).toHaveAttribute('data-call-door-held', 'true');
        expect(releases).toBe(1);
      }
      await shot(page, info.project.name, `banner-${c.name}`, banner);
    });
  }
});

// ------------------------------------------------------------------------------------------------ the home door (the door tile route)

interface TileCase { name: string; answer: (r: Route) => Promise<void>; text: string; tone: '' | 'warn' | 'err' }
const record = (x: Record<string, unknown>) => ({ id: 'a1', entity_id: 'lock.front', action_id: 'lock.unlock', status: 'confirmed', confirmation: 'none', ...x });
const TILE_CASES: TileCase[] = [
  { name: 'completed', answer: (r) => json(r, record({ via: 'trusted_door', release: { accepted: true, outcome: 'completed', verification: FACTS } }), 202), text: 'דלת הכניסה · פתיחה נשלחה · הפקודה התקבלה בעמדה והושלמה: הממסר נקרא שוב במצבו ההתחלתי', tone: '' },
  { name: 'accepted', answer: (r) => json(r, record({ via: 'trusted_door', release: { accepted: true } }), 202), text: 'דלת הכניסה · פתיחה נשלחה · הפקודה התקבלה בעמדה', tone: '' },
  { name: 'repeat', answer: (r) => json(r, record({ via: 'trusted_door' }), 202), text: 'דלת הכניסה · פתיחה נשלחה · הפקודה התקבלה', tone: '' },
  { name: 'refused', answer: (r) => fail(r, 409, 'intercom_firmware_too_old', 'קושחת העמדה ישנה מדי לפתיחה מכאן (בדיקה).', { outcome: 'refused' }), text: 'דלת הכניסה · קושחת העמדה ישנה מדי לפתיחה מכאן (בדיקה).', tone: 'err' }, // RELEASE-2700-TRAIN: a refusal wraps on the phone like the amber line (same look)
  { name: 'unknown', answer: (r) => fail(r, 504, 'door_outcome_unknown', 'לא ידוע אם הפקודה בוצעה (בדיקה).', { outcome: 'unknown' }), text: `דלת הכניסה · ${UNKNOWN}`, tone: 'warn' },
];

const inHome = (page: Page) => page.locator('sw-app sw-home');

test.describe('the home door says what the door tile answer says', () => {
  for (const c of TILE_CASES) {
    test(`home door: ${c.name}`, async ({ page }, info) => {
      test.setTimeout(90_000);
      await mockHome(page);
      const sent: unknown[] = [];
      await page.route('**/api/v1/ha/entities/*/actions', (r) => { sent.push(r.request().postDataJSON()); return c.answer(r); });
      await page.goto('/#/home/doors');
      await inHome(page).waitFor();
      await expect.poll(() => page.evaluate(() => !!document.querySelector('sw-app')?.shadowRoot?.querySelector('sw-home')?.shadowRoot?.querySelector('.hs.v2')), { timeout: 30_000 }).toBe(true); // a loaded PC boots the home slowly
      await inHome(page).locator('.drow', { hasText: 'דלת הכניסה' }).locator('[data-act="doorAsk"]').click();
      await inHome(page).locator('[data-act="doorOpen"]').click();
      const toast = inHome(page).locator('.toast2');
      await expect(toast).toHaveText(c.text, { timeout: 15_000 });
      if (c.tone) await expect(toast).toHaveAttribute('data-tone', c.tone);
      else await expect(toast).not.toHaveAttribute('data-tone', /.+/);
      await expect(toast).not.toHaveText(OPENED);
      expect(sent).toHaveLength(1);
      expect(sent[0]).toMatchObject({ allowed_action_id: 'lock.unlock', confirmation_grant: 'confirmed' });
      await shot(page, info.project.name, `home-door-${c.name}`);
    });
  }

  test('a plain lock (not a WisKey door) keeps its own words', async ({ page }) => {
    await mockHome(page);
    await page.route('**/api/v1/ha/entities/*/actions', (r) => json(r, { id: 'a2', entity_id: 'lock.front', action_id: 'lock.unlock', status: 'confirmed', confirmation: 'state' }, 202));
    await page.goto('/#/home/doors');
    await inHome(page).waitFor();
    await inHome(page).locator('.drow', { hasText: 'דלת הכניסה' }).locator('[data-act="doorAsk"]').click();
    await inHome(page).locator('[data-act="doorOpen"]').click();
    await expect(inHome(page).locator('.toast2')).toContainText('דלת הכניסה: נשלחה פקודת פתיחה', { timeout: 15_000 });
  });
});

// ------------------------------------------------------------------------------------------------ the floor map's room card

test.describe('the room card shows the last door opening of the room in the stations screen\'s tones', () => {
  for (const [tone, outcome, text] of [
    ['ok', 'accepted', 'פתיחה נשלחה · הפקודה התקבלה בעמדה'],
    ['warn', 'unknown', UNKNOWN],
    ['err', 'refused', 'קושחת העמדה ישנה מדי לפתיחה מכאן (בדיקה).'],
  ] as const) {
    test(`room card: ${outcome}`, async ({ page }, info) => {
      test.setTimeout(120_000);
      await installCallsMock(page, { active: { enabled: true, mode: 'everyone', sound: 'silent', sound_reason: null, calls: [] } });
      await openApp(page, '#/explore/floors/f0');
      await page.waitForFunction(() => !!customElements.get('sw-room-card'), undefined, { timeout: 60_000 });
      const spec = { id: 'lock.lock', label: 'נעל', sensitive: false, arguments: [], granted: true };
      const model: RoomCardModel = {
        id: 'z-entry', name: 'כניסה', levelName: 'קרקע', presence: false, quietMin: 3, open: 1,
        lights: [], climate: null, cameras: [], areaHref: null, busy: null, stale: false,
        openings: [{ entityId: 'lock.front', label: 'דלת הכניסה', words: 'לא נעול', open: true, icon: 'lock', spec, forbidden: false }],
        doorResult: { entityId: 'lock.front', label: 'דלת הכניסה', text, tone, outcome },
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
      await expect(line).toHaveAttribute('data-door-outcome', outcome);
      await expect(line).toHaveText(`דלת הכניסה: ${text}`);
      const color = await line.evaluate((el) => getComputedStyle(el).color);
      const ref = await page.evaluate(([t]) => {
        const probe = document.createElement('span');
        probe.style.color = t === 'warn' ? 'var(--sw-warning-text)' : t === 'err' ? 'var(--sw-danger-text)' : 'var(--sw-text-2)';
        document.querySelector('#ev-box sw-room-card')!.shadowRoot!.appendChild(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      }, [tone] as const);
      expect(color, `the ${tone} tone`).toBe(ref);
      await shot(page, info.project.name, `room-card-${outcome}`, page.locator('#ev-box sw-room-card'));
    });
  }
});
