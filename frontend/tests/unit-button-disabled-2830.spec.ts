import { test, expect, type Locator, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// BUTTON-DISABLED-2830: <sw-button> is the element a screen listens to, and on a phone a form stretches it to its own width while the button that is
// drawn inside stays as wide as its label. A disabled native button takes no press; the element around it did, so a press beside a button
// that was off saved the form. The element is bundled as it is and pressed on a page of its own, by finger on a phone and by mouse on a desk.
//   npx playwright test -c playwright.unit.config.ts tests/unit-button-disabled-2830.spec.ts
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test/';
const BODY = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title></head><body>
  <div id="sheet" style="padding:24px">
    <form id="form"><input id="name" aria-label="שם" />
      <div style="display:flex;flex-wrap:wrap"><sw-button id="save" variant="primary" style="flex:1 1 100%">שמירה</sw-button></div>
    </form>
    <button id="after">אחרי</button>
  </div></body></html>`;

let bundled = '';
async function open(page: Page, o: { disabled: boolean; submit?: boolean }): Promise<Locator> {
  bundled ||= (await build({
    stdin: { contents: "import './sw-button';", resolveDir: path.join(HERE, '../src/components'), loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'),
  })).outputFiles[0].text;
  await page.route(`${ORIGIN}**`, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: BODY }));
  await page.goto(ORIGIN);
  await page.addScriptTag({ content: bundled, type: 'module' });
  await page.evaluate(async ({ disabled, submit }) => {
    const heard: string[] = ((window as unknown as { heard: string[] }).heard = []);
    const save = document.querySelector('sw-button')!;
    save.disabled = disabled;
    if (submit) save.type = 'submit';
    save.addEventListener('click', () => heard.push('save'));
    document.getElementById('sheet')!.addEventListener('click', () => heard.push('sheet'));
    document.getElementById('form')!.addEventListener('submit', (e) => { e.preventDefault(); heard.push('submit'); });
    await save.updateComplete;
  }, o);
  return page.locator('#save');
}
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: string[] }).heard);
const drawn = (page: Page) => page.getByRole('button', { name: 'שמירה' });

/** Presses the middle of the empty part of the element: right to left, so at its left end. */
async function pressBeside(page: Page, touch: boolean) {
  const host = (await page.locator('#save').boundingBox())!;
  const inner = (await drawn(page).boundingBox())!;
  expect(inner.x - host.x, 'the element is wider than the button that is drawn').toBeGreaterThan(40);
  const at = [host.x + (inner.x - host.x) / 2, host.y + host.height / 2] as const;
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, at), 'nothing under the element is pressed instead').toBe('save');
  if (touch) await page.touchscreen.tap(...at);
  else await page.mouse.click(...at);
}

for (const [size, use, touch] of [
  ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, true],
  ['desk', { viewport: { width: 1440, height: 900 } }, false],
] as const) {
  test.describe(size, () => {
    test.use(use);

    test('a press beside a button that is off does nothing, here or around it', async ({ page }) => {
      await open(page, { disabled: true });
      await pressBeside(page, touch);
      expect(await heard(page)).toEqual([]);
    });

    // each way in on its own: the label is the screen's own content, so a press on it starts outside the native button
    for (const [what, label] of [['a word of its own element', '<span>שמירה</span>'], ['plain text', 'שמירה']] as const) {
      test(`a press on the label of a button that is off does nothing: ${what}`, async ({ page }) => {
        const save = await open(page, { disabled: true });
        await save.evaluate((el: HTMLElement, html: string) => (el.innerHTML = html), label);
        const inner = (await drawn(page).boundingBox())!;
        const at = [inner.x + inner.width / 2, inner.y + inner.height / 2] as const;
        if (touch) await page.touchscreen.tap(...at);
        else await page.mouse.click(...at);
        expect(await heard(page)).toEqual([]);
      });
    }

    test('a press from the code on a button that is off does nothing', async ({ page }) => {
      const save = await open(page, { disabled: true });
      await save.evaluate((el: HTMLElement) => el.click());
      expect(await heard(page)).toEqual([]);
    });

    test('a button that is on is pressed once, and again after it was off', async ({ page }) => {
      const save = await open(page, { disabled: false });
      await drawn(page).click();
      expect(await heard(page)).toEqual(['save', 'sheet']);
      await save.evaluate(async (el: HTMLElementTagNameMap['sw-button']) => { el.disabled = true; await el.updateComplete; });
      await pressBeside(page, touch);
      expect(await heard(page)).toEqual(['save', 'sheet']);
      await save.evaluate(async (el: HTMLElementTagNameMap['sw-button']) => { el.disabled = false; await el.updateComplete; });
      await drawn(page).click();
      expect(await heard(page)).toEqual(['save', 'sheet', 'save', 'sheet']);
    });
  });
}

test('the keyboard and a screen reader: a button that is off is said so and skipped, one that is on answers Enter and Space', async ({ page }) => {
  const save = await open(page, { disabled: true });
  await expect(drawn(page)).toBeDisabled();
  await page.locator('#name').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#after')).toBeFocused();
  await save.evaluate(async (el: HTMLElementTagNameMap['sw-button']) => { el.disabled = false; await el.updateComplete; });
  await expect(drawn(page)).toBeEnabled();
  await page.keyboard.press('Shift+Tab');
  await expect(drawn(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  expect(await heard(page)).toEqual(['save', 'sheet', 'save', 'sheet']);
});

test('a submit button sends its form once, and sends nothing while it is off', async ({ page }) => {
  const save = await open(page, { disabled: true, submit: true });
  await pressBeside(page, false);
  await save.evaluate((el: HTMLElement) => el.click());
  expect(await heard(page)).toEqual([]);
  await save.evaluate(async (el: HTMLElementTagNameMap['sw-button']) => { el.disabled = false; await el.updateComplete; });
  await drawn(page).click();
  expect((await heard(page)).filter((h) => h === 'submit')).toEqual(['submit']);
});
