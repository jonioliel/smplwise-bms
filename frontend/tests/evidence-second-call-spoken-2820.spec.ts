import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { mockHome } from './home-simple-mocks';
import { BANNER, GATE_CALL, installCallsMock, LOBBY_CALL, openApp } from './incoming-call-mocks';

// SECOND-CALL-SPOKEN-2820: "1 more" appeared on the screen when a second entrance rang, and a screen reader said nothing. Now it is said once, with the
// entrance that rings; nothing is said when only a talk is behind the call in front. The staff card and the home sheet are checked alike.
test.use({ serviceWorkers: 'block' });

type Call = Record<string, unknown>;
interface World { say: (calls: Call[]) => void; card: ReturnType<Page['locator']> }

/** The language of the person; after the mocks of the screen, because the last route answers first. */
async function speak(page: Page, lang: string): Promise<void> {
  await page.addInitScript((l) => { try { localStorage.setItem('sw.ui.lang', l); } catch { /* about:blank has no storage */ } }, lang);
  if (lang === 'en') await page.route('**/api/v1/me/prefs', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ prefs: { 'ui.lang': 'en' }, stored: ['ui.lang'], updated_at: null }) }));
}

const APPS: { who: string; open: (page: Page, lang: string) => Promise<World> }[] = [
  {
    who: 'staff',
    open: async (page, lang) => {
      const m = await installCallsMock(page);
      await speak(page, lang);
      await openApp(page);
      return { card: page.locator(BANNER), say: (calls) => { m.active.calls = calls as typeof m.active.calls; m.stations.push(); } };
    },
  },
  {
    who: 'home',
    open: async (page, lang) => {
      await mockHome(page);
      await speak(page, lang);
      const v = { calls: [GATE_CALL] as Call[], sockets: [] as WebSocketRoute[] };
      await page.routeWebSocket(/\/api\/v1\/intercom\/ws/, (ws) => void v.sockets.push(ws));
      await page.route('**/api/v1/intercom/calls/active', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ server_time_ms: Date.now(), enabled: true, sound: 'silent', sound_reason: null, calls: v.calls }) }));
      await page.goto('/#/home/r/home');
      return { card: page.locator('sw-app sw-home sw-home-call section.call'), say: (calls) => { v.calls = calls; v.sockets.forEach((s) => s.send(JSON.stringify({ type: 'intercom_refresh', payload: {} }))); } };
    },
  },
];

for (const { who, open } of APPS) {
  for (const lang of ['he', 'en'] as const) {
    test(`${who}, ${lang}: a second entrance rings - a screen reader hears "1 more" and where`, async ({ page }) => {
      const { card, say } = await open(page, lang);
      say([GATE_CALL]);
      await expect(card).toHaveAttribute('data-incoming-call', 'call-gate-1', { timeout: 45_000 });
      const said = card.locator('[data-call-more-said]');
      await expect(said).toHaveCount(1); // it is there, empty, before the words come: only then they are read out
      await expect(said).toHaveText('');
      await expect(said).toHaveAttribute('role', 'status');
      const node = await said.elementHandle();
      say([GATE_CALL, LOBBY_CALL]);
      const words = lang === 'he' ? 'עוד 1: שיחה נכנסת מלובי' : '1 more: Incoming call from לובי';
      await expect(said).toHaveText(words);
      expect(await said.evaluate((el, was) => el === was, node)).toBe(true);
      await expect(card).toHaveAttribute('data-incoming-call', 'call-gate-1'); // the call in front stays
      const box = (await said.boundingBox())!;
      expect(Math.max(box.width, box.height)).toBeLessThanOrEqual(1.01); // a pixel, with the rounding of the measure
      await expect(card.locator('[data-call-next]')).toHaveAttribute('aria-label', lang === 'he' ? 'עוד 1, לשיחה הבאה' : '1 more, Next call'); // the name has the words that are seen
      await page.waitForTimeout(4_000); // one more read of the list, and four ticks of the clock
      await expect(said).toHaveText(words); // no change, so it is not read again
      say([GATE_CALL]);
      await expect(said).toHaveText('');
    });
  }

  test(`${who}: only a call that was answered is behind - nothing is said`, async ({ page }) => {
    const { card, say } = await open(page, 'he');
    say([GATE_CALL]);
    await expect(card).toHaveAttribute('data-incoming-call', 'call-gate-1', { timeout: 45_000 });
    say([{ ...GATE_CALL, state: 'in_call', answered_by_me: true }, LOBBY_CALL]);
    await expect(card.locator('[data-call-more-said]')).not.toHaveText('');
    await card.locator('[data-call-next]').click();
    await expect(card).toHaveAttribute('data-incoming-call', 'call-lobby-1');
    await expect(card.locator('[data-call-next]')).toBeVisible();
    await expect(card.locator('[data-call-more-said]')).toHaveText('');
  });
}
