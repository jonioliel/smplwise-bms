import { expect, test, type Page } from '@playwright/test';
import { EMERGENCY, openScreen, type How, type Mount } from './helpers/operate-once';

// EMERGENCY-SENDING-FIX-2870 (docs/changes/EMERGENCY-SENDING-FIX-2870.md): an emergency lock that is on its way stays "sending" and shut after the question of an open was
// cancelled or ran out, and its failure is always told. The real sheet on a mocked page with a clock that stands still; nothing is locked or opened anywhere.
//   npx playwright test -c playwright.unit.config.ts tests/unit-emergency-sending-fix-2870.spec.ts
const SIZES = [
  { id: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  { id: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
];
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const S = 'door-emergency-sheet';
const LOCK = `${S} door-hold-button[data-em-kind="lock_secure"] button`;
const OPEN = `${S} door-hold-button[data-em-kind="open"] button`;
const YES = `${S} [data-em-confirm]`;
const ASK = `${S} [data-em-confirm-text]`;
const SENDING = `${S} [data-em-sending]`;
const LOCK_FAILED = `${S} [data-em-lock-error]`;
const HEAD = `${S} [data-em-headline]`;
const REFUSED: How = { status: 429, code: 'rate_limited', held: true };
const REFUSED_WORDS = 'נעילת כל הדלתות: יותר מדי הפעלות בזמן קצר. יש להמתין.';
const UNKNOWN_WORDS = 'נעילת כל הדלתות: לא ידוע אם הפקודה בוצעה · בדקו במקום לפני שליחה חוזרת';
const sheet: Mount = { tag: S, props: { open: true, data: EMERGENCY } };

for (const size of SIZES) {
  test.describe(size.id, () => {
    test.use(size.use);
    test.beforeEach(() => test.skip(['tablet', 'mobile'].includes(test.info().project.name), 'its own sizes'));

    const hold = async (page: Page, sel: string) => {
      const el = page.locator(sel);
      await expect(el).toBeEnabled();
      await el.scrollIntoViewIfNeeded();
      const b = (await el.boundingBox())!;
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await page.clock.runFor(1_600);
      await page.mouse.up();
    };
    /** The lock was confirmed and has no answer yet, and the question of the open is on the sheet. `lives`: how long that question is good for. */
    const asked = async (page: Page, how: How, lives?: number) => {
      const w = await openScreen(page, sheet, LOCK, how);
      await hold(page, LOCK);
      await page.locator(YES).click();
      await expect.poll(() => w.sent.length).toBe(1);
      await expect(page.locator(SENDING)).toBeVisible();
      if (lives !== undefined) {
        const now = await page.evaluate(() => Date.now());
        await page.route('**/doors/emergency/prepare', async (route) => {
          const body = route.request().postDataJSON() as { kind: string; action: string; drill: boolean };
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ confirm_token: 'tok_SAMPLE_not_a_secret', expires_at: new Date(now + 1_600 + lives).toISOString(),
            doors: 4, kind: body.kind, action: body.action, drill: !!body.drill, scope_type: 'installation', scope_id: '*', scope_name: 'כל ההתקנה' }) });
        });
      }
      await hold(page, OPEN);
      await expect(page.locator(ASK)).toContainText('פתיחת');
      return w;
    };
    const cancel = (page: Page) => page.locator(`${S} [data-em-cancel]`).click();
    const stillGoing = async (page: Page) => {
      await expect(page.locator(SENDING)).toHaveText('שולח…');
      await expect(page.locator(LOCK), 'the lock that is on its way is not sent twice').toBeDisabled();
      await expect(page.locator(OPEN), 'the open is never held back').toBeEnabled();
    };
    const refusalTold = async (page: Page) => {
      await expect(page.locator(LOCK_FAILED)).toHaveText(REFUSED_WORDS);
      await expect(page.locator(SENDING)).toHaveCount(0);
      await expect(page.locator(LOCK)).toBeEnabled();
      await expect(page.locator(OPEN)).toBeEnabled();
    };

    test('the open is cancelled, then the lock is refused', async ({ page }) => {
      const w = await asked(page, REFUSED);
      await cancel(page);
      await stillGoing(page);
      w.go();
      await refusalTold(page);
      expect(w.sent.length).toBe(1);
    });

    test('the question of the open runs out, then the lock is refused', async ({ page }) => {
      const w = await asked(page, REFUSED, 1_000);
      await page.clock.runFor(1_600);
      await expect(page.locator(ASK)).toHaveCount(0);
      await expect(page.locator(`${S} [data-em-error]`)).toHaveText('פג תוקף האישור. יש להתחיל שוב.');
      await stillGoing(page);
      w.go();
      await refusalTold(page);
    });

    test('the open is cancelled, and the lock gets no answer', async ({ page }) => {
      await asked(page, 'never');
      await cancel(page);
      await stillGoing(page);
      await page.clock.runFor(5_000);
      await expect(page.locator(LOCK_FAILED)).toHaveText(UNKNOWN_WORDS);
      await expect(page.locator(SENDING)).toHaveCount(0);
      await expect(page.locator(LOCK), 'an emergency never waits: the way back is there').toBeEnabled();
    });

    test('the open is cancelled, then the lock is done: its doors are shown', async ({ page }) => {
      const w = await asked(page, 'held');
      await cancel(page);
      await stillGoing(page);
      w.go();
      await expect(page.locator(HEAD)).toBeVisible();
      await expect(page.locator(LOCK_FAILED)).toHaveCount(0);
    });

    for (const [name, how, words] of [['is refused', REFUSED, REFUSED_WORDS], ['gets no answer', 'never', UNKNOWN_WORDS]] as const)
      test(`the lock ${name} beside the question of the open: it is told, and the question stays`, async ({ page }) => {
        const w = await asked(page, how);
        if (how === 'never') await page.clock.runFor(4_000);
        else w.go();
        await expect(page.locator(LOCK_FAILED)).toHaveText(words);
        await expect(page.locator(ASK)).toContainText('פתיחת');
        w.how('now');
        await page.locator(YES).click();
        await expect.poll(() => w.sent.length).toBe(2);
        await expect(page.locator(HEAD)).toBeVisible();
      });

    test('the way to the open fails: the lock is still being sent', async ({ page }) => {
      const w = await openScreen(page, sheet, LOCK, REFUSED);
      await hold(page, LOCK);
      await page.locator(YES).click();
      await expect.poll(() => w.sent.length).toBe(1);
      await page.route('**/doors/emergency/prepare', (route) => route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ code: 'x', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }) }));
      await hold(page, OPEN);
      await expect(page.locator(`${S} [data-em-error]`)).toBeVisible();
      await stillGoing(page);
      w.go();
      await refusalTold(page);
    });

    // REVIEW-FIXES-2870: a lock that is done after the question of the open ran out, or could not be asked
    const LOCK_DONE = `${S} [data-em-lock-done]`;
    const DONE_WORDS = /^נעילת כל הדלתות: .*אושרו 1 מתוך 1 דלתות$/;
    const doneTold = async (page: Page) => {
      await expect(page.locator(LOCK_DONE)).toHaveText(DONE_WORDS);
      await expect(page.locator(SENDING)).toHaveCount(0);
      await expect(page.locator(HEAD), 'it is not shown as the result of the open').toHaveCount(0);
      await expect(page.locator(OPEN), 'the open can be started again').toBeEnabled();
    };

    test('the question of the open runs out, then the lock is done: it is told by name, and so is the open', async ({ page }) => {
      const w = await asked(page, 'held', 1_000);
      await page.clock.runFor(1_600);
      await stillGoing(page);
      w.go();
      await doneTold(page);
      await expect(page.locator(`${S} [data-em-error]`)).toHaveText('פג תוקף האישור. יש להתחיל שוב.');
      await hold(page, OPEN);
      await expect(page.locator(LOCK_DONE)).toHaveCount(0);
    });

    test('the question runs out, the lock is told as not known, and then its answer comes', async ({ page }) => {
      const w = await asked(page, 'held', 1_000);
      await page.clock.runFor(5_000);
      await expect(page.locator(LOCK_FAILED)).toHaveText(UNKNOWN_WORDS);
      w.go();
      await doneTold(page);
      await expect(page.locator(LOCK_FAILED)).toHaveCount(0);
    });

    test('the way to the open fails, then the lock is done: both are told', async ({ page }) => {
      const w = await openScreen(page, sheet, LOCK, 'held');
      await hold(page, LOCK);
      await page.locator(YES).click();
      await expect.poll(() => w.sent.length).toBe(1);
      await page.route('**/doors/emergency/prepare', (route) => route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ code: 'x', user_message: 'x', retryable: false, correlation_id: 'c', details: {} }) }));
      await hold(page, OPEN);
      await expect(page.locator(`${S} [data-em-error]`)).toBeVisible();
      w.go();
      await doneTold(page);
      await expect(page.locator(`${S} [data-em-error]`), 'what went wrong with the open is not taken away').toBeVisible();
    });

    for (const [name, how, words] of [['is refused', REFUSED, REFUSED_WORDS], ['gets no answer', 'never', UNKNOWN_WORDS]] as const)
      test(`the open is done while the lock is on its way: the sheet is closed only after the lock ${name}`, async ({ page }) => {
        const w = await asked(page, how);
        w.how('now');
        await page.locator(YES).click();
        await expect(page.locator(HEAD)).toBeVisible();
        const close = page.locator(`${S} [data-em-step="result"] .actions button`);
        await expect(close).toBeDisabled();
        if (how === 'never') await page.clock.runFor(5_000);
        else w.go();
        await expect(page.locator(LOCK_FAILED)).toHaveText(words);
        await expect(close, 'the sheet is never held shut for good').toBeEnabled();
        const closed = page.evaluate((s) => new Promise<boolean>((done) => document.querySelector(s)!.addEventListener('close', () => done(true), { once: true })), S);
        await close.click();
        expect(await closed).toBe(true);
      });
  });
}
