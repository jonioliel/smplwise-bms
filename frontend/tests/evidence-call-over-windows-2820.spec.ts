import { expect, test, type Page } from '@playwright/test';
import { GATE_CALL, installCallsMock, openApp, type CallsMock } from './incoming-call-mocks';
import { settle } from './helpers/settle';

// CALL-OVER-DRAWER-2820 (docs/changes/CALL-OVER-DRAWER-2820.md): a modal drawer makes everything outside it inert and a dialog paints above every
// z-index, so a call that rang while one was open lay behind it: heard, and not to be answered. The card goes into the window that is open; the form
// in it stays, and the keys of each stay its own.
test.use({ serviceWorkers: 'block' });

const DRAFT = 'טיוטה שלא נשמרה';
const card = (page: Page) => page.locator('section[data-incoming-call]');
const deepFocus = (page: Page) => page.evaluate(() => {
  let a = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  let host: Node | null = a;
  while (host && !(host instanceof HTMLElement && host.matches('section[data-incoming-call]'))) host = host.parentNode ?? (host as ShadowRoot).host ?? null;
  return { id: a?.id ?? '', inCard: !!host };
});

type What = 'drawer' | 'dialog' | 'dialog in a drawer';
/** The system's own window over the stations screen, with one field that is half filled. */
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
    top.append(field);
  }, what);
  const field = page.locator('#draft');
  await field.focus(); // on a phone the card may lie over it
  await field.pressSequentially(DRAFT);
  await expect(field).toBeFocused();
  return field;
}

/** The app with no call, a window with a draft, and then the gate rings. */
async function rings(page: Page, what: What): Promise<CallsMock> {
  const m = await installCallsMock(page, { media: { gate: 'talk' }, active: { enabled: true, mode: 'everyone', sound: 'silent', sound_reason: null, calls: [] } });
  await openApp(page);
  await expect(page.locator('sw-app wiskey-stations')).toBeVisible({ timeout: 45_000 });
  await expect.poll(() => m.activeReads).toBeGreaterThan(0);
  await openWindow(page, what);
  m.active.calls = [{ ...GATE_CALL }];
  m.stations.push();
  await expect(card(page)).toBeVisible({ timeout: 30_000 });
  return m;
}
const said = (page: Page) => {
  const list: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && /intercom\/stations\/gate\/call$/.test(r.url())) list.push((r.postDataJSON() as { command: string }).command);
  });
  return list;
};
const windowsOpen = (page: Page) => page.locator('[data-test-window]').evaluateAll((all) => all.map((w) => (w as HTMLElement & { open: boolean }).open));

for (const what of ['drawer', 'dialog', 'dialog in a drawer'] as const) {
  const open = what === 'dialog in a drawer' ? [true, true] : [true];

  test(`${what}: a call is answered and hung up over it, and the form stays`, async ({ page }, info) => {
    const sent = said(page);
    const m = await rings(page, what);
    // who writes goes on writing: the call takes no focus
    await page.keyboard.type('!');
    await expect(page.locator('#draft')).toHaveValue(`${DRAFT}!`);
    await settle(page);
    const box = (await card(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
    await page.screenshot({ path: info.outputPath(`call-over-${what.replaceAll(' ', '-')}-${info.project.name}.png`) });

    await card(page).locator('[data-call-answer]').click({ timeout: 10_000 });
    await expect.poll(() => sent).toEqual(['answer']);
    m.active.calls = [{ ...GATE_CALL, state: 'in_call', answered_by_me: true, answered_at: GATE_CALL.rang_at }];
    m.stations.push();
    await expect(card(page)).toHaveAttribute('data-state', 'in_call');
    await expect(page.locator('#draft')).toHaveValue(`${DRAFT}!`);
    await settle(page);
    await page.screenshot({ path: info.outputPath(`in-call-over-${what.replaceAll(' ', '-')}-${info.project.name}.png`) });
    await card(page).locator('[data-call-hangup]').click({ timeout: 10_000 });
    await expect.poll(() => sent).toEqual(['answer', 'hangUp']);
    m.active.calls = [];
    m.stations.push();
    await expect(card(page)).toHaveCount(0);

    expect(await windowsOpen(page)).toEqual(open);
    await expect(page.locator('#draft')).toHaveValue(`${DRAFT}!`);
    // the window is whole: the field that was written in has the focus again, and Escape closes the window as always
    await expect(page.locator('#draft')).toBeFocused();
    await page.locator('#draft').click({ timeout: 10_000 }); // nothing lies over it any more
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await windowsOpen(page)).at(-1)).toBe(false);
  });

  test(`${what}: the keyboard reaches the call, and its Escape leaves the window open`, async ({ page }) => {
    const sent = said(page);
    await rings(page, what);
    const stops: boolean[] = [];
    for (let i = 0; i < 24; i++) {
      await page.keyboard.press('Tab');
      stops.push((await deepFocus(page)).inCard);
    }
    // the ring of the window goes through the call - all of its controls, one after the other - and out of it
    expect(stops.filter(Boolean).length).toBeGreaterThan(4);
    expect(stops).toContain(false);
    expect(stops.join().includes('true,true,true,true')).toBe(true);
    await card(page).locator('[data-call-answer]').evaluate((b) => (b.shadowRoot!.querySelector('button') as HTMLButtonElement).focus());
    expect((await deepFocus(page)).inCard).toBe(true);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    expect(await windowsOpen(page)).toEqual(open);
    await page.keyboard.press('Enter');
    await expect.poll(() => sent).toEqual(['answer']);
    expect(await windowsOpen(page)).toEqual(open);
    await expect(page.locator('#draft')).toHaveValue(DRAFT);
  });

  test(`${what}: closed while it rings, the call is back over the page`, async ({ page }) => {
    const sent = said(page);
    await rings(page, what);
    await page.locator('#draft').focus(); // on a phone the card lies over it
    for (const _ of open) await page.keyboard.press('Escape');
    await expect.poll(() => windowsOpen(page)).toEqual(open.map(() => false));
    await expect(page.locator('sw-app sw-incoming-call section[data-incoming-call]')).toBeVisible();
    await card(page).locator('[data-call-reject]').click({ timeout: 10_000 });
    await expect.poll(() => sent).toEqual(['reject']);
  });
}

test('a call that is hidden while it rings leaves the field under it free, with what was written', async ({ page }) => {
  const sent = said(page);
  await rings(page, 'dialog');
  await card(page).locator('[data-call-hide]').click({ timeout: 10_000 });
  await expect(card(page)).toHaveCount(0);
  await page.locator('#draft').click({ timeout: 10_000 });
  await page.keyboard.press('End');
  await page.keyboard.type('!');
  await expect(page.locator('#draft')).toHaveValue(`${DRAFT}!`);
  expect(await windowsOpen(page)).toEqual([true]);
  expect(sent).toEqual([]);
});

test('a window that opens while it rings takes the call in, and one that leaves the page gives it back', async ({ page }) => {
  const sent = said(page);
  await installCallsMock(page, { media: { gate: 'talk' } });
  await openApp(page);
  await expect(card(page)).toBeVisible({ timeout: 45_000 });
  await openWindow(page, 'dialog in a drawer');
  await card(page).locator('[data-call-door="1"]').click({ timeout: 10_000 });
  await expect(card(page).locator('[data-call-door-ask]')).toBeVisible();
  await page.locator('[data-test-window="sw-drawer"]').evaluate((w) => w.remove());
  await expect(page.locator('sw-app sw-incoming-call [data-call-door-ask]')).toBeVisible(); // the same card, with its open question
  await card(page).locator('[data-call-door-no]').click({ timeout: 10_000 });
  await card(page).locator('[data-call-hide]').click({ timeout: 10_000 });
  await expect(card(page)).toHaveCount(0);
  expect(sent).toEqual([]);
});

test('a drawer that the browser closed by itself does not take the call', async ({ page }) => {
  const sent = said(page);
  const m = await installCallsMock(page, { media: { gate: 'talk' }, active: { enabled: true, mode: 'everyone', sound: 'silent', sound_reason: null, calls: [] } });
  await openApp(page);
  await expect(page.locator('sw-app wiskey-stations')).toBeVisible({ timeout: 45_000 });
  await openWindow(page, 'drawer');
  await page.locator('[data-test-window]').evaluate((w) => w.shadowRoot!.querySelector('dialog')!.close()); // "back" on a phone, with no cancel first
  await expect.poll(() => windowsOpen(page)).toEqual([false]);
  m.active.calls = [{ ...GATE_CALL }];
  m.stations.push();
  await expect(card(page)).toBeVisible({ timeout: 30_000 });
  await card(page).locator('[data-call-reject]').click({ timeout: 10_000 });
  await expect.poll(() => sent).toEqual(['reject']);
});

test('over a question of the system: Enter and Escape on the call answer the call alone', async ({ page }) => {
  const sent = said(page);
  await installCallsMock(page, { media: { gate: 'talk' } });
  await openApp(page);
  await expect(card(page)).toBeVisible({ timeout: 45_000 });
  await page.evaluate(() => (window.location.hash = '#/investigate/cases')); // a screen that asks such questions
  await page.waitForFunction(() => !!customElements.get('sw-confirm-dialog'), null, { timeout: 45_000 });
  await expect(card(page)).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { answers: boolean[] };
    w.answers = [];
    const q = document.createElement('sw-confirm-dialog') as HTMLElement & { options: unknown; resolver: (ok: boolean) => void; open: boolean };
    q.options = { body: 'למחוק?' };
    q.resolver = (ok) => w.answers.push(ok);
    document.body.append(q);
    q.open = true;
  });
  await expect(page.locator('[data-confirm-text]')).toBeVisible();
  await settle(page);
  await card(page).locator('[data-call-answer]').evaluate((b) => (b.shadowRoot!.querySelector('button') as HTMLButtonElement).focus());
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await expect.poll(() => sent).toEqual(['answer']);
  expect(await page.evaluate(() => (window as unknown as { answers: boolean[] }).answers)).toEqual([]);
  await expect(page.locator('[data-confirm-text]')).toBeVisible();
});
