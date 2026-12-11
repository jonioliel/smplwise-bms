import { test, expect, type Browser, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// XBROWSER-FIX-2620 (cross-browser run of 2.61.0, finding D1): on an iPhone the "התקן את Arx באייפון" guide was in the browser's top layer
// (it was drawn by arx-pwa-prompts, lifted for the update card's sake) and lay over the bottom ~170 px of every screen, above open sheets
// too: the user menu's rows and Settings › התראות's buttons could not be pressed. The guide is now arx-pwa-hints, in the page layer: it
// steps aside while a sheet or dialog is open, and the shell keeps the bottom of its page clear of it while it shows. Chromium with an
// iPhone user agent is enough here (the guide is chosen by the user agent); demo mode, no backend.
//   npx playwright test tests/evidence-xbrowser-fix-2620.spec.ts --project=mobile
// SW_SHOTS=1 writes the evidence screenshots to docs/changes/evidence/XBROWSER-FIX-2620/.

const EVIDENCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/changes/evidence/XBROWSER-FIX-2620');
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function shot(page: Page, name: string) {
  if (!process.env.SW_SHOTS) return;
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.mouse.move(1, 1);
  await page.screenshot({ path: path.join(EVIDENCE, `${name}.png`) });
}

async function iphone(browser: Browser, baseURL: string | undefined): Promise<Page> {
  const ctx = await browser.newContext({
    baseURL,
    locale: 'he-IL',
    timezoneId: 'Asia/Jerusalem',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent: IPHONE_UA,
    serviceWorkers: 'block',
  });
  return ctx.newPage();
}

/** What the browser hits at the middle of `el` (through shadow roots): 'hints' when the guide is on top, 'self' when `el` or a part of it is. */
function hitAt(locator: ReturnType<Page['locator']>) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const x = (r.left + r.right) / 2;
    const y = (r.top + r.bottom) / 2;
    let hit: Element | null = document.elementFromPoint(x, y);
    while (hit?.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === hit) break;
      hit = inner;
    }
    for (let n: Node | null = hit; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) {
      if (n === el) return 'self';
      if ((n as Element).tagName === 'ARX-PWA-HINTS') return 'hints';
    }
    return hit ? hit.tagName.toLowerCase() : 'none';
  });
}

/** The guide's place and the page's: the room the guide reserves, the bottom of the shell page's content box, the guide's top edge. */
function geometry(page: Page) {
  return page.evaluate(() => {
    const hints = document.querySelector('arx-pwa-hints')!;
    const main = document.querySelector('sw-app')!.shadowRoot!.querySelector('main')!;
    const m = main.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(main).paddingBlockEnd) || 0;
    const prompts = document.querySelector('arx-pwa-prompts')!;
    return {
      room: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sw-pwa-hint-room')) || 0,
      contentBottom: m.bottom - pad,
      hintTop: hints.getBoundingClientRect().top,
      lifted: hints.hasAttribute('data-lifted') || hints.hasAttribute('popover'),
      promptsBottom: parseFloat(getComputedStyle(prompts).bottom) || 0,
    };
  });
}

test.describe('XBROWSER-FIX-2620: the iPhone install guide', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'mobile', 'its own iPhone context: once is enough');
  });

  test('in the page layer, the page keeps clear of it, and it steps aside while the user menu is open: every row can be pressed', async ({ browser, baseURL }) => {
    const page = await iphone(browser, baseURL);
    await page.goto('/?design=a#/');
    const hint = page.locator('arx-pwa-hints [data-pwa-ios]');
    await expect(hint).toBeVisible();
    await expect(page.locator('arx-pwa-prompts [data-pwa-ios]'), 'no longer drawn by the top-layer prompts').toHaveCount(0);
    await expect.poll(async () => (await geometry(page)).room, { message: 'the guide reserves its room' }).toBeGreaterThan(100);
    const g = await geometry(page);
    expect(g.lifted, 'the guide is not in the top layer').toBe(false);
    expect(g.contentBottom, `the shell's page ends above the guide (${JSON.stringify(g)})`).toBeLessThanOrEqual(g.hintTop + 1);
    expect(g.promptsBottom, 'the update card / offline pill dock sits above the guide').toBeGreaterThanOrEqual(g.room + 7);
    await shot(page, 'ios-hint-home-phone');

    // the user menu (a bottom sheet on the phone): the guide steps aside, every row of it is on top at its middle, and a press works
    await page.locator('sw-app [data-nav-me]').click();
    const menu = page.locator('sw-app sw-user-menu [data-user-menu]');
    await expect(menu).toBeVisible();
    await expect(hint, 'the guide steps aside while the sheet is open').toBeHidden();
    // RELEASE-2620 gate 2620r1: the sheet slides up (a --sw-t-med transform transition); when a busy machine's frames lag, a hit test
    // during the slide finds row 1 still below the viewport ('none'). Hit-test the sheet where it rests.
    await menu.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => undefined))));
    const rows = menu.locator('ul[data-menu-level="main"] > li');
    const n = await rows.count();
    expect(n).toBeGreaterThan(1);
    for (let i = 0; i < n; i++) expect(await hitAt(rows.nth(i)), `row ${i + 1} of the user menu is on top`).toBe('self');
    await shot(page, 'ios-hint-user-menu-phone');
    await page.locator('sw-app sw-user-menu [data-menu-account]').click();
    await expect(page.locator('sw-app sw-user-menu [data-menu-nav-order]'), 'the account level opened by a press').toBeVisible();
    await page.locator('sw-app sw-user-menu [data-menu-nav-order]').click();
    await expect(page.locator('sw-app sw-nav-order li[data-tab]').first(), 'the tab order opened by a press').toBeVisible();
    await expect(hint, 'still aside under the dialog').toBeHidden();
    await page.keyboard.press('Escape');
    await expect(hint, 'back once nothing is open').toBeVisible({ timeout: 5000 });

    // ✕ keeps its behaviour: gone, and not shown again after a reload; the page gets its room back
    await hint.locator('[data-pwa-ios-close]').click();
    await expect(hint).toHaveCount(0);
    await expect.poll(async () => (await geometry(page)).room).toBe(0);
    await page.reload();
    await page.waitForTimeout(500);
    await expect(hint).toHaveCount(0);
    await page.context().close();
  });

  test('Settings › התראות: the buttons at the bottom of the page are not under the guide', async ({ browser, baseURL }) => {
    const page = await iphone(browser, baseURL);
    await page.goto('/?design=a#/system/notifications?section=chan');
    await expect(page.locator('arx-pwa-hints [data-pwa-ios]')).toBeVisible();
    const buttons = page.locator('arx-notifications-settings sw-button');
    await expect(buttons.first()).toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => (await geometry(page)).room).toBeGreaterThan(100);
    // to the end of the page: the last buttons are the ones the guide used to cover
    // (every scroller of the shell's page, through the shadow roots)
    const content = await page.evaluate(() => {
      const main = document.querySelector('sw-app')!.shadowRoot!.querySelector('main')!;
      const walk = (root: Element | ShadowRoot) => {
        for (const el of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
          if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) el.scrollTop = el.scrollHeight;
          if (el.shadowRoot) walk(el.shadowRoot);
        }
      };
      main.scrollTop = main.scrollHeight;
      walk(main);
      const m = main.getBoundingClientRect();
      return { top: m.top, bottom: m.bottom - (parseFloat(getComputedStyle(main).paddingBlockEnd) || 0) };
    });
    await page.waitForTimeout(300);
    const count = await buttons.count();
    let checked = 0;
    for (let i = 0; i < count; i++) {
      const b = buttons.nth(i);
      if (!(await b.isVisible())) continue;
      const box = await b.boundingBox();
      // a button in the page's content box (what lies in the reserved room at the end of the page is empty padding)
      if (!box || box.y + box.height / 2 > content.bottom || box.y + box.height / 2 < content.top) continue;
      expect(await hitAt(b), `button ${i + 1} (${(await b.textContent())?.trim()}) is on top`).toBe('self');
      checked += 1;
    }
    expect(checked, 'buttons checked in view').toBeGreaterThan(0);
    await shot(page, 'ios-hint-settings-notifications-phone');
    await page.context().close();
  });
});
