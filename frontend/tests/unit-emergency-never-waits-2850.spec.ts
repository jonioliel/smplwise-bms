import { expect, test, type Page } from '@playwright/test';
import { EMERGENCY, openScreen, type Mount } from './helpers/operate-once';

// EMERGENCY-NEVER-WAITS-2850 (docs/changes/EMERGENCY-NEVER-WAITS-2850.md): an emergency announcement, an emergency of the doors and disarming are never held up by another
// command, or by an answer that does not come. The real screens on a mocked page with a clock that stands still; nothing is said, locked or disarmed anywhere.
//   npx playwright test -c playwright.unit.config.ts tests/unit-emergency-never-waits-2850.spec.ts
const SIZES = [
  { id: 'phone', touch: true, use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  { id: 'tablet', touch: true, use: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true } },
  { id: 'desktop', touch: false, use: { viewport: { width: 1440, height: 900 } } },
];
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

for (const size of SIZES) {
  test.describe(size.id, () => {
    test.use(size.use);
    test.beforeEach(() => test.skip(['tablet', 'mobile'].includes(test.info().project.name), 'its own three sizes'));
    const spot = async (page: Page, sel: string) => {
      const el = page.locator(sel).first();
      await expect(el).toBeVisible();
      await el.scrollIntoViewIfNeeded();
      const b = (await el.boundingBox())!;
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const at = (page: Page, p: { x: number; y: number }) => (size.touch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
    /** One press, and the time a person takes before the next. */
    const press = async (page: Page, sel: string) => {
      await at(page, await spot(page, sel));
      await page.clock.runFor(1_000);
    };
    /** A request that a press sent has reached the page's network by now. */
    const quiet = (page: Page) => page.waitForTimeout(150);
    const what = (sent: { what: string }[]) => sent.map((x) => x.what);

    // ------------------------------------------------------------------------------------------------------------------- the emergency announcement
    const announce: Mount = { tag: 'devices-announce' };
    const say = (id: string) => `devices-announce [data-announce-emergency-button="${id}"]`;
    const FREE = 'devices-announce [data-announce-emergency-free]';
    const write = async (page: Page) => {
      await page.locator('devices-announce [data-announce-text="he"]').fill('שלום לכולם');
      await page.clock.runFor(100);
    };

    test('announcement: another emergency has no answer', async ({ page }) => {
      const { sent } = await openScreen(page, announce, say('t1'), 'never');
      await press(page, say('t2'));
      await expect(page.locator('devices-announce [data-announce-emergency-going]')).toHaveText('שולח…');
      await press(page, say('t1'));
      await quiet(page);
      expect(what(sent)).toEqual(['emergency t2', 'emergency t1']);
    });

    test('announcement: an ordinary one has no answer', async ({ page }) => {
      const { sent } = await openScreen(page, announce, say('t1'), 'never');
      await write(page);
      await press(page, 'devices-announce [data-announce-send]');
      await press(page, say('t1'));
      await press(page, FREE);
      await quiet(page);
      expect(what(sent)).toEqual(['announcement', 'emergency t1', 'emergency free']);
    });

    test('announcement: a translation has no answer', async ({ page }) => {
      const { sent } = await openScreen(page, announce, say('t1'), 'now');
      let asked = 0;
      await page.route('**/announcements/translate', () => { asked += 1; });
      await write(page);
      await press(page, 'devices-announce [data-announce-translate]');
      await expect.poll(() => asked).toBe(1);
      await press(page, say('t1'));
      await quiet(page);
      expect(what(sent)).toEqual(['emergency t1']);
    });

    test('announcement: the same one again a second later, also when the screen itself is asked', async ({ page }) => {
      const { sent } = await openScreen(page, announce, say('t1'), 'never');
      await press(page, say('t1'));
      await press(page, say('t1'));
      await page.evaluate(() => void (document.querySelector('devices-announce') as unknown as { emergency(id: string): Promise<void> }).emergency('t1'));
      await quiet(page);
      expect(what(sent)).toEqual(['emergency t1', 'emergency t1', 'emergency t1']);
    });

    for (const how of ['held', 'now'] as const)
      test(`announcement: a double tap says it once (${how === 'held' ? 'not answered yet' : 'answered between the taps'})`, async ({ page }) => {
        const { sent } = await openScreen(page, announce, say('t1'), how);
        const p = await spot(page, say('t1'));
        await at(page, p);
        await expect.poll(() => sent.length).toBe(1);
        await quiet(page);
        await page.clock.runFor(120);
        await at(page, p);
        await quiet(page);
        expect(what(sent)).toEqual(['emergency t1']);
      });

    // ------------------------------------------------------------------------------------------------------------------- an emergency of the doors
    const sheet: Mount = { tag: 'door-emergency-sheet', props: { open: true, data: EMERGENCY } };
    const S = 'door-emergency-sheet';
    const HOLD = `${S} door-hold-button[data-em-kind="lock_secure"] button`;
    const YES = `${S} [data-em-confirm]`;
    const UNKNOWN = 'לא ידוע אם הפקודה בוצעה · בדקו במקום לפני שליחה חוזרת';
    const hold = async (page: Page, sel = HOLD) => {
      const p = await spot(page, sel);
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
      await page.clock.runFor(1_700);
      await page.mouse.up();
      await page.clock.runFor(200);
    };

    test('doors: no answer, and after 5 seconds it can be started again', async ({ page }) => {
      const { sent } = await openScreen(page, sheet, HOLD, 'never');
      await hold(page);
      await press(page, YES);
      await expect.poll(() => sent.length).toBe(1);
      await page.clock.runFor(5_000);
      await expect(page.locator(`${S} [data-em-error]`)).toHaveText(UNKNOWN);
      await hold(page);
      await press(page, YES);
      await quiet(page);
      expect(what(sent)).toEqual(['start emergency', 'start emergency']);
    });

    test('doors: a lost answer says that it is not known, and it can be started again at once', async ({ page }) => {
      const { sent } = await openScreen(page, sheet, HOLD, 'lost');
      await hold(page);
      await press(page, YES);
      await expect(page.locator(`${S} [data-em-error]`)).toHaveText(UNKNOWN);
      await hold(page);
      await press(page, YES);
      await quiet(page);
      expect(sent.length).toBe(2);
    });

    test('doors: a late answer shows the doors, and never takes a new press away', async ({ page }) => {
      const w = await openScreen(page, sheet, HOLD, 'held');
      await hold(page);
      await press(page, YES);
      await page.clock.runFor(5_000);
      await hold(page);
      await expect(page.locator(YES)).toBeVisible();
      w.go();
      await quiet(page);
      await expect(page.locator(YES), 'the question of the new press stands').toBeVisible();
      await press(page, YES);
      await expect(page.locator(`${S} [data-em-headline]`)).toBeVisible();
      expect(w.sent.length).toBe(2);
    });

    test('doors: a late answer to the only press shows the doors', async ({ page }) => {
      const w = await openScreen(page, sheet, HOLD, 'held');
      await hold(page);
      await press(page, YES);
      await page.clock.runFor(5_000);
      await expect(page.locator(HOLD)).toBeVisible();
      w.go();
      await expect(page.locator(`${S} [data-em-headline]`)).toBeVisible();
      await expect(page.locator(`${S} [data-em-error]`)).toHaveCount(0);
    });

    test('doors: the question is about the newest hold', async ({ page }) => {
      await openScreen(page, sheet, HOLD, 'now');
      let first = () => undefined as void;
      const waits = new Promise<void>((res) => { first = () => res(); });
      let n = 0;
      await page.route('**/doors/emergency/prepare', async (r) => { if (++n === 1) await waits; await r.fallback(); });
      await hold(page);
      await hold(page, `${S} door-hold-button[data-em-kind="open"] button`);
      const text = page.locator(`${S} [data-em-confirm-text]`);
      await expect(text).toContainText('פתיחת');
      const said = await text.innerText();
      first();
      await quiet(page);
      expect(await text.innerText()).toBe(said);
    });

    // ------------------------------------------------------------------------------------------------------------------- disarming
    const PIN = { arm: 'pin', disarm: 'pin', bypass: 'pin' };
    const alarm = (panel: Record<string, unknown>): Mount => ({ tag: 'security-alarm', panel });
    const OFF = 'security-alarm [data-disarm]';
    const GO = 'security-alarm [data-alarm-confirm]';
    const CODE = 'security-alarm input[data-code]';
    const disarm = async (page: Page, code = false) => {
      await press(page, OFF);
      if (code) await page.locator(CODE).fill('4815');
      await press(page, GO);
    };

    for (const state of ['disarmed', 'arming', 'armed_home'])
      test(`disarming: an arming has no answer, and the panel says ${state}`, async ({ page }) => {
        const { sent } = await openScreen(page, alarm({ state }), 'security-alarm [data-arm="arm_away"]', 'never');
        await press(page, 'security-alarm [data-arm="arm_away"]');
        await disarm(page);
        await quiet(page);
        expect(what(sent)).toEqual(['arm_away', 'disarm']);
      });

    test('disarming: the answer to an arming does not close the code that is being typed', async ({ page }) => {
      const w = await openScreen(page, alarm({ state: 'arming', code: { ...PIN, arm: 'none' } }), OFF, 'held');
      await press(page, 'security-alarm [data-arm="arm_away"]');
      await press(page, OFF);
      await page.locator(CODE).fill('48');
      w.go();
      await quiet(page);
      await expect(page.locator(CODE)).toHaveValue('48');
      await page.locator(CODE).fill('4815');
      await press(page, GO);
      await quiet(page);
      expect(what(w.sent)).toEqual(['arm_away', 'disarm']);
    });

    for (const code of [false, true])
      test(`disarming${code ? ' with a code' : ''}: no answer, and after 5 seconds it can be sent again`, async ({ page }) => {
        const { sent } = await openScreen(page, alarm({ state: 'armed_away', ...(code ? { code: PIN } : {}) }), OFF, 'never');
        await disarm(page, code);
        await expect.poll(() => sent.length).toBe(1);
        await page.clock.runFor(4_600);
        await expect(page.locator('security-alarm')).toContainText('לא ידוע אם הפקודה בוצעה');
        await disarm(page, code);
        await quiet(page);
        expect(what(sent)).toEqual(['disarm', 'disarm']);
      });

    test('disarming: pressed twice, and again while it is on its way, it is sent once', async ({ page }) => {
      const { sent } = await openScreen(page, alarm({ state: 'armed_away' }), OFF, 'held');
      await press(page, OFF);
      const p = await spot(page, GO);
      await at(page, p);
      await page.clock.runFor(120);
      await at(page, p);
      await page.clock.runFor(1_000);
      await at(page, p);
      await quiet(page);
      expect(what(sent)).toEqual(['disarm']);
    });
  });
}
