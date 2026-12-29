import { expect, test, type Page } from '@playwright/test';
import { openScreen, type Mount } from './helpers/operate-once';
import { spot } from './helpers/whole-app';

// DISARM-NOT-CURRENT-FIX (docs/changes/DISARM-NOT-CURRENT-FIX.md): while the state on the alarm screen is not current - the link to the platform is down, or the server does
// not answer the reads - disarming can be sent; arming and bypassing cannot. The real screen on a mocked page with a clock that stands still; nothing is disarmed anywhere.
//   npx playwright test -c playwright.unit.config.ts tests/unit-disarm-not-current-2850.spec.ts
const SIZES = [
  { id: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  { id: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true } },
  { id: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
];
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const HERO = 'security-alarm .hero';
const OFF = 'security-alarm [data-disarm]';
const GO = 'security-alarm [data-alarm-confirm]';
const NOTE = 'security-alarm [data-alarm-stale-note]';
const CAN = 'הדריכה והעקיפה מושבתות עד שהקשר יחזור. נטרול אפשר לשלוח.';
const alarm = (panel: Record<string, unknown>): Mount => ({ tag: 'security-alarm', panel });

for (const size of SIZES)
  test.describe(size.id, () => {
    test.use(size.use);
    test.beforeEach(() => test.skip(['tablet', 'mobile'].includes(test.info().project.name), 'its own three sizes'));
    const tap = async (page: Page, sel: string) => {
      await page.locator(sel).first().scrollIntoViewIfNeeded();
      const p = await spot(page, sel);
      await (size.id === 'desktop' ? page.mouse.click(p.x, p.y) : page.touchscreen.tap(p.x, p.y));
      await page.clock.runFor(1_000);
    };
    const isOff = (page: Page, sel: string) => page.locator(sel).evaluateAll((all) => all.map((e) => (e as HTMLElement & { disabled: boolean }).disabled));
    const every = (all: boolean[], off: boolean) => { expect(all.length).toBeGreaterThan(0); expect(all).toEqual(all.map(() => off)); };

    /** The alarm screen after a good read; then the link goes down, or the reads get no answer. */
    const lose = async (page: Page, panel: Record<string, unknown>, how: 'link' | 'server') => {
      const w = await openScreen(page, alarm(panel), HERO, 'now');
      const last = await page.evaluate(() => fetch('/app/api/v1/alarm/panels').then((r) => r.json()));
      await page.route('**/alarm/panels', (r) => (how === 'server' ? r.abort('connectionreset')
        : r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...last, sync: { connected: false } }) })));
      const said = page.locator(`security-alarm [data-alarm-stale-note="${how}"]`);
      for (let i = 0; i < 4 && !(await said.count()); i += 1) {
        await page.clock.runFor(15_500);
        await page.waitForTimeout(150);
      }
      await expect(said).toBeVisible();
      return w;
    };

    for (const how of ['link', 'server'] as const) {
      for (const state of ['triggered', 'armed_away', 'disarmed'])
        test(`${how} down, last read ${state}: disarming is sent once, after its question; arming and bypassing stay off`, async ({ page }) => {
          const { sent } = await lose(page, { state }, how);
          await expect(page.locator(NOTE)).toContainText(CAN);
          every(await isOff(page, 'security-alarm [data-arm]'), true);
          every(await isOff(page, 'security-alarm [data-bypass]'), true);
          every(await isOff(page, OFF), false);
          await tap(page, OFF);
          expect(sent, 'the question stands first').toEqual([]);
          await tap(page, GO);
          await expect.poll(() => sent.map((x) => x.what)).toEqual(['disarm']);
        });

      test(`${how} down: the code is still asked for`, async ({ page }) => {
        const { sent } = await lose(page, { state: 'triggered', code: { arm: 'pin', disarm: 'pin', bypass: 'pin' } }, how);
        await tap(page, OFF);
        await tap(page, GO);
        expect(sent, 'without a code nothing is sent').toEqual([]);
        await page.locator('security-alarm input[data-code]').fill('1234');
        await tap(page, GO);
        await expect.poll(() => sent.map((x) => x.what)).toEqual(['disarm']);
      });

      test(`${how} down: a panel that is not available has no disarming`, async ({ page }) => {
        await lose(page, { state: 'triggered', available: false }, how);
        every(await isOff(page, OFF), true);
        await expect(page.locator(NOTE)).toContainText('הפעולות מושבתות עד שהקשר יחזור');
        await expect(page.locator(NOTE)).not.toContainText('נטרול');
      });

      test(`${how} down: a person who may not disarm is not told that it can be sent`, async ({ page }) => {
        await lose(page, { state: 'triggered', can: { arm: true, disarm: false, bypass: true, restore: true } }, how);
        await expect(page.locator(OFF)).toHaveCount(0);
        await expect(page.locator(NOTE)).not.toContainText('נטרול');
      });
    }

    test('the server does not answer the disarming either: after 5 seconds it says so, and it can be sent again', async ({ page }) => {
      const w = await lose(page, { state: 'triggered' }, 'server');
      w.how('never');
      await tap(page, OFF);
      await tap(page, GO);
      await expect(page.locator('security-alarm')).not.toContainText('לא ידוע אם הפקודה בוצעה');
      await page.clock.runFor(4_500);
      await expect(page.locator('security-alarm')).toContainText('לא ידוע אם הפקודה בוצעה');
      every(await isOff(page, OFF), false);
      await tap(page, OFF);
      await tap(page, GO);
      expect(w.sent.map((x) => x.what)).toEqual(['disarm', 'disarm']);
    });

    test('a current read that says "disarmed" keeps disarming off', async ({ page }) => {
      await openScreen(page, alarm({ state: 'disarmed' }), HERO, 'now');
      every(await isOff(page, OFF), true);
      await expect(page.locator(NOTE)).toHaveCount(0);
    });
  });
