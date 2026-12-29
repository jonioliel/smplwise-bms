import { expect, test, type Page } from '@playwright/test';
import { openScreen, type How } from './helpers/operate-once';
import { THREE_SIZES, inOneProject } from './helpers/three-sizes';

// REVIEW-FIXES-UI-2850: with two alarm panels, disarming one does not wait for the other. The real screen on a mocked page with a clock that stands still.
//   npx playwright test -c playwright.unit.config.ts tests/unit-disarm-two-panels-2850.spec.ts --workers=1
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const TWO = 'alarm_control_panel.second';
const OFF = 'security-alarm [data-disarm]';
const YES = 'security-alarm [data-alarm-confirm]';
const UNKNOWN = 'לא ידוע אם הפקודה בוצעה';

for (const size of THREE_SIZES)
  test.describe(size.id, () => {
    test.use(size.use);
    inOneProject();

    const press = async (page: Page, sel: string) => { // the first disarming is let go after 5 s without an answer: all of this fits in them
      await page.locator(sel).first().click();
      await page.clock.runFor(300);
    };
    /** Which panels were told to disarm, in order. */
    const start = async (page: Page, how: How) => {
      const told: string[] = [];
      page.on('request', (r) => {
        const m = /\/alarm\/panels\/([^/]+)\/actions$/.exec(new URL(r.url()).pathname);
        if (m) told.push(decodeURIComponent(m[1]));
      });
      const w = await openScreen(page, { tag: 'security-alarm', panel: { state: 'armed_away' }, panels: [{ entity_id: TWO, name: 'לוח שני', state: 'armed_away' }] }, OFF, how);
      const first = (await page.locator('security-alarm [data-alarm-panel]').getAttribute('data-alarm-panel'))!;
      return { ...w, told, first };
    };
    const disarm = async (page: Page) => {
      await press(page, OFF);
      await press(page, YES);
    };
    /** The other panel: the question of this one is closed first, as it stays open until its answer. */
    const show = async (page: Page, id: string) => {
      await press(page, 'security-alarm [data-alarm-dialog] sw-button[variant="ghost"]');
      await press(page, `security-alarm [data-panel="${id}"]`);
    };

    test('the second is disarmed while the first has no answer', async ({ page }) => {
      const w = await start(page, 'never');
      await disarm(page);
      await expect.poll(() => w.told).toEqual([w.first]);
      await show(page, TWO);
      await expect(page.locator(OFF)).not.toHaveAttribute('disabled', '');
      await disarm(page);
      await expect.poll(() => w.told).toEqual([w.first, TWO]);
    });

    test('the same panel still waits for its own answer', async ({ page }) => {
      const w = await start(page, 'never');
      await disarm(page);
      await show(page, TWO);
      await disarm(page);
      await show(page, w.first);
      await expect(page.locator(OFF)).toHaveAttribute('disabled', '');
      expect(w.told).toEqual([w.first, TWO]);
    });

    test('no answer: what is not known names its panel', async ({ page }) => {
      const w = await start(page, 'never');
      const name = await page.locator('security-alarm [data-panel]').first().innerText();
      await disarm(page);
      await show(page, TWO);
      await page.clock.runFor(4_600);
      const toast = page.locator('security-alarm .toast');
      await expect(toast).toContainText(UNKNOWN);
      await expect(toast).toContainText(name.split('·')[0].trim());
      expect(w.told).toEqual([w.first]);
    });

    test('the answer of the first is lost after the second was sent: it is told, by its name', async ({ page }) => {
      const w = await start(page, 'never');
      const name = await page.locator('security-alarm [data-panel]').first().innerText();
      let lose = (): void => undefined;
      const lost = new Promise<void>((r) => (lose = r));
      await page.route(`**/alarm/panels/${w.first}/actions`, async (route) => {
        await lost;
        await route.abort('connectionreset');
      });
      await disarm(page);
      await show(page, TWO);
      await disarm(page);
      await expect.poll(() => w.told).toEqual([w.first, TWO]);
      lose();
      const toast = page.locator('security-alarm .toast');
      await expect(toast).toContainText(UNKNOWN);
      await expect(toast).toContainText(name.split('·')[0].trim());
    });
  });
