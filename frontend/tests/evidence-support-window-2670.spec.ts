import { test, expect, type Page } from '@playwright/test';
import { CARD, PAST, SUMMARY, TOKEN, inst, installer, manager, OWN, windowOf, type St } from './support-window-2670-mocks';

// SUPPORT-WINDOW-2670: the installer's support window against a mocked backend (support-window-2670-mocks.ts; invented names, nothing is sent anywhere).
//   A. the manager's card under Settings > users > Arx users: open, the link shown once, the time left, the mark in the page corner, end now;
//   B. the installer's own page on the remote channel: instead of the application, no scrolling, the live picture only when allowed, closed;
//   C. the welcome link shows the user name and fills the sign-in page.
//   npx playwright test tests/evidence-support-window-2670.spec.ts --workers=2        (pictures: the test's output folder)

// a route handler still serving a file when a test ends must not fail it (Playwright: unrouteAll ignoreErrors)
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

const shot = (page: Page, name: string) => page.screenshot({ path: test.info().outputPath(`${name}.png`) });
/** A dialog's own body never scrolls in these sizes. */
const dialogFits = (page: Page, sel: string) => expect.poll(() => page.locator(sel).evaluate((d) => {
  const inner = [...(d.shadowRoot?.querySelectorAll<HTMLElement>('*') ?? [])].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY));
  return inner.map((e) => e.className || e.tagName);
})).toEqual([]);


test('the manager opens a window, sends the link, sees the time left and ends it', async ({ page }) => {
  const st: St = { open: null, recent: [PAST], bodies: [], ended: [] };
  await manager(page, st);
  await expect(page.locator('[data-support-last]')).toContainText('2 כניסות');
  await expect(page.locator('[data-support-mark]')).toHaveCount(0);
  await shot(page, 'card-closed');

  await page.locator('[data-support-new]').click();
  await expect(page.locator('[data-support-dialog] [data-support-name]')).toBeVisible(); // (the sw-dialog host itself has no box)
  await dialogFits(page, '[data-support-dialog]');
  await expect(page.locator('[data-support-live]')).toHaveAttribute('label', /כל המצלמות.*קול/); // every camera, with sound where it is sent
  await expect(page.locator('[data-support-diag-holds]')).toContainText('יומן המערכת'); // what the diagnostics file holds
  await page.locator('[data-support-create]').click();
  await expect(page.locator('[data-support-form-error]')).toBeVisible(); // a name is needed
  expect(st.bodies).toEqual([]);
  await page.locator('[data-support-name]').fill('אלקטרו שרותים');
  await page.locator('[data-support-live]').click();
  await shot(page, 'dialog-open');
  await page.locator('[data-support-create]').click();

  await expect(page.locator('[data-support-link-text]')).toHaveText(`https://site.example/arx/#/welcome?t=${TOKEN}&u=installer-ab12`);
  expect(st.bodies).toEqual([{ name: 'אלקטרו שרותים', duration: '2h', live: true, diagnostics: false }]);
  await dialogFits(page, '[data-support-link]');
  await shot(page, 'link-once');
  await page.locator('[data-support-link] sw-button[slot="footer"]').first().click();
  await expect(page.locator('[data-support-link]')).toHaveCount(0);

  await expect(page.locator('[data-support-left]')).toContainText('1:5');
  await expect(page.locator('[data-support-mark]')).toBeVisible();
  await shot(page, 'card-open');

  await page.locator('[data-support-end]').click();
  await shot(page, 'end-question');
  await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
  await expect(page.locator('[data-support-closed]')).toBeVisible();
  expect(st.ended).toHaveLength(1);
  await expect(page.locator('[data-support-mark]')).toHaveCount(0);
  await page.locator('[data-support-history]').click();
  await expect(page.locator('[data-support-past]')).toHaveCount(2);
  await shot(page, 'history');
});

test('in English, and without the sign-in of the product there is nothing to open', async ({ page }) => {
  await manager(page, { open: windowOf({ live: true, diagnostics: true, signed_in: 1, summary: { ...SUMMARY, sign_ins: 1, checks: 1 } }), recent: [PAST], bodies: [], ended: [] }, { lang: 'en' });
  await expect(page.locator(CARD)).toContainText('Signed in now');
  await expect(page.locator(CARD)).not.toContainText('undefined');
  await shot(page, 'card-open-en');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await manager(page, { open: null, recent: [], bodies: [], ended: [] }, { lang: 'en', signIn: false });
  await expect(page.locator(CARD)).toContainText('turn on Arx users first');
  await expect(page.locator('[data-support-new]')).toHaveCount(0);
});

// ---------------------------------------------------------------- B. the installer

/** Nothing on the page scrolls, and no card is cut. */
async function noScroll(page: Page) {
  const bad = await page.locator('arx-support').evaluate((el) => {
    const r = el.shadowRoot!;
    const grid = r.querySelector<HTMLElement>('.grid')!;
    const box = grid.getBoundingClientRect();
    return {
      page: document.documentElement.scrollHeight > window.innerHeight || document.documentElement.scrollWidth > window.innerWidth,
      host: el.scrollHeight > el.clientHeight + 1,
      cut: [...grid.querySelectorAll('.item')].filter((c) => c.getBoundingClientRect().bottom > box.bottom + 1).length,
    };
  });
  expect(bad).toEqual({ page: false, host: false, cut: 0 });
}

test('the installer gets the support page and nothing else of the product', async ({ page }) => {
  const st = inst({ live: false });
  await installer(page, st);
  const p = page.locator('arx-support');
  await expect(p.locator('[data-support-grid] .item').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('sw-app')).toHaveCount(0);
  await expect(p.locator('[data-support-left]')).toContainText(/1:(29|30)/); // the page's own steady clock counts down from 1:30
  await expect(p.locator('[data-support-state]')).toContainText('2 דורשים בדיקה');
  await expect.poll(() => noScroll(page).then(() => true, () => false)).toBe(true);
  await noScroll(page);
  await shot(page, 'installer-system');

  await p.locator('[data-support-item="k2"]').click();
  await expect(p.locator('[data-support-detail]')).toContainText('המקליט לא ענה');
  await p.locator('[data-support-detail] sw-button[slot="footer"]').click();

  await p.locator('[data-support-tabs]').getByText('מצלמות').click();
  await expect(p.locator('[data-support-item="c1"]')).toBeVisible();
  await noScroll(page);
  const pages = await p.locator('sw-pager').evaluate((e) => (e as HTMLElement & { pages: number }).pages);
  expect(pages).toBeGreaterThan(1); // 32 cameras never fit: pages, not a scroll
  await shot(page, 'installer-cameras');
  await p.locator('[data-support-item="c1"]').click(); // no live picture was allowed: the card only opens its text
  await expect(p.locator('sw-live-player')).toHaveCount(0);
  await p.locator('[data-support-detail] sw-button[slot="footer"]').click();
  expect(st.sockets).toEqual([]);
  expect(st.asked.filter((a) => !OWN.has(a) && !a.includes('brand'))).toEqual([]); // the page itself never asks for something it may not see
});

test('the live picture when it was allowed, and the page says so when the window closes', async ({ page }) => {
  const st = inst({ live: true, diagnostics: true });
  await installer(page, st, { lang: 'en' });
  const p = page.locator('arx-support');
  await expect(p.locator('[data-support-file]')).toBeVisible({ timeout: 30_000 });
  await p.locator('[data-support-tabs]').getByText('Cameras').click();
  await p.locator('[data-support-item="c1"]').click();
  await expect(p.locator('sw-live-player')).toBeVisible();
  await expect.poll(() => st.sockets.length).toBeGreaterThan(0);
  expect(new Set(st.sockets)).toEqual(new Set(['/arx/api/v1/media/live/c1/ws']));
  await shot(page, 'installer-live-en');
  expect(st.asked.filter((a) => !OWN.has(a) && !a.includes('brand') && a !== 'GET health/video')).toEqual([]); // health/video: the player's own read, allowed with the live picture
  st.closed = true; // the manager ended it
  await p.locator('[data-support-watch] sw-button[slot="footer"]').click();
  await p.locator('[data-support-check]').click();
  await expect(p.locator('[data-support-ended]')).toBeVisible();
  await expect(p.locator('[data-support-grid]')).toHaveCount(0); // nothing of the system stays on the screen
  await shot(page, 'installer-closed-en');
});

test('the installer ends the window himself', async ({ page }) => {
  const st = inst();
  await installer(page, st);
  const p = page.locator('arx-support');
  await p.locator('[data-support-finish]').click();
  await page.locator('sw-confirm-dialog [data-confirm-ok]').click();
  await expect(p.locator('[data-support-ended]')).toBeVisible();
  expect(st.asked).toContain('POST support-window/finish');
});

test('the link shows the user name and fills the sign-in page', async ({ page }) => {
  const st = inst();
  st.signedIn = false;
  await installer(page, st, { hash: `#/welcome?t=${TOKEN}&u=installer-ab12` });
  await expect(page.locator('[data-arx-welcome-user]')).toContainText('installer-ab12', { timeout: 30_000 });
  expect(page.url()).not.toContain(TOKEN);
  await shot(page, 'welcome');
  await page.locator('arx-welcome #pw').fill('seven green boats 91');
  await page.locator('arx-welcome #again').fill('seven green boats 91');
  await page.locator('[data-arx-welcome-save]').click();
  await expect(page.locator('arx-login #username')).toHaveValue('installer-ab12');
});
