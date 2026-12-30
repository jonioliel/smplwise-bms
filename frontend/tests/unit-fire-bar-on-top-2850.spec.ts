import { expect, test, type Page } from '@playwright/test';
import { ORIGIN, serveApp } from './helpers/whole-app';

// FIRE-BAR-ON-TOP-2850 (docs/changes/FIRE-BAR-ON-TOP-2850.md): the red bar of a fire alarm is seen, and can be pressed, over every open window. A modal
// drawer makes everything outside it inert and a dialog paints above every z-index, so the bar lay behind them. The whole application on a mocked
// page, with the labelled demo alarm: no fire detection exists yet.
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(120_000);

const DRAFT = 'טיוטה שלא נשמרה';
const ALARM = '#/devices/synoptic?xsdemo=4&firemock=alarm&xs_fire_ui=1';
const QUIET = '#/devices/synoptic?xsdemo=4&firemock=ok&xs_fire_ui=1';
const bar = (page: Page) => page.locator('[data-fire-bar]');

async function open(page: Page, at: string) {
  await serveApp(page, '2026-12-28T09:00:00Z');
  await page.goto(`${ORIGIN}/${at}`);
  await expect(page.locator('[data-syn-board]')).toBeVisible({ timeout: 60_000 });
}

/** Another demo state on the same screen: the screen reads the address when it draws. */
async function alarm(page: Page, at: string) {
  await page.evaluate((h) => { location.hash = h; dispatchEvent(new Event('resize')); }, at);
}

type What = 'drawer' | 'dialog' | 'dialog in a drawer';
const WINDOWS: What[] = ['drawer', 'dialog', 'dialog in a drawer'];
/** The system's own window, tall enough to fill a phone, with one field that is half filled. */
async function openWindow(page: Page, what: What) {
  await page.evaluate((kind) => {
    type Win = HTMLElement & { open: boolean; modal: boolean; heading: string };
    const make = (tag: string, into: Element) => {
      const w = document.createElement(tag) as Win;
      w.heading = 'טופס';
      if (tag === 'sw-drawer') w.modal = true;
      w.dataset.testWindow = tag;
      into.append(w);
      w.open = true;
      return w;
    };
    const drawer = kind !== 'dialog' ? make('sw-drawer', document.body) : null;
    const top = kind !== 'drawer' ? make('sw-dialog', drawer ?? document.body) : drawer!;
    const field = document.createElement('input');
    field.id = 'draft';
    const tall = document.createElement('div');
    tall.style.blockSize = '1500px';
    top.append(field, tall);
  }, what);
  await page.locator('#draft').focus();
  await page.keyboard.type(DRAFT);
  await page.waitForTimeout(600); // the window has landed
}
const windowsOpen = (page: Page) => page.locator('[data-test-window]').evaluateAll((all) => all.map((w) => (w as HTMLElement & { open: boolean }).open));

/** What a finger meets at the middle of the bar's own words and of its button: the bar, or what lies over it. */
const met = (page: Page) =>
  page.evaluate(() => {
    const deep = (x: number, y: number): Element | null => {
      let e = document.elementFromPoint(x, y);
      while (e?.shadowRoot) {
        const inner = e.shadowRoot.elementFromPoint(x, y);
        if (!inner || inner === e) break;
        e = inner;
      }
      return e;
    };
    const find = (root: ParentNode): Element | null => {
      for (const e of root.querySelectorAll('*')) {
        if (e.matches('[data-fire-bar]')) return e;
        const inner = e.shadowRoot && find(e.shadowRoot);
        if (inner) return inner;
      }
      return null;
    };
    const b = find(document);
    if (!b) return ['no bar'];
    return ['.tx', '.ac'].map((part) => {
      const r = b.querySelector(part)!.getBoundingClientRect();
      const top = deep(r.left + Math.min(r.width / 2, 40), r.top + r.height / 2);
      for (let n: Node | null = top; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) if (n === b) return 'the bar';
      return `${top?.tagName.toLowerCase()}.${top?.className}`;
    });
  });

async function hold(page: Page) {
  const b = (await bar(page).locator('[data-ack-hold]').boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1500);
  await page.mouse.up();
}

/** The head of the window that is on top - its title and its close button - stands below the bar. */
async function headClear(page: Page, what: What) {
  const close = page.locator(what === 'drawer' ? 'sw-drawer[data-test-window] [data-drawer-close]' : 'sw-dialog[data-test-window] header sw-button').first();
  const c = (await close.boundingBox())!;
  const b = (await bar(page).boundingBox())!;
  expect(c.y, 'the close button of the window is below the bar').toBeGreaterThanOrEqual(b.y + b.height - 1);
  const box = (await page.locator(what === 'drawer' ? 'sw-drawer[data-test-window] dialog' : 'sw-dialog[data-test-window] .box').boundingBox())!;
  expect(box.y + box.height, 'the window ends inside the screen').toBeLessThanOrEqual(page.viewportSize()!.height + 1);
}

const SIZES = [
  { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  { name: 'tablet', use: { viewport: { width: 1024, height: 768 }, hasTouch: true } },
  { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
] as const;

for (const size of SIZES)
  test.describe(size.name, () => {
    test.use(size.use);
    test.beforeEach(() => test.skip(['tablet', 'mobile'].includes(test.info().project.name), 'its own three sizes'));

    for (const what of WINDOWS) {
      const all = what === 'dialog in a drawer' ? [true, true] : [true];

      test(`${what} opened during a fire alarm: the bar is over it and can be pressed`, async ({ page }) => {
        await open(page, ALARM);
        await expect(bar(page)).toBeVisible();
        await openWindow(page, what);
        expect(await met(page)).toEqual(['the bar', 'the bar']);
        await headClear(page, what);
        await hold(page);
        await expect(bar(page)).toHaveClass(/ackd/);
        // the window stays, with what was written in it
        expect(await windowsOpen(page)).toEqual(all);
        await expect(page.locator('#draft')).toHaveValue(DRAFT);
        // closed as always, and the bar is on the page again
        await page.locator('#draft').click();
        await page.keyboard.press('Escape');
        await expect.poll(async () => (await windowsOpen(page)).at(-1)).toBe(false);
        await expect.poll(() => met(page)).toEqual(['the bar', 'the bar']);
        await expect(bar(page)).toHaveCount(1);
      });

      test(`${what}: an alarm that begins while it is open is seen, and who writes goes on writing`, async ({ page }) => {
        await open(page, QUIET);
        await expect(bar(page)).toHaveCount(0);
        await openWindow(page, what);
        await alarm(page, ALARM);
        await expect(bar(page)).toBeVisible();
        await expect.poll(() => met(page)).toEqual(['the bar', 'the bar']);
        await headClear(page, what);
        await page.keyboard.type('!');
        await expect(page.locator('#draft')).toHaveValue(`${DRAFT}!`);
        // over: the window takes its whole place again
        await alarm(page, QUIET);
        await expect(bar(page)).toHaveCount(0);
        expect(await windowsOpen(page)).toEqual(all);
        await expect(page.locator('#draft')).toHaveValue(`${DRAFT}!`);
      });

      test(`${what}: Tab reaches the bar, and Escape there leaves the window open`, async ({ page }) => {
        await open(page, ALARM);
        await openWindow(page, what);
        const inBar = () => page.evaluate(() => {
          let a: Element | null = document.activeElement;
          while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
          return !!a && a.matches('[data-ack-hold]');
        });
        let reached = false;
        for (let i = 0; i < 12 && !reached; i++) {
          await page.keyboard.press('Tab');
          reached = await inBar();
        }
        expect(reached, 'Tab came to the acknowledge button').toBe(true);
        await page.keyboard.press('Escape');
        expect(await windowsOpen(page)).toEqual(all);
        await page.keyboard.down('Enter');
        await page.waitForTimeout(1500);
        await page.keyboard.up('Enter');
        await expect(bar(page)).toHaveClass(/ackd/);
        expect(await windowsOpen(page)).toEqual(all);
      });
    }

    test('the automation editor opened during a fire alarm: the bar is over it, and its close button is below', async ({ page }) => {
      await open(page, ALARM);
      await page.evaluate(() => { location.hash = '#/devices/automations/new/edit?kind=automation&xs_fire_ui=1'; });
      const sheet = page.locator('automation-builder dialog.sheet');
      await expect(sheet).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(600); // the window has landed
      await expect.poll(() => met(page)).toEqual(['the bar', 'the bar']);
      const b = (await bar(page).boundingBox())!;
      const close = (await sheet.locator('[data-editor-close]').first().boundingBox())!;
      expect(close.y, 'the close button of the editor is below the bar').toBeGreaterThanOrEqual(b.y + b.height - 1);
      const box = (await sheet.boundingBox())!;
      expect(box.y + box.height, 'the editor ends inside the screen').toBeLessThanOrEqual(page.viewportSize()!.height + 1);
      await hold(page);
      await expect(bar(page)).toHaveClass(/ackd/);
      await expect(sheet).toBeVisible();
    });

    test("the player's panel opened during a fire alarm: the bar is over it and can be pressed", async ({ page }) => {
      await open(page, ALARM);
      await page.evaluate(async () => {
        // the panel is a part of the application that loads on demand: its file is found through the files that name it
        const seen = new Set(['/app.js']);
        for (const f of seen) for (const [, name] of (await (await fetch(f)).text()).matchAll(/"\.\/([\w.-]+\.js)"/g)) seen.add(`/${name}`);
        await import([...seen].find((f) => f.startsWith('/sw-player-pop'))!);
        const button = document.createElement('button');
        button.textContent = 'x';
        button.style.cssText = 'position:fixed;inset-block-start:50%;inset-inline-start:40%';
        const pop = Object.assign(document.createElement('sw-player-pop'), { anchor: button, heading: 'הסבר', open: true });
        pop.append('תוכן');
        document.body.append(button, pop);
      });
      const close = page.locator('sw-player-pop .x');
      await expect(close).toBeVisible();
      await page.waitForTimeout(600); // the panel has landed
      await expect.poll(() => met(page)).toEqual(['the bar', 'the bar']);
      const b = (await bar(page).boundingBox())!;
      expect((await close.boundingBox())!.y, 'the close button of the panel is below the bar').toBeGreaterThanOrEqual(b.y + b.height - 1);
      await hold(page);
      await expect(bar(page)).toHaveClass(/ackd/);
      await expect(close).toBeVisible();
    });

    // the browser gives every press to the element that is in full screen, so the bar is seen there and pressed after leaving it
    test('a picture in full screen: the bar is seen over it', async ({ page }) => {
      await open(page, ALARM);
      await expect(bar(page)).toBeVisible();
      await page.evaluate(() => {
        const d = document.createElement('div');
        d.id = 'full';
        d.style.cssText = 'position:fixed;inset-block-end:0;inset-inline:0;block-size:40px;z-index:2147483001;background:#000';
        d.addEventListener('click', () => void d.requestFullscreen());
        document.body.append(d);
      });
      await page.locator('#full').click();
      await expect.poll(() => page.evaluate(() => document.fullscreenElement?.id)).toBe('full');
      const b = (await bar(page).boundingBox())!;
      const colour = async () => {
        const png = (await page.screenshot({ clip: { x: b.x + 2, y: b.y + 2, width: 4, height: 4 } })).toString('base64');
        return page.evaluate(async (data) => {
          const img = new Image();
          img.src = `data:image/png;base64,${data}`;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = c.height = 4;
          const x = c.getContext('2d')!;
          x.drawImage(img, 0, 0);
          const [r, g] = x.getImageData(1, 1, 1, 1).data;
          return r > g + 60 ? 'red' : `not red: ${r}, ${g}`;
        }, png);
      };
      await expect.poll(colour).toBe('red');
      await page.evaluate(() => document.exitFullscreen());
      await expect.poll(() => met(page)).toEqual(['the bar', 'the bar']);
    });
  });
