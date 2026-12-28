import { expect, test, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRONT_SETTLE_MS } from '../src/components/incoming-call-logic';
import { mockFavs } from './home-favorites-2500-mocks';
import { mockHome, overview, type HomeMock } from './home-simple-mocks';
import { installCallsMock } from './incoming-call-mocks';
import { NOW_ISO } from './wiskey-stations-mocks';

// HOME-CONFIRM-DOUBLE-2830 (docs/changes/HOME-CONFIRM-DOUBLE-2830.md): a "yes" counts only once its question has stood on the screen for the settle time of the call
// screen: in the home interface, on its call sheet and on the staff call card. Before, the second tap of a double tap could answer a question the first one opened.
// The whole application, bundled with esbuild, on a mocked page (no backend, no dev server; nothing is opened or armed anywhere). The page's clock stands still
// between the taps, so a slow machine changes nothing.
//   npx playwright test -c playwright.unit.config.ts tests/unit-home-confirm-double-2830.spec.ts
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'http://arx.test';
const SIZES = [
  { id: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  { id: 'tablet', use: { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true } },
  { id: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
];
test.use({ serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
test.setTimeout(90_000);

const bundled = new Map<string, string>();
/** The files of the application by address; in parts, because modules that wait for one another do not start inside one file. */
async function bundle(): Promise<Map<string, string>> {
  if (!bundled.size)
    for (const f of (await build({
      entryPoints: { app: path.join(HERE, '../src/main.ts') },
      bundle: true, splitting: true, outdir: HERE, write: false, format: 'esm', platform: 'browser', target: 'es2022', tsconfig: path.join(HERE, '../tsconfig.json'), logLevel: 'error',
      loader: { '.glb': 'empty', '.png': 'empty', '.jpg': 'empty', '.svg': 'text', '.css': 'text', '.woff2': 'empty', '.hdr': 'empty', '.ktx2': 'empty', '.wasm': 'empty' },
      define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false', __ARX_BUILD__: '"test"' },
    })).outputFiles) bundled.set(`/${path.basename(f.path)}`, f.text);
  return bundled;
}
/** The page and its script; the mocks a case installs after this answer the API. */
async function serve(page: Page, clock = true) {
  const files = await bundle();
  const css = readFileSync(path.join(HERE, '../src/styles/base.css'), 'utf8');
  if (clock) await page.clock.install({ time: new Date(NOW_ISO) });
  await page.routeWebSocket(/.*/, () => undefined);
  await page.route(`${ORIGIN}/**`, (r) => {
    const p = new URL(r.request().url()).pathname;
    if (files.has(p)) return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: files.get(p)! });
    if (p === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><script type="module" src="app.js"></script></head><body><sw-app></sw-app></body></html>` });
    return r.fulfill({ status: 404, body: '' });
  });
}
/** Stops the page's clock: from here only `stand` moves it. */
const still = async (page: Page) => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10_000);
/** The question stands on the screen for the whole settle time. */
const stand = (page: Page) => page.clock.runFor(FRONT_SETTLE_MS);

async function noCode(page: Page, state: string) {
  await page.route('**/api/v1/alarm/panels', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
    panels: [{ entity_id: 'alarm_control_panel.house', name: 'אזעקת הבית', platform: null, integration: '', integration_note: '', config_entry_id: null, state, available: true, fresh: true, last_changed: null, changed_by: null,
      arm_modes: ['arm_home', 'arm_away', 'arm_night'], features_reported: true, code_format: null, code_arm_required: false, needs_code_arm: false, needs_code_disarm: false, area_name: null, open_sensors: [], bypassed_sensors: [],
      zones: [], unpaired_controls: [], ready: { ready: true, open: [], faults: [] }, can: { arm: true, disarm: true, bypass: false, restore: false }, panel_code_set: false, code: { arm: 'none', disarm: 'none', bypass: 'none' } }],
    counts: { panels: 1, zones: 0, open: 0, bypassed: 0, faults: 0 }, channel: 'local', remote: { control: true, disarm: true, codeless: true }, code_mode: 'off', me: { arm_policy: 'no_code', disarm_policy: 'no_code', pin_set: false }, can_configure: false,
  }) }));
}
const physical = (m: HomeMock) => m.calls.flatMap((c) => {
  const b = (c.body ?? {}) as { action?: string; allowed_action_id?: string; lock?: number };
  if (c.path === 'alarm/actions') return [b.action!];
  if (c.path === 'intercom/release') return [`release ${b.lock}`];
  return c.path.startsWith('ha/entities/lock.') ? [`${c.path.split('/')[2]} ${b.allowed_action_id}`] : [];
});

type Case = { id: string; hash: string; opener: string; yes: string; no: string; want: string; mock: (page: Page) => Promise<() => string[]> };
const act = (name: string) => `sw-home [data-act="${name}"]`;
const NO = 'sw-home .dlg-acts [data-act="close"]';
const onHome = (state = 'disarmed', ringing = false) => async (page: Page) => {
  const m = await mockHome(page, { ringing });
  await noCode(page, state);
  return () => physical(m);
};
const CASES: Case[] = [
  { id: 'open a door', hash: '#/home/doors', opener: act('doorAsk'), yes: act('doorOpen'), no: NO, want: 'lock.front lock.unlock', mock: onHome() },
  { id: 'arm', hash: '#/home/security', opener: act('almArm'), yes: act('askYes'), no: NO, want: 'arm_away', mock: onHome() },
  { id: 'disarm', hash: '#/home/security', opener: act('almDisarm'), yes: act('askYes'), no: NO, want: 'disarm', mock: onHome('armed_away') },
  { id: 'open from the call sheet of the home', hash: '#/home/r/home', opener: 'sw-home-call [data-call-door]', yes: 'sw-home-call [data-call-door-yes]', no: 'sw-home-call [data-call-door-no]', want: 'release 0', mock: onHome('disarmed', true) },
  { id: 'open from the staff call card', hash: '#/system/about', opener: 'sw-incoming-call [data-call-door="1"] button', yes: 'sw-incoming-call [data-call-door-yes] button', no: 'sw-incoming-call [data-call-door-no] button', want: 'released',
    mock: async (page) => { const m = await installCallsMock(page); return () => m.stations.released.map(() => 'released'); } },
];
const spot = async (page: Page, sel: string) => {
  const b = (await page.locator(sel).first().boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const look = (page: Page, sel: string) => page.locator(sel).evaluate((el) => { for (const a of el.getAnimations()) a.finish(); const c = getComputedStyle(el); return [c.opacity, c.backgroundColor, c.color, c.cursor, c.pointerEvents]; });

for (const s of SIZES) {
  test.describe(s.id, () => {
    test.use(s.use);
    const tap = (page: Page, p: { x: number; y: number }) => (s.id === 'desktop' ? page.mouse.click(p.x, p.y) : page.touchscreen.tap(p.x, p.y));

    test('a double tap on "yes, lock" locks and does not arm; one tap after that arms', async ({ page }) => {
      await serve(page);
      const m = await mockFavs(page, { backDoor: true, armCode: 'none' });
      await page.goto(`${ORIGIN}/#/home/scenes`);
      await page.locator('sw-home [data-act="scene"][data-scene="leave"]').first().click({ timeout: 45_000 });
      const lock = 'sw-home [data-scene-next="lock"] [data-act="scNextYes"]';
      const arm = 'sw-home [data-scene-next="arm"] [data-act="scNextYes"]';
      await expect(page.locator(lock)).toBeVisible();
      await still(page);
      const at = await spot(page, lock);
      await tap(page, at);
      await tap(page, at);
      await expect(page.locator(arm)).toBeVisible();
      await expect.poll(() => physical(m)).toEqual(['lock.back lock.lock']);
      await stand(page);
      expect(physical(m), 'nothing was armed').toEqual(['lock.back lock.lock']);
      await tap(page, await spot(page, arm));
      await expect.poll(() => physical(m)).toEqual(['lock.back lock.lock', 'arm_away']);
    });

    for (const c of CASES)
      test(`${c.id}: "no" at once, "yes" once the question stood`, async ({ page }) => {
        await serve(page);
        const sent = await c.mock(page);
        await page.goto(`${ORIGIN}/${c.hash}`);
        const opener = page.locator(c.opener).first();
        const yes = page.locator(c.yes);
        await expect(opener).toBeVisible({ timeout: 45_000 });
        await still(page);
        const open = async () => { await tap(page, await spot(page, c.opener)); await expect(yes).toBeVisible(); };
        await open();
        await tap(page, await spot(page, c.no));
        await expect(yes, '"no" closes the question at once').toHaveCount(0);
        await open();
        await tap(page, await spot(page, c.yes));
        await expect(yes, 'the question is still there').toBeVisible();
        expect.soft(sent(), 'a tap at once sends nothing').toEqual([]);
        await expect(yes, 'said to a screen reader').toHaveAttribute('aria-disabled', 'true');
        const waiting = await look(page, c.yes); // the pointer is on it, as it is after the wait
        await stand(page);
        await expect(yes).toBeEnabled();
        await expect(yes).not.toHaveAttribute('aria-disabled', 'true');
        expect(await look(page, c.yes), 'the look does not change').toEqual(waiting);
        expect(sent()).toEqual([]);
        await tap(page, await spot(page, c.yes));
        await expect.poll(sent).toEqual([c.want]);
        await expect(yes).toHaveCount(0);
      });
  });
}

// ---- two real taps in one place: wherever the key that opens a question lies under its "yes", nothing is sent. The same places, on the code before, sent the action.
const PLACES = [
  { id: 'phone 360x740', use: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } },
  { id: 'phone 390x844', use: SIZES[0]!.use },
  { id: 'tablet 1024x768', use: SIZES[1]!.use },
  { id: 'tablet 768x1024', use: { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true } },
  { id: 'desktop 1366x768', use: { viewport: { width: 1366, height: 768 } } },
  { id: 'desktop 1440x900', use: SIZES[2]!.use },
];
/** `n` locked doors in one room; as the favourites of the living room too. */
const manyDoors = (n: number) => async (page: Page) => {
  const m = await mockHome(page, { favourites: { living: Array.from({ length: n }, (_, i) => ({ t: 'door', id: `lock.x${i}` })) } });
  const ov = overview('demo');
  for (const r of ov.rooms) r.locks = [];
  ov.rooms.find((x) => x.id === 'entry')!.locks = Array.from({ length: n }, (_, i) => ({ entity_id: `lock.x${i}`, name: `דלת ${i + 1}`, domain: 'lock', state: 'locked', available: true, active: false, can_control: true, locked: true, wiskey_door: false, unlock_reason: 'ok', can_unlock: true }));
  await page.route('**/api/v1/home/overview', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ov) }));
  return () => physical(m);
};
const UNDER: Case[] = [...CASES,
  { ...CASES[0]!, id: 'four doors on the doors screen', mock: manyDoors(4) },
  { ...CASES[0]!, id: 'eight favourite doors', hash: '#/home/r/living', mock: manyDoors(8) },
];
for (const s of PLACES) {
  test.describe(`one place, ${s.id}`, () => {
    test.use(s.use);
    test('two taps in one place never answer the question the first one opened', async ({ page }, info) => {
      test.setTimeout(300_000);
      const tap = (x: number, y: number) => (s.id.startsWith('desktop') ? page.mouse.click(x, y) : page.touchscreen.tap(x, y));
      const found: string[] = [];
      for (const c of UNDER) {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
        await page.goto('about:blank');
        await serve(page, !found.length && c === UNDER[0]);
        const sent = await c.mock(page);
        await page.goto(`${ORIGIN}/${c.hash}`);
        const openers = page.locator(c.opener);
        await expect(openers.first()).toBeVisible({ timeout: 45_000 });
        await still(page);
        for (let i = 0; i < await openers.count(); i++) {
          const o = (await openers.nth(i).boundingBox())!;
          await tap(o.x + o.width / 2, o.y + o.height / 2);
          await expect(page.locator(c.yes)).toBeVisible();
          const y = (await page.locator(c.yes).boundingBox())!;
          await page.locator(c.no).click();
          await expect(page.locator(c.yes)).toHaveCount(0);
          const [l, t] = [Math.max(o.x, y.x), Math.max(o.y, y.y)];
          const [w, h] = [Math.min(o.x + o.width, y.x + y.width) - l, Math.min(o.y + o.height, y.y + y.height) - t];
          if (w < 3 || h < 3) continue;
          found.push(`${c.id} ${i + 1}: ${Math.round((w * h * 100) / (o.width * o.height))}%`);
          await tap(l + w / 2, t + h / 2);
          await tap(l + w / 2, t + h / 2);
          await expect(page.locator(c.yes), `${c.id} ${i + 1}: the question stays`).toBeVisible();
          expect(sent(), `${c.id} ${i + 1}: nothing was sent`).toEqual([]);
          await page.locator(c.no).click();
          await expect(page.locator(c.yes)).toHaveCount(0);
        }
        await page.clock.resume();
      }
      info.annotations.push({ type: 'the keys lie on one another', description: found.join(', ') });
      console.log(`${s.id}: ${found.join(', ') || 'none'}`);
    });
  });
}

for (const c of [CASES[0]!, CASES[4]!])
  for (const key of ['Enter', 'Space'])
    test(`${c.id}, by the keyboard: ${key} waits as a tap does`, async ({ page }) => {
      await serve(page);
      const sent = await c.mock(page);
      await page.goto(`${ORIGIN}/${c.hash}`);
      await expect(page.locator(c.opener).first()).toBeVisible({ timeout: 45_000 });
      await still(page);
      await page.locator(c.opener).first().press(key);
      const yes = page.locator(c.yes);
      await yes.press(key);
      await expect(yes).toBeVisible();
      await stand(page);
      await expect(yes).toBeEnabled();
      expect(sent()).toEqual([]);
      await yes.press(key);
      await expect.poll(sent).toEqual([c.want]);
    });

test('a screen reader activates "yes" without a pointer: one activation is enough once the question stood', async ({ page }) => {
  await serve(page);
  const c = CASES[0]!;
  const sent = await c.mock(page);
  await page.goto(`${ORIGIN}/${c.hash}`);
  await expect(page.locator(c.opener).first()).toBeVisible({ timeout: 45_000 });
  await still(page);
  await page.locator(c.opener).first().click();
  await stand(page);
  const yes = page.locator('sw-home').getByRole('alertdialog').getByRole('button', { name: 'כן, פתח', disabled: false });
  await yes.evaluate((b) => (b as HTMLElement).click());
  await expect.poll(sent).toEqual([c.want]);
});

test('the digits of a code and their "ok" never wait', async ({ page }) => {
  await serve(page);
  const m = await mockFavs(page, { armCode: 'pin' });
  await page.goto(`${ORIGIN}/#/home/security`);
  await expect(page.locator(act('almArm')).first()).toBeVisible({ timeout: 45_000 });
  await still(page);
  await page.locator(act('almArm')).first().click();
  for (const k of ['4', '8', '1', '5']) await page.locator(`${act('codeKey')}[data-k="${k}"]`).click();
  await page.locator(act('codeGo')).click();
  await expect.poll(() => m.calls.filter((x) => x.path === 'alarm/actions').map((x) => x.body)).toEqual([expect.objectContaining({ action: 'arm_away', code: '4815' })]);
});
