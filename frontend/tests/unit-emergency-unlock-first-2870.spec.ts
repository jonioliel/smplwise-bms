import { expect, test, type Page } from '@playwright/test';
import { EMERGENCY, INCIDENT_LOCK, openScreen, type How, type Mount } from './helpers/operate-once';

// EMERGENCY-UNLOCK-FIRST-2870 (docs/changes/EMERGENCY-UNLOCK-FIRST-2870.md): after an emergency lock the screen itself never holds the emergency open back - not in the
// server's ten seconds, not after a refusal, and not while the lock is still being sent. The real sheet on a mocked page with a clock that stands still.
//   npx playwright test -c playwright.unit.config.ts tests/unit-emergency-unlock-first-2870.spec.ts
const SIZES = [
  { id: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  { id: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true } },
  { id: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
];
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const S = 'door-emergency-sheet';
const LOCK = `${S} door-hold-button[data-em-kind="lock_secure"] button`;
const OPEN = `${S} door-hold-button[data-em-kind="open"] button`;
const YES = `${S} [data-em-confirm]`;
const ASK = `${S} [data-em-confirm-text]`;
const HEAD = `${S} [data-em-headline]`;
const sheet: Mount = { tag: S, props: { open: true, data: EMERGENCY } };

for (const size of SIZES) {
  test.describe(size.id, () => {
    test.use(size.use);
    test.beforeEach(() => test.skip(['tablet', 'mobile'].includes(test.info().project.name), 'its own three sizes'));

    /** The clock of the page stands still: what is asked of the server gets the time it needs. */
    const quiet = (page: Page) => page.waitForTimeout(150);
    const down = async (page: Page, sel: string) => {
      const el = page.locator(sel);
      await expect(el).toBeEnabled();
      await el.scrollIntoViewIfNeeded();
      const b = (await el.boundingBox())!;
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
    };
    const hold = async (page: Page, sel: string) => {
      await down(page, sel);
      await page.clock.runFor(1_600);
      await page.mouse.up();
      await expect(page.locator(YES)).toBeVisible();
    };
    /** Which kind each start was asked for, in order. */
    const kinds = async (page: Page) => {
      const seen: string[] = [];
      page.on('request', (r) => { if (r.url().endsWith('/doors/emergency/prepare')) seen.push(String((r.postDataJSON() as { kind: string }).kind)); });
      return seen;
    };
    const lockSent = async (page: Page, how: How) => {
      const w = await openScreen(page, sheet, LOCK, how);
      const asked = await kinds(page);
      await hold(page, LOCK);
      await page.locator(YES).click();
      await expect.poll(() => w.sent.length).toBe(1);
      return { ...w, asked };
    };

    test('the open is sent right after the lock, with no wait of the screen', async ({ page }) => {
      const w = await lockSent(page, 'now');
      await expect(page.locator(HEAD)).toBeVisible();
      await page.evaluate(async ([tag, active]) => {
        const el = document.querySelector(tag as string) as unknown as { open: boolean; data: object; updateComplete: Promise<unknown> };
        el.open = false;
        await el.updateComplete;
        Object.assign(el, { data: { ...el.data, active }, open: true });
        await el.updateComplete;
      }, [S, { ...INCIDENT_LOCK, drill: false }] as const);
      await hold(page, OPEN);
      await page.locator(YES).click();
      await expect.poll(() => w.sent.length).toBe(2);
      expect(w.asked).toEqual(['lock_secure', 'open']);
    });

    test('a refusal for too many starts leaves the button free', async ({ page }) => {
      const w = await lockSent(page, { status: 429, code: 'rate_limited' });
      await expect(page.locator(`${S} [data-em-error]`)).toBeVisible();
      w.how('now');
      await hold(page, OPEN);
      await page.locator(YES).click();
      await expect.poll(() => w.sent.length).toBe(2);
      await expect(page.locator(HEAD)).toBeVisible();
    });

    test('while the lock is still being sent the open can be held and sent', async ({ page }) => {
      const w = await lockSent(page, 'never');
      await expect(page.locator(LOCK), 'the lock is not sent twice').toBeDisabled();
      await expect(page.locator(`${S} [data-em-sending]`)).toHaveText('שולח…');
      w.how('now');
      await hold(page, OPEN);
      await expect(page.locator(ASK)).toContainText('פתיחת');
      await page.locator(YES).click();
      await expect.poll(() => w.sent.length).toBe(2);
      expect(w.asked).toEqual(['lock_secure', 'open']);
      await expect(page.locator(HEAD)).toBeVisible();
      await page.clock.runFor(6_000);
      await expect(page.locator(HEAD), 'the lock that got no answer takes nothing away').toBeVisible();
    });

    test('the end of the wait for the lock never takes the question of the open away', async ({ page }) => {
      await lockSent(page, 'never');
      await hold(page, OPEN);
      await page.clock.runFor(5_000);
      await expect(page.locator(ASK)).toContainText('פתיחת');
    });

    for (const [name, end] of [['the answer to the lock', 'answer'], ['the end of the wait for it', 'late']] as const)
      test(`${name} does not break a hold of the open`, async ({ page }) => {
        const w = await lockSent(page, 'held');
        if (end === 'late') await page.clock.runFor(4_000);
        await down(page, OPEN);
        await page.clock.runFor(700);
        if (end === 'answer') { w.go(); await quiet(page); }
        await page.clock.runFor(900);
        await page.mouse.up();
        await expect(page.locator(ASK)).toContainText('פתיחת');
      });

    test('a hold that was let go after the lock was answered leaves the way to both', async ({ page }) => {
      const w = await lockSent(page, 'held');
      await down(page, OPEN);
      await page.clock.runFor(500);
      w.go();
      await quiet(page);
      await page.mouse.up();
      await page.clock.runFor(100);
      await expect(page.locator(LOCK)).toBeEnabled();
      await expect(page.locator(OPEN)).toBeEnabled();
      await expect(page.locator(`${S} [data-em-sending]`)).toHaveCount(0);
    });

    test('an open that is being sent is not sent twice', async ({ page }) => {
      const w = await openScreen(page, sheet, OPEN, 'never');
      await hold(page, OPEN);
      await page.locator(YES).click();
      await expect.poll(() => w.sent.length).toBe(1);
      await expect(page.locator(OPEN)).toHaveCount(0);
      await expect(page.locator(LOCK)).toHaveCount(0);
    });
  });
}
