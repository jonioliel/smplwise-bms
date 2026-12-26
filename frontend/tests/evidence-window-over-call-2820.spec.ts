import { writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { GATE_CALL, installCallsMock, openApp, type CallsMock } from './incoming-call-mocks';
import { settle } from './helpers/settle';

// WINDOW-OVER-CALL-2820 (docs/changes/WINDOW-OVER-CALL-2820.md): on a phone the card of a call is a sheet at the bottom, where the form of a window is.
// While the card is there the window stands on it. With no card, and on a wider screen, nothing moves.
test.use({ serviceWorkers: 'block' });

type What = 'drawer' | 'dialog' | 'dialog in a drawer' | 'drawer in a dialog';
const ALL: What[] = ['drawer', 'dialog', 'dialog in a drawer', 'drawer in a dialog'];
const card = (page: Page) => page.locator('section[data-incoming-call]');
const phone = (page: Page) => page.viewportSize()!.width <= 600;

/** The system's own windows, with `fields` fields and a button in the footer of the top one. */
async function openWindow(page: Page, what: What, fields: number) {
  await page.evaluate(([kind, n]) => {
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
    const tags = kind === 'drawer' ? ['sw-drawer'] : kind === 'dialog' ? ['sw-dialog'] : kind === 'dialog in a drawer' ? ['sw-drawer', 'sw-dialog'] : ['sw-dialog', 'sw-drawer'];
    let top: Element = document.body;
    for (const tag of tags) top = make(tag, top);
    for (let i = 0; i < n; i++) {
      const field = document.createElement('input');
      field.id = `f${i}`;
      field.style.cssText = 'flex:none;block-size:44px';
      top.append(field);
    }
    const save = document.createElement('button');
    save.id = 'save';
    save.slot = 'footer';
    save.textContent = 'שמירה';
    save.style.blockSize = '44px';
    save.onclick = () => (save.dataset.pressed = '1');
    top.append(save);
  }, [what, fields] as const);
  await expect(page.locator('#f0')).toBeVisible();
  await page.locator('#f0').focus();
  await settle(page);
}

/** The boxes of the open windows and of their parts, in whole pixels. */
const layout = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[data-test-window]')].map((w) => {
  const at = (sel: string) => {
    const r = w.shadowRoot!.querySelector(sel)!.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map(Math.round);
  };
  return { window: w.tagName, box: at(w.tagName === 'SW-DRAWER' ? 'dialog' : '.box'), header: at('header'), body: at('.body'), footer: at('footer') };
}));

async function quietApp(page: Page): Promise<CallsMock> {
  const m = await installCallsMock(page, { media: { gate: 'talk' }, active: { enabled: true, mode: 'everyone', sound: 'silent', sound_reason: null, calls: [] } });
  await openApp(page);
  await expect(page.locator('sw-app wiskey-stations')).toBeVisible({ timeout: 45_000 });
  await expect.poll(() => m.activeReads).toBeGreaterThan(0);
  return m;
}
async function show(page: Page, m: CallsMock, state: 'ringing' | 'in_call' | 'over') {
  m.active.calls = state === 'over' ? [] : [state === 'ringing' ? { ...GATE_CALL } : { ...GATE_CALL, state: 'in_call', answered_by_me: true, answered_at: GATE_CALL.rang_at }];
  m.stations.push();
  if (state === 'over') await expect(card(page)).toHaveCount(0);
  else await expect(card(page)).toHaveAttribute('data-state', state, { timeout: 30_000 });
  await settle(page);
}

for (const what of ALL) {
  for (const fields of [1, 30]) {
    test(`${what}, ${fields} fields: nothing moves without the card, and all is back when it leaves`, async ({ page }, info) => {
      const m = await quietApp(page);
      await openWindow(page, what, fields);
      const before = await layout(page);
      writeFileSync(info.outputPath('layout.json'), JSON.stringify(before)); // compared with the build before this change
      const top = before.at(-1)!;
      if (phone(page)) expect(top.box[1] + top.box[3]).toBe(page.viewportSize()!.height);
      await show(page, m, 'ringing');
      // a wider screen: the card is in its corner, and no window moves for it
      if (!phone(page)) expect(await layout(page)).toEqual(before);
      else expect(await layout(page)).not.toEqual(before);
      await show(page, m, 'over');
      expect(await layout(page)).toEqual(before);
    });

    test(`${what}, ${fields} fields: the form goes on during the call`, async ({ page }, info) => {
      test.skip(!phone(page), 'the card is a bottom sheet on a phone alone');
      const m = await quietApp(page);
      await openWindow(page, what, fields);
      await page.keyboard.type('טיוטה');
      for (const state of ['ringing', 'in_call'] as const) {
        await show(page, m, state);
        const top = (await layout(page)).at(-1)!;
        const y = (await card(page).boundingBox())!.y;
        expect(top.box[1]).toBeGreaterThanOrEqual(0);
        expect(top.box[1] + top.box[3]).toBeLessThanOrEqual(Math.round(y) + 1);
        expect(top.body[3]).toBeGreaterThan(44); // room for a field
        await page.screenshot({ path: info.outputPath(`window-over-call-${what.replaceAll(' ', '-')}-${fields}-${state}.png`) });
        // the first field, the last one and the button under them are pressed as always
        for (const id of ['f0', `f${fields - 1}`]) {
          await page.locator(`#${id}`).click({ timeout: 10_000 });
          await expect(page.locator(`#${id}`)).toBeFocused();
        }
        await page.locator('#save').click({ timeout: 10_000 });
        await expect(page.locator('#save')).toHaveAttribute('data-pressed', '1');
        await page.locator('#save').evaluate((b) => delete b.dataset.pressed);
      }
      await expect(page.locator('#f0')).toHaveValue('טיוטה');
      await card(page).locator('[data-call-hangup]').click({ timeout: 10_000 });
    });

    test(`${what}, ${fields} fields: the field that is written in stays in sight when the keyboard takes its part of the screen`, async ({ page }, info) => {
      test.skip(!phone(page), 'an on-screen keyboard');
      const m = await quietApp(page);
      await openWindow(page, what, fields);
      const last = page.locator(`#f${fields - 1}`);
      await last.click();
      await show(page, m, 'in_call');
      await page.setViewportSize({ width: 390, height: 500 }); // a web view that shrinks for the keyboard
      await settle(page);
      await page.keyboard.type('abc');
      await expect(last).toHaveValue('abc');
      await page.screenshot({ path: info.outputPath(`keyboard-${what.replaceAll(' ', '-')}-${fields}.png`) });
      const seen = await last.evaluate((f) => {
        const r = f.getBoundingClientRect();
        const at = (y: number) => document.elementFromPoint(r.x + r.width / 2, y);
        return [at(r.top + 4), at(r.bottom - 4)].map((e) => e === f);
      });
      expect(seen).toEqual([true, true]);
      await expect(card(page).locator('[data-call-hangup]')).toBeInViewport();
      await page.setViewportSize({ width: 390, height: 844 });
      await show(page, m, 'over');
      const top = (await layout(page)).at(-1)!;
      expect(top.box[1] + top.box[3]).toBe(844);
    });
  }
}

for (const what of ['drawer', 'dialog'] as const) {
  test(`${what}: no door is opened from a low screen without a picture in sight`, async ({ page }, info) => {
    test.skip(!phone(page), 'an on-screen keyboard');
    const m = await quietApp(page);
    await openWindow(page, what, 1);
    for (const state of ['ringing', 'in_call'] as const) {
      await show(page, m, state);
      await expect.poll(() => card(page).locator('.pic img').evaluate((img: HTMLImageElement) => img.naturalWidth), { timeout: 10_000 }).toBeGreaterThan(0); // the picture is on its way at first
      for (const height of [844, 700, 560, 500]) {
        await page.setViewportSize({ width: 390, height });
        await settle(page);
        // what opens the door can be pressed, first the button and then the "yes" of its question - and who stands there is seen
        for (const key of ['[data-call-door="1"]', '[data-call-door-yes]']) {
          const where = `${key}, ${state} at ${height}`;
          if (key === '[data-call-door-yes]') await card(page).locator('[data-call-door="1"]').click({ timeout: 10_000 });
          await card(page).locator(key).click({ trial: true, timeout: 10_000 });
          await settle(page);
          const pic = await card(page).locator('.pic img').evaluate((img: HTMLImageElement) => {
            const r = img.getBoundingClientRect();
            const root = img.getRootNode() as ShadowRoot;
            const free = [[0.1, 0.1], [0.9, 0.1], [0.5, 0.5], [0.1, 0.9], [0.9, 0.9]].every(([x, y]) => root.elementFromPoint(r.x + r.width * x, r.y + r.height * y) === img);
            return { loaded: img.naturalWidth > 0, free, w: r.width, h: r.height, inside: r.top >= 0 && r.bottom <= window.innerHeight };
          });
          expect({ loaded: pic.loaded, free: pic.free, inside: pic.inside }, where).toEqual({ loaded: true, free: true, inside: true });
          expect(pic.w, where).toBeGreaterThanOrEqual(150);
          expect(pic.h, where).toBeGreaterThanOrEqual(84);
        }
        await card(page).locator('[data-call-door-no]').click({ timeout: 10_000 });
        await page.screenshot({ path: info.outputPath(`low-${what}-${state}-${height}.png`) });
      }
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await card(page).locator('[data-call-hangup]').click({ timeout: 10_000 });
  });
}
